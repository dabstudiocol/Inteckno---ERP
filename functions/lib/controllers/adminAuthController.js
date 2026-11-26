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
exports.handleRevokeUser = handleRevokeUser;
const admin = __importStar(require("firebase-admin"));
const zod_1 = require("zod");
const RevokeUserSchema = zod_1.z
    .object({
    uid: zod_1.z.string().trim().min(1).max(128).optional(),
    email: zod_1.z.string().trim().email().max(150).optional(),
    userId: zod_1.z.string().trim().min(1).max(128).optional(),
    disabled: zod_1.z.boolean().optional(),
})
    .refine((d) => Boolean(d.uid || d.email), {
    message: 'Debe proporcionar uid o email del usuario.',
});
async function handleRevokeUser(req, res) {
    if (req.firebaseUser?.role !== 'admin_sistemas') {
        res.status(403).json({ ok: false, error: 'FORBIDDEN_ADMIN_SISTEMAS_REQUIRED' });
        return;
    }
    const parsed = RevokeUserSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message || 'Datos inválidos para revocar usuario.',
        });
        return;
    }
    const disabled = parsed.data.disabled ?? true;
    const cleanEmail = parsed.data.email?.trim().toLowerCase();
    try {
        let userRecord = null;
        if (parsed.data.uid) {
            userRecord = await admin.auth().getUser(parsed.data.uid);
        }
        else if (cleanEmail) {
            userRecord = await admin.auth().getUserByEmail(cleanEmail);
        }
        if (!userRecord) {
            res.status(404).json({ ok: false, error: 'Usuario no encontrado en Firebase Auth.' });
            return;
        }
        if (disabled && userRecord.uid === req.firebaseUser.uid) {
            res.status(400).json({ ok: false, error: 'No puede revocar su propia cuenta activa.' });
            return;
        }
        await admin.auth().updateUser(userRecord.uid, { disabled });
        if (disabled) {
            await admin.auth().revokeRefreshTokens(userRecord.uid);
        }
        const db = admin.firestore();
        const now = new Date().toISOString();
        const statusPatch = {
            isActive: !disabled,
            active: !disabled,
            disabled,
            updatedAt: now,
            revokedBy: req.firebaseUser.email,
        };
        const targetEmail = (cleanEmail || userRecord.email || '').trim().toLowerCase();
        if (parsed.data.userId) {
            await db.collection('user_directory').doc(parsed.data.userId).set(statusPatch, { merge: true });
        }
        else if (targetEmail) {
            const snap = await db
                .collection('user_directory')
                .where('email', '==', targetEmail)
                .limit(5)
                .get();
            await Promise.all(snap.docs.map((d) => d.ref.set(statusPatch, { merge: true })));
        }
        if (targetEmail) {
            await db.collection('user_roles_by_email').doc(targetEmail).set(statusPatch, { merge: true });
        }
        res.status(200).json({
            ok: true,
            uid: userRecord.uid,
            email: targetEmail || null,
            disabled,
            tokensRevoked: disabled,
        });
    }
    catch (err) {
        if (err?.code === 'auth/user-not-found') {
            res.status(404).json({ ok: false, error: 'El usuario no existe en Firebase Auth.' });
            return;
        }
        console.error('[RevokeUser] Error revocando usuario en Firebase Auth:', err);
        res.status(500).json({ ok: false, error: 'Error interno revocando acceso del usuario.' });
    }
}
//# sourceMappingURL=adminAuthController.js.map