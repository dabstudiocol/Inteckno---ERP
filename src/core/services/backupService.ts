/**
 * CONTINUOUS BACKUP & DATA GUARDIAN SERVICE FOR INTECKNO ERP
 * Implementación oficial del agente inteckno_data_guardian.
 * Guarda instantáneas versionadas (backups) en Google Cloud Firestore y IndexedDB
 * cada vez que se realizan modificaciones financieras, presupuestales o de ITEMS.
 */

import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';
import { saveStateToIdb, loadStateFromIdb } from '../storage/idbStorage';

export interface DataBackupSnapshot {
  id: string;
  timestamp: string;
  createdAt: string;
  userId: string;
  userName: string;
  module: string;
  description: string;
  trigger: 'ai_api_pre_write' | 'client_idb_guardian';
  environment?: 'prod' | 'sandbox';
  action?: string;
  keyId?: string;
  data: any;
}

const BACKUP_IDB_KEY_PREFIX = 'ITK_BACKUP_SNAPSHOT_';

/**
 * Guarda una instantánea de respaldo automática en IndexedDB (las escrituras en `erp_backups` en Firestore son exclusivas de Admin SDK).
 */
export async function createSystemBackup(
  module: string,
  description: string,
  data: any,
  userId = 'system',
  userName = 'Sistema Inteckno'
): Promise<boolean> {
  const timestamp = new Date().toISOString();
  const backupId = `BCK-${Date.now()}`;

  const snapshot: DataBackupSnapshot = {
    id: backupId,
    timestamp,
    createdAt: timestamp,
    userId,
    userName,
    module,
    description,
    trigger: 'client_idb_guardian',
    data,
  };

  try {
    await saveStateToIdb(snapshot, `${BACKUP_IDB_KEY_PREFIX}${backupId}`);
    const recentBackupsStr = localStorage.getItem('ITK_RECENT_BACKUP_KEYS');
    let recentKeys: string[] = [];
    if (recentBackupsStr) {
      try {
        recentKeys = JSON.parse(recentBackupsStr);
      } catch {
        recentKeys = [];
      }
    }
    recentKeys = [backupId, ...recentKeys.filter((k) => k !== backupId)].slice(0, 20);
    localStorage.setItem('ITK_RECENT_BACKUP_KEYS', JSON.stringify(recentKeys));
    return true;
  } catch (idbErr) {
    console.warn('[DataGuardian] Advertencia guardando snapshot local en IndexedDB:', idbErr);
    return false;
  }
}

/**
 * Obtiene los últimos respaldos guardados en la nube o local
 */
export async function getLatestBackups(limitCount = 10): Promise<DataBackupSnapshot[]> {
  const db = getFirebaseDb();
  if (db) {
    try {
      const colRef = collection(db, 'erp_backups');
      const q = query(colRef, orderBy('timestamp', 'desc'), limit(limitCount));
      const snaps = await getDocs(q);
      const list: DataBackupSnapshot[] = [];
      snaps.forEach((docSnap) => {
        if (docSnap.exists()) {
          list.push(docSnap.data() as DataBackupSnapshot);
        }
      });
      if (list.length > 0) return list;
    } catch (err) {
      console.warn('[DataGuardian] Error consultando respaldos de Firestore, recurriendo a local:', err);
    }
  }

  // Fallback: consultar respaldos locales en IndexedDB
  const results: DataBackupSnapshot[] = [];
  try {
    const recentBackupsStr = localStorage.getItem('ITK_RECENT_BACKUP_KEYS');
    if (recentBackupsStr) {
      const keys: string[] = JSON.parse(recentBackupsStr);
      for (const k of keys.slice(0, limitCount)) {
        const item = await loadStateFromIdb<DataBackupSnapshot>(`${BACKUP_IDB_KEY_PREFIX}${k}`);
        if (item) results.push(item);
      }
    }
  } catch {}

  return results;
}
