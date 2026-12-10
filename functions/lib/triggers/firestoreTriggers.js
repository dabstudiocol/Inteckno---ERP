"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onProjectChangeOrderWrite = exports.onProjectWbsTaskWrite = exports.onProjectCostItemWrite = exports.syncUserCustomClaims = void 0;
const firestore_1 = require("firebase-functions/v2/firestore");
const adminOpsController_1 = require("../controllers/adminOpsController");
/**
 * Trigger automático: al crear o actualizar un documento en `users/{userId}`,
 * sincroniza sus Firebase Auth Custom Claims (`role`, `erpUserId`, `active`, `admin`).
 */
exports.syncUserCustomClaims = (0, firestore_1.onDocumentWritten)({
    document: 'users/{userId}',
    region: 'us-central1',
    memory: '256MiB',
}, async (event) => {
    const userId = event.params.userId;
    const afterData = event.data?.after.exists ? event.data.after.data() : null;
    if (!afterData)
        return;
    try {
        await (0, adminOpsController_1.syncSingleUserClaims)(userId, afterData);
    }
    catch (err) {
        console.error(`[syncUserCustomClaims] Error sincronizando claims de users/${userId}:`, err);
    }
});
/**
 * Trigger de agregados: recalcula `projects/{projectId}.aggregates` al escribir en `cost_items`.
 */
exports.onProjectCostItemWrite = (0, firestore_1.onDocumentWritten)({
    document: 'projects/{projectId}/cost_items/{itemId}',
    region: 'us-central1',
    memory: '256MiB',
}, async (event) => {
    const projectId = event.params.projectId;
    if (!projectId)
        return;
    try {
        await (0, adminOpsController_1.recomputeProjectAggregatesAdmin)(projectId);
    }
    catch (err) {
        console.error(`[onProjectCostItemWrite] Error recalculando agregados de ${projectId}:`, err);
    }
});
/**
 * Trigger de agregados: recalcula `projects/{projectId}.aggregates` al escribir en `wbs_tasks`.
 */
exports.onProjectWbsTaskWrite = (0, firestore_1.onDocumentWritten)({
    document: 'projects/{projectId}/wbs_tasks/{taskId}',
    region: 'us-central1',
    memory: '256MiB',
}, async (event) => {
    const projectId = event.params.projectId;
    if (!projectId)
        return;
    try {
        await (0, adminOpsController_1.recomputeProjectAggregatesAdmin)(projectId);
    }
    catch (err) {
        console.error(`[onProjectWbsTaskWrite] Error recalculando agregados de ${projectId}:`, err);
    }
});
/**
 * Trigger de agregados: recalcula `projects/{projectId}.aggregates` al escribir en `change_orders`.
 */
exports.onProjectChangeOrderWrite = (0, firestore_1.onDocumentWritten)({
    document: 'projects/{projectId}/change_orders/{coId}',
    region: 'us-central1',
    memory: '256MiB',
}, async (event) => {
    const projectId = event.params.projectId;
    if (!projectId)
        return;
    try {
        await (0, adminOpsController_1.recomputeProjectAggregatesAdmin)(projectId);
    }
    catch (err) {
        console.error(`[onProjectChangeOrderWrite] Error recalculando agregados de ${projectId}:`, err);
    }
});
//# sourceMappingURL=firestoreTriggers.js.map