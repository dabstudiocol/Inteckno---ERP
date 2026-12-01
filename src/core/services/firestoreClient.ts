import {
  doc,
  writeBatch,
  runTransaction,
  WriteBatch,
  Transaction,
  FirestoreError,
  Firestore,
} from 'firebase/firestore';
import {
  getFirebaseDb,
  useFirestoreSyncStatus,
  reportSnapshotSyncMeta,
  clearSnapshotSyncMeta,
  getFirestoreSyncStatus,
  type FirestoreSyncStatus,
} from './firebaseClient';

export {
  useFirestoreSyncStatus,
  reportSnapshotSyncMeta,
  clearSnapshotSyncMeta,
  getFirestoreSyncStatus,
  type FirestoreSyncStatus,
};

export type FirestoreErrorCode =
  | 'permission-denied'
  | 'unavailable'
  | 'deadline-exceeded'
  | 'aborted'
  | 'failed-precondition'
  | 'resource-exhausted'
  | 'already-exists'
  | 'not-found'
  | 'invalid-argument'
  | 'unknown';

/**
 * Resultado tipado único para todas las operaciones Firestore del ERP.
 */
export type FirestoreResult<T> =
  | {
      ok: true;
      data: T;
      fromCache?: boolean;
      hasPendingWrites?: boolean;
      code?: undefined;
      userMessage?: undefined;
      retryable?: undefined;
      context?: undefined;
    }
  | {
      ok: false;
      data?: undefined;
      code: FirestoreErrorCode;
      userMessage: string;
      retryable: boolean;
      context?: string;
    };

const KNOWN_FIRESTORE_CODES = new Set<FirestoreErrorCode>([
  'permission-denied',
  'unavailable',
  'deadline-exceeded',
  'aborted',
  'failed-precondition',
  'resource-exhausted',
  'already-exists',
  'not-found',
  'invalid-argument',
]);

/**
 * Mapea códigos de error nativos de Firebase/Firestore a mensajes claros en español
 * y determina si la operación es reintentable.
 */
export function mapFirestoreError(
  err: unknown,
  context?: string
): {
  code: FirestoreErrorCode;
  userMessage: string;
  retryable: boolean;
  context?: string;
} {
  const rawCode = String((err as FirestoreError)?.code || (err as { code?: string })?.code || 'unknown')
    .replace(/^firestore\//, '');
  const code: FirestoreErrorCode = KNOWN_FIRESTORE_CODES.has(rawCode as FirestoreErrorCode)
    ? (rawCode as FirestoreErrorCode)
    : 'unknown';

  const ctxPrefix = context ? `[${context}] ` : '';

  switch (code) {
    case 'permission-denied':
      return {
        code,
        userMessage: `${ctxPrefix}No tienes permisos para ejecutar esta acción o el registro ya fue aprobado/cerrado.`,
        retryable: false,
        context,
      };
    case 'unavailable':
      return {
        code,
        userMessage: `${ctxPrefix}Sin conexión con el servidor; si estás en campo, los cambios locales se sincronizarán al recuperar red.`,
        retryable: true,
        context,
      };
    case 'deadline-exceeded':
      return {
        code,
        userMessage: `${ctxPrefix}Tiempo de espera agotado al conectar con Firestore; reintenta en unos segundos.`,
        retryable: true,
        context,
      };
    case 'aborted':
      return {
        code,
        userMessage: `${ctxPrefix}Conflicto de concurrencia: otro usuario modificó este documento simultáneamente. Recarga e intenta de nuevo.`,
        retryable: true,
        context,
      };
    case 'failed-precondition':
      return {
        code,
        userMessage: `${ctxPrefix}Falta un índice compuesto o una condición de integridad del documento.`,
        retryable: false,
        context,
      };
    case 'resource-exhausted':
      return {
        code,
        userMessage: `${ctxPrefix}Cuota temporal de Firestore alcanzada; reintenta en breve.`,
        retryable: true,
        context,
      };
    case 'already-exists':
      return {
        code,
        userMessage: `${ctxPrefix}El registro ya existe en el servidor.`,
        retryable: false,
        context,
      };
    case 'not-found':
      return {
        code,
        userMessage: `${ctxPrefix}El documento o registro solicitado no fue encontrado.`,
        retryable: false,
        context,
      };
    case 'invalid-argument':
      return {
        code,
        userMessage: `${ctxPrefix}Los datos enviados no cumplen con el formato requerido.`,
        retryable: false,
        context,
      };
    default: {
      const errMsg = err instanceof Error ? err.message : String((err as { message?: string })?.message || '');
      return {
        code: 'unknown',
        userMessage: errMsg ? `${ctxPrefix}${errMsg}` : `${ctxPrefix}Error inesperado al comunicar con Cloud Firestore.`,
        retryable: false,
        context,
      };
    }
  }
}

/**
 * Elimina recursivamente propiedades `undefined` preservando instancias de
 * `Date`, `Timestamp` y `FieldValue` (`serverTimestamp()`, `increment()`, `arrayUnion()`, `arrayRemove()`),
 * y bloqueando cualquier clave `password`.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }

  if (value instanceof Date || value instanceof RegExp) {
    return value;
  }

  // Preservar instancias especiales de Firestore (FieldValue, Timestamp)
  const recordObj = value as Record<string, unknown>;
  if (
    '_methodName' in recordObj ||
    typeof recordObj.toMillis === 'function' ||
    typeof recordObj.toDate === 'function' ||
    typeof recordObj.isEqual === 'function'
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(recordObj)) {
    if (v === undefined || k === 'password') continue;
    out[k] = stripUndefinedDeep(v);
  }
  return out as T;
}

/**
 * Ejecuta una transacción atómica (runTransaction) con etiqueta de contexto y resultado tipado.
 */
export async function runFirestoreTransaction<T>(
  label: string,
  fn: (tx: Transaction) => Promise<T>
): Promise<FirestoreResult<T>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: `[${label}] No hay conexión inicializada con Cloud Firestore.`,
      retryable: true,
      context: label,
    };
  }

  try {
    const data = await runTransaction(db, async (tx) => fn(tx));
    return { ok: true, data };
  } catch (err) {
    const mapped = mapFirestoreError(err, label);
    console.warn(`[FirestoreClient:${label}] Error en transacción (${mapped.code}):`, err);
    return { ok: false, ...mapped };
  }
}

/**
 * Ejecuta un lote atómico (WriteBatch) con etiqueta de contexto y resultado tipado.
 */
export async function runFirestoreBatch(
  label: string,
  fn: (batch: WriteBatch) => void | Promise<void>
): Promise<FirestoreResult<void>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: `[${label}] No hay conexión inicializada con Cloud Firestore.`,
      retryable: true,
      context: label,
    };
  }

  try {
    const batch = writeBatch(db);
    await fn(batch);
    await batch.commit();
    return { ok: true, data: undefined };
  } catch (err) {
    const mapped = mapFirestoreError(err, label);
    console.warn(`[FirestoreClient:${label}] Error en batch (${mapped.code}):`, err);
    return { ok: false, ...mapped };
  }
}

/**
 * Genera el siguiente consecutivo atómico dentro de una transacción activa (`counters/{counterKey}`)
 * con incremento entero monotónico `currentSeq`.
 */
export async function getNextConsecutiveInTx(
  tx: Transaction,
  counterKey: string,
  prefix: string,
  padLength = 4,
  includeYear = true
): Promise<string> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error('Firestore no inicializado para consecutivo transaccional.');
  }
  const cleanKey = counterKey.trim().toUpperCase();
  const counterRef = doc(db, 'counters', cleanKey);
  const snap = await tx.get(counterRef);
  const currentSeq = snap.exists() ? Number(snap.data()?.currentSeq || 0) : 0;
  const nextSeq = Math.max(0, Math.floor(currentSeq)) + 1;
  const now = new Date().toISOString();

  tx.set(
    counterRef,
    {
      id: cleanKey,
      prefix,
      currentSeq: nextSeq,
      updatedAt: now,
    },
    { merge: true }
  );

  const padded = String(nextSeq).padStart(padLength, '0');
  if (includeYear) {
    const year = new Date().getFullYear();
    return `${prefix}-${year}-${padded}`;
  }
  return `${prefix}-${padded}`;
}

/**
 * Alias de compatibilidad hacia atrás para executeAtomicBatch.
 */
export async function executeAtomicBatch(
  builder: (batch: WriteBatch, db: Firestore) => Promise<void> | void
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
  return runFirestoreBatch('executeAtomicBatch', (batch) => builder(batch, db));
}

/**
 * Alias de compatibilidad hacia atrás para executeAtomicTransaction.
 */
export async function executeAtomicTransaction<T>(
  operation: (transaction: Transaction, db: Firestore) => Promise<T>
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
  return runFirestoreTransaction('executeAtomicTransaction', (tx) => operation(tx, db));
}
