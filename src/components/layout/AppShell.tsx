import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Bell,
  LogOut,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ArrowLeft,
  Filter,
  Shield,
  Layers,
  Sparkles,
  X,
  MessageSquare,
  Calendar as CalendarIcon,
  Video,
  Clock,
  ExternalLink,
  ArrowRight,
  Settings,
  Menu,
  LayoutDashboard,
  FolderKanban,
  Receipt,
  DollarSign,
  Smartphone,
  Edit3,
  Undo2,
  Redo2,
} from 'lucide-react';
import { useErp, normalizeChannelId } from '../../core/storage/erpStore';
import { SpotlightModal } from '../ui/SpotlightModal';
import { UniversalModuleConfigModal } from '../common/UniversalModuleConfigModal';
import { UserLoginAlertsModal } from '../common/UserLoginAlertsModal';
import { UndoRedoConfirmModal } from '../common/UndoRedoConfirmModal';
import { FirestoreSyncPill } from '../common/FirestoreSyncPill';
import { UserUndoAction } from '../../core/services/undoRedoService';
import { getUserAccessibleAreas, ALL_AREAS, MODULE_ICONS, getUserAccessibleHubs, getHubForModule, getEffectiveModulePermission, useRbacSync, SYSTEM_HUBS, SystemHub } from '../../core/auth/rbac';
import { AreaId } from '../../types';
import { LucianaFloatingWidget } from '../ai/LucianaFloatingWidget';
import { getStoredTRM, isUsingFallbackTRM, formatTRM, fetchLiveTRM, fetchTRMWithLucianaWeb, setCustomTRM, getTRMDetails } from '../../core/services/trmService';
import { computeUserPendingActions } from '../../utils/userActionsUtils';

interface AppShellProps {
  children: React.ReactNode;
  activeTitle: string;
  activeSubtitle?: string;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  activeTitle,
  activeSubtitle,
}) => {
  const {
    currentUser,
    logout,
    activeModuleId,
    setActiveModule,
    navigateWithContext,
    notifications,
    dismissNotification,
    products,
    requisitions,
    purchaseOrders,
    expenses,
    milestones,
    todos,
    chatMessages,
    chatGroups,
    activeChatToast,
    dismissChatToast,
    activeCalendarToast,
    dismissCalendarReminderToast,
    setActiveChatChannel,
    markChatAsRead,
    updateUserPreferences,
    canUndo,
    canRedo,
    getLastUndoAction,
    getNextRedoAction,
    executeUndo,
    executeRedo,
  } = useErp();

  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
  const [isNotifDropdownOpen, setIsNotifDropdownOpen] = useState(false);
  const notifDropdownRef = useRef<HTMLDivElement>(null);
  const [isModuleConfigOpen, setIsModuleConfigOpen] = useState(false);
  const [customModuleConfigId, setCustomModuleConfigId] = useState<string | null>(null);
  const [isUserAlertsModalOpen, setIsUserAlertsModalOpen] = useState(false);
  const lastNotifiedUserRef = useRef<string | null>(null);

  // Estados de Deshacer / Rehacer Aislado por Usuario
  const [isUndoModalOpen, setIsUndoModalOpen] = useState(false);
  const [undoModalMode, setUndoModalMode] = useState<'undo' | 'redo'>('undo');
  const [undoModalAction, setUndoModalAction] = useState<UserUndoAction | null>(null);

  const handleOpenUndo = () => {
    const action = getLastUndoAction();
    if (action) {
      setUndoModalAction(action);
      setUndoModalMode('undo');
      setIsUndoModalOpen(true);
    }
  };

  const handleOpenRedo = () => {
    const action = getNextRedoAction();
    if (action) {
      setUndoModalAction(action);
      setUndoModalMode('redo');
      setIsUndoModalOpen(true);
    }
  };

  const handleConfirmUndoRedo = () => {
    if (undoModalMode === 'undo') {
      executeUndo();
    } else {
      executeRedo();
    }
    setIsUndoModalOpen(false);
  };

  const [selectedAreaFilter, setSelectedAreaFilter] = useState<string>('all');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [isAreaDropdownOpen, setIsAreaDropdownOpen] = useState(false);
  const areaDropdownRef = useRef<HTMLDivElement>(null);

  // Módulos que requieren visualización y refresco de TRM
  const showTrmBadge = useMemo(() => {
    const MODULES_WITH_TRM = [
      'procurement',
      'compras',
      'inventory',
      'inventario',
      'billing',
      'facturacion',
      'expenses',
      'gastos',
      'projects',
      'proyectos',
      'commercial',
      'comercial',
      'international',
      'internacional',
    ];
    return MODULES_WITH_TRM.includes(activeModuleId);
  }, [activeModuleId]);

  // Mostrar automáticamente el pop-up grande de notificaciones al iniciar sesión o cambiar de usuario
  useEffect(() => {
    if (currentUser?.id && lastNotifiedUserRef.current !== currentUser.id) {
      lastNotifiedUserRef.current = currentUser.id;
      setIsUserAlertsModalOpen(true);
    }
  }, [currentUser?.id]);

  // Disparo confiable único de saneamiento a Español V3 para admin_sistemas con toast de confirmación
  useEffect(() => {
    if (currentUser?.role !== 'admin_sistemas') return;
    let cancelled = false;
    void (async () => {
      try {
        const { doc, getDoc, setDoc } = await import('firebase/firestore');
        const { getFirebaseAuth, getFirebaseDb } = await import('../../core/services/firebaseClient');
        const { COLECCIONES_V3 } = await import('../../core/services/spanishSchemaV3');
        const db = getFirebaseDb();
        const fbUser = getFirebaseAuth()?.currentUser;
        if (!db || !fbUser) return;
        const flagRef = doc(db, COLECCIONES_V3.configuracionErp, 'purga_crm_catalogos_v3');
        const flagSnap = await getDoc(flagRef).catch(() => null);
        if (flagSnap?.exists() && flagSnap.data()?.completado === true) return;
        const token = await fbUser.getIdToken(true);
        const resp = await fetch('/api/v1/admin/sanitize-spanish-v3', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({}),
        });
        const data = await resp.json().catch(() => ({ ok: false }));
        if (cancelled) return;
        if (resp.ok && data.ok) {
          await setDoc(flagRef, { completado: true, compactado: true, ejecutadoEn: new Date().toISOString() }, { merge: true }).catch(() => {});
          console.info(`[SanitizeV3] Firestore saneado a Español V3: ${data.deletedCollections || 0} colecciones legacy eliminadas.`);
        } else {
          console.warn('[SanitizeV3] Error:', data.error || `HTTP ${resp.status}`);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.warn('[SanitizeV3] Error:', err?.message || 'No se pudo ejecutar sanitize-spanish-v3.');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentUser?.role]);

  const handleNavigateFromAlert = (moduleId: string, actionType?: string, payload?: any) => {
    setIsUserAlertsModalOpen(false);
    if (actionType === 'open_requisition' && payload?.req) {
      navigateWithContext(moduleId, 'open_requisition', { req: payload.req });
    } else if (actionType === 'open_po_receipt' && payload?.po) {
      navigateWithContext(moduleId, 'open_po_receipt', { po: payload.po });
    } else {
      setActiveModule(moduleId);
    }
  };

  // TRM Oficial en Vivo (Colombia - Superfinanciera) para todo el ERP
  const [trmRate, setTrmRate] = useState<number>(() => getStoredTRM());
  const [isRefreshingTrm, setIsRefreshingTrm] = useState(false);
  const [isTrmModalOpen, setIsTrmModalOpen] = useState(false);
  const [customTrmInput, setCustomTrmInput] = useState<string>('');

  useEffect(() => {
    // Sincronizar en vivo al cargar
    fetchLiveTRM().then((rate) => setTrmRate(rate)).catch(() => {});

    const handleTrmUpdate = (e: any) => {
      if (e.detail?.rate) setTrmRate(e.detail.rate);
    };
    window.addEventListener('inteckno_trm_updated', handleTrmUpdate);
    return () => window.removeEventListener('inteckno_trm_updated', handleTrmUpdate);
  }, []);

  const handleRefreshTrm = async () => {
    setIsRefreshingTrm(true);
    try {
      const live = await fetchLiveTRM(true);
      setTrmRate(live);
    } finally {
      setIsRefreshingTrm(false);
    }
  };

  const handleSaveCustomTrm = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(customTrmInput.replace(/,/g, '.'));
    if (!isNaN(val) && val > 1000) {
      setCustomTRM(val);
      setTrmRate(val);
      setIsTrmModalOpen(false);
    }
  };

  // Cerrar menús flotantes (notificaciones, áreas) al hacer clic/toque fuera o presionar Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(target)) {
        setIsNotifDropdownOpen(false);
      }
      if (areaDropdownRef.current && !areaDropdownRef.current.contains(target)) {
        setIsAreaDropdownOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsNotifDropdownOpen(false);
        setIsAreaDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Escuchar evento para abrir modal de configuración desde cualquier combobox o submódulo
  useEffect(() => {
    const handleOpenConfig = (e: any) => {
      if (e?.detail?.moduleId) {
        setCustomModuleConfigId(e.detail.moduleId);
      } else {
        setCustomModuleConfigId(null);
      }
      setIsModuleConfigOpen(true);
    };
    window.addEventListener('inteckno:open-module-config', handleOpenConfig);
    return () => {
      window.removeEventListener('inteckno:open-module-config', handleOpenConfig);
    };
  }, []);

  // Contador global de mensajes no leídos para el usuario activo (solo canales autorizados)
  const unreadChatCount = useMemo(() => {
    return chatMessages.filter((m) => {
      if (m.senderId === currentUser.id) return false;
      if (m.readBy && m.readBy.includes(currentUser.id)) return false;

      const normChannel = normalizeChannelId(m.channel);
      const g = (chatGroups || []).find((grp) => grp.id === normChannel || grp.id === m.channel);

      const isDirect = (g && g.isDirect) || normChannel.startsWith('dm-');
      if (isDirect) {
        if (g && g.members && !g.members.includes(currentUser.id)) return false;
        if (normChannel.startsWith('dm-') && !normChannel.includes(currentUser.id)) return false;
        return true;
      }

      if (g) {
        if (g.members && g.members.length > 0) {
          return g.members.includes(currentUser.id);
        }
        return true;
      }

      return false;
    }).length;
  }, [chatMessages, chatGroups, currentUser.id]);

  // Cierre automático del pop-up de notificación tras 7 segundos
  useEffect(() => {
    if (activeChatToast) {
      const timer = setTimeout(() => {
        dismissChatToast();
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [activeChatToast, dismissChatToast]);

  // Cierre automático del pop-up de recordatorio de calendario tras 10 segundos
  useEffect(() => {
    if (activeCalendarToast) {
      const timer = setTimeout(() => {
        dismissCalendarReminderToast();
      }, 10000);
      return () => clearTimeout(timer);
    }
  }, [activeCalendarToast, dismissCalendarReminderToast]);

  // Áreas y módulos autorizados para el usuario activo (reactivo a rbac_policies en Firestore)
  const rbacVersion = useRbacSync();
  const accessibleAreas = useMemo(() => getUserAccessibleAreas(currentUser.role), [currentUser.role, rbacVersion]);
  const accessibleHubs = useMemo(() => getUserAccessibleHubs(currentUser.role), [currentUser.role, rbacVersion]);
  const activeHub = useMemo(() => getHubForModule(activeModuleId) || accessibleHubs[0], [activeModuleId, accessibleHubs]);
  const activeModulePerm = useMemo(
    () => getEffectiveModulePermission(currentUser.role, activeModuleId),
    [currentUser.role, activeModuleId, rbacVersion]
  );
  const canAccessUserMgmt = useMemo(() => {
    return ['admin_sistemas', 'gerente_general', 'gerente_administrativa'].includes(currentUser.role);
  }, [currentUser.role]);
  const isSuperAdmin =
    currentUser.role === 'gerente_general' || currentUser.role === 'gerente_administrativa';

  // Mapeo Inteligente de Accesos Rápidos Móviles según el Rol Operativo
  const DEFAULT_ROLE_SHORTCUTS: Record<string, string[]> = {
    admin_sistemas: ['dashboard', 'usuarios-ti', 'conversaciones', 'documentos'],
    gerente_general: ['dashboard', 'proyectos', 'tableros', 'conversaciones'],
    gerente_administrativa: ['dashboard', 'gastos', 'contabilidad', 'conversaciones'],
    gerente_proyectos: ['dashboard', 'proyectos', 'planeacion', 'conversaciones'],
    lider_proyectos: ['dashboard', 'proyectos', 'planeacion', 'conversaciones'],
    lider_ingenieria: ['dashboard', 'proyectos', 'planeacion', 'conversaciones'],
    ingeniero_proyectos: ['dashboard', 'proyectos', 'registro-horas', 'conversaciones'],
    supervisor_tecnico: ['dashboard', 'proyectos', 'registro-horas', 'conversaciones'],
    tecnico_stc: ['dashboard', 'proyectos', 'registro-horas', 'conversaciones'],
    coord_compras: ['dashboard', 'compras', 'inventario', 'conversaciones'],
    almacenista: ['dashboard', 'inventario', 'requisiciones', 'conversaciones'],
    coord_comercial: ['dashboard', 'crm', 'contactos', 'conversaciones'],
    asistente_negocios_internacionales: ['dashboard', 'crm', 'radar-oportunidades', 'conversaciones'],
    hseq: ['dashboard', 'proyectos', 'actividades', 'conversaciones'],
    contador_externo: ['tableros', 'gastos', 'contabilidad', 'perfil'],
    oficial_cumplimiento: ['cumplimiento', 'documentos', 'actividades', 'perfil'],
  };

  const [isCustomizeShortcutsOpen, setIsCustomizeShortcutsOpen] = useState(false);

  const defaultShortcuts = useMemo(() => {
    return DEFAULT_ROLE_SHORTCUTS[currentUser.role] || ['dashboard', 'proyectos', 'conversaciones', 'documentos'];
  }, [currentUser.role]);

  const [mobileShortcuts, setMobileShortcuts] = useState<string[]>(() => {
    const roleDefaults = DEFAULT_ROLE_SHORTCUTS[currentUser.role] || ['dashboard', 'proyectos', 'conversaciones', 'documentos'];
    try {
      const saved = localStorage.getItem(`inteckno_shortcuts_${currentUser.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 4) {
          return parsed.slice(0, 4);
        } else if (Array.isArray(parsed) && parsed.length > 0) {
          // Fill up with missing defaults to ensure exactly 4 shortcuts
          const merged = Array.from(new Set([...parsed, ...roleDefaults])).slice(0, 4);
          if (merged.length === 4) return merged;
        }
      }
    } catch {
      // fallback
    }
    return roleDefaults;
  });

  // Garantizar que siempre se muestren exactamente 4 accesos rápidos + 1 Menú (5 botones en total)
  useEffect(() => {
    if (mobileShortcuts.length < 4) {
      const merged = Array.from(new Set([...mobileShortcuts, ...defaultShortcuts])).slice(0, 4);
      if (merged.length >= 4) {
        setMobileShortcuts(merged);
        try {
          localStorage.setItem(`inteckno_shortcuts_${currentUser.id}`, JSON.stringify(merged));
        } catch (e) {
          console.error(e);
        }
      }
    }
  }, [mobileShortcuts, defaultShortcuts, currentUser.id]);

  const saveCustomShortcuts = (selectedList: string[]) => {
    const listToSave = selectedList.slice(0, 4);
    setMobileShortcuts(listToSave);
    try {
      localStorage.setItem(`inteckno_shortcuts_${currentUser.id}`, JSON.stringify(listToSave));
    } catch (e) {
      console.error(e);
    }
    setIsCustomizeShortcutsOpen(false);
  };

  const resetCustomShortcuts = () => {
    setMobileShortcuts(defaultShortcuts);
    try {
      localStorage.removeItem(`inteckno_shortcuts_${currentUser.id}`);
    } catch (e) {
      console.error(e);
    }
  };

  const getModuleMeta = (modId: string) => {
    const SHORT_LABELS: Record<string, string> = {
      dashboard: 'Inicio',
      'usuarios-ti': 'Usuarios',
      conversaciones: 'Chat',
      documentos: 'Docs',
      proyectos: 'Proyectos',
      gastos: 'Gastos',
      contabilidad: 'Finanzas',
      planeacion: 'Planeación',
      'registro-horas': 'Horas',
      compras: 'Compras',
      inventario: 'Inventario',
      crm: 'CRM',
      'radar-oportunidades': 'Radar',
      actividades: 'Actividades',
      calendario: 'Agenda',
      tableros: 'Tableros',
    };

    if (modId === 'dashboard') {
      return { label: 'Inicio', shortLabel: 'Inicio', icon: LayoutDashboard };
    }
    for (const area of accessibleAreas) {
      const found = area.modules.find((m) => m.id === modId);
      if (found) {
        return {
          label: found.label,
          shortLabel: SHORT_LABELS[found.id] || found.label.slice(0, 10),
          icon: MODULE_ICONS[found.id] || Layers,
        };
      }
    }
    return {
      label: modId,
      shortLabel: SHORT_LABELS[modId] || modId.slice(0, 10),
      icon: Layers,
    };
  };

  const customizableCandidateModules = useMemo(() => {
    const list: { id: string; label: string; areaName: string }[] = [
      { id: 'dashboard', label: 'Inicio (Panel Principal)', areaName: 'General' },
    ];
    accessibleAreas.forEach((area) => {
      area.modules.forEach((mod) => {
        if (mod.id !== 'dashboard' && !list.some((item) => item.id === mod.id)) {
          list.push({ id: mod.id, label: mod.label, areaName: area.name });
        }
      });
    });
    return list;
  }, [accessibleAreas]);

  // Tareas obligatorias operativas (RACI) calculadas para el usuario activo
  const userPendingActions = useMemo(() => {
    return computeUserPendingActions({
      currentUser,
      products,
      requisitions,
      purchaseOrders,
      expenses,
      milestones,
      todos,
    });
  }, [currentUser, products, requisitions, purchaseOrders, expenses, milestones, todos]);

  // Notificaciones informativas dirigidas al usuario o globales no leídas
  const userUnreadNotifs = useMemo(() => {
    const userId = currentUser?.id || '';
    const userRole = currentUser?.role || '';
    return notifications.filter((n) => {
      if (n.read) return false;
      if (n.userId && n.userId !== userId) return false;
      if (n.targetRole && n.targetRole !== userRole) return false;
      return true;
    });
  }, [notifications, currentUser]);

  // Conteo total para la campana de alertas: tareas obligatorias pendientes + novedades sin leer
  const totalAlertBadgeCount = userPendingActions.length + userUnreadNotifs.length;

  // Navegación interactiva al hacer clic en una notificación
  const handleNotificationClick = (notif: typeof notifications[0]) => {
    let targetModule = notif.module;
    if (!targetModule) {
      const text = (notif.title + ' ' + notif.message).toLowerCase();
      if (
        text.includes('documento') ||
        text.includes('archivo') ||
        text.includes('repositorio') ||
        text.includes('sharepoint') ||
        text.includes('plano')
      ) {
        targetModule = 'documentos';
      } else if (
        text.includes('calendario') ||
        text.includes('reunión') ||
        text.includes('reunion') ||
        text.includes('evento') ||
        text.includes('teams')
      ) {
        targetModule = 'calendario';
      } else if (
        text.includes('compra') ||
        text.includes('cotización') ||
        text.includes('cotizacion') ||
        text.includes('orden')
      ) {
        targetModule = 'compras';
      } else if (
        text.includes('inventario') ||
        text.includes('artículo') ||
        text.includes('articulo') ||
        text.includes('stock') ||
        text.includes('repuesto')
      ) {
        targetModule = 'inventario';
      } else if (
        text.includes('hseq') ||
        text.includes('seguridad') ||
        text.includes('inspección') ||
        text.includes('epp')
      ) {
        targetModule = 'hseq-inspecciones';
      } else if (
        text.includes('factura') ||
        text.includes('pago') ||
        text.includes('cobro')
      ) {
        targetModule = 'facturacion';
      } else if (
        text.includes('chat') ||
        text.includes('mensaje') ||
        text.includes('conversación')
      ) {
        targetModule = 'conversaciones';
      } else if (
        text.includes('usuario') ||
        text.includes('perfil') ||
        text.includes('contraseña')
      ) {
        targetModule = 'perfil';
      } else if (
        text.includes('proyecto') ||
        text.includes('obra')
      ) {
        targetModule = 'proyectos';
      } else {
        targetModule = 'documentos';
      }
    }

    setActiveModule(targetModule);
    setIsNotifDropdownOpen(false);
  };

  // Filtrar áreas según selección rápida
  const displayedAreas =
    selectedAreaFilter === 'all'
      ? accessibleAreas
      : accessibleAreas.filter((a) => a.id === selectedAreaFilter);

  return (
    <div className="h-screen h-[100dvh] w-screen flex bg-[#181A1F] font-sans antialiased selection:bg-[#19679E] selection:text-white overflow-hidden">
      
      {/* Overlay Backdrop Móvil */}
      {isMobileDrawerOpen && (
        <div
          onClick={() => setIsMobileDrawerOpen(false)}
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-50 md:hidden animate-in fade-in duration-200"
        />
      )}

      {/* ========================================================================= */}
      {/* BARRA LATERAL RETRÁCTIL / REACTIVA FLAT-TRANSLUCENT */}
      {/* ========================================================================= */}
      <aside
        className={`bg-[#1E2026] md:bg-[#1E2026] border-none flex flex-col justify-between shrink-0 select-none transition-all duration-300 ease-in-out fixed inset-y-0 left-0 z-50 md:relative md:translate-x-0 overflow-hidden shadow-none ${
          isMobileDrawerOpen ? 'translate-x-0 w-72' : '-translate-x-full md:translate-x-0'
        } ${isSidebarCollapsed ? 'md:w-20' : 'md:w-72 lg:w-72'}`}
      >
        {/* Parte Superior: Marca Inteckno y Perfil Activo */}
        <div className="flex flex-col h-full overflow-hidden">
          
          {/* Logo y Encabezado de la Empresa - Centrado Grande */}
          {(!isSidebarCollapsed || isMobileDrawerOpen) ? (
            <div className="px-5 pt-6 pb-4 flex flex-col items-center justify-center bg-transparent border-none w-full relative">
              {/* Botón Cerrar Drawer en Móvil */}
              {isMobileDrawerOpen && (
                <button
                  type="button"
                  onClick={() => setIsMobileDrawerOpen(false)}
                  title="Cerrar menú móvil"
                  className="md:hidden absolute top-4 right-4 text-[#0F172A] hover:bg-[rgba(15,23,42,0.18)] transition-colors p-2 rounded-full bg-[#CBD5E1] cursor-pointer border-none flex items-center justify-center w-9 h-9"
                >
                  <X size={18} />
                </button>
              )}

              <div className="flex flex-col items-center justify-center w-full space-y-2">
                <img
                  src="/inteckno-icon.png"
                  alt="Inteckno"
                  className="h-14 sm:h-20 w-auto max-w-[210px] object-contain transition-transform duration-300 hover:scale-105"
                />
                
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[rgba(16,185,129,0.16)] text-[#34D399] text-[11px] font-bold border-none">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                  <span>En línea</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 flex items-center justify-center min-h-[80px] bg-transparent border-none">
              <div
                className="h-12 w-12 rounded-2xl bg-[rgba(15,23,42,0.10)] p-1.5 flex items-center justify-center shrink-0 transition-transform hover:scale-105 cursor-pointer border-none"
                onClick={() => setIsSidebarCollapsed(false)}
                title="Expandir panel lateral INTECKNO"
              >
                <img src="/inteckno-icon.png" alt="Inteckno" className="h-full w-auto max-w-full object-contain" />
              </div>
            </div>
          )}

          {/* Tarjeta del Usuario Estilizada */}
          {(!isSidebarCollapsed || isMobileDrawerOpen) ? (
            <div className="p-3 mx-4 mt-1 rounded-2xl bg-[#262930] border-none flex items-center justify-between gap-2.5 group">
              <button
                type="button"
                onClick={() => {
                  setActiveModule('perfil');
                  setIsMobileDrawerOpen(false);
                }}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer hover:opacity-95 transition-opacity"
                title="Configurar y ver mi perfil / MFA"
              >
                {currentUser.photoUrl || (currentUser.avatar && (currentUser.avatar.startsWith('http') || currentUser.avatar.startsWith('data:'))) ? (
                  <img
                    src={currentUser.photoUrl || currentUser.avatar}
                    alt={currentUser.name}
                    className="w-10 h-10 rounded-full object-cover shrink-0 ring-1 ring-gray-700"
                  />
                ) : (
                  <div
                    className="w-10 h-10 rounded-full bg-[#19679E] text-[#FFFFFF] text-sm font-bold flex items-center justify-center shrink-0"
                  >
                    {(currentUser.name || 'US')
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0] || '')
                      .join('')
                      .toUpperCase() || 'US'}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div
                    className="text-xs font-bold text-[#F3F4F6] leading-tight truncate group-hover:text-white transition-colors"
                    title={currentUser.name}
                  >
                    {currentUser.name}
                  </div>
                  <div className="text-[11px] font-medium text-[#9CA3AF] truncate mt-0.5" title={currentUser.position || currentUser.roleLabel}>
                    {currentUser.position || currentUser.roleLabel}
                  </div>
                  {(currentUser.email || currentUser.department) && (
                    <div className="text-[10px] text-[#6E7480] truncate" title={currentUser.email || currentUser.department}>
                      {currentUser.email || currentUser.department}
                    </div>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={logout}
                title="Cerrar Sesión"
                className="text-[#6E7480] hover:text-[#F87171] p-2 rounded-xl hover:bg-[rgba(239,68,68,0.16)] transition-colors shrink-0 cursor-pointer"
              >
                <LogOut size={15} />
              </button>
            </div>
          ) : (
            <div className="mt-2.5 flex flex-col items-center">
              <button
                type="button"
                onClick={() => setActiveModule('perfil')}
                className="cursor-pointer"
                title={`${currentUser.name} • Ver mi perfil`}
              >
                {currentUser.photoUrl || (currentUser.avatar && (currentUser.avatar.startsWith('http') || currentUser.avatar.startsWith('data:'))) ? (
                  <img
                    src={currentUser.photoUrl || currentUser.avatar}
                    alt={currentUser.name}
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <div
                    className="w-10 h-10 rounded-full bg-[#19679E] text-[#FFFFFF] text-sm font-bold flex items-center justify-center shrink-0"
                  >
                    {(currentUser.name || 'US')
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0] || '')
                      .join('')
                      .toUpperCase() || 'US'}
                  </div>
                )}
              </button>
            </div>
          )}

          {/* Perfil del Usuario Compacto */}

          {/* Lista de Módulos Autorizados con Scroll Cómodo */}
          <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1.5 scrollbar-thin">
            {!isSidebarCollapsed && (
              <div className="px-3 pt-1 pb-1.5 text-[10.5px] font-bold text-gray-400 uppercase tracking-wider">
                Módulos & Operaciones
              </div>
            )}

            {/* Lista de Espacios de Trabajo / Hubs */}
            {accessibleHubs.map((hub) => {
              const HubIcon = hub.icon;
              const isHubActive = activeHub?.id === hub.id;

              return (
                <div key={hub.id} className="space-y-1">
                  {/* Botón Principal del Hub */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!isHubActive) {
                        setActiveModule(hub.defaultModuleId);
                      }
                      setIsMobileDrawerOpen(false);
                    }}
                    title={hub.label}
                    className={`w-full text-left rounded-2xl transition-all cursor-pointer group flex items-center relative border-none ${
                      isSidebarCollapsed ? 'p-3 justify-center' : 'px-3.5 py-2.5 justify-between'
                    } ${
                      isHubActive
                        ? 'bg-[rgba(217,130,43,0.16)] text-[#E59838] font-bold'
                        : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#262930] font-semibold'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`relative shrink-0 flex items-center justify-center w-7 h-7 rounded-xl ${isHubActive ? 'bg-[#D9822B] text-white' : 'bg-[#262930] text-[#9CA3AF] group-hover:text-[#F3F4F6]'}`}>
                        <HubIcon
                          size={15}
                          className="shrink-0 transition-colors"
                        />
                        {isSidebarCollapsed && hub.id === 'empresa' && unreadChatCount > 0 && (
                          <span className="absolute -top-1.5 -right-2 min-w-[15px] h-3.5 px-1 bg-[#D9822B] text-white text-[8px] font-black rounded-full flex items-center justify-center">
                            {unreadChatCount > 9 ? '9+' : unreadChatCount}
                          </span>
                        )}
                      </div>
                      {!isSidebarCollapsed && (
                        <span className={`text-[12.5px] font-semibold leading-snug whitespace-normal break-words ${isHubActive ? 'text-[#E59838] font-bold' : 'text-[#9CA3AF]'}`}>{hub.label}</span>
                      )}
                    </div>

                    {!isSidebarCollapsed && (
                      <div className="flex items-center gap-1.5 shrink-0 ml-1">
                        {hub.id === 'empresa' && unreadChatCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full font-bold text-[9.5px] bg-[#D9822B] text-white">
                            {unreadChatCount}
                          </span>
                        )}
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full transition-colors font-bold ${
                            isHubActive ? 'bg-[rgba(217,130,43,0.22)] text-[#E59838]' : 'bg-[#262930] text-[#6E7480]'
                          }`}
                        >
                          {hub.subModules.length}
                        </span>
                      </div>
                    )}
                  </button>

                  {/* Submódulos Contextuales del Hub Activo */}
                  {!isSidebarCollapsed && isHubActive && hub.subModules.length > 1 && (
                    <div className="pl-2 pr-1 py-1 space-y-0.5 animate-in fade-in-50 duration-200 bg-[#262930]/60 rounded-xl ml-2 my-1 border-none">
                      {hub.subModules.map((sub) => {
                        const SubIcon = sub.icon;
                        const isSubActive = activeModuleId === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => {
                              setActiveModule(sub.id);
                              setIsMobileDrawerOpen(false);
                            }}
                            title={sub.description}
                            className={`w-full text-left px-3 py-1.5 rounded-lg text-[12px] transition-all flex items-center justify-between cursor-pointer border-none ${
                              isSubActive
                                ? 'bg-[#19679E] text-white font-bold'
                                : 'text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#31353F] font-medium'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <SubIcon
                                size={14}
                                className={isSubActive ? 'text-white shrink-0' : 'text-[#6E7480] shrink-0'}
                              />
                              <span className="truncate">{sub.label}</span>
                            </div>
                            {sub.id === 'conversaciones' && unreadChatCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#D9822B] text-white">
                                {unreadChatCount}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Acceso Rápido a Usuarios TI para Administradores */}
            {canAccessUserMgmt && !isSidebarCollapsed && (
              <div className="pt-2 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('usuarios-ti');
                    setIsMobileDrawerOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-between cursor-pointer border-none ${
                    activeModuleId === 'usuarios-ti'
                      ? 'bg-[#19679E] text-white font-bold'
                      : 'bg-[#262930] text-[#E5E7EB] hover:bg-[#31353F]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Shield size={15} className={activeModuleId === 'usuarios-ti' ? 'text-white' : 'text-[#93C5FD]'} />
                    <span>Administración TI</span>
                  </div>
                  <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold border-none ${
                    activeModuleId === 'usuarios-ti' ? 'bg-[#31353F] text-white' : 'bg-[#31353F] text-[#A1A7B3]'
                  }`}>
                    ADMIN
                  </span>
                </button>
              </div>
            )}
          </nav>

          {/* Pie de la Barra Lateral */}
          <div className="p-3.5 bg-transparent border-none text-[11px] text-[#475569] space-y-2">
            {isMobileDrawerOpen && (
              <button
                type="button"
                onClick={() => {
                  setIsMobileDrawerOpen(false);
                  setIsCustomizeShortcutsOpen(true);
                }}
                className="md:hidden w-full flex items-center justify-between px-3.5 py-2 rounded-xl bg-[rgba(15,23,42,0.10)] hover:bg-[rgba(15,23,42,0.16)] text-[#0F172A] transition-colors cursor-pointer active:scale-95 border-none"
              >
                <span className="flex items-center gap-2 font-semibold text-xs">
                  <Smartphone size={14} />
                  <span>Personalizar barra móvil</span>
                </span>
                <span className="text-[10px] bg-[rgba(15,23,42,0.14)] px-2 py-0.5 rounded-full text-[#0F172A] font-bold border-none">
                  {mobileShortcuts.length}/4
                </span>
              </button>
            )}
            <div className="flex items-center justify-between font-semibold">
              {!isSidebarCollapsed ? (
                <>
                  <span className="flex items-center gap-1.5 truncate">
                    <Shield size={13} className="text-gray-400 shrink-0" />
                    <span className="truncate">
                      {isSuperAdmin ? 'Permisos: Acceso Total' : `Áreas: ${accessibleAreas.length}`}
                    </span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-gray-600 text-[10px] font-bold shrink-0">
                    v3.0
                  </span>
                </>
              ) : (
                <div className="w-full flex justify-center" title={isSuperAdmin ? 'Acceso Total' : 'Acceso Restringido'}>
                  <Shield size={15} className="text-gray-400" />
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* LIENZO PRINCIPAL DEL ERP (Dark Charcoal Executive Canvas #181A1F) */}
      {/* ========================================================================= */}
      <main className="flex-1 w-full max-w-full min-w-0 bg-[#181A1F] flex flex-col h-full overflow-hidden relative transition-all duration-300">
        
        {/* Encabezado Superior Flotante Tipo Píldora Flat-Translucent */}
        <header className="mx-3 sm:mx-6 mt-3 sm:mt-4 px-4 sm:px-6 py-2.5 sm:py-3 rounded-2xl flex items-center justify-between bg-[#1E2026] border-none sticky top-3 z-20 gap-3">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            {/* Botón Volver Historial Nativo */}
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) {
                  window.history.back();
                } else {
                  setActiveModule('dashboard');
                }
              }}
              title="Volver a la vista anterior (Atrás)"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#262930] text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-[#31353F] flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 border-none"
            >
              <ArrowLeft size={16} />
            </button>

            {/* Botón Hamburger para Móvil / Tablet */}
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(true)}
              title="Abrir menú de módulos"
              className="md:hidden w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#262930] text-[#9CA3AF] hover:bg-[#31353F] flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 border-none"
            >
              <Menu size={18} />
            </button>

            {/* Botón Plegar en Escritorio */}
            <button
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              title={isSidebarCollapsed ? 'Expandir panel lateral' : 'Plegar panel lateral'}
              className="hidden md:flex w-9 h-9 rounded-xl bg-[#262930] text-[#9CA3AF] hover:bg-[#31353F] hover:text-[#F3F4F6] items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 border-none"
            >
              {isSidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>

            <div className="min-w-0 flex items-center gap-2.5">
              <h1 className="text-sm sm:text-lg font-bold text-[#F3F4F6] tracking-tight truncate">
                {activeTitle}
              </h1>
              {activeModulePerm === 'read' && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(217,130,43,0.18)] text-[#E59838] shrink-0 border-none">
                  <Shield size={11} /> Solo Lectura (RBAC)
                </span>
              )}
            </div>
          </div>

          {/* Acciones y Herramientas en Cápsulas */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Indicador de Sincronización y Caché Offline Firestore */}
            <FirestoreSyncPill compact className="hidden md:inline-flex" />

            {/* TRM Oficial Colombia en Vivo */}
            {showTrmBadge && (() => {
              const fallbackTrm = isUsingFallbackTRM();
              return (
              <div
                className={`hidden sm:flex items-center gap-1.5 h-9 px-3.5 rounded-full text-xs font-semibold select-none shrink-0 ${
                  fallbackTrm ? 'bg-[rgba(217,130,43,0.20)] text-[#E59838]' : 'bg-[#262930] text-[#F3F4F6]'
                }`}
                title={fallbackTrm ? 'TRM de referencia sin sincronización en vivo (clic para actualizar o ajustar)' : 'Tasa Representativa del Mercado Oficial (Haga clic para ver o ajustar)'}
              >
                <span className={`w-2 h-2 rounded-full animate-pulse shrink-0 ${fallbackTrm ? 'bg-[#D9822B]' : 'bg-[#10B981]'}`}></span>
                <span className="hidden md:inline text-[10.5px] font-bold text-[#9CA3AF] uppercase tracking-wider">
                  {fallbackTrm ? 'TRM Ref:' : 'TRM:'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCustomTrmInput(trmRate.toString());
                    setIsTrmModalOpen(true);
                  }}
                  className="font-bold text-xs hover:underline cursor-pointer flex items-center gap-1 text-[#F3F4F6] tabular-nums"
                  title="Clic para cambiar la TRM manualmente"
                >
                  ${formatTRM(trmRate)} COP
                  <Edit3 size={11} className="text-[#9CA3AF]" />
                </button>
                <button
                  type="button"
                  onClick={handleRefreshTrm}
                  title="Actualizar TRM oficial del día automáticamente"
                  className="p-1 rounded-full hover:bg-[#31353F] text-[#9CA3AF] transition-colors cursor-pointer"
                >
                  <RotateCcw size={12} className={isRefreshingTrm ? 'animate-spin' : ''} />
                </button>
              </div>
              );
            })()}

            {/* Botones Deshacer y Rehacer */}
            <div className="hidden sm:flex items-center gap-0.5 bg-[#262930] rounded-full p-0.5">
              <button
                type="button"
                onClick={handleOpenUndo}
                disabled={!canUndo}
                title={canUndo ? 'Deshacer tu último cambio (Solicita confirmación)' : 'No hay cambios recientes tuyos para deshacer'}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                  canUndo
                    ? 'text-[#F3F4F6] hover:bg-[#31353F] active:scale-95 cursor-pointer'
                    : 'text-[#6E7480] cursor-not-allowed opacity-40'
                }`}
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                onClick={handleOpenRedo}
                disabled={!canRedo}
                title={canRedo ? 'Rehacer tu último cambio deshecho' : 'No hay cambios para rehacer'}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                  canRedo
                    ? 'text-[#F3F4F6] hover:bg-[#31353F] active:scale-95 cursor-pointer'
                    : 'text-[#6E7480] cursor-not-allowed opacity-40'
                }`}
              >
                <Redo2 size={14} />
              </button>
            </div>

            {/* Botón Universal Configuración del Módulo Activo */}
            <button
              type="button"
              onClick={() => {
                if (activeModuleId === 'inventario') {
                  navigateWithContext('inventario', 'settings', {});
                } else {
                  setIsModuleConfigOpen(true);
                }
              }}
              title={`Configurar opciones desplegables y catálogos de ${activeTitle}`}
              className="hidden sm:flex items-center gap-2 h-9 px-3.5 rounded-full bg-[#262930] hover:bg-[#31353F] text-[#F3F4F6] text-xs font-semibold transition-all active:scale-95 cursor-pointer group"
            >
              <Settings size={14} className="group-hover:rotate-90 transition-transform duration-500 shrink-0 text-[#9CA3AF]" />
              <span className="hidden sm:inline">Configurar Módulo</span>
            </button>

            {/* Buscador Spotlight */}
            <button
              onClick={() => setIsSpotlightOpen(true)}
              title="Buscar (⌘K / Ctrl+K)"
              className="w-9 h-9 rounded-full bg-[#262930] hover:bg-[#31353F] text-[#F3F4F6] flex items-center justify-center transition-all active:scale-95 cursor-pointer group"
            >
              <Search size={15} className="group-hover:scale-110 transition-transform duration-200 text-[#9CA3AF]" />
            </button>

            {/* Notificaciones y Acciones del Usuario */}
            <button
              onClick={() => setIsUserAlertsModalOpen(true)}
              title="Notificaciones y Tareas Pendientes"
              className="w-9 h-9 rounded-full bg-[#262930] hover:bg-[#31353F] text-[#F3F4F6] flex items-center justify-center transition-all relative active:scale-95 cursor-pointer group shrink-0 aspect-square"
            >
              <Bell size={15} className="group-hover:-rotate-12 transition-transform duration-200 shrink-0 text-[#9CA3AF]" />
              {totalAlertBadgeCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#D9822B] text-white text-[9px] font-bold rounded-full flex items-center justify-center leading-none aspect-square shrink-0">
                  {totalAlertBadgeCount > 99 ? '99+' : totalAlertBadgeCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Área de Visualización y Contenido Reactivo */}
        <div
          id="erp-main-scroll-area"
          className={`flex-1 w-full max-w-full min-w-0 min-h-0 flex flex-col overscroll-y-contain ${
            activeModuleId === 'conversaciones'
              ? 'overflow-hidden p-2.5 sm:p-4 h-full max-h-full'
              : 'overflow-y-auto overflow-x-hidden p-2.5 sm:p-4 md:p-5'
          }`}
          style={{ WebkitOverflowScrolling: 'touch' }}
        >
          <div className={`w-full max-w-full min-w-0 min-h-0 flex-1 flex flex-col ${
            activeModuleId === 'conversaciones' ? 'h-full max-h-full overflow-hidden' : ''
          }`}>
            {children}

            {/* Espaciador de seguridad inferior: garantiza que el contenido final nunca quede tapado ni al límite */}
            {activeModuleId !== 'conversaciones' && (
              <div className="h-24 sm:h-24 md:h-24 shrink-0 w-full pointer-events-none" aria-hidden="true" />
            )}
          </div>
        </div>

        {/* Barra de Navegación Inferior Móvil (Adaptativa al Rol + Personalizable + Safe Area) */}
        <nav className="md:hidden shrink-0 z-30 bg-[#1E2026] px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around border-none">
          {mobileShortcuts.map((shortcutId) => {
            const meta = getModuleMeta(shortcutId);
            const Icon = meta.icon;
            const isActive = activeModuleId === shortcutId;
            return (
              <button
                key={shortcutId}
                type="button"
                onClick={() => setActiveModule(shortcutId)}
                className={`flex-1 max-w-[76px] h-12 flex flex-col items-center justify-center rounded-lg transition-all cursor-pointer active:scale-95 relative border-none ${
                  isActive
                    ? 'text-white font-bold bg-[#19679E]'
                    : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
                }`}
              >
                <div className="relative flex items-center justify-center">
                  <Icon size={19} className="transition-transform" />
                  {shortcutId === 'conversaciones' && unreadChatCount > 0 && (
                    <span className="absolute -top-1.5 -right-2 min-w-[14px] h-3 px-0.5 bg-[#D9822B] text-white text-[8px] font-black rounded-full flex items-center justify-center">
                      {unreadChatCount > 9 ? '9+' : unreadChatCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] mt-0.5 truncate max-w-[68px] leading-tight text-center font-medium">
                  {meta.shortLabel || meta.label}
                </span>
              </button>
            );
          })}

          {/* 5to Botón: Abrir Cajón de Módulos (Menú Completo) */}
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="flex-1 max-w-[76px] h-12 flex flex-col items-center justify-center rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] transition-all cursor-pointer active:scale-95 border-none"
          >
            <Menu size={19} />
            <span className="text-[10px] mt-0.5 truncate max-w-[68px] leading-tight font-medium text-center">
              Menú
            </span>
          </button>
        </nav>
      </main>

      {/* Modal Spotlight Global (⌘K / Ctrl+K) */}
      <SpotlightModal
        isOpen={isSpotlightOpen}
        onClose={() => setIsSpotlightOpen(false)}
        onSelectAction={(moduleId) => setActiveModule(moduleId)}
      />

      {/* Modal Universal de Configuración de Módulos */}
      <UniversalModuleConfigModal
        isOpen={isModuleConfigOpen}
        onClose={() => {
          setIsModuleConfigOpen(false);
          setCustomModuleConfigId(null);
        }}
        moduleId={customModuleConfigId || activeModuleId}
        moduleTitle={customModuleConfigId ? undefined : activeTitle}
      />

      {/* Pop-up de Notificación de Mensaje en Tiempo Real (Estilo WhatsApp) en la Esquina Inferior Derecha */}
      {activeChatToast && (
        <div
          role="alert"
          onClick={() => {
            setActiveModule('conversaciones');
            setActiveChatChannel(activeChatToast.channelId);
            dismissChatToast();
            markChatAsRead(activeChatToast.channelId, currentUser.id);
          }}
          className="fixed bottom-24 sm:bottom-28 right-3 sm:right-6 z-50 max-w-sm sm:max-w-md w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-3rem)] bg-[#262930] text-[#E5E7EB] rounded-2xl p-3.5 sm:p-4 transition-all animate-in slide-in-from-bottom-5 duration-300 border-none shadow-none cursor-pointer group select-none"
        >
          <div className="flex items-start gap-3">
            {/* Avatar del Emisor */}
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg text-white text-xs font-black flex items-center justify-center shrink-0 relative"
              style={{ backgroundColor: activeChatToast.avatarColor || '#00668F' }}
            >
              {activeChatToast.senderAvatar}
              <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-white flex items-center justify-center text-[7px] text-white">
                💬
              </span>
            </div>

            {/* Contenido del Mensaje y Previsualización */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold text-gray-900 truncate">
                  {activeChatToast.senderName}
                </span>
                <span className="text-[10px] text-gray-400 shrink-0 font-medium">
                  {activeChatToast.timestamp}
                </span>
              </div>

              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[9.5px] px-1.5 py-0.2 rounded font-semibold bg-sky-50 text-[#00668F] truncate max-w-[150px]">
                  {activeChatToast.channelName}
                </span>
                <span className="text-[9.5px] text-emerald-600 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Nuevo mensaje
                </span>
              </div>

              <p className="mt-1 text-xs text-gray-700 font-normal line-clamp-2 leading-relaxed">
                {activeChatToast.text}
              </p>

              <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-between text-[10.5px]">
                <span className="font-bold text-[#00668F] group-hover:underline flex items-center gap-1">
                  Responder en Conversaciones →
                </span>
                <span className="text-[9.5px] text-gray-400">Clic para abrir</span>
              </div>
            </div>

            {/* Botón cerrar X */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                dismissChatToast();
              }}
              title="Cerrar notificación"
              className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition-colors shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Pop-up de Recordatorio de Calendario en Tiempo Real */}
      {activeCalendarToast && (
        <div
          role="alert"
          className="fixed bottom-24 sm:bottom-28 right-3 sm:right-6 z-50 max-w-sm sm:max-w-md w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-3rem)] bg-[#262930] text-[#E5E7EB] rounded-2xl p-3.5 sm:p-4 transition-all animate-in slide-in-from-bottom-5 duration-300 border-none shadow-none select-none"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00668F] text-white flex items-center justify-center shrink-0 shadow-xs relative">
              <CalendarIcon size={20} />
              <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-amber-400 rounded-full border-2 border-white flex items-center justify-center text-[9px] font-bold text-gray-900 shadow-2xs">
                🔔
              </span>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[9.5px] uppercase font-black tracking-wider text-[#00668F] bg-sky-50 px-2 py-0.5 rounded">
                  Recordatorio de Reunión
                </span>
                <span className="text-[10px] text-gray-400 font-medium">
                  {activeCalendarToast.date}
                </span>
              </div>

              <h4 className="text-xs font-bold text-gray-900 mt-1.5 leading-snug line-clamp-2">
                {activeCalendarToast.title}
              </h4>

              <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-700">
                <Clock size={12} className="text-[#00668F] shrink-0" />
                <span className="font-semibold">{activeCalendarToast.time}</span>
              </div>

              {activeCalendarToast.location && (
                <p className="text-[10.5px] text-gray-500 mt-0.5 truncate">
                  📍 {activeCalendarToast.location}
                </p>
              )}

              {activeCalendarToast.meetingMethod === 'virtual' && activeCalendarToast.teamsMeetingUrl && (
                <div className="mt-2.5">
                  <a
                    href={activeCalendarToast.teamsMeetingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5059C9] hover:bg-[#4349A8] text-white font-bold text-[11px] transition-colors shadow-2xs"
                  >
                    <Video size={13} />
                    <span>Unirse en Teams Web (Navegador)</span>
                    <ExternalLink size={11} className="opacity-70" />
                  </a>
                </div>
              )}

              <div className="mt-3 pt-2 border-t border-gray-100 flex items-center justify-between text-[10.5px]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('calendario');
                    dismissCalendarReminderToast();
                  }}
                  className="font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  Abrir en Calendario →
                </button>
                <button
                  type="button"
                  onClick={dismissCalendarReminderToast}
                  className="text-gray-400 hover:text-gray-700 font-medium cursor-pointer"
                >
                  Entendido
                </button>
              </div>
            </div>

            <button
              onClick={dismissCalendarReminderToast}
              title="Cerrar recordatorio"
              className="text-gray-400 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition-colors shrink-0 cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Modal / Bottom-Sheet de Personalización de Barra Móvil */}
      {isCustomizeShortcutsOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#262930] text-[#E5E7EB] w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in slide-in-from-bottom duration-300 border-none shadow-none"
          >
            <div className="p-4 flex items-center justify-between border-b border-white/5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#323640] text-[#93C5FD] flex items-center justify-center shrink-0">
                  <Smartphone size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Personalizar Barra Móvil</h3>
                  <p className="text-[11px] text-[#A1A7B3]">Selecciona hasta 4 accesos rápidos ({mobileShortcuts.length}/4)</p>
                </div>
              </div>
              <button
                onClick={() => setIsCustomizeShortcutsOpen(false)}
                className="w-8 h-8 rounded-lg text-[#A1A7B3] hover:text-white hover:bg-[#323640] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2 flex-1">
              <div className="text-[10.5px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Toca para activar o desactivar de tu barra
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {customizableCandidateModules.map((mod) => {
                  const isSelected = mobileShortcuts.includes(mod.id);
                  const selectedIdx = mobileShortcuts.indexOf(mod.id);
                  const Icon = mod.id === 'dashboard' ? LayoutDashboard : (MODULE_ICONS[mod.id] || Layers);

                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => {
                        if (isSelected) {
                          if (mobileShortcuts.length <= 1) return;
                          setMobileShortcuts(mobileShortcuts.filter((id) => id !== mod.id));
                        } else {
                          if (mobileShortcuts.length >= 4) {
                            setMobileShortcuts([...mobileShortcuts.slice(0, 3), mod.id]);
                          } else {
                            setMobileShortcuts([...mobileShortcuts, mod.id]);
                          }
                        }
                      }}
                      className={`flex items-center justify-between p-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left ${
                        isSelected
                          ? 'bg-[#EBF4FA] text-[#00668F]'
                          : 'bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon size={16} className={isSelected ? 'text-[#00668F]' : 'text-slate-500'} />
                        <span className="truncate">{mod.label}</span>
                      </div>
                      {isSelected ? (
                        <span className="w-5 h-5 rounded-full bg-[#00668F] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {selectedIdx + 1}
                        </span>
                      ) : (
                        <span className="w-5 h-5 rounded-full bg-slate-200 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 bg-slate-50 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={resetCustomShortcuts}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                Predeterminados de mi rol
              </button>
              <button
                type="button"
                onClick={() => saveCustomShortcuts(mobileShortcuts)}
                className="px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#00668F] hover:bg-[#005073] transition-all cursor-pointer"
              >
                Guardar accesos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Configuración y Ajuste Rápido de TRM Oficial Colombia */}
      {isTrmModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[#262930] text-[#E5E7EB] rounded-2xl max-w-md w-full border-none shadow-none overflow-hidden">
            <div className="px-5 py-4 bg-[#323640] text-white flex items-center justify-between border-none">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#262930] flex items-center justify-center">
                  <DollarSign size={18} className="text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Tasa Representativa del Mercado (TRM)</h3>
                  <p className="text-[11px] text-[#A1A7B3]">Moneda oficial del ERP: COP (Pesos Colombianos)</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTrmModalOpen(false)}
                className="text-[#A1A7B3] hover:text-white p-1 rounded-lg hover:bg-[#3E4350] transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveCustomTrm} className="p-5 space-y-4">
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-950">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-800">TRM actual activa:</span>
                  <span className="font-mono font-black text-sm text-emerald-900">${formatTRM(trmRate)} COP</span>
                </div>
                <div className="text-[10px] text-emerald-700 mt-1 flex items-center justify-between">
                  <span>Fuente: {getTRMDetails().source === 'manual' ? 'Personalizada / Manual' : 'Superfinanciera / Banco República'}</span>
                  <span>{getTRMDetails().date}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Ajustar TRM del día (COP por 1 USD):
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1000"
                    max="10000"
                    value={customTrmInput}
                    onChange={(e) => setCustomTrmInput(e.target.value)}
                    placeholder="Ej. 4180.50"
                    className="w-full pl-7 pr-3 py-2 text-sm font-mono font-bold rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#003650] text-slate-900"
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  Este valor actualizará instantáneamente todos los cálculos en Compras, Proyectos, Facturación y CRM.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      setIsRefreshingTrm(true);
                      try {
                        const result = await fetchTRMWithLucianaWeb();
                        setTrmRate(result.rate);
                        setCustomTrmInput(result.rate.toString());
                      } finally {
                        setIsRefreshingTrm(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-sky-900 bg-sky-100 hover:bg-sky-200 transition-colors cursor-pointer"
                    title="Buscar TRM real del día en Internet con LUC-IA-NA"
                  >
                    <Sparkles size={13} className={isRefreshingTrm ? 'animate-spin text-[#00668F]' : 'text-[#00668F]'} />
                    <span>Buscar con LUC-IA-NA</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      await handleRefreshTrm();
                      setCustomTrmInput(getStoredTRM().toString());
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                    title="Sincronizar con API oficial de divisas"
                  >
                    <RotateCcw size={13} className={isRefreshingTrm ? 'animate-spin' : ''} />
                    <span>Oficial</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsTrmModalOpen(false)}
                    className="px-3 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#003650] hover:bg-[#00283d] transition-colors cursor-pointer shadow-xs"
                  >
                    Guardar TRM
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pop-up Grande de Notificaciones y Acciones al Iniciar Sesión / Campana */}
      <UserLoginAlertsModal
        isOpen={isUserAlertsModalOpen}
        onClose={() => setIsUserAlertsModalOpen(false)}
        onNavigateToAction={handleNavigateFromAlert}
      />

      {/* Modal de Confirmación para Deshacer / Rehacer Aislado */}
      <UndoRedoConfirmModal
        isOpen={isUndoModalOpen}
        mode={undoModalMode}
        action={undoModalAction}
        onClose={() => setIsUndoModalOpen(false)}
        onConfirm={handleConfirmUndoRedo}
      />

      {/* Widget Global Flotante de LUC-IA-NA (Accesible en todo el ERP) */}
      <LucianaFloatingWidget
        activeModuleTitle={activeTitle}
        activeModuleId={activeModuleId}
      />
    </div>
  );
};
