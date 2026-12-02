/**
 * GRANULAR FIRESTORE REPOSITORY LAYER (SPRINT 0.4)
 * - Elimina los mega-documentos `erp_modules/*` (>1 MiB) y la dependencia de `localStorage`.
 * - Cada entidad maestra vive en su colección raíz granular o subcolección de proyecto.
 * - Incluye control de concurrencia optimista (`_version`) y consecutivos transaccionales (`runTransaction`).
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  limit,
  orderBy,
  runTransaction,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
import {
  getFirebaseDb,
  reportSnapshotSyncMeta,
  clearSnapshotSyncMeta,
} from './firebaseClient';
import { createSystemBackup } from './backupService';
import { stripUndefinedDeep } from './firestoreClient';
import {
  COLECCIONES_V3,
  SUBCOLECCIONES_PROYECTO_V3,
  oportunidadFromFirestore,
  oportunidadToFirestore,
  terceroFromFirestore,
  terceroToFirestore,
  presupuestoApuFromFirestore,
  presupuestoApuToFirestore,
  propuestaFromFirestore,
  propuestaToFirestore,
  contratoFromFirestore,
  contratoToFirestore,
  proyectoFromFirestore,
  proyectoToFirestore,
} from './spanishSchemaV3';

export const GRANULAR_COLLECTIONS = {
  // Proyectos & Finanzas
  projects: COLECCIONES_V3.proyectos,
  tasks: 'tasks',
  milestones: 'milestones',
  // Abastecimiento & Inventario Unificado
  purchaseOrders: COLECCIONES_V3.ordenesCompra,
  requisitions: COLECCIONES_V3.requisiciones,
  equipment: 'equipment',
  partners: COLECCIONES_V3.terceros,
  inventoryWriteOffs: 'inventory_writeoffs',
  products: COLECCIONES_V3.productos,
  kardex: COLECCIONES_V3.movimientosKardex,
  // Operaciones de Campo & EAM
  timesheets: COLECCIONES_V3.registroHoras,
  expenses: 'expenses',
  ddrs: 'ddrs',
  remissions: COLECCIONES_V3.remisiones,
  workOrders: 'work_orders',
  // Talento Humano & HSEQ
  employees: COLECCIONES_V3.colaboradores,
  novelties: 'novelties',
  sstInspections: COLECCIONES_V3.inspeccionesSst,
  jobPositions: COLECCIONES_V3.cargos,
  candidates: 'candidates',
  payrollRuns: 'payroll_runs',
  contractSettlements: 'contract_settlements',
  internationalAssignments: 'international_assignments',
  // Comercial & Internacional
  opportunities: COLECCIONES_V3.oportunidades,
  contacts: COLECCIONES_V3.terceros,
  leads: 'leads',
  // Productividad & EDMS
  todos: COLECCIONES_V3.tareasPendientes,
  calendarEvents: 'calendar_events',
  documents: 'documents',
  documentFolders: 'carpetas_documentos',
  chatGroups: 'chat_groups',
  // Fiscal DIAN
  dianInvoices: 'dian_invoices',
  dianSupportDocuments: 'dian_support_documents',
  dianPayroll: 'dian_payroll',
  // Sistema & Transaccional
  counters: 'counters',
  erpConfig: COLECCIONES_V3.configuracionErp,
  radarOpportunities: 'radar_opportunities',
  inventoryReservations: 'inventory_reservations',
  quotes: 'quotes',
  bankTransactions: 'bank_transactions',
  aiProposals: 'ai_proposals',
} as const;

export const PROJECT_SUBCOLLECTIONS = {
  deliverables: 'deliverables',
  trainingAttendees: 'training_attendees',
  wbsTasks: 'wbs_tasks',
  costItems: SUBCOLECCIONES_PROYECTO_V3.partidasCosto,
  changeOrders: SUBCOLECCIONES_PROYECTO_V3.otrosies,
  ebomItems: SUBCOLECCIONES_PROYECTO_V3.listaMateriales,
  engineeringRevisions: 'engineering_revisions',
  risks: 'risks',
} as const;

// Caché de hashes por colección e ID para escrituras delta mínimas ($0 USD en ítems sin cambio)
const lastSyncedHashes: Record<string, Record<string, string>> = {};
// Marcas temporales locales por colección para suprimir ecos innecesarios de listeners
const lastCollectionSyncAt: Record<string, number> = {};

function sanitizePayload<T extends Record<string, any>>(obj: T): Record<string, any> {
  const stripped = stripUndefinedDeep(obj);
  const clean = JSON.parse(JSON.stringify(stripped)) as Record<string, any>;
  if ('password' in clean) delete clean.password;
  return clean;
}

export function withNextVersion<T extends Record<string, any>>(entity: T): T & { _version: number; updatedAt: string } {
  const currentVer = typeof entity._version === 'number' ? entity._version : 0;
  return {
    ...(sanitizePayload(entity) as T),
    _version: currentVer + 1,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Carga todos los documentos de una colección raíz granular en Cloud Firestore
 */
export async function loadGranularCollection<T extends { id?: string }>(
  collectionName: string,
  maxDocs = 1500
): Promise<T[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const q = query(collection(db, collectionName), limit(maxDocs));
    const snap = await getDocs(q);
    const items: T[] = [];
    const hashBucket: Record<string, string> = {};

    snap.forEach((d) => {
      const data = d.data() as T & { isDeleted?: boolean };
      if (!data || data.isDeleted) return;
      const normalized = { ...data, id: data.id || d.id } as T;
      if ('password' in (normalized as any)) delete (normalized as any).password;
      items.push(normalized);
      try {
        hashBucket[d.id] = JSON.stringify(normalized);
      } catch {}
    });

    lastSyncedHashes[collectionName] = hashBucket;
    return items;
  } catch (err) {
    console.warn(`[GranularRepo] Error cargando ${collectionName}:`, err);
    return null;
  }
}

/**
 * Suscripción en tiempo real a una colección granular de Cloud Firestore
 */
let legacyTercerosConsolidated = false;

async function consolidateLegacyTerceros(
  db: NonNullable<ReturnType<typeof getFirebaseDb>>,
  rawDocs: Array<{ id: string; data: Record<string, unknown> }>
): Promise<void> {
  if (legacyTercerosConsolidated) return;
  const legacyDocs = rawDocs.filter((d) => d.id.startsWith('PARTNER-') || d.id.startsWith('CNT-'));
  if (legacyDocs.length === 0) return;
  legacyTercerosConsolidated = true;

  try {
    const groups = new Map<string, Array<{ id: string; data: Record<string, unknown> }>>();
    for (const item of rawDocs) {
      const emailKey = String(item.data.correo || item.data.contactoCorreo || item.data.email || '').trim().toLowerCase();
      const phoneKey = String(item.data.telefono || item.data.contactoTelefono || item.data.phone || '').replace(/\D/g, '');
      const nameKey = String(item.data.nombre || item.data.razonSocial || item.data.name || '').trim().toLowerCase();
      const existingKey = Array.from(groups.keys()).find((k) => {
        const groupItems = groups.get(k) || [];
        return groupItems.some((g) => {
          const gEmail = String(g.data.correo || g.data.contactoCorreo || g.data.email || '').trim().toLowerCase();
          const gPhone = String(g.data.telefono || g.data.contactoTelefono || g.data.phone || '').replace(/\D/g, '');
          const gName = String(g.data.nombre || g.data.razonSocial || g.data.name || '').trim().toLowerCase();
          return (emailKey && gEmail && emailKey === gEmail) || (phoneKey && gPhone && phoneKey === gPhone) || (nameKey && gName && nameKey === gName);
        });
      });
      const key = existingKey || nameKey || emailKey || item.id;
      const bucket = groups.get(key) || [];
      bucket.push(item);
      groups.set(key, bucket);
    }

    const idRedirects = new Map<string, string>();

    for (const [, group] of groups) {
      const hasLegacy = group.some((g) => g.id.startsWith('PARTNER-') || g.id.startsWith('CNT-'));
      if (!hasLegacy) continue;

      const existingTer = group.find((g) => g.id.startsWith('TER-'));
      const primaryLegacy = group.find((g) => g.id.startsWith('PARTNER-')) || group.find((g) => g.id.startsWith('CNT-')) || group[0];
      const targetId = existingTer ? existingTer.id : `TER-${primaryLegacy.id.replace(/^(PARTNER-|CNT-)/i, '')}`;

      const sortedGroup = [...group].sort((a, b) => (a.id.startsWith('TER-') ? -1 : b.id.startsWith('TER-') ? 1 : 0));
      const merged: Record<string, any> = { id: targetId };
      for (const g of sortedGroup) {
        if (g.id !== targetId) idRedirects.set(g.id, targetId);
        for (const [k, v] of Object.entries(g.data)) {
          if (v !== undefined && v !== null && v !== '' && (!Array.isArray(v) || v.length > 0)) {
            if (!merged[k] || (Array.isArray(merged[k]) && merged[k].length === 0)) {
              merged[k] = v;
            }
          }
        }
      }
      if (!existingTer) {
        merged.id = targetId;
        merged.codigo = targetId;
        const cleanPayload = stripUndefinedDeep(terceroToFirestore(merged));
        try {
          await setDoc(doc(db, COLECCIONES_V3.terceros, targetId), cleanPayload, { merge: true });
        } catch (err) {
          console.error(`[GranularRepo] Error guardando tercero consolidado ${targetId}:`, err);
        }
      }

      for (const g of sortedGroup) {
        if (g.id !== targetId) {
          try {
            await deleteDoc(doc(db, COLECCIONES_V3.terceros, g.id));
          } catch (err) {
            console.error(`[GranularRepo] Error eliminando tercero legacy ${g.id}:`, err);
          }
        }
      }
    }

    if (idRedirects.size > 0) {
      try {
        const oppsSnap = await getDocs(collection(db, COLECCIONES_V3.oportunidades));
        for (const oDoc of oppsSnap.docs) {
          const oData = oDoc.data() as Record<string, unknown>;
          const oldTerceroId = String(oData.terceroId || oData.clientId || '');
          const oldContactoId = String(oData.contactoId || oData.contactId || '');
          const nextTerceroId = idRedirects.get(oldTerceroId) || idRedirects.get(oldContactoId);
          if (nextTerceroId) {
            await setDoc(
              doc(db, COLECCIONES_V3.oportunidades, oDoc.id),
              {
                terceroId: nextTerceroId,
                contactoId: nextTerceroId,
                actualizadoEn: new Date().toISOString(),
              },
              { merge: true }
            );
          }
        }
      } catch (err) {
        console.error('[GranularRepo] Error redirigiendo oportunidades legacy:', err);
      }
    }
  } catch (err) {
    console.error('[GranularRepo] Error consolidando terceros legacy con writeBatch:', err);
  }
}

export function subscribeToGranularCollection<T extends { id?: string }>(
  collectionName: string,
  onUpdate: (items: T[], removedIds: string[]) => void,
  options?: { orderByField?: string; maxDocs?: number }
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const colRef = collection(db, collectionName);
    const cap = Math.max(1, Math.min(options?.maxDocs || 250, 1000));
    const q = options?.orderByField
      ? query(colRef, orderBy(options.orderByField, 'desc'), limit(cap))
      : query(colRef, limit(cap));
    const sourceKey = `repo:${collectionName}`;

    const unsub = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        reportSnapshotSyncMeta(sourceKey, {
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache,
        });

        // Evitar eco inmediato generado por este mismo cliente (<350ms)
        const lastWrite = lastCollectionSyncAt[collectionName] || 0;
        if (snap.metadata.hasPendingWrites && Date.now() - lastWrite < 1500) {
          return;
        }

        const items: T[] = [];
        const removedIds: string[] = [];
        const hashBucket: Record<string, string> = { ...(lastSyncedHashes[collectionName] || {}) };

        snap.docChanges().forEach((change) => {
          if (change.type === 'removed') {
            removedIds.push(change.doc.id);
            delete hashBucket[change.doc.id];
          }
        });

        const rawDocsForConsolidation: Array<{ id: string; data: Record<string, unknown> }> = [];
        snap.forEach((d) => {
          const data = d.data() as T & { isDeleted?: boolean };
          if (!data || data.isDeleted) {
            removedIds.push(d.id);
            return;
          }
          const baseNormalized = { ...data, id: data.id || d.id } as Record<string, unknown>;
          if (collectionName === COLECCIONES_V3.terceros) {
            rawDocsForConsolidation.push({ id: d.id, data: baseNormalized });
          }
          const normalized = (
            collectionName === COLECCIONES_V3.oportunidades
              ? oportunidadFromFirestore(d.id, baseNormalized)
              : collectionName === COLECCIONES_V3.terceros
                ? terceroFromFirestore(d.id, baseNormalized)
                : collectionName === COLECCIONES_V3.presupuestosApu
                  ? presupuestoApuFromFirestore(d.id, baseNormalized)
                  : collectionName === COLECCIONES_V3.propuestasComerciales
                    ? propuestaFromFirestore(d.id, baseNormalized)
                    : collectionName === COLECCIONES_V3.contratos
                      ? contratoFromFirestore(d.id, baseNormalized)
                      : collectionName === COLECCIONES_V3.proyectos
                        ? proyectoFromFirestore(d.id, baseNormalized)
                        : baseNormalized
          ) as T;
          if ('password' in (normalized as any)) delete (normalized as any).password;
          items.push(normalized);
          try {
            hashBucket[d.id] = JSON.stringify(normalized);
          } catch {}
        });

        if (rawDocsForConsolidation.length > 0) {
          void consolidateLegacyTerceros(db, rawDocsForConsolidation);
        }

        const emittedItems =
          collectionName === COLECCIONES_V3.terceros && items.some((it: any) => String(it.id || '').startsWith('TER-'))
            ? items.filter((it: any) => !String(it.id || '').startsWith('CNT-') && !String(it.id || '').startsWith('PARTNER-'))
            : items;

        lastSyncedHashes[collectionName] = hashBucket;
        if (snap.empty || emittedItems.length > 0 || removedIds.length > 0) {
          onUpdate(emittedItems, removedIds);
        }
      },
      (err) => {
        console.warn(`[GranularRepo] Error listener ${collectionName}:`, err);
      }
    );
    return () => {
      unsub();
      clearSnapshotSyncMeta(sourceKey);
    };
  } catch (err) {
    console.warn(`[GranularRepo] Error suscribiendo ${collectionName}:`, err);
    return null;
  }
}

/**
 * Sincronización incremental (Delta Hash Diff) por batches de una colección granular.
 * Escribe únicamente los documentos modificados o creados desde el último snapshot,
 * incrementando `_version` de forma optimista y evitando sobrepasar límites de 1 MiB.
 */
export async function syncGranularCollection<T extends { id: string; _version?: number }>(
  collectionName: string,
  items: T[],
  userId?: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !Array.isArray(items)) return false;

  try {
    if (!lastSyncedHashes[collectionName]) {
      lastSyncedHashes[collectionName] = {};
    }
    const prevHashes = lastSyncedHashes[collectionName];
    const toWrite: Array<{ id: string; payload: Record<string, any>; hash: string }> = [];

    for (const item of items) {
      if (!item?.id) continue;
      if (collectionName === COLECCIONES_V3.terceros && (item.id.startsWith('CNT-') || item.id.startsWith('PARTNER-'))) {
        continue;
      }
      const clean = sanitizePayload(item);
      const serialized = JSON.stringify(clean);
      if (prevHashes[item.id] === serialized) {
        continue;
      }
      const v3Payload =
        collectionName === COLECCIONES_V3.oportunidades
          ? oportunidadToFirestore(clean)
          : collectionName === COLECCIONES_V3.terceros
            ? terceroToFirestore(clean)
            : collectionName === COLECCIONES_V3.presupuestosApu
              ? presupuestoApuToFirestore(clean)
              : collectionName === COLECCIONES_V3.propuestasComerciales
                ? propuestaToFirestore(clean)
                : collectionName === COLECCIONES_V3.contratos
                  ? contratoToFirestore(clean)
                  : collectionName === COLECCIONES_V3.proyectos
                    ? proyectoToFirestore(clean)
                    : clean;
      const nextPayload = {
        ...v3Payload,
        _version: (typeof clean._version === 'number' ? clean._version : 0) + 1,
        _updatedAt: new Date().toISOString(),
        _updatedBy: userId || 'system',
      };
      toWrite.push({
        id: item.id,
        payload: nextPayload,
        hash: serialized,
      });
    }

    if (toWrite.length === 0) return true;

    lastCollectionSyncAt[collectionName] = Date.now();
    const BATCH_LIMIT = 400;
    for (let i = 0; i < toWrite.length; i += BATCH_LIMIT) {
      const slice = toWrite.slice(i, i + BATCH_LIMIT);
      const batch = writeBatch(db);
      for (const entry of slice) {
        const ref = doc(db, collectionName, entry.id);
        batch.set(ref, entry.payload, { merge: true });
      }
      await batch.commit();
      for (const entry of slice) {
        prevHashes[entry.id] = entry.hash;
      }
    }

    return true;
  } catch (err) {
    console.warn(`[GranularRepo] Error sincronizando ${collectionName}:`, err);
    return false;
  }
}

/**
 * Guarda o actualiza un único documento granular incrementando su `_version`.
 */
export async function upsertGranularDoc<T extends { id: string; _version?: number }>(
  collectionName: string,
  item: T,
  userId?: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !item?.id) return false;
  try {
    const clean = sanitizePayload(item);
    const nextPayload = {
      ...clean,
      _version: (typeof clean._version === 'number' ? clean._version : 0) + 1,
      _updatedAt: new Date().toISOString(),
      _updatedBy: userId || 'system',
    };
    lastCollectionSyncAt[collectionName] = Date.now();
    await setDoc(doc(db, collectionName, item.id), nextPayload, { merge: true });
    if (!lastSyncedHashes[collectionName]) lastSyncedHashes[collectionName] = {};
    lastSyncedHashes[collectionName][item.id] = JSON.stringify(clean);
    return true;
  } catch (err) {
    console.warn(`[GranularRepo] Error guardando documento ${collectionName}/${item.id}:`, err);
    return false;
  }
}

/**
 * Elimina un documento individual de una colección granular en Cloud Firestore.
 */
export async function deleteGranularDoc(collectionName: string, docId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !docId) return false;
  try {
    lastCollectionSyncAt[collectionName] = Date.now();
    await deleteDoc(doc(db, collectionName, docId));
    if (lastSyncedHashes[collectionName]) {
      delete lastSyncedHashes[collectionName][docId];
    }
    return true;
  } catch (err) {
    console.warn(`[GranularRepo] Error eliminando ${collectionName}/${docId}:`, err);
    return false;
  }
}

/**
 * Actualización con Control de Concurrencia Optimista (`_version`) vía `runTransaction`.
 * Rechaza sobrescrituras silenciosas si otro usuario modificó el documento mientras estaba abierto.
 */
export async function updateGranularWithOptimisticLock<T extends { id: string; _version?: number }>(
  collectionName: string,
  docId: string,
  expectedVersion: number,
  mutator: (current: T) => Partial<T>,
  userId?: string
): Promise<{ success: boolean; updated?: T; error?: string; conflictVersion?: number }> {
  const db = getFirebaseDb();
  if (!db || !docId) {
    return { success: false, error: 'Base de datos o ID no disponible.' };
  }

  try {
    const ref = doc(db, collectionName, docId);
    const updated = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error('NOT_FOUND: El registro ya no existe en la nube.');
      }
      const currentData = snap.data() as T;
      const serverVersion = Number(currentData._version || 0);
      if (expectedVersion > 0 && serverVersion !== expectedVersion) {
        const err = new Error(
          `CONFLICT_OPTIMISTIC_LOCK: El registro fue modificado por otro colaborador (v${serverVersion} vs v${expectedVersion}).`
        ) as any;
        err.conflictVersion = serverVersion;
        throw err;
      }

      const patch = sanitizePayload(mutator(currentData) as Record<string, any>);
      const nextData = {
        ...currentData,
        ...patch,
        id: docId,
        _version: serverVersion + 1,
        _updatedAt: new Date().toISOString(),
        _updatedBy: userId || 'system',
      } as T;
      tx.set(ref, nextData, { merge: true });
      return nextData;
    });

    return { success: true, updated };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Error de concurrencia optimista',
      conflictVersion: err?.conflictVersion,
    };
  }
}

/**
 * Generador Transaccional Atómico de Consecutivos (`runTransaction` en `counters/{counterKey}`).
 * Garantiza consecutivos únicos libres de colisiones entre usuarios simultáneos (`OC`, `SOLPED`, `REM`, `FACT`, `OT`, `DSE`, `NIE`).
 */
export async function getNextAtomicConsecutive(params: {
  counterKey: string;
  prefix: string;
  minSeedValue?: number;
  padLength?: number;
  includeYear?: boolean;
  actorId?: string;
}): Promise<{ seqNumber: number; formattedCode: string }> {
  const {
    counterKey,
    prefix,
    minSeedValue = 0,
    padLength = 4,
    includeYear = true,
    actorId = 'system',
  } = params;

  const year = new Date().getFullYear();
  const buildCode = (n: number) =>
    includeYear
      ? `${prefix}-${year}-${String(n).padStart(padLength, '0')}`
      : `${prefix}-${String(n).padStart(padLength, '0')}`;

  const db = getFirebaseDb();
  if (!db) {
    const fallbackSeq = Math.max(1, minSeedValue + 1);
    return { seqNumber: fallbackSeq, formattedCode: buildCode(fallbackSeq) };
  }

  try {
    const counterRef = doc(db, GRANULAR_COLLECTIONS.counters, counterKey);
    const seqNumber = await runTransaction(db, async (tx) => {
      const snap = await tx.get(counterRef);
      const currentSeq = snap.exists() ? Number(snap.data()?.currentSeq || 0) : 0;
      const base = Math.max(currentSeq, Math.max(0, Number(minSeedValue) || 0));
      const nextSeq = base + 1;

      tx.set(
        counterRef,
        {
          id: counterKey,
          prefix,
          currentSeq: nextSeq,
          updatedAt: new Date().toISOString(),
          updatedBy: actorId,
        },
        { merge: true }
      );
      return nextSeq;
    });

    return { seqNumber, formattedCode: buildCode(seqNumber) };
  } catch (err) {
    console.warn(`[GranularRepo] Fallback en consecutivo atómico ${counterKey}:`, err);
    const fallbackSeq = Math.max(1, minSeedValue + 1);
    return { seqNumber: fallbackSeq, formattedCode: buildCode(fallbackSeq) };
  }
}

// =============================================================================
// SUBCOLECCIONES DE PROYECTO (`deliverables`, `training_attendees`)
// =============================================================================

export async function loadProjectSubcollection<T extends { id?: string }>(
  projectId: string,
  subcollectionName: string
): Promise<T[]> {
  const db = getFirebaseDb();
  if (!db || !projectId) return [];
  try {
    const snap = await getDocs(collection(db, GRANULAR_COLLECTIONS.projects, projectId, subcollectionName));
    const list: T[] = [];
    snap.forEach((d) => {
      const data = d.data() as T & { isDeleted?: boolean };
      if (data && !data.isDeleted) {
        list.push({ ...data, id: data.id || d.id });
      }
    });
    return list;
  } catch (err) {
    console.warn(`[GranularRepo] Error cargando subcolección ${projectId}/${subcollectionName}:`, err);
    return [];
  }
}

export function subscribeToProjectSubcollection<T extends { id?: string }>(
  projectId: string,
  subcollectionName: string,
  onUpdate: (items: T[]) => void
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db || !projectId) return null;
  try {
    const colRef = collection(db, GRANULAR_COLLECTIONS.projects, projectId, subcollectionName);
    return onSnapshot(
      colRef,
      (snap) => {
        const list: T[] = [];
        snap.forEach((d) => {
          const data = d.data() as T & { isDeleted?: boolean };
          if (data && !data.isDeleted) {
            list.push({ ...data, id: data.id || d.id });
          }
        });
        onUpdate(list);
      },
      (err) => {
        console.warn(`[GranularRepo] Listener error ${projectId}/${subcollectionName}:`, err);
      }
    );
  } catch {
    return null;
  }
}

export async function saveProjectSubcollectionItem<T extends { id: string; _version?: number }>(
  projectId: string,
  subcollectionName: string,
  item: T,
  userId?: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !projectId || !item?.id) return false;
  try {
    const payload = {
      ...sanitizePayload(item),
      _version: (typeof item._version === 'number' ? item._version : 0) + 1,
      _updatedAt: new Date().toISOString(),
      _updatedBy: userId || 'system',
    };
    await setDoc(doc(db, GRANULAR_COLLECTIONS.projects, projectId, subcollectionName, item.id), payload, {
      merge: true,
    });
    return true;
  } catch (err) {
    console.warn(`[GranularRepo] Error guardando ${projectId}/${subcollectionName}/${item.id}:`, err);
    return false;
  }
}

export async function deleteProjectSubcollectionItem(
  projectId: string,
  subcollectionName: string,
  itemId: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !projectId || !itemId) return false;
  try {
    await deleteDoc(doc(db, GRANULAR_COLLECTIONS.projects, projectId, subcollectionName, itemId));
    return true;
  } catch (err) {
    console.warn(`[GranularRepo] Error eliminando ${projectId}/${subcollectionName}/${itemId}:`, err);
    return false;
  }
}

// =============================================================================
// UTILIDAD IDEMPOTENTE DE MIGRACIÓN DESDE `erp_modules/*` Y `localStorage`
// =============================================================================

async function writeBatchItems<T extends { id?: string }>(
  collectionName: string,
  items: T[],
  migratedBy: string
): Promise<number> {
  const db = getFirebaseDb();
  if (!db || !Array.isArray(items) || items.length === 0) return 0;

  let written = 0;
  const BATCH_SIZE = 400;
  const now = new Date().toISOString();

  for (let i = 0; i < items.length; i += BATCH_SIZE) {
    const chunk = items.slice(i, i + BATCH_SIZE);
    const batch = writeBatch(db);
    let batchOps = 0;
    for (const item of chunk) {
      if (!item?.id) continue;
      const clean = sanitizePayload(item as Record<string, any>);
      batch.set(
        doc(db, collectionName, String(item.id)),
        {
          ...clean,
          _version: Number(clean._version || 0) + 1,
          _migratedAt: now,
          _migratedBy: migratedBy,
        },
        { merge: true }
      );
      batchOps += 1;
    }
    if (batchOps > 0) {
      await batch.commit();
      written += batchOps;
    }
  }
  return written;
}

/**
 * Utilidad segura e idempotente para migrar todos los mega-documentos legados (`erp_modules/*`, `erp_inventory/chunk_*`)
 * y registros heredados de `localStorage` hacia colecciones granulares en Cloud Firestore.
 * Toma un backup previo automático en `erp_backups` antes de ejecutar la migración.
 */
export async function migrateLegacyMegaDocsToGranular(actorId = 'system'): Promise<{
  skipped: boolean;
  backupCreated?: boolean;
  counts: Record<string, number>;
}> {
  const db = getFirebaseDb();
  if (!db) return { skipped: true, counts: {} };

  const migrationFlagRef = doc(db, GRANULAR_COLLECTIONS.erpConfig, 'granular_migration_v1');
  try {
    const flagSnap = await getDoc(migrationFlagRef);
    if (flagSnap.exists() && flagSnap.data()?.completed === true) {
      return { skipped: true, counts: flagSnap.data()?.counts || {} };
    }
  } catch (err) {
    console.warn('[Migration] No se pudo verificar estado granular_migration_v1:', err);
  }

  const counts: Record<string, number> = {};

  try {
    // 1. Leer mega-documentos legados en paralelo
    const [projSnap, procSnap, opsSnap, hrSnap, commSnap, prodSnap, delSnap, invMetaSnap] = await Promise.all([
      getDoc(doc(db, 'erp_modules', 'projects')).catch(() => null),
      getDoc(doc(db, 'erp_modules', 'procurement')).catch(() => null),
      getDoc(doc(db, 'erp_modules', 'operations')).catch(() => null),
      getDoc(doc(db, 'erp_modules', 'hr')).catch(() => null),
      getDoc(doc(db, 'erp_modules', 'commercial')).catch(() => null),
      getDoc(doc(db, 'erp_modules', 'productivity')).catch(() => null),
      getDoc(doc(db, 'erp_modules', 'deleted_registry')).catch(() => null),
      getDoc(doc(db, 'erp_inventory', 'meta')).catch(() => null),
    ]);

    const legacyBundle: Record<string, any> = {
      projects: projSnap?.exists() ? projSnap.data() : {},
      procurement: procSnap?.exists() ? procSnap.data() : {},
      operations: opsSnap?.exists() ? opsSnap.data() : {},
      hr: hrSnap?.exists() ? hrSnap.data() : {},
      commercial: commSnap?.exists() ? commSnap.data() : {},
      productivity: prodSnap?.exists() ? prodSnap.data() : {},
    };

    // Reconstruir chunks legados de inventario si existen
    let legacyChunkProducts: any[] = [];
    if (invMetaSnap && invMetaSnap.exists()) {
      const chunkCount = Number(invMetaSnap.data()?.chunkCount || 0);
      if (chunkCount > 0) {
        const chunkSnaps = await Promise.all(
          Array.from({ length: chunkCount }, (_, i) =>
            getDoc(doc(db, 'erp_inventory', `chunk_${i}`)).catch(() => null)
          )
        );
        chunkSnaps.forEach((cs) => {
          if (cs && cs.exists() && Array.isArray(cs.data()?.items)) {
            legacyChunkProducts.push(...cs.data()!.items);
          }
        });
      }
    }

    // 2. Respaldo automático obligatorio previo a la migración (Regla 14)
    const backup = await createSystemBackup(
      'granular_migration_v1',
      'Snapshot preventivo previo a desmantelamiento de mega-documentos erp_modules/*',
      { legacyBundle, legacyProductsCount: legacyChunkProducts.length },
      actorId,
      'Migración Automática Sprint 0.4'
    );

    // 3. Migrar colecciones raíz granulares
    const pData = legacyBundle.projects || {};
    const prData = legacyBundle.procurement || {};
    const oData = legacyBundle.operations || {};
    const hData = legacyBundle.hr || {};
    const cData = legacyBundle.commercial || {};
    const pdData = legacyBundle.productivity || {};

    counts.projects = await writeBatchItems(GRANULAR_COLLECTIONS.projects, pData.projects || [], actorId);
    counts.tasks = await writeBatchItems(GRANULAR_COLLECTIONS.tasks, pData.tasks || [], actorId);
    counts.milestones = await writeBatchItems(GRANULAR_COLLECTIONS.milestones, pData.milestones || [], actorId);

    // Subcolecciones de proyecto: Entregables y Asistentes de Capacitación (fuera de dynamicData)
    let deliverableCount = 0;
    let attendeeCount = 0;
    for (const proj of pData.projects || []) {
      const dyn = proj?.dynamicData || {};
      if (Array.isArray(dyn.deliverables) && dyn.deliverables.length > 0) {
        for (const deliv of dyn.deliverables) {
          if (deliv?.id) {
            await saveProjectSubcollectionItem(proj.id, PROJECT_SUBCOLLECTIONS.deliverables, deliv, actorId);
            deliverableCount += 1;
          }
        }
      }
      if (Array.isArray(dyn.attendees) && dyn.attendees.length > 0) {
        for (const att of dyn.attendees) {
          if (att?.id) {
            await saveProjectSubcollectionItem(proj.id, PROJECT_SUBCOLLECTIONS.trainingAttendees, att, actorId);
            attendeeCount += 1;
          }
        }
      }
    }
    counts.projectDeliverables = deliverableCount;
    counts.projectTrainingAttendees = attendeeCount;

    counts.purchaseOrders = await writeBatchItems(GRANULAR_COLLECTIONS.purchaseOrders, prData.purchaseOrders || [], actorId);
    counts.requisitions = await writeBatchItems(GRANULAR_COLLECTIONS.requisitions, prData.requisitions || [], actorId);
    counts.equipment = await writeBatchItems(GRANULAR_COLLECTIONS.equipment, prData.equipment || [], actorId);
    counts.partners = await writeBatchItems(GRANULAR_COLLECTIONS.partners, prData.partners || [], actorId);
    counts.inventoryWriteOffs = await writeBatchItems(GRANULAR_COLLECTIONS.inventoryWriteOffs, prData.inventoryWriteOffs || [], actorId);

    if (legacyChunkProducts.length > 0) {
      counts.products = await writeBatchItems(GRANULAR_COLLECTIONS.products, legacyChunkProducts, actorId);
    }

    counts.timesheets = await writeBatchItems(GRANULAR_COLLECTIONS.timesheets, oData.timesheets || [], actorId);
    counts.expenses = await writeBatchItems(GRANULAR_COLLECTIONS.expenses, oData.expenses || [], actorId);
    counts.ddrs = await writeBatchItems(GRANULAR_COLLECTIONS.ddrs, oData.ddrs || [], actorId);
    counts.remissions = await writeBatchItems(GRANULAR_COLLECTIONS.remissions, oData.remissions || [], actorId);
    if (Array.isArray(oData.workOrders) && oData.workOrders.length > 0) {
      counts.workOrders = await writeBatchItems(GRANULAR_COLLECTIONS.workOrders, oData.workOrders, actorId);
    }

    counts.employees = await writeBatchItems(GRANULAR_COLLECTIONS.employees, hData.employees || [], actorId);
    counts.novelties = await writeBatchItems(GRANULAR_COLLECTIONS.novelties, hData.novelties || [], actorId);
    counts.sstInspections = await writeBatchItems(GRANULAR_COLLECTIONS.sstInspections, hData.sstInspections || [], actorId);
    counts.jobPositions = await writeBatchItems(GRANULAR_COLLECTIONS.jobPositions, hData.jobPositions || [], actorId);
    counts.candidates = await writeBatchItems(GRANULAR_COLLECTIONS.candidates, hData.candidates || [], actorId);

    counts.opportunities = await writeBatchItems(GRANULAR_COLLECTIONS.opportunities, cData.opportunities || [], actorId);
    counts.contacts = await writeBatchItems(GRANULAR_COLLECTIONS.contacts, cData.contacts || [], actorId);
    counts.leads = await writeBatchItems(GRANULAR_COLLECTIONS.leads, cData.leads || [], actorId);

    counts.todos = await writeBatchItems(GRANULAR_COLLECTIONS.todos, pdData.todos || [], actorId);
    counts.calendarEvents = await writeBatchItems(GRANULAR_COLLECTIONS.calendarEvents, pdData.calendarEvents || [], actorId);
    counts.documents = await writeBatchItems(GRANULAR_COLLECTIONS.documents, pdData.documents || [], actorId);
    counts.chatGroups = await writeBatchItems(GRANULAR_COLLECTIONS.chatGroups, pdData.chatGroups || [], actorId);

    if (delSnap && delSnap.exists() && Array.isArray(delSnap.data()?.deletedIds)) {
      await setDoc(
        doc(db, GRANULAR_COLLECTIONS.erpConfig, 'deleted_registry'),
        {
          id: 'deleted_registry',
          deletedIds: delSnap.data()!.deletedIds,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }

    // 4. Migrar datos atrapados en localStorage si existían en el navegador actual
    if (typeof localStorage !== 'undefined') {
      const migrateLocalJson = async (key: string, targetCollection: string) => {
        try {
          const raw = localStorage.getItem(key);
          if (!raw) return 0;
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const c = await writeBatchItems(targetCollection, parsed, actorId);
            return c;
          }
        } catch {}
        return 0;
      };

      counts.dianInvoices = await migrateLocalJson('inteckno_dian_radian_invoices_v1', GRANULAR_COLLECTIONS.dianInvoices);
      counts.dianSupportDocuments = await migrateLocalJson('inteckno_dian_support_documents_v1', GRANULAR_COLLECTIONS.dianSupportDocuments);
      counts.dianPayroll = await migrateLocalJson('inteckno_dian_electronic_payroll_v1', GRANULAR_COLLECTIONS.dianPayroll);

      // Carpetas de Documentos
      try {
        const customRaw = localStorage.getItem('inteckno_custom_folders');
        const deletedRaw = localStorage.getItem('inteckno_deleted_folders');
        const overridesRaw = localStorage.getItem('inteckno_folder_overrides');
        if (customRaw || deletedRaw || overridesRaw) {
          await setDoc(
            doc(db, GRANULAR_COLLECTIONS.documentFolders, 'tree_config'),
            {
              id: 'tree_config',
              customFolders: customRaw ? JSON.parse(customRaw) : [],
              deletedFolderIds: deletedRaw ? JSON.parse(deletedRaw) : [],
              folderOverrides: overridesRaw ? JSON.parse(overridesRaw) : {},
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
          localStorage.removeItem('inteckno_custom_folders');
          localStorage.removeItem('inteckno_deleted_folders');
          localStorage.removeItem('inteckno_folder_overrides');
        }
      } catch {}

      // Limpiar snapshot monolítico localStorage para liberar cuota del navegador
      try {
        localStorage.removeItem('ITK_ERP_STATE_V2');
      } catch {}
    }

    // 5. Marcar migración completada de forma idempotente
    await setDoc(
      migrationFlagRef,
      {
        id: 'granular_migration_v1',
        completed: true,
        migratedAt: new Date().toISOString(),
        migratedBy: actorId,
        backupCreated: Boolean(backup),
        counts,
      },
      { merge: true }
    );

    return { skipped: false, backupCreated: Boolean(backup), counts };
  } catch (err) {
    console.error('[Migration] Error en migración hacia colecciones granulares:', err);
    return { skipped: false, counts };
  }
}
