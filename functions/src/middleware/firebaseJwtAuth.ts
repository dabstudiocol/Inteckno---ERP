import { Request, Response, NextFunction } from 'express';
import * as admin from 'firebase-admin';

export interface FirebaseJwtUserContext {
  uid: string;
  email: string;
  role: string;
  userId?: string;
  name?: string;
  clientIp: string;
}

declare global {
  namespace Express {
    interface Request {
      firebaseUser?: FirebaseJwtUserContext;
    }
  }
}

const VALID_ROLES = new Set([
  'admin_sistemas',
  'gerente_general',
  'gerente_administrativa',
  'gerente_proyectos',
  'lider_proyectos',
  'lider_ingenieria',
  'ingeniero_proyectos',
  'supervisor_tecnico',
  'tecnico_stc',
  'auxiliar_tecnico',
  'coord_comercial',
  'coord_compras',
  'almacenista',
  'coord_talento_humano',
  'auxiliar_talento_humano',
  'coord_administrativo',
  'auxiliar_administrativo',
  'hseq',
  'auxiliar_sst',
  'gestor_ambiental',
  'asistente_negocios_internacionales',
  'conductor',
  'practicante_ingenieria',
  'contador_externo',
  'oficial_cumplimiento',
]);

// Límite deslizante por usuario en memoria (30 req/minuto)
const userMinuteBuckets = new Map<string, { count: number; resetAt: number }>();
const USER_RATE_WINDOW_MS = 60_000;
const USER_RATE_MAX_PER_MIN = 30;

export function getDailyQuotaLimitForRole(role: string): number {
  if (['admin_sistemas', 'gerente_general', 'gerente_administrativa'].includes(role)) {
    return 600;
  }
  if (
    ['gerente_proyectos', 'lider_proyectos', 'lider_ingenieria', 'coord_comercial', 'coord_compras'].includes(role)
  ) {
    return 350;
  }
  return 200;
}

export function getTodayQuotaDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Autentica peticiones desde la web app mediante Firebase Auth ID Token (JWT)
 * Verificando firma, expiración, estado de cuenta activo y límite por minuto.
 */
export async function authenticateFirebaseJwt(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.header('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Se requiere token JWT de Firebase Authentication (Authorization: Bearer ...).',
    });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length < 20) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Token Firebase JWT inválido o vacío.',
    });
    return;
  }

  const clientIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip || 'unknown';

  try {
    const decoded = await admin.auth().verifyIdToken(idToken, true);
    const email = (decoded.email || '').toLowerCase().trim();
    const uid = decoded.uid;
    const isCorporateIntecknoEmail = email.endsWith('@inteckno.com');

    if (decoded.email_verified !== true && !isCorporateIntecknoEmail) {
      res.status(401).json({
        error: 'EMAIL_NOT_VERIFIED',
        message: 'El correo electrónico de la cuenta debe estar verificado.',
      });
      return;
    }

    // Resolver rol corporativo en orden de confianza: Custom Claim -> users/{uid} -> user_roles_by_email/{email}
    let resolvedRole = typeof (decoded as any).role === 'string' ? String((decoded as any).role) : '';
    let corpUserId = typeof (decoded as any).erpUserId === 'string' ? String((decoded as any).erpUserId) : '';
    let userName = decoded.name || '';
    let isActive = (decoded as any).active !== false;

    const db = admin.firestore();
    const uidSnap = await db.collection('users').doc(uid).get();
    if (uidSnap.exists) {
      const uData = uidSnap.data() || {};
      if (!resolvedRole && typeof uData.role === 'string') resolvedRole = uData.role;
      corpUserId = uData.id || uid;
      userName = uData.name || userName;
      if (uData.isActive === false || uData.accountStatus === 'desactivada' || uData.isDeleted === true) {
        isActive = false;
      }
    } else if (email) {
      const roleIdxSnap = await db.collection('user_roles_by_email').doc(email).get();
      if (roleIdxSnap.exists) {
        const rData = roleIdxSnap.data() || {};
        if (!resolvedRole && typeof rData.role === 'string') resolvedRole = rData.role;
        corpUserId = rData.userId || '';
      }
      const emailUsersSnap = await db.collection('users').where('email', '==', email).limit(1).get();
      if (!emailUsersSnap.empty) {
        const uData = emailUsersSnap.docs[0].data() || {};
        if (!resolvedRole && typeof uData.role === 'string') resolvedRole = uData.role;
        corpUserId = uData.id || emailUsersSnap.docs[0].id;
        userName = uData.name || userName;
        if (uData.isActive === false || uData.accountStatus === 'desactivada' || uData.isDeleted === true) {
          isActive = false;
        }
      }
    }

    if (!isActive) {
      res.status(403).json({
        error: 'ACCOUNT_DISABLED',
        message: 'La cuenta corporativa está desactivada.',
      });
      return;
    }

    if (!VALID_ROLES.has(resolvedRole)) {
      res.status(403).json({
        error: 'INVALID_OR_MISSING_ROLE',
        message: 'El usuario no tiene un rol corporativo válido asignado.',
      });
      return;
    }

    // Rate limit por UID
    const now = Date.now();
    const bucket = userMinuteBuckets.get(uid);
    if (!bucket || now >= bucket.resetAt) {
      userMinuteBuckets.set(uid, { count: 1, resetAt: now + USER_RATE_WINDOW_MS });
    } else if (bucket.count >= USER_RATE_MAX_PER_MIN) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'RATE_LIMIT_EXCEEDED',
        message: `Límite por minuto excedido (${USER_RATE_MAX_PER_MIN} req/min). Reintente en ${retryAfterSec}s.`,
      });
      return;
    } else {
      bucket.count += 1;
    }

    req.firebaseUser = {
      uid,
      email,
      role: resolvedRole,
      userId: corpUserId || uid,
      name: userName || email,
      clientIp,
    };

    next();
  } catch (err: any) {
    const code = err?.code || '';
    res.status(401).json({
      error: 'INVALID_FIREBASE_TOKEN',
      message:
        code === 'auth/id-token-expired'
          ? 'Sesión expirada. Recargue o inicie sesión nuevamente.'
          : 'No se pudo verificar la identidad Firebase Auth.',
    });
  }
}

/**
 * Verifica e incrementa atómicamente la cuota diaria IA por usuario en Firestore (`ai_quotas/{uid_YYYY-MM-DD}`)
 */
export async function checkAndConsumeDailyAiQuota(
  user: FirebaseJwtUserContext
): Promise<{ allowed: boolean; used: number; limit: number; serviceUnavailable?: boolean }> {
  const db = admin.firestore();
  const limit = getDailyQuotaLimitForRole(user.role);
  const dateKey = getTodayQuotaDateKey();
  const docRef = db.collection('ia_cuotas').doc(`${user.uid}_${dateKey}`);

  try {
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(docRef);
      const currentUsed = snap.exists ? Number(snap.data()?.count || 0) : 0;
      if (currentUsed >= limit) {
        return { allowed: false, used: currentUsed, limit };
      }
      const nextUsed = currentUsed + 1;
      tx.set(
        docRef,
        {
          uid: user.uid,
          email: user.email,
          role: user.role,
          date: dateKey,
          count: nextUsed,
          limit,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return { allowed: true, used: nextUsed, limit };
    });
    return result;
  } catch (err) {
    console.error('[AiQuota] Error en transacción de cuota diaria (fail-closed):', err);
    return { allowed: false, used: 0, limit, serviceUnavailable: true };
  }
}

export async function readDailyAiQuotaUsage(
  user: FirebaseJwtUserContext
): Promise<{ used: number; limit: number }> {
  const db = admin.firestore();
  const limit = getDailyQuotaLimitForRole(user.role);
  const dateKey = getTodayQuotaDateKey();
  try {
    const snap = await db.collection('ia_cuotas').doc(`${user.uid}_${dateKey}`).get();
    const used = snap.exists ? Number(snap.data()?.count || 0) : 0;
    return { used, limit };
  } catch {
    return { used: 0, limit };
  }
}
