import * as admin from 'firebase-admin';

if (admin.apps.length === 0) {
  admin.initializeApp();
}

const ADMIN_ROLES = new Set(['admin_sistemas', 'gerente_general', 'gerente_administrativa']);

async function bootstrapAuthClaims(): Promise<void> {
  const db = admin.firestore();
  const auth = admin.auth();
  const now = new Date().toISOString();

  const [usersSnap, roleIdxSnap] = await Promise.all([
    db.collection('users').get(),
    db.collection('user_roles_by_email').get(),
  ]);

  const roleByEmail = new Map<string, { role: string; userId?: string }>();
  for (const doc of roleIdxSnap.docs) {
    const data = doc.data() || {};
    const email = String(data.email || doc.id || '').toLowerCase().trim();
    if (email && typeof data.role === 'string' && data.role) {
      roleByEmail.set(email, { role: data.role, userId: data.userId ? String(data.userId) : undefined });
    }
  }

  let processed = 0;
  let claimsUpdated = 0;
  let directoryBackfilled = 0;
  let skippedAuthNotFound = 0;

  for (const userDoc of usersSnap.docs) {
    const u = userDoc.data() || {};
    const erpUserId = String(u.id || userDoc.id);
    const email = String(u.email || '').toLowerCase().trim();
    const isActive = u.isActive !== false && u.accountStatus !== 'desactivada' && u.isDeleted !== true;
    const role =
      (typeof u.role === 'string' && u.role) ||
      (email ? roleByEmail.get(email)?.role : '') ||
      '';

    // Backfill idempotente de user_directory/{user.id} (solo campos no sensibles)
    await db.collection('user_directory').doc(erpUserId).set(
      {
        id: erpUserId,
        name: String(u.name || email || erpUserId),
        role,
        roleLabel: String(u.roleLabel || ''),
        department: String(u.department || ''),
        avatarColor: String(u.avatarColor || '#00668F'),
        isActive,
        updatedAt: now,
      },
      { merge: true }
    );
    directoryBackfilled += 1;

    if (!email || !role) {
      processed += 1;
      continue;
    }

    try {
      const authUser = await auth.getUserByEmail(email);
      if (isActive && !authUser.emailVerified) {
        await auth.updateUser(authUser.uid, { emailVerified: true });
      }
      await auth.setCustomUserClaims(authUser.uid, {
        role,
        active: isActive,
        erpUserId,
        admin: ADMIN_ROLES.has(role),
      });
      claimsUpdated += 1;
    } catch (err: any) {
      if (err?.code === 'auth/user-not-found') {
        skippedAuthNotFound += 1;
      } else {
        console.error(`[bootstrapAuthClaims] Error procesando ${email}:`, err?.code || err?.message);
      }
    }
    processed += 1;
  }

  console.log(
    JSON.stringify({
      ok: true,
      processed,
      directoryBackfilled,
      claimsUpdated,
      skippedAuthNotFound,
      timestamp: now,
    })
  );
}

bootstrapAuthClaims().catch((err) => {
  console.error('[bootstrapAuthClaims] Fatal:', err);
  process.exit(1);
});
