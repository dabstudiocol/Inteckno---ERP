import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import {
  syncSingleUserClaims,
  recomputeProjectAggregatesAdmin,
} from '../controllers/adminOpsController';

/**
 * Trigger automático: al crear o actualizar un documento en `users/{userId}`,
 * sincroniza sus Firebase Auth Custom Claims (`role`, `erpUserId`, `active`, `admin`).
 */
export const syncUserCustomClaims = onDocumentWritten(
  {
    document: 'users/{userId}',
    region: 'us-central1',
    memory: '256MiB',
  },
  async (event) => {
    const userId = event.params.userId;
    const afterData = event.data?.after.exists ? event.data.after.data() : null;
    if (!afterData) return;

    try {
      await syncSingleUserClaims(userId, afterData as Record<string, unknown>);
    } catch (err) {
      console.error(`[syncUserCustomClaims] Error sincronizando claims de users/${userId}:`, err);
    }
  }
);

/**
 * Trigger de agregados: recalcula `projects/{projectId}.aggregates` al escribir en `cost_items`.
 */
export const onProjectCostItemWrite = onDocumentWritten(
  {
    document: 'projects/{projectId}/cost_items/{itemId}',
    region: 'us-central1',
    memory: '256MiB',
  },
  async (event) => {
    const projectId = event.params.projectId;
    if (!projectId) return;
    try {
      await recomputeProjectAggregatesAdmin(projectId);
    } catch (err) {
      console.error(`[onProjectCostItemWrite] Error recalculando agregados de ${projectId}:`, err);
    }
  }
);

/**
 * Trigger de agregados: recalcula `projects/{projectId}.aggregates` al escribir en `wbs_tasks`.
 */
export const onProjectWbsTaskWrite = onDocumentWritten(
  {
    document: 'projects/{projectId}/wbs_tasks/{taskId}',
    region: 'us-central1',
    memory: '256MiB',
  },
  async (event) => {
    const projectId = event.params.projectId;
    if (!projectId) return;
    try {
      await recomputeProjectAggregatesAdmin(projectId);
    } catch (err) {
      console.error(`[onProjectWbsTaskWrite] Error recalculando agregados de ${projectId}:`, err);
    }
  }
);

/**
 * Trigger de agregados: recalcula `projects/{projectId}.aggregates` al escribir en `change_orders`.
 */
export const onProjectChangeOrderWrite = onDocumentWritten(
  {
    document: 'projects/{projectId}/change_orders/{coId}',
    region: 'us-central1',
    memory: '256MiB',
  },
  async (event) => {
    const projectId = event.params.projectId;
    if (!projectId) return;
    try {
      await recomputeProjectAggregatesAdmin(projectId);
    } catch (err) {
      console.error(`[onProjectChangeOrderWrite] Error recalculando agregados de ${projectId}:`, err);
    }
  }
);
