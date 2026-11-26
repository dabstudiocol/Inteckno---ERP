import { Router, Request, Response } from 'express';
import * as admin from 'firebase-admin';
import { z } from 'zod';
import {
  authenticateFirebaseJwt,
  checkAndConsumeDailyAiQuota,
  readDailyAiQuotaUsage,
} from '../middleware/firebaseJwtAuth';
import { getRuntimeEnvironment } from '../middleware/security';
import {
  AiTaskType,
  buildSafeAuditSummary,
  maskGeminiPayloadPii,
  unmaskPiiText,
} from '../services/piiMaskingService';

const DEFAULT_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.5-pro',
];

const ALLOWED_MODEL_SET = new Set([
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
]);

const GeminiGenerateRequestSchema = z.object({
  model: z.string().min(3).max(80).optional(),
  preferredModels: z.array(z.string().min(3).max(80)).max(6).optional(),
  taskType: z
    .enum([
      'chat',
      'document',
      'vision_expense',
      'international',
      'rut_dian',
      'calendar',
      'engineering',
      'hr',
    ])
    .default('chat'),
  contents: z.array(z.any()).min(1).max(120),
  systemInstruction: z.any().optional(),
  generationConfig: z.record(z.any()).optional(),
  tools: z.array(z.any()).optional(),
  maskPii: z.boolean().default(true),
});

function buildCandidateModelList(requested?: string, preferred?: string[]): string[] {
  const candidates: string[] = [];
  const pushSafe = (m?: string) => {
    if (!m) return;
    const clean = m.replace(/^models\//, '').trim();
    if (ALLOWED_MODEL_SET.has(clean) && !candidates.includes(clean)) {
      candidates.push(clean);
    }
  };
  pushSafe(requested);
  if (Array.isArray(preferred)) {
    preferred.forEach(pushSafe);
  }
  DEFAULT_FALLBACK_MODELS.forEach((m) => pushSafe(m));
  return candidates;
}

function extractPromptPreview(contents: any[]): string {
  for (const msg of contents) {
    if (msg && Array.isArray(msg.parts)) {
      for (const part of msg.parts) {
        if (part && typeof part.text === 'string' && part.text.trim()) {
          return part.text;
        }
      }
    }
  }
  return '[Multimodal request]';
}

async function recordProxyAiAuditLog(params: {
  uid: string;
  email: string;
  role: string;
  clientIp: string;
  taskType: AiTaskType;
  modelUsed: string;
  piiMaskedCount: number;
  quotaUsed: number;
  quotaLimit: number;
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  statusCode: number;
  latencyMs: number;
  summary: string;
}): Promise<void> {
  try {
    const db = admin.firestore();
    const id = `AIPROXY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
    await db.collection('ai_audit_log').doc(id).set({
      id,
      timestamp: new Date().toISOString(),
      environment: getRuntimeEnvironment(),
      source: 'gemini_cloud_proxy',
      uid: params.uid,
      email: params.email,
      role: params.role,
      clientIp: params.clientIp,
      taskType: params.taskType,
      modelUsed: params.modelUsed,
      piiMaskedCount: params.piiMaskedCount,
      quotaUsed: params.quotaUsed,
      quotaLimit: params.quotaLimit,
      promptTokens: params.promptTokens,
      candidatesTokens: params.candidatesTokens,
      totalTokens: params.totalTokens,
      statusCode: params.statusCode,
      latencyMs: params.latencyMs,
      summary: params.summary,
    });
  } catch (err) {
    console.warn('[GeminiProxy] Error guardando ai_audit_log:', err);
  }
}

export const geminiProxyRouter = Router();

// Todas las rutas requieren Firebase Auth ID Token válido
geminiProxyRouter.use(authenticateFirebaseJwt);

/**
 * GET /api/v1/ai/gemini/health
 * Retorna disponibilidad del proxy y consumo de cuota diaria del usuario autenticado (nunca expone secretos).
 */
geminiProxyRouter.get('/health', async (req: Request, res: Response): Promise<void> => {
  const user = req.firebaseUser!;
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const quota = await readDailyAiQuotaUsage(user);

  res.status(200).json({
    ok: Boolean(apiKey),
    configured: Boolean(apiKey),
    mode: 'cloud-functions-proxy',
    availableModels: DEFAULT_FALLBACK_MODELS,
    quota,
    user: {
      uid: user.uid,
      email: user.email,
      role: user.role,
    },
  });
});

/**
 * POST /api/v1/ai/gemini/sync-role
 * Sincroniza Custom Claims y el índice `user_roles_by_email/{email}` usando Firebase Admin SDK
 * para cuentas autenticadas cuyo ID corporativo (`USR-xx`) difiere del Firebase Auth UID.
 */
geminiProxyRouter.post('/sync-role', async (req: Request, res: Response): Promise<void> => {
  const caller = req.firebaseUser!;
  const requestedEmail = typeof req.body?.targetEmail === 'string' ? req.body.targetEmail.toLowerCase().trim() : '';
  const requestedUid = typeof req.body?.targetUid === 'string' ? req.body.targetUid.trim() : '';

  const isTargetingOther =
    (Boolean(requestedEmail) && requestedEmail !== (caller.email || '').toLowerCase().trim()) ||
    (Boolean(requestedUid) && requestedUid !== caller.uid);

  if (isTargetingOther && caller.role !== 'admin_sistemas') {
    res.status(403).json({
      synced: false,
      error: 'FORBIDDEN',
      message: 'Solo admin_sistemas puede sincronizar permisos de otros usuarios.',
    });
    return;
  }

  try {
    const db = admin.firestore();
    const now = new Date().toISOString();
    const targetUid = requestedUid || (!isTargetingOther ? caller.uid : '');
    const targetEmail = requestedEmail || (!isTargetingOther ? (caller.email || '').toLowerCase().trim() : '');

    let userDoc: FirebaseFirestore.DocumentSnapshot | null = null;
    if (targetUid) {
      const byUid = await db.collection('users').doc(targetUid).get();
      if (byUid.exists) userDoc = byUid;
    }
    if (!userDoc && targetEmail) {
      const byEmail = await db.collection('users').where('email', '==', targetEmail).limit(1).get();
      if (!byEmail.empty) userDoc = byEmail.docs[0];
    }

    if (!userDoc || !userDoc.exists) {
      res.status(403).json({
        synced: false,
        error: 'USER_NOT_PROVISIONED',
        message: 'El usuario no existe en el directorio corporativo.',
      });
      return;
    }

    const uData = userDoc.data() || {};
    const isActive = uData.isActive !== false && uData.accountStatus !== 'desactivada' && uData.isDeleted !== true;
    if (!isActive) {
      res.status(403).json({
        synced: false,
        error: 'ACCOUNT_DISABLED',
        message: 'La cuenta corporativa está desactivada.',
      });
      return;
    }

    const resolvedRole = typeof uData.role === 'string' ? uData.role : '';
    if (!resolvedRole) {
      res.status(403).json({
        synced: false,
        error: 'MISSING_ROLE',
        message: 'El usuario no tiene un rol corporativo asignado.',
      });
      return;
    }

    const erpUserId = String(uData.id || userDoc.id);
    const cleanEmail = String(uData.email || targetEmail).toLowerCase().trim();
    if (!cleanEmail) {
      res.status(400).json({ synced: false, error: 'EMAIL_REQUIRED', message: 'La cuenta no tiene correo electrónico.' });
      return;
    }

    const authUid = targetUid || (await admin.auth().getUserByEmail(cleanEmail)).uid;

    await db.collection('user_roles_by_email').doc(cleanEmail).set(
      {
        email: cleanEmail,
        role: resolvedRole,
        userId: erpUserId,
        updatedAt: now,
      },
      { merge: true }
    );

    const isAdminRole = ['admin_sistemas', 'gerente_general', 'gerente_administrativa'].includes(resolvedRole);
    await admin.auth().setCustomUserClaims(authUid, {
      role: resolvedRole,
      active: true,
      admin: isAdminRole,
      erpUserId,
    });

    res.status(200).json({
      synced: true,
      uid: authUid,
      email: cleanEmail,
      role: resolvedRole,
      active: true,
      admin: isAdminRole,
      erpUserId,
    });
  } catch (err) {
    console.error('[AuthSync] Error sincronizando rol/claims:', err);
    res.status(500).json({
      synced: false,
      error: 'SYNC_ROLE_FAILED',
      message: 'Error sincronizando permisos en servidor.',
    });
  }
});

/**
 * POST /api/v1/ai/gemini/generate
 * Proxy autenticado hacia Google Gemini con Secret Manager, enmascaramiento PII, cuota diaria y auditoría.
 */
geminiProxyRouter.post('/generate', async (req: Request, res: Response): Promise<void> => {
  const startedAt = Date.now();
  const user = req.firebaseUser!;
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (!geminiKey) {
    res.status(503).json({
      error: 'AI_PROXY_NOT_CONFIGURED',
      message:
        'El secreto GEMINI_API_KEY no está configurado en Cloud Secret Manager. El administrador debe ejecutar firebase functions:secrets:set GEMINI_API_KEY.',
    });
    return;
  }

  const parsed = GeminiGenerateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'INVALID_AI_REQUEST',
      message: 'Estructura de petición IA inválida.',
      details: parsed.error.flatten(),
    });
    return;
  }

  const { model, preferredModels, taskType, contents, systemInstruction, generationConfig, tools, maskPii } =
    parsed.data;

  // Validación RBAC por taskType y herramientas sensibles
  const HR_ALLOWED_ROLES = new Set([
    'admin_sistemas',
    'gerente_general',
    'gerente_administrativa',
    'coord_talento_humano',
    'auxiliar_talento_humano',
  ]);
  const RUT_DIAN_ALLOWED_ROLES = new Set([
    'admin_sistemas',
    'gerente_general',
    'gerente_administrativa',
    'contador_externo',
    'coord_administrativo',
    'auxiliar_administrativo',
    'coord_compras',
    'coord_comercial',
  ]);
  const INTERNATIONAL_ALLOWED_ROLES = new Set([
    'admin_sistemas',
    'gerente_general',
    'gerente_administrativa',
    'coord_comercial',
    'asistente_negocios_internacionales',
    'gerente_proyectos',
    'coord_compras',
  ]);

  if (taskType === 'hr' && !HR_ALLOWED_ROLES.has(user.role)) {
    res.status(403).json({
      error: 'FORBIDDEN_TASK_TYPE',
      message: 'El rol actual no tiene permisos para consultas IA de Talento Humano.',
    });
    return;
  }
  if (taskType === 'rut_dian' && !RUT_DIAN_ALLOWED_ROLES.has(user.role)) {
    res.status(403).json({
      error: 'FORBIDDEN_TASK_TYPE',
      message: 'El rol actual no tiene permisos para consultas IA fiscales / RUT / DIAN.',
    });
    return;
  }
  if (taskType === 'international' && !INTERNATIONAL_ALLOWED_ROLES.has(user.role)) {
    res.status(403).json({
      error: 'FORBIDDEN_TASK_TYPE',
      message: 'El rol actual no tiene permisos para consultas IA de Negocios Internacionales.',
    });
    return;
  }
  if (Array.isArray(tools) && tools.length > 0 && ['tecnico_stc', 'auxiliar_tecnico', 'conductor', 'practicante_ingenieria'].includes(user.role)) {
    res.status(403).json({
      error: 'FORBIDDEN_AI_TOOLS',
      message: 'El rol operativo no está autorizado para invocar herramientas declarativas de IA.',
    });
    return;
  }

  // Verificar y consumir cuota diaria por usuario
  const quotaResult = await checkAndConsumeDailyAiQuota(user);
  if (!quotaResult.allowed) {
    if (quotaResult.serviceUnavailable) {
      res.status(503).json({
        error: 'QUOTA_SERVICE_UNAVAILABLE',
        message: 'No se pudo verificar la cuota diaria de IA. Intente nuevamente en unos segundos.',
      });
      return;
    }
    await recordProxyAiAuditLog({
      uid: user.uid,
      email: user.email,
      role: user.role,
      clientIp: user.clientIp,
      taskType,
      modelUsed: 'none',
      piiMaskedCount: 0,
      quotaUsed: quotaResult.used,
      quotaLimit: quotaResult.limit,
      promptTokens: 0,
      candidatesTokens: 0,
      totalTokens: 0,
      statusCode: 429,
      latencyMs: Date.now() - startedAt,
      summary: `[${taskType}] Quota exceeded (${quotaResult.used}/${quotaResult.limit})`,
    });
    res.status(429).json({
      error: 'DAILY_QUOTA_EXCEEDED',
      message: `Cuota diaria de IA alcanzada (${quotaResult.used}/${quotaResult.limit} solicitudes).`,
      quota: quotaResult,
    });
    return;
  }

  // Enmascaramiento PII antes de enviar datos fuera de Google Cloud / Inteckno
  const maskRes = maskPii
    ? maskGeminiPayloadPii({ contents, systemInstruction, taskType })
    : {
        maskedContents: contents,
        maskedSystemInstruction: systemInstruction,
        totalMaskedCount: 0,
        replacements: new Map<string, string>(),
      };

  const isVertexExpressKey = geminiKey.startsWith('AQ.');
  const normalizedContents = (maskRes.maskedContents || []).map((item: any) =>
    item && typeof item === 'object' && !item.role ? { role: 'user', ...item } : item
  );

  const upstreamBody: Record<string, unknown> = {
    contents: normalizedContents,
  };
  if (maskRes.maskedSystemInstruction) {
    upstreamBody.systemInstruction =
      typeof maskRes.maskedSystemInstruction === 'string'
        ? { parts: [{ text: maskRes.maskedSystemInstruction }] }
        : maskRes.maskedSystemInstruction;
  }
  if (generationConfig) {
    upstreamBody.generationConfig = generationConfig;
  }
  if (tools && Array.isArray(tools) && tools.length > 0) {
    upstreamBody.tools = tools;
  }

  const candidates = buildCandidateModelList(model, preferredModels);
  const rawPreview = extractPromptPreview(contents);
  const safeSummary = buildSafeAuditSummary(rawPreview, taskType);

  let lastStatus = 502;
  let lastErrorPayload: any = { error: { message: 'No se pudo conectar con Gemini upstream.' } };

  const endpointsForModel = (candidateModel: string): string[] => {
    const aiStudioUrl = `https://generativelanguage.googleapis.com/v1beta/models/${candidateModel}:generateContent`;
    const vertexExpressUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/${candidateModel}:generateContent`;
    return isVertexExpressKey ? [aiStudioUrl, vertexExpressUrl] : [aiStudioUrl];
  };

  for (const candidateModel of candidates) {
    let shouldTryNextModel = false;

    for (const endpoint of endpointsForModel(candidateModel)) {
      try {
        const upstreamRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiKey,
          },
          body: JSON.stringify(upstreamBody),
          signal: AbortSignal.timeout(55_000),
        });

        if (upstreamRes.ok) {
          const resultJson: any = await upstreamRes.json();

          // Restaurar referencias legítimas en la respuesta del usuario manteniendo el LLM y los logs sin PII
          if (maskRes.replacements.size > 0 && Array.isArray(resultJson?.candidates)) {
            resultJson.candidates = resultJson.candidates.map((cand: any) => {
              if (!cand?.content?.parts) return cand;
              return {
                ...cand,
                content: {
                  ...cand.content,
                  parts: cand.content.parts.map((part: any) =>
                    typeof part?.text === 'string'
                      ? { ...part, text: unmaskPiiText(part.text, maskRes.replacements) }
                      : part
                  ),
                },
              };
            });
          }

          const usage = resultJson?.usageMetadata || {};
          await recordProxyAiAuditLog({
            uid: user.uid,
            email: user.email,
            role: user.role,
            clientIp: user.clientIp,
            taskType,
            modelUsed: candidateModel,
            piiMaskedCount: maskRes.totalMaskedCount,
            quotaUsed: quotaResult.used,
            quotaLimit: quotaResult.limit,
            promptTokens: Number(usage.promptTokenCount || 0),
            candidatesTokens: Number(usage.candidatesTokenCount || 0),
            totalTokens: Number(usage.totalTokenCount || 0),
            statusCode: 200,
            latencyMs: Date.now() - startedAt,
            summary: safeSummary,
          });

          res.status(200).json({
            ...resultJson,
            _proxyMeta: {
              modelUsed: candidateModel,
              piiMaskedCount: maskRes.totalMaskedCount,
              quotaUsed: quotaResult.used,
              quotaLimit: quotaResult.limit,
            },
          });
          return;
        }

        lastStatus = upstreamRes.status;
        const errJson = await upstreamRes.json().catch(async () => ({
          error: { message: await upstreamRes.text().catch(() => `HTTP ${upstreamRes.status}`) },
        }));
        lastErrorPayload = errJson;
        const errMsg = String(errJson?.error?.message || '').toLowerCase();

        // Si es clave AQ.* y el primer endpoint rechaza formato/permiso, probar endpoint alternativo
        if (isVertexExpressKey && (upstreamRes.status === 400 || upstreamRes.status === 401 || upstreamRes.status === 403 || upstreamRes.status === 404)) {
          shouldTryNextModel = true;
          continue;
        }

        // Reintentar con siguiente modelo si el candidato no existe o no está soportado
        if (
          upstreamRes.status === 404 ||
          errMsg.includes('not found') ||
          errMsg.includes('no longer available') ||
          errMsg.includes('not supported')
        ) {
          shouldTryNextModel = true;
          break;
        }
        shouldTryNextModel = false;
        break;
      } catch (err: any) {
        lastStatus = 504;
        lastErrorPayload = { error: { message: err?.message || 'Timeout llamando a Gemini.' } };
      }
    }

    if (!shouldTryNextModel) break;
  }

  await recordProxyAiAuditLog({
    uid: user.uid,
    email: user.email,
    role: user.role,
    clientIp: user.clientIp,
    taskType,
    modelUsed: candidates[0] || 'unknown',
    piiMaskedCount: maskRes.totalMaskedCount,
    quotaUsed: quotaResult.used,
    quotaLimit: quotaResult.limit,
    promptTokens: 0,
    candidatesTokens: 0,
    totalTokens: 0,
    statusCode: lastStatus,
    latencyMs: Date.now() - startedAt,
    summary: safeSummary,
  });

  res.status(lastStatus >= 400 ? lastStatus : 502).json(lastErrorPayload);
});
