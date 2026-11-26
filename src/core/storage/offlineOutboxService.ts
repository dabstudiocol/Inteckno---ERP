export type OfflineActionType = 'OT' | 'ARO_ATS' | 'BITACORA' | 'REMISION_QR';

export interface OfflineOutboxItem {
  id: string;
  type: OfflineActionType;
  payload: Record<string, unknown>;
  createdAt: string;
  synced: boolean;
  retryCount: number;
  maxRetries: number;
  expectedVersion?: number;
  conflict?: boolean;
  lastError?: string;
}

const DB_NAME = 'inteckno_offline_outbox_db';
const STORE_NAME = 'outbox';
const DEFAULT_MAX_RETRIES = 5;

function openOutboxDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineAction(
  type: OfflineActionType,
  payload: Record<string, unknown>,
  expectedVersion?: number
): Promise<OfflineOutboxItem> {
  const item: OfflineOutboxItem = {
    id: `outbox-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    payload,
    createdAt: new Date().toISOString(),
    synced: false,
    retryCount: 0,
    maxRetries: DEFAULT_MAX_RETRIES,
    expectedVersion,
    conflict: false,
  };
  const db = await openOutboxDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return item;
}

export async function getPendingOutbox(): Promise<OfflineOutboxItem[]> {
  const db = await openOutboxDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () =>
      resolve(
        (req.result as OfflineOutboxItem[]).filter(
          (x) => !x.synced && !x.conflict && (x.retryCount || 0) < (x.maxRetries || DEFAULT_MAX_RETRIES)
        )
      );
    req.onerror = () => reject(req.error);
  });
}

export async function markOutboxSynced(id: string): Promise<void> {
  const db = await openOutboxDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      if (getReq.result) {
        store.put({ ...getReq.result, synced: true, lastError: undefined });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateOutboxFailure(
  id: string,
  errorMsg: string,
  isConflict = false
): Promise<void> {
  const db = await openOutboxDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      if (getReq.result) {
        const current = getReq.result as OfflineOutboxItem;
        store.put({
          ...current,
          retryCount: (current.retryCount || 0) + 1,
          conflict: isConflict || Boolean(current.conflict),
          lastError: errorMsg,
        });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function drainOutboxOnReconnect(
  executor: (item: OfflineOutboxItem) => Promise<{
    ok: boolean;
    remoteVersion?: number;
    conflict?: boolean;
    error?: string;
  }>
): Promise<{ synced: number; failed: number; conflicts: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: 0, failed: 0, conflicts: 0 };
  }
  const pending = await getPendingOutbox();
  let synced = 0;
  let failed = 0;
  let conflicts = 0;

  for (const item of pending) {
    try {
      const res = await executor(item);
      const versionConflict =
        Boolean(res.conflict) ||
        (item.expectedVersion !== undefined &&
          res.remoteVersion !== undefined &&
          res.remoteVersion > item.expectedVersion);

      if (versionConflict) {
        await updateOutboxFailure(
          item.id,
          res.error || `Conflicto de versión (_version esperado ${item.expectedVersion}, remoto ${res.remoteVersion})`,
          true
        );
        conflicts += 1;
        continue;
      }

      if (res.ok) {
        await markOutboxSynced(item.id);
        synced += 1;
      } else {
        await updateOutboxFailure(item.id, res.error || 'Error sincronizando acción offline', false);
        failed += 1;
      }
    } catch (err: any) {
      await updateOutboxFailure(item.id, err?.message || 'Excepción sincronizando acción offline', false);
      failed += 1;
    }
  }

  return { synced, failed, conflicts };
}
