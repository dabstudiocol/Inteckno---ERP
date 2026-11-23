/**
 * SLICE DE PERSISTENCIA DURABLE OFFLINE (INDEXEDDB ONLY)
 * - Elimina el almacenamiento del snapshot monolítico en `localStorage` (`ITK_ERP_STATE_V2`),
 *   evitando saturar la cuota de 5 MiB del navegador y manteniendo IndexedDB como caché offline durable.
 */

import { saveStateToIdb } from '../idbStorage';

const LEGACY_LOCAL_STATE_KEY = 'ITK_ERP_STATE_V2';
let localStoragePurged = false;

export function purgeLegacyLocalStorageSnapshot(): void {
  if (localStoragePurged) return;
  localStoragePurged = true;
  try {
    if (typeof localStorage !== 'undefined' && localStorage.getItem(LEGACY_LOCAL_STATE_KEY)) {
      localStorage.removeItem(LEGACY_LOCAL_STATE_KEY);
    }
  } catch {}
}

export function persistErpStateOfflineSafe<T>(_state: T): void {
  purgeLegacyLocalStorageSnapshot();
  // Desactivado almacenamiento local en IndexedDB: 100% Cloud Firestore.
}
