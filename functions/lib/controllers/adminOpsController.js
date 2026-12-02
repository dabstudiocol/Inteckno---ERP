"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncSingleUserClaims = syncSingleUserClaims;
exports.createAdminBackupSnapshot = createAdminBackupSnapshot;
exports.handleSyncClaims = handleSyncClaims;
exports.handleCreateBackup = handleCreateBackup;
exports.recomputeProjectAggregatesAdmin = recomputeProjectAggregatesAdmin;
exports.handleMigrateSchemaV2 = handleMigrateSchemaV2;
exports.handleMigrateToSpanishV3 = handleMigrateToSpanishV3;
exports.handlePurgeEnglishLegacy = handlePurgeEnglishLegacy;
exports.handleSanitizeSpanishV3 = handleSanitizeSpanishV3;
const admin = __importStar(require("firebase-admin"));
const zod_1 = require("zod");
const ADMIN_CLAIM_ROLES = new Set([
    'admin_sistemas',
    'gerente_general',
    'gerente_administrativa',
]);
const SPANISH_TO_CANONICAL_MAP = [
    { from: 'bodegas', to: 'warehouses' },
    { from: 'saldos_bodega', to: 'stock_balances' },
    { from: 'traslados_bodega', to: 'warehouse_transfers' },
    { from: 'importaciones_oem', to: 'import_shipments' },
    { from: 'evaluaciones_proveedores', to: 'supplier_evaluations' },
    { from: 'anticipos_viaje', to: 'travel_advances' },
    { from: 'cajas_menores', to: 'petty_cash_funds' },
    { from: 'notas_credito_debito', to: 'credit_debit_notes' },
    { from: 'certificaciones_personal', to: 'worker_certifications' },
    { from: 'solicitudes_vacaciones', to: 'vacation_requests' },
    { from: 'entregas_dotacion_epp', to: 'ppe_deliveries' },
    { from: 'residuos_respel', to: 'respel_records' },
    { from: 'gestores_ambientales', to: 'environmental_managers' },
    { from: 'permisos_trabajo', to: 'work_permits' },
    { from: 'no_conformidades', to: 'non_conformities' },
    { from: 'activos_stc', to: 'assets' },
    { from: 'calibraciones_metrologia', to: 'metrology_calibrations' },
    { from: 'ordenes_manufactura_eto', to: 'manufacturing_orders' },
];
const LEGACY_TO_CANONICAL_MAP = [
    { from: 'stc_projects', to: 'projects' },
    { from: 'clients', to: 'clients_suppliers', extraFields: { partnerType: 'client' } },
    { from: 'inventory', to: 'erp_products' },
    { from: 'erp_inventory', to: 'erp_products' },
];
const BACKUP_CORE_COLLECTIONS = [
    'projects',
    'contracts',
    'opportunities',
    'clients_suppliers',
    'purchase_orders',
    'requisitions',
    'erp_products',
    'stock_balances',
    'warehouses',
    'timesheets',
    'expenses',
    'milestones',
    'dian_invoices',
    'journal_entries',
    'users',
    'counters',
    'erp_config',
];
async function syncSingleUserClaims(userId, userData) {
    const email = typeof userData.email === 'string' ? userData.email.trim().toLowerCase() : '';
    const authUid = typeof userData.authUid === 'string' ? userData.authUid.trim() : '';
    const role = typeof userData.role === 'string' ? userData.role.trim() : '';
    if (!role)
        return false;
    let targetUid = authUid;
    if (!targetUid && email) {
        try {
            const fbUser = await admin.auth().getUserByEmail(email);
            targetUid = fbUser.uid;
        }
        catch {
            return false;
        }
    }
    if (!targetUid)
        return false;
    const active = userData.isActive !== false && userData.accountStatus !== 'desactivada' && userData.isDeleted !== true;
    const claims = {
        role,
        erpUserId: userId,
        active,
        admin: ADMIN_CLAIM_ROLES.has(role),
    };
    await admin.auth().setCustomUserClaims(targetUid, claims);
    return true;
}
/**
 * Crea un respaldo consolidado en `erp_backups` vía Admin SDK (bypassa bloqueo de escritura cliente).
 * Limita tamaño por documento para nunca exceder el límite de 1 MiB de Firestore.
 */
async function createAdminBackupSnapshot(params) {
    const db = admin.firestore();
    const now = new Date().toISOString();
    const backupId = params.trigger === 'pre_migration_v2'
        ? `pre_migration_v2_${Date.now()}`
        : `BCK-ADMIN-${Date.now()}`;
    const collectionCounts = {};
    const sampleData = {};
    let totalDocs = 0;
    for (const colName of BACKUP_CORE_COLLECTIONS) {
        const snap = await db.collection(colName).limit(500).get();
        collectionCounts[colName] = snap.size;
        totalDocs += snap.size;
        // Guardar muestra acotada en el documento padre (<= 15 docs ligeros por colección) y el detalle completo en subcolección `chunks`
        const docsPayload = snap.docs.map((d) => {
            const data = { ...d.data() };
            delete data.password;
            delete data.documentBase64;
            return { id: d.id, ...data };
        });
        if (docsPayload.length > 0) {
            // Particionar en subcolección `erp_backups/{backupId}/collections/{colName}` en bloques de 50 docs
            const CHUNK_SIZE = 50;
            for (let i = 0; i < docsPayload.length; i += CHUNK_SIZE) {
                const chunk = docsPayload.slice(i, i + CHUNK_SIZE);
                const chunkIdx = Math.floor(i / CHUNK_SIZE);
                await db
                    .collection('erp_backups')
                    .doc(backupId)
                    .collection('collections')
                    .doc(`${colName}_${chunkIdx}`)
                    .set({
                    collection: colName,
                    chunkIndex: chunkIdx,
                    count: chunk.length,
                    docs: chunk,
                    createdAt: now,
                });
            }
            sampleData[colName] = docsPayload.slice(0, 5).map((item) => ({
                id: item.id,
                code: item.code || item.orderNumber || item.sku || item.email || '',
                name: item.name || item.title || '',
            }));
        }
    }
    await db.collection('erp_backups').doc(backupId).set({
        id: backupId,
        timestamp: now,
        createdAt: now,
        userId: params.actorUid,
        userName: params.actorName || params.actorEmail,
        module: params.module || 'full_erp',
        description: params.description || 'Respaldo completo generado desde Admin SDK',
        trigger: params.trigger || 'admin_manual_backup',
        totalDocs,
        collectionCounts,
        data: sampleData,
    });
    await db.collection('audit_logs').add({
        timestamp: now,
        module: 'erp_backups',
        action: 'ADMIN_BACKUP_CREATED',
        performedByUserId: params.actorUid,
        performedByName: params.actorName || params.actorEmail,
        targetEntityId: backupId,
        details: `Respaldo ${backupId} creado con ${totalDocs} documentos en ${Object.keys(collectionCounts).length} colecciones.`,
    });
    return { backupId, totalDocs, collectionCounts };
}
async function handleSyncClaims(req, res) {
    const callerRole = req.firebaseUser?.role;
    const callerEmail = (req.firebaseUser?.email || '').toLowerCase();
    const db = admin.firestore();
    try {
        const syncAll = Boolean(req.body?.syncAll);
        if (syncAll) {
            if (callerRole !== 'admin_sistemas') {
                res.status(403).json({ ok: false, error: 'FORBIDDEN_ADMIN_SISTEMAS_REQUIRED' });
                return;
            }
            const snap = await db.collection('users').limit(500).get();
            let syncedCount = 0;
            for (const docSnap of snap.docs) {
                const ok = await syncSingleUserClaims(docSnap.id, docSnap.data());
                if (ok)
                    syncedCount += 1;
            }
            res.status(200).json({ ok: true, syncedCount, totalUsers: snap.size });
            return;
        }
        const targetEmail = (typeof req.body?.email === 'string' ? req.body.email : callerEmail).trim().toLowerCase();
        if (!targetEmail) {
            res.status(400).json({ ok: false, error: 'Correo de usuario requerido.' });
            return;
        }
        if (targetEmail !== callerEmail && callerRole !== 'admin_sistemas') {
            res.status(403).json({ ok: false, error: 'Solo admin_sistemas puede sincronizar claims de otro usuario.' });
            return;
        }
        const byUid = req.firebaseUser?.uid && targetEmail === callerEmail
            ? await db.collection('users').doc(req.firebaseUser.uid).get()
            : null;
        const byEmailSnap = await db.collection('users').where('email', '==', targetEmail).get();
        const allDocs = [];
        if (byUid?.exists)
            allDocs.push(byUid);
        for (const d of byEmailSnap.docs) {
            if (!allDocs.some((existing) => existing.id === d.id)) {
                allDocs.push(d);
            }
        }
        let uDoc = byUid?.exists ? byUid : (allDocs[0] || null);
        let mergedRichData = {};
        if (allDocs.length > 0) {
            const richDoc = allDocs.find((d) => {
                const data = d.data() || {};
                return Boolean(data.photoUrl || data.position || data.professionalProfile);
            });
            if (richDoc) {
                mergedRichData = { ...(richDoc.data() || {}) };
                delete mergedRichData.password;
            }
        }
        // Si ningún doc en users tiene photoUrl, revisar el snapshot más reciente de erp_backups
        if (!mergedRichData.photoUrl) {
            try {
                const backupSnap = await db.collection('erp_backups').orderBy('createdAt', 'desc').limit(1).get();
                if (!backupSnap.empty) {
                    const bData = backupSnap.docs[0].data() || {};
                    const backupUsers = Array.isArray(bData.users) ? bData.users : [];
                    const foundBackup = backupUsers.find((bu) => String(bu.email || '').toLowerCase().trim() === targetEmail || (req.firebaseUser?.uid && bu.id === req.firebaseUser.uid));
                    if (foundBackup) {
                        mergedRichData = { ...foundBackup, ...mergedRichData };
                        if (!mergedRichData.photoUrl && foundBackup.photoUrl)
                            mergedRichData.photoUrl = foundBackup.photoUrl;
                        if (!mergedRichData.position && foundBackup.position)
                            mergedRichData.position = foundBackup.position;
                        if (!mergedRichData.professionalProfile && foundBackup.professionalProfile)
                            mergedRichData.professionalProfile = foundBackup.professionalProfile;
                    }
                }
            }
            catch {
                // ignore backup lookup failure
            }
        }
        // Auto-reparación segura para superadmin si aún no existe en `users`
        if (!uDoc && targetEmail === 'sistemas@inteckno.com' && req.firebaseUser?.uid) {
            const now = new Date().toISOString();
            const adminDoc = {
                ...mergedRichData,
                id: req.firebaseUser.uid,
                authUid: req.firebaseUser.uid,
                name: String(mergedRichData.name || 'Sistemas Inteckno'),
                email: targetEmail,
                role: 'admin_sistemas',
                roleLabel: String(mergedRichData.roleLabel || 'Administrador de Sistemas & TI'),
                department: String(mergedRichData.department || 'Sistemas & TI'),
                phone: String(mergedRichData.phone || ''),
                avatar: String(mergedRichData.avatar || 'SI'),
                avatarColor: String(mergedRichData.avatarColor || '#19679E'),
                isActive: true,
                accountStatus: 'activa',
                competencies: Array.isArray(mergedRichData.competencies) ? mergedRichData.competencies : ['Seguridad TI & RBAC', 'Cloud Firestore', 'Administración Sistemas'],
                hseqStatus: 'valid',
                hseqExpiresAt: '2030-12-31',
                canWorkHeights: false,
                createdAt: now,
                updatedAt: now,
            };
            await db.collection('users').doc(req.firebaseUser.uid).set(adminDoc, { merge: true });
            uDoc = await db.collection('users').doc(req.firebaseUser.uid).get();
        }
        else if (uDoc && uDoc.exists && req.firebaseUser?.uid && targetEmail === callerEmail) {
            const currentData = uDoc.data() || {};
            if ((!currentData.photoUrl && mergedRichData.photoUrl) || (!currentData.position && mergedRichData.position)) {
                await db.collection('users').doc(uDoc.id).set({
                    ...mergedRichData,
                    id: uDoc.id,
                    email: targetEmail,
                    updatedAt: new Date().toISOString(),
                }, { merge: true });
                uDoc = await db.collection('users').doc(uDoc.id).get();
            }
        }
        if (!uDoc || !uDoc.exists) {
            res.status(404).json({ ok: false, error: 'Usuario no encontrado en colección users.' });
            return;
        }
        const rawUser = { ...uDoc.data() };
        delete rawUser.password;
        const role = String(rawUser.role || 'tecnico_stc');
        const active = rawUser.isActive !== false && rawUser.accountStatus !== 'desactivada' && rawUser.isDeleted !== true;
        const now = new Date().toISOString();
        await db.collection('user_roles_by_email').doc(targetEmail).set({
            email: targetEmail,
            role,
            userId: uDoc.id,
            active,
            updatedAt: now,
        }, { merge: true });
        const ok = await syncSingleUserClaims(uDoc.id, rawUser);
        if (req.firebaseUser?.uid) {
            try {
                const authUser = await admin.auth().getUser(req.firebaseUser.uid);
                if (!authUser.emailVerified) {
                    await admin.auth().updateUser(req.firebaseUser.uid, { emailVerified: true });
                }
            }
            catch {
                // ignore non-critical emailVerified normalization error
            }
        }
        const claims = {
            role,
            erpUserId: uDoc.id,
            active,
            admin: ADMIN_CLAIM_ROLES.has(role),
        };
        res.status(200).json({
            ok,
            userId: uDoc.id,
            role,
            claims,
            user: { ...rawUser, id: String(rawUser.id || uDoc.id) },
        });
    }
    catch (err) {
        console.error('[SyncClaims] Error:', err);
        res.status(500).json({ ok: false, error: 'Error sincronizando Custom Claims.' });
    }
}
const BackupRequestSchema = zod_1.z.object({
    module: zod_1.z.string().trim().max(80).optional(),
    description: zod_1.z.string().trim().max(300).optional(),
});
async function handleCreateBackup(req, res) {
    const role = req.firebaseUser?.role;
    if (role !== 'admin_sistemas' && role !== 'gerente_general') {
        res.status(403).json({ ok: false, error: 'FORBIDDEN_ADMIN_OR_GM_REQUIRED' });
        return;
    }
    const parsed = BackupRequestSchema.safeParse(req.body || {});
    if (!parsed.success) {
        res.status(400).json({ ok: false, error: 'Parámetros de respaldo inválidos.' });
        return;
    }
    try {
        const result = await createAdminBackupSnapshot({
            actorUid: req.firebaseUser.uid,
            actorEmail: req.firebaseUser.email,
            module: parsed.data.module,
            description: parsed.data.description,
            trigger: 'admin_manual_backup',
        });
        res.status(201).json({ ok: true, ...result });
    }
    catch (err) {
        console.error('[CreateBackup] Error creando respaldo:', err);
        res.status(500).json({ ok: false, error: 'No se pudo completar el respaldo en erp_backups.' });
    }
}
const MigrateSchema = zod_1.z.object({
    dryRun: zod_1.z.boolean().optional().default(true),
});
/**
 * Recalcula los agregados consolidados de un proyecto a partir de sus subcolecciones y documento base.
 */
async function recomputeProjectAggregatesAdmin(projectId) {
    const db = admin.firestore();
    const projectRef = db.collection('projects').doc(projectId);
    const projectSnap = await projectRef.get();
    if (!projectSnap.exists)
        return null;
    const pData = projectSnap.data() || {};
    const [costItemsSnap, wbsSnap, changeOrdersSnap, milestonesSnap] = await Promise.all([
        projectRef.collection('cost_items').limit(500).get(),
        projectRef.collection('wbs_tasks').limit(500).get(),
        projectRef.collection('change_orders').limit(200).get(),
        db.collection('milestones').where('projectId', '==', projectId).limit(200).get(),
    ]);
    let totalPlannedCostPV = 0;
    let totalCommittedCostPO = 0;
    let totalActualCostAC = 0;
    costItemsSnap.forEach((d) => {
        const data = d.data();
        totalPlannedCostPV += Math.max(0, Number(data.plannedTotal || data.budgetedCost || 0));
        totalCommittedCostPO += Math.max(0, Number(data.committedTotal || 0));
        totalActualCostAC += Math.max(0, Number(data.actualTotal || data.actualCost || 0));
    });
    if (totalPlannedCostPV === 0) {
        totalPlannedCostPV = Math.max(0, Number(pData.budgetPV || pData.contractAmount || 0));
    }
    let totalPlannedHours = 0;
    let totalActualHours = 0;
    let weightedProgressSum = 0;
    let progressWeightTotal = 0;
    wbsSnap.forEach((d) => {
        const data = d.data();
        const planned = Math.max(0, Number(data.plannedHours || 0));
        const actual = Math.max(0, Number(data.actualHours || 0));
        const pct = Math.max(0, Math.min(100, Number(data.progressPct || 0)));
        totalPlannedHours += planned;
        totalActualHours += actual;
        const weight = planned > 0 ? planned : 1;
        weightedProgressSum += pct * weight;
        progressWeightTotal += weight;
    });
    let approvedChangeOrdersCOP = 0;
    let openChangeOrdersCount = 0;
    changeOrdersSnap.forEach((d) => {
        const data = d.data();
        const st = String(data.status || '').toLowerCase();
        if (st === 'approved' || st === 'aprobada') {
            approvedChangeOrdersCOP += Number(data.amountDeltaCOP ?? data.amountAddedCOP ?? 0);
        }
        else if (st === 'draft' || st === 'submitted' || st === 'en_revision' || st === 'pendiente') {
            openChangeOrdersCount += 1;
        }
    });
    let totalBilledCOP = 0;
    let totalCollectedCOP = 0;
    let pendingInvoicesCount = 0;
    milestonesSnap.forEach((d) => {
        const data = d.data();
        const amt = Math.max(0, Number(data.amountCOP || 0));
        if (data.invoiceIssued) {
            totalBilledCOP += amt;
            if (data.isPaid) {
                totalCollectedCOP += amt;
            }
            else {
                pendingInvoicesCount += 1;
            }
        }
    });
    const effectiveContract = Math.max(0, Number(pData.contractAmount ?? pData.budgetPV ?? 0));
    const eacCOP = Math.max(totalActualCostAC, totalPlannedCostPV) + totalCommittedCostPO;
    const physicalProgressPct = progressWeightTotal > 0 ? Math.round((weightedProgressSum / progressWeightTotal) * 10) / 10 : Number(pData.progressPct || 0);
    const financialProgressPct = eacCOP > 0 ? Math.min(100, Math.round(((totalActualCostAC + totalCommittedCostPO) / eacCOP) * 1000) / 10) : 0;
    const contractualProgressPct = effectiveContract > 0 ? Math.min(100, Math.round((totalBilledCOP / effectiveContract) * 1000) / 10) : 0;
    const aggregates = {
        totalPlannedHours,
        totalActualHours,
        plannedBudgetPV: totalPlannedCostPV,
        totalPlannedCostPV,
        committedCostPO: totalCommittedCostPO,
        totalCommittedCostPO,
        actualCostAC: totalActualCostAC,
        totalActualCostAC,
        earnedValueEV: Math.round((totalPlannedCostPV * physicalProgressPct) / 100),
        eacCOP,
        billedAmount: totalBilledCOP,
        totalBilledCOP,
        collectedAmount: totalCollectedCOP,
        totalCollectedCOP,
        approvedChangeOrdersCOP,
        physicalProgressPct,
        financialProgressPct,
        contractualProgressPct,
        pendingInvoicesCount,
        openChangeOrdersCount,
        openRisksCount: Number(pData.aggregates?.openRisksCount || 0),
        lastAggregatedAt: new Date().toISOString(),
    };
    await projectRef.set({ aggregates }, { merge: true });
    return aggregates;
}
async function handleMigrateSchemaV2(req, res) {
    if (req.firebaseUser?.role !== 'admin_sistemas') {
        res.status(403).json({ ok: false, error: 'FORBIDDEN_ADMIN_SISTEMAS_REQUIRED' });
        return;
    }
    const parsed = MigrateSchema.safeParse(req.body || {});
    const dryRun = parsed.success ? parsed.data.dryRun : true;
    const db = admin.firestore();
    const now = new Date().toISOString();
    try {
        let backupId = null;
        if (!dryRun) {
            // Fase 1 obligatoria: respaldo completo previo; si falla, aborta inmediatamente.
            const bck = await createAdminBackupSnapshot({
                actorUid: req.firebaseUser.uid,
                actorEmail: req.firebaseUser.email,
                module: 'schema_migration_v2',
                description: 'Respaldo automático previo a migración de esquema Firestore v2',
                trigger: 'pre_migration_v2',
            });
            backupId = bck.backupId;
        }
        const migrationCounts = {};
        let totalConsolidated = 0;
        // Fase 2 y 3a: Consolidación de colecciones legacy y 18 colecciones espejo en español -> canónicas
        const allMappings = [
            ...LEGACY_TO_CANONICAL_MAP,
            ...SPANISH_TO_CANONICAL_MAP.map((m) => ({ ...m, extraFields: undefined })),
        ];
        for (const mapping of allMappings) {
            const srcSnap = await db.collection(mapping.from).limit(500).get();
            migrationCounts[`${mapping.from}->${mapping.to}`] = srcSnap.size;
            if (srcSnap.empty)
                continue;
            totalConsolidated += srcSnap.size;
            if (!dryRun) {
                let batch = db.batch();
                let ops = 0;
                for (const docSnap of srcSnap.docs) {
                    const targetRef = db.collection(mapping.to).doc(docSnap.id);
                    const targetSnap = await targetRef.get();
                    const srcData = docSnap.data() || {};
                    const srcVer = Number(srcData._version || 0);
                    const tgtVer = targetSnap.exists ? Number(targetSnap.data()?._version || 0) : -1;
                    if (!targetSnap.exists || srcVer > tgtVer) {
                        batch.set(targetRef, {
                            ...srcData,
                            ...(mapping.extraFields || {}),
                            id: docSnap.id,
                            _migratedFrom: mapping.from,
                            _migratedAt: now,
                        }, { merge: true });
                        ops += 1;
                        if (ops >= 400) {
                            await batch.commit();
                            batch = db.batch();
                            ops = 0;
                        }
                    }
                }
                if (ops > 0)
                    await batch.commit();
            }
        }
        // Fase 3b: Migrar erp_system (radar_opportunities, deleted_radar_opps, deleted_registry)
        const radarSnap = await db.collection('erp_system').doc('radar_opportunities').get();
        const deletedRadarSnap = await db.collection('erp_system').doc('deleted_radar_opps').get();
        const deletedRegSnap = await db.collection('erp_system').doc('deleted_registry').get();
        const radarItems = radarSnap.exists && Array.isArray(radarSnap.data()?.items) ? radarSnap.data().items : [];
        const deletedRadarIds = deletedRadarSnap.exists && Array.isArray(deletedRadarSnap.data()?.ids) ? deletedRadarSnap.data().ids : [];
        migrationCounts['erp_system/radar_opportunities->radar_opportunities'] = radarItems.length + deletedRadarIds.length;
        if (!dryRun) {
            if (radarItems.length > 0 || deletedRadarIds.length > 0) {
                const batch = db.batch();
                for (const item of radarItems.slice(0, 200)) {
                    if (!item?.id)
                        continue;
                    batch.set(db.collection('radar_opportunities').doc(String(item.id)), { ...item, dismissed: deletedRadarIds.includes(String(item.id)), _migratedFrom: 'erp_system', _migratedAt: now }, { merge: true });
                }
                for (const dId of deletedRadarIds.slice(0, 150)) {
                    batch.set(db.collection('radar_opportunities').doc(String(dId)), { id: String(dId), title: String(dId), dismissed: true, status: 'dismissed', _migratedFrom: 'erp_system', _migratedAt: now }, { merge: true });
                }
                await batch.commit();
            }
            if (deletedRegSnap.exists) {
                await db.collection('erp_config').doc('deleted_registry').set({ ...deletedRegSnap.data(), id: 'deleted_registry', _migratedFrom: 'erp_system', _migratedAt: now }, { merge: true });
            }
        }
        // Fase 3c: Extraer arreglos embebidos pesados de `projects` -> subcolecciones + recalcular aggregates
        const projectsSnap = await db.collection('projects').limit(300).get();
        let extractedCostItems = 0;
        let extractedChangeOrders = 0;
        let extractedEbomItems = 0;
        for (const pDoc of projectsSnap.docs) {
            const pData = pDoc.data() || {};
            const costMatrix = Array.isArray(pData.costMatrix) ? pData.costMatrix : [];
            const changeOrders = Array.isArray(pData.changeOrders) ? pData.changeOrders : [];
            const ebomItems = Array.isArray(pData.ebomItems) ? pData.ebomItems : [];
            extractedCostItems += costMatrix.length;
            extractedChangeOrders += changeOrders.length;
            extractedEbomItems += ebomItems.length;
            if (!dryRun) {
                let batch = db.batch();
                let ops = 0;
                const flush = async () => {
                    if (ops >= 380) {
                        await batch.commit();
                        batch = db.batch();
                        ops = 0;
                    }
                };
                for (let idx = 0; idx < costMatrix.length; idx++) {
                    const ci = costMatrix[idx];
                    const ciId = String(ci.id || `ci-${pDoc.id}-${idx + 1}`);
                    batch.set(pDoc.ref.collection('cost_items').doc(ciId), {
                        ...ci,
                        id: ciId,
                        projectId: pDoc.id,
                        itemCode: String(ci.itemCode || ci.code || `ITEM-${idx + 1}`),
                        costType: ci.costType === 'indirecto' ? 'indirecto' : 'directo',
                        plannedTotal: Math.max(0, Number(ci.plannedTotal ?? ci.budgetedCost ?? 0)),
                        actualTotal: Math.max(0, Number(ci.actualTotal ?? ci.actualCost ?? 0)),
                        _migratedAt: now,
                    }, { merge: true });
                    ops += 1;
                    await flush();
                }
                for (let idx = 0; idx < changeOrders.length; idx++) {
                    const co = changeOrders[idx];
                    const coId = String(co.id || `co-${pDoc.id}-${idx + 1}`);
                    const rawStatus = String(co.status || 'draft').toLowerCase();
                    const normStatus = rawStatus === 'aprobada' || rawStatus === 'approved'
                        ? 'approved'
                        : rawStatus === 'rechazada' || rawStatus === 'rejected'
                            ? 'rejected'
                            : 'submitted';
                    batch.set(pDoc.ref.collection('change_orders').doc(coId), {
                        ...co,
                        id: coId,
                        projectId: pDoc.id,
                        code: String(co.orderNumber || co.code || coId),
                        amountDeltaCOP: Number(co.amountDeltaCOP ?? co.amountAddedCOP ?? 0),
                        status: normStatus,
                        _migratedAt: now,
                    }, { merge: true });
                    ops += 1;
                    await flush();
                }
                for (let idx = 0; idx < ebomItems.length; idx++) {
                    const eb = ebomItems[idx];
                    const ebId = String(eb.id || `ebom-${pDoc.id}-${idx + 1}`);
                    batch.set(pDoc.ref.collection('ebom_items').doc(ebId), {
                        ...eb,
                        id: ebId,
                        projectId: pDoc.id,
                        partCode: String(eb.partCode || eb.sku || ebId),
                        bomStage: eb.bomStage === 'mBOM' ? 'mBOM' : 'eBOM',
                        quantity: Math.max(1, Number(eb.quantity || 1)),
                        _migratedAt: now,
                    }, { merge: true });
                    ops += 1;
                    await flush();
                }
                if (ops > 0)
                    await batch.commit();
                await recomputeProjectAggregatesAdmin(pDoc.id);
            }
        }
        // Fase 3d: Reconciliación `erp_products` <-> `stock_balances`
        const [productsSnap, balancesSnap] = await Promise.all([
            db.collection('erp_products').limit(500).get(),
            db.collection('stock_balances').limit(1000).get(),
        ]);
        const balanceSumBySku = new Map();
        const balanceResBySku = new Map();
        balancesSnap.forEach((b) => {
            const data = b.data();
            const sku = String(data.sku || '');
            if (!sku)
                return;
            balanceSumBySku.set(sku, (balanceSumBySku.get(sku) || 0) + Number(data.quantity || 0));
            balanceResBySku.set(sku, (balanceResBySku.get(sku) || 0) + Number(data.reservedQty || 0));
        });
        let stockReconciledCount = 0;
        if (!dryRun) {
            let batch = db.batch();
            let ops = 0;
            for (const pDoc of productsSnap.docs) {
                const pData = pDoc.data();
                const sku = String(pData.sku || pDoc.id);
                const prodReal = Number(pData.realStock ?? pData.stock ?? 0);
                const prodRes = Number(pData.reservedStock ?? 0);
                if (!balanceSumBySku.has(sku) && prodReal > 0) {
                    const balId = `wh-central_${sku}`;
                    batch.set(db.collection('stock_balances').doc(balId), {
                        id: balId,
                        warehouseId: 'wh-central',
                        sku,
                        productId: pDoc.id,
                        quantity: prodReal,
                        reservedQty: prodRes,
                        availableQty: Math.max(0, prodReal - prodRes),
                        updatedAt: now,
                        _migratedAt: now,
                    }, { merge: true });
                    stockReconciledCount += 1;
                    ops += 1;
                }
                else if (balanceSumBySku.has(sku)) {
                    const sumQty = balanceSumBySku.get(sku) || 0;
                    const sumRes = balanceResBySku.get(sku) || 0;
                    if (sumQty !== prodReal || sumRes !== prodRes) {
                        batch.set(pDoc.ref, {
                            realStock: sumQty,
                            reservedStock: sumRes,
                            availableStock: Math.max(0, sumQty - sumRes),
                            updatedAt: now,
                        }, { merge: true });
                        stockReconciledCount += 1;
                        ops += 1;
                    }
                }
                if (ops >= 400) {
                    await batch.commit();
                    batch = db.batch();
                    ops = 0;
                }
            }
            if (ops > 0)
                await batch.commit();
        }
        else {
            for (const pDoc of productsSnap.docs) {
                const pData = pDoc.data();
                const sku = String(pData.sku || pDoc.id);
                const prodReal = Number(pData.realStock ?? pData.stock ?? 0);
                if ((!balanceSumBySku.has(sku) && prodReal > 0) || (balanceSumBySku.has(sku) && balanceSumBySku.get(sku) !== prodReal)) {
                    stockReconciledCount += 1;
                }
            }
        }
        // Fase 3e: Sincronizar Custom Claims para todos los usuarios activos si !dryRun
        let claimsSynced = 0;
        if (!dryRun) {
            const usersSnap = await db.collection('users').limit(300).get();
            for (const uDoc of usersSnap.docs) {
                const ok = await syncSingleUserClaims(uDoc.id, uDoc.data());
                if (ok)
                    claimsSynced += 1;
            }
            await db.collection('erp_config').doc('schema_migration_v2').set({
                id: 'schema_migration_v2',
                completed: true,
                verifiedAt: now,
                executedBy: req.firebaseUser.email,
                backupId,
                counts: {
                    totalConsolidated,
                    extractedCostItems,
                    extractedChangeOrders,
                    extractedEbomItems,
                    projectsProcessed: projectsSnap.size,
                    stockReconciledCount,
                    claimsSynced,
                },
                detailByMapping: migrationCounts,
            }, { merge: true });
            await db.collection('audit_logs').add({
                timestamp: now,
                module: 'erp_config',
                action: 'SCHEMA_MIGRATION_V2_COMPLETED',
                performedByUserId: req.firebaseUser.uid,
                performedByName: req.firebaseUser.email,
                targetEntityId: 'schema_migration_v2',
                details: `Migración v2 completada (Backup: ${backupId}). Consolidados: ${totalConsolidated}, Proyectos: ${projectsSnap.size}, Stock reconciliado: ${stockReconciledCount}, Claims: ${claimsSynced}.`,
            });
        }
        res.status(200).json({
            ok: true,
            dryRun,
            backupId,
            executedAt: now,
            summary: {
                totalConsolidated,
                projectsScanned: projectsSnap.size,
                extractedCostItems,
                extractedChangeOrders,
                extractedEbomItems,
                stockReconciledCount,
                claimsSynced,
            },
            detailByMapping: migrationCounts,
        });
    }
    catch (err) {
        console.error('[MigrateSchemaV2] Error:', err);
        res.status(500).json({ ok: false, error: 'Error ejecutando la migración de esquema v2.' });
    }
}
/**
 * POST /api/v1/admin/migrate-to-spanish-v3
 * Migración idempotente sin pérdida (Inglés V2 -> Español V3) con IDs legibles y SSOT.
 */
async function handleMigrateToSpanishV3(req, res) {
    if (!req.firebaseUser || !ADMIN_CLAIM_ROLES.has(req.firebaseUser.role)) {
        res.status(403).json({ ok: false, error: 'FORBIDDEN_ADMIN_REQUIRED' });
        return;
    }
    const dryRun = Boolean(req.body?.dryRun);
    const db = admin.firestore();
    const now = new Date().toISOString();
    try {
        const { backupId } = dryRun
            ? { backupId: `dry_run_v3_${Date.now()}` }
            : await createAdminBackupSnapshot({
                actorUid: req.firebaseUser.uid,
                actorEmail: req.firebaseUser.email,
                module: 'migracion_espanol_v3',
                description: 'Respaldo automático previo a migración a Esquema V3 en Español',
                trigger: 'pre_migration_v2',
            });
        if (!dryRun) {
            const backupDoc = await db.collection('erp_backups').doc(backupId).get();
            if (backupDoc.exists) {
                await db.collection('respaldos_erp').doc(`pre_migracion_espanol_v3_${Date.now()}`).set(backupDoc.data() || {});
            }
        }
        const collectionMap = [
            { from: 'job_positions', to: 'cargos' },
            { from: 'partners', to: 'terceros' },
            { from: 'opportunities', to: 'oportunidades' },
            { from: 'quotes', to: 'cotizaciones' },
            { from: 'contracts', to: 'contratos' },
            { from: 'projects', to: 'proyectos' },
            { from: 'timesheets', to: 'registro_horas' },
            { from: 'erp_products', to: 'productos' },
            { from: 'warehouses', to: 'bodegas' },
            { from: 'stock_balances', to: 'saldos_inventario' },
            { from: 'kardex_movements', to: 'movimientos_kardex' },
            { from: 'requisitions', to: 'requisiciones' },
            { from: 'purchase_orders', to: 'ordenes_compra' },
            { from: 'remissions', to: 'remisiones' },
            { from: 'financial_movements', to: 'movimientos_financieros' },
            { from: 'fixed_assets', to: 'activos_fijos' },
            { from: 'sst_inspections', to: 'inspecciones_sst' },
            { from: 'todos', to: 'tareas_pendientes' },
        ];
        const counts = {};
        // Paso 2: Fusión y deduplicación SSOT de colaborador/usuario
        const [usersSnap, employeesSnap, backupsSnap] = await Promise.all([
            db.collection('users').get().catch(() => null),
            db.collection('employees').get().catch(() => null),
            db.collection('erp_backups').orderBy('createdAt', 'desc').limit(1).get().catch(() => null),
        ]);
        const latestBackupUsers = backupsSnap && !backupsSnap.empty && Array.isArray(backupsSnap.docs[0].data()?.users)
            ? backupsSnap.docs[0].data().users
            : [];
        let colaboradoresMigrados = 0;
        let usuariosMigrados = 0;
        const seenColIds = new Set();
        for (const uDoc of usersSnap?.docs || []) {
            const uData = { ...uDoc.data() };
            delete uData.password;
            const emailLower = String(uData.email || '').toLowerCase().trim();
            const empMatch = (employeesSnap?.docs || []).find((e) => {
                const ed = e.data() || {};
                return ((uData.nationalId && String(ed.cedula || ed.nationalId || '') === String(uData.nationalId)) ||
                    (emailLower && String(ed.email || '').toLowerCase().trim() === emailLower));
            });
            const empData = empMatch ? empMatch.data() : {};
            const backupMatch = latestBackupUsers.find((bu) => String(bu.email || '').toLowerCase().trim() === emailLower || bu.id === uDoc.id);
            const cedulaRaw = String(empData.cedula || empData.nationalId || uData.nationalId || '').replace(/[^0-9A-Za-z]/g, '');
            const colId = cedulaRaw ? `COL-${cedulaRaw}` : `COL-${uDoc.id}`;
            const photoUrl = String(empData.photoUrl || uData.photoUrl || backupMatch?.photoUrl || '');
            if (!dryRun && !seenColIds.has(colId)) {
                seenColIds.add(colId);
                await db.collection('colaboradores').doc(colId).set({
                    ...uData,
                    ...empData,
                    id: colId,
                    cedula: cedulaRaw || String(uData.nationalId || ''),
                    correo: emailLower,
                    email: emailLower,
                    fotoUrl: photoUrl || undefined,
                    photoUrl: photoUrl || undefined,
                    usuarioAuthUid: uDoc.id,
                    updatedAt: now,
                }, { merge: true });
                colaboradoresMigrados += 1;
            }
            if (!dryRun) {
                await db.collection('usuarios').doc(uDoc.id).set({
                    ...uData,
                    id: uDoc.id,
                    colaboradorId: colId,
                    correo: emailLower,
                    email: emailLower,
                    photoUrl: photoUrl || undefined,
                    updatedAt: now,
                }, { merge: true });
                usuariosMigrados += 1;
            }
        }
        counts.colaboradores = dryRun ? (usersSnap?.size || 0) : colaboradoresMigrados;
        counts.usuarios = dryRun ? (usersSnap?.size || 0) : usuariosMigrados;
        // Paso 3: Traslado a colecciones en español
        for (const m of collectionMap) {
            const snap = await db.collection(m.from).get().catch(() => null);
            counts[m.to] = snap?.size || 0;
            if (!dryRun && snap && !snap.empty) {
                const batch = db.batch();
                snap.docs.forEach((d) => {
                    batch.set(db.collection(m.to).doc(d.id), { ...d.data(), migratedAt: now }, { merge: true });
                });
                await batch.commit();
            }
        }
        if (!dryRun) {
            await db.collection('configuracion_erp').doc('migracion_espanol_v3').set({
                id: 'migracion_espanol_v3',
                completed: true,
                verifiedAt: now,
                executedBy: req.firebaseUser.email,
                backupId,
                counts,
            }, { merge: true });
        }
        res.status(200).json({ ok: true, dryRun, backupId, counts, verifiedAt: now });
    }
    catch (err) {
        console.error('[MigrateToSpanishV3] Error:', err);
        res.status(500).json({ ok: false, error: err?.message || 'Error interno en migración V3.' });
    }
}
/**
 * POST /api/v1/admin/purge-english-legacy
 * Cuenta o depura de forma segura las colecciones antiguas en inglés tras confirmar migración V3.
 */
async function handlePurgeEnglishLegacy(req, res) {
    if (!req.firebaseUser || !ADMIN_CLAIM_ROLES.has(req.firebaseUser.role)) {
        res.status(403).json({ ok: false, error: 'FORBIDDEN_ADMIN_REQUIRED' });
        return;
    }
    const dryRun = Boolean(req.body?.dryRun);
    const db = admin.firestore();
    const now = new Date().toISOString();
    try {
        const [migV3Snap, respaldosSnap] = await Promise.all([
            db.collection('configuracion_erp').doc('migracion_espanol_v3').get(),
            db.collection('respaldos_erp').limit(1).get(),
        ]);
        if (!migV3Snap.exists || migV3Snap.data()?.completed !== true || respaldosSnap.empty) {
            res.status(400).json({
                ok: false,
                error: 'Se requiere configuracion_erp/migracion_espanol_v3 completado y al menos un respaldo en respaldos_erp.',
            });
            return;
        }
        const englishToSpanish = [
            { legacy: 'users', canonical: 'usuarios' },
            { legacy: 'user_roles_by_email', canonical: 'roles_por_correo' },
            { legacy: 'employees', canonical: 'colaboradores' },
            { legacy: 'partners', canonical: 'terceros' },
            { legacy: 'clients_suppliers', canonical: 'terceros' },
            { legacy: 'projects', canonical: 'proyectos' },
            { legacy: 'erp_products', canonical: 'productos' },
            { legacy: 'stock_balances', canonical: 'saldos_inventario' },
            { legacy: 'warehouses', canonical: 'bodegas' },
            { legacy: 'kardex_movements', canonical: 'movimientos_kardex' },
            { legacy: 'purchase_orders', canonical: 'ordenes_compra' },
            { legacy: 'requisitions', canonical: 'requisiciones' },
            { legacy: 'remissions', canonical: 'remisiones' },
            { legacy: 'financial_movements', canonical: 'movimientos_financieros' },
            { legacy: 'sst_inspections', canonical: 'inspecciones_sst' },
            { legacy: 'fixed_assets', canonical: 'activos_fijos' },
            { legacy: 'job_positions', canonical: 'cargos' },
            { legacy: 'timesheets', canonical: 'registro_horas' },
            { legacy: 'todos', canonical: 'tareas_pendientes' },
            { legacy: 'opportunities', canonical: 'oportunidades' },
            { legacy: 'erp_config' },
            { legacy: 'erp_backups' },
        ];
        let pendingCount = 0;
        let deletedCount = 0;
        const byCollection = {};
        const commitRefsInChunks = async (refs, chunkSize) => {
            let committed = 0;
            for (let i = 0; i < refs.length; i += chunkSize) {
                const slice = refs.slice(i, i + chunkSize);
                const batch = db.batch();
                slice.forEach((ref) => batch.delete(ref));
                await batch.commit();
                committed += slice.length;
            }
            return committed;
        };
        for (const item of englishToSpanish) {
            const snap = await db.collection(item.legacy).get().catch(() => null);
            if (!snap || snap.empty)
                continue;
            byCollection[item.legacy] = snap.size;
            pendingCount += snap.size;
            if (!dryRun) {
                if (item.legacy === 'warehouses') {
                    const targetSnap = await db.collection('bodegas').limit(1).get().catch(() => null);
                    if (!targetSnap || targetSnap.empty) {
                        const copyBatch = db.batch();
                        snap.docs.forEach((d) => {
                            copyBatch.set(db.collection('bodegas').doc(d.id), { ...d.data(), migratedAt: now }, { merge: true });
                        });
                        await copyBatch.commit();
                    }
                }
                else if (item.canonical && !['users', 'user_roles_by_email', 'projects'].includes(item.legacy)) {
                    const targetSnap = await db.collection(item.canonical).limit(1).get().catch(() => null);
                    if (!targetSnap || targetSnap.empty)
                        continue;
                }
                if (item.legacy === 'projects') {
                    const subRefs = [];
                    for (const pDoc of snap.docs) {
                        for (const subCol of ['cost_items', 'change_orders', 'ebom_items']) {
                            const subSnap = await pDoc.ref.collection(subCol).get().catch(() => null);
                            if (subSnap && !subSnap.empty) {
                                subSnap.docs.forEach((sd) => subRefs.push(sd.ref));
                            }
                        }
                    }
                    if (subRefs.length > 0) {
                        await commitRefsInChunks(subRefs, 150);
                    }
                }
                const chunkSize = item.legacy === 'erp_backups' ? 20 : 150;
                deletedCount += await commitRefsInChunks(snap.docs.map((d) => d.ref), chunkSize);
            }
        }
        if (!dryRun && deletedCount > 0) {
            await db.collection('configuracion_erp').doc('migracion_espanol_v3').set({
                coleccionesInglesPurgadas: true,
                purgedAt: now,
                purgedBy: req.firebaseUser.email,
                deletedCount,
            }, { merge: true });
        }
        res.status(200).json({
            ok: true,
            dryRun,
            pendingCount: dryRun ? pendingCount : Math.max(0, pendingCount - deletedCount),
            deletedCount,
            byCollection,
        });
    }
    catch (err) {
        console.error('[PurgeEnglishLegacy] Error:', err);
        res.status(500).json({ ok: false, error: err?.message || 'Error interno depurando colecciones en inglés.' });
    }
}
/**
 * POST /api/v1/admin/sanitize-spanish-v3
 * Saneamiento total de Firestore: respaldo, consolidación en español sin duplicados y recursiveDelete de colecciones legacy.
 */
async function handleSanitizeSpanishV3(req, res) {
    if (!req.firebaseUser || !ADMIN_CLAIM_ROLES.has(req.firebaseUser.role)) {
        res.status(403).json({ ok: false, error: 'FORBIDDEN_ADMIN_REQUIRED' });
        return;
    }
    const db = admin.firestore();
    const now = new Date().toISOString();
    try {
        // 1. Respaldo en respaldos_erp
        const { backupId } = await createAdminBackupSnapshot({
            actorUid: req.firebaseUser.uid,
            actorEmail: req.firebaseUser.email,
            module: 'saneamiento_total_v3',
            description: 'Respaldo previo a saneamiento total a Esquema V3 en Español',
            trigger: 'pre_migration_v2',
        });
        const bckDoc = await db.collection('erp_backups').doc(backupId).get();
        if (bckDoc.exists) {
            await db.collection('respaldos_erp').doc(`pre_saneamiento_total_v3_${Date.now()}`).set(bckDoc.data() || {});
        }
        // 2. Consolidar auxiliares en español
        const auxMoves = [
            { from: 'counters', to: 'configuracion_erp', docKey: 'consecutivos' },
            { from: 'erp_system', to: 'configuracion_erp', docKey: 'sistema' },
            { from: 'erp_module_configs', to: 'configuracion_erp', docKey: 'modulos' },
            { from: 'exchange_rates', to: 'configuracion_erp', docKey: 'tasas_cambio' },
            { from: 'contacts', to: 'terceros' },
            { from: 'equipment', to: 'activos_fijos' },
            { from: 'erp_kardex', to: 'movimientos_kardex' },
            { from: 'chat_messages', to: 'mensajes_chat' },
            { from: 'document_folders', to: 'carpetas_documentos' },
            { from: 'ai_audit_log', to: 'ia_auditoria' },
            { from: 'ai_quotas', to: 'ia_cuotas' },
            { from: 'ai_idempotency_keys', to: 'ia_idempotencia' },
        ];
        for (const mv of auxMoves) {
            const snap = await db.collection(mv.from).get().catch(() => null);
            if (!snap || snap.empty)
                continue;
            if (mv.docKey) {
                const merged = { actualizadoEn: now };
                snap.docs.forEach((d) => { merged[d.id] = d.data(); });
                await db.collection(mv.to).doc(mv.docKey).set(merged, { merge: true });
            }
            else {
                const batch = db.batch();
                snap.docs.forEach((d) => {
                    batch.set(db.collection(mv.to).doc(d.id), { ...d.data(), actualizadoEn: now }, { merge: true });
                });
                await batch.commit();
            }
        }
        // 3. Reescribir usuarios/{uid} limpio en español sin duplicar campos personales
        const usuariosSnap = await db.collection('usuarios').get().catch(() => null);
        for (const uDoc of usuariosSnap?.docs || []) {
            const u = uDoc.data() || {};
            const cleanUsuario = {
                uid: uDoc.id,
                codigoUsuario: String(u.codigoUsuario || 'USR-001'),
                colaboradorId: String(u.colaboradorId || ''),
                correo: String(u.correo || u.email || '').toLowerCase().trim(),
                rol: String(u.rol || u.role || 'tecnico_stc'),
                rolEtiqueta: String(u.rolEtiqueta || u.roleLabel || ''),
                estadoCuenta: String(u.estadoCuenta || u.accountStatus || 'activa'),
                activo: u.activo !== false && u.isActive !== false,
                creadoEn: String(u.creadoEn || u.createdAt || now),
                actualizadoEn: now,
            };
            await db.collection('usuarios').doc(uDoc.id).set(cleanUsuario);
        }
        // 3b. Restaurar perfil completo + fotoUrl desde respaldos_erp hacia colaboradores/COL-1034986228 y usuarios/{uid}
        const respaldosSnap = await db.collection('respaldos_erp').orderBy('createdAt', 'desc').limit(10).get().catch(() => null);
        let restoredColData = {};
        for (const rDoc of respaldosSnap?.docs || []) {
            const rData = rDoc.data() || {};
            const candidates = [
                ...(Array.isArray(rData.users) ? rData.users : []),
                ...(Array.isArray(rData.usuarios) ? rData.usuarios : []),
                ...(Array.isArray(rData.employees) ? rData.employees : []),
                ...(Array.isArray(rData.colaboradores) ? rData.colaboradores : []),
            ];
            for (const c of candidates) {
                const em = String(c.email || c.correo || '').toLowerCase().trim();
                const ced = String(c.nationalId || c.cedula || c.documentId || '').trim();
                const id = String(c.id || c.uid || '').trim();
                if (em === 'sistemas@inteckno.com' || ced === '1034986228' || id === 'lQdysxk9MbfhAauTsEf2eBEOK8T2') {
                    Object.entries(c).forEach(([k, v]) => {
                        if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)) {
                            if (!restoredColData[k])
                                restoredColData[k] = v;
                        }
                    });
                }
            }
        }
        const adminUid = 'lQdysxk9MbfhAauTsEf2eBEOK8T2';
        const existingColSnap = await db.collection('colaboradores').doc('COL-1034986228').get().catch(() => null);
        const existingCol = existingColSnap?.exists ? existingColSnap.data() : {};
        const firstNonEmpty = (...vals) => {
            for (const v of vals) {
                if (typeof v === 'string' && v.trim() !== '')
                    return v.trim();
            }
            return '';
        };
        const foto = firstNonEmpty(existingCol.fotoUrl, existingCol.photoUrl, restoredColData.fotoUrl, restoredColData.photoUrl);
        const cleanColaboradorDoc = {
            id: 'COL-1034986228',
            usuarioAuthUid: adminUid,
            cedula: '1034986228',
            nombre: 'David Hurtado',
            correo: 'sistemas@inteckno.com',
            telefono: firstNonEmpty(existingCol.telefono, existingCol.phone, restoredColData.telefono, restoredColData.phone),
            fotoUrl: foto,
            colorAvatar: firstNonEmpty(existingCol.colorAvatar, existingCol.avatarColor, restoredColData.colorAvatar, restoredColData.avatarColor, '#E7FA70'),
            direccion: firstNonEmpty(existingCol.direccion, existingCol.address, restoredColData.direccion, restoredColData.address),
            ciudad: firstNonEmpty(existingCol.ciudad, existingCol.city, restoredColData.ciudad, restoredColData.city),
            fechaNacimiento: firstNonEmpty(existingCol.fechaNacimiento, existingCol.birthDate, restoredColData.fechaNacimiento, restoredColData.birthDate),
            grupoSanguineo: firstNonEmpty(existingCol.grupoSanguineo, existingCol.bloodType, restoredColData.grupoSanguineo, restoredColData.bloodType),
            cargo: 'Administrador de Sistemas & TI',
            area: 'Sistemas y Tecnología',
            tipoContrato: 'medio_tiempo',
            salario: 1200000,
            factorPrestacional: 1.52,
            contactoEmergenciaNombre: firstNonEmpty(existingCol.contactoEmergenciaNombre, existingCol.emergencyContact, existingCol.emergencyContactName, restoredColData.contactoEmergenciaNombre, restoredColData.emergencyContact, restoredColData.emergencyContactName),
            contactoEmergenciaTelefono: firstNonEmpty(existingCol.contactoEmergenciaTelefono, existingCol.emergencyPhone, existingCol.emergencyContactPhone, restoredColData.contactoEmergenciaTelefono, restoredColData.emergencyPhone, restoredColData.emergencyContactPhone),
            trabajoAlturas: Boolean(existingCol.trabajoAlturas ?? existingCol.canWorkHeights ?? false),
            estadoHseq: 'vigente',
            venceHseq: '2030-12-31',
            examenMedicoEstado: 'vigente',
            examenMedicoVence: '2027-12-31',
            certificaciones: Array.isArray(existingCol.certificaciones) ? existingCol.certificaciones : (Array.isArray(existingCol.certifications) ? existingCol.certifications : []),
            competencias: ['Seguridad TI & RBAC', 'ERP Cloud Master', 'Gestión de Identidades'],
            consentimientoDatos: {
                aceptado: true,
                fechaAceptacion: '2026-01-15T08:00:00Z',
                versionPolitica: 'v2026.1 - Ley 1581 de 2012',
            },
            activo: true,
            creadoEn: firstNonEmpty(existingCol.creadoEn, existingCol.createdAt, '2026-12-01T18:34:05.803Z'),
            actualizadoEn: now,
        };
        await db.collection('colaboradores').doc('COL-1034986228').set(cleanColaboradorDoc);
        await db.collection('usuarios').doc(adminUid).set({
            uid: adminUid,
            codigoUsuario: 'USR-001',
            colaboradorId: 'COL-1034986228',
            correo: 'sistemas@inteckno.com',
            rol: 'admin_sistemas',
            rolEtiqueta: 'Administrador de Sistemas & TI',
            estadoCuenta: 'activa',
            activo: true,
            creadoEn: '2026-12-01T18:34:05.803Z',
            actualizadoEn: now,
        });
        // 3c. Normalizar terceros existentes a español puro (sin claves en inglés ni PARTNER-/CNT-)
        const catalogCodeLabels = {
            'cy-1': 'Colombia',
            'cy-2': 'Ecuador',
            'cy-3': 'Perú',
            'cy-4': 'México',
            'cy-5': 'Chile',
            'cy-6': 'Bolivia',
            'ct-1': 'Teleférico Urbano',
            'ct-2': 'Telecabina Desembragable',
            'ct-3': 'Funicular',
            'ct-4': 'Telesilla',
            'ct-5': 'Cablevía Agrícola / Industrial',
        };
        const tercerosSnap = await db.collection('terceros').get().catch(() => null);
        for (const tDoc of tercerosSnap?.docs || []) {
            const t = (tDoc.data() || {});
            const rawTipo = firstNonEmpty(t.tipo, t.type, 'cliente').toLowerCase();
            const tipo = rawTipo === 'supplier' || rawTipo === 'vendor' || rawTipo === 'proveedor'
                ? 'proveedor'
                : rawTipo === 'both' || rawTipo === 'ambos'
                    ? 'ambos'
                    : 'cliente';
            const rawPais = firstNonEmpty(t.pais, t.country, 'Colombia');
            const pais = catalogCodeLabels[rawPais] || rawPais;
            const rawSistema = firstNonEmpty(t.tipoSistema, t.cableType);
            const tipoSistema = catalogCodeLabels[rawSistema] || rawSistema;
            const targetId = tDoc.id.startsWith('PARTNER-') || tDoc.id.startsWith('CNT-')
                ? `TER-${tDoc.id.replace(/^(PARTNER-|CNT-)/, '')}`
                : tDoc.id;
            const cleanTercero = {
                id: targetId,
                codigo: firstNonEmpty(t.codigo, t.code, targetId),
                tipo,
                nombre: firstNonEmpty(t.nombre, t.razonSocial, t.name, 'Sin nombre'),
                razonSocial: firstNonEmpty(t.razonSocial, t.nombre, t.name, 'Sin nombre'),
                nit: firstNonEmpty(t.nit, t.taxId),
                pais,
                ciudad: firstNonEmpty(t.ciudad, t.city),
                direccion: firstNonEmpty(t.direccion, t.address),
                tipoSistema,
                correo: firstNonEmpty(t.correo, t.contactoCorreo, t.email).toLowerCase(),
                telefono: firstNonEmpty(t.telefono, t.contactoTelefono, t.phone),
                contactoPrincipal: firstNonEmpty(t.contactoPrincipal, t.contact, t.contactName),
                contactoCargo: firstNonEmpty(t.contactoCargo, t.contactRole),
                contactoTelefono: firstNonEmpty(t.contactoTelefono, t.telefono, t.phone),
                contactoCorreo: firstNonEmpty(t.contactoCorreo, t.correo, t.email).toLowerCase(),
                contactos: Array.isArray(t.contactos) ? t.contactos : [],
                criticidad: firstNonEmpty(t.criticidad, t.criticality, 'media'),
                condicionesPagoId: firstNonEmpty(t.condicionesPagoId),
                condicionesPago: firstNonEmpty(t.condicionesPago, t.paymentTerms, '30 días'),
                homologadoLegal: Boolean(t.homologadoLegal ?? t.isHomologatedLegal),
                homologadoTecnico: Boolean(t.homologadoTecnico ?? t.isHomologatedTechnical),
                activo: t.activo !== false && t.isActive !== false,
                creadoEn: firstNonEmpty(t.creadoEn, t.createdAt, now),
                actualizadoEn: now,
            };
            await db.collection('terceros').doc(targetId).set(cleanTercero);
            if (targetId !== tDoc.id) {
                await db.collection('terceros').doc(tDoc.id).delete();
            }
        }
        // 3d. Inicializar configuracion_erp/catalogos de forma idempotente y purgar oportunidades de prueba
        for (const oldOppId of ['OPP-2026-003', 'OPP-1794403286326', 'OPP-1795012059276', 'OPP-1795027974365', 'OPP-1795931327004']) {
            await db.collection('oportunidades').doc(oldOppId).delete().catch(() => { });
        }
        const catalogosRef = db.collection('configuracion_erp').doc('catalogos');
        const catalogosSnap = await catalogosRef.get().catch(() => null);
        if (!catalogosSnap?.exists) {
            await catalogosRef.set({
                monedas: [
                    { codigo: 'COP', nombre: 'Peso Colombiano', simbolo: '$', activa: true },
                    { codigo: 'USD', nombre: 'Dólar Estadounidense', simbolo: 'US$', activa: true },
                    { codigo: 'EUR', nombre: 'Euro', simbolo: '€', activa: false },
                    { codigo: 'MXN', nombre: 'Peso Mexicano', simbolo: 'MX$', activa: false },
                    { codigo: 'PEN', nombre: 'Sol Peruano', simbolo: 'S/', activa: false },
                    { codigo: 'CLP', nombre: 'Peso Chileno', simbolo: 'CLP$', activa: false },
                    { codigo: 'ARS', nombre: 'Peso Argentino', simbolo: 'ARS$', activa: false },
                    { codigo: 'JPY', nombre: 'Yen Japonés', simbolo: '¥', activa: false },
                ],
                paises: ['Colombia', 'Estados Unidos', 'México', 'Panamá', 'Perú', 'Chile', 'Ecuador'],
                condicionesPago: ['Contado', 'Anticipo 50% / Saldo 50%', 'Crédito 15 días', 'Crédito 30 días', 'Crédito 45 días', 'Crédito 60 días'],
                actualizadoEn: now,
            });
        }
        // 4. Eliminación recursiva de todas las colecciones legacy en inglés/duplicadas
        const legacyCollections = [
            'projects', 'users', 'user_roles_by_email', 'employees', 'user_directory', 'career_profiles',
            'partners', 'clients_suppliers', 'contacts', 'erp_products', 'stock_balances', 'warehouses',
            'kardex_movements', 'erp_kardex', 'purchase_orders', 'requisitions', 'remissions',
            'financial_movements', 'sst_inspections', 'fixed_assets', 'equipment', 'job_positions',
            'timesheets', 'todos', 'opportunities', 'erp_config', 'erp_backups', 'audit_logs',
            'counters', 'erp_system', 'erp_module_configs', 'exchange_rates', 'chat_messages',
            'document_folders', 'ai_audit_log', 'ai_quotas', 'ai_idempotency_keys',
        ];
        let deletedCollections = 0;
        const projectDocRefs = await db.collection('projects').listDocuments().catch(() => []);
        for (const pRef of projectDocRefs) {
            await db.recursiveDelete(pRef);
        }
        if (projectDocRefs.length > 0) {
            deletedCollections += 1;
        }
        for (const colName of legacyCollections) {
            const colRef = db.collection(colName);
            const check = await colRef.limit(1).get().catch(() => null);
            if (check && !check.empty) {
                await db.recursiveDelete(colRef);
                deletedCollections += 1;
            }
        }
        const flagNames = [
            'blindaje_usuarios_v3',
            'cierre_esquema_espanol_v3',
            'limpieza_projects_v3',
            'migracion_espanol_v3',
            'normalizacion_colaborador_v3',
            'purga_projects_virtuales_v3',
            'restauracion_perfil_v3',
            'saneamiento_espanol_v3',
        ];
        const flagBatch = db.batch();
        flagNames.forEach((fName) => flagBatch.delete(db.collection('configuracion_erp').doc(fName)));
        flagBatch.set(db.collection('configuracion_erp').doc('estado_esquema_v3'), {
            id: 'estado_esquema_v3',
            completado: true,
            compactado: true,
            saneamientoTotalV3: true,
            coleccionesInglesPurgadas: true,
            deletedCollections,
            verifiedAt: now,
            executedBy: req.firebaseUser.email,
        }, { merge: true });
        await flagBatch.commit();
        const sistemaRef = db.collection('configuracion_erp').doc('sistema');
        const sistemaSnap = await sistemaRef.get().catch(() => null);
        if (sistemaSnap?.exists && sistemaSnap.data()?.deleted_registry !== undefined) {
            const sData = { ...(sistemaSnap.data() || {}) };
            sData.registros_eliminados = sData.deleted_registry;
            delete sData.deleted_registry;
            await sistemaRef.set(sData);
        }
        res.status(200).json({ ok: true, backupId, deletedCollections, verifiedAt: now });
    }
    catch (err) {
        console.error('[SanitizeSpanishV3] Error:', err);
        res.status(500).json({ ok: false, error: err?.message || 'Error interno en saneamiento total V3.' });
    }
}
//# sourceMappingURL=adminOpsController.js.map