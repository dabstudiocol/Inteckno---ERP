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
exports.aiApi = void 0;
const admin = __importStar(require("firebase-admin"));
const https_1 = require("firebase-functions/v2/https");
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const aiRoutes_1 = require("./routes/aiRoutes");
const geminiProxyRoutes_1 = require("./routes/geminiProxyRoutes");
if (admin.apps.length === 0) {
    admin.initializeApp();
}
const app = (0, express_1.default)();
// Restricted CORS for authorized origins & AI agent gateways
const ALLOWED_ORIGINS = [
    'https://inteckno.web.app',
    'https://inteckno-erp.web.app',
    'https://inteckno-sandbox.web.app',
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:5000',
];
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
app.post('/api/v1/auth/provision-user', async (req, res) => {
    try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
        if (!token) {
            res.status(401).json({ ok: false, error: 'Token requerido' });
            return;
        }
        await admin.auth().verifyIdToken(token);
        const { email, password, displayName } = req.body || {};
        if (!email || !password || String(password).length < 6) {
            res.status(400).json({ ok: false, error: 'Correo y contraseña (>= 6 caracteres) requeridos' });
            return;
        }
        try {
            const created = await admin.auth().createUser({
                email: String(email).trim().toLowerCase(),
                password: String(password),
                displayName: displayName ? String(displayName).trim() : undefined,
            });
            res.json({ ok: true, uid: created.uid, created: true });
        }
        catch (err) {
            if (err?.code === 'auth/email-already-exists') {
                const existing = await admin.auth().getUserByEmail(String(email).trim().toLowerCase());
                res.json({ ok: true, uid: existing.uid, created: false });
            }
            else {
                throw err;
            }
        }
    }
    catch (err) {
        res.status(500).json({ ok: false, error: err?.message || 'Error aprovisionando usuario' });
    }
});
// Mount AI Gateway under both `/api/v1/ai` (via Hosting rewrite) and `/` (direct function invocation)
app.use('/api/v1/ai', aiRoutes_1.aiRouter);
app.use('/', aiRoutes_1.aiRouter);
/**
 * Cloud Functions 2nd Gen HTTP Endpoint
 * Bound to Secret Manager secrets `INTECKNO_AI_MASTER_KEY`, `INTECKNO_AI_KEYS_JSON` and `GEMINI_API_KEY`
 */
exports.aiApi = (0, https_1.onRequest)({
    region: 'us-central1',
    memory: '512MiB',
    timeoutSeconds: 60,
    maxInstances: 10,
    secrets: ['INTECKNO_AI_MASTER_KEY', 'INTECKNO_AI_KEYS_JSON', 'GEMINI_API_KEY'],
}, app);
//# sourceMappingURL=index.js.map