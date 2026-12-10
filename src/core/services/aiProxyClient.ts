import { getFirebaseAuth } from './firebaseClient';

export type AiTaskType =
  | 'chat'
  | 'document'
  | 'vision_expense'
  | 'international'
  | 'rut_dian'
  | 'calendar'
  | 'engineering'
  | 'hr';

export interface AiProxyHealthStatus {
  ok: boolean;
  configured: boolean;
  message: string;
  availableModels: string[];
  quota?: { used: number; limit: number };
}

const LEGACY_LOCAL_AI_KEY = 'inteckno_gemini_api_key';

// Purgar cualquier API key heredada almacenada previamente en localStorage
try {
  if (typeof localStorage !== 'undefined' && localStorage.getItem(LEGACY_LOCAL_AI_KEY)) {
    localStorage.removeItem(LEGACY_LOCAL_AI_KEY);
  }
} catch {}

let cachedHealth: AiProxyHealthStatus | null = null;

function resolveProxyBaseUrl(): string {
  const custom = (import.meta as any).env?.VITE_AI_PROXY_BASE_URL;
  if (custom && typeof custom === 'string' && custom.trim()) {
    return custom.trim().replace(/\/+$/, '');
  }
  return '/api/v1/ai/gemini';
}

async function getAuthBearerToken(): Promise<string> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) {
    throw new Error('Sesión Firebase Auth requerida para utilizar el servicio de IA.');
  }
  return user.getIdToken();
}

/**
 * Ejecuta una petición multimodal o de texto a través del Proxy Seguro en Cloud Functions.
 * Retorna un `Response` estándar compatible con el formato REST de Gemini (`candidates`, `usageMetadata`).
 */
export async function syncFirebaseAuthRoleClaims(): Promise<{
  synced: boolean;
  role?: string;
  admin?: boolean;
}> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!user) return { synced: false };

  try {
    const token = await user.getIdToken();
    const res = await fetch(`${resolveProxyBaseUrl()}/sync-role`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }).catch(() => null);
    if (!res || !res.ok) return { synced: false };
    const data = await res.json().catch(() => null);
    if (!data) return { synced: false };
    await user.getIdToken(true).catch(() => null);
    return {
      synced: Boolean(data?.synced),
      role: data?.role,
      admin: Boolean(data?.admin),
    };
  } catch {
    return { synced: false };
  }
}

export async function proxyGeminiFetch(params: {
  taskType: AiTaskType;
  model?: string;
  preferredModels?: string[];
  body: Record<string, any>;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<Response> {
  const token = await getAuthBearerToken();
  const baseUrl = resolveProxyBaseUrl();

  const payload = {
    model: params.model,
    preferredModels: params.preferredModels,
    taskType: params.taskType,
    contents: params.body.contents || [],
    systemInstruction: params.body.systemInstruction,
    generationConfig: params.body.generationConfig,
    tools: params.body.tools,
    maskPii: true,
  };

  const timeoutSignal = params.timeoutMs ? AbortSignal.timeout(params.timeoutMs) : undefined;
  const signal = params.signal || timeoutSignal;

  return fetch(`${baseUrl}/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
    signal,
  });
}

/**
 * Consulta la salud del Proxy IA y la cuota diaria del usuario autenticado (sin exponer secretos).
 */
export async function checkAiProxyHealth(forceRefresh = false): Promise<AiProxyHealthStatus> {
  if (!forceRefresh && cachedHealth) {
    return cachedHealth;
  }

  try {
    const token = await getAuthBearerToken();
    const baseUrl = resolveProxyBaseUrl();
    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(8000),
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      cachedHealth = {
        ok: Boolean(data.ok),
        configured: Boolean(data.configured),
        message: data.configured
          ? 'Proxy Cloud Functions IA activo y protegido en Secret Manager.'
          : 'El secreto GEMINI_API_KEY aún no ha sido configurado en Secret Manager.',
        availableModels: Array.isArray(data.availableModels) ? data.availableModels : ['gemini-2.5-flash'],
        quota: data.quota,
      };
      return cachedHealth;
    }

    return {
      ok: false,
      configured: false,
      message: data?.message || `Error HTTP ${res.status} verificando Proxy IA.`,
      availableModels: [],
    };
  } catch (err: any) {
    return {
      ok: false,
      configured: false,
      message: err?.message || 'No fue posible contactar el Proxy IA en Cloud Functions.',
      availableModels: [],
    };
  }
}

export function isAiProxyAuthenticated(): boolean {
  return Boolean(getFirebaseAuth()?.currentUser);
}
