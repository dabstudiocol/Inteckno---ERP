import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { getStoredTRM } from '../services/trmService';
import { mergeUsuarioYColaborador, colaboradorFromFirestore } from '../services/spanishSchemaV3';
import { getProjectTaxRate } from '../services/taxService';
import { getLaborRates } from '../services/moduleConfigService';
import { reconcileProjectAnalyticalCosts, applyProjectCostEntry } from '../services/projectFinancialEngine';
import { calculateStockReceipt, detectPrecisionEquipmentForCalib } from '../services/procurementOperationsService';
import { checkMetrologyDispatchBlock, calculateRemissionReturn, calculateRestockedProducts } from '../services/remissionOperationsService';
import {
  User,
  Project,
  WBSTask,
  Partner,
  Product,
  EquipmentTool,
  PurchaseOrder,
  InternalRequisition,
  DailyProgressReport,
  TimesheetEntry,
  ExpenseEntry,
  BillingMilestone,
  ProjectBillingItem,
  AppNotification,
  Opportunity,
  CRMContact,
  ChatMessage,
  DocumentItem,
  CalendarEvent,
  CalendarReminderToast,
  TodoItem,
  TodoStatus,
  InternationalLead,
  EmployeeRecord,
  PayrollNovelty,
  DispatchRemission,
  RemissionItem,
  ChatGroup,
  UserPreferences,
  InventoryAuditLog,  SstInspectionRecord,  InventoryWriteOffRequest,  JobPosition,  JobApplicationCandidate,} from '../../types';
import { INITIAL_JOB_POSITIONS } from '../config/jobPositionsCatalog';

const DEFAULT_UNAUTHENTICATED_USER: User = {
  id: 'guest',
  name: 'Cargando perfil...',
  email: '',
  role: 'tecnico_stc',
  roleLabel: 'Verificando sesión...',
  department: '',
  avatar: 'IT',
  avatarColor: '#00668F',
  competencies: [],
  hseqStatus: 'pending',
  hseqExpiresAt: '',
  canWorkHeights: false,
  isActive: true,
  phone: '',
  bloodType: 'O+',
};

const DEFAULT_CHAT_GROUPS: ChatGroup[] = [
  {
    id: 'general',
    name: 'Chat General Inteckno',
    description: 'Canal institucional para comunicación operativa de toda la empresa',
    createdBy: 'system',
    category: 'general',
    isDirect: false,
    members: [],
    createdAt: new Date().toISOString(),
  },
];
import { BusinessRulesEngine } from '../rules/businessRules';
import { domainEventBus } from '../events/eventBus';
import { playNotificationSound } from '../../utils/sound';
import {
  syncProductChangeToExcelOnline,
  appendDispatchToExcelSalidas,
  appendReturnToExcelEntradas,
} from '../services/m365Sync';
import {
  saveStateToIdb,
  loadStateFromIdb,
  clearIdb,
  purgeLegacyLocalStorageSnapshot,
} from './idbStorage';
import { drainOutboxOnReconnect, OfflineOutboxItem } from './offlineOutboxService';
import { syncFirebaseAuthRoleClaims } from '../services/aiProxyClient';
import {
  GRANULAR_COLLECTIONS,
  deleteGranularDoc,
  getNextAtomicConsecutive,
  upsertGranularDoc,
} from '../services/granularRepositories';
import {
  syncUserToCloud,
  loadUsersFromCloud,
  loadUserByEmailFromCloud,
  syncUserRoleIndexToCloud,
  subscribeToCloudUsers,
  syncChatMessageToCloud,
  deleteChatMessageFromCloud,
  subscribeToCloudChatMessages,
  syncLocalCustomUsersToCloud,
  syncModuleToCloud,
  subscribeToCloudModule,
  syncInventoryToCloud,
  subscribeToCloudInventory,
  loadAllModulesFromCloud,
  syncSingleProductToCloud,
  deleteProductFromCloud,
  recordKardexEntryCloud,
  subscribeToCloudKardex,
  atomicStockTransaction,
  deleteUserFromCloud,
  markEntityAsDeletedPermanent,
  unmarkEntityAsDeletedPermanent,
  isEntityDeletedPermanent,
} from '../services/firestoreSyncService';
import { resolveDomainsForModule, type ErpDomainSliceKey } from './slices/cloudGranularSync';
import { getMultiFactorResolver, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  getFirebaseAuth,
  provisionFirebaseAuthUser,
  revokeFirebaseAuthUser,
  sendFirebasePasswordReset,
  changeCurrentFirebasePassword,
} from '../services/firebaseClient';
import { recordAuditEvent, loadAuditLogsFromCloud, subscribeToAuditLogs } from '../services/auditService';
import { loadRbacPoliciesFromCloud, subscribeToRbacPolicies } from '../auth/rbac';
import { undoRedoService, UserUndoAction, SupportedCollection } from '../services/undoRedoService';
import { templateManagerService } from '../services/templateManagerService';
import { createSystemBackup } from '../services/backupService';

const STORAGE_KEY = 'ITK_ERP_STATE_V2';
const SESSION_KEY = 'ITK_ERP_SESSION_V2';
export const ERP_BROADCAST_CHANNEL = 'INTECKNO_ERP_SYNC_BUS';

import {
  ensureProjectItems,
  recalculateProjectEvm,
  createProjectsActions,
} from './domains/projectsSlice';
import { createProcurementActions } from './domains/procurementSlice';
import { createOperationsActions } from './domains/operationsSlice';
import {
  resolveUserRoleFromTitle,
  ensureJobPositionForRole,
  buildUserFromEmployee,
  buildInitialEmployeesFromUsers,
  createHrActions,
} from './domains/hrSlice';
import { createCommercialActions } from './domains/commercialSlice';
import {
  getDirectChatId,
  normalizeChannelId,
  isProjectLinkedChatGroup,
  sanitizeAndFilterChatGroups,
  createProductivityActions,
} from './domains/productivitySlice';
import type { ChatNotificationToast, ErpState, ErpContextType, ErpSliceDeps } from './erpStoreTypes';
import { reportSyncError } from '../services/syncErrorReporter';

export {
  ensureProjectItems,
  recalculateProjectEvm,
  resolveUserRoleFromTitle,
  ensureJobPositionForRole,
  buildUserFromEmployee,
  buildInitialEmployeesFromUsers,
  getDirectChatId,
  normalizeChannelId,
  isProjectLinkedChatGroup,
  sanitizeAndFilterChatGroups,
};
export type { ChatNotificationToast, ErpContextType };


export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  theme: 'light',
  soundEnabled: true,
  toastsEnabled: true,
  defaultCurrency: 'COP',
  visualDensity: 'comfortable',
  emailAlerts: true,
  fontSize: 'normal',
  defaultLandingModule: 'proyectos',
  dateFormat: 'DD/MM/YYYY',
  confirmBeforeDelete: true,
};

/**
 * Fusión Protectora No Destructiva Universal (Regla 14 - inteckno_data_guardian):
 * Combina registros remotos con los locales sin borrar jamás registros creados localmente
 * que aún no hayan alcanzado la nube.
 */
function mergeEntitiesNonDestructive<T extends { id?: string; email?: string; updatedAt?: string; completedAt?: string }>(
  remoteItems: T[] | undefined,
  localItems: T[] | undefined
): T[] {
  const result: T[] = [];
  const localMap = new Map<string, T>();

  if (Array.isArray(localItems)) {
    for (const item of localItems) {
      if (!item || !item.id || isEntityDeletedPermanent(item.id, item.email)) continue;
      localMap.set(String(item.id), item);
    }
  }

  const seenIds = new Set<string>();

  if (Array.isArray(remoteItems)) {
    for (const remote of remoteItems) {
      if (!remote || !remote.id || isEntityDeletedPermanent(remote.id, remote.email)) continue;
      const key = String(remote.id);
      seenIds.add(key);

      const local = localMap.get(key);
      if (!local) {
        result.push(remote);
      } else {
        // Reconciliación por marca de tiempo para preservar cambios locales más recientes
        // Si localmente ya se marcó como completada, se preserva ese estado de finalización
        const localIsCompleted = (local as any).completed === true || (local as any).status === 'completada';
        const remoteIsCompleted = (remote as any).completed === true || (remote as any).status === 'completada';

        const localTime = new Date(local.updatedAt || local.completedAt || 0).getTime();
        const remoteTime = new Date(remote.updatedAt || remote.completedAt || 0).getTime();

        let merged: T;
        if (localTime > remoteTime) {
          merged = { ...remote, ...local };
        } else {
          merged = { ...local, ...remote };
        }

        // Blindaje: si alguna de las dos fuentes ya estaba completada, no des-completar
        if (localIsCompleted || remoteIsCompleted) {
          merged = {
            ...merged,
            completed: true,
            status: 'completada',
            completedAt: (local as any).completedAt || (remote as any).completedAt || (local as any).updatedAt || new Date().toISOString(),
          };
        }
        result.push(merged);
      }
    }
  }

  if (Array.isArray(localItems)) {
    for (const item of localItems) {
      if (!item || !item.id || isEntityDeletedPermanent(item.id, item.email)) continue;
      if (!seenIds.has(String(item.id))) {
        seenIds.add(String(item.id));
        result.unshift(item);
      }
    }
  }

  return result;
}

export const playNotificationChime = () => {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof window.AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;

    // Tono primario suave (Re5 - 587.33Hz)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now);
    gain1.gain.setValueAtTime(0.06, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.3);

    // Tono secundario armónico (La5 - 880Hz)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.1);
    gain2.gain.setValueAtTime(0.06, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.45);
  } catch (e) {
    // Modo silencioso si el navegador bloquea la reproducción de audio
  }
};

const ErpContext = createContext<ErpContextType | undefined>(undefined);

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<ErpState>(() => {
    const defaultState: ErpState = {
      isAuthenticated: false,
      currentUser: DEFAULT_UNAUTHENTICATED_USER,
      activeModuleId: 'proyectos',
      users: [],
      projects: [],
      tasks: [],
      partners: [],
      products: [],
      equipment: [],
      purchaseOrders: [],
      requisitions: [],
      milestones: [],
      timesheets: [],
      expenses: [],
      ddrs: [],
      notifications: [],
      opportunities: [],
      contacts: [],
      chatMessages: [],
      chatGroups: DEFAULT_CHAT_GROUPS,
      activeChatChannelId: 'general',
      activeChatToast: null,
      activeCalendarToast: null,
      navigationContext: null,
      documents: [],
      todos: [],
      calendarEvents: [],
      leads: [],
      employees: [],
      novelties: [],
      payrollRuns: [],
      contractSettlements: [],
      internationalAssignments: [],
      remissions: [],
      inventoryAuditLogs: [],
      inventoryWriteOffs: [],
      sstInspections: [],
      jobPositions: [],
      candidates: [],
    };

    try {
      // Cero memoria temporal del navegador: Cloud Firestore es la única memoria del sistema.
      const saved = null;
      const sessionSaved = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_KEY) : null;
      let activeUser = defaultState.currentUser;
      const activeAuth = false; // Zero-Trust: solo Firebase Auth (onAuthStateChanged) autoriza la sesión activa

      if (sessionSaved) {
        try {
          const parsedSession = JSON.parse(sessionSaved);
          if (parsedSession.currentUser) {
            const cleanSessionUser = { ...parsedSession.currentUser };
            delete cleanSessionUser.password;
            activeUser = cleanSessionUser;
          }
        } catch (e) {}
      }

      if (typeof localStorage !== 'undefined') {
        purgeLegacyLocalStorageSnapshot();
      }

      if (saved) {
        const parsed = JSON.parse(saved);
        if (!sessionSaved && parsed.currentUser) {
          const cleanParsedUser = { ...parsed.currentUser };
          delete cleanParsedUser.password;
          activeUser = cleanParsedUser;
        }

        const mergedUsers: User[] = (Array.isArray(parsed.users) ? parsed.users : [])
          .filter((u: User) => !isEntityDeletedPermanent(u?.id, u?.email))
          .map((u: User) => ({
            ...u,
            name: u.name || '',
            nationalId: u.nationalId || (u as any)?.cedula || '',
            email: u.email || '',
            role: (u.role || 'tecnico_stc') as User['role'],
            roleLabel: u.roleLabel || '',
            department: u.department || 'Ingeniería y Proyectos',
            bloodType: u.bloodType || 'O+',
            photoUrl: u.photoUrl || '',
            avatar: u.avatar || '',
            avatarColor: u.avatarColor || '#0078D4',
            isActive: u.isActive !== undefined ? u.isActive : true,
            verifiedSkills: u.verifiedSkills || [],
            certifications: u.certifications || [],
          }));

        const resolvedActiveUser =
          (activeUser?.id && mergedUsers.find((u) => u.id === activeUser.id)) ||
          mergedUsers[0] ||
          defaultState.currentUser;

        // Cargar registros saneados sin reinyectar datos ficticios de SEED_*
        return {
          ...defaultState,
          ...parsed,
          users: mergedUsers,
          currentUser: resolvedActiveUser,
          isAuthenticated: activeAuth,
          activeChatChannelId: parsed.activeChatChannelId || 'general',
          activeChatToast: null,
          activeCalendarToast: null,
          projects: Array.isArray(parsed.projects) ? parsed.projects.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          tasks: Array.isArray(parsed.tasks) ? parsed.tasks.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          partners: Array.isArray(parsed.partners) ? parsed.partners.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          products: Array.isArray(parsed.products) ? parsed.products.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          equipment: Array.isArray(parsed.equipment) ? parsed.equipment.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          purchaseOrders: Array.isArray(parsed.purchaseOrders) ? parsed.purchaseOrders.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          requisitions: Array.isArray(parsed.requisitions) ? parsed.requisitions.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          milestones: Array.isArray(parsed.milestones) ? parsed.milestones.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          timesheets: Array.isArray(parsed.timesheets) ? parsed.timesheets.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          expenses: Array.isArray(parsed.expenses) ? parsed.expenses.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          ddrs: Array.isArray(parsed.ddrs) ? parsed.ddrs.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          opportunities: Array.isArray(parsed.opportunities) ? parsed.opportunities.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          contacts: Array.isArray(parsed.contacts) ? parsed.contacts.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : [],
          chatGroups: sanitizeAndFilterChatGroups(
            Array.isArray(parsed.chatGroups) ? parsed.chatGroups : DEFAULT_CHAT_GROUPS,
            Array.isArray(parsed.projects) ? parsed.projects.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
            true
          ),
          documents: Array.isArray(parsed.documents) ? parsed.documents.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          todos: Array.isArray(parsed.todos) ? parsed.todos.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          calendarEvents: Array.isArray(parsed.calendarEvents) ? parsed.calendarEvents.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          leads: Array.isArray(parsed.leads) ? parsed.leads.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          employees: (Array.isArray(parsed.employees) ? parsed.employees : []).filter(
            (x: any) => !isEntityDeletedPermanent(x?.id, x?.email) && !isEntityDeletedPermanent(x?.userId)
          ),
          novelties: Array.isArray(parsed.novelties) ? parsed.novelties.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          payrollRuns: Array.isArray(parsed.payrollRuns) ? parsed.payrollRuns : [],
          contractSettlements: Array.isArray(parsed.contractSettlements) ? parsed.contractSettlements : [],
          internationalAssignments: Array.isArray(parsed.internationalAssignments) ? parsed.internationalAssignments : [],
          remissions: Array.isArray(parsed.remissions) ? parsed.remissions.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : [],
          inventoryAuditLogs: Array.isArray(parsed.inventoryAuditLogs) ? parsed.inventoryAuditLogs : [],
        };
      }
    } catch (e) {
      console.error('Error reading localStorage:', e);
    }
    return defaultState;
  });

  // Persistir sesión específica de esta ventana/pestaña
  useEffect(() => {
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(
          SESSION_KEY,
          JSON.stringify({
            currentUser: state.currentUser,
            isAuthenticated: state.isAuthenticated,
          })
        );
      }
    } catch (e) {}
  }, [state.currentUser, state.isAuthenticated]);

  // Persistir caché offline exclusivamente en IndexedDB (cero escritura de estado corporativo en localStorage)
  useEffect(() => {
    const timer = setTimeout(() => {
      purgeLegacyLocalStorageSnapshot();
    }, 400);
    return () => clearTimeout(timer);
  }, [state]);

  // Garantizar modo diurno de alto contraste y legibilidad óptima, y aplicar preferencias de densidad y fuente
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.remove('dark');
      const density = state.currentUser?.preferences?.visualDensity || 'comfortable';
      document.documentElement.setAttribute('data-density', density);
      const fontSize = state.currentUser?.preferences?.fontSize || 'normal';
      document.documentElement.setAttribute('data-font-size', fontSize);
    }
  }, [state.currentUser?.preferences?.visualDensity, state.currentUser?.preferences?.fontSize]);

  // Re-renderizado reactivo cuando se añade, deshace o rehace una acción en el stack del usuario
  const [undoVersion, setUndoVersion] = useState(0);
  useEffect(() => {
    const handleUndoRedoUpdate = () => setUndoVersion((v) => v + 1);
    window.addEventListener('inteckno:undoredo-updated', handleUndoRedoUpdate);
    return () => window.removeEventListener('inteckno:undoredo-updated', handleUndoRedoUpdate);
  }, []);

  const canUndo = useMemo(() => {
    return undoRedoService.canUndo(state.currentUser?.id || '');
  }, [state.currentUser?.id, undoVersion]);

  const canRedo = useMemo(() => {
    return undoRedoService.canRedo(state.currentUser?.id || '');
  }, [state.currentUser?.id, undoVersion]);

  const getLastUndoAction = useCallback(() => {
    return undoRedoService.getLastUndoAction(state.currentUser?.id || '');
  }, [state.currentUser?.id, undoVersion]);

  const getNextRedoAction = useCallback(() => {
    return undoRedoService.getNextRedoAction(state.currentUser?.id || '');
  }, [state.currentUser?.id, undoVersion]);

  // Control de sincronización en la nube (Cloud-First) con banderas aisladas por módulo
  const isRemoteUpdateRef = useRef(false);
  const remoteModuleFlagsRef = useRef<Record<string, boolean>>({});
  const isCloudLoadedRef = useRef(false);

  // Registro en memoria de IDs de mensajes eliminados (la nube guarda el estado definitivo)
  const deletedChatIdsRef = useRef<Set<string>>(new Set<string>());
  // Suscriptor perezoso por dominio activo (evita abrir 22 listeners globales al iniciar sesión)
  const ensureDomainSubscribedRef = useRef<((domain: ErpDomainSliceKey) => void) | null>(null);
  // Caja negra cronológica de cierre de sesión: guarda historial sin sobrescribir el primer evento
  const recordAuthExit = (reason: string) => {
    console.error('[AUTH-EXIT]', reason, new Error().stack);
    try {
      if (typeof sessionStorage !== 'undefined') {
        const nowTime = new Date().toLocaleTimeString('es-CO', { hour12: false });
        const entry = `[${nowTime}] ${reason}`;
        const prevRaw = sessionStorage.getItem('inteckno_auth_exit_trace');
        const prevList: string[] = prevRaw ? JSON.parse(prevRaw) : [];
        const nextList = [...(Array.isArray(prevList) ? prevList : []), entry].slice(-5);
        sessionStorage.setItem('inteckno_auth_exit_trace', JSON.stringify(nextList));
        if (!sessionStorage.getItem('inteckno_last_auth_exit')) {
          sessionStorage.setItem('inteckno_last_auth_exit', reason);
        }
      }
    } catch {}
  };

  // Evita que getIdToken(true) / onAuthStateChanged pisen currentUser durante completeFirebaseSession
  const isCompletingSessionRef = useRef(false);

  // Cargar datos durables desde IndexedDB y suscribirse a Cloud Firestore en tiempo real
  useEffect(() => {
    let isMounted = true;

    // Zero-Trust Auth Gate: Solo inicia carga y listeners de Firestore tras sesión válida en Firebase Auth
    const auth = getFirebaseAuth();
    let cleanupActiveSync: (() => void) | null = null;
    let lastSyncedEmail: string | null = null;

    const startAuthenticatedCloudSync = (authEmail: string) => {
      if (cleanupActiveSync) {
        cleanupActiveSync();
        cleanupActiveSync = null;
      }
      isCloudLoadedRef.current = false;

      let unsubRbac: (() => void) | null = null;
      let unsubAudit: (() => void) | null = null;
      let unsubUsers: (() => void) | null = null;

      const AUDIT_READ_ROLES = new Set([
        'admin_sistemas',
        'gerente_general',
        'gerente_administrativa',
        'gerente_proyectos',
        'lider_proyectos',
        'coord_compras',
        'coord_comercial',
        'coord_talento_humano',
        'hseq',
        'coord_administrativo',
      ]);

      loadRbacPoliciesFromCloud().catch((err) => {
        console.warn('[ErpStore] Error cargando políticas RBAC:', err?.code || err);
      });
      unsubRbac = subscribeToRbacPolicies();

      const profilePromise = loadUserByEmailFromCloud(authEmail)
        .then((cloudProfile) => {
          if (!isMounted || !cloudProfile) return null;
          if (cloudProfile.isActive === false || cloudProfile.accountStatus === 'desactivada' || (cloudProfile.accountStatus as string) === 'suspendida') {
            recordAuthExit(`Perfil desactivado o suspendido en Firestore (${authEmail}).`);
            if (auth) signOut(auth).catch((e) => console.warn('[Auth] Error al cerrar sesión desactivada:', e));
            setState((prev) => ({ ...prev, isAuthenticated: false }));
            return null;
          }
          setState((prev) => {
            const exists = prev.users.some((u) => u.id === cloudProfile.id || u.email?.toLowerCase().trim() === authEmail);
            const nextUsers = exists
              ? prev.users.map((u) =>
                  u.id === cloudProfile.id || u.email?.toLowerCase().trim() === authEmail ? { ...u, ...cloudProfile } : u
                )
              : [...prev.users, cloudProfile];
            const targetModule =
              prev.activeModuleId || cloudProfile?.preferences?.defaultLandingModule || 'proyectos';
            return {
              ...prev,
              users: nextUsers,
              currentUser: cloudProfile,
              isAuthenticated: true,
              activeModuleId: targetModule,
            };
          });

          if (AUDIT_READ_ROLES.has(cloudProfile.role)) {
            loadAuditLogsFromCloud().catch((err) => {
              console.warn('[ErpStore] Error cargando audit_logs:', err?.code || err);
            });
            unsubAudit = subscribeToAuditLogs(() => {});
          }

          unsubUsers = subscribeToCloudUsers((cloudUsers, removedIds) => {
            if (!isMounted) return;
            setState((prev) => {
              const removedSet = new Set((removedIds || []).map((r) => String(r).toLowerCase()));
              const mergedUsers = prev.users
                .filter(
                  (localUser) =>
                    !removedSet.has(localUser.id.toLowerCase()) &&
                    !isEntityDeletedPermanent(localUser.id, localUser.email)
                )
                .map((localUser) => {
                  const cloudMatch = (cloudUsers || []).find(
                    (cu) => cu.id === localUser.id || (cu.email && localUser.email && cu.email.toLowerCase() === localUser.email.toLowerCase())
                  );
                  if (cloudMatch) {
                    return {
                      ...localUser,
                      ...cloudMatch,
                      role: cloudMatch.role || localUser.role,
                      roleLabel: cloudMatch.roleLabel || localUser.roleLabel,
                      jobPositionId: cloudMatch.jobPositionId || localUser.jobPositionId,
                      jobPosition: cloudMatch.jobPosition || localUser.jobPosition,
                      nationalId: cloudMatch.nationalId || localUser.nationalId || (localUser as any)?.cedula || '',
                      birthDate: cloudMatch.birthDate || localUser.birthDate,
                      bloodType: cloudMatch.bloodType || localUser.bloodType,
                      phone: cloudMatch.phone || localUser.phone,
                      address: cloudMatch.address || localUser.address,
                      city: cloudMatch.city || localUser.city,
                      emergencyContactName: cloudMatch.emergencyContactName || localUser.emergencyContactName,
                      emergencyContactPhone: cloudMatch.emergencyContactPhone || localUser.emergencyContactPhone,
                      photoUrl: cloudMatch.photoUrl || localUser.photoUrl,
                      verifiedSkills: cloudMatch.verifiedSkills && cloudMatch.verifiedSkills.length > 0 ? cloudMatch.verifiedSkills : localUser.verifiedSkills,
                      certifications: cloudMatch.certifications && cloudMatch.certifications.length > 0 ? cloudMatch.certifications : localUser.certifications,
                      professionalProfile: cloudMatch.professionalProfile || localUser.professionalProfile,
                      lucianaImprovementPlan: cloudMatch.lucianaImprovementPlan || localUser.lucianaImprovementPlan,
                      jobReadinessScore: cloudMatch.jobReadinessScore !== undefined ? cloudMatch.jobReadinessScore : localUser.jobReadinessScore,
                    };
                  }
                  return localUser;
                });

              (cloudUsers || []).forEach((cu) => {
                if (isEntityDeletedPermanent(cu.id, cu.email)) return;
                const exists = mergedUsers.some(
                  (mu) => mu.id === cu.id || (mu.email && cu.email && mu.email.toLowerCase() === cu.email.toLowerCase())
                );
                if (!exists && cu.id && (cu.email || cu.name)) {
                  mergedUsers.push(cu);
                }
              });

              return {
                ...prev,
                users: mergedUsers,
                employees: prev.employees.filter(
                  (emp) =>
                    !removedSet.has(String(emp.id).toLowerCase()) &&
                    !removedSet.has(String(emp.userId || '').toLowerCase()) &&
                    !isEntityDeletedPermanent(emp.id, emp.email) &&
                    !isEntityDeletedPermanent(emp.userId)
                ),
                currentUser: (() => {
                  const curr = prev.currentUser;
                  if (!curr) return mergedUsers[0];
                  const byId = curr.id ? mergedUsers.find((u) => u.id === curr.id) : undefined;
                  const byEmail = curr.email
                    ? mergedUsers.find((u) => u.email?.toLowerCase().trim() === curr.email?.toLowerCase().trim() && (u.photoUrl || u.position))
                    : undefined;
                  const best = byId || byEmail;
                  if (!best) return curr;
                  const empMatch = (prev.employees || []).find(
                    (emp) =>
                      (best.employeeId && emp.id === best.employeeId) ||
                      ((best as any).colaboradorId && emp.id === (best as any).colaboradorId) ||
                      (best.id && (emp.userId === best.id || (emp as any).usuarioAuthUid === best.id)) ||
                      (best.email && emp.email && emp.email.toLowerCase().trim() === best.email.toLowerCase().trim()) ||
                      (best.nationalId && (emp.documentId === best.nationalId || (emp as any).cedula === best.nationalId))
                  );
                  return mergeUsuarioYColaborador({ ...curr, ...best }, empMatch ? colaboradorFromFirestore(empMatch.id, empMatch as any) : undefined);
                })(),
              };
            });
          }, cloudProfile.role);

          return cloudProfile;
        })
        .catch((err) => {
          console.warn('[ErpStore] Error cargando perfil corporativo:', err?.code || err);
          return null;
        });

    // 0. CARGA INICIAL FORZADA DESDE GOOGLE CLOUD FIRESTORE (CLOUD-FIRST):
    // Esperar a que loadUserByEmailFromCloud() resuelva el rol antes de consultar colecciones RBAC.
    profilePromise
      .then((cloudProfile) =>
        cloudProfile ? loadAllModulesFromCloud(cloudProfile.role, cloudProfile.id) : null
      )
      .then((cloudData) => {
      if (!isMounted || !cloudData) return;
      isRemoteUpdateRef.current = true;
      setState((prev) => {
        const next: ErpState = { ...prev };
        let hasChanges = false;

        // Projects (Reconciliación: Si un proyecto local fue actualizado más recientemente, respetar la decisión del usuario)
        if (cloudData.projects) {
          if (Array.isArray(cloudData.projects.projects)) {
            const incomingProjects = cloudData.projects.projects.filter((p: Project) => !isEntityDeletedPermanent(p?.id));
            const merged = incomingProjects.map((remoteP: Project) => {
              const localP = prev.projects.find((lp) => lp.id === remoteP.id);
              if (!localP) return remoteP;

              // Comparar marcas de tiempo: Si el local es más reciente que el remoto, priorizar el estado local
              const localTime = localP.updatedAt ? new Date(localP.updatedAt).getTime() : 0;
              const remoteTime = (remoteP as any).updatedAt ? new Date((remoteP as any).updatedAt).getTime() : 0;

              if (localTime > remoteTime) {
                return {
                  ...remoteP,
                  ...localP,
                };
              }

              // Si el remoto es más reciente o igual, tomamos el remoto pero preservamos colecciones locales si en el remoto son indefinidas
              return {
                ...remoteP,
                projectItems: (remoteP as any).projectItems !== undefined
                  ? (remoteP as any).projectItems
                  : (localP as any).projectItems,
                costMatrix: (remoteP as any).costMatrix !== undefined
                  ? (remoteP as any).costMatrix
                  : (localP as any).costMatrix,
                billingItems: (remoteP as any).billingItems !== undefined
                  ? (remoteP as any).billingItems
                  : (localP as any).billingItems,
                offerBudget: (remoteP as any).offerBudget !== undefined
                  ? (remoteP as any).offerBudget
                  : (localP as any).offerBudget,
                staffAssignments: (remoteP as any).staffAssignments !== undefined
                  ? (remoteP as any).staffAssignments
                  : (localP as any).staffAssignments,
              };
            });
            // Añadir proyectos locales creados que aún no estén en la nube
            prev.projects.forEach((lp) => {
              if (!isEntityDeletedPermanent(lp?.id) && !merged.some((mp: Project) => mp.id === lp.id)) {
                merged.push(lp);
              }
            });
            next.projects = merged.map((p: Project) => recalculateProjectEvm(p));
            hasChanges = true;
          }
          if (Array.isArray(cloudData.projects.tasks)) {
            next.tasks = mergeEntitiesNonDestructive(cloudData.projects.tasks, prev.tasks);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.projects.milestones)) {
            next.milestones = mergeEntitiesNonDestructive(cloudData.projects.milestones, prev.milestones);
            hasChanges = true;
          }
        }

        // Procurement (Fusión Protectora No Destructiva - Regla 14)
        if (cloudData.procurement) {
          if (Array.isArray(cloudData.procurement.purchaseOrders)) {
            next.purchaseOrders = mergeEntitiesNonDestructive(cloudData.procurement.purchaseOrders, prev.purchaseOrders);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.procurement.requisitions)) {
            next.requisitions = mergeEntitiesNonDestructive(cloudData.procurement.requisitions, prev.requisitions);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.procurement.equipment)) {
            next.equipment = mergeEntitiesNonDestructive(cloudData.procurement.equipment, prev.equipment);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.procurement.partners)) {
            next.partners = mergeEntitiesNonDestructive(cloudData.procurement.partners, prev.partners);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.procurement.inventoryAuditLogs)) { next.inventoryAuditLogs = cloudData.procurement.inventoryAuditLogs; hasChanges = true; }
          if (Array.isArray(cloudData.procurement.inventoryWriteOffs)) { next.inventoryWriteOffs = cloudData.procurement.inventoryWriteOffs; hasChanges = true; }
        }

        // Products / Inventory
        if (Array.isArray(cloudData.products) && cloudData.products.length > 0) {
          next.products = mergeEntitiesNonDestructive(cloudData.products, prev.products);
          hasChanges = true;
        }

        // Kardex inmutable sincronizado desde Cloud
        if (Array.isArray(cloudData.kardex) && cloudData.kardex.length > 0) {
          const existingIds = new Set(next.inventoryAuditLogs.map((l) => l.id));
          const toAdd = cloudData.kardex.filter((l) => !existingIds.has(l.id));
          if (toAdd.length > 0) {
            next.inventoryAuditLogs = [...toAdd, ...next.inventoryAuditLogs];
            hasChanges = true;
          }
        }

        // Operations (Fusión Protectora No Destructiva)
        if (cloudData.operations) {
          if (Array.isArray(cloudData.operations.timesheets)) {
            next.timesheets = mergeEntitiesNonDestructive(cloudData.operations.timesheets, prev.timesheets);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.operations.expenses)) {
            next.expenses = mergeEntitiesNonDestructive(cloudData.operations.expenses, prev.expenses);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.operations.ddrs)) {
            next.ddrs = mergeEntitiesNonDestructive(cloudData.operations.ddrs, prev.ddrs);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.operations.remissions)) {
            next.remissions = mergeEntitiesNonDestructive(cloudData.operations.remissions, prev.remissions);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.operations.employees)) {
            next.employees = mergeEntitiesNonDestructive(cloudData.operations.employees, prev.employees);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.operations.novelties)) {
            next.novelties = mergeEntitiesNonDestructive(cloudData.operations.novelties, prev.novelties);
            hasChanges = true;
          }
        }

        // HR (Talento Humano & SST)
        if (cloudData.hr) {
          if (Array.isArray(cloudData.hr.employees)) {
            const validCloudEmployees = cloudData.hr.employees.filter(
              (x: any) => !isEntityDeletedPermanent(x?.id, x?.email) && !isEntityDeletedPermanent(x?.userId)
            );
            if (validCloudEmployees.length > 0) {
              next.employees = mergeEntitiesNonDestructive(validCloudEmployees, prev.employees);
            } else if ((!next.employees || next.employees.length === 0) && next.users && next.users.length > 0) {
              const autoFromCloudUsers = buildInitialEmployeesFromUsers(
                next.users.filter((u) => !isEntityDeletedPermanent(u.id, u.email))
              );
              next.employees = autoFromCloudUsers;
              if (autoFromCloudUsers.length > 0) {
                syncModuleToCloud('hr', {
                  employees: autoFromCloudUsers,
                  novelties: cloudData.hr.novelties || [],
                  sstInspections: cloudData.hr.sstInspections || [],
                  jobPositions: cloudData.hr.jobPositions || [],
                  candidates: cloudData.hr.candidates || [],
                }, prev.currentUser?.id).catch((err) => reportSyncError('erpStore', err));
              }
            }
            hasChanges = true;
          }
          if (Array.isArray(cloudData.hr.novelties)) {
            next.novelties = mergeEntitiesNonDestructive(cloudData.hr.novelties, prev.novelties);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.hr.sstInspections)) {
            next.sstInspections = mergeEntitiesNonDestructive(cloudData.hr.sstInspections, prev.sstInspections);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.hr.jobPositions) && cloudData.hr.jobPositions.length > 0) {
            next.jobPositions = mergeEntitiesNonDestructive(cloudData.hr.jobPositions, prev.jobPositions);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.hr.candidates)) {
            next.candidates = mergeEntitiesNonDestructive(cloudData.hr.candidates, prev.candidates);
            hasChanges = true;
          }
        }

        // Commercial
        if (cloudData.commercial) {
          if (Array.isArray(cloudData.commercial.opportunities)) {
            next.opportunities = cloudData.commercial.opportunities.length === 0
              ? []
              : mergeEntitiesNonDestructive(cloudData.commercial.opportunities, prev.opportunities);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.commercial.contacts)) {
            next.contacts = cloudData.commercial.contacts;
            hasChanges = true;
          }
          if (Array.isArray(cloudData.commercial.leads)) {
            next.leads = mergeEntitiesNonDestructive(cloudData.commercial.leads, prev.leads);
            hasChanges = true;
          }
        }

        // Productivity
        if (cloudData.productivity) {
          if (Array.isArray(cloudData.productivity.todos)) {
            next.todos = mergeEntitiesNonDestructive(cloudData.productivity.todos, prev.todos);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.productivity.calendarEvents)) {
            next.calendarEvents = mergeEntitiesNonDestructive(cloudData.productivity.calendarEvents, prev.calendarEvents);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.productivity.documents)) {
            next.documents = mergeEntitiesNonDestructive(cloudData.productivity.documents, prev.documents);
            hasChanges = true;
          }
          if (Array.isArray(cloudData.productivity.chatGroups)) {
            next.chatGroups = sanitizeAndFilterChatGroups(cloudData.productivity.chatGroups, next.projects, true);
            hasChanges = true;
          }
        }
        next.chatGroups = sanitizeAndFilterChatGroups(next.chatGroups, next.projects, true);

        // Reconciliación Analítica Transversal al cargar desde Cloud (SAP/Odoo Single Source of Truth)
        if (Array.isArray(next.projects) && next.projects.length > 0) {
          const activeTrm = getStoredTRM();
          next.projects = next.projects.map((p) =>
            recalculateProjectEvm(
              reconcileProjectAnalyticalCosts(p, {
                purchaseOrders: next.purchaseOrders,
                expenses: next.expenses,
                timesheets: next.timesheets,
                remissions: next.remissions,
                trm: activeTrm,
              })
            )
          );
        }

        // Reconciliación bidireccional inmediata con Firestore:
        // Si el cliente local en memoria tiene productos y la nube no los tiene (ej: importación inicial previa),
        // subirlos inmediatamente a Cloud Firestore para que toda la empresa los tenga.
        const localProducts = prev.products || [];
        const cloudProductsCount = Array.isArray(cloudData?.products) ? cloudData.products.length : 0;

        if (localProducts.length > cloudProductsCount) {
          console.log(`[CloudSync] El cliente local tiene más artículos (${localProducts.length}) que la nube (${cloudProductsCount}). Sincronizando catálogo completo hacia Google Cloud Firestore...`);
          syncInventoryToCloud(localProducts, prev.currentUser?.id).catch((err) => reportSyncError('erpStore', err));
        }

        return hasChanges ? next : prev;
      });
      isCloudLoadedRef.current = true;
    }).catch((err) => {
      console.warn('[CloudSync] Error en carga inicial forzada de módulos:', err);
      isCloudLoadedRef.current = true;
    });

    // 1. Sincronización automática de usuarios locales hacia la nube de Google Cloud (solo roles Admin):
    const authUserObj = state.users.find((u) => u.email?.toLowerCase().trim() === authEmail);
    const canSyncDirectory = Boolean(
      authUserObj && ['admin_sistemas', 'gerente_general', 'gerente_administrativa'].includes(authUserObj.role)
    );
    if (canSyncDirectory) {
      syncLocalCustomUsersToCloud(state.users).catch((err) => {
        console.warn('[Sync] Auto-sincronización inicial hacia Cloud:', err);
      });
    }

    // Cero restauración de entidades de negocio desde IndexedDB: Cloud Firestore es la única memoria del sistema.
    if (false) loadStateFromIdb<ErpState>().then((idbState) => {
      if (!isMounted || !idbState) return;
      if (idbState.users && Array.isArray(idbState.users) && canSyncDirectory) {
        syncLocalCustomUsersToCloud(idbState.users).catch((err) => reportSyncError('erpStore', err));
      }
      setState((prev) => {
        const hasIdbProducts = Array.isArray(idbState.products) && idbState.products.length > (prev.products?.length || 0);
        if (hasIdbProducts) {
          console.log(`[IndexedDB] Recuperados ${idbState.products.length} productos desde almacenamiento local durable. Subiendo a Firestore...`);
          syncInventoryToCloud(idbState.products, prev.currentUser?.id).catch((err) => reportSyncError('erpStore', err));
        }

        let mergedUsers = prev.users;
        if (idbState.users && Array.isArray(idbState.users) && idbState.users.length > 0) {
          mergedUsers = prev.users
            .filter((pu) => !isEntityDeletedPermanent(pu.id, pu.email))
            .map((pu) => {
              const idbUser = idbState.users.find((iu) => iu.id === pu.id && !isEntityDeletedPermanent(iu.id, iu.email));
              return idbUser ? { ...pu, ...idbUser } : pu;
            });
        }
        const updatedCurrent =
          (prev.currentUser?.id && mergedUsers.find((u) => u.id === prev.currentUser.id)) ||
          prev.currentUser ||
          mergedUsers[0];

        // Blindaje de Recuperación Durable Universal: Rescata SOLPEDs, OCs, proyectos, actividades y registros si existían en IndexedDB
        const restoredRequisitions = mergeEntitiesNonDestructive(prev.requisitions, idbState.requisitions);
        const restoredPOs = mergeEntitiesNonDestructive(prev.purchaseOrders, idbState.purchaseOrders);
        const restoredProjects = mergeEntitiesNonDestructive(prev.projects, idbState.projects);
        const restoredTimesheets = mergeEntitiesNonDestructive(prev.timesheets, idbState.timesheets);
        const restoredExpenses = mergeEntitiesNonDestructive(prev.expenses, idbState.expenses);
        const restoredOpportunities = remoteModuleFlagsRef.current['commercial']
          ? prev.opportunities
          : mergeEntitiesNonDestructive(prev.opportunities, idbState.opportunities);
        const restoredTodos = mergeEntitiesNonDestructive(prev.todos, idbState.todos);

        return {
          ...prev,
          users: mergedUsers,
          currentUser: updatedCurrent,
          products: hasIdbProducts ? idbState.products : prev.products,
          requisitions: restoredRequisitions,
          purchaseOrders: restoredPOs,
          projects: restoredProjects,
          timesheets: restoredTimesheets,
          expenses: restoredExpenses,
          opportunities: restoredOpportunities,
          todos: restoredTodos,
        };
      });
    });

    // 2. Suscripción de usuarios gestionada tras resolver el rol en profilePromise (user_directory vs users)

    // 0. Cargar estado durable de IndexedDB para recuperar audios y transcripciones si localStorage sufrió cuota
    loadStateFromIdb<ErpState>().then((idbState) => {
      if (!isMounted || !idbState?.chatMessages?.length) return;
      setState((prev) => {
        const idbMap = new Map(idbState.chatMessages.map((m) => [m.id, m]));
        const mergedChat = prev.chatMessages.map((m) => {
          const idbMsg = idbMap.get(m.id);
          if (idbMsg) {
            idbMap.delete(m.id);
            return {
              ...m,
              transcriptionText: m.transcriptionText || idbMsg.transcriptionText,
              aiExtraction: m.aiExtraction || idbMsg.aiExtraction,
              aiStatus: ((m.aiStatus === 'done' || idbMsg.aiStatus === 'done' || m.transcriptionText || idbMsg.transcriptionText)
                ? 'done'
                : (m.aiStatus || idbMsg.aiStatus || 'idle')) as 'error' | 'idle' | 'processing' | 'done',
              attachment: m.attachment || idbMsg.attachment,
            };
          }
          return m;
        });
        const remaining = Array.from(idbMap.values());
        return {
          ...prev,
          chatMessages: [...mergedChat, ...remaining],
        };
      });
    }).catch((err) => {
      console.warn('Error restaurando chat desde IndexedDB:', err);
    });

    // 3. Suscribirse a mensajes de chat en Cloud Firestore (mensajería en tiempo real entre colaboradores)
    const unsubChat = subscribeToCloudChatMessages(({ msgs, removedIds }) => {
      if (!isMounted) return;
      if (removedIds && removedIds.length > 0) {
        removedIds.forEach((id) => deletedChatIdsRef.current.add(id));
      }

      setState((prev) => {
        const deletedSet = deletedChatIdsRef.current;
        let updated = prev.chatMessages.filter((m) => !deletedSet.has(m.id));

        // Insertar o actualizar mensajes no eliminados
        if (msgs && msgs.length > 0) {
          const validMsgs = msgs.filter((m) => !deletedSet.has(m.id));
          const cloudMap = new Map(validMsgs.map((m) => [m.id, m]));
          updated = updated.map((m) => {
            const remote = cloudMap.get(m.id);
            if (remote) {
              cloudMap.delete(m.id);
              // Proteger transcripción y estado completado frente a snapshots remotos pendientes
              const bestTranscription = m.transcriptionText || remote.transcriptionText;
              const bestAiExtraction = m.aiExtraction || remote.aiExtraction;
              const bestAiAnalysis = m.aiAnalysis || remote.aiAnalysis;
              const bestAiStatus =
                (m.aiStatus === 'done' || remote.aiStatus === 'done' || bestTranscription)
                  ? 'done'
                  : (remote.aiStatus || m.aiStatus);
              const bestAudioData = m.audioData || remote.audioData;
              const bestAttachment = m.attachment || remote.attachment;
              return {
                ...m,
                ...remote,
                transcriptionText: bestTranscription,
                aiExtraction: bestAiExtraction,
                aiAnalysis: bestAiAnalysis,
                aiStatus: bestAiStatus,
                audioData: bestAudioData,
                attachment: bestAttachment,
              };
            }
            return m;
          });

          // Agregar los nuevos que no estaban en la lista local y no fueron eliminados
          const brandNew = Array.from(cloudMap.values());
          if (brandNew.length > 0) {
            updated = [...updated, ...brandNew];
          }
        }

        return {
          ...prev,
          chatMessages: updated.filter((m) => !deletedSet.has(m.id)),
        };
      });
    });

    // 4. Suscribirse a Proyectos, Tareas e Hitos en tiempo real
    const unsubProjects = subscribeToCloudModule('projects', (data) => {
      if (!isMounted || !data) return;
      remoteModuleFlagsRef.current['projects'] = true;
      setState((prev) => {
        let mergedProjects = prev.projects.filter((p) => !isEntityDeletedPermanent(p?.id));
        if (Array.isArray(data.projects)) {
          const remoteProjectsList = data.projects.filter((remoteP: Project) => !isEntityDeletedPermanent(remoteP?.id));
          mergedProjects = remoteProjectsList.map((remoteP: Project) => {
              const localP = prev.projects.find((lp) => lp.id === remoteP.id);
              if (!localP) return remoteP;

              // Comparar marcas de tiempo: Si el local es más reciente que el remoto, priorizar el estado local
              const localTime = localP.updatedAt ? new Date(localP.updatedAt).getTime() : 0;
              const remoteTime = (remoteP as any).updatedAt ? new Date((remoteP as any).updatedAt).getTime() : 0;

              if (localTime > remoteTime) {
                return {
                  ...remoteP,
                  ...localP,
                };
              }

              return {
                ...remoteP,
                projectItems: (remoteP as any).projectItems !== undefined
                  ? (remoteP as any).projectItems
                  : (localP as any).projectItems,
                costMatrix: (remoteP as any).costMatrix !== undefined
                  ? (remoteP as any).costMatrix
                  : (localP as any).costMatrix,
                billingItems: (remoteP as any).billingItems !== undefined
                  ? (remoteP as any).billingItems
                  : (localP as any).billingItems,
                offerBudget: (remoteP as any).offerBudget !== undefined
                  ? (remoteP as any).offerBudget
                  : (localP as any).offerBudget,
                staffAssignments: (remoteP as any).staffAssignments !== undefined
                  ? (remoteP as any).staffAssignments
                  : (localP as any).staffAssignments,
              };
            });

          // PRESERVACIÓN CRÍTICA (Fusión Protectora No Destructiva - Regla 14):
          // Si el cliente local tiene proyectos creados que aún no están en la lista remota de la nube,
          // JAMÁS descartarlos. Mantenerlos en memoria y reenviarlos a la nube.
          prev.projects.forEach((lp) => {
            if (!isEntityDeletedPermanent(lp?.id) && !mergedProjects.some((mp: Project) => mp.id === lp.id)) {
              mergedProjects.unshift(lp);
            }
          });
        }

        const currentTrm = getStoredTRM();
        const nextProjects = mergedProjects.map((p: Project) =>
          recalculateProjectEvm(
            reconcileProjectAnalyticalCosts(p, {
              purchaseOrders: prev.purchaseOrders,
              expenses: prev.expenses,
              timesheets: prev.timesheets,
              remissions: prev.remissions,
              trm: currentTrm,
            })
          )
        );
        return {
          ...prev,
          projects: nextProjects,
          tasks: Array.isArray(data.tasks) ? data.tasks.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : prev.tasks,
          milestones: Array.isArray(data.milestones) ? data.milestones.filter((x: any) => !isEntityDeletedPermanent(x?.id)) : prev.milestones,
          chatGroups: sanitizeAndFilterChatGroups(prev.chatGroups, nextProjects, true),
        };
      });
    });

    // 5..8 Suscripción Perezosa por Dominio Activo (evita tormenta de 22 listeners al iniciar sesión)
    const activeDomainUnsubs = new Map<string, () => void>();

    const ensureDomainSubscribed = (domain: ErpDomainSliceKey) => {
      if (!isMounted || domain === 'projects' || activeDomainUnsubs.has(domain)) return;

      if (domain === 'procurement') {
        const unsubProcurement = subscribeToCloudModule('procurement', (data) => {
          if (!isMounted || !data) return;
          remoteModuleFlagsRef.current['procurement'] = true;
          setState((prev) => {
            const nextPOs = Array.isArray(data.purchaseOrders)
              ? mergeEntitiesNonDestructive(data.purchaseOrders, prev.purchaseOrders)
              : prev.purchaseOrders;
            const nextReqs = Array.isArray(data.requisitions)
              ? mergeEntitiesNonDestructive(data.requisitions, prev.requisitions)
              : prev.requisitions;
            const currentTrm = getStoredTRM();
            const reconciledProjects = prev.projects.map((p) =>
              recalculateProjectEvm(
                reconcileProjectAnalyticalCosts(p, {
                  purchaseOrders: nextPOs,
                  expenses: prev.expenses,
                  timesheets: prev.timesheets,
                  remissions: prev.remissions,
                  trm: currentTrm,
                })
              )
            );
            return {
              ...prev,
              projects: reconciledProjects,
              purchaseOrders: nextPOs,
              requisitions: nextReqs,
              equipment: Array.isArray(data.equipment) && data.equipment.length > 0 ? mergeEntitiesNonDestructive(data.equipment, prev.equipment) : prev.equipment,
              partners: Array.isArray(data.partners) && data.partners.length > 0 ? mergeEntitiesNonDestructive(data.partners, prev.partners) : prev.partners,
              inventoryAuditLogs: Array.isArray(data.inventoryAuditLogs) ? data.inventoryAuditLogs : prev.inventoryAuditLogs,
              inventoryWriteOffs: Array.isArray(data.inventoryWriteOffs) ? data.inventoryWriteOffs : prev.inventoryWriteOffs,
            };
          });
        });

        const unsubInventory = subscribeToCloudInventory((remoteProducts) => {
          if (!isMounted || !Array.isArray(remoteProducts)) return;
          setState((prev) => ({
            ...prev,
            products: mergeEntitiesNonDestructive(remoteProducts, prev.products),
          }));
        });

        const unsubKardex = subscribeToCloudKardex((remoteLogs) => {
          if (!isMounted || !Array.isArray(remoteLogs)) return;
          setState((prev) => {
            const existingIds = new Set(prev.inventoryAuditLogs.map((l) => l.id));
            const toAdd = remoteLogs.filter((l) => !existingIds.has(l.id));
            if (toAdd.length === 0) return prev;
            return {
              ...prev,
              inventoryAuditLogs: [...toAdd, ...prev.inventoryAuditLogs],
            };
          });
        });

        activeDomainUnsubs.set('procurement', () => {
          if (unsubProcurement) unsubProcurement();
          if (unsubInventory) unsubInventory();
          if (unsubKardex) unsubKardex();
        });
        return;
      }

      if (domain === 'hr') {
        const unsubHr = subscribeToCloudModule('hr', (data) => {
          if (!isMounted || !data) return;
          remoteModuleFlagsRef.current['hr'] = true;
          setState((prev) => ({
            ...prev,
            employees: Array.isArray(data.employees) && data.employees.length > 0
              ? mergeEntitiesNonDestructive(data.employees, prev.employees)
              : prev.employees.filter((x: any) => !isEntityDeletedPermanent(x?.id, x?.email) && !isEntityDeletedPermanent(x?.userId)),
            novelties: Array.isArray(data.novelties) ? mergeEntitiesNonDestructive(data.novelties, prev.novelties) : prev.novelties,
            sstInspections: Array.isArray(data.sstInspections) ? mergeEntitiesNonDestructive(data.sstInspections, prev.sstInspections) : prev.sstInspections,
            jobPositions: Array.isArray(data.jobPositions) && data.jobPositions.length > 0 ? mergeEntitiesNonDestructive(data.jobPositions, prev.jobPositions) : prev.jobPositions,
            candidates: Array.isArray(data.candidates) ? mergeEntitiesNonDestructive(data.candidates, prev.candidates) : prev.candidates,
          }));
        });
        if (unsubHr) activeDomainUnsubs.set('hr', unsubHr);
        return;
      }

      if (domain === 'operations') {
        const unsubOperations = subscribeToCloudModule('operations', (data) => {
          if (!isMounted || !data) return;
          remoteModuleFlagsRef.current['operations'] = true;
          setState((prev) => {
            const nextTimesheets = Array.isArray(data.timesheets) ? mergeEntitiesNonDestructive(data.timesheets, prev.timesheets) : prev.timesheets;
            const nextExpenses = Array.isArray(data.expenses) ? mergeEntitiesNonDestructive(data.expenses, prev.expenses) : prev.expenses;
            const nextRemissions = Array.isArray(data.remissions) ? mergeEntitiesNonDestructive(data.remissions, prev.remissions) : prev.remissions;
            const currentTrm = getStoredTRM();
            const reconciledProjects = prev.projects.map((p) =>
              recalculateProjectEvm(
                reconcileProjectAnalyticalCosts(p, {
                  purchaseOrders: prev.purchaseOrders,
                  expenses: nextExpenses,
                  timesheets: nextTimesheets,
                  remissions: nextRemissions,
                  trm: currentTrm,
                })
              )
            );
            return {
              ...prev,
              projects: reconciledProjects,
              timesheets: nextTimesheets,
              expenses: nextExpenses,
              ddrs: Array.isArray(data.ddrs) ? mergeEntitiesNonDestructive(data.ddrs, prev.ddrs) : prev.ddrs,
              remissions: nextRemissions,
            };
          });
        });
        if (unsubOperations) activeDomainUnsubs.set('operations', unsubOperations);
        return;
      }

      if (domain === 'commercial') {
        const unsubCommercial = subscribeToCloudModule('commercial', (data) => {
          if (!isMounted || !data) return;
          remoteModuleFlagsRef.current['commercial'] = true;
          setState((prev) => ({
            ...prev,
            opportunities: Array.isArray(data.opportunities)
              ? (data.opportunities.length === 0 ? [] : mergeEntitiesNonDestructive(data.opportunities, prev.opportunities))
              : prev.opportunities,
            contacts: Array.isArray(data.contacts)
              ? data.contacts
              : prev.contacts,
            leads: Array.isArray(data.leads)
              ? (data.leads.length === 0 ? [] : mergeEntitiesNonDestructive(data.leads, prev.leads))
              : prev.leads,
          }));
        });
        if (unsubCommercial) activeDomainUnsubs.set('commercial', unsubCommercial);
        return;
      }

      if (domain === 'productivity') {
        const unsubProductivity = subscribeToCloudModule('productivity', (data) => {
          if (!isMounted || !data) return;
          remoteModuleFlagsRef.current['productivity'] = true;
          setState((prev) => ({
            ...prev,
            todos: Array.isArray(data.todos)
              ? (data.todos.length === 0 ? [] : mergeEntitiesNonDestructive(data.todos, prev.todos))
              : prev.todos,
            calendarEvents: Array.isArray(data.calendarEvents)
              ? (data.calendarEvents.length === 0 ? [] : mergeEntitiesNonDestructive(data.calendarEvents, prev.calendarEvents))
              : prev.calendarEvents,
            documents: Array.isArray(data.documents)
              ? (data.documents.length === 0 ? [] : mergeEntitiesNonDestructive(data.documents, prev.documents))
              : prev.documents,
            chatGroups: Array.isArray(data.chatGroups) && data.chatGroups.length > 0
              ? sanitizeAndFilterChatGroups(data.chatGroups, prev.projects, true)
              : sanitizeAndFilterChatGroups(prev.chatGroups, prev.projects, true),
          }));
        });
        if (unsubProductivity) activeDomainUnsubs.set('productivity', unsubProductivity);
      }
    };

    ensureDomainSubscribedRef.current = ensureDomainSubscribed;
    resolveDomainsForModule(stateRef.current.activeModuleId || 'proyectos').forEach(ensureDomainSubscribed);

      cleanupActiveSync = () => {
        ensureDomainSubscribedRef.current = null;
        if (unsubRbac) unsubRbac();
        if (unsubAudit) unsubAudit();
        if (unsubUsers) unsubUsers();
        if (unsubChat) unsubChat();
        if (unsubProjects) unsubProjects();
        activeDomainUnsubs.forEach((unsubFn) => {
          try { unsubFn(); } catch {}
        });
        activeDomainUnsubs.clear();
      };
    };

    const unsubAuth = auth
      ? onAuthStateChanged(auth, (fbUser) => {
          if (!isMounted) return;
          if (!fbUser || !fbUser.email) {
            recordAuthExit('onAuthStateChanged recibió fbUser=null (sesión Firebase Auth cerrada o expirada).');
            lastSyncedEmail = null;
            if (cleanupActiveSync) {
              cleanupActiveSync();
              cleanupActiveSync = null;
            }
            isCloudLoadedRef.current = false;
            try {
              if (typeof sessionStorage !== 'undefined') {
                sessionStorage.removeItem(SESSION_KEY);
              }
            } catch (err) { reportSyncError('erpStore', err); }
            setState((prev) => ({ ...prev, isAuthenticated: false }));
            return;
          }

          const cleanEmail = fbUser.email.toLowerCase().trim();
          fbUser
            .getIdTokenResult()
            .then((tokenRes) => {
              const claimRole = tokenRes?.claims?.role as User['role'] | undefined;
              const claimErpUserId = tokenRes?.claims?.erpUserId as string | undefined;
              if (!claimRole) return;
              setState((prev) => {
                if (prev.currentUser?.email?.toLowerCase().trim() !== cleanEmail) return prev;
                if (prev.currentUser.role === claimRole && (!claimErpUserId || prev.currentUser.id === claimErpUserId)) {
                  return prev;
                }
                return {
                  ...prev,
                  currentUser: {
                    ...prev.currentUser,
                    id: claimErpUserId || prev.currentUser.id,
                    role: claimRole,
                  },
                };
              });
            })
            .catch(() => {});

          setState((prev) => {
            if (
              isCompletingSessionRef.current &&
              prev.currentUser?.email?.toLowerCase().trim() === cleanEmail &&
              prev.currentUser?.roleLabel !== 'Verificando sesión...'
            ) {
              return prev;
            }
            const localMatch = prev.users.find((u) => u.email?.toLowerCase().trim() === cleanEmail);
            if (localMatch && (localMatch.isActive === false || localMatch.accountStatus === 'desactivada')) {
              return prev;
            }
            const nextUser =
              localMatch ||
              (prev.currentUser?.id !== 'guest' && prev.currentUser?.email?.toLowerCase().trim() === cleanEmail
                ? prev.currentUser
                : {
                    ...prev.currentUser,
                    id: prev.currentUser?.id && prev.currentUser.id !== 'guest' ? prev.currentUser.id : fbUser.uid,
                    authUid: fbUser.uid,
                    name: fbUser.displayName || cleanEmail.split('@')[0] || 'Usuario Inteckno',
                    email: cleanEmail,
                    role: (prev.currentUser?.role || 'tecnico_stc') as User['role'],
                    roleLabel: prev.currentUser?.roleLabel || 'Colaborador Inteckno',
                    isActive: true,
                    accountStatus: 'activa' as const,
                  });
            const targetModule = prev.isAuthenticated
              ? prev.activeModuleId
              : nextUser?.preferences?.defaultLandingModule || prev.activeModuleId || 'proyectos';
            return {
              ...prev,
              currentUser: nextUser,
              isAuthenticated: true,
              activeModuleId: targetModule,
            };
          });

          if (lastSyncedEmail !== cleanEmail || !cleanupActiveSync) {
            lastSyncedEmail = cleanEmail;
            syncFirebaseAuthRoleClaims()
              .catch((err) => reportSyncError('erpStore', err))
              .finally(() => {
                if (isMounted) startAuthenticatedCloudSync(cleanEmail);
              });
          }
        })
      : () => {};

    return () => {
      isMounted = false;
      unsubAuth();
      if (cleanupActiveSync) cleanupActiveSync();
    };
  }, []);

  // Suscripción perezosa por módulo activo (lazy domain sync)
  useEffect(() => {
    if (!state.isAuthenticated || !ensureDomainSubscribedRef.current) return;
    const domains = resolveDomainsForModule(state.activeModuleId || 'proyectos');
    domains.forEach((d) => ensureDomainSubscribedRef.current?.(d));
  }, [state.activeModuleId, state.isAuthenticated]);

  // Drenado seguro de acciones offline al iniciar sesión autenticada y al reconectar
  useEffect(() => {
    const uid = state.currentUser?.id;
    if (!state.isAuthenticated || !uid || typeof window === 'undefined') return;

    const OUTBOX_COLLECTION_MAP: Record<OfflineOutboxItem['type'], string> = {
      OT: 'work_orders',
      ARO_ATS: 'work_permits',
      BITACORA: GRANULAR_COLLECTIONS.ddrs,
      REMISION_QR: GRANULAR_COLLECTIONS.remissions,
    };

    const runDrain = () => {
      drainOutboxOnReconnect(async (item) => {
        const targetCol = OUTBOX_COLLECTION_MAP[item.type];
        const entityId = String(item.payload?.id || item.id);
        const ok = await upsertGranularDoc(
          targetCol,
          { ...item.payload, id: entityId },
          uid
        );
        return { ok, error: ok ? undefined : `Fallo sincronizando ${targetCol}/${entityId}` };
      }).catch((err) => {
        console.warn('[OfflineOutbox] Error drenando cola al reconectar:', err);
      });
    };

    runDrain();
    window.addEventListener('online', runDrain);
    return () => {
      window.removeEventListener('online', runDrain);
    };
  }, [state.isAuthenticated, state.currentUser?.id]);

  // SINCRONIZADORES REACTIVOS AISLADOS POR MÓDULO:
  // Evita que un snapshot entrante de un módulo cancele el guardado pendiente de otro módulo y reduce escrituras en Firestore en un 83%.
  useEffect(() => {
    if (isRemoteUpdateRef.current || remoteModuleFlagsRef.current['projects']) {
      remoteModuleFlagsRef.current['projects'] = false;
      return;
    }
    if (!isCloudLoadedRef.current) return;
    const timer = setTimeout(() => {
      syncModuleToCloud('projects', {
        projects: state.projects,
        tasks: state.tasks,
        milestones: state.milestones,
      }, state.currentUser?.id);
    }, 50);
    return () => clearTimeout(timer);
  }, [state.projects, state.tasks, state.milestones, state.currentUser?.id]);

  useEffect(() => {
    if (isRemoteUpdateRef.current || remoteModuleFlagsRef.current['procurement']) {
      remoteModuleFlagsRef.current['procurement'] = false;
      return;
    }
    if (!isCloudLoadedRef.current) return;
    const timer = setTimeout(() => {
      syncModuleToCloud('procurement', {
        purchaseOrders: state.purchaseOrders,
        requisitions: state.requisitions,
        equipment: state.equipment,
        partners: state.partners,
        inventoryAuditLogs: state.inventoryAuditLogs,
        inventoryWriteOffs: state.inventoryWriteOffs,
      }, state.currentUser?.id);
    }, 50);
    return () => clearTimeout(timer);
  }, [state.purchaseOrders, state.requisitions, state.equipment, state.partners, state.inventoryAuditLogs, state.inventoryWriteOffs, state.currentUser?.id]);

  useEffect(() => {
    if (isRemoteUpdateRef.current || remoteModuleFlagsRef.current['operations']) {
      remoteModuleFlagsRef.current['operations'] = false;
      return;
    }
    if (!isCloudLoadedRef.current) return;
    const timer = setTimeout(() => {
      syncModuleToCloud('operations', {
        timesheets: state.timesheets,
        expenses: state.expenses,
        ddrs: state.ddrs,
        remissions: state.remissions,
      }, state.currentUser?.id);
    }, 50);
    return () => clearTimeout(timer);
  }, [state.timesheets, state.expenses, state.ddrs, state.remissions, state.currentUser?.id]);

  useEffect(() => {
    if (isRemoteUpdateRef.current || remoteModuleFlagsRef.current['hr']) {
      remoteModuleFlagsRef.current['hr'] = false;
      return;
    }
    if (!isCloudLoadedRef.current) return;
    const timer = setTimeout(() => {
      syncModuleToCloud('hr', {
        employees: state.employees,
        novelties: state.novelties || [],
        sstInspections: state.sstInspections || [],
        jobPositions: state.jobPositions || [],
        candidates: state.candidates || [],
      }, state.currentUser?.id);
    }, 50);
    return () => clearTimeout(timer);
  }, [state.employees, state.novelties, state.sstInspections, state.jobPositions, state.candidates, state.currentUser?.id]);

  useEffect(() => {
    if (isRemoteUpdateRef.current || remoteModuleFlagsRef.current['commercial']) {
      remoteModuleFlagsRef.current['commercial'] = false;
      return;
    }
    if (!isCloudLoadedRef.current) return;
    const timer = setTimeout(() => {
      syncModuleToCloud('commercial', {
        opportunities: state.opportunities,
        contacts: state.contacts,
        leads: state.leads,
      }, state.currentUser?.id);
    }, 50);
    return () => clearTimeout(timer);
  }, [state.opportunities, state.contacts, state.leads, state.currentUser?.id]);

  useEffect(() => {
    if (isRemoteUpdateRef.current || remoteModuleFlagsRef.current['productivity']) {
      remoteModuleFlagsRef.current['productivity'] = false;
      return;
    }
    if (!isCloudLoadedRef.current) return;
    const timer = setTimeout(() => {
      syncModuleToCloud('productivity', {
        todos: state.todos,
        calendarEvents: state.calendarEvents,
        documents: state.documents,
        chatGroups: state.chatGroups,
      }, state.currentUser?.id);
    }, 50);
    return () => clearTimeout(timer);
  }, [state.todos, state.calendarEvents, state.documents, state.chatGroups, state.currentUser?.id]);

  useEffect(() => {
    if (isRemoteUpdateRef.current) {
      isRemoteUpdateRef.current = false;
    }
  });

  // Reconciliación Reactiva Bidireccional Automática: Empleados <-> Usuarios TI <-> Cargos
  // Si existe un empleado creado en Talento Humano que aún no figure en Consola TI (users) o cuyo cargo
  // no tenga ficha oficial en Gestión de Cargos (jobPositions), se auto-sintetiza y sincroniza en segundo plano.
  useEffect(() => {
    if (!state.employees || state.employees.length === 0) return;

    let needsUserUpdate = false;
    let nextUsers = [...state.users];
    let nextJobPositions = [...state.jobPositions];
    let positionsChanged = false;
    const usersToSync: User[] = [];

    for (const emp of state.employees) {
      if (isEntityDeletedPermanent(emp.id, emp.email) || isEntityDeletedPermanent(emp.userId)) continue;

      // 1. Asegurar cargo en jobPositions
      const roleName = emp.role || emp.position || 'Especialista Técnico STC';
      const { jobPosition, updatedPositions, wasCreated } = ensureJobPositionForRole(
        roleName,
        emp.department,
        emp.baseSalaryCOP,
        nextJobPositions
      );
      if (wasCreated || updatedPositions !== nextJobPositions) {
        nextJobPositions = updatedPositions;
        positionsChanged = true;
      }

      // 2. Verificar existencia en users
      const empNameClean = (emp.name || emp.fullName || '').trim().toLowerCase();
      const existingUser = nextUsers.find(
        (u) =>
          u.id === emp.id ||
          u.id === emp.userId ||
          u.employeeId === emp.id ||
          (emp.email && u.email && u.email.toLowerCase() === emp.email.toLowerCase()) ||
          (emp.documentId && u.nationalId && u.nationalId === emp.documentId) ||
          (empNameClean && u.name.trim().toLowerCase() === empNameClean)
      );

      if (!existingUser) {
        const synthesizedUser = buildUserFromEmployee(emp, jobPosition);
        nextUsers.push(synthesizedUser);
        usersToSync.push(synthesizedUser);
        needsUserUpdate = true;
      } else if (!existingUser.jobPositionId || !existingUser.jobPosition) {
        // Enlazar ficha de cargo si faltaba
        const enrichedUser: User = {
          ...existingUser,
          jobPositionId: jobPosition.id,
          jobPosition: jobPosition,
        };
        nextUsers = nextUsers.map((u) => (u.id === existingUser.id ? enrichedUser : u));
        usersToSync.push(enrichedUser);
        needsUserUpdate = true;
      }
    }

    if (needsUserUpdate || positionsChanged) {
      setState((prev) => ({
        ...prev,
        jobPositions: positionsChanged ? nextJobPositions : prev.jobPositions,
      }));

      // Desactivado: evitar re-subir usuarios automáticamente al arrancar (causaba resurrección de borrados)
      // usersToSync.forEach((u) => { syncUserToCloud(u).catch((err) => reportSyncError('erpStore', err)); });

      if (positionsChanged) {
        syncModuleToCloud('hr', {
          employees: state.employees,
          novelties: state.novelties || [],
          sstInspections: state.sstInspections || [],
          jobPositions: nextJobPositions,
          candidates: state.candidates || [],
        }, state.currentUser?.id).catch((err) => reportSyncError('erpStore', err));
      }
    }
  }, [state.employees]);

  const notify = useCallback(
    (type: AppNotification['type'], title: string, message: string, extra?: Partial<AppNotification>) => {
      // Solo las alertas importantes (warning / urgent) se guardan en la campana y reproducen sonido
      if (type !== 'warning' && type !== 'urgent') {
        return;
      }

      // Reproducir sonido si está habilitado en las preferencias del usuario
      if (state.currentUser?.preferences?.soundEnabled !== false) {
        playNotificationChime();
      }

      const newNotif: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title,
        message,
        type,
        timestamp: 'Ahora mismo',
        read: false,
        ...extra,
      };
      setState((prev) => ({
        ...prev,
        notifications: [newNotif, ...prev.notifications],
      }));
    },
    [state.currentUser?.preferences?.soundEnabled]
  );

  const dismissNotification = useCallback((id: string) => {
    setState((prev) => {
      const targetNotif = prev.notifications.find((n) => n.id === id);
      if (targetNotif && prev.currentUser?.id) {
        undoRedoService.recordAction({
          userId: prev.currentUser.id,
          userName: prev.currentUser.name,
          actionType: 'delete',
          collection: 'notifications',
          entityName: `Notificación: ${targetNotif.title}`,
          description: `Se descartó la notificación "${targetNotif.title}"`,
          previousData: targetNotif,
        });
      }
      return {
        ...prev,
        notifications: prev.notifications.filter((n) => n.id !== id),
      };
    });
  }, []);

  const markNotificationAsRead = useCallback((id: string) => {
    setState((prev) => {
      const targetNotif = prev.notifications.find((n) => n.id === id);
      if (targetNotif && prev.currentUser?.id) {
        undoRedoService.recordAction({
          userId: prev.currentUser.id,
          userName: prev.currentUser.name,
          actionType: 'delete',
          collection: 'notifications',
          entityName: `Notificación: ${targetNotif.title}`,
          description: `Se chuleó como recibida la notificación "${targetNotif.title}"`,
          previousData: targetNotif,
        });
      }
      // Al chulear se quita del panel activo
      return {
        ...prev,
        notifications: prev.notifications.filter((n) => n.id !== id),
      };
    });
  }, []);

  const markAllNotificationsAsRead = useCallback((forUserId?: string) => {
    setState((prev) => {
      const removedNotifs = prev.notifications.filter((n) => {
        if (forUserId && n.userId && n.userId !== forUserId) return false;
        return true;
      });
      if (removedNotifs.length > 0 && prev.currentUser?.id) {
        undoRedoService.recordAction({
          userId: prev.currentUser.id,
          userName: prev.currentUser.name,
          actionType: 'delete',
          collection: 'notifications',
          entityName: `${removedNotifs.length} Notificaciones`,
          description: `Se marcaron como recibidas y quitaron ${removedNotifs.length} notificaciones`,
          previousData: removedNotifs,
        });
      }
      return {
        ...prev,
        notifications: prev.notifications.filter((n) => {
          if (forUserId && n.userId && n.userId !== forUserId) return true;
          return false;
        }),
      };
    });
  }, []);

  const resolveLoginEmail = useCallback(
    (emailOrUser: string): string => {
      const cleanInput = (emailOrUser || '').trim().toLowerCase();
      if (!cleanInput) return '';
      if (cleanInput.includes('@')) return cleanInput;
      const localMatch = state.users.find((u) => {
        const emailLower = u.email.toLowerCase();
        const usernamePart = emailLower.split('@')[0];
        const nameLower = u.name.toLowerCase();
        return usernamePart === cleanInput || nameLower === cleanInput;
      });
      if (localMatch?.email) return localMatch.email.toLowerCase().trim();
      return `${cleanInput}@inteckno.com`;
    },
    [state.users]
  );

  const completeFirebaseSession = useCallback(
    async (fbEmailInput: string): Promise<{ success: boolean; user?: User; error?: string }> => {
      const auth = getFirebaseAuth();
      const fbEmail = (fbEmailInput || '').toLowerCase().trim();
      isCompletingSessionRef.current = true;
      try {

      // 1. Sincronizar Custom Claims server-side (/api/v1/auth/sync-claims) con timeout de 6s y refrescar ID Token
      let serverSyncedUser: User | null = null;
      if (auth?.currentUser) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        try {
          const token = await auth.currentUser.getIdToken();
          const syncRes = await fetch('/api/v1/auth/sync-claims', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ email: fbEmail }),
            signal: controller.signal,
          });
          if (syncRes.ok) {
            const syncBody = await syncRes.json().catch(() => null);
            if (syncBody?.ok && syncBody?.user) {
              serverSyncedUser = syncBody.user as User;
            }
            await auth.currentUser.getIdToken(true);
          }
        } catch (err) {
          reportSyncError('erpStore:syncClaims', err);
        } finally {
          clearTimeout(timeoutId);
        }
      }

      await syncFirebaseAuthRoleClaims().catch((err) => reportSyncError('erpStore', err));
      const cloudUser = await loadUserByEmailFromCloud(fbEmail);
      const rawMatched =
        cloudUser ||
        serverSyncedUser ||
        state.users.find((u) => u.email?.toLowerCase().trim() === fbEmail);

      let resolvedRawMatched = rawMatched;
      if (!resolvedRawMatched && (fbEmail === 'sistemas@inteckno.com' || auth?.currentUser)) {
        let tokenRole: string | undefined;
        try {
          const tokenRes = auth?.currentUser ? await auth.currentUser.getIdTokenResult() : null;
          const claimRole = tokenRes?.claims?.role;
          if (typeof claimRole === 'string' && claimRole.trim()) {
            tokenRole = claimRole.trim();
          }
        } catch {
          // ignore token claim read errors
        }

        if (fbEmail === 'sistemas@inteckno.com' || tokenRole) {
          const uid = auth?.currentUser?.uid || `usr_${Date.now()}`;
          const fallbackRole = (fbEmail === 'sistemas@inteckno.com' ? 'admin_sistemas' : tokenRole) as User['role'];
          const fallbackUser: User = {
            id: uid,
            name: fbEmail === 'sistemas@inteckno.com' ? 'Sistemas Inteckno' : (auth?.currentUser?.displayName || fbEmail.split('@')[0] || 'Usuario Inteckno'),
            email: fbEmail,
            role: fallbackRole,
            roleLabel: fallbackRole === 'admin_sistemas' ? 'Administrador de Sistemas & TI' : String(fallbackRole),
            department: fbEmail === 'sistemas@inteckno.com' ? 'TI & Sistemas' : 'Operaciones',
            avatar: '',
            avatarColor: '#19679E',
            phone: '',
            competencies: [],
            hseqStatus: 'valid',
            hseqExpiresAt: '',
            canWorkHeights: false,
            certifications: [],
            isActive: true,
            accountStatus: 'activa',
          };
          resolvedRawMatched = fallbackUser;

          // Persistencia no bloqueante en Firestore para reparar el perfil en segundo plano
          void (async () => {
            try {
              const { doc, setDoc } = await import('firebase/firestore');
              const { getFirebaseDb } = await import('../services/firebaseClient');
              const db = getFirebaseDb();
              if (db) {
                const { COLECCIONES_V3 } = await import('../services/spanishSchemaV3');
                await setDoc(doc(db, COLECCIONES_V3.usuarios, uid), JSON.parse(JSON.stringify(fallbackUser)), { merge: true });
                await setDoc(doc(db, COLECCIONES_V3.rolesPorCorreo, fbEmail.toLowerCase()), {
                  role: fallbackRole,
                  userId: uid,
                  email: fbEmail.toLowerCase(),
                  updatedAt: new Date().toISOString(),
                }, { merge: true });
              }
            } catch (err) {
              reportSyncError('erpStore:autoProvisionProfile', err);
            }
          })();
        }
      }

      if (!resolvedRawMatched) {
        const msg = 'Cuenta autenticada en Firebase Auth, pero sin perfil corporativo en Inteckno ERP. Solicite alta a TI o Talento Humano.';
        recordAuthExit(msg);
        if (auth) await signOut(auth).catch((err) => reportSyncError('erpStore', err));
        return {
          success: false,
          error: msg,
        };
      }

      const matchedUser: User = {
        ...resolvedRawMatched,
        roleLabel:
          !resolvedRawMatched.roleLabel || resolvedRawMatched.roleLabel === 'Verificando sesión...'
            ? resolvedRawMatched.role === 'admin_sistemas'
              ? 'Administrador de Sistemas & TI'
              : String(resolvedRawMatched.role || 'Colaborador Inteckno')
            : resolvedRawMatched.roleLabel,
      };

      if (matchedUser.isActive === false || matchedUser.accountStatus === 'desactivada') {
        if (auth) await signOut(auth).catch((err) => reportSyncError('erpStore', err));
        return {
          success: false,
          error: 'Esta cuenta de usuario ha sido desactivada. Comuníquese con el Administrador de Sistemas (sistemas@inteckno.com).',
        };
      }

      try {
        sessionStorage.removeItem('inteckno_last_auth_exit');
        sessionStorage.removeItem('inteckno_auth_exit_trace');
      } catch {
        // ignore storage errors
      }

      // Auto-ejecución silenciosa única de saneamiento Español V3 para admin_sistemas
      if (matchedUser.role === 'admin_sistemas' && auth?.currentUser) {
        void (async () => {
          try {
            const { doc, getDoc, setDoc } = await import('firebase/firestore');
            const { getFirebaseDb } = await import('../services/firebaseClient');
            const { COLECCIONES_V3 } = await import('../services/spanishSchemaV3');
            const db = getFirebaseDb();
            if (!db) return;
            const flagRef = doc(db, COLECCIONES_V3.configuracionErp, 'saneamiento_espanol_v3');
            const flagSnap = await getDoc(flagRef).catch(() => null);
            if (flagSnap?.exists() && flagSnap.data()?.completado === true) return;
            const token = await auth.currentUser?.getIdToken().catch(() => null);
            if (!token) return;
            const resp = await fetch('/api/v1/admin/sanitize-spanish-v3', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
              body: JSON.stringify({}),
            });
            if (resp.ok) {
              await setDoc(flagRef, { completado: true, ejecutadoEn: new Date().toISOString() }, { merge: true }).catch(() => {});
            }
          } catch {
            // non-blocking auto-sanitize
          }
        })();
      }
      const targetModule = matchedUser?.preferences?.defaultLandingModule || 'proyectos';
      setState((prev) => {
        const exists = prev.users.some((u) => u.id === matchedUser.id || u.email?.toLowerCase().trim() === fbEmail);
        const nextUsers = exists
          ? prev.users.map((u) => (u.id === matchedUser.id || u.email?.toLowerCase().trim() === fbEmail ? { ...u, ...matchedUser } : u))
          : [...prev.users, matchedUser];
        return {
          ...prev,
          users: nextUsers,
          currentUser: matchedUser,
          isAuthenticated: true,
          activeModuleId: targetModule,
        };
      });

      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(
            SESSION_KEY,
            JSON.stringify({ currentUser: matchedUser, isAuthenticated: true })
          );
        }
      } catch (err) { reportSyncError('erpStore', err); }

      recordAuditEvent({
        action: 'user_login',
        module: 'usuarios',
        performedByUserId: matchedUser.id,
        performedByName: matchedUser.name,
        targetUserId: matchedUser.id,
        targetUserName: matchedUser.name,
        details: `Inicio de sesión autenticado vía Firebase Auth (${fbEmail})`,
      }).catch((err) => reportSyncError('erpStore', err));

      return { success: true, user: matchedUser };
      } finally {
        isCompletingSessionRef.current = false;
      }
    },
    [state.users]
  );

  const authenticate = useCallback(
    async (
      emailOrUser: string,
      pass: string
    ): Promise<{ success: boolean; user?: User; error?: string; mfaRequired?: boolean; mfaResolver?: unknown }> => {
      const cleanInput = (emailOrUser || '').trim().toLowerCase();
      const cleanPass = (pass || '').trim();

      if (!cleanInput) {
        return { success: false, error: 'Por favor ingrese su usuario o correo corporativo.' };
      }
      if (!cleanPass) {
        return { success: false, error: 'Por favor ingrese su contraseña.' };
      }

      const auth = getFirebaseAuth();
      if (!auth) {
        return {
          success: false,
          error: 'Servicio Firebase Auth no disponible. Verifique la conexión a internet.',
        };
      }

      const loginEmail = resolveLoginEmail(cleanInput);
      const preMatch = state.users.find((u) => u.email?.toLowerCase().trim() === loginEmail);
      if (preMatch && (preMatch.isActive === false || preMatch.accountStatus === 'desactivada')) {
        return {
          success: false,
          error: 'Esta cuenta de usuario ha sido desactivada. Comuníquese con el Administrador de Sistemas (sistemas@inteckno.com).',
        };
      }

      try {
        const cred = await signInWithEmailAndPassword(auth, loginEmail, cleanPass);
        const fbEmail = (cred.user?.email || loginEmail).toLowerCase().trim();
        return await completeFirebaseSession(fbEmail);
      } catch (err: any) {
        const code = err?.code || '';
        if (code === 'auth/multi-factor-auth-required') {
          return {
            success: false,
            mfaRequired: true,
            mfaResolver: getMultiFactorResolver(auth, err),
            error: 'Verificación en dos pasos (MFA TOTP) requerida.',
          };
        }
        if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
          return {
            success: false,
            error: 'Credenciales inválidas. Verifique su correo corporativo y contraseña, o use "¿Olvidaste tu contraseña?".',
          };
        }
        if (code === 'auth/user-disabled') {
          return {
            success: false,
            error: 'Esta cuenta ha sido deshabilitada en Firebase Auth. Contacte a Sistemas (sistemas@inteckno.com).',
          };
        }
        if (code === 'auth/too-many-requests') {
          return {
            success: false,
            error: 'Demasiados intentos fallidos temporales. Espere unos minutos o restablezca su contraseña.',
          };
        }
        if (code === 'auth/network-request-failed') {
          return {
            success: false,
            error: 'Sin conexión de red para autenticar contra Firebase Auth.',
          };
        }
        return {
          success: false,
          error: err?.message || 'Error al validar credenciales en Firebase Auth.',
        };
      }
    },
    [resolveLoginEmail, state.users, completeFirebaseSession]
  );

  const updateUserProfile = useCallback((userId: string, data: Partial<User>) => {
    setState((prev) => {
      let targetUser: User | null = null;
      const updatedUsers = prev.users.map((u) => {
        if (u.id === userId) {
          targetUser = { ...u, ...data };
          return targetUser;
        }
        return u;
      });

      const updatedCurrent =
        prev.currentUser.id === userId ? { ...prev.currentUser, ...data } : prev.currentUser;

      try {
        if (typeof sessionStorage !== 'undefined' && prev.currentUser.id === userId) {
          sessionStorage.setItem(
            SESSION_KEY,
            JSON.stringify({ currentUser: updatedCurrent, isAuthenticated: prev.isAuthenticated })
          );
        }
      } catch (e) {}

      // Sincronizar en la nube con Cloud Firestore para que persista y se comparta entre dispositivos
      if (targetUser) {
        syncUserToCloud(targetUser).catch((err) => {
          console.warn('[CloudSync] Error sincronizando usuario:', err);
        });
      }

      // Sincronización bidireccional con Talento Humano (EmployeeRecord)
      const updatedEmployees = prev.employees.map((emp) => {
        const isMatch =
          emp.id === userId ||
          emp.userId === userId ||
          (targetUser && emp.name.toLowerCase() === (targetUser as User).name.toLowerCase());
        if (!isMatch) return emp;

        let newSalary = emp.baseSalaryCOP;
        if (data.jobPosition?.salaryRange && typeof data.jobPosition.salaryRange === 'object') {
          const mid = Math.round((data.jobPosition.salaryRange.min + data.jobPosition.salaryRange.max) / 2);
          if (mid > 0 && (!newSalary || newSalary === 0)) {
            newSalary = mid;
          }
        }

        return {
          ...emp,
          name: data.name || emp.name,
          fullName: data.name || emp.fullName,
          role: data.roleLabel || data.position || emp.role,
          position: data.roleLabel || data.position || emp.position,
          department: data.department || emp.department,
          documentId: data.nationalId || emp.documentId,
          emergencyPhone: data.emergencyContactPhone || emp.emergencyPhone,
          heightCertExpiry: data.hseqExpiresAt || emp.heightCertExpiry,
          heightCertStatus:
            data.hseqStatus === 'valid'
              ? ('vigente' as const)
              : data.hseqStatus === 'expired'
              ? ('vencido' as const)
              : emp.heightCertStatus,
          competencyIds: data.competencies || emp.competencyIds,
          baseSalaryCOP: newSalary,
        };
      });

      return {
        ...prev,
        users: updatedUsers,
        employees: updatedEmployees,
        currentUser: updatedCurrent,
      };
    });
  }, []);

  const updateUserPreferences = useCallback(
    (prefs: Partial<UserPreferences>) => {
      const activeId = state.currentUser?.id;
      if (!activeId) return;
      const currentPrefs = state.currentUser.preferences || DEFAULT_USER_PREFERENCES;
      const mergedPrefs: UserPreferences = {
        ...currentPrefs,
        ...prefs,
      };
      updateUserProfile(activeId, {
        preferences: mergedPrefs,
      });
    },
    [state.currentUser, updateUserProfile]
  );

  const resetUserPassword = useCallback(
    async (userId: string): Promise<{ success: boolean; error?: string }> => {
      const targetUser = state.users.find((u) => u.id === userId);
      if (!targetUser?.email) {
        return { success: false, error: 'El usuario seleccionado no tiene un correo corporativo válido.' };
      }

      const res = await sendFirebasePasswordReset(targetUser.email);
      if (!res.success) {
        return res;
      }

      const updatedUser: User = { ...targetUser, forcePasswordChange: true };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? updatedUser : u)),
        currentUser: prev.currentUser.id === userId ? updatedUser : prev.currentUser,
      }));

      syncUserToCloud(updatedUser).catch((err) => {
        console.warn('[CloudSync] Error marcando cambio de clave obligatorio:', err);
      });

      recordAuditEvent({
        action: 'password_reset',
        module: 'usuarios',
        performedByUserId: state.currentUser.id,
        performedByName: state.currentUser.name,
        targetUserId: targetUser.id,
        targetUserName: targetUser.name,
        details: `Envío de correo oficial de restablecimiento Firebase Auth a ${targetUser.email}`,
      }).catch((err) => reportSyncError('erpStore', err));

      return { success: true };
    },
    [state.users, state.currentUser.id, state.currentUser.name]
  );

  const changeOwnPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<{ success: boolean; error?: string }> => {
      const res = await changeCurrentFirebasePassword(currentPassword, newPassword);
      if (!res.success) return res;

      updateUserProfile(state.currentUser.id, { forcePasswordChange: false });
      recordAuditEvent({
        action: 'password_reset',
        module: 'usuarios',
        performedByUserId: state.currentUser.id,
        performedByName: state.currentUser.name,
        targetUserId: state.currentUser.id,
        targetUserName: state.currentUser.name,
        details: 'Actualización personal de contraseña en Firebase Auth mediante reautenticación',
      }).catch((err) => reportSyncError('erpStore', err));

      return { success: true };
    },
    [state.currentUser.id, state.currentUser.name, updateUserProfile]
  );

  const sendPasswordReset = useCallback(
    async (emailOrUser: string): Promise<{ success: boolean; error?: string }> => {
      const targetEmail = resolveLoginEmail(emailOrUser);
      if (!targetEmail || !targetEmail.includes('@')) {
        return { success: false, error: 'Ingrese un correo corporativo válido.' };
      }
      return sendFirebasePasswordReset(targetEmail);
    },
    [resolveLoginEmail]
  );

  const createUserAccount = useCallback((userData: Omit<User, 'id'>, tempPassword?: string): User => {
    const uniqueSuffix =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 8).toUpperCase()
        : `${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const newId = `USR-${uniqueSuffix}`;
    const initials = (userData.name || '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join('');

    const empCode = userData.employeeId || `EMP-${newId}`;
    const newUser: User = {
      ...userData,
      id: newId,
      employeeId: empCode,
      avatar: userData.avatar || initials || 'IT',
      avatarColor: userData.avatarColor || '#00668F',
      isActive: userData.isActive !== undefined ? userData.isActive : true,
      hseqStatus: userData.hseqStatus || 'valid',
      hseqExpiresAt: userData.hseqExpiresAt || '',
      canWorkHeights: userData.canWorkHeights ?? false,
      competencies: userData.competencies || ['SKILL-004'],
      competencyIds: userData.competencyIds || userData.competencies || ['SKILL-004'],
    };

    // Desmarcar explícitamente cualquier tombstone previo si el email o cédula fueron eliminados antes
    unmarkEntityAsDeletedPermanent([
      newUser.id,
      newUser.email,
      newUser.employeeId,
      newUser.nationalId,
      `EMP-${newUser.id}`,
    ]);

    const newEmpRecord = buildInitialEmployeesFromUsers([newUser])[0];

    syncUserToCloud(newUser).catch((err) => {
      console.warn('[CloudSync] Error sincronizando nuevo usuario:', err);
    });
    if (newUser.email && newUser.role) {
      syncUserRoleIndexToCloud(newUser.email, newUser.role, newUser.id, newUser.isActive !== false).catch((err) => reportSyncError('erpStore', err));
    }
    if (tempPassword && tempPassword.length >= 8 && newUser.email) {
      provisionFirebaseAuthUser(newUser.email, tempPassword).then((res) => {
        if (!res.success && res.error) {
          console.warn('[FirebaseAuth] Aviso aprovisionando cuenta:', res.error);
        }
      }).catch((err) => reportSyncError('erpStore', err));
    }

    setState((prev) => {
      // Filtrar por si ya existía algún registro con el mismo ID o email para evitar duplicados
      const cleanUsers = prev.users.filter(
        (u) => u.id !== newUser.id && u.email?.toLowerCase().trim() !== newUser.email?.toLowerCase().trim()
      );
      const nextUsers = [...cleanUsers, newUser];

      const cleanEmployees = prev.employees.filter(
        (e) =>
          e.id !== newUser.id &&
          e.userId !== newUser.id &&
          e.email?.toLowerCase().trim() !== newUser.email?.toLowerCase().trim()
      );
      const nextEmployees = [...cleanEmployees, newEmpRecord];

      const nextState = {
        ...prev,
        users: nextUsers,
        employees: nextEmployees,
      };

      return nextState;
    });

    return newUser;
  }, []);

  const deleteUserAccount = useCallback((userId: string) => {
    setState((prev) => {
      const targetUser = prev.users.find((u) => u.id === userId);
      const activeAdminsCount = prev.users.filter(
        (u) => u.role === 'admin_sistemas' && u.isActive !== false && u.accountStatus !== 'desactivada'
      ).length;
      if (targetUser?.role === 'admin_sistemas' && activeAdminsCount <= 1) {
        notify('warning', 'Acción Protegida', 'No se puede eliminar la última cuenta activa con rol Administrador de Sistemas.');
        return prev;
      }
      const targetEmail = targetUser?.email?.toLowerCase().trim();

      // Registrar tombstone permanente (ID, correo y ficha de empleado vinculada)
      markEntityAsDeletedPermanent([
        userId,
        targetEmail,
        targetUser?.employeeId,
        `EMP-${userId}`,
      ]);

      // Eliminar permanentemente de Google Cloud Firestore
      deleteUserFromCloud(userId, targetEmail).catch((err) => {
        console.warn('[CloudSync] Error eliminando usuario de Cloud Firestore:', err);
      });

      // Revocar sesiones y deshabilitar cuenta en Firebase Auth (Offboarding real)
      if (targetEmail) {
        revokeFirebaseAuthUser({ email: targetEmail, userId, disabled: true }).then((res) => {
          if (!res.success && res.error) {
            console.warn('[OffboardingAuth] No se pudo revocar usuario en Firebase Auth:', res.error);
          }
        }).catch((err) => reportSyncError('erpStore:revokeAuth', err));
      }

      const updatedUsers = prev.users.filter(
        (u) =>
          u.id !== userId &&
          (!targetEmail || u.email?.toLowerCase().trim() !== targetEmail)
      );

      const updatedEmployees = prev.employees.filter(
        (emp) =>
          emp.id !== userId &&
          emp.userId !== userId &&
          (!targetEmail || emp.email?.toLowerCase().trim() !== targetEmail)
      );

      // Sincronizar módulo HR con el empleado ya purgado
      syncModuleToCloud(
        'hr',
        {
          employees: updatedEmployees,
          novelties: prev.novelties || [],
          sstInspections: prev.sstInspections || [],
          jobPositions: prev.jobPositions || [],
          candidates: prev.candidates || [],
        },
        prev.currentUser?.id
      ).catch((err) => reportSyncError('erpStore', err));

      const updatedCurrent =
        prev.currentUser.id === userId
          ? updatedUsers[0] || prev.currentUser
          : prev.currentUser;

      return {
        ...prev,
        users: updatedUsers,
        employees: updatedEmployees,
        currentUser: updatedCurrent,
      };
    });
  }, []);

  const toggleUserStatus = useCallback((userId: string) => {
    setState((prev) => {
      let targetUser: User | null = null;
      const updatedUsers = prev.users.map((u) => {
        if (u.id === userId) {
          targetUser = { ...u, isActive: u.isActive === false ? true : false };
          return targetUser;
        }
        return u;
      });

      const updatedCurrent =
        prev.currentUser.id === userId
          ? { ...prev.currentUser, isActive: prev.currentUser.isActive === false ? true : false }
          : prev.currentUser;

      if (targetUser) {
        syncUserToCloud(targetUser).catch((err) => {
          console.warn('[CloudSync] Error sincronizando estado de usuario:', err);
        });
      }

      return {
        ...prev,
        users: updatedUsers,
        currentUser: updatedCurrent,
      };
    });
  }, []);

  const logout = useCallback(async () => {
    const actorId = state.currentUser?.id;
    const actorName = state.currentUser?.name;
    const actorEmail = state.currentUser?.email;
    if (actorId) {
      await recordAuditEvent({
        action: 'user_logout',
        module: 'usuarios',
        performedByUserId: actorId,
        performedByName: actorName,
        targetUserId: actorId,
        targetUserName: actorName,
        details: `Cierre de sesión de ${actorEmail || actorId}`,
      }).catch((err) => reportSyncError('erpStore', err));
    }
    const auth = getFirebaseAuth();
    if (auth) {
      await signOut(auth).catch((err) => reportSyncError('erpStore', err));
    }
    setState((prev) => ({ ...prev, isAuthenticated: false }));
    try {
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {}
  }, [state.currentUser?.id, state.currentUser?.name, state.currentUser?.email]);

  const CANONICAL_MODULE_MAP: Record<string, string> = {
    projects: 'proyectos',
    proyectos: 'proyectos',
    procurement: 'compras',
    compras: 'compras',
    orders: 'compras',
    'purchase-orders': 'compras',
    timesheet: 'registro-horas',
    'registro-horas': 'registro-horas',
    timesheets: 'registro-horas',
    horas: 'registro-horas',
    billing: 'contabilidad',
    contabilidad: 'contabilidad',
    facturacion: 'contabilidad',
    invoices: 'contabilidad',
    commercial: 'crm',
    comercial: 'crm',
    crm: 'crm',
    pipeline: 'crm',
    contactos: 'contactos',
    contacts: 'contactos',
    clientes: 'contactos',
    inventory: 'inventario',
    inventario: 'inventario',
    almacen: 'inventario',
    bodega: 'inventario',
    stock: 'inventario',
    'codigo-barras': 'inventario',
    barcode: 'inventario',
    requisitions: 'requisiciones',
    requisiciones: 'requisiciones',
    solped: 'requisiciones',
    hr: 'empleados',
    empleados: 'empleados',
    'talento-humano': 'empleados',
    vacaciones: 'vacaciones',
    vacations: 'vacaciones',
    nomina: 'nomina',
    payroll: 'nomina',
    expenses: 'gastos',
    gastos: 'gastos',
    viaticos: 'gastos',
    'caja-menor': 'gastos',
    dashboard: 'tableros',
    tableros: 'tableros',
    kpis: 'tableros',
    indicadores: 'tableros',
    international: 'calculadora-precios',
    'calculadora-precios': 'calculadora-precios',
    calculator: 'calculadora-precios',
    calculadora: 'calculadora-precios',
    'radar-oportunidades': 'radar-oportunidades',
    radar: 'radar-oportunidades',
    licitaciones: 'radar-oportunidades',
    documents: 'documentos',
    documentos: 'documentos',
    archivos: 'documentos',
    chat: 'conversaciones',
    conversaciones: 'conversaciones',
    mensajes: 'conversaciones',
    calendar: 'calendario',
    calendario: 'calendario',
    tasks: 'actividades',
    actividades: 'actividades',
    todos: 'actividades',
    positions: 'cargos',
    cargos: 'cargos',
    profile: 'perfil',
    perfil: 'perfil',
    users: 'usuarios-ti',
    usuarios: 'usuarios-ti',
    'usuarios-ti': 'usuarios-ti',
    sst: 'encuestas',
    'hseq-gate': 'encuestas',
    hseq: 'encuestas',
    encuestas: 'encuestas',
    operaciones: 'proyectos',
    operations: 'proyectos',
    gantt: 'planeacion',
    planeacion: 'planeacion',
    planning: 'planeacion',
    wbs: 'planeacion',
    'firma-electronica': 'firma-electronica',
    acts: 'firma-electronica',
    actas: 'firma-electronica',
    signatures: 'firma-electronica',
  };

  const navigateWithContext = useCallback((targetModule: string, action: string, data?: any) => {
    const canonical = CANONICAL_MODULE_MAP[targetModule.toLowerCase()] || targetModule;
    setState((prev) => ({
      ...prev,
      activeModuleId: canonical,
      navigationContext: {
        targetModule: canonical,
        action,
        data,
        timestamp: Date.now(),
      },
    }));
  }, []);

  const clearNavigationContext = useCallback(() => {
    setState((prev) => ({
      ...prev,
      navigationContext: null,
    }));
  }, []);

  const setActiveModule = useCallback((moduleId: string) => {
    const canonical = CANONICAL_MODULE_MAP[moduleId.toLowerCase()] || moduleId;
    setState((prev) => ({ ...prev, activeModuleId: canonical }));
  }, []);

  const deleteProduct = useCallback(
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      const target = state.products.find((p) => p.id === id);
      if (target && state.currentUser) {
        undoRedoService.recordAction({
          userId: state.currentUser.id,
          userName: state.currentUser.name,
          actionType: 'delete',
          collection: 'products',
          entityName: `Artículo ${target.sku || target.name}`,
          description: `Eliminación del artículo ${target.sku}: ${target.name}`,
          previousData: target,
        });
      }
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      deleteProductFromCloud(id).catch((err) => reportSyncError('erpStore', err));
      notify('info', 'Artículo Eliminado', 'El artículo ha sido retirado del inventario.');
    },
    [state.products, state.currentUser, notify]
  );


  const recordInventoryAuditLog = useCallback(
    async (logData: Omit<InventoryAuditLog, 'id' | 'timestamp'>): Promise<InventoryAuditLog> => {
      const newLog: InventoryAuditLog = {
        ...logData,
        id: `LOG-AUD-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
        timestamp: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        inventoryAuditLogs: [newLog, ...prev.inventoryAuditLogs],
      }));

      // Registrar también en auditoría transversal del ERP
      recordKardexEntryCloud(newLog).catch((err) => reportSyncError('erpStore', err));

      recordAuditEvent({
        action: 'stock_adjusted',
        module: 'inventario',
        performedByUserId: logData.userId || state.currentUser?.id || 'USR-001',
        performedByName: logData.userName || state.currentUser?.name || 'Almacén ITK',
        targetEntityId: logData.productSku,
        details: `${logData.reason} | Origen: ${logData.source} | Stock: ${logData.previousStock} -> ${logData.newStock} (Δ ${logData.delta > 0 ? '+' : ''}${logData.delta}).`,
        previousValue: `${logData.previousStock} uds`,
        newValue: `${logData.newStock} uds`,
      }).catch((err) => reportSyncError('erpStore', err));

      return newLog;
    },
    [state.currentUser]
  );


  const createProduct = useCallback(
    async (productData: Omit<Product, 'id'>) => {
      const newProd: Product = {
        ...productData,
        id: (productData as any).id || `PROD-${Date.now()}`,
      };
      const cleanNewProd = JSON.parse(JSON.stringify(newProd));
      try {
        await syncSingleProductToCloud(cleanNewProd);
        setState((prev) => ({
          ...prev,
          products: [cleanNewProd, ...prev.products.filter((p) => p.id !== cleanNewProd.id)],
        }));
        notify('success', 'Repuesto Registrado', `${newProd.sku}: ${newProd.name} agregado a bodega.`);
      } catch (err: any) {
        reportSyncError('erpStore', err);
        notify('urgent', 'Error al guardar en Firestore', err?.message || 'Permisos o conexión');
        throw err;
      }
    },
    [notify]
  );

  const updateProduct = useCallback(
    (id: string, data: Partial<Product>) => {
      setState((prev) => {
        const updated = prev.products.map((p) => {
          if (p.id === id) {
            const merged = JSON.parse(JSON.stringify({ ...p, ...data }));
            syncSingleProductToCloud(merged).catch((err) => reportSyncError('erpStore', err));
            return merged;
          }
          return p;
        });
        return {
          ...prev,
          products: updated,
        };
      });
    },
    []
  );

  const setAllProducts = useCallback((newProducts: Product[]) => {
    setState((prev) => ({
      ...prev,
      products: newProducts,
    }));
  }, []);

  const clearInventory = useCallback(async () => {
    const toDelete = [...state.products];
    setState((prev) => ({
      ...prev,
      products: [],
    }));
    await Promise.all(toDelete.map((p) => deleteProductFromCloud(p.id)));
    try {
      localStorage.removeItem('itk_excel_online_inventory_cache');
      localStorage.removeItem('itk_excel_online_salidas_cache');
      localStorage.removeItem('itk_excel_online_entradas_cache');
    } catch (e) {}
    notify('info', 'Inventario Vaciado', 'Se han eliminado todos los artículos del inventario.');
  }, [state.products, notify]);

  const adjustProductStock = useCallback(
    (productId: string, delta: number, reason: string = 'Ajuste de existencias', projectCode?: string, source: InventoryAuditLog['source'] = 'erp_web') => {
      const targetProd = state.products.find((p) => p.id === productId);
      if (!targetProd) return;
      const prevStock = targetProd.realStock;
      const newStock = Math.max(0, prevStock + delta);

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id === productId) {
            return {
              ...p,
              realStock: newStock,
              availableStock: Math.max(0, newStock - p.reservedStock),
            };
          }
          return p;
        }),
      }));

      // Huella Digital Inmutable
      recordInventoryAuditLog({
        productId: targetProd.id,
        productSku: targetProd.sku,
        productName: targetProd.name,
        userId: state.currentUser?.id || 'USR-001',
        userName: state.currentUser?.name || 'Almacén ITK',
        userEmail: state.currentUser?.email || 'almacen@inteckno.com',
        source,
        previousStock: prevStock,
        newStock,
        delta,
        reason,
        projectCode,
      });
      // Nota de Cuota: atomicStockTransaction actualiza el SKU y el Kardex en Cloud de forma transaccional sin duplicar escrituras

      // Ejecutar transacción atómica de stock en Cloud Firestore
      atomicStockTransaction(targetProd.id, delta, {
        productId: targetProd.id,
        productSku: targetProd.sku,
        productName: targetProd.name,
        userId: state.currentUser?.id || 'USR-001',
        userName: state.currentUser?.name || 'Almacén ITK',
        userEmail: state.currentUser?.email || 'almacen@inteckno.com',
        source,
        previousStock: prevStock,
        newStock,
        delta,
        reason,
        projectCode,
        movementType: delta > 0 ? 'ENTRADA' : 'SALIDA',
        unitCostCOP: targetProd.costPriceCOP || 0,
        totalCostCOP: Math.abs(delta) * (targetProd.costPriceCOP || 0),
      }).catch((err) => reportSyncError('erpStore', err));

      // Sincronización transparente con Microsoft Excel Online
      syncProductChangeToExcelOnline(targetProd.sku, newStock).catch((err) => reportSyncError('erpStore', err));

      notify('info', 'Stock Modificado', `Inventario ajustado en ${delta > 0 ? '+' : ''}${delta} unidades.`);
    },
    [state.products, state.currentUser, recordInventoryAuditLog, notify]
  );


  const updateProductStockDirect = useCallback(
    (productId: string, newStock: number, reason: string = 'Ajuste de existencias', projectCode?: string, source: InventoryAuditLog['source'] = 'erp_web') => {
      const sanitizedStock = Math.max(0, Number(newStock) || 0);
      const targetProd = state.products.find((p) => p.id === productId);
      const previousStock = targetProd?.realStock || 0;
      const delta = sanitizedStock - previousStock;

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id === productId) {
            return {
              ...p,
              realStock: sanitizedStock,
              availableStock: Math.max(0, sanitizedStock - p.reservedStock),
            };
          }
          return p;
        }),
      }));

      if (targetProd && delta !== 0) {
        recordInventoryAuditLog({
          productId: targetProd.id,
          productSku: targetProd.sku,
          productName: targetProd.name,
          userId: state.currentUser?.id || 'USR-001',
          userName: state.currentUser?.name || 'Almacén ITK (Pistola Láser/Cámara)',
          userEmail: state.currentUser?.email || 'almacen@inteckno.com',
          source,
          previousStock,
          newStock: sanitizedStock,
          delta,
          reason,
          projectCode,
        });
        syncProductChangeToExcelOnline(targetProd.sku, sanitizedStock).catch((err) => reportSyncError('erpStore', err));
      }
    },
    [state.products, state.currentUser, recordInventoryAuditLog]
  );

  // --------------------------------------------------------------------------
  // REMISIONES DE SALIDA, CUSTODIA EN CAMPO Y REINGRESO DE MATERIALES
  // --------------------------------------------------------------------------

  const triggerChatToast = useCallback(
    (toastData: Omit<ChatNotificationToast, 'id' | 'timestamp'>) => {
      const toast: ChatNotificationToast = {
        ...toastData,
        id: `toast-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        timestamp: 'Ahora',
      };
      setState((prev) => ({
        ...prev,
        activeChatToast: toast,
      }));
      playNotificationSound();
    },
    []
  );

  const dismissChatToast = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeChatToast: null,
    }));
  }, []);


  const triggerCalendarReminderToast = useCallback((toast: CalendarReminderToast) => {
    playNotificationSound();
    setState((prev) => ({
      ...prev,
      activeCalendarToast: toast,
    }));
  }, []);

  const dismissCalendarReminderToast = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeCalendarToast: null,
    }));
  }, []);

  const executeUndo = useCallback((): { success: boolean; message: string } => {
    if (!state.currentUser?.id) {
      return { success: false, message: 'Usuario no autenticado.' };
    }
    const action = undoRedoService.popUndo(state.currentUser.id);
    if (!action) {
      return { success: false, message: 'No hay acciones previas para deshacer.' };
    }

    setState((prev) => {
      switch (action.collection) {
        case 'requisitions': {
          if (action.actionType === 'create') {
            return { ...prev, requisitions: prev.requisitions.filter((r) => r.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, requisitions: [action.previousData, ...prev.requisitions] };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              requisitions: prev.requisitions.map((r) => (r.id === action.previousData.id ? action.previousData : r)),
            };
          }
          break;
        }
        case 'purchaseOrders': {
          if (action.actionType === 'create') {
            return { ...prev, purchaseOrders: prev.purchaseOrders.filter((po) => po.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, purchaseOrders: [action.previousData, ...prev.purchaseOrders] };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              purchaseOrders: prev.purchaseOrders.map((po) => (po.id === action.previousData.id ? action.previousData : po)),
            };
          }
          break;
        }
        case 'expenses': {
          if (action.actionType === 'create') {
            return { ...prev, expenses: prev.expenses.filter((e) => e.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, expenses: [action.previousData, ...prev.expenses] };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              expenses: prev.expenses.map((e) => (e.id === action.previousData.id ? action.previousData : e)),
            };
          }
          break;
        }
        case 'timesheets': {
          if (action.actionType === 'create') {
            return { ...prev, timesheets: prev.timesheets.filter((t) => t.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, timesheets: [action.previousData, ...prev.timesheets] };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              timesheets: prev.timesheets.map((t) => (t.id === action.previousData.id ? action.previousData : t)),
            };
          }
          break;
        }
        case 'projects': {
          if (action.actionType === 'create') {
            return {
              ...prev,
              projects: prev.projects.filter((p) => p.id !== action.newData.id),
              tasks: prev.tasks.filter((t) => t.projectId !== action.newData.id),
            };
          } else if (action.actionType === 'delete') {
            return { ...prev, projects: [action.previousData, ...prev.projects] };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              projects: prev.projects.map((p) => (p.id === action.previousData.id ? action.previousData : p)),
            };
          }
          break;
        }
        case 'todos': {
          if (action.actionType === 'create') {
            return { ...prev, todos: prev.todos.filter((t) => t.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, todos: prev.todos.filter((t) => t.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              todos: prev.todos.map((t) => (t.id === action.previousData.id ? action.previousData : t)),
            };
          }
          break;
        }
        case 'documents': {
          if (action.actionType === 'create') {
            return { ...prev, documents: prev.documents.filter((d) => d.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, documents: prev.documents.filter((d) => d.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              documents: prev.documents.map((d) => (d.id === action.previousData.id ? action.previousData : d)),
            };
          }
          break;
        }
        case 'products': {
          if (action.actionType === 'create') {
            return { ...prev, products: prev.products.filter((p) => p.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, products: prev.products.filter((p) => p.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              products: prev.products.map((p) => (p.id === action.previousData.id ? action.previousData : p)),
            };
          }
          break;
        }
        case 'opportunities': {
          if (action.actionType === 'create') {
            return { ...prev, opportunities: prev.opportunities.filter((o) => o.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, opportunities: prev.opportunities.filter((o) => o.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              opportunities: prev.opportunities.map((o) => (o.id === action.previousData.id ? action.previousData : o)),
            };
          }
          break;
        }
        case 'contacts': {
          if (action.actionType === 'create') {
            return { ...prev, contacts: prev.contacts.filter((c) => c.id !== action.newData.id) };
          } else if (action.actionType === 'delete') {
            return { ...prev, contacts: prev.contacts.filter((c) => c.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              contacts: prev.contacts.map((c) => (c.id === action.previousData.id ? action.previousData : c)),
            };
          }
          break;
        }
        case 'notifications': {
          if (action.actionType === 'delete') {
            const restored = Array.isArray(action.previousData) ? action.previousData : [action.previousData];
            return {
              ...prev,
              notifications: [...restored, ...prev.notifications],
            };
          } else if (action.actionType === 'create') {
            return {
              ...prev,
              notifications: prev.notifications.filter((n) => n.id !== action.newData.id),
            };
          }
          break;
        }
        default:
          return prev;
      }
      return prev;
    });

    const msg = `Se deshizo: ${action.description}`;
    notify('info', 'Acción Deshecha', msg);
    return { success: true, message: msg };
  }, [state.currentUser?.id, notify]);

  const executeRedo = useCallback((): { success: boolean; message: string } => {
    if (!state.currentUser?.id) {
      return { success: false, message: 'Usuario no autenticado.' };
    }
    const action = undoRedoService.popRedo(state.currentUser.id);
    if (!action) {
      return { success: false, message: 'No hay acciones para rehacer.' };
    }

    setState((prev) => {
      switch (action.collection) {
        case 'requisitions': {
          if (action.actionType === 'create') {
            return { ...prev, requisitions: [action.newData, ...prev.requisitions] };
          } else if (action.actionType === 'delete') {
            return { ...prev, requisitions: prev.requisitions.filter((r) => r.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              requisitions: prev.requisitions.map((r) => (r.id === action.newData.id ? action.newData : r)),
            };
          }
          break;
        }
        case 'purchaseOrders': {
          if (action.actionType === 'create') {
            return { ...prev, purchaseOrders: [action.newData, ...prev.purchaseOrders] };
          } else if (action.actionType === 'delete') {
            return { ...prev, purchaseOrders: prev.purchaseOrders.filter((po) => po.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              purchaseOrders: prev.purchaseOrders.map((po) => (po.id === action.newData.id ? action.newData : po)),
            };
          }
          break;
        }
        case 'expenses': {
          if (action.actionType === 'create') {
            return { ...prev, expenses: [action.newData, ...prev.expenses] };
          } else if (action.actionType === 'delete') {
            return { ...prev, expenses: prev.expenses.filter((e) => e.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              expenses: prev.expenses.map((e) => (e.id === action.newData.id ? action.newData : e)),
            };
          }
          break;
        }
        case 'timesheets': {
          if (action.actionType === 'create') {
            return { ...prev, timesheets: [action.newData, ...prev.timesheets] };
          } else if (action.actionType === 'delete') {
            return { ...prev, timesheets: prev.timesheets.filter((t) => t.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              timesheets: prev.timesheets.map((t) => (t.id === action.newData.id ? action.newData : t)),
            };
          }
          break;
        }
        case 'projects': {
          if (action.actionType === 'create') {
            return { ...prev, projects: [action.newData, ...prev.projects] };
          } else if (action.actionType === 'delete') {
            return {
              ...prev,
              projects: prev.projects.filter((p) => p.id !== action.previousData.id),
              tasks: prev.tasks.filter((t) => t.projectId !== action.previousData.id),
            };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              projects: prev.projects.map((p) => (p.id === action.newData.id ? action.newData : p)),
            };
          }
          break;
        }
        case 'todos': {
          if (action.actionType === 'create') {
            return { ...prev, todos: [action.newData, ...prev.todos] };
          } else if (action.actionType === 'delete') {
            return { ...prev, todos: prev.todos.filter((t) => t.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              todos: prev.todos.map((t) => (t.id === action.newData.id ? action.newData : t)),
            };
          }
          break;
        }
        case 'documents': {
          if (action.actionType === 'create') {
            return { ...prev, documents: [action.newData, ...prev.documents] };
          } else if (action.actionType === 'delete') {
            return { ...prev, documents: prev.documents.filter((d) => d.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              documents: prev.documents.map((d) => (d.id === action.newData.id ? action.newData : d)),
            };
          }
          break;
        }
        case 'products': {
          if (action.actionType === 'create') {
            return { ...prev, products: [action.newData, ...prev.products] };
          } else if (action.actionType === 'delete') {
            return { ...prev, products: prev.products.filter((p) => p.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              products: prev.products.map((p) => (p.id === action.newData.id ? action.newData : p)),
            };
          }
          break;
        }
        case 'opportunities': {
          if (action.actionType === 'create') {
            return { ...prev, opportunities: [action.newData, ...prev.opportunities] };
          } else if (action.actionType === 'delete') {
            return { ...prev, opportunities: prev.opportunities.filter((o) => o.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              opportunities: prev.opportunities.map((o) => (o.id === action.newData.id ? action.newData : o)),
            };
          }
          break;
        }
        case 'contacts': {
          if (action.actionType === 'create') {
            return { ...prev, contacts: [action.newData, ...prev.contacts] };
          } else if (action.actionType === 'delete') {
            return { ...prev, contacts: prev.contacts.filter((c) => c.id !== action.previousData.id) };
          } else if (action.actionType === 'update') {
            return {
              ...prev,
              contacts: prev.contacts.map((c) => (c.id === action.newData.id ? action.newData : c)),
            };
          }
          break;
        }
        case 'notifications': {
          if (action.actionType === 'delete') {
            const removedIds = Array.isArray(action.previousData)
              ? action.previousData.map((n: any) => n.id)
              : [action.previousData?.id];
            return {
              ...prev,
              notifications: prev.notifications.filter((n) => !removedIds.includes(n.id)),
            };
          } else if (action.actionType === 'create') {
            return {
              ...prev,
              notifications: [action.newData, ...prev.notifications],
            };
          }
          break;
        }
        default:
          return prev;
      }
      return prev;
    });

    const msg = `Se rehizo: ${action.description}`;
    notify('info', 'Acción Rehecha', msg);
    return { success: true, message: msg };
  }, [state.currentUser?.id, notify]);

  const stateRef = useRef(state);
  stateRef.current = state;

  const sliceDeps: ErpSliceDeps = useMemo(
    () => ({
      getState: () => stateRef.current,
      setState,
      notify,
      isCloudLoaded: () => isCloudLoadedRef.current,
      recordInventoryAuditLog,
      triggerChatToast,
      markDeletedChatId: (id: string) => {
        deletedChatIdsRef.current.add(id);
      },
    }),
    [notify, recordInventoryAuditLog, triggerChatToast]
  );

  const domainActions = useMemo(
    () => ({
      ...createProjectsActions(sliceDeps),
      ...createProcurementActions(sliceDeps),
      ...createOperationsActions(sliceDeps),
      ...createHrActions(sliceDeps),
      ...createCommercialActions(sliceDeps),
      ...createProductivityActions(sliceDeps),
    }),
    [sliceDeps]
  );

  // ESCUCHADOR DE TIEMPO REAL ENTRE PESTAÑAS Y VENTANAS ABIERTAS (BroadcastChannel)
  useEffect(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const bc = new BroadcastChannel(ERP_BROADCAST_CHANNEL);
    bc.onmessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || !data.type) return;

      if (data.type === 'CHAT_MESSAGE_NEW' && data.message) {
        const incomingMsg = data.message as ChatMessage;
        let isTrulyNew = false;
        setState((prev) => {
          if (prev.chatMessages.some((m) => m.id === incomingMsg.id)) return prev;
          isTrulyNew = true;
          return { ...prev, chatMessages: [...prev.chatMessages, incomingMsg] };
        });

        const cur = stateRef.current;
        if (isTrulyNew && incomingMsg.senderId !== cur.currentUser.id) {
          const targetGroup = cur.chatGroups.find((g) => g.id === incomingMsg.channel);
          const channelLabel = targetGroup
            ? targetGroup.name
            : incomingMsg.channel === 'general'
            ? 'Chat General'
            : 'Mensaje Directo';
          if (cur.currentUser?.preferences?.soundEnabled !== false) playNotificationChime();
          if (cur.currentUser?.preferences?.toastsEnabled !== false) {
            triggerChatToast({
              channelId: incomingMsg.channel,
              channelName: channelLabel,
              senderName: incomingMsg.senderName,
              senderRole: incomingMsg.senderRole,
              senderAvatar: incomingMsg.senderName?.slice(0, 2).toUpperCase() || 'IT',
              avatarColor: (incomingMsg as any).senderColor || '#00668F',
              text: incomingMsg.text || '📎 Archivo adjunto',
            });
          }
          if (cur.activeModuleId === 'conversaciones' && normalizeChannelId(cur.activeChatChannelId) === incomingMsg.channel) {
            domainActions.markChatAsRead(incomingMsg.channel, cur.currentUser.id);
          }
        }
      } else if (data.type === 'CHAT_MARK_READ') {
        setState((prev) => ({
          ...prev,
          chatMessages: prev.chatMessages.map((m) => {
            if (m.channel === data.channelId || normalizeChannelId(m.channel) === data.channelId) {
              const currentRead = m.readBy || [m.senderId];
              if (!currentRead.includes(data.userId)) return { ...m, readBy: [...currentRead, data.userId] };
            }
            return m;
          }),
        }));
      } else if (data.type === 'CHAT_MARK_ALL_READ') {
        setState((prev) => ({
          ...prev,
          chatMessages: prev.chatMessages.map((m) => {
            if (m.senderId !== data.userId) {
              const currentRead = m.readBy || [m.senderId];
              if (!currentRead.includes(data.userId)) return { ...m, readBy: [...currentRead, data.userId] };
            }
            return m;
          }),
        }));
      } else if (data.type === 'CHAT_GROUP_CREATED') {
        setState((prev) =>
          prev.chatGroups.some((g) => g.id === data.group.id)
            ? prev
            : { ...prev, chatGroups: [data.group, ...prev.chatGroups] }
        );
      } else if (data.type === 'CHAT_GROUP_DELETED' && data.groupId) {
        markEntityAsDeletedPermanent([data.groupId]);
        setState((prev) => ({
          ...prev,
          chatGroups: prev.chatGroups.filter((g) => g.id !== data.groupId),
          chatMessages: prev.chatMessages.filter((m) => m.channel !== data.groupId),
        }));
      } else if (data.type === 'CHAT_MESSAGE_DELETED') {
        deletedChatIdsRef.current.add(data.messageId);
        setState((prev) => ({ ...prev, chatMessages: prev.chatMessages.filter((m) => m.id !== data.messageId) }));
      } else if (data.type === 'CHAT_MESSAGE_UPDATED') {
        setState((prev) => ({
          ...prev,
          chatMessages: prev.chatMessages.map((m) => (m.id === data.message.id ? { ...m, ...data.message } : m)),
        }));
      }
    };
    return () => bc.close();
  }, [domainActions, triggerChatToast]);

  // Reconciliación reactiva automática de canales de proyectos huérfanos o duplicados
  useEffect(() => {
    const cleaned = sanitizeAndFilterChatGroups(state.chatGroups, state.projects, true);
    if (cleaned.length !== state.chatGroups.length) {
      setState((prev) => {
        const nextCleaned = sanitizeAndFilterChatGroups(prev.chatGroups, prev.projects, true);
        if (nextCleaned.length === prev.chatGroups.length) return prev;
        if (isCloudLoadedRef.current) {
          syncModuleToCloud(
            'productivity',
            { todos: prev.todos, calendarEvents: prev.calendarEvents, documents: prev.documents, chatGroups: nextCleaned },
            prev.currentUser?.id
          ).catch((err) => reportSyncError('erpStore', err));
        }
        return { ...prev, chatGroups: nextCleaned };
      });
    }
  }, [state.chatGroups, state.projects]);

  const resolvedCurrentUser = useMemo(() => {
    const curr = state.currentUser;
    if (!curr) return curr;
    const empMatch = (state.employees || []).find(
      (emp) =>
        (curr.employeeId && emp.id === curr.employeeId) ||
        ((curr as any).colaboradorId && emp.id === (curr as any).colaboradorId) ||
        (curr.id && (emp.userId === curr.id || (emp as any).usuarioAuthUid === curr.id)) ||
        (curr.email && emp.email && emp.email.toLowerCase().trim() === curr.email.toLowerCase().trim()) ||
        (curr.nationalId && (emp.documentId === curr.nationalId || (emp as any).cedula === curr.nationalId))
    );
    if (!empMatch) return curr;
    return mergeUsuarioYColaborador(curr, colaboradorFromFirestore(empMatch.id, empMatch as any));
  }, [state.currentUser, state.employees]);

  return (
    <ErpContext.Provider
      value={{
        ...state,
        currentUser: resolvedCurrentUser,
        ...domainActions,
        logout,
        authenticate,
        completeMfaSignIn: completeFirebaseSession,
        updateUserProfile,
        updateUserPreferences,
        resetUserPassword,
        changeOwnPassword,
        sendPasswordReset,
        createUserAccount,
        deleteUserAccount,
        toggleUserStatus,
        setActiveModule,
        navigateWithContext,
        clearNavigationContext,
        notify,
        dismissNotification,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        deleteProduct,
        createProduct,
        updateProduct,
        setAllProducts,
        clearInventory,
        adjustProductStock,
        updateProductStockDirect,
        recordInventoryAuditLog,
        triggerChatToast,
        dismissChatToast,
        triggerCalendarReminderToast,
        dismissCalendarReminderToast,

        canUndo,
        canRedo,
        getLastUndoAction,
        getNextRedoAction,
        executeUndo,
        executeRedo,
      }}
    >
      {children}
    </ErpContext.Provider>
  );
};

export const useErp = () => {
  const context = useContext(ErpContext);
  if (!context) {
    throw new Error('useErp debe usarse dentro de un ErpProvider');
  }
  return context;
};
