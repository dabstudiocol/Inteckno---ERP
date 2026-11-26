/**
 * hseqOfflineService.ts
 * Servicio PWA Offline para Permisos de Trabajo (work_permits) en obra.
 * Erradica el split-brain hseq_permits -> work_permits y usa offlineOutboxService ('ARO_ATS').
 * Mantiene lectura de IndexedDB solo para migración de borradores previos.
 * CERO Mock Data y CERO undefined en Firestore.
 */

import { WorkPermit } from '../../types/hseq';
import { HSEQAroPermit } from '../../types/ProjectSchema';
import { saveGranularRecord } from './bloqueB2Repositories';
import { enqueueOfflineAction } from '../storage/offlineOutboxService';

const DB_NAME = 'inteckno_hseq_db';
const STORE_NAME = 'offline_permits';
const DB_VERSION = 1;

export type StoredPermitRecord = WorkPermit | HSEQAroPermit;

export function sanitizePermitPayload<T>(payload: T): T {
  return JSON.parse(JSON.stringify(payload)) as T;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB no soportado en este entorno'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Guarda un permiso en IndexedDB localmente (respaldo y compatibilidad de migración).
 */
export async function savePermitOffline(permit: StoredPermitRecord): Promise<void> {
  const cleanPermit = sanitizePermitPayload(permit);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(cleanPermit);

    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/**
 * Obtiene todos los permisos de un proyecto almacenados en IndexedDB (incluye migración previa).
 */
export async function getOfflinePermitsByProject(projectId: string): Promise<StoredPermitRecord[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => {
        const all: StoredPermitRecord[] = req.result || [];
        resolve(all.filter((p) => p.projectId === projectId));
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Error leyendo permisos offline desde IndexedDB:', err);
    return [];
  }
}

/**
 * Guarda un permiso en `work_permits` si hay red, o lo encola en `'ARO_ATS'` si está offline.
 */
export async function saveOrEnqueueWorkPermit(
  permit: WorkPermit,
  actorName?: string,
  actorUserId?: string
): Promise<'synced' | 'queued'> {
  const cleanPermit = sanitizePermitPayload(permit);

  if (typeof navigator !== 'undefined' && navigator.onLine) {
    const syncedRecord: WorkPermit = sanitizePermitPayload({
      ...cleanPermit,
      syncedToFirebase: true,
      isOfflineDraft: false,
      syncedAt: new Date().toISOString(),
    });
    await saveGranularRecord(
      'work_permits',
      syncedRecord,
      actorName,
      'EMITIR_PERMISO_ARO',
      actorUserId
    );
    await savePermitOffline(syncedRecord);
    return 'synced';
  }

  const queuedRecord: WorkPermit = sanitizePermitPayload({
    ...cleanPermit,
    syncedToFirebase: false,
    isOfflineDraft: true,
  });
  await enqueueOfflineAction(
    'ARO_ATS',
    queuedRecord as unknown as Record<string, unknown>
  );
  await savePermitOffline(queuedRecord);
  return 'queued';
}

/**
 * Migra y sincroniza permisos pendientes de IndexedDB hacia `work_permits` en Firestore.
 * Nunca escribe en la ruta legacy `stc_projects/{id}/hseq_permits`.
 */
export async function syncOfflinePermitsToFirebase(
  projectId: string,
  actorName?: string,
  actorUserId?: string
): Promise<number> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return 0;
  }

  const localPermits = await getOfflinePermitsByProject(projectId);
  const pending = localPermits.filter((p) => !p.syncedToFirebase);

  let syncedCount = 0;
  for (const permit of pending) {
    try {
      const migratedPayload = sanitizePermitPayload({
        ...permit,
        syncedToFirebase: true,
        isOfflineDraft: false,
        syncedAt: new Date().toISOString(),
      });
      await saveGranularRecord(
        'work_permits',
        migratedPayload,
        actorName,
        'SINCRONIZAR_PERMISO_ARO',
        actorUserId
      );
      await savePermitOffline(migratedPayload);
      syncedCount++;
    } catch (err) {
      console.warn(`No se pudo sincronizar permiso ${permit.id} a work_permits:`, err);
    }
  }

  return syncedCount;
}
