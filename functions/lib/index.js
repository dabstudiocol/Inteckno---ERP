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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.aiApi = exports.onProjectChangeOrderWrite = exports.onProjectWbsTaskWrite = exports.onProjectCostItemWrite = exports.syncUserCustomClaims = void 0;
const admin = __importStar(require("firebase-admin"));
const https_1 = require("firebase-functions/v2/https");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const zod_1 = require("zod");
const aiRoutes_1 = require("./routes/aiRoutes");
const geminiProxyRoutes_1 = require("./routes/geminiProxyRoutes");
const firebaseJwtAuth_1 = require("./middleware/firebaseJwtAuth");
const security_1 = require("./middleware/security");
const adminAuthController_1 = require("./controllers/adminAuthController");
const adminOpsController_1 = require("./controllers/adminOpsController");
var firestoreTriggers_1 = require("./triggers/firestoreTriggers");
Object.defineProperty(exports, "syncUserCustomClaims", { enumerable: true, get: function () { return firestoreTriggers_1.syncUserCustomClaims; } });
Object.defineProperty(exports, "onProjectCostItemWrite", { enumerable: true, get: function () { return firestoreTriggers_1.onProjectCostItemWrite; } });
Object.defineProperty(exports, "onProjectWbsTaskWrite", { enumerable: true, get: function () { return firestoreTriggers_1.onProjectWbsTaskWrite; } });
Object.defineProperty(exports, "onProjectChangeOrderWrite", { enumerable: true, get: function () { return firestoreTriggers_1.onProjectChangeOrderWrite; } });
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const app = (0, express_1.default)();
const PROD_ALLOWED_ORIGINS = [
    'https://inteckno.web.app',
    'https://inteckno-erp.web.app',
    'https://inteckno-sandbox.web.app',
];
const DEV_LOCAL_ORIGINS = [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:5000',
];
// Restricted CORS for authorized origins & AI agent gateways
const ALLOWED_ORIGINS = (0, security_1.getRuntimeEnvironment)() === 'prod'
    ? PROD_ALLOWED_ORIGINS
    : [...PROD_ALLOWED_ORIGINS, ...DEV_LOCAL_ORIGINS];
const ProvisionUserSchema = zod_1.z.object({
    email: zod_1.z.string().email().max(150),
    password: zod_1.z.string().min(12).max(128),
    displayName: zod_1.z.string().trim().min(1).max(150).optional(),
});
app.use((0, cors_1.default)({
    origin: (origin, callback) => {
        // Allow server-to-server AI tool calls (no browser Origin header) or whitelisted web origins
        if (!origin || ALLOWED_ORIGINS.includes(origin)) {
            callback(null, true);
        }
        else {
            callback(new Error('CORS origin not allowed by Inteckno ERP Security Policy'));
        }
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'Idempotency-Key'],
}));
// Proxy multimodal de Gemini (PDFs, fotografías de facturas, RUT, placas) con límite 15MB
const geminiJsonParser = express_1.default.json({ limit: '15mb' });
app.use('/api/v1/ai/gemini', geminiJsonParser, geminiProxyRoutes_1.geminiProxyRouter);
app.use('/gemini', geminiJsonParser, geminiProxyRoutes_1.geminiProxyRouter);
// Strict payload size limit (256kb) for standard machine AI gateway routes
app.use(express_1.default.json({ limit: '256kb' }));
// Endpoint autenticado para aprovisionar usuarios en Firebase Auth desde Administración TI
app.post('/api/v1/auth/provision-user', firebaseJwtAuth_1.authenticateFirebaseJwt, async (req, res) => {
    if (req.firebaseUser?.role !== 'admin_sistemas') {
        res.status(403).json({ ok: false, error: 'FORBIDDEN_ADMIN_SISTEMAS_REQUIRED' });
        return;
    }
    const parsed = ProvisionUserSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ ok: false, error: 'Datos inválidos: correo y contraseña (>= 12 caracteres) requeridos.' });
        return;
    }
    try {
        const cleanEmail = parsed.data.email.trim().toLowerCase();
        const created = await admin.auth().createUser({
            email: cleanEmail,
            password: parsed.data.password,
            displayName: parsed.data.displayName,
        });
        res.status(201).json({ ok: true, uid: created.uid, created: true });
    }
    catch (err) {
        if (err?.code === 'auth/email-already-exists') {
            res.status(409).json({ ok: false, error: 'El correo electrónico ya se encuentra registrado.' });
            return;
        }
        console.error('[ProvisionUser] Error aprovisionando usuario:', err);
        res.status(500).json({ ok: false, error: 'Error interno aprovisionando usuario.' });
    }
});
// Endpoint autenticado para revocar o reactivar usuarios en Firebase Auth (Offboarding TI)
app.post('/api/v1/auth/revoke-user', firebaseJwtAuth_1.authenticateFirebaseJwt, adminAuthController_1.handleRevokeUser);
// Sincronización de Firebase Auth Custom Claims (RBAC Zero-Trust)
app.post('/api/v1/auth/sync-claims', firebaseJwtAuth_1.authenticateFirebaseJwt, adminOpsController_1.handleSyncClaims);
// Endpoints administrativos protegidos: Respaldos en erp_backups y Migración Esquema v2
app.post('/api/v1/admin/create-backup', firebaseJwtAuth_1.authenticateFirebaseJwt, adminOpsController_1.handleCreateBackup);
app.post('/api/v1/admin/migrate-schema-v2', firebaseJwtAuth_1.authenticateFirebaseJwt, adminOpsController_1.handleMigrateSchemaV2);
app.post('/api/v1/admin/migrate-to-spanish-v3', firebaseJwtAuth_1.authenticateFirebaseJwt, adminOpsController_1.handleMigrateToSpanishV3);
app.post('/api/v1/admin/purge-english-legacy', firebaseJwtAuth_1.authenticateFirebaseJwt, adminOpsController_1.handlePurgeEnglishLegacy);
app.post('/api/v1/admin/sanitize-spanish-v3', firebaseJwtAuth_1.authenticateFirebaseJwt, adminOpsController_1.handleSanitizeSpanishV3);
// Mount AI Gateway strictly under `/api/v1/ai`
app.use('/api/v1/ai', aiRoutes_1.aiRouter);
/**
 * Cloud Functions 2nd Gen HTTP Endpoint
 * Bound to Secret Manager secrets `INTECKNO_AI_MASTER_KEY`, `INTECKNO_AI_KEYS_JSON` and `GEMINI_API_KEY`
 */
exports.aiApi = (0, https_1.onRequest)({
    region: 'us-central1',
    memory: '512MiB',
    timeoutSeconds: 120,
    maxInstances: 10,
    secrets: ['INTECKNO_AI_MASTER_KEY', 'INTECKNO_AI_KEYS_JSON', 'GEMINI_API_KEY'],
}, app);
//# sourceMappingURL=index.js.map