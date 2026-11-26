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
exports.getStatusController = getStatusController;
exports.getSchemaController = getSchemaController;
exports.getModuleDataController = getModuleDataController;
exports.getSummaryController = getSummaryController;
exports.getDiagnosticsController = getDiagnosticsController;
exports.postActionController = postActionController;
const admin = __importStar(require("firebase-admin"));
const aiSchemas_1 = require("../schemas/aiSchemas");
const erpDataService_1 = require("../services/erpDataService");
const auditAndBackupService_1 = require("../services/auditAndBackupService");
const businessRules_1 = require("../services/businessRules");
const API_VERSION = '1.0.0-ai-gateway';
/**
 * GET /api/v1/ai/status
 * Health, module counts, deployed version, and active environment ('prod' | 'sandbox')
 */
async function getStatusController(req, res) {
    const ctx = req.aiContext;
    try {
        const db = admin.firestore();
        const [projectsCnt, tasksCnt, milestonesCnt, poCnt, reqCnt, partnersCnt, productsCnt, timesheetsCnt, expensesCnt, woCnt, employeesCnt, oppCnt, contactsCnt, usersCnt,] = await Promise.all([
            db.collection('projects').count().get(),
            db.collection('tasks').count().get(),
            db.collection('milestones').count().get(),
            db.collection('purchase_orders').count().get(),
            db.collection('requisitions').count().get(),
            db.collection('clients_suppliers').count().get(),
            db.collection('erp_products').count().get(),
            db.collection('timesheets').count().get(),
            db.collection('expenses').count().get(),
            db.collection('work_orders').count().get(),
            db.collection('employees').count().get(),
            db.collection('opportunities').count().get(),
            db.collection('contacts').count().get(),
            db.collection('users').count().get(),
        ]);
        const counts = {
            projects: projectsCnt.data().count,
            tasks: tasksCnt.data().count,
            milestones: milestonesCnt.data().count,
            purchaseOrders: poCnt.data().count,
            requisitions: reqCnt.data().count,
            partners: partnersCnt.data().count,
            products: productsCnt.data().count,
            timesheets: timesheetsCnt.data().count,
            expenses: expensesCnt.data().count,
            workOrders: woCnt.data().count,
            employees: employeesCnt.data().count,
            opportunities: oppCnt.data().count,
            contacts: contactsCnt.data().count,
            users: usersCnt.data().count,
        };
        const payload = {
            status: 'ok',
            version: API_VERSION,
            environment: ctx.environment,
            keyId: ctx.keyId,
            scopes: ctx.scopes,
            timestamp: new Date().toISOString(),
            counts,
        };
        await (0, auditAndBackupService_1.recordAiAuditLog)({
            ctx,
            method: 'GET',
            path: '/status',
            statusCode: 200,
            summary: `Status check in ${ctx.environment}`,
        });
        res.status(200).json(payload);
    }
    catch (err) {
        console.error('[AiController] getStatus error:', err);
        res.status(500).json({ error: 'STATUS_ERROR', message: 'Error retrieving status' });
    }
}
/**
 * GET /api/v1/ai/schema
 * Full catalog of modules, collections, fields, and Closed-Loop Information Highway relationships
 */
async function getSchemaController(req, res) {
    const ctx = req.aiContext;
    const schemaCatalog = {
        version: API_VERSION,
        architecture: 'Cloud-First Real-Time Granular Firestore (Root Collections + `erp_products` + `erp_kardex`)',
        businessRules: {
            zeroMockData: 'Empty collections return [] and numeric fields 0. Never invent placeholder rows.',
            costCenterRule: 'Project.code === Project.costCenter',
            realMarginFormula: '(Contract - EAC) / Contract where EAC = max(actualCostAC, plannedCost). Returns "N/D" if EAC === 0.',
            colombiaLaborHourFormula: '((baseSalaryCOP * 1.52) / 210) per Ley 2101/2021. Never invent rate if salary is missing.',
            dynamicTaxByCountry: 'Colombia 19%, México 16%, Chile 19%, Perú 18%, Bolivia 13%, Ecuador 15%, Panamá 7%.',
            nonDestructiveProdWrites: 'In prod, POST /action performs non-destructive deep merge and creates pre-write backup in erp_backups.',
        },
        informationHighways: [
            {
                axis: 'EJE 1: Comercial -> Proyectos STC',
                flow: 'opportunities -> projects (inherits clientNit, offerBudget, projectItems [ITEM 01..N], milestones)',
                joinKeys: ['opportunityId', 'clientId', 'code'],
            },
            {
                axis: 'EJE 2: Ingeniería -> Abastecimiento -> Almacén -> Matriz de Costos',
                flow: 'projects.projectItems -> requisitions (SOLPED) -> purchaseOrders (OC) -> products / kardex -> projects.costMatrix',
                joinKeys: ['projectId', 'projectCode', 'itemCode', 'originRequisitionId', 'sku'],
            },
            {
                axis: 'EJE 3: Campo -> Nómina RRHH -> Valor Ganado (EVM)',
                flow: 'employees (baseSalaryCOP) -> timesheets (hours + itemCode) -> projects.actualCostAC & costMatrix',
                joinKeys: ['employeeId', 'projectId', 'projectCode', 'itemCode'],
            },
            {
                axis: 'EJE 4: Operaciones -> Facturación 48h -> Recaudo -> EBITDA',
                flow: 'projects -> milestones (acceptanceActSigned -> 48h rule) -> billingItems / dian_invoices',
                joinKeys: ['projectId', 'projectCode', 'milestoneIndex'],
            },
        ],
        firestoreStorageLayout: {
            projects: ['projects/{id}', 'tasks/{id}', 'milestones/{id}'],
            procurement: ['purchase_orders/{id}', 'requisitions/{id}', 'equipment/{id}', 'clients_suppliers/{id}'],
            operations: ['timesheets/{id}', 'expenses/{id}', 'ddrs/{id}', 'remissions/{id}', 'work_orders/{id}'],
            hr: ['employees/{id}', 'novelties/{id}', 'sst_inspections/{id}', 'job_positions/{id}', 'candidates/{id}'],
            commercial: ['opportunities/{id}', 'contacts/{id}', 'leads/{id}'],
            productivity: ['todos/{id}', 'calendar_events/{id}', 'documents/{id}', 'chat_groups/{id}'],
            'erp_products/{productId}': 'Unified granular SKU inventory collection',
            'erp_kardex/{kardexId}': 'Immutable stock audit ledger',
            'users/{userId}': 'Corporate users and RBAC profiles',
        },
        queryableModules: aiSchemas_1.ModuleNameEnum.options,
    };
    await (0, auditAndBackupService_1.recordAiAuditLog)({
        ctx,
        method: 'GET',
        path: '/schema',
        statusCode: 200,
        summary: 'Schema & Highway discovery',
    });
    res.status(200).json(schemaCatalog);
}
/**
 * GET /api/v1/ai/data/:module
 * Paginated, filtered, field-projected, condensed reader for any ERP module
 */
async function getModuleDataController(req, res) {
    const ctx = req.aiContext;
    const modParse = aiSchemas_1.ModuleNameEnum.safeParse(req.params.module);
    if (!modParse.success) {
        res.status(400).json({
            error: 'INVALID_MODULE_NAME',
            message: `Unknown module '${req.params.module}'. Valid modules: ${aiSchemas_1.ModuleNameEnum.options.join(', ')}`,
        });
        return;
    }
    const queryParse = aiSchemas_1.DataQuerySchema.safeParse(req.query);
    if (!queryParse.success) {
        res.status(400).json({
            error: 'INVALID_QUERY_PARAMS',
            details: queryParse.error.flatten(),
        });
        return;
    }
    try {
        const result = await (0, erpDataService_1.readErpModuleData)({
            module: modParse.data,
            fields: queryParse.data.fields,
            filter: queryParse.data.filter,
            limit: queryParse.data.limit,
            cursor: queryParse.data.cursor,
            hasPiiScope: ctx.scopes.includes('pii'),
        });
        await (0, auditAndBackupService_1.recordAiAuditLog)({
            ctx,
            method: 'GET',
            path: `/data/${modParse.data}`,
            statusCode: 200,
            summary: `Read ${result.returnedCount}/${result.totalCount} items from ${modParse.data}`,
        });
        res.status(200).json(result);
    }
    catch (err) {
        console.error('[AiController] getModuleData error:', err);
        res.status(500).json({ error: 'DATA_READ_ERROR', message: 'Error reading module data' });
    }
}
/**
 * GET /api/v1/ai/summary
 * Ultra-condensed executive & operational KPIs (?projectCode= optional)
 */
async function getSummaryController(req, res) {
    const ctx = req.aiContext;
    const qParse = aiSchemas_1.SummaryQuerySchema.safeParse(req.query);
    if (!qParse.success) {
        res.status(400).json({ error: 'INVALID_QUERY', details: qParse.error.flatten() });
        return;
    }
    try {
        const db = admin.firestore();
        const [projSnap, poSnap, reqSnap, oppSnap, products] = await Promise.all([
            db.collection('projects').limit(1000).get(),
            db.collection('purchase_orders').limit(1500).get(),
            db.collection('requisitions').limit(1500).get(),
            db.collection('opportunities').limit(1000).get(),
            (0, erpDataService_1.loadProductsFromFirestore)(),
        ]);
        let projects = projSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => !d.isDeleted);
        let purchaseOrders = poSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => !d.isDeleted);
        let requisitions = reqSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => !d.isDeleted);
        const opportunities = oppSnap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => !d.isDeleted);
        const filterCode = qParse.data.projectCode?.trim().toLowerCase();
        if (filterCode) {
            projects = projects.filter((p) => String(p.code || '').toLowerCase() === filterCode);
            purchaseOrders = purchaseOrders.filter((po) => String(po.projectCode || '').toLowerCase() === filterCode);
            requisitions = requisitions.filter((r) => String(r.projectCode || '').toLowerCase() === filterCode);
        }
        const projectSummaries = projects.map((p) => {
            const m = (0, businessRules_1.calculateRealProjectMargin)(p);
            const tax = (0, businessRules_1.getProjectTaxRate)(p.clientCountry || p.location);
            return {
                code: p.code,
                name: p.name,
                status: p.status,
                country: tax.countryName,
                taxRate: tax.rate,
                contractCOP: m.contractAmount,
                eacCOP: m.eac,
                actualCostCOP: m.actualCost,
                committedPOCOP: Number(p.committedCostPO || 0),
                marginPct: m.marginPct,
                itemsCount: Array.isArray(p.projectItems) ? p.projectItems.length : 1,
            };
        });
        const totalContractCOP = projectSummaries.reduce((a, b) => a + b.contractCOP, 0);
        const totalActualCostCOP = projectSummaries.reduce((a, b) => a + b.actualCostCOP, 0);
        const totalCommittedPOCOP = purchaseOrders.reduce((a, b) => a + Number(b.totalAmountCOP || 0), 0);
        const lowStockSkus = products.filter((pr) => Number(pr.realStock || 0) <= Number(pr.minStock || 0)).length;
        const summary = {
            filterProjectCode: qParse.data.projectCode || null,
            kpis: {
                projectsCount: projectSummaries.length,
                totalContractCOP,
                totalActualCostCOP,
                totalCommittedPOCOP,
                openRequisitionsCount: requisitions.filter((r) => r.status !== 'fulfilled').length,
                activeOpportunitiesCount: opportunities.filter((o) => o.stage !== 'lost').length,
                totalSkusInStock: products.length,
                lowStockAlertCount: lowStockSkus,
            },
            projects: projectSummaries,
        };
        await (0, auditAndBackupService_1.recordAiAuditLog)({
            ctx,
            method: 'GET',
            path: '/summary',
            statusCode: 200,
            summary: `Summary KPIs requested (projectCode=${qParse.data.projectCode || 'ALL'})`,
        });
        res.status(200).json(summary);
    }
    catch (err) {
        console.error('[AiController] getSummary error:', err);
        res.status(500).json({ error: 'SUMMARY_ERROR', message: 'Error building summary' });
    }
}
/**
 * GET /api/v1/ai/diagnostics
 * Automated Integrity & Closed-Loop Highway Diagnostic Checks
 */
async function getDiagnosticsController(req, res) {
    const ctx = req.aiContext;
    try {
        const report = await (0, erpDataService_1.runErpIntegrityDiagnostics)();
        await (0, auditAndBackupService_1.recordAiAuditLog)({
            ctx,
            method: 'GET',
            path: '/diagnostics',
            statusCode: 200,
            summary: `Diagnostics executed: ${report.totalIssues} findings (healthy=${report.healthy})`,
        });
        res.status(200).json(report);
    }
    catch (err) {
        console.error('[AiController] getDiagnostics error:', err);
        res.status(500).json({ error: 'DIAGNOSTICS_ERROR', message: 'Error running diagnostics' });
    }
}
/**
 * POST /api/v1/ai/action
 * Validated mutations with Idempotency-Key, Pre-Write Backup in Prod, and Non-Destructive Deep Merge
 */
async function postActionController(req, res) {
    const ctx = req.aiContext;
    const idempotencyKey = req.header('Idempotency-Key');
    // Verify write scope for current environment
    if (ctx.environment === 'prod' && !ctx.scopes.includes('write_prod_safe')) {
        res.status(403).json({
            error: 'FORBIDDEN_PROD_WRITE',
            message: "Writing to production requires scope 'write_prod_safe'.",
        });
        return;
    }
    if (ctx.environment === 'sandbox' && !ctx.scopes.includes('write_sandbox') && !ctx.scopes.includes('write_prod_safe')) {
        res.status(403).json({
            error: 'FORBIDDEN_SANDBOX_WRITE',
            message: "Writing to sandbox requires scope 'write_sandbox'.",
        });
        return;
    }
    // Check Idempotency-Key
    const idemCheck = await (0, auditAndBackupService_1.checkIdempotencyKey)(idempotencyKey, ctx.keyId);
    if (idemCheck.hit) {
        res.setHeader('X-Idempotent-Replay', 'true');
        res.status(200).json(idemCheck.cachedResponse);
        return;
    }
    const parsed = aiSchemas_1.AiActionRequestSchema.safeParse(req.body);
    if (!parsed.success) {
        await (0, auditAndBackupService_1.recordAiAuditLog)({
            ctx,
            method: 'POST',
            path: '/action',
            statusCode: 400,
            idempotencyKey,
            summary: 'Zod validation failed on POST /action',
        });
        res.status(400).json({
            error: 'VALIDATION_ERROR',
            message: 'Payload failed strict Zod schema validation.',
            details: parsed.error.flatten(),
        });
        return;
    }
    try {
        const executionResult = await (0, erpDataService_1.executeAiAction)(parsed.data, ctx);
        await (0, auditAndBackupService_1.saveIdempotencyKey)(idempotencyKey, ctx.keyId, executionResult);
        await (0, auditAndBackupService_1.recordAiAuditLog)({
            ctx,
            method: 'POST',
            path: '/action',
            action: parsed.data.action,
            idempotencyKey,
            backupId: executionResult.backupId,
            statusCode: 200,
            summary: `Executed ${parsed.data.action} on ${executionResult.entityId}`,
        });
        res.status(200).json(executionResult);
    }
    catch (err) {
        const code = err?.statusCode || 500;
        console.error('[AiController] postAction error:', err);
        await (0, auditAndBackupService_1.recordAiAuditLog)({
            ctx,
            method: 'POST',
            path: '/action',
            action: parsed.data.action,
            idempotencyKey,
            statusCode: code,
            summary: `Failed ${parsed.data.action}: ${err?.message || 'Error'}`,
        });
        res.status(code).json({
            error: err?.error || 'ACTION_EXECUTION_ERROR',
            message: code >= 500 ? 'Failed to execute action' : (err?.message || 'Failed to execute action'),
        });
    }
}
//# sourceMappingURL=aiController.js.map