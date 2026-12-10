import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import express from 'express';
import cors from 'cors';
import { z } from 'zod';
import { aiRouter } from './routes/aiRoutes';
import { geminiProxyRouter } from './routes/geminiProxyRoutes';
import { authenticateFirebaseJwt } from './middleware/firebaseJwtAuth';
import { getRuntimeEnvironment } from './middleware/security';
import { handleRevokeUser } from './controllers/adminAuthController';
import {
  handleSyncClaims,
  handleCreateBackup,
  handleMigrateSchemaV2,
  handleMigrateToSpanishV3,
  handlePurgeEnglishLegacy,
  handleSanitizeSpanishV3,
} from './controllers/adminOpsController';
export {
  syncUserCustomClaims,
  onProjectCostItemWrite,
  onProjectWbsTaskWrite,
  onProjectChangeOrderWrite,
} from './triggers/firestoreTriggers';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const app = express();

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
const ALLOWED_ORIGINS =
  getRuntimeEnvironment() === 'prod'
    ? PROD_ALLOWED_ORIGINS
    : [...PROD_ALLOWED_ORIGINS, ...DEV_LOCAL_ORIGINS];

const ProvisionUserSchema = z.object({
  email: z.string().email().max(150),
  password: z.string().min(12).max(128),
  displayName: z.string().trim().min(1).max(150).optional(),
});

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow server-to-server AI tool calls (no browser Origin header) or whitelisted web origins
      if (!origin || ALLOWED_ORIGINS.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('CORS origin not allowed by Inteckno ERP Security Policy'));
      }
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'Idempotency-Key'],
  })
);

// Proxy multimodal de Gemini (PDFs, fotografías de facturas, RUT, placas) con límite 15MB
const geminiJsonParser = express.json({ limit: '15mb' });
app.use('/api/v1/ai/gemini', geminiJsonParser, geminiProxyRouter);
app.use('/gemini', geminiJsonParser, geminiProxyRouter);

// Strict payload size limit (256kb) for standard machine AI gateway routes
app.use(express.json({ limit: '256kb' }));

// Endpoint autenticado para aprovisionar usuarios en Firebase Auth desde Administración TI
app.post('/api/v1/auth/provision-user', authenticateFirebaseJwt, async (req, res) => {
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
  } catch (err: any) {
    if (err?.code === 'auth/email-already-exists') {
      res.status(409).json({ ok: false, error: 'El correo electrónico ya se encuentra registrado.' });
      return;
    }
    console.error('[ProvisionUser] Error aprovisionando usuario:', err);
    res.status(500).json({ ok: false, error: 'Error interno aprovisionando usuario.' });
  }
});

// Endpoint autenticado para revocar o reactivar usuarios en Firebase Auth (Offboarding TI)
app.post('/api/v1/auth/revoke-user', authenticateFirebaseJwt, handleRevokeUser);

// Sincronización de Firebase Auth Custom Claims (RBAC Zero-Trust)
app.post('/api/v1/auth/sync-claims', authenticateFirebaseJwt, handleSyncClaims);

// Endpoints administrativos protegidos: Respaldos en erp_backups y Migración Esquema v2
app.post('/api/v1/admin/create-backup', authenticateFirebaseJwt, handleCreateBackup);
app.post('/api/v1/admin/migrate-schema-v2', authenticateFirebaseJwt, handleMigrateSchemaV2);
app.post('/api/v1/admin/migrate-to-spanish-v3', authenticateFirebaseJwt, handleMigrateToSpanishV3);
app.post('/api/v1/admin/purge-english-legacy', authenticateFirebaseJwt, handlePurgeEnglishLegacy);
app.post('/api/v1/admin/sanitize-spanish-v3', authenticateFirebaseJwt, handleSanitizeSpanishV3);

// Mount AI Gateway strictly under `/api/v1/ai`
app.use('/api/v1/ai', aiRouter);

/**
 * Cloud Functions 2nd Gen HTTP Endpoint
 * Bound to Secret Manager secrets `INTECKNO_AI_MASTER_KEY`, `INTECKNO_AI_KEYS_JSON` and `GEMINI_API_KEY`
 */
export const aiApi = onRequest(
  {
    region: 'us-central1',
    memory: '512MiB',
    timeoutSeconds: 120,
    maxInstances: 10,
    secrets: ['INTECKNO_AI_MASTER_KEY', 'INTECKNO_AI_KEYS_JSON', 'GEMINI_API_KEY'],
  },
  app
);
