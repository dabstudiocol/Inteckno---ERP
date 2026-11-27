import {
  collection,
  doc,
  writeBatch,
  runTransaction,
  WriteBatch,
  Transaction,
  FirestoreError,
} from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';

/**
 * Resultado tipado para operaciones Firestore
 */
export type FirestoreResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; userMessage: string; retryable: boolean };

/**
 * Mapea códigos de error nativos de Firebase/Firestore a mensajes claros en español
 * y determina si la operación es reintentable.
 */
export function mapFirestoreError(err: unknown): {
  code: string;
  userMessage: string;
  retryable: boolean;
} {
  const code = (err as FirestoreError)?.code || (err as any)?.code || 'unknown';

  switch (code) {
    case 'permission-denied':
      return {
        code,
        userMessage: 'Acceso denegado. No cuentas con permisos RBAC suficientes para esta operación.',
        retryable: false,
      };
    case 'unavailable':
      return {
        code,
        userMessage: 'Servicio de Firestore temporalmente no disponible. Reintentando...',
        retryable: true,
      };
    case 'deadline-exceeded':
      return {
        code,
        userMessage: 'Tiempo de espera agotado al conectar con Firestore. Reintente en un momento.',
        retryable: true,
      };
    case 'aborted':
      return {
        code,
        userMessage: 'Transacción abortada por concurrencia. Se reintentará automáticamente.',
        retryable: true,
      };
    case 'failed-precondition':
      return {
        code,
        userMessage: 'Precondición fallida en base de datos (por ejemplo, índice pendiente o conflicto).',
        retryable: false,
      };
    case 'resource-exhausted':
      return {
        code,
        userMessage: 'Límite de cuota o tasa de peticiones alcanzado en Firestore.',
        retryable: true,
      };
    case 'already-exists':
      return {
        code,
        userMessage: 'El documento o registro ya existe en el servidor.',
        retryable: false,
      };
    case 'not-found':
      return {
        code,
        userMessage: 'El documento o registro no fue encontrado.',
        retryable: false,
      };
    default:
      return {
        code,
        userMessage: (err as any)?.message || 'Error inesperado al comunicar con Cloud Firestore.',
        retryable: false,
      };
  }
}

/**
 * Elimina recursivamente cualquier propiedad con valor `undefined`
 * para garantizar compatibilidad estricta con Google Cloud Firestore sin fallos silenciosos.
 */
export function stripUndefinedDeep<T>(payload: T): T {
  if (payload === null || payload === undefined) {
    return payload;
  }

  if (Array.isArray(payload)) {
    return payload.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }

  if (typeof payload === 'object') {
    // Si es una fecha, regexp u otro objeto especial, no transformar
    if (payload instanceof Date || payload instanceof RegExp) {
      return payload;
    }

    const cleanObj: Record<string, any> = {};
    for (const [key, val] of Object.entries(payload as Record<string, any>)) {
      if (val !== undefined) {
        cleanObj[key] = stripUndefinedDeep(val);
      }
    }
    return cleanObj as T;
  }

  return payload;
}

/**
 * Ejecuta un lote atómico (WriteBatch) con manejo tipado de errores.
 */
export async function executeAtomicBatch(
  builder: (batch: WriteBatch, db: any) => Promise<void> | void
): Promise<FirestoreResult<void>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión inicializada con Cloud Firestore.',
      retryable: true,
    };
  }

  try {
    const batch = writeBatch(db);
    await builder(batch, db);
    await batch.commit();
    return { ok: true, data: undefined };
  } catch (err) {
    const mapped = mapFirestoreError(err);
    console.warn(`[FirestoreClient] Error en executeAtomicBatch (${mapped.code}):`, err);
    return { ok: false, ...mapped };
  }
}

/**
 * Ejecuta una transacción atómica (runTransaction) con manejo tipado de errores.
 */
export async function executeAtomicTransaction<T>(
  operation: (transaction: Transaction, db: any) => Promise<T>
): Promise<FirestoreResult<T>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión inicializada con Cloud Firestore.',
      retryable: true,
    };
  }

  try {
    const result = await runTransaction(db, async (txn) => {
      return await operation(txn, db);
    });
    return { ok: true, data: result };
  } catch (err) {
    const mapped = mapFirestoreError(err);
    console.warn(`[FirestoreClient] Error en executeAtomicTransaction (${mapped.code}):`, err);
    return { ok: false, ...mapped };
  }
}
