"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDailyQuotaLimitForRole = getDailyQuotaLimitForRole;
exports.getTodayQuotaDateKey = getTodayQuotaDateKey;
exports.authenticateFirebaseJwt = authenticateFirebaseJwt;
exports.checkAndConsumeDailyAiQuota = checkAndConsumeDailyAiQuota;
exports.readDailyAiQuotaUsage = readDailyAiQuotaUsage;
const admin = __importStar(require("firebase-admin"));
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
const userMinuteBuckets = new Map();
const USER_RATE_WINDOW_MS = 60_000;
const USER_RATE_MAX_PER_MIN = 30;
function getDailyQuotaLimitForRole(role) {
    if (['admin_sistemas', 'gerente_general', 'gerente_administrativa'].includes(role)) {
        return 600;
    }
    if (['gerente_proyectos', 'lider_proyectos', 'lider_ingenieria', 'coord_comercial', 'coord_compras'].includes(role)) {
        return 350;
    }
    return 200;
}
function getTodayQuotaDateKey() {
    return new Date().toISOString().slice(0, 10);
}
/**
 * Autentica peticiones desde la web app mediante Firebase Auth ID Token (JWT)
 * Verificando firma, expiración, estado de cuenta activo y límite por minuto.
 */
async function authenticateFirebaseJwt(req, res, next) {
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
    const clientIp = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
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
        let resolvedRole = typeof decoded.role === 'string' ? String(decoded.role) : '';
        let corpUserId = typeof decoded.erpUserId === 'string' ? String(decoded.erpUserId) : '';
        let userName = decoded.name || '';
        let isActive = decoded.active !== false;
        const db = admin.firestore();
        const uidSnap = await db.collection('users').doc(uid).get();
        if (uidSnap.exists) {
            const uData = uidSnap.data() || {};
            if (!resolvedRole && typeof uData.role === 'string')
                resolvedRole = uData.role;
            corpUserId = uData.id || uid;
            userName = uData.name || userName;
            if (uData.isActive === false || uData.accountStatus === 'desactivada' || uData.isDeleted === true) {
                isActive = false;
            }
        }
        else if (email) {
            const roleIdxSnap = await db.collection('user_roles_by_email').doc(email).get();
            if (roleIdxSnap.exists) {
                const rData = roleIdxSnap.data() || {};
                if (!resolvedRole && typeof rData.role === 'string')
                    resolvedRole = rData.role;
                corpUserId = rData.userId || '';
            }
            const emailUsersSnap = await db.collection('users').where('email', '==', email).limit(1).get();
            if (!emailUsersSnap.empty) {
                const uData = emailUsersSnap.docs[0].data() || {};
                if (!resolvedRole && typeof uData.role === 'string')
                    resolvedRole = uData.role;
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
        }
        else if (bucket.count >= USER_RATE_MAX_PER_MIN) {
            const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
            res.setHeader('Retry-After', String(retryAfterSec));
            res.status(429).json({
                error: 'RATE_LIMIT_EXCEEDED',
                message: `Límite por minuto excedido (${USER_RATE_MAX_PER_MIN} req/min). Reintente en ${retryAfterSec}s.`,
            });
            return;
        }
        else {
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
    }
    catch (err) {
        const code = err?.code || '';
        res.status(401).json({
            error: 'INVALID_FIREBASE_TOKEN',
            message: code === 'auth/id-token-expired'
                ? 'Sesión expirada. Recargue o inicie sesión nuevamente.'
                : 'No se pudo verificar la identidad Firebase Auth.',
        });
    }
}
/**
 * Verifica e incrementa atómicamente la cuota diaria IA por usuario en Firestore (`ai_quotas/{uid_YYYY-MM-DD}`)
 */
async function checkAndConsumeDailyAiQuota(user) {
    const db = admin.firestore();
    const limit = getDailyQuotaLimitForRole(user.role);
    const dateKey = getTodayQuotaDateKey();
    const docRef = db.collection('ai_quotas').doc(`${user.uid}_${dateKey}`);
    try {
        const result = await db.runTransaction(async (tx) => {
            const snap = await tx.get(docRef);
            const currentUsed = snap.exists ? Number(snap.data()?.count || 0) : 0;
            if (currentUsed >= limit) {
                return { allowed: false, used: currentUsed, limit };
            }
            const nextUsed = currentUsed + 1;
            tx.set(docRef, {
                uid: user.uid,
                email: user.email,
                role: user.role,
                date: dateKey,
                count: nextUsed,
                limit,
                updatedAt: new Date().toISOString(),
            }, { merge: true });
            return { allowed: true, used: nextUsed, limit };
        });
        return result;
    }
    catch (err) {
        console.error('[AiQuota] Error en transacción de cuota diaria (fail-closed):', err);
        return { allowed: false, used: 0, limit, serviceUnavailable: true };
    }
}
async function readDailyAiQuotaUsage(user) {
    const db = admin.firestore();
    const limit = getDailyQuotaLimitForRole(user.role);
    const dateKey = getTodayQuotaDateKey();
    try {
        const snap = await db.collection('ai_quotas').doc(`${user.uid}_${dateKey}`).get();
        const used = snap.exists ? Number(snap.data()?.count || 0) : 0;
        return { used, limit };
    }
    catch {
        return { used: 0, limit };
    }
}
//# sourceMappingURL=firebaseJwtAuth.js.map