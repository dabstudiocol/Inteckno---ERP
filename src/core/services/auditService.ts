import { collection, addDoc, getDocs, query, orderBy, limit, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';
import { COLECCIONES_V3 } from './spanishSchemaV3';
import { AuditLogEntry } from '../../types';

// Caché reactiva en memoria sincronizada con Cloud Firestore (Cero localStorage primario ni semillas mock)
let cloudAuditLogsCache: AuditLogEntry[] = [];
const auditListeners = new Set<(logs: AuditLogEntry[]) => void>();

function notifyAuditListeners() {
  const snapshot = [...cloudAuditLogsCache];
  auditListeners.forEach((cb) => {
    try {
      cb(snapshot);
    } catch {}
  });
}

export function getAuditLogs(): AuditLogEntry[] {
  return [...cloudAuditLogsCache].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
}

export async function loadAuditLogsFromCloud(limitCount = 200): Promise<AuditLogEntry[]> {
  const db = getFirebaseDb();
  if (!db) return getAuditLogs();
  try {
    const q = query(collection(db, COLECCIONES_V3.auditoriaErp), orderBy('timestamp', 'desc'), limit(limitCount));
    const snap = await getDocs(q);
    const loaded: AuditLogEntry[] = [];
    snap.forEach((d) => {
      const data = d.data() as AuditLogEntry;
      if (data && data.id && data.timestamp) {
        loaded.push(data);
      }
    });
    cloudAuditLogsCache = loaded;
    notifyAuditListeners();
    return getAuditLogs();
  } catch (err) {
    console.warn('[AuditService] Error consultando audit_logs en Firestore:', err);
    return getAuditLogs();
  }
}

export function subscribeToAuditLogs(
  onUpdate: (logs: AuditLogEntry[]) => void,
  limitCount = 200
): Unsubscribe | null {
  auditListeners.add(onUpdate);
  const db = getFirebaseDb();
  if (!db) {
    onUpdate(getAuditLogs());
    return () => {
      auditListeners.delete(onUpdate);
    };
  }
  try {
    const q = query(collection(db, COLECCIONES_V3.auditoriaErp), orderBy('timestamp', 'desc'), limit(limitCount));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const loaded: AuditLogEntry[] = [];
        snap.forEach((d) => {
          const data = d.data() as AuditLogEntry;
          if (data && data.id && data.timestamp) {
            loaded.push(data);
          }
        });
        cloudAuditLogsCache = loaded;
        onUpdate(getAuditLogs());
      },
      (err) => {
        console.warn('[AuditService] Error en listener de audit_logs:', err);
      }
    );
    return () => {
      auditListeners.delete(onUpdate);
      unsub();
    };
  } catch {
    return () => {
      auditListeners.delete(onUpdate);
    };
  }
}

// Registra un evento de auditoría inmutable en Cloud Firestore
export async function recordAuditEvent(
  entryData: Omit<AuditLogEntry, 'id' | 'timestamp'>
): Promise<AuditLogEntry> {
  const newEntry: AuditLogEntry = {
    ...entryData,
    id: `AUD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    timestamp: new Date().toISOString(),
  };

  cloudAuditLogsCache = [newEntry, ...cloudAuditLogsCache].slice(0, 300);
  notifyAuditListeners();

  try {
    const db = getFirebaseDb();
    if (db) {
      const colRef = collection(db, COLECCIONES_V3.auditoriaErp);
      const cleanEntry = JSON.parse(JSON.stringify(newEntry));
      await addDoc(colRef, {
        ...cleanEntry,
        createdAtEpoch: Date.now(),
      });
    }
  } catch (err) {
    console.warn('[AuditService] Error enviando audit log a Firestore:', err);
  }

  return newEntry;
}

// Filtra registros de auditoría
export function filterAuditLogs(
  logs: AuditLogEntry[],
  filters: {
    userId?: string;
    action?: string;
    module?: string;
    dateFrom?: string;
    dateTo?: string;
    search?: string;
  }
): AuditLogEntry[] {
  return logs.filter((log) => {
    if (filters.action && filters.action !== 'all' && log.action !== filters.action) {
      return false;
    }
    if (filters.module && filters.module !== 'all' && log.module !== filters.module) {
      return false;
    }
    if (filters.userId && filters.userId !== 'all' && log.targetUserId !== filters.userId && log.performedByUserId !== filters.userId) {
      return false;
    }
    if (filters.dateFrom) {
      const from = new Date(filters.dateFrom).getTime();
      const logDate = new Date(log.timestamp).getTime();
      if (logDate < from) return false;
    }
    if (filters.dateTo) {
      const to = new Date(`${filters.dateTo}T23:59:59.999Z`).getTime();
      const logDate = new Date(log.timestamp).getTime();
      if (logDate > to) return false;
    }
    if (filters.search) {
      const q = filters.search.toLowerCase();
      const match =
        (log.performedByName || '').toLowerCase().includes(q) ||
        (log.targetUserName || '').toLowerCase().includes(q) ||
        (log.details || '').toLowerCase().includes(q) ||
        (log.action || '').toLowerCase().includes(q) ||
        (log.module || '').toLowerCase().includes(q);
      if (!match) return false;
    }
    return true;
  });
}
