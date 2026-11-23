import * as admin from 'firebase-admin';
import { onRequest } from 'firebase-functions/v2/https';
import express from 'express';
import cors from 'cors';
import { aiRouter } from './routes/aiRoutes';
import { geminiProxyRouter } from './routes/geminiProxyRoutes';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const app = express();

// Restricted CORS for authorized origins & AI agent gateways
const ALLOWED_ORIGINS = [
  'https://inteckno.web.app',
  'https://inteckno-erp.web.app',
  'https://inteckno-sandbox.web.app',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:5000',
];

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
    } catch (err: any) {
      if (err?.code === 'auth/email-already-exists') {
        const existing = await admin.auth().getUserByEmail(String(email).trim().toLowerCase());
        res.json({ ok: true, uid: existing.uid, created: false });
      } else {
        throw err;
      }
    }
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Error aprovisionando usuario' });
  }
});

// Mount AI Gateway under both `/api/v1/ai` (via Hosting rewrite) and `/` (direct function invocation)
app.use('/api/v1/ai', aiRouter);
app.use('/', aiRouter);

/**
 * Cloud Functions 2nd Gen HTTP Endpoint
 * Bound to Secret Manager secrets `INTECKNO_AI_MASTER_KEY`, `INTECKNO_AI_KEYS_JSON` and `GEMINI_API_KEY`
 */
export const aiApi = onRequest(
  {
    region: 'us-central1',
    memory: '512MiB',
    timeoutSeconds: 60,
    maxInstances: 10,
    secrets: ['INTECKNO_AI_MASTER_KEY', 'INTECKNO_AI_KEYS_JSON', 'GEMINI_API_KEY'],
  },
  app
);
