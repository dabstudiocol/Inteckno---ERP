export interface M365Config {
  clientId: string;
  tenantId: string;
  autoSyncEnabled: boolean;
  accessToken?: string | null;
  tokenExpiry?: number | null;
  userEmail?: string;
  inventoryWorkbookId?: string;
  inventoryWorkbookName?: string;
  inventorySharePointUrl?: string;
  inventoryTableName?: string;
  activeSheetName?: 'Inventario' | 'Entrada' | 'Salida';
  lastInventorySyncAt?: string;
}

const STORAGE_KEY = 'inteckno_m365_config';
const PKCE_VERIFIER_KEY = 'inteckno_m365_pkce_verifier';
const PKCE_STATE_KEY = 'inteckno_m365_pkce_state';

export const DEFAULT_M365_CLIENT_ID = '6410d26a-faf8-4a55-8767-080c822e3b7f';
export const DEFAULT_M365_TENANT_ID = 'd9161e60-3df0-4633-b466-30d2d1db3bdd';
export const OFFICIAL_INVENTORY_WORKBOOK_NAME = 'App inventario Inteckno.xlsx';
export const OFFICIAL_INVENTORY_SOURCEDOC_ID = '{69F89583-0E31-4FF6-87F4-C66DDEF761E1}';
export const OFFICIAL_INVENTORY_SHAREPOINT_URL =
  'https://intecknosas.sharepoint.com/sites/Operaciones/_layouts/15/Doc.aspx?sourcedoc=%7B69F89583-0E31-4FF6-87F4-C66DDEF761E1%7D&file=App%20inventario%20Inteckno.xlsx&action=default';

export const OFFICIAL_EXCEL_SHEETS = ['Inventario', 'Entrada', 'Salida'] as const;

// Token de acceso almacenado exclusivamente en memoria de sesión (nunca en localStorage)
let inMemoryAccessToken: string | null = null;
let inMemoryTokenExpiry: number | null = null;

function base64UrlEncode(bytes: Uint8Array): string {
  let str = '';
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateCodeVerifier(): string {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  return base64UrlEncode(randomBytes);
}

async function computeCodeChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return base64UrlEncode(new Uint8Array(digest));
}

export function getM365Config(): M365Config {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...parsed,
        clientId: parsed.clientId || DEFAULT_M365_CLIENT_ID,
        tenantId: parsed.tenantId || DEFAULT_M365_TENANT_ID,
        accessToken: inMemoryAccessToken,
        tokenExpiry: inMemoryTokenExpiry,
        inventoryWorkbookId: parsed.inventoryWorkbookId || OFFICIAL_INVENTORY_SOURCEDOC_ID,
        inventoryWorkbookName: parsed.inventoryWorkbookName || OFFICIAL_INVENTORY_WORKBOOK_NAME,
        inventorySharePointUrl: parsed.inventorySharePointUrl || OFFICIAL_INVENTORY_SHAREPOINT_URL,
        inventoryTableName: parsed.inventoryTableName || 'Inventario',
        activeSheetName: parsed.activeSheetName || 'Inventario',
      };
    }
  } catch (e) {
    console.error('Error al leer configuración M365:', e);
  }
  return {
    clientId: DEFAULT_M365_CLIENT_ID,
    tenantId: DEFAULT_M365_TENANT_ID,
    autoSyncEnabled: true,
    accessToken: inMemoryAccessToken,
    tokenExpiry: inMemoryTokenExpiry,
    userEmail: '',
    inventoryWorkbookId: OFFICIAL_INVENTORY_SOURCEDOC_ID,
    inventoryWorkbookName: OFFICIAL_INVENTORY_WORKBOOK_NAME,
    inventorySharePointUrl: OFFICIAL_INVENTORY_SHAREPOINT_URL,
    inventoryTableName: 'Inventario',
    activeSheetName: 'Inventario',
  };
}

export function saveM365Config(config: Partial<M365Config>): M365Config {
  if ('accessToken' in config) {
    inMemoryAccessToken = config.accessToken ?? null;
  }
  if ('tokenExpiry' in config) {
    inMemoryTokenExpiry = config.tokenExpiry ?? null;
  }

  const current = getM365Config();
  const updated = { ...current, ...config };
  const { accessToken: _omitToken, tokenExpiry: _omitExp, ...safeToPersist } = updated;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(safeToPersist));
  } catch (e) {
    console.error('Error al guardar configuración M365:', e);
  }
  return updated;
}

export function getAdminConsentUrl(): string {
  const config = getM365Config();
  const clientId = config.clientId || DEFAULT_M365_CLIENT_ID;
  const tenantId = config.tenantId || DEFAULT_M365_TENANT_ID;
  const redirectUri = window.location.origin;
  return `https://login.microsoftonline.com/${tenantId}/adminconsent?client_id=${clientId}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}`;
}

export function openAdminConsentPopup(): Promise<boolean> {
  return new Promise((resolve) => {
    const url = getAdminConsentUrl();
    const width = 640;
    const height = 720;
    const left = window.screenX + (window.outerWidth - width) / 2;
    const top = window.screenY + (window.outerHeight - height) / 2;

    const popup = window.open(
      url,
      'microsoft-admin-consent-popup',
      `width=${width},height=${height},left=${left},top=${top},status=no,toolbar=no,menubar=no`
    );

    if (!popup) {
      window.open(url, '_blank');
      resolve(true);
      return;
    }

    const interval = setInterval(() => {
      try {
        if (!popup || popup.closed) {
          clearInterval(interval);
          resolve(true);
        }
      } catch {
        // Cross-origin mientras navega en Microsoft
      }
    }, 1000);
  });
}

/**
 * Inicia el flujo OAuth 2.0 Authorization Code + PKCE con Microsoft Entra ID.
 */
export async function openMicrosoftAuthPopup(): Promise<string> {
  const config = getM365Config();
  const clientId = config.clientId || DEFAULT_M365_CLIENT_ID;
  const tenantId = config.tenantId || DEFAULT_M365_TENANT_ID;
  const redirectUri = window.location.origin;

  const verifier = generateCodeVerifier();
  const challenge = await computeCodeChallenge(verifier);
  const state = generateCodeVerifier().slice(0, 24);

  sessionStorage.setItem(PKCE_VERIFIER_KEY, verifier);
  sessionStorage.setItem(PKCE_STATE_KEY, state);

  const scopes = [
    'Files.Read.All',
    'Files.ReadWrite.All',
    'Sites.Read.All',
    'Calendars.ReadWrite',
    'Tasks.ReadWrite',
    'Tasks.ReadWrite.Shared',
    'User.Read',
    'openid',
    'profile',
    'email',
  ].join(' ');

  const authUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?client_id=${clientId}&response_type=code&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&scope=${encodeURIComponent(scopes)}&code_challenge=${encodeURIComponent(
    challenge
  )}&code_challenge_method=S256&state=${encodeURIComponent(state)}&prompt=select_account`;

  const width = 540;
  const height = 660;
  const left = window.screenX + (window.outerWidth - width) / 2;
  const top = window.screenY + (window.outerHeight - height) / 2;

  const popup = window.open(
    authUrl,
    'microsoft-auth-popup',
    `width=${width},height=${height},left=${left},top=${top},status=no,toolbar=no,menubar=no`
  );

  if (!popup) {
    throw new Error('La ventana emergente fue bloqueada por el navegador. Por favor permite popups para este sitio.');
  }

  return new Promise((resolve, reject) => {
    const interval = setInterval(async () => {
      try {
        if (!popup || popup.closed) {
          clearInterval(interval);
          reject(new Error('Ventana de inicio de sesión de Microsoft cerrada.'));
          return;
        }

        const search = popup.location.search;
        if (search && search.includes('code=')) {
          clearInterval(interval);
          const params = new URLSearchParams(search);
          const code = params.get('code');
          const returnedState = params.get('state');
          const expectedState = sessionStorage.getItem(PKCE_STATE_KEY);
          const storedVerifier = sessionStorage.getItem(PKCE_VERIFIER_KEY);
          sessionStorage.removeItem(PKCE_STATE_KEY);
          sessionStorage.removeItem(PKCE_VERIFIER_KEY);
          popup.close();

          if (!code || !storedVerifier || returnedState !== expectedState) {
            reject(new Error('Validación PKCE/State inválida al autenticar con Microsoft.'));
            return;
          }

          const tokenBody = new URLSearchParams({
            client_id: clientId,
            grant_type: 'authorization_code',
            code,
            redirect_uri: redirectUri,
            code_verifier: storedVerifier,
          });

          const tokenRes = await fetch(
            `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
              body: tokenBody.toString(),
            }
          );
          const tokenJson = await tokenRes.json();
          if (!tokenRes.ok || !tokenJson?.access_token) {
            reject(new Error(tokenJson?.error_description || 'No se pudo canjear el código PKCE en Microsoft Entra ID.'));
            return;
          }

          const expiresIn = parseInt(tokenJson.expires_in || '3600', 10);
          saveM365Config({
            accessToken: tokenJson.access_token,
            tokenExpiry: Date.now() + expiresIn * 1000,
          });
          resolve(tokenJson.access_token);
        }
      } catch {
        // Ignorar cross-origin mientras el usuario navega en login.microsoftonline.com
      }
    }, 400);
  });
}

export function isM365TokenExpired(): boolean {
  const config = getM365Config();
  if (!config.accessToken) return true;
  if (config.tokenExpiry && Date.now() > config.tokenExpiry) return true;
  return false;
}
