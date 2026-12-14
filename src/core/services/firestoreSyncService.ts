import { reportSyncError } from './syncErrorReporter';
import { COLECCIONES_V3, colaboradorFromFirestore, terceroFromFirestore, oportunidadFromFirestore, productoToFirestore, productoFromFirestore } from './spanishSchemaV3';
/**
 * CLOUD FIRESTORE SYNCHRONIZATION SERVICE FOR INTECKNO ERP
 * - Keeps user profiles, chat messages, and corporate records synchronized across users in real-time.
 * - Protects against data loss and provides offline-first durability with IndexedDB.
 * - Sanitizes input payloads to defend against injection attacks and data tampering.
 */

import {
  collection,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  getDocs,
  onSnapshot,
  query,
  limit,
  orderBy,
  where,
  Unsubscribe,
  runTransaction,
} from 'firebase/firestore';
import {
  getFirebaseDb,
  getFirebaseAuth,
  reportSnapshotSyncMeta,
  clearSnapshotSyncMeta,
} from './firebaseClient';
import { stripUndefinedDeep } from './firestoreClient';
import {
  syncDomainSliceGranular,
  subscribeDomainSliceGranular,
  ErpDomainSliceKey,
} from '../storage/slices/cloudGranularSync';
import { initModuleConfigsCloudSync } from './moduleConfigService';
import {
  GRANULAR_COLLECTIONS,
  loadGranularCollection,
  syncGranularCollection,
  subscribeToGranularCollection,
  migrateLegacyMegaDocsToGranular,
} from './granularRepositories';
import { User, UserRole, ChatMessage, Product, InventoryAuditLog } from '../../types';

// Sanitize string to prevent basic script injection (XSS defense)
export function sanitizeText(input: string | undefined): string {
  if (!input) return '';
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .trim();
}

/**
 * Sync a single user profile to Cloud Firestore
 */
export async function syncUserToCloud(user: User): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !user?.id) return false;

  try {
    const userRef = doc(db, 'usuarios', user.id);

    // Construct clean, schema-compliant user payload
    const payload: Partial<User> = {
      id: user.id,
      name: sanitizeText(user.name),
      email: user.email.toLowerCase().trim(),
      role: user.role,
      roleLabel: user.roleLabel || '',
      department: user.department || '',
      phone: sanitizeText(user.phone),
      bloodType: user.bloodType || 'O+',
      avatar: user.avatar || '',
      avatarColor: user.avatarColor || '#00668F',
      competencies: user.competencies || [],
      hseqStatus: user.hseqStatus || 'valid',
      hseqExpiresAt: user.hseqExpiresAt || '2027-12-31',
      canWorkHeights: Boolean(user.canWorkHeights),
      isActive: user.isActive !== undefined ? user.isActive : true,
    };

    if (user.birthDate) payload.birthDate = user.birthDate;
    if (user.address) payload.address = sanitizeText(user.address);
    if (user.city) payload.city = sanitizeText(user.city);
    if (user.nationalId) payload.nationalId = sanitizeText(user.nationalId);
    if (user.emergencyContactName) payload.emergencyContactName = sanitizeText(user.emergencyContactName);
    if (user.emergencyContactPhone) payload.emergencyContactPhone = sanitizeText(user.emergencyContactPhone);
    if (user.photoUrl) payload.photoUrl = user.photoUrl;
    if (user.jobPositionId) payload.jobPositionId = user.jobPositionId;
    if (user.jobPosition) payload.jobPosition = user.jobPosition;
    if (user.jobReadinessScore !== undefined) payload.jobReadinessScore = user.jobReadinessScore;
    if (user.lucianaImprovementPlan) payload.lucianaImprovementPlan = user.lucianaImprovementPlan;
    if (user.verifiedSkills) payload.verifiedSkills = user.verifiedSkills;
    if (user.certifications) payload.certifications = user.certifications;
    if (user.linkedInUrl) payload.linkedInUrl = user.linkedInUrl;
    if (user.professionalProfile) payload.professionalProfile = user.professionalProfile;
    if (user.preferences) payload.preferences = user.preferences;
    if (user.accountStatus) payload.accountStatus = user.accountStatus;
    if (user.m365AccountSynced !== undefined) payload.m365AccountSynced = user.m365AccountSynced;
    if (user.forcePasswordChange !== undefined) payload.forcePasswordChange = user.forcePasswordChange;
    // password nunca se persiste en Firestore (Firebase Auth gestiona credenciales)
    if (user.performanceEvaluations) payload.performanceEvaluations = user.performanceEvaluations;
    if (user.dataPrivacyConsent) payload.dataPrivacyConsent = user.dataPrivacyConsent;
    if (user.inductionPath) payload.inductionPath = user.inductionPath;
    if (user.onboardingCompleted !== undefined) payload.onboardingCompleted = user.onboardingCompleted;

    const cleanPayload = stripUndefinedDeep(payload);
    await setDoc(userRef, cleanPayload, { merge: true });
    // Sincronizar proyección pública sin PII (user_directory) para selectores de personal
    await setDoc(
      doc(db, 'user_directory', user.id),
      {
        id: user.id,
        name: payload.name,
        role: payload.role,
        roleLabel: payload.roleLabel || '',
        department: payload.department || '',
        avatarColor: payload.avatarColor || '#00668F',
        isActive: payload.isActive,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    // Sincronizar índice de rol por email para validación Zero-Trust en Firestore Rules
    if (payload.email && payload.role) {
      await syncUserRoleIndexToCloud(payload.email, payload.role, user.id, user.isActive !== false);
    }
    return true;
  } catch (err) {
    console.warn('[FirestoreSync] Error sincronizando usuario:', err);
    return false;
  }
}

/**
 * Sincroniza el documento de autorización Zero-Trust en `user_roles_by_email/{email}`
 * utilizado por `firestore.rules` para verificar el rol del usuario autenticado.
 */
export async function syncUserRoleIndexToCloud(
  email: string,
  role: string,
  userId?: string,
  _isActive = true
): Promise<boolean> {
  const db = getFirebaseDb();
  const cleanEmail = email?.toLowerCase().trim();
  if (!db || !cleanEmail || !role) return false;
  try {
    await setDoc(
      doc(db, 'roles_por_correo', cleanEmail),
      {
        email: cleanEmail,
        role,
        userId: userId || '',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn('[FirestoreSync] Error sincronizando user_roles_by_email:', err);
    return false;
  }
}

/**
 * Busca un usuario en Cloud Firestore por su correo electrónico (limpiando cualquier campo legacy).
 */
export async function loadUserByEmailFromCloud(email: string): Promise<User | null> {
  const cleanEmail = email?.toLowerCase().trim();
  if (!cleanEmail) return null;

  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const auth = getFirebaseAuth();
    const fbUser = auth?.currentUser;
    const isCurrentAuthUser = Boolean(fbUser && fbUser.email?.toLowerCase().trim() === cleanEmail);

    // 1. Consultar en paralelo: doc por UID + docs por email (minúsculas y original)
    const [byUidSnap, snapLower, snapTrimmed] = await Promise.all([
      isCurrentAuthUser && fbUser ? getDoc(doc(db, 'usuarios', fbUser.uid)).catch(() => null) : Promise.resolve(null),
      getDocs(query(collection(db, 'usuarios'), where('email', '==', cleanEmail))).catch(() => null),
      email.trim() !== cleanEmail
        ? getDocs(query(collection(db, 'usuarios'), where('email', '==', email.trim()))).catch(() => null)
        : Promise.resolve(null),
    ]);

    const candidateDocs: Array<{ id: string; data: Record<string, unknown> }> = [];
    const seenIds = new Set<string>();
    const pushDoc = (id: string, data: Record<string, unknown> | undefined) => {
      if (!data || seenIds.has(id)) return;
      const clean = { ...data };
      delete clean.password;
      if ((clean as { isDeleted?: boolean }).isDeleted) return;
      seenIds.add(id);
      candidateDocs.push({ id, data: clean });
    };

    if (byUidSnap && byUidSnap.exists()) {
      pushDoc(byUidSnap.id, byUidSnap.data() as Record<string, unknown>);
    }
    snapLower?.docs.forEach((d) => pushDoc(d.id, d.data() as Record<string, unknown>));
    snapTrimmed?.docs.forEach((d) => pushDoc(d.id, d.data() as Record<string, unknown>));

    if (candidateDocs.length > 0) {
      const uidDoc = isCurrentAuthUser && fbUser ? candidateDocs.find((d) => d.id === fbUser.uid) : undefined;
      const richDoc =
        candidateDocs.find((d) => Boolean(d.data.photoUrl) || Boolean(d.data.position) || Boolean(d.data.professionalProfile)) ||
        candidateDocs.find((d) => d.id !== fbUser?.uid) ||
        candidateDocs[0];

      const base = uidDoc?.data || {};
      const hist = richDoc?.data || {};
      const pick = <T,>(a: T | undefined, b: T | undefined): T | undefined => {
        if (typeof a === 'string') return (a.trim() ? a : b) as T | undefined;
        if (Array.isArray(a)) return (a.length > 0 ? a : b) as T | undefined;
        return a !== undefined && a !== null ? a : b;
      };

      const merged: User = {
        ...(hist as unknown as User),
        ...(base as unknown as User),
        id: (isCurrentAuthUser && fbUser ? fbUser.uid : undefined) || String(base.id || hist.id || richDoc.id),
        email: cleanEmail,
        name: String(pick(hist.name as string, base.name as string) || 'Usuario Inteckno'),
        role: (base.role || hist.role || (cleanEmail === 'sistemas@inteckno.com' ? 'admin_sistemas' : 'tecnico_stc')) as UserRole,
        roleLabel: String(pick(base.roleLabel as string, hist.roleLabel as string) || ''),
        position: pick(hist.position as string, base.position as string),
        department: String(pick(hist.department as string, base.department as string) || ''),
        departmentId: pick(hist.departmentId as string, base.departmentId as string),
        phone: String(pick(hist.phone as string, base.phone as string) || ''),
        photoUrl: pick(hist.photoUrl as string, base.photoUrl as string),
        avatar: String(pick(hist.avatar as string, base.avatar as string) || ''),
        birthDate: pick(hist.birthDate as string, base.birthDate as string),
        bloodType: pick(hist.bloodType as string, base.bloodType as string),
        address: pick(hist.address as string, base.address as string),
        city: pick(hist.city as string, base.city as string),
        nationalId: pick(hist.nationalId as string, base.nationalId as string),
        employeeId: pick(hist.employeeId as string, base.employeeId as string),
        jobPositionId: pick(hist.jobPositionId as string, base.jobPositionId as string),
        linkedInUrl: pick(hist.linkedInUrl as string, base.linkedInUrl as string),
        emergencyContactName: pick(hist.emergencyContactName as string, base.emergencyContactName as string),
        emergencyContactPhone: pick(hist.emergencyContactPhone as string, base.emergencyContactPhone as string),
        competencies: (pick(hist.competencies as string[], base.competencies as string[]) || []) as string[],
        verifiedSkills: pick(hist.verifiedSkills as User['verifiedSkills'], base.verifiedSkills as User['verifiedSkills']),
        certifications: (pick(hist.certifications as User['certifications'], base.certifications as User['certifications']) || []) as User['certifications'],
        professionalProfile: pick(hist.professionalProfile as User['professionalProfile'], base.professionalProfile as User['professionalProfile']),
        jobPosition: pick(hist.jobPosition as User['jobPosition'], base.jobPosition as User['jobPosition']),
        preferences: pick(hist.preferences as User['preferences'], base.preferences as User['preferences']),
        isActive: base.isActive !== false && hist.isActive !== false,
        accountStatus: (base.accountStatus || hist.accountStatus || 'activa') as User['accountStatus'],
      };

      // Si el stub por UID no tenía photoUrl/position y la fusión aportó datos reales, persistir en users/{uid}
      if (isCurrentAuthUser && fbUser && (!base.photoUrl && merged.photoUrl || !base.position && merged.position)) {
        setDoc(
          doc(db, 'usuarios', fbUser.uid),
          stripUndefinedDeep({ ...merged, authUid: fbUser.uid, updatedAt: new Date().toISOString() }),
          { merge: true }
        ).catch(() => {});
      }

      return merged;
    }

    // 3. Fallback determinista por Custom Claims de Firebase Auth, user_roles_by_email o superadmin bootstrap
    if (fbUser && fbUser.email?.toLowerCase().trim() === cleanEmail) {
      const [tokenResult, roleSnap] = await Promise.all([
        fbUser.getIdTokenResult().catch(() => null),
        getDoc(doc(db, 'roles_por_correo', cleanEmail)).catch(() => null),
      ]);
      const roleData = roleSnap?.exists() ? roleSnap.data() : null;
      const isBootstrapAdmin = cleanEmail === 'sistemas@inteckno.com';
      const resolvedRole = (
        (tokenResult?.claims?.role as UserRole | undefined) ||
        (roleData?.role as UserRole | undefined) ||
        (isBootstrapAdmin ? ('admin_sistemas' as UserRole) : undefined)
      );
      if (resolvedRole && tokenResult?.claims?.active !== false && roleData?.active !== false) {
        const erpUserId = isBootstrapAdmin
          ? fbUser.uid
          : String(tokenResult?.claims?.erpUserId || roleData?.userId || fbUser.uid);
        const now = new Date().toISOString();
        const repairedUser: User = {
          id: erpUserId,
          name: isBootstrapAdmin
            ? 'Sistemas Inteckno'
            : fbUser.displayName || String(roleData?.name || cleanEmail.split('@')[0]),
          email: cleanEmail,
          role: resolvedRole,
          roleLabel: isBootstrapAdmin
            ? 'Administrador de Sistemas & TI'
            : String(roleData?.roleLabel || resolvedRole),
          department: isBootstrapAdmin ? 'Sistemas & TI' : String(roleData?.department || 'Operaciones'),
          phone: '',
          avatar: isBootstrapAdmin ? 'SI' : (fbUser.displayName || cleanEmail).slice(0, 2).toUpperCase(),
          avatarColor: '#E7FA70',
          isActive: true,
          accountStatus: 'activa',
          competencies: [],
          hseqStatus: 'valid',
          hseqExpiresAt: '2030-12-31',
          canWorkHeights: false,
        };

        // Auto-reparar ficha en Firestore para sesiones posteriores
        setDoc(
          doc(db, 'usuarios', fbUser.uid),
          stripUndefinedDeep({ ...repairedUser, authUid: fbUser.uid, updatedAt: now }),
          { merge: true }
        ).catch(() => {});
        setDoc(
          doc(db, 'roles_por_correo', cleanEmail),
          stripUndefinedDeep({ email: cleanEmail, role: resolvedRole, userId: erpUserId, active: true, updatedAt: now }),
          { merge: true }
        ).catch(() => {});

        return repairedUser;
      }
    }
    return null;
  } catch (err) {
    console.warn('[FirestoreSync] Error consultando usuario por email:', err);
    return null;
  }
}

const LEGACY_DELETED_ENTITIES_STORAGE_KEY = 'ITK_DELETED_ENTITY_IDS_V1';

let inMemoryDeletedEntityIds = new Set<string>();
let legacyDeletedImported = false;

function persistDeletedIdsToCloud(list: string[]): void {
  const db = getFirebaseDb();
  if (!db) return;
  const regRef = doc(db, GRANULAR_COLLECTIONS.erpConfig, 'deleted_registry');
  setDoc(
    regRef,
    { id: 'deleted_registry', deletedIds: list, updatedAt: new Date().toISOString() },
    { merge: true }
  ).catch((err) => reportSyncError('firestoreSyncService', err));
}

export function getDeletedEntityIds(): Set<string> {
  if (!legacyDeletedImported && typeof localStorage !== 'undefined') {
    legacyDeletedImported = true;
    try {
      const raw = localStorage.getItem(LEGACY_DELETED_ENTITIES_STORAGE_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length > 0) {
          arr.forEach((x) => inMemoryDeletedEntityIds.add(String(x)));
          persistDeletedIdsToCloud(Array.from(inMemoryDeletedEntityIds));
        }
        localStorage.removeItem(LEGACY_DELETED_ENTITIES_STORAGE_KEY);
      }
    } catch {
      // Sin acceso a localStorage
    }
  }
  return new Set(inMemoryDeletedEntityIds);
}

export function markEntityAsDeletedPermanent(idsOrEmails: (string | undefined)[]): void {
  try {
    const set = getDeletedEntityIds();
    let changed = false;
    idsOrEmails.forEach((val) => {
      if (!val) return;
      const clean = String(val).trim();
      if (clean && !set.has(clean)) {
        set.add(clean);
        changed = true;
      }
      const lower = clean.toLowerCase();
      if (lower && !set.has(lower)) {
        set.add(lower);
        changed = true;
      }
    });
    if (changed) {
      inMemoryDeletedEntityIds = new Set(set);
      persistDeletedIdsToCloud(Array.from(set));
    }
  } catch (e) {
    console.warn('[FirestoreSync] Error guardando registro de eliminados:', e);
  }
}

export function unmarkEntityAsDeletedPermanent(idsOrEmails: (string | undefined)[]): void {
  try {
    const set = getDeletedEntityIds();
    let changed = false;
    idsOrEmails.forEach((val) => {
      if (!val) return;
      const clean = String(val).trim();
      if (set.has(clean)) {
        set.delete(clean);
        changed = true;
      }
      const lower = clean.toLowerCase();
      if (set.has(lower)) {
        set.delete(lower);
        changed = true;
      }
    });
    if (changed) {
      inMemoryDeletedEntityIds = new Set(set);
      persistDeletedIdsToCloud(Array.from(set));
    }
  } catch (e) {
    console.warn('[FirestoreSync] Error desmarcando registro de eliminados:', e);
  }
}

export function isEntityDeletedPermanent(id?: string, email?: string): boolean {
  const set = getDeletedEntityIds();
  if (id && (set.has(id) || set.has(id.toLowerCase()))) return true;
  if (email && (set.has(email) || set.has(email.toLowerCase().trim()))) return true;
  return false;
}

/**
 * Elimina permanentemente un usuario de Cloud Firestore y registra su tombstone
 * para que nunca vuelva a recrearse desde semillas ni cachés locales.
 */
export async function deleteUserFromCloud(userId: string, email?: string): Promise<boolean> {
  markEntityAsDeletedPermanent([userId, email, `EMP-${userId}`]);
  const db = getFirebaseDb();
  if (!db || !userId) return false;

  try {
    const userRef = doc(db, 'users', userId);
    await setDoc(userRef, { isDeleted: true, isActive: false, accountStatus: 'desactivada' }, { merge: true }).catch((err) => reportSyncError('firestoreSyncService', err));
    await deleteDoc(userRef).catch((err) => reportSyncError('firestoreSyncService', err));

    if (email) {
      const cleanEmail = email.toLowerCase().trim();
      await deleteDoc(doc(db, 'user_roles_by_email', cleanEmail)).catch((err) => reportSyncError('firestoreSyncService', err));
      const usersCol = collection(db, 'users');
      const snap = await getDocs(usersCol);
      const deletions: Promise<any>[] = [];
      snap.forEach((d) => {
        const data = d.data() as any;
        if (d.id === userId || (data?.email && String(data.email).toLowerCase().trim() === cleanEmail)) {
          markEntityAsDeletedPermanent([d.id, data?.email]);
          deletions.push(deleteDoc(doc(db, 'users', d.id)).catch((err) => reportSyncError('firestoreSyncService', err)));
        }
      });
      await Promise.all(deletions);
    }
    return true;
  } catch (err) {
    console.warn('[FirestoreSync] Error eliminando usuario de Cloud:', err);
    return false;
  }
}

/**
 * Load all users from Cloud Firestore (excluyendo usuarios eliminados permanentemente)
 */
export async function loadUsersFromCloud(): Promise<User[]> {
  const db = getFirebaseDb();
  if (!db) return [];

  try {
    // Sincronizar primero el registro global de eliminados en erp_config/deleted_registry
    try {
      const regSnap = await getDoc(doc(db, GRANULAR_COLLECTIONS.erpConfig, 'deleted_registry'));
      if (regSnap.exists()) {
        const cloudDeleted = regSnap.data()?.deletedIds;
        if (Array.isArray(cloudDeleted) && cloudDeleted.length > 0) {
          cloudDeleted.forEach((id: string) => inMemoryDeletedEntityIds.add(String(id)));
        }
      }
    } catch (err) { reportSyncError('firestoreSyncService', err); }

    const usersCol = query(collection(db, 'usuarios'), limit(300));
    const snap = await getDocs(usersCol);
    const users: User[] = [];
    snap.forEach((d) => {
      const rawData = { ...(d.data() as Record<string, unknown>) };
      delete rawData.password;
      const data = rawData as unknown as User & { isDeleted?: boolean };
      if (data?.isDeleted || isEntityDeletedPermanent(data?.id || d.id, data?.email)) {
        markEntityAsDeletedPermanent([d.id, data?.id, data?.email]);
        return;
      }
      if (data && data.id && data.name && data.email) {
        users.push(data);
      }
    });
    return users;
  } catch (err) {
    console.warn('[FirestoreSync] Error cargando usuarios desde Cloud:', err);
    return [];
  }
}

/**
 * Detecta y sincroniza automáticamente usuarios locales personalizados hacia Cloud Firestore.
 */
export async function syncLocalCustomUsersToCloud(localUsers: User[]): Promise<number> {
  const db = getFirebaseDb();
  if (!db || !Array.isArray(localUsers)) return 0;

  try {
    const cloudUsers = await loadUsersFromCloud();
    const cloudMap = new Map<string, User>();
    cloudUsers.forEach((u) => cloudMap.set(u.id, u));

    let pushed = 0;
    for (const u of localUsers) {
      if (!u?.id || isEntityDeletedPermanent(u.id, u.email)) continue;
      const c = cloudMap.get(u.id);

      const hasPhoto = Boolean(u.photoUrl && (!c || !c.photoUrl || c.photoUrl.length < 50));
      const hasPhone = Boolean(u.phone && (!c || u.phone !== c.phone));
      const hasBlood = Boolean(u.bloodType && (!c || u.bloodType !== c.bloodType));
      const hasBirth = Boolean(u.birthDate && (!c || u.birthDate !== c.birthDate));
      const hasContact = Boolean(u.emergencyContactPhone && (!c || u.emergencyContactPhone !== c.emergencyContactPhone));

      if (hasPhoto || hasPhone || hasBlood || hasBirth || hasContact || !c) {
        const merged: User = {
          ...(c || {}),
          ...u,
          photoUrl: u.photoUrl || c?.photoUrl || '',
          bloodType: u.bloodType || c?.bloodType || '',
          phone: u.phone || c?.phone || '',
          birthDate: u.birthDate || c?.birthDate || '',
        };
        const ok = await syncUserToCloud(merged);
        if (ok) pushed++;
      }
    }
    return pushed;
  } catch (err) {
    console.warn('[FirestoreSync] Error en syncLocalCustomUsersToCloud:', err);
    return 0;
  }
}

const FULL_USERS_READ_ROLES = new Set<string>([
  'admin_sistemas',
  'gerente_general',
  'gerente_administrativa',
  'coord_talento_humano',
  'auxiliar_talento_humano',
]);

/**
 * Subscribe to real-time updates for users (incluyendo bajas permanentes).
 * Para roles estándar lee `user_directory` (sin PII); solo Admin/RRHH lee `users` completo.
 */
export function subscribeToCloudUsers(
  onUpdate: (users: User[], removedIds?: string[]) => void,
  userRole?: UserRole
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const targetColName = userRole && FULL_USERS_READ_ROLES.has(userRole) ? 'usuarios' : 'colaboradores';
    const usersCol = query(collection(db, targetColName), limit(300));
    const sourceKey = `cloudUsers:${targetColName}`;
    const unsub = onSnapshot(
      usersCol,
      { includeMetadataChanges: true },
      (snap) => {
        reportSnapshotSyncMeta(sourceKey, {
          hasPendingWrites: snap.metadata.hasPendingWrites,
          fromCache: snap.metadata.fromCache,
        });
        const users: User[] = [];
        const removedIds: string[] = [];

        snap.docChanges().forEach((change) => {
          if (change.type === 'removed') {
            const dData = change.doc.data() as any;
            markEntityAsDeletedPermanent([change.doc.id, dData?.id, dData?.email]);
            removedIds.push(change.doc.id);
          }
        });

        snap.forEach((d) => {
          const rawData = { ...(d.data() as Record<string, unknown>) };
          delete rawData.password;
          const data = rawData as unknown as User & { isDeleted?: boolean };
          if (data?.isDeleted || isEntityDeletedPermanent(data?.id || d.id, data?.email)) {
            markEntityAsDeletedPermanent([d.id, data?.id, data?.email]);
            removedIds.push(d.id);
            if (data?.id) removedIds.push(data.id);
            return;
          }
          if (data && data.id && data.name) {
            users.push(data);
          }
        });

        if (users.length > 0 || removedIds.length > 0) {
          onUpdate(users, removedIds);
        }
      },
      (error) => {
        console.warn(`[FirestoreSync] Listener error on ${targetColName}:`, error);
      }
    );
    return () => {
      unsub();
      clearSnapshotSyncMeta(sourceKey);
    };
  } catch (err) {
    console.warn('[FirestoreSync] Error configurando suscripción a usuarios:', err);
    return null;
  }
}

/**
 * Sync a chat message to Cloud Firestore for cross-user real-time communication
 */
export async function syncChatMessageToCloud(message: ChatMessage): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !message?.id) return false;

  try {
    const msgRef = doc(db, 'mensajes_chat', message.id);
    const payload: Partial<ChatMessage> = {
      id: message.id,
      channel: message.channel,
      senderId: message.senderId,
      senderName: sanitizeText(message.senderName),
      senderRole: message.senderRole || '',
      avatarColor: message.avatarColor || '#00668F',
      text: sanitizeText(message.text),
      timestamp: message.timestamp || new Date().toISOString(),
      readBy: message.readBy || [message.senderId],
    };

    if (message.replyTo) payload.replyTo = message.replyTo;
    if (message.attachment) payload.attachment = message.attachment;
    if (message.transcriptionText) payload.transcriptionText = message.transcriptionText;
    if (message.aiExtraction) payload.aiExtraction = message.aiExtraction;
    if (message.aiAnalysis) payload.aiAnalysis = message.aiAnalysis;
    if (message.aiStatus) payload.aiStatus = message.aiStatus;
    if (message.linkedProjectId) payload.linkedProjectId = message.linkedProjectId;
    if (message.linkedTaskUuid) payload.linkedTaskUuid = message.linkedTaskUuid;
    if (typeof message.isEmergency === 'boolean') payload.isEmergency = message.isEmergency;
    if (message.createdAt) payload.createdAt = message.createdAt;
    if (typeof message.isEdited === 'boolean') payload.isEdited = message.isEdited;
    if (message.editedAt) payload.editedAt = message.editedAt;
    if (typeof message.isForwarded === 'boolean') payload.isForwarded = message.isForwarded;
    if (typeof message.isPinned === 'boolean') payload.isPinned = message.isPinned;
    if (message.pinnedAt) payload.pinnedAt = message.pinnedAt;
    if (message.pinnedBy) payload.pinnedBy = message.pinnedBy;
    if (Array.isArray(message.starredBy)) payload.starredBy = message.starredBy;
    if (Array.isArray(message.deletedForUserIds)) payload.deletedForUserIds = message.deletedForUserIds;

    await setDoc(msgRef, payload, { merge: true });
    return true;
  } catch (err) {
    console.warn('[FirestoreSync] Error sincronizando mensaje de chat:', err);
    return false;
  }
}

/**
 * Delete a chat message from Cloud Firestore (eliminación global para toda la empresa)
 */
export async function deleteChatMessageFromCloud(messageId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !messageId) return false;

  try {
    const msgRef = doc(db, 'mensajes_chat', messageId);
    await setDoc(msgRef, { isDeleted: true, text: '' }, { merge: true }).catch((err) => reportSyncError('firestoreSyncService', err));
    await deleteDoc(msgRef);
    return true;
  } catch (err) {
    console.warn('[FirestoreSync] Error eliminando mensaje de chat en la nube:', err);
    return false;
  }
}

/**
 * Subscribe to recent chat messages in real time (adiciones, ediciones y eliminaciones)
 */
export function subscribeToCloudChatMessages(
  onUpdate: (payload: { msgs: ChatMessage[]; removedIds: string[] }) => void
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const chatCol = collection(db, 'mensajes_chat');
    const q = query(chatCol, orderBy('timestamp', 'desc'), limit(150));

    return onSnapshot(
      q,
      (snap) => {
        const msgs: ChatMessage[] = [];
        const removedIds: string[] = [];

        snap.docChanges().forEach((change) => {
          if (change.type === 'removed') {
            removedIds.push(change.doc.id);
          }
        });

        snap.forEach((d) => {
          const data = d.data() as ChatMessage;
          if (data && (data.isDeleted || (data as any).deleted)) {
            removedIds.push(d.id);
          } else if (data && data.id && data.channel && data.text) {
            msgs.push(data);
          }
        });

        onUpdate({ msgs: msgs.reverse(), removedIds });
      },
      (error) => {
        console.warn('[FirestoreSync] Listener error on chat:', error);
      }
    );
  } catch (err) {
    console.warn('[FirestoreSync] Error al suscribir chat:', err);
    return null;
  }
}

// =============================================================================
// MODULAR ERP SYNCHRONIZATION -> REPOSITORIOS GRANULARES POR COLECCIÓN
// =============================================================================

export type ErpModuleKey =
  | 'projects'
  | 'procurement'
  | 'operations'
  | 'commercial'
  | 'productivity'
  | 'hr'
  | 'domain_events';

const lastLocalWriteTimestamps: Record<string, string> = {};
const lastSyncedModuleHashes: Record<string, string> = {};

/**
 * Sincroniza un dominio del ERP usando colecciones granulares en Cloud Firestore.
 */
export async function syncModuleToCloud(
  moduleKey: ErpModuleKey,
  payload: Record<string, any>,
  userId?: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !userId) return false;

  try {
    const domainKeys: ErpDomainSliceKey[] = ['projects', 'procurement', 'operations', 'hr', 'commercial', 'productivity'];
    if (domainKeys.includes(moduleKey as ErpDomainSliceKey)) {
      return await syncDomainSliceGranular(moduleKey as ErpDomainSliceKey, payload, userId);
    }

    const serialized = JSON.stringify(payload);
    if (lastSyncedModuleHashes[moduleKey] === serialized) {
      return true;
    }

    const modRef = doc(db, GRANULAR_COLLECTIONS.erpConfig, moduleKey);
    const now = new Date().toISOString();
    lastLocalWriteTimestamps[moduleKey] = now;
    lastSyncedModuleHashes[moduleKey] = serialized;

    await setDoc(
      modRef,
      {
        id: moduleKey,
        ...payload,
        lastUpdated: now,
        updatedBy: userId || 'system',
      },
      { merge: true }
    );
    return true;
  } catch (err) {
    console.warn(`[FirestoreSync] Error sincronizando modulo ${moduleKey}:`, err);
    return false;
  }
}

/**
 * Escucha cambios en tiempo real en un dominio del ERP (vía colecciones granulares).
 */
export function subscribeToCloudModule(
  moduleKey: ErpModuleKey,
  onUpdate: (data: Record<string, any>) => void
): Unsubscribe | null {
  const domainKeys: ErpDomainSliceKey[] = ['projects', 'procurement', 'operations', 'hr', 'commercial', 'productivity'];
  if (domainKeys.includes(moduleKey as ErpDomainSliceKey)) {
    return subscribeDomainSliceGranular(moduleKey as ErpDomainSliceKey, onUpdate);
  }
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const modRef = doc(db, GRANULAR_COLLECTIONS.erpConfig, moduleKey);
    return onSnapshot(
      modRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data) {
            if (data.lastUpdated && data.lastUpdated === lastLocalWriteTimestamps[moduleKey]) {
              return;
            }
            onUpdate(data);
          }
        }
      },
      (error) => {
        console.warn(`[FirestoreSync] Error en listener del módulo ${moduleKey}:`, error);
      }
    );
  } catch (err) {
    console.warn(`[FirestoreSync] No se pudo suscribir al módulo ${moduleKey}:`, err);
    return null;
  }
}

/**
 * Carga directa de un documento auxiliar desde Cloud Firestore
 */
export async function loadModuleFromCloud(moduleKey: ErpModuleKey): Promise<Record<string, any> | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  try {
    const sysRef = doc(db, GRANULAR_COLLECTIONS.erpConfig, moduleKey);
    const sysSnap = await getDoc(sysRef);
    if (sysSnap.exists()) {
      return sysSnap.data() || null;
    }
    const legacyRef = doc(db, 'erp_modules', moduleKey);
    const legacySnap = await getDoc(legacyRef);
    if (legacySnap.exists()) {
      return legacySnap.data() || null;
    }
    return null;
  } catch (err) {
    console.warn(`[FirestoreSync] Error cargando módulo ${moduleKey} desde Cloud:`, err);
    return null;
  }
}

/**
 * Carga unificada del inventario desde Cloud Firestore (`erp_products` como Única Fuente de Verdad).
 * Si `erp_products` está vacío y existen chunks heredados en `erp_inventory`, los promueve automáticamente una sola vez.
 */
let legacyErpProductsMigrated = false;

export async function migrateLegacyErpProductsOnce(db: any): Promise<void> {
  if (legacyErpProductsMigrated || !db) return;
  legacyErpProductsMigrated = true;
  try {
    const legacySnap = await getDocs(collection(db, 'erp_products'));
    if (legacySnap.empty) return;
    for (const snapDoc of legacySnap.docs) {
      const raw = snapDoc.data() as Record<string, any>;
      const clean: Record<string, any> = {};
      Object.entries(raw).forEach(([k, v]) => {
        if (!k.startsWith('_pending') && v !== undefined) {
          clean[k] = v;
        }
      });
      await setDoc(doc(db, COLECCIONES_V3.productos, snapDoc.id), clean, { merge: true });
      await deleteDoc(snapDoc.ref);
    }
  } catch (err) {
    console.warn('[FirestoreSync] Error migrando erp_products -> productos:', err);
  }
}

let productsSpanishV3Migrated = false;

export async function migrateProductsToSpanishSchemaV3Once(db: any): Promise<void> {
  if (productsSpanishV3Migrated || !db) return;
  productsSpanishV3Migrated = true;
  try {
    const snap = await getDocs(collection(db, COLECCIONES_V3.productos));
    if (snap.empty) return;
    const legacyKeys = [
      'name', 'category', 'unit', 'availableStock', 'realStock', 'reservedStock', 'minStock',
      'costPriceCOP', 'costPriceUSD', 'locationName', 'shelf', 'physicalState', 'purchaseDate',
      'calibrationInfo', 'providerId', 'providerName', 'serialNumber', 'observations',
      'isCriticalSpare', 'isHomologatedITK', 'photoUrl', 'photoStoragePath',
      'technicalDataSheetUrl', 'technicalDataSheetStoragePath', 'safetyDataSheetUrl',
      'safetyDataSheetStoragePath', 'calibrationCertUrl', 'calibrationCertStoragePath',
      '_lastUpdated', 'urlArchivo', 'storagePath', 'nombreArchivo',
    ];
    for (const snapDoc of snap.docs) {
      const raw = snapDoc.data() as Record<string, any>;
      const hasLegacy = legacyKeys.some((k) => k in raw);
      if (!hasLegacy) continue;
      const hydrated = productoFromFirestore(raw, snapDoc.id);
      const cleanV3 = productoToFirestore(hydrated);
      await setDoc(doc(db, COLECCIONES_V3.productos, snapDoc.id), cleanV3);
    }
  } catch (err) {
    console.warn('[FirestoreSync] Error normalizando productos a Esquema Español V3:', err);
  }
}

export async function loadInventoryFromCloud(): Promise<Product[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  await migrateLegacyErpProductsOnce(db);
  await migrateProductsToSpanishSchemaV3Once(db);

  try {
    const granularProducts = await loadGranularCollection<Product>(GRANULAR_COLLECTIONS.products, 2000);
    if (granularProducts && granularProducts.length > 0) {
      return granularProducts
        .filter((p) => Boolean(p?.sku || p?.id))
        .map((p) => productoFromFirestore(p, p.id));
    }

    const metaRef = doc(db, 'erp_inventory', 'meta');
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) {
      const meta = metaSnap.data();
      const chunkCount = Number(meta?.chunkCount) || 0;
      if (chunkCount === 0) return [];

      const chunkReads = [];
      for (let i = 0; i < chunkCount; i++) {
        chunkReads.push(getDoc(doc(db, 'erp_inventory', 'chunk_' + i)));
      }
      const chunkSnaps = await Promise.all(chunkReads);
      const reconstructed: Product[] = [];
      chunkSnaps.forEach((cs) => {
        if (cs.exists()) {
          const cData = cs.data();
          if (Array.isArray(cData?.items)) {
            reconstructed.push(...cData.items);
          }
        }
      });

      if (reconstructed.length > 0) {
        await syncGranularCollection(GRANULAR_COLLECTIONS.products, reconstructed, 'migration').catch((err) => reportSyncError('firestoreSyncService', err));
        return reconstructed;
      }
    }

    return null;
  } catch (err) {
    console.warn('[FirestoreSync] Error cargando inventario unificado desde Cloud:', err);
    return null;
  }
}

export async function migrateProductsToIndividualDocs(_products: Product[]): Promise<void> {
  return;
}

export async function loadKardexFromCloud(limitCount: number = 300): Promise<InventoryAuditLog[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const q = query(collection(db, 'movimientos_kardex'), orderBy('timestamp', 'desc'), limit(limitCount));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs.map((d) => d.data() as InventoryAuditLog);
  } catch (err) {
    console.warn('[FirestoreSync] Error cargando kardex desde Cloud:', err);
    return null;
  }
}

/**
 * Descarga inicial completa de todos los dominios granulares del ERP desde Cloud Firestore.
 * Ejecuta automáticamente la migración idempotente desde `erp_modules/*` si aún existen datos heredados.
 */
const ADMIN_ROLES_SET = new Set(['admin_sistemas', 'gerente_general', 'gerente_administrativa']);
const MANAGER_ROLES_SET = new Set([...ADMIN_ROLES_SET, 'gerente_proyectos', 'lider_proyectos', 'coord_compras', 'coord_comercial']);
const PURCHASING_ROLES_SET = new Set([...ADMIN_ROLES_SET, 'coord_compras', 'almacenista']);
const FINANCIAL_ROLES_SET = new Set([...ADMIN_ROLES_SET, 'contador_externo', 'coord_administrativo', 'auxiliar_administrativo']);
const COMMERCIAL_ROLES_SET = new Set([...ADMIN_ROLES_SET, 'coord_comercial', 'asistente_negocios_internacionales']);
const HR_ROLES_SET = new Set([...ADMIN_ROLES_SET, 'coord_talento_humano', 'auxiliar_talento_humano']);

async function loadOwnUserRecords(collectionName: string, userId?: string): Promise<any[]> {
  const db = getFirebaseDb();
  if (!db || !userId) return [];
  try {
    const snap = await getDocs(query(collection(db, collectionName), where('userId', '==', userId), limit(500)));
    return snap.docs
      .map((d) => ({ ...d.data(), id: (d.data() as any).id || d.id }))
      .filter((d: any) => !d.isDeleted);
  } catch {
    return [];
  }
}

export async function loadAllModulesFromCloud(
  userRole?: UserRole,
  currentUserId?: string
): Promise<{
  projects?: Record<string, any> | null;
  procurement?: Record<string, any> | null;
  operations?: Record<string, any> | null;
  commercial?: Record<string, any> | null;
  productivity?: Record<string, any> | null;
  hr?: Record<string, any> | null;
  products?: Product[] | null;
  kardex?: InventoryAuditLog[] | null;
}> {
  initModuleConfigsCloudSync();

  const canReadPO = !userRole || MANAGER_ROLES_SET.has(userRole) || PURCHASING_ROLES_SET.has(userRole) || FINANCIAL_ROLES_SET.has(userRole);
  const canReadHR = !userRole || HR_ROLES_SET.has(userRole);
  const canReadOpp = !userRole || MANAGER_ROLES_SET.has(userRole) || COMMERCIAL_ROLES_SET.has(userRole);
  const canReadAllTimeExp =
    !userRole || MANAGER_ROLES_SET.has(userRole) || HR_ROLES_SET.has(userRole) || FINANCIAL_ROLES_SET.has(userRole);

  // Desactivado: la lectura automática de erp_modules/* resucitaba registros eliminados.
  // La fuente única de verdad son las colecciones granulares oficiales.

  const [
    projectsList,
    tasksList,
    milestonesList,
    poList,
    reqList,
    eqList,
    partnersList,
    writeOffList,
    timesheetsList,
    expensesList,
    ddrsList,
    remissionsList,
    employeesList,
    noveltiesList,
    sstList,
    jobPositionsList,
    candidatesList,
    oppsList,
    contactsList,
    leadsList,
    todosList,
    calendarList,
    documentsList,
    chatGroupsList,
    products,
    kardex,
  ] = await Promise.all([
    loadGranularCollection(GRANULAR_COLLECTIONS.projects, 1000),
    loadGranularCollection(GRANULAR_COLLECTIONS.tasks, 2000),
    loadGranularCollection(GRANULAR_COLLECTIONS.milestones, 1500),
    canReadPO ? loadGranularCollection(GRANULAR_COLLECTIONS.purchaseOrders, 1500) : Promise.resolve([]),
    loadGranularCollection(GRANULAR_COLLECTIONS.requisitions, 1500),
    loadGranularCollection(GRANULAR_COLLECTIONS.equipment, 1000),
    loadGranularCollection(GRANULAR_COLLECTIONS.partners, 1000),
    loadGranularCollection(GRANULAR_COLLECTIONS.inventoryWriteOffs, 1000),
    canReadAllTimeExp
      ? loadGranularCollection(GRANULAR_COLLECTIONS.timesheets, 2000)
      : loadOwnUserRecords(GRANULAR_COLLECTIONS.timesheets, currentUserId),
    canReadAllTimeExp
      ? loadGranularCollection(GRANULAR_COLLECTIONS.expenses, 1500)
      : loadOwnUserRecords(GRANULAR_COLLECTIONS.expenses, currentUserId),
    loadGranularCollection(GRANULAR_COLLECTIONS.ddrs, 1000),
    loadGranularCollection(GRANULAR_COLLECTIONS.remissions, 1500),
    canReadHR ? loadGranularCollection(GRANULAR_COLLECTIONS.employees, 1000) : Promise.resolve([]),
    canReadHR ? loadGranularCollection(GRANULAR_COLLECTIONS.novelties, 1000) : Promise.resolve([]),
    loadGranularCollection(GRANULAR_COLLECTIONS.sstInspections, 1000),
    loadGranularCollection(GRANULAR_COLLECTIONS.jobPositions, 500),
    loadGranularCollection(GRANULAR_COLLECTIONS.candidates, 1000),
    Promise.resolve([]),
    loadGranularCollection(GRANULAR_COLLECTIONS.contacts, 1500),
    loadGranularCollection(GRANULAR_COLLECTIONS.leads, 1000),
    loadGranularCollection(GRANULAR_COLLECTIONS.todos, 1500),
    loadGranularCollection(GRANULAR_COLLECTIONS.calendarEvents, 1500),
    loadGranularCollection(GRANULAR_COLLECTIONS.documents, 1500),
    loadGranularCollection(GRANULAR_COLLECTIONS.chatGroups, 500),
    loadInventoryFromCloud(),
    loadKardexFromCloud(300),
  ]);

  return {
    projects: {
      projects: projectsList || [],
      tasks: tasksList || [],
      milestones: milestonesList || [],
    },
    procurement: {
      purchaseOrders: poList || [],
      requisitions: reqList || [],
      equipment: eqList || [],
      partners: ((partnersList || []) as any[]).map((p) => terceroFromFirestore(String(p?.id || ''), p || {})) as any,
      inventoryWriteOffs: writeOffList || [],
    },
    operations: {
      timesheets: timesheetsList || [],
      expenses: expensesList || [],
      ddrs: ddrsList || [],
      remissions: remissionsList || [],
    },
    hr: {
      employees: ((employeesList || []) as any[]).map((e) => colaboradorFromFirestore(String(e?.id || ''), e || {})) as any,
      novelties: noveltiesList || [],
      sstInspections: sstList || [],
      jobPositions: jobPositionsList || [],
      candidates: candidatesList || [],
    },
    commercial: {
      opportunities: oppsList || [],
      contacts: contactsList || [],
      leads: leadsList || [],
    },
    productivity: {
      todos: todosList || [],
      calendarEvents: calendarList || [],
      documents: documentsList || [],
      chatGroups: chatGroupsList || [],
    },
    products,
    kardex,
  };
}

/**
 * Sincroniza el inventario directamente hacia el modelo unificado `erp_products`
 * (sin doble almacenamiento en `erp_inventory/chunk_*`).
 */
export async function syncInventoryToCloud(
  products: Product[],
  userId?: string
): Promise<boolean> {
  if (!Array.isArray(products) || !userId) return false;
  return syncGranularCollection(GRANULAR_COLLECTIONS.products, products, userId);
}

export async function syncSingleProductToCloud(product: Product): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !product?.id) return false;
  try {
    const prodRef = doc(db, COLECCIONES_V3.productos, product.id);
    const cleanV3 = productoToFirestore(product);
    await setDoc(prodRef, cleanV3);
    return true;
  } catch (err) {
    console.error('[FirestoreSync] Error guardando producto individual:', err);
    return false;
  }
}

/**
 * Elimina un producto individual en Cloud Firestore (erp_products).
 */
export async function deleteProductFromCloud(productId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !productId) return false;
  try {
    const prodRef = doc(db, COLECCIONES_V3.productos, productId);
    await deleteDoc(prodRef);
    return true;
  } catch (err) {
    console.error('[FirestoreSync] Error eliminando producto individual:', err);
    return false;
  }
}

/**
 * Registra un asiento contable inmutable en el Kardex de Cloud Firestore.
 */
export async function recordKardexEntryCloud(entry: InventoryAuditLog): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db || !entry?.id) return false;
  try {
    const kardexRef = doc(db, 'movimientos_kardex', entry.id);
    const cleanEntry = JSON.parse(JSON.stringify(entry));
    await setDoc(kardexRef, {
      ...cleanEntry,
      _recordedAt: new Date().toISOString(),
    });
    return true;
  } catch (err) {
    console.error('[FirestoreSync] Error registrando kardex en Cloud:', err);
    return false;
  }
}

/**
 * Escucha cambios en tiempo real del Kardex inmutable en Firestore.
 */
export function subscribeToCloudKardex(onUpdate: (logs: InventoryAuditLog[]) => void): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const q = query(collection(db, 'movimientos_kardex'), orderBy('timestamp', 'desc'), limit(300));
    return onSnapshot(q, (snap) => {
      if (snap.empty) return;
      const logs = snap.docs.map((d) => d.data() as InventoryAuditLog);
      onUpdate(logs);
    }, (err) => {
      console.warn('[FirestoreSync] Error en listener de Kardex:', err);
    });
  } catch (err) {
    console.warn('[FirestoreSync] No se pudo suscribir a Kardex:', err);
    return null;
  }
}

/**
 * Transacción atómica de stock en Cloud Firestore con registro directo en Kardex.
 * Previene condiciones de carrera, bloquea el SKU individual y garantiza la inmutabilidad contable.
 */
export async function atomicStockTransaction(
  productId: string,
  delta: number,
  logData: Omit<InventoryAuditLog, 'id' | 'timestamp'>
): Promise<{ success: boolean; newStock: number; error?: string }> {
  const db = getFirebaseDb();
  if (!db || !productId) return { success: false, newStock: 0, error: 'DB no inicializada o ID faltante' };

  try {
    const prodRef = doc(db, COLECCIONES_V3.productos, productId);
    const kardexId = 'KDX-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900);
    const kardexRef = doc(db, 'movimientos_kardex', kardexId);
    const timestamp = new Date().toISOString();

    const resultStock = await runTransaction(db, async (tx) => {
      const prodDoc = await tx.get(prodRef);
      let currentStock = Number(logData.previousStock) || 0;
      let reservedStock = 0;
      let existingData: any = {};

      if (prodDoc.exists()) {
        existingData = prodDoc.data();
        currentStock = Number(existingData.realStock) || 0;
        reservedStock = Number(existingData.reservedStock) || 0;
      }

      const calculatedStock = Math.max(0, currentStock + delta);
      const calculatedAvailable = Math.max(0, calculatedStock - reservedStock);
      const nextVersion = Number(existingData._version || 0) + 1;

      tx.set(prodRef, {
        ...existingData,
        id: productId,
        sku: logData.productSku,
        name: logData.productName,
        realStock: calculatedStock,
        availableStock: calculatedAvailable,
        _version: nextVersion,
        lastStockUpdate: timestamp,
      }, { merge: true });

      const kardexEntry: InventoryAuditLog = {
        ...logData,
        id: kardexId,
        productId,
        timestamp,
        previousStock: currentStock,
        newStock: calculatedStock,
        delta,
      };

      tx.set(kardexRef, JSON.parse(JSON.stringify(kardexEntry)));

      return calculatedStock;
    });

    return { success: true, newStock: resultStock };
  } catch (err: any) {
    console.error('[FirestoreSync] Error en transacción atómica de stock:', err);
    return { success: false, newStock: 0, error: err?.message || 'Error en transacción' };
  }
}

export function subscribeToCloudInventory(
  onUpdate: (products: Product[]) => void
): Unsubscribe | null {
  return subscribeToGranularCollection<Product>(
    GRANULAR_COLLECTIONS.products,
    (items) => {
      if (items.length > 0) {
        onUpdate(items.filter((p) => Boolean(p?.sku || p?.id)));
      }
    },
    { maxDocs: 2000 }
  );
}
