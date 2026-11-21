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
exports.geminiProxyRouter = void 0;
const express_1 = require("express");
const admin = __importStar(require("firebase-admin"));
const zod_1 = require("zod");
const firebaseJwtAuth_1 = require("../middleware/firebaseJwtAuth");
const security_1 = require("../middleware/security");
const piiMaskingService_1 = require("../services/piiMaskingService");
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
const GeminiGenerateRequestSchema = zod_1.z.object({
    model: zod_1.z.string().min(3).max(80).optional(),
    preferredModels: zod_1.z.array(zod_1.z.string().min(3).max(80)).max(6).optional(),
    taskType: zod_1.z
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
    contents: zod_1.z.array(zod_1.z.any()).min(1).max(120),
    systemInstruction: zod_1.z.any().optional(),
    generationConfig: zod_1.z.record(zod_1.z.any()).optional(),
    tools: zod_1.z.array(zod_1.z.any()).optional(),
    maskPii: zod_1.z.boolean().default(true),
});
function buildCandidateModelList(requested, preferred) {
    const candidates = [];
    const pushSafe = (m) => {
        if (!m)
            return;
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
function extractPromptPreview(contents) {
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
async function recordProxyAiAuditLog(params) {
    try {
        const db = admin.firestore();
        const id = `AIPROXY-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
        await db.collection('ai_audit_log').doc(id).set({
            id,
            timestamp: new Date().toISOString(),
            environment: (0, security_1.getRuntimeEnvironment)(),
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
    }
    catch (err) {
        console.warn('[GeminiProxy] Error guardando ai_audit_log:', err);
    }
}
exports.geminiProxyRouter = (0, express_1.Router)();
// Todas las rutas requieren Firebase Auth ID Token válido
exports.geminiProxyRouter.use(firebaseJwtAuth_1.authenticateFirebaseJwt);
/**
 * GET /api/v1/ai/gemini/health
 * Retorna disponibilidad del proxy y consumo de cuota diaria del usuario autenticado (nunca expone secretos).
 */
exports.geminiProxyRouter.get('/health', async (req, res) => {
    const user = req.firebaseUser;
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const quota = await (0, firebaseJwtAuth_1.readDailyAiQuotaUsage)(user);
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
exports.geminiProxyRouter.post('/sync-role', async (req, res) => {
    const user = req.firebaseUser;
    const cleanEmail = (user.email || '').toLowerCase().trim();
    if (!cleanEmail) {
        res.status(400).json({ error: 'EMAIL_REQUIRED', message: 'La sesión no tiene correo electrónico.' });
        return;
    }
    try {
        const db = admin.firestore();
        const now = new Date().toISOString();
        let resolvedRole = user.role || 'tecnico_stc';
        let erpUserId = user.userId || user.uid;
        const q = await db.collection('users').where('email', '==', cleanEmail).limit(1).get();
        if (!q.empty) {
            const uData = q.docs[0].data() || {};
            if (typeof uData.role === 'string' && uData.role) {
                resolvedRole = uData.role;
            }
            erpUserId = String(uData.id || q.docs[0].id);
        }
        else if (cleanEmail === 'sistemas@inteckno.com') {
            resolvedRole = 'admin_sistemas';
            erpUserId = 'USR-99';
            await db.collection('users').doc('USR-99').set({
                id: 'USR-99',
                name: 'Administrador Sistemas Inteckno',
                email: 'sistemas@inteckno.com',
                role: 'admin_sistemas',
                roleLabel: 'Administrador de Sistemas & TI',
                department: 'Sistemas y Tecnología',
                isActive: true,
                accountStatus: 'activa',
                updatedAt: now,
            }, { merge: true });
        }
        if (cleanEmail === 'sistemas@inteckno.com' && resolvedRole !== 'admin_sistemas') {
            resolvedRole = 'admin_sistemas';
        }
        await db.collection('user_roles_by_email').doc(cleanEmail).set({
            email: cleanEmail,
            role: resolvedRole,
            userId: erpUserId,
            updatedAt: now,
        }, { merge: true });
        const isAdminRole = ['admin_sistemas', 'gerente_general', 'gerente_administrativa'].includes(resolvedRole);
        await admin.auth().setCustomUserClaims(user.uid, {
            role: resolvedRole,
            admin: isAdminRole,
            erpUserId,
        });
        res.status(200).json({
            synced: true,
            uid: user.uid,
            email: cleanEmail,
            role: resolvedRole,
            admin: isAdminRole,
            erpUserId,
        });
    }
    catch (err) {
        console.error('[AuthSync] Error sincronizando rol/claims:', err);
        res.status(500).json({
            synced: false,
            error: 'SYNC_ROLE_FAILED',
            message: err?.message || 'Error sincronizando permisos en servidor.',
        });
    }
});
/**
 * POST /api/v1/ai/gemini/generate
 * Proxy autenticado hacia Google Gemini con Secret Manager, enmascaramiento PII, cuota diaria y auditoría.
 */
exports.geminiProxyRouter.post('/generate', async (req, res) => {
    const startedAt = Date.now();
    const user = req.firebaseUser;
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!geminiKey) {
        res.status(503).json({
            error: 'AI_PROXY_NOT_CONFIGURED',
            message: 'El secreto GEMINI_API_KEY no está configurado en Cloud Secret Manager. El administrador debe ejecutar firebase functions:secrets:set GEMINI_API_KEY.',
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
    const { model, preferredModels, taskType, contents, systemInstruction, generationConfig, tools, maskPii } = parsed.data;
    // Verificar y consumir cuota diaria por usuario
    const quotaResult = await (0, firebaseJwtAuth_1.checkAndConsumeDailyAiQuota)(user);
    if (!quotaResult.allowed) {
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
        ? (0, piiMaskingService_1.maskGeminiPayloadPii)({ contents, systemInstruction, taskType })
        : {
            maskedContents: contents,
            maskedSystemInstruction: systemInstruction,
            totalMaskedCount: 0,
            replacements: new Map(),
        };
    const isVertexExpressKey = geminiKey.startsWith('AQ.');
    const normalizedContents = (maskRes.maskedContents || []).map((item) => item && typeof item === 'object' && !item.role ? { role: 'user', ...item } : item);
    const upstreamBody = {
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
    const safeSummary = (0, piiMaskingService_1.buildSafeAuditSummary)(rawPreview, taskType);
    let lastStatus = 502;
    let lastErrorPayload = { error: { message: 'No se pudo conectar con Gemini upstream.' } };
    const endpointsForModel = (candidateModel) => {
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
                    const resultJson = await upstreamRes.json();
                    // Restaurar referencias legítimas en la respuesta del usuario manteniendo el LLM y los logs sin PII
                    if (maskRes.replacements.size > 0 && Array.isArray(resultJson?.candidates)) {
                        resultJson.candidates = resultJson.candidates.map((cand) => {
                            if (!cand?.content?.parts)
                                return cand;
                            return {
                                ...cand,
                                content: {
                                    ...cand.content,
                                    parts: cand.content.parts.map((part) => typeof part?.text === 'string'
                                        ? { ...part, text: (0, piiMaskingService_1.unmaskPiiText)(part.text, maskRes.replacements) }
                                        : part),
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
                if (upstreamRes.status === 404 ||
                    errMsg.includes('not found') ||
                    errMsg.includes('no longer available') ||
                    errMsg.includes('not supported')) {
                    shouldTryNextModel = true;
                    break;
                }
                shouldTryNextModel = false;
                break;
            }
            catch (err) {
                lastStatus = 504;
                lastErrorPayload = { error: { message: err?.message || 'Timeout llamando a Gemini.' } };
            }
        }
        if (!shouldTryNextModel)
            break;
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
//# sourceMappingURL=geminiProxyRoutes.js.map