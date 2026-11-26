/**
 * CLIENTE OFICIAL DE FIREBASE PARA INTECKNO ERP
 * Conecta el ERP con Cloud Firestore, Firebase Authentication y Cloud Storage en Google Cloud.
 * Proyecto: inteckno-erp (Project Number: 370137794250)
 * Incluye Persistencia Offline-First con IndexedDB multi-pestaña (Auditoría Nivel 4 - Trabajo en Pilonas STC).
 */

import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from 'firebase/firestore';
import {
  getAuth,
  Auth,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  signOut,
} from 'firebase/auth';

// Configuración oficial de Firebase para el proyecto 'inteckno-erp'
const firebaseConfig = {
  apiKey: (import.meta as any).env?.VITE_FIREBASE_API_KEY || 'AIzaSyCf9KMYRhHRj1BFAxaZrT8c4pUkHP_e9pI',
  authDomain: (import.meta as any).env?.VITE_FIREBASE_AUTH_DOMAIN || 'inteckno-erp.firebaseapp.com',
  projectId: (import.meta as any).env?.VITE_FIREBASE_PROJECT_ID || 'inteckno-erp',
  storageBucket: (import.meta as any).env?.VITE_FIREBASE_STORAGE_BUCKET || 'inteckno-erp.firebasestorage.app',
  messagingSenderId: (import.meta as any).env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '370137794250',
  appId: (import.meta as any).env?.VITE_FIREBASE_APP_ID || '1:370137794250:web:6f0d80fa36f4ce63d15633',
  measurementId: (import.meta as any).env?.VITE_FIREBASE_MEASUREMENT_ID || 'G-FH2VP1GTTH',
};

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (app) return app;
  try {
    if (!getApps().length) {
      if (firebaseConfig.apiKey) {
        app = initializeApp(firebaseConfig);
      }
    } else {
      app = getApp();
    }
  } catch (err) {
    console.warn('Firebase no inicializado aún:', err);
  }
  return app;
}

export function getFirebaseDb(): Firestore | null {
  if (db) return db;
  const currentApp = getFirebaseApp();
  if (currentApp) {
    try {
      // Auditoría Nivel 4 (Sección 3): Persistencia Offline-First con IndexedDB multi-pestaña
      db = initializeFirestore(currentApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      try {
        db = getFirestore(currentApp);
      } catch (e) {
        console.warn('Error inicializando Firestore:', e);
      }
    }
  }
  return db;
}

export function getFirebaseAuth(): Auth | null {
  if (auth) return auth;
  const currentApp = getFirebaseApp();
  if (currentApp) {
    try {
      auth = getAuth(currentApp);
    } catch (e) {
      console.warn('Error inicializando Auth:', e);
    }
  }
  return auth;
}

export const isFirebaseConfigured = (): boolean => {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
};

/**
 * Provisiona un nuevo usuario en Firebase Auth usando una app secundaria aislada
 * para no cerrar la sesión del Administrador actual.
 */
export async function provisionFirebaseAuthUser(
  email: string,
  tempPassword: string
): Promise<{ success: boolean; uid?: string; error?: string }> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !tempPassword || tempPassword.length < 6) {
    return { success: false, error: 'Correo inválido o contraseña temporal menor a 6 caracteres.' };
  }
  try {
    const existingSecondary = getApps().find((a) => a.name === 'itk-provisioning');
    const secondaryApp = existingSecondary || initializeApp(firebaseConfig, 'itk-provisioning');
    const secondaryAuth = getAuth(secondaryApp);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, tempPassword);
    const uid = cred.user.uid;
    await signOut(secondaryAuth).catch(() => {});
    return { success: true, uid };
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/email-already-in-use') {
      return { success: true, error: 'La cuenta ya existe en Firebase Auth.' };
    }
    return { success: false, error: err?.message || 'Error aprovisionando en Firebase Auth.' };
  }
}

export async function sendFirebasePasswordReset(
  email: string
): Promise<{ success: boolean; error?: string }> {
  const authInstance = getFirebaseAuth();
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!authInstance || !cleanEmail) {
    return { success: false, error: 'Servicio de autenticación no disponible o correo inválido.' };
  }
  try {
    await sendPasswordResetEmail(authInstance, cleanEmail);
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'No se pudo enviar el enlace de restablecimiento.' };
  }
}

export async function changeCurrentFirebasePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const authInstance = getFirebaseAuth();
  const fbUser = authInstance?.currentUser;
  if (!fbUser || !fbUser.email) {
    return { success: false, error: 'No hay una sesión de Firebase Auth activa.' };
  }
  try {
    const credential = EmailAuthProvider.credential(fbUser.email, currentPassword);
    await reauthenticateWithCredential(fbUser, credential);
    await updatePassword(fbUser, newPassword);
    return { success: true };
  } catch (err: any) {
    const code = err?.code || '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return { success: false, error: 'La contraseña actual ingresada es incorrecta.' };
    }
    return { success: false, error: err?.message || 'No se pudo actualizar la contraseña.' };
  }
}

export async function revokeFirebaseAuthUser(params: {
  uid?: string;
  email?: string;
  userId?: string;
  disabled?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  const authInstance = getFirebaseAuth();
  const current = authInstance?.currentUser;
  if (!current) {
    return { success: false, error: 'Sesión Firebase Auth no disponible.' };
  }
  try {
    const idToken = await current.getIdToken();
    const res = await fetch('/api/v1/auth/revoke-user', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        uid: params.uid,
        email: params.email,
        userId: params.userId,
        disabled: params.disabled ?? true,
      }),
    });
    const body = await res.json().catch(() => ({ ok: false, error: 'Respuesta inválida del servidor' }));
    if (!res.ok || !body?.ok) {
      return { success: false, error: body?.error || `Error HTTP ${res.status}` };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error de red al revocar usuario en Firebase Auth.' };
  }
}
