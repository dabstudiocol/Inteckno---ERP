import { reportSyncError } from '../../services/syncErrorReporter';
/**
 * SLICE DE SINCRONIZACIÓN GRANULAR EN TIEMPO REAL POR DOMINIO
 * - Desacopla de `erpStore.tsx` las suscripciones y sincronizaciones de Firestore por colección granular,
 *   erradicando el patrón de mega-documentos `erp_modules/*`.
 */

import { Unsubscribe } from 'firebase/firestore';
import {
  GRANULAR_COLLECTIONS,
  syncGranularCollection,
  subscribeToGranularCollection,
} from '../../services/granularRepositories';

export type ErpDomainSliceKey =
  | 'projects'
  | 'procurement'
  | 'operations'
  | 'hr'
  | 'commercial'
  | 'productivity';

const DOMAIN_COLLECTION_MAP: Record<ErpDomainSliceKey, Array<{ payloadKey: string; collection: string }>> = {
  projects: [
    { payloadKey: 'projects', collection: GRANULAR_COLLECTIONS.projects },
    { payloadKey: 'tasks', collection: GRANULAR_COLLECTIONS.tasks },
    { payloadKey: 'milestones', collection: GRANULAR_COLLECTIONS.milestones },
  ],
  procurement: [
    { payloadKey: 'purchaseOrders', collection: GRANULAR_COLLECTIONS.purchaseOrders },
    { payloadKey: 'requisitions', collection: GRANULAR_COLLECTIONS.requisitions },
    { payloadKey: 'equipment', collection: GRANULAR_COLLECTIONS.equipment },
    { payloadKey: 'partners', collection: GRANULAR_COLLECTIONS.partners },
    { payloadKey: 'inventoryWriteOffs', collection: GRANULAR_COLLECTIONS.inventoryWriteOffs },
  ],
  operations: [
    { payloadKey: 'timesheets', collection: GRANULAR_COLLECTIONS.timesheets },
    { payloadKey: 'expenses', collection: GRANULAR_COLLECTIONS.expenses },
    { payloadKey: 'ddrs', collection: GRANULAR_COLLECTIONS.ddrs },
    { payloadKey: 'remissions', collection: GRANULAR_COLLECTIONS.remissions },
  ],
  hr: [
    { payloadKey: 'employees', collection: GRANULAR_COLLECTIONS.employees },
    { payloadKey: 'novelties', collection: GRANULAR_COLLECTIONS.novelties },
    { payloadKey: 'sstInspections', collection: GRANULAR_COLLECTIONS.sstInspections },
    { payloadKey: 'jobPositions', collection: GRANULAR_COLLECTIONS.jobPositions },
    { payloadKey: 'candidates', collection: GRANULAR_COLLECTIONS.candidates },
  ],
  commercial: [
    { payloadKey: 'opportunities', collection: GRANULAR_COLLECTIONS.opportunities },
    { payloadKey: 'contacts', collection: GRANULAR_COLLECTIONS.contacts },
    { payloadKey: 'leads', collection: GRANULAR_COLLECTIONS.leads },
  ],
  productivity: [
    { payloadKey: 'todos', collection: GRANULAR_COLLECTIONS.todos },
    { payloadKey: 'calendarEvents', collection: GRANULAR_COLLECTIONS.calendarEvents },
    { payloadKey: 'documents', collection: GRANULAR_COLLECTIONS.documents },
    { payloadKey: 'chatGroups', collection: GRANULAR_COLLECTIONS.chatGroups },
  ],
};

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
 * Suscribe listeners granulares en tiempo real para todas las colecciones de un dominio
 * y agrupa los cambios en el formato esperado por `erpStore.tsx`.
 */
export function subscribeDomainSliceGranular(
  domain: ErpDomainSliceKey,
  onUpdate: (partialPayload: Record<string, any[]>) => void
): Unsubscribe {
  const mappings = DOMAIN_COLLECTION_MAP[domain];
  if (!mappings) return () => {};

  const unsubs: Unsubscribe[] = [];
  mappings.forEach(({ payloadKey, collection }) => {
    const unsub = subscribeToGranularCollection<any>(collection, (items) => {
      onUpdate({ [payloadKey]: items });
    });
    if (unsub) unsubs.push(unsub);
  });

  return () => {
    unsubs.forEach((u) => {
      try {
        u();
      } catch (err) { reportSyncError('cloudGranularSync', err); }
    });
  };
}
