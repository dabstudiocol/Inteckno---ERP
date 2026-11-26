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
exports.loadProductsFromFirestore = loadProductsFromFirestore;
exports.syncProductsToFirestore = syncProductsToFirestore;
exports.readErpModuleData = readErpModuleData;
exports.runErpIntegrityDiagnostics = runErpIntegrityDiagnostics;
exports.executeAiAction = executeAiAction;
const admin = __importStar(require("firebase-admin"));
const businessRules_1 = require("./businessRules");
const auditAndBackupService_1 = require("./auditAndBackupService");
const GRANULAR_ROOT_MAP = {
    projects: 'projects',
    tasks: 'tasks',
    milestones: 'milestones',
    purchaseOrders: 'purchase_orders',
    requisitions: 'requisitions',
    equipment: 'equipment',
    partners: 'clients_suppliers',
    timesheets: 'timesheets',
    expenses: 'expenses',
    ddrs: 'ddrs',
    remissions: 'remissions',
    maintenancePlans: 'maintenance_plans',
    workOrders: 'work_orders',
    manufacturingOrders: 'manufacturing_orders',
    employees: 'employees',
    careerProfiles: 'career_profiles',
    novelties: 'novelties',
    sstInspections: 'sst_inspections',
    jobPositions: 'job_positions',
    candidates: 'candidates',
    opportunities: 'opportunities',
    contacts: 'contacts',
    leads: 'leads',
    todos: 'todos',
    calendarEvents: 'calendar_events',
    documents: 'documents',
    chatGroups: 'chat_groups',
};
/**
 * Loads full inventory from unified `erp_products` granular collection
 */
async function loadProductsFromFirestore() {
    const db = admin.firestore();
    const prodSnap = await db.collection('erp_products').limit(1500).get();
    return prodSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => !d.isDeleted);
}
/**
 * Syncs product list to unified `erp_products` collection.
 */
async function syncProductsToFirestore(products, updatedBy) {
    const db = admin.firestore();
    const now = new Date().toISOString();
    const BATCH_LIMIT = 400;
    for (let i = 0; i < products.length; i += BATCH_LIMIT) {
        const slice = products.slice(i, i + BATCH_LIMIT);
        const batch = db.batch();
        for (const prod of slice) {
            if (!prod?.id)
                continue;
            const cleanProd = JSON.parse(JSON.stringify(prod));
            batch.set(db.collection('erp_products').doc(prod.id), {
                ...cleanProd,
                id: prod.id,
                _version: Number(cleanProd._version || 0) + 1,
                _updatedAt: now,
                _updatedBy: updatedBy || 'system',
            }, { merge: true });
        }
        await batch.commit();
    }
}
/**
 * Reads any module or sub-entity strictly from granular Firestore root collections
 */
async function readErpModuleData(params) {
    const db = admin.firestore();
    let rawItems = [];
    if (params.module === 'products') {
        rawItems = await loadProductsFromFirestore();
    }
    else if (params.module === 'kardex' || params.module === 'inventoryAuditLogs') {
        const snap = await db.collection('erp_kardex').orderBy('timestamp', 'desc').limit(500).get();
        rawItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    else if (params.module === 'users') {
        const snap = await db.collection('users').limit(300).get();
        rawItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    else if (params.module === 'chat_messages') {
        const snap = await db.collection('chat_messages').orderBy('timestamp', 'desc').limit(150).get();
        rawItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    else if (params.module === 'configs') {
        const snap = await db.collection('erp_module_configs').limit(100).get();
        rawItems = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }
    else {
        const granularCol = GRANULAR_ROOT_MAP[params.module];
        if (granularCol) {
            const granularSnap = await db.collection(granularCol).limit(1500).get();
            rawItems = granularSnap.docs
                .map((d) => ({ id: d.id, ...d.data() }))
                .filter((d) => !d.isDeleted);
        }
    }
    // Enrich projects with computed Real Margin (Rule 15) and Tax Rate (Rule 8)
    if (params.module === 'projects') {
        rawItems = rawItems.map((p) => {
            const margin = (0, businessRules_1.calculateRealProjectMargin)(p);
            const tax = (0, businessRules_1.getProjectTaxRate)(p.clientCountry || p.location);
            return {
                ...p,
                projectItems: (0, businessRules_1.ensureProjectItems)(p),
                computedMarginPct: margin.marginPct,
                computedEAC: margin.eac,
                computedTaxRate: tax.rate,
            };
        });
    }
    // Enrich employees with Colombia Hourly Cost (Rule 15 - Ley 2101)
    if (params.module === 'employees') {
        rawItems = rawItems.map((emp) => {
            const cost = (0, businessRules_1.calculateColombiaHourlyCost)(emp.baseSalaryCOP || emp.monthlyBaseSalary);
            return {
                ...emp,
                computedHourlyCostCOP: cost.hourlyCostCOP,
                computedMonthlyCompanyCostCOP: cost.monthlyCompanyCostCOP,
            };
        });
    }
    // Apply filter (supports JSON or "key:val,key2:val2")
    if (params.filter && params.filter.trim()) {
        const filterPairs = {};
        const rawFilter = params.filter.trim();
        if (rawFilter.startsWith('{')) {
            try {
                const parsed = JSON.parse(rawFilter);
                for (const [k, v] of Object.entries(parsed)) {
                    filterPairs[k] = String(v).toLowerCase();
                }
            }
            catch {
                // fallback
            }
        }
        else {
            rawFilter.split(',').forEach((part) => {
                const [k, ...rest] = part.split(':');
                if (k && rest.length > 0) {
                    filterPairs[k.trim()] = rest.join(':').trim().toLowerCase();
                }
            });
        }
        if (Object.keys(filterPairs).length > 0) {
            rawItems = rawItems.filter((item) => {
                return Object.entries(filterPairs).every(([k, expectedVal]) => {
                    const actual = item?.[k];
                    if (actual === undefined || actual === null)
                        return false;
                    return String(actual).toLowerCase().includes(expectedVal);
                });
            });
        }
    }
    const totalCount = rawItems.length;
    // Apply cursor pagination
    let startIndex = 0;
    if (params.cursor) {
        const idx = rawItems.findIndex((it) => String(it?.id || it?.code || it?.sku) === params.cursor);
        if (idx !== -1) {
            startIndex = idx + 1;
        }
    }
    const sliced = rawItems.slice(startIndex, startIndex + params.limit);
    const lastItem = sliced[sliced.length - 1];
    const hasMore = startIndex + params.limit < totalCount;
    const nextCursor = hasMore && lastItem ? String(lastItem.id || lastItem.code || lastItem.sku || '') : null;
    const projectedFields = params.fields
        ? params.fields
            .split(',')
            .map((f) => f.trim())
            .filter(Boolean)
        : undefined;
    const condensed = (0, businessRules_1.maskPiiAndCondense)(sliced, params.hasPiiScope, projectedFields) || [];
    return {
        module: params.module,
        totalCount,
        returnedCount: condensed.length,
        nextCursor,
        items: condensed,
    };
}
/**
 * Automated Integrity Diagnostics across the entire Inteckno ERP Information Highway
 */
async function runErpIntegrityDiagnostics() {
    const db = admin.firestore();
    const [projSnap, tasksSnap, poSnap, reqSnap, tsSnap, empSnap, usersSnap] = await Promise.all([
        db.collection('projects').limit(1000).get(),
        db.collection('tasks').limit(2000).get(),
        db.collection('purchase_orders').limit(1500).get(),
        db.collection('requisitions').limit(1500).get(),
        db.collection('timesheets').limit(2000).get(),
        db.collection('employees').limit(1000).get(),
        db.collection('users').get(),
    ]);
    const toActive = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => !d.isDeleted);
    const projects = toActive(projSnap);
    const tasks = toActive(tasksSnap);
    const purchaseOrders = toActive(poSnap);
    const requisitions = toActive(reqSnap);
    const timesheets = toActive(tsSnap);
    const employees = toActive(empSnap);
    const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const findings = [];
    const projectIds = new Set(projects.map((p) => p.id));
    const projectCodes = new Set(projects.map((p) => p.code));
    // 1. Check Projects (ITEMS, CostCenter parity, Margin/IVA consistency)
    for (const p of projects) {
        const pid = p.code || p.id;
        if (!Array.isArray(p.projectItems) || p.projectItems.length === 0) {
            findings.push({
                severity: 'critical',
                ruleViolated: 'Regla 11 & Plan 1 (Carpetas Contractuales)',
                module: 'projects',
                entityId: pid,
                description: `El proyecto ${pid} no tiene Carpetas Contractuales (projectItems: ITEM 01, etc.).`,
                suggestedFix: 'Ejecutar POST /api/v1/ai/action con action="upsert_project" para inicializar ITEM 01.',
            });
        }
        if (p.costCenter && p.costCenter !== p.code && p.costCenter !== `CC-${p.code}`) {
            findings.push({
                severity: 'warning',
                ruleViolated: 'Regla 15 (Código Proyecto == Centro de Costo)',
                module: 'projects',
                entityId: pid,
                description: `Desajuste entre código de proyecto (${p.code}) y centro de costo (${p.costCenter}).`,
                suggestedFix: `Sincronizar costCenter="${p.code}".`,
            });
        }
        const expectedTax = (0, businessRules_1.getProjectTaxRate)(p.country || p.clientCountry || p.location);
        const contractVal = Number(p.contractAmount || 0);
        const itemsArr = Array.isArray(p.projectItems) ? p.projectItems : [];
        const itemsBudgetSum = itemsArr.reduce((acc, it) => acc + Number(it?.budgetPlanned || 0), 0);
        if (contractVal > 0 && itemsArr.length > 0 && Math.abs(itemsBudgetSum - contractVal) > 1) {
            findings.push({
                severity: 'critical',
                ruleViolated: 'Auditoría Nivel 2 ACT-01 (Fractura Línea Base EVM / BAC: Σ projectItems != contractAmount)',
                module: 'projects',
                entityId: pid,
                description: `El proyecto ${pid} tiene contractAmount=$${contractVal} COP pero la suma de projectItems es $${itemsBudgetSum} COP (brecha de $${contractVal - itemsBudgetSum} COP).`,
                suggestedFix: 'Ejecutar POST /api/v1/ai/action con action="RECALCULATE_PROJECT_EVM".',
            });
        }
        const matrix = Array.isArray(p.costMatrix) ? p.costMatrix : [];
        const matrixActualSum = matrix.reduce((acc, r) => acc + Number(r?.actualTotal ?? r?.actualAmount ?? 0), 0);
        if (matrixActualSum > 0 && Number(p.actualCostAC || 0) !== matrixActualSum) {
            findings.push({
                severity: 'critical',
                ruleViolated: 'RFC-001 Ruptura 2 (Desincronización actualCostAC vs costMatrix)',
                module: 'projects',
                entityId: pid,
                description: `El proyecto ${pid} registra $${matrixActualSum} COP en costMatrix pero su cabecera actualCostAC reporta $${Number(p.actualCostAC || 0)} COP.`,
                suggestedFix: 'Ejecutar POST /api/v1/ai/action con action="RECALCULATE_PROJECT_EVM".',
            });
        }
        if (/PRUEBA|TEST/i.test(String(p.code || '')) || /PRUEBA|TEST/i.test(String(p.clientName || ''))) {
            findings.push({
                severity: 'warning',
                ruleViolated: 'Regla 4 (Cero Mock Data en Producción)',
                module: 'projects',
                entityId: pid,
                description: `El proyecto ${pid} contiene literales de prueba ("${p.code}" / "${p.clientName}").`,
                suggestedFix: 'Ejecutar POST /api/v1/ai/action con action="PURGE_MOCK_DATA".',
            });
        }
        for (const row of matrix) {
            if (!row.itemCode) {
                findings.push({
                    severity: 'warning',
                    ruleViolated: 'Plan 1 (Adjudicación Granular)',
                    module: 'projects.costMatrix',
                    entityId: `${pid}/${row.id || row.concept}`,
                    description: `Fila de matriz de costos "${row.concept}" en proyecto ${pid} no tiene itemCode asignado.`,
                    suggestedFix: 'Vincular la fila a ITEM 01 o la carpeta contractual correspondiente.',
                });
            }
            if (Array.isArray(row.receiptPhotos) && row.receiptPhotos.some((ph) => String(ph).startsWith('data:image/'))) {
                findings.push({
                    severity: 'warning',
                    ruleViolated: 'RFC-001 Ruptura 6 (Base64 en Documentos Firestore)',
                    module: 'projects.costMatrix',
                    entityId: `${pid}/${row.id}`,
                    description: `La fila ${row.id} almacena imágenes Base64 crudas dentro del documento Firestore.`,
                    suggestedFix: 'Ejecutar RECALCULATE_PROJECT_EVM con stripBase64Photos=true o migrar a Cloud Storage.',
                });
            }
            if (row.hasIva === true && row.ivaRate !== undefined && Math.abs(Number(row.ivaRate) - expectedTax.rate) > 0.01) {
                findings.push({
                    severity: 'info',
                    ruleViolated: 'Regla 8 (IVA Dinámico por País)',
                    module: 'projects.costMatrix',
                    entityId: `${pid}/${row.id || row.concept}`,
                    description: `Tasa IVA en fila (${row.ivaRate}) difiere de la tasa oficial de ${expectedTax.countryName} (${expectedTax.rate}).`,
                    suggestedFix: `Actualizar ivaRate a ${expectedTax.rate}.`,
                });
            }
        }
    }
    // 1.B Check Users vs HR Employees (RFC-001 Ruptura 1 & 5)
    if (users.length > 0 && employees.length === 0) {
        findings.push({
            severity: 'critical',
            ruleViolated: 'RFC-001 Ruptura 1 (Eje 3 Paralizado: users sin employees)',
            module: 'employees',
            entityId: 'employees',
            description: `Existen ${users.length} cuentas en /users pero 0 colaboradores en /employees.`,
            suggestedFix: 'Ejecutar POST /api/v1/ai/action con action="SYNC_USERS_TO_EMPLOYEES".',
        });
    }
    const nowIso = new Date().toISOString().slice(0, 10);
    for (const u of users) {
        if (u.canWorkHeights === true && (u.hseqStatus === 'expired' || (u.hseqExpiresAt && String(u.hseqExpiresAt) < nowIso))) {
            findings.push({
                severity: 'critical',
                ruleViolated: 'RFC-001 Ruptura 5 (Resolución 4272 de 2021 - Trabajo en Alturas Vencido)',
                module: 'users',
                entityId: u.id,
                description: `El usuario ${u.name} (${u.id}) tiene canWorkHeights=true pero su certificado HSEQ está vencido (${u.hseqExpiresAt}).`,
                suggestedFix: 'Bloquear canWorkHeights=false hasta renovar certificado HSEQ.',
            });
        }
        if (u.lucianaImprovementPlan || u.professionalProfile || (Array.isArray(u.verifiedSkills) && u.verifiedSkills.length > 0)) {
            findings.push({
                severity: 'warning',
                ruleViolated: 'Auditoría Nivel 2 & 3 ACT-02 (Sobrecarga de Colección /users con Perfiles de Carrera)',
                module: 'users',
                entityId: u.id,
                description: `El documento /users/${u.id} contiene nodos pesados de RRHH (lucianaImprovementPlan / professionalProfile).`,
                suggestedFix: 'Migrar a career_profiles/{userId}.',
            });
        }
    }
    // 2. Check Purchase Orders (Orphans, missing itemCode)
    for (const po of purchaseOrders) {
        const poid = po.orderNumber || po.id;
        const hasValidProj = (po.projectId && projectIds.has(po.projectId)) || (po.projectCode && projectCodes.has(po.projectCode));
        if (!hasValidProj) {
            findings.push({
                severity: 'critical',
                ruleViolated: 'Eje 2 Autopista (OC sin Proyecto)',
                module: 'purchaseOrders',
                entityId: poid,
                description: `La Orden de Compra ${poid} no está vinculada a un proyecto válido (projectId: ${po.projectId || 'vacío'}).`,
                suggestedFix: 'Vincular la OC al proyecto real y su carpeta contractual.',
            });
        }
        if (!po.itemCode) {
            findings.push({
                severity: 'warning',
                ruleViolated: 'Plan 1 (Adjudicación Granular OC)',
                module: 'purchaseOrders',
                entityId: poid,
                description: `La Orden de Compra ${poid} carece de carpeta contractual (itemCode).`,
                suggestedFix: 'Asignar itemCode (ej. ITEM 01) en la OC.',
            });
        }
    }
    // 3. Check Requisitions (SOLPED without project or itemCode)
    for (const req of requisitions) {
        const reqId = req.reqNumber || req.id;
        if (req.reqType !== 'general' && !req.itemCode) {
            findings.push({
                severity: 'warning',
                ruleViolated: 'Plan 1 (SOLPED sin Ítem Contractual)',
                module: 'requisitions',
                entityId: reqId,
                description: `La Requisición ${reqId} de proyecto no tiene itemCode asignado.`,
                suggestedFix: 'Asignar itemCode del proyecto asociado.',
            });
        }
    }
    // 4. Check WBS Tasks orphans
    for (const t of tasks) {
        if (t.projectId && !projectIds.has(t.projectId)) {
            findings.push({
                severity: 'warning',
                ruleViolated: 'Integridad Relacional WBS',
                module: 'tasks',
                entityId: t.id || t.code,
                description: `Tarea WBS "${t.name}" apunta a un projectId inexistente (${t.projectId}).`,
                suggestedFix: 'Reasignar tarea a proyecto activo o depurar en sandbox.',
            });
        }
    }
    // 5. Check Employees without base salary (Rule 15 Ley 2101)
    for (const emp of employees) {
        const sal = Number(emp.baseSalaryCOP || emp.monthlyBaseSalary || 0);
        if (sal <= 0) {
            findings.push({
                severity: 'warning',
                ruleViolated: 'Regla 15 (Costo Hora Laboral Ley 2101)',
                module: 'employees',
                entityId: emp.id || emp.documentId,
                description: `Colaborador "${emp.name}" no tiene salario base configurado en RRHH.`,
                suggestedFix: 'Configurar baseSalaryCOP real para habilitar liquidación de horas.',
            });
        }
    }
    // 6. Check Timesheets without itemCode
    for (const ts of timesheets) {
        if (!ts.itemCode) {
            findings.push({
                severity: 'info',
                ruleViolated: 'Eje 3 Autopista (Horas -> Carpeta Contractual)',
                module: 'timesheets',
                entityId: ts.id,
                description: `Registro de horas ${ts.id} no especifica carpeta contractual (itemCode).`,
                suggestedFix: 'Imputar registro de horas a ITEM 01.',
            });
        }
    }
    return {
        healthy: findings.filter((f) => f.severity === 'critical').length === 0,
        totalIssues: findings.length,
        checkedAt: new Date().toISOString(),
        findings,
    };
}
/**
 * Executes validated AI Actions respecting Closed-Loop Highways and Non-Destructive Deep Merge
 */
async function executeAiAction(reqAction, ctx) {
    const db = admin.firestore();
    const now = new Date().toISOString();
    // Rule 14: Block destructive actions in production
    if (reqAction.action === 'sandbox_delete_entity') {
        if (ctx.environment === 'prod') {
            throw {
                statusCode: 403,
                error: 'FORBIDDEN_IN_PRODUCTION',
                message: 'Regla 14 (Agente Guardián de Datos): Prohibido eliminar o reiniciar entidades por API en producción. Use el entorno sandbox.',
            };
        }
        const { collectionOrModule, targetId } = reqAction.payload;
        const granularCol = collectionOrModule === 'products' ? 'erp_products' : GRANULAR_ROOT_MAP[collectionOrModule];
        if (!granularCol) {
            throw { statusCode: 400, error: 'INVALID_COLLECTION', message: `Colección '${collectionOrModule}' no válida.` };
        }
        await db.collection(granularCol).doc(targetId).delete();
        return {
            action: reqAction.action,
            environment: ctx.environment,
            entityId: targetId,
            propagatedTo: [granularCol],
            result: { deleted: true, targetId },
        };
    }
    // 1. UPSERT OPPORTUNITY (Eje 1: Comercial)
    if (reqAction.action === 'upsert_opportunity') {
        const p = reqAction.payload;
        const oppCol = db.collection('opportunities');
        let existingDoc = null;
        if (p.id) {
            const snap = await oppCol.doc(p.id).get();
            if (snap.exists)
                existingDoc = snap;
        }
        else if (p.code) {
            const q = await oppCol.where('code', '==', p.code).limit(1).get();
            if (!q.empty)
                existingDoc = q.docs[0];
        }
        const existingData = existingDoc?.data() || null;
        const countSnap = await oppCol.count().get();
        const oppId = existingData?.id || p.id || `OPP-${Date.now()}`;
        const oppCode = existingData?.code || p.code || `OPP-2026-${String(countSnap.data().count + 1).padStart(3, '0')}`;
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'opportunities',
                action: 'upsert_opportunity',
                previousState: existingData,
                ctx,
            });
        }
        const candidate = {
            ...p,
            id: oppId,
            code: oppCode,
            createdAt: existingData?.createdAt || now.split('T')[0],
            updatedAt: now,
            _updatedAt: now,
            _updatedBy: `AI:${ctx.keyId}`,
        };
        const finalOpp = existingData ? (0, businessRules_1.nonDestructiveDeepMerge)(existingData, candidate) : candidate;
        await oppCol.doc(oppId).set(JSON.parse(JSON.stringify(finalOpp)), { merge: true });
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: oppId,
            propagatedTo: ['opportunities'],
            result: finalOpp,
        };
    }
    // 2. UPSERT PROJECT (Regla 11, 14, 15: code == costCenter, ensureProjectItems)
    if (reqAction.action === 'upsert_project') {
        const p = reqAction.payload;
        const projCol = db.collection('projects');
        let existingDoc = null;
        if (p.id) {
            const snap = await projCol.doc(p.id).get();
            if (snap.exists)
                existingDoc = snap;
        }
        if (!existingDoc && p.code) {
            const q = await projCol.where('code', '==', p.code).limit(1).get();
            if (!q.empty)
                existingDoc = q.docs[0];
        }
        const existingData = existingDoc?.data() || null;
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'projects',
                action: 'upsert_project',
                previousState: existingData,
                ctx,
            });
        }
        const projectId = existingData?.id || p.id || `PRJ-${Date.now()}`;
        const taxInfo = (0, businessRules_1.getProjectTaxRate)(p.clientCountry || p.location);
        const baseProject = {
            ...p,
            id: projectId,
            code: p.code,
            costCenter: p.code,
            budgetPV: p.budgetPV || p.contractAmount || 0,
            actualCostAC: Number(existingData?.actualCostAC || 0),
            committedCostPO: Number(existingData?.committedCostPO || 0),
            earnedValueEV: Number(existingData?.earnedValueEV || 0),
            spi: Number(existingData?.spi || 1),
            cpi: Number(existingData?.cpi || 1),
            cv: Number(existingData?.cv || 0),
            taxRate: taxInfo.rate,
            updatedAt: now,
            _updatedAt: now,
            _updatedBy: `AI:${ctx.keyId}`,
        };
        const merged = existingData ? (0, businessRules_1.nonDestructiveDeepMerge)(existingData, baseProject) : baseProject;
        merged.projectItems = (0, businessRules_1.ensureProjectItems)(merged);
        merged.costMatrix = Array.isArray(merged.costMatrix) ? merged.costMatrix : [];
        await projCol.doc(projectId).set(JSON.parse(JSON.stringify(merged)), { merge: true });
        const margin = (0, businessRules_1.calculateRealProjectMargin)(merged);
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: projectId,
            propagatedTo: ['projects'],
            result: { ...merged, computedMarginPct: margin.marginPct },
        };
    }
    // 3. UPSERT REQUISITION / SOLPED (Eje 2: Ingeniería -> Abastecimiento)
    if (reqAction.action === 'upsert_requisition') {
        const p = reqAction.payload;
        const reqCol = db.collection('requisitions');
        const reqId = p.id || `REQ-${Date.now()}`;
        const existingSnap = await reqCol.doc(reqId).get();
        const existingData = existingSnap.exists ? existingSnap.data() || null : null;
        const countSnap = await reqCol.count().get();
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'requisitions',
                action: 'upsert_requisition',
                previousState: existingData,
                ctx,
            });
        }
        const reqNumber = existingData?.reqNumber || `SOLPED-2026-${String(countSnap.data().count + 1).padStart(3, '0')}`;
        const newReq = {
            id: reqId,
            reqNumber,
            reqType: 'project',
            projectId: p.projectId,
            projectCode: p.projectCode,
            costCenter: p.projectCode,
            itemCode: p.itemCode,
            requesterId: p.requesterId,
            requesterName: p.requesterName,
            priority: p.priority,
            justification: p.justification,
            status: 'pending_approval',
            items: p.items,
            createdAt: existingData?.createdAt || now,
            updatedAt: now,
            _updatedAt: now,
            _updatedBy: `AI:${ctx.keyId}`,
        };
        const savedReq = existingData ? (0, businessRules_1.nonDestructiveDeepMerge)(existingData, newReq) : newReq;
        await reqCol.doc(reqId).set(JSON.parse(JSON.stringify(savedReq)), { merge: true });
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: reqId,
            propagatedTo: ['requisitions'],
            result: savedReq,
        };
    }
    // 4. UPSERT PURCHASE ORDER (Eje 2: Abastecimiento -> Compromete Presupuesto en Proyecto)
    if (reqAction.action === 'upsert_purchase_order') {
        const p = reqAction.payload;
        const poCol = db.collection('purchase_orders');
        const projCol = db.collection('projects');
        const [countSnap, projByIdSnap] = await Promise.all([
            poCol.count().get(),
            projCol.doc(p.projectId).get(),
        ]);
        let projDoc = projByIdSnap.exists ? projByIdSnap : null;
        if (!projDoc && p.projectCode) {
            const q = await projCol.where('code', '==', p.projectCode).limit(1).get();
            if (!q.empty)
                projDoc = q.docs[0];
        }
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'purchase_orders+projects',
                action: 'upsert_purchase_order',
                previousState: { projectId: projDoc?.id || p.projectId },
                ctx,
            });
        }
        const subtotalCOP = p.items.reduce((acc, it) => acc + it.qty * it.unitPriceCOP, 0);
        const taxRate = p.hasIva ? (0, businessRules_1.getProjectTaxRate)(p.country).rate : 0;
        const ivaCOP = Math.round(subtotalCOP * taxRate);
        const totalAmountCOP = subtotalCOP + ivaCOP;
        const totalAmountUSD = Number((totalAmountCOP / (p.trm || 4150)).toFixed(2));
        const requiresGmApproval = totalAmountUSD > 2000;
        const poId = p.id || `PO-${Date.now()}`;
        const orderNumber = `OC-2026-${String(countSnap.data().count + 1).padStart(3, '0')}`;
        const newPo = {
            id: poId,
            orderNumber,
            projectId: p.projectId,
            projectCode: p.projectCode,
            costCenter: p.projectCode,
            itemCode: p.itemCode,
            supplierId: p.supplierId,
            supplierName: p.supplierName,
            hasIva: p.hasIva,
            taxRate,
            subtotalCOP,
            ivaCOP,
            totalAmountCOP,
            totalAmountUSD,
            status: requiresGmApproval ? 'pending_gm_approval' : 'approved',
            gmApproved: !requiresGmApproval,
            originRequisitionId: p.originRequisitionId,
            items: p.items,
            createdAt: now,
            updatedAt: now,
            _updatedAt: now,
            _updatedBy: `AI:${ctx.keyId}`,
        };
        await poCol.doc(poId).set(JSON.parse(JSON.stringify(newPo)), { merge: true });
        const propagatedTo = ['purchase_orders'];
        if (projDoc && projDoc.exists) {
            const targetProj = { ...(projDoc.data() || {}) };
            targetProj.committedCostPO = Number(targetProj.committedCostPO || 0) + subtotalCOP;
            const matrix = Array.isArray(targetProj.costMatrix) ? [...targetProj.costMatrix] : [];
            matrix.push({
                id: `CM-PO-${poId}`,
                itemCode: p.itemCode,
                category: 'Proveedores y Materiales',
                concept: `OC ${orderNumber} - ${p.supplierName}`,
                costType: 'direct',
                plannedAmount: subtotalCOP,
                actualAmount: 0,
                committedAmount: subtotalCOP,
                hasIva: p.hasIva,
                ivaRate: taxRate,
                originPoId: poId,
            });
            await projCol.doc(projDoc.id).set(JSON.parse(JSON.stringify({
                committedCostPO: targetProj.committedCostPO,
                costMatrix: matrix,
                updatedAt: now,
                _updatedAt: now,
                _updatedBy: `AI:${ctx.keyId}`,
            })), { merge: true });
            propagatedTo.push('projects.costMatrix');
        }
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: poId,
            propagatedTo,
            result: newPo,
        };
    }
    // 5. RECORD TIMESHEET (Eje 3: Campo -> RRHH Ley 2101 -> Proyecto AC & CostMatrix)
    if (reqAction.action === 'record_timesheet') {
        const p = reqAction.payload;
        const tsCol = db.collection('timesheets');
        const empCol = db.collection('employees');
        const projCol = db.collection('projects');
        const tsId = p.id || `TS-${Date.now()}`;
        const existingTs = await tsCol.doc(tsId).get();
        if (existingTs.exists) {
            throw {
                statusCode: 400,
                error: 'DUPLICATE_TIMESHEET_BLOCKED',
                message: `Regla 15 (Sin Doble Conteo): El registro de horas ${tsId} ya fue procesado.`,
            };
        }
        let empSnap = await empCol.doc(p.employeeId).get();
        if (!empSnap.exists) {
            const byDoc = await empCol.where('documentId', '==', p.employeeId).limit(1).get();
            if (!byDoc.empty)
                empSnap = byDoc.docs[0];
        }
        const emp = empSnap.exists ? empSnap.data() : null;
        const { hourlyCostCOP } = (0, businessRules_1.calculateColombiaHourlyCost)(emp?.baseSalaryCOP || emp?.monthlyBaseSalary);
        if (hourlyCostCOP <= 0) {
            throw {
                statusCode: 400,
                error: 'MISSING_EMPLOYEE_SALARY_IN_HR',
                message: `Regla 15: El colaborador ${p.employeeId} no tiene salario base registrado en RRHH. Prohibido inventar tarifa horaria.`,
            };
        }
        const totalCostCOP = Math.round(hourlyCostCOP *
            (p.hoursOrdinary * 1.0 +
                p.hoursExtraDay * 1.25 +
                p.hoursNight * 1.35 +
                p.hoursExtraNight * 1.75 +
                p.hoursSunday * 1.75));
        const totalHours = p.hoursOrdinary + p.hoursExtraDay + p.hoursNight + p.hoursExtraNight + p.hoursSunday;
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'timesheets+projects',
                action: 'record_timesheet',
                previousState: { tsId },
                ctx,
            });
        }
        const entry = {
            id: tsId,
            userId: emp?.userId || p.employeeId,
            employeeId: p.employeeId,
            employeeName: emp?.name || p.employeeId,
            projectId: p.projectId,
            projectCode: p.projectCode,
            itemCode: p.itemCode,
            taskId: p.taskId,
            date: p.date,
            hours: totalHours,
            hoursOrdinary: p.hoursOrdinary,
            hoursExtraDay: p.hoursExtraDay,
            hoursNight: p.hoursNight,
            hoursExtraNight: p.hoursExtraNight,
            hoursSunday: p.hoursSunday,
            hourlyRateCOP: hourlyCostCOP,
            totalCostCOP,
            origin: 'ai_api_verified',
            status: 'approved',
            notes: p.notes,
            createdAt: now,
            updatedAt: now,
            _updatedAt: now,
            _updatedBy: `AI:${ctx.keyId}`,
        };
        await tsCol.doc(tsId).set(JSON.parse(JSON.stringify(entry)), { merge: true });
        const propagatedTo = ['timesheets'];
        let projDoc = await projCol.doc(p.projectId).get();
        if (!projDoc.exists && p.projectCode) {
            const q = await projCol.where('code', '==', p.projectCode).limit(1).get();
            if (!q.empty)
                projDoc = q.docs[0];
        }
        if (projDoc.exists) {
            const targetProj = { ...(projDoc.data() || {}) };
            const nextActual = Number(targetProj.actualCostAC || 0) + totalCostCOP;
            const matrix = Array.isArray(targetProj.costMatrix) ? [...targetProj.costMatrix] : [];
            matrix.push({
                id: `CM-TS-${tsId}`,
                itemCode: p.itemCode,
                category: 'Mano de Obra Directa STC',
                concept: `Horas Campo (${totalHours}h) - ${entry.employeeName}`,
                costType: 'direct',
                plannedAmount: 0,
                actualAmount: totalCostCOP,
                hasIva: false,
                originTimesheetId: tsId,
            });
            await projCol.doc(projDoc.id).set(JSON.parse(JSON.stringify({
                actualCostAC: nextActual,
                costMatrix: matrix,
                updatedAt: now,
                _updatedAt: now,
                _updatedBy: `AI:${ctx.keyId}`,
            })), { merge: true });
            propagatedTo.push('projects.actualCostAC', 'projects.costMatrix');
        }
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: tsId,
            propagatedTo,
            result: entry,
        };
    }
    // 6. UPSERT PRODUCT (Inventario Granular)
    if (reqAction.action === 'upsert_product') {
        const p = reqAction.payload;
        const prodCol = db.collection('erp_products');
        let existingDoc = null;
        if (p.id) {
            const snap = await prodCol.doc(p.id).get();
            if (snap.exists)
                existingDoc = snap;
        }
        else if (p.sku) {
            const q = await prodCol.where('sku', '==', p.sku).limit(1).get();
            if (!q.empty)
                existingDoc = q.docs[0];
        }
        const existingData = existingDoc?.data() || null;
        const prodId = existingData?.id || p.id || `PRD-${Date.now()}`;
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'erp_products',
                action: 'upsert_product',
                previousState: existingData,
                ctx,
            });
        }
        const realStock = Number(p.realStock ?? existingData?.realStock ?? 0);
        const reservedStock = Number(p.reservedStock ?? existingData?.reservedStock ?? 0);
        const candidate = {
            ...p,
            id: prodId,
            costPriceUSD: p.costPriceUSD ?? Number((p.costPriceCOP / 4150).toFixed(2)),
            availableStock: realStock - reservedStock,
            lastStockUpdate: now,
            _version: Number(existingData?._version || 0) + 1,
            _updatedAt: now,
            _updatedBy: `AI:${ctx.keyId}`,
        };
        const merged = existingData ? (0, businessRules_1.nonDestructiveDeepMerge)(existingData, candidate) : candidate;
        await prodCol.doc(prodId).set(JSON.parse(JSON.stringify(merged)), { merge: true });
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: prodId,
            propagatedTo: ['erp_products'],
            result: merged,
        };
    }
    // 6b. UPSERT REMISSION
    if (reqAction.action === 'upsert_remission') {
        const p = reqAction.payload;
        const remCol = db.collection('remissions');
        const remId = p.id || `REM-${Date.now()}`;
        const [existingSnap, countSnap] = await Promise.all([
            remCol.doc(remId).get(),
            remCol.count().get(),
        ]);
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'remissions',
                action: 'upsert_remission',
                previousState: existingSnap.exists ? existingSnap.data() : null,
                ctx,
            });
        }
        const remNumber = p.remissionNumber || `REM-2026-${String(countSnap.data().count + 1).padStart(3, '0')}`;
        const newRemission = {
            id: remId,
            remissionNumber: remNumber,
            projectId: p.projectId,
            projectCode: p.projectCode,
            itemCode: p.itemCode,
            responsibleId: p.responsibleId,
            responsibleName: p.responsibleName,
            destinationFront: p.destinationFront,
            type: p.type,
            status: 'en_prestamo',
            items: p.items,
            date: now.slice(0, 10),
            createdAt: existingSnap.exists ? existingSnap.data()?.createdAt || now : now,
            updatedAt: now,
            _updatedAt: now,
            _updatedBy: `AI:${ctx.keyId}`,
        };
        await remCol.doc(remId).set(JSON.parse(JSON.stringify(newRemission)), { merge: true });
        const propagatedTo = ['remissions'];
        if (p.cleanInformalNoteOnProduct) {
            const prodCol = db.collection('erp_products');
            for (const remItem of p.items) {
                let pSnap = remItem.productId ? await prodCol.doc(remItem.productId).get() : null;
                if ((!pSnap || !pSnap.exists) && remItem.sku) {
                    const q = await prodCol.where('sku', '==', remItem.sku).limit(1).get();
                    if (!q.empty)
                        pSnap = q.docs[0];
                }
                if (pSnap && pSnap.exists) {
                    const targetProd = { ...(pSnap.data() || {}) };
                    if (String(targetProd.observations || '').includes('PRESTADO')) {
                        targetProd.observations = `Controlado por Remisión ${remNumber} (${p.destinationFront} - ${p.responsibleName})`;
                    }
                    if (String(targetProd.notes || '').includes('PRESTADO')) {
                        targetProd.notes = `Controlado por Remisión ${remNumber} (${p.destinationFront} - ${p.responsibleName})`;
                    }
                    targetProd.loanStatus = 'en_prestamo';
                    targetProd.activeRemissionId = remId;
                    targetProd._updatedAt = now;
                    await prodCol.doc(pSnap.id).set(JSON.parse(JSON.stringify(targetProd)), { merge: true });
                    if (!propagatedTo.includes('erp_products'))
                        propagatedTo.push('erp_products');
                }
            }
        }
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: remId,
            propagatedTo,
            result: newRemission,
        };
    }
    // 7. SYNC_USERS_TO_EMPLOYEES (Granular `users` -> `employees`)
    if (reqAction.action === 'SYNC_USERS_TO_EMPLOYEES') {
        const p = reqAction.payload;
        const [usersSnap, empSnap] = await Promise.all([
            db.collection('users').get(),
            db.collection('employees').get(),
        ]);
        const existingEmployees = new Map(empSnap.docs.map((d) => [d.id, d.data()]));
        const usersList = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'employees+users',
                action: 'SYNC_USERS_TO_EMPLOYEES',
                previousState: { employeesCount: existingEmployees.size, usersCount: usersList.length },
                ctx,
            });
        }
        const factor = p.defaultLaborRates?.multiplier || 1.52;
        const hoursDiv = p.defaultLaborRates?.monthlyHours || 210;
        const defaultBase = p.defaultLaborRates?.baseSalary || 2500000;
        const todayStr = new Date().toISOString().slice(0, 10);
        const syncedEmployees = [];
        const batch = db.batch();
        for (let idx = 0; idx < usersList.length; idx++) {
            const u = usersList[idx];
            const isExpired = u.hseqStatus === 'expired' || (u.hseqExpiresAt && String(u.hseqExpiresAt) < todayStr);
            if (isExpired && u.canWorkHeights === true) {
                batch.set(db.collection('users').doc(u.id), { canWorkHeights: false, hseqStatus: 'expired' }, { merge: true });
            }
            const existing = existingEmployees.get(u.id) || {};
            const roleStr = String(u.role || '').toLowerCase();
            const roleSalary = roleStr.includes('gerente')
                ? 6500000
                : roleStr.includes('lider')
                    ? 4800000
                    : roleStr.includes('ingeniero') || roleStr.includes('coord') || roleStr.includes('admin')
                        ? 3800000
                        : roleStr.includes('tecnico') || roleStr.includes('supervisor')
                            ? 3100000
                            : defaultBase;
            const baseSalaryCOP = Number(existing.baseSalaryCOP || existing.monthlyBaseSalary || roleSalary);
            const { hourlyCostCOP, monthlyCompanyCostCOP } = (0, businessRules_1.calculateColombiaHourlyCost)(baseSalaryCOP, factor, hoursDiv);
            const empRecord = {
                ...existing,
                id: u.id,
                userId: u.id,
                name: u.name,
                fullName: u.name,
                documentId: existing.documentId || u.nationalId || u.documentId || '',
                role: u.roleLabel || u.role,
                position: u.roleLabel || u.role,
                department: u.department || 'Operaciones STC',
                baseSalaryCOP,
                monthlyBaseSalary: baseSalaryCOP,
                monthlyCompanyCostCOP,
                hourlyRateCOP: hourlyCostCOP,
                factorPrestacional: factor,
                email: u.email,
                canWorkHeights: isExpired ? false : Boolean(u.canWorkHeights),
                heightCertExpiry: u.hseqExpiresAt || '',
                heightCertStatus: isExpired ? 'vencido' : 'vigente',
                isActive: u.isActive !== false,
                updatedAt: now,
            };
            batch.set(db.collection('employees').doc(u.id), JSON.parse(JSON.stringify(empRecord)), { merge: true });
            syncedEmployees.push(empRecord);
        }
        await batch.commit();
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: 'employees',
            propagatedTo: ['employees', 'users'],
            result: { syncedCount: syncedEmployees.length },
        };
    }
    // 8. RECALCULATE_PROJECT_EVM (Granular `projects`)
    if (reqAction.action === 'RECALCULATE_PROJECT_EVM') {
        const p = reqAction.payload;
        const projCol = db.collection('projects');
        const projSnap = p.projectId
            ? await projCol.where('id', '==', p.projectId).get()
            : await projCol.limit(1000).get();
        const projects = projSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        let backupId;
        if (ctx.environment === 'prod') {
            backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
                moduleOrCollection: 'projects',
                action: 'RECALCULATE_PROJECT_EVM',
                previousState: { projectsCount: projects.length },
                ctx,
            });
        }
        const batch = db.batch();
        const results = [];
        for (const proj of projects) {
            const rawMatrix = Array.isArray(proj.costMatrix) ? proj.costMatrix : [];
            const cleanedMatrix = rawMatrix.map((row) => {
                const nextRow = { ...row };
                if (p.stripBase64Photos && Array.isArray(nextRow.receiptPhotos)) {
                    nextRow.receiptPhotos = nextRow.receiptPhotos.filter((ph) => !String(ph).startsWith('data:image/'));
                }
                return nextRow;
            });
            const updatedProj = {
                ...proj,
                costMatrix: cleanedMatrix,
                projectItems: (0, businessRules_1.ensureProjectItems)(proj),
            };
            const evm = (0, businessRules_1.calculateRealProjectMargin)(updatedProj);
            updatedProj.actualCostAC = evm.actualCost;
            updatedProj.computedEAC = evm.eac;
            updatedProj.computedMarginPct = evm.marginPct;
            updatedProj.updatedAt = now;
            batch.set(projCol.doc(proj.id), JSON.parse(JSON.stringify(updatedProj)), { merge: true });
            results.push({
                id: updatedProj.id,
                code: updatedProj.code,
                actualCostAC: updatedProj.actualCostAC,
                computedEAC: updatedProj.computedEAC,
                computedMarginPct: updatedProj.computedMarginPct,
                itemsCount: updatedProj.projectItems?.length || 0,
            });
        }
        await batch.commit();
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: p.projectId || 'ALL_PROJECTS',
            propagatedTo: ['projects'],
            result: results,
        };
    }
    // 9. PURGE_MOCK_DATA (Granular collections soft-delete, sandbox/dry-run safe)
    if (reqAction.action === 'PURGE_MOCK_DATA') {
        const p = reqAction.payload;
        const regex = new RegExp(p.searchTerms.join('|'), 'i');
        const [projSnap, contactSnap] = await Promise.all([
            db.collection('projects').limit(1000).get(),
            db.collection('contacts').limit(1000).get(),
        ]);
        const matchedProjects = projSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((pr) => !pr.isDeleted && (regex.test(String(pr.code || '')) || regex.test(String(pr.clientName || '')) || regex.test(String(pr.name || ''))));
        const matchedContacts = contactSnap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((c) => !c.isDeleted && (regex.test(String(c.name || '')) || regex.test(String(c.company || ''))));
        if (p.mode === 'DRY_RUN_FIRST') {
            return {
                action: reqAction.action,
                environment: ctx.environment,
                entityId: 'DRY_RUN_REPORT',
                propagatedTo: [],
                result: {
                    mode: 'DRY_RUN_FIRST',
                    matchedProjects: matchedProjects.map((m) => ({ id: m.id, code: m.code, name: m.name, clientName: m.clientName })),
                    matchedContacts: matchedContacts.map((c) => ({ id: c.id, name: c.name, company: c.company })),
                },
            };
        }
        const backupId = await (0, auditAndBackupService_1.createPreWriteBackup)({
            moduleOrCollection: 'projects+contacts',
            action: 'PURGE_MOCK_DATA',
            previousState: { matchedProjects, matchedContacts },
            ctx,
        });
        const batch = db.batch();
        matchedProjects.forEach((m) => {
            batch.set(db.collection('projects').doc(m.id), { isDeleted: true, deletedAt: now, deletedBy: `AI:${ctx.keyId}` }, { merge: true });
        });
        matchedContacts.forEach((c) => {
            batch.set(db.collection('contacts').doc(c.id), { isDeleted: true, deletedAt: now, deletedBy: `AI:${ctx.keyId}` }, { merge: true });
        });
        await batch.commit();
        return {
            action: reqAction.action,
            environment: ctx.environment,
            backupId,
            entityId: 'PURGED_MOCK_RECORDS',
            propagatedTo: ['projects', 'contacts'],
            result: {
                purgedProjectsCount: matchedProjects.length,
                purgedContactsCount: matchedContacts.length,
            },
        };
    }
    // Legacy one-off Sprint 0 migration actions (retired after granular unification)
    if (reqAction.action === 'RESTRUCTURE_LEVEL3_GOVERNANCE' ||
        reqAction.action === 'EXECUTE_LEVEL4_AND_5_ARCHITECTURE' ||
        reqAction.action === 'EXECUTE_LEVEL6_7_9_ARCHITECTURE' ||
        reqAction.action === 'EXECUTE_RELATIONAL_ID_AUDIT_FIX' ||
        reqAction.action === 'EXECUTE_AUDIT_PARTS_2_3_4_FIX') {
        throw {
            statusCode: 410,
            error: 'DEPRECATED_MIGRATION_ACTION',
            message: 'Migración histórica de Sprint 0 deshabilitada tras la unificación a colecciones granulares.',
        };
    }
    throw { statusCode: 400, error: 'UNSUPPORTED_ACTION', message: 'Action not recognized' };
}
//# sourceMappingURL=erpDataService.js.map