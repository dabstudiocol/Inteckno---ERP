import { reportSyncError } from '../../services/syncErrorReporter';
/**
 * SLICE DE SINCRONIZACIÓN GRANULAR EN TIEMPO REAL POR DOMINIO
 * - Acota cada colección con límites estrictos (maxDocs) y suscripción perezosa por módulo activo.
 * - Centraliza suscripciones compartidas (como `compliance_due_diligence`) para evitar listeners duplicados.
 */

import { Unsubscribe } from 'firebase/firestore';
import {
  GRANULAR_COLLECTIONS,
  syncGranularCollection,
  subscribeToGranularCollection,
} from '../../services/granularRepositories';
import { subscribeGranularCollection } from '../../services/bloqueB2Repositories';
import type { DueDiligenceRecord } from '../../../types/compliance';

export type ErpDomainSliceKey =
  | 'projects'
  | 'procurement'
  | 'operations'
  | 'hr'
  | 'commercial'
  | 'productivity';

interface DomainCollectionSpec {
  payloadKey: string;
  collection: string;
  maxDocs: number;
}

const DOMAIN_COLLECTION_MAP: Record<ErpDomainSliceKey, DomainCollectionSpec[]> = {
  projects: [
    { payloadKey: 'projects', collection: GRANULAR_COLLECTIONS.projects, maxDocs: 120 },
    { payloadKey: 'tasks', collection: GRANULAR_COLLECTIONS.tasks, maxDocs: 250 },
    { payloadKey: 'milestones', collection: GRANULAR_COLLECTIONS.milestones, maxDocs: 200 },
  ],
  procurement: [
    { payloadKey: 'purchaseOrders', collection: GRANULAR_COLLECTIONS.purchaseOrders, maxDocs: 200 },
    { payloadKey: 'requisitions', collection: GRANULAR_COLLECTIONS.requisitions, maxDocs: 200 },
    { payloadKey: 'equipment', collection: GRANULAR_COLLECTIONS.equipment, maxDocs: 200 },
    { payloadKey: 'partners', collection: GRANULAR_COLLECTIONS.partners, maxDocs: 250 },
    { payloadKey: 'inventoryWriteOffs', collection: GRANULAR_COLLECTIONS.inventoryWriteOffs, maxDocs: 150 },
  ],
  operations: [
    { payloadKey: 'timesheets', collection: GRANULAR_COLLECTIONS.timesheets, maxDocs: 250 },
    { payloadKey: 'expenses', collection: GRANULAR_COLLECTIONS.expenses, maxDocs: 200 },
    { payloadKey: 'ddrs', collection: GRANULAR_COLLECTIONS.ddrs, maxDocs: 150 },
    { payloadKey: 'remissions', collection: GRANULAR_COLLECTIONS.remissions, maxDocs: 200 },
  ],
  hr: [
    { payloadKey: 'employees', collection: GRANULAR_COLLECTIONS.employees, maxDocs: 200 },
    { payloadKey: 'novelties', collection: GRANULAR_COLLECTIONS.novelties, maxDocs: 150 },
    { payloadKey: 'sstInspections', collection: GRANULAR_COLLECTIONS.sstInspections, maxDocs: 150 },
    { payloadKey: 'jobPositions', collection: GRANULAR_COLLECTIONS.jobPositions, maxDocs: 100 },
    { payloadKey: 'candidates', collection: GRANULAR_COLLECTIONS.candidates, maxDocs: 150 },
  ],
  commercial: [
    { payloadKey: 'opportunities', collection: GRANULAR_COLLECTIONS.opportunities, maxDocs: 200 },
    { payloadKey: 'contacts', collection: GRANULAR_COLLECTIONS.contacts, maxDocs: 250 },
    { payloadKey: 'leads', collection: GRANULAR_COLLECTIONS.leads, maxDocs: 200 },
  ],
  productivity: [
    { payloadKey: 'todos', collection: GRANULAR_COLLECTIONS.todos, maxDocs: 200 },
    { payloadKey: 'calendarEvents', collection: GRANULAR_COLLECTIONS.calendarEvents, maxDocs: 200 },
    { payloadKey: 'documents', collection: GRANULAR_COLLECTIONS.documents, maxDocs: 150 },
    { payloadKey: 'chatGroups', collection: GRANULAR_COLLECTIONS.chatGroups, maxDocs: 100 },
  ],
};

/**
 * Determina qué dominios granulares necesita suscribir un módulo activo (lazy subscription).
 */
export function resolveDomainsForModule(moduleId: string): ErpDomainSliceKey[] {
  const id = (moduleId || '').toLowerCase();
  if (id === 'tableros' || id === 'dashboard') {
    return ['projects', 'procurement', 'operations', 'commercial'];
  }
  if (id === 'proyectos' || id === 'planeacion' || id === 'eam') {
    return ['projects', 'operations'];
  }
  if (id === 'compras' || id === 'requisiciones' || id === 'inventario' || id === 'proveedores') {
    return ['projects', 'procurement'];
  }
  if (id === 'registro-horas' || id === 'gastos' || id === 'hseq') {
    return ['projects', 'operations', 'hr'];
  }
  if (id === 'crm' || id === 'contactos' || id === 'negocios-internacionales' || id === 'radar-oportunidades') {
    return ['commercial', 'projects'];
  }
  if (id === 'talento-humano' || id === 'cargos' || id === 'mi-perfil') {
    return ['hr'];
  }
  if (id === 'contabilidad' || id === 'facturacion') {
    return ['projects', 'procurement', 'operations', 'hr'];
  }
  if (id === 'calendario' || id === 'actividades' || id === 'documentos' || id === 'conversaciones') {
    return ['productivity', 'projects'];
  }
  return ['projects', 'productivity'];
}

/**
 * Sincroniza un dominio completo escribiendo delta-only en sus colecciones raíz granulares.
 */
export async function syncDomainSliceGranular(
  domain: ErpDomainSliceKey,
  payload: Record<string, any>,
  userId?: string
): Promise<boolean> {
  const mappings = DOMAIN_COLLECTION_MAP[domain];
  if (!mappings) return false;

  const jobs = mappings
    .filter(({ payloadKey }) => Array.isArray(payload[payloadKey]))
    .map(({ payloadKey, collection }) =>
      syncGranularCollection(collection, payload[payloadKey], userId)
    );

  const results = await Promise.all(jobs);
  return results.every(Boolean);
}

/**
 * Suscribe listeners granulares acotados en tiempo real para las colecciones de un dominio
 * y agrupa los cambios en el formato esperado por `erpStore.tsx`.
 */
export function subscribeDomainSliceGranular(
  domain: ErpDomainSliceKey,
  onUpdate: (partialPayload: Record<string, any[]>) => void
): Unsubscribe {
  const mappings = DOMAIN_COLLECTION_MAP[domain];
  if (!mappings) return () => {};

  const unsubs: Unsubscribe[] = [];
  mappings.forEach(({ payloadKey, collection, maxDocs }) => {
    const unsub = subscribeToGranularCollection<any>(
      collection,
      (items) => {
        onUpdate({ [payloadKey]: items });
      },
      { maxDocs }
    );
    if (unsub) unsubs.push(unsub);
  });

  return () => {
    unsubs.forEach((u) => {
      try {
        u();
      } catch (err) {
        reportSyncError('cloudGranularSync', err);
      }
    });
  };
}

// ============================================================================
// SUSCRIPCIÓN ÚNICA COMPARTIDA PARA `compliance_due_diligence` (CERO DUPLICADOS)
// ============================================================================

let sharedDueDiligenceData: DueDiligenceRecord[] = [];
let sharedDueDiligenceUnsub: (() => void) | null = null;
const dueDiligenceSubscribers = new Set<(records: DueDiligenceRecord[]) => void>();

/**
 * Mantiene un ÚNICO listener acotado (`limit(250)`) para `compliance_due_diligence`
 * compartido por todos los modales de Compras, Comercial y Cumplimiento.
 */
export function subscribeComplianceDueDiligenceShared(
  onData: (records: DueDiligenceRecord[]) => void
): () => void {
  dueDiligenceSubscribers.add(onData);
  if (sharedDueDiligenceData.length > 0) {
    onData(sharedDueDiligenceData);
  }

  if (!sharedDueDiligenceUnsub) {
    sharedDueDiligenceUnsub = subscribeGranularCollection<DueDiligenceRecord>(
      'compliance_due_diligence',
      (items) => {
        sharedDueDiligenceData = items;
        dueDiligenceSubscribers.forEach((cb) => {
          try {
            cb(items);
          } catch (err) {
            reportSyncError('cloudGranularSync:dueDiligence', err);
          }
        });
      },
      { maxDocs: 250 }
    );
  }

  return () => {
    dueDiligenceSubscribers.delete(onData);
    if (dueDiligenceSubscribers.size === 0 && sharedDueDiligenceUnsub) {
      sharedDueDiligenceUnsub();
      sharedDueDiligenceUnsub = null;
    }
  };
}
