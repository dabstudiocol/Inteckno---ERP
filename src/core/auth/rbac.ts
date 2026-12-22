import { useState, useEffect } from 'react';
import { collection, doc, getDocs, onSnapshot, writeBatch, Unsubscribe } from 'firebase/firestore';
import { getFirebaseDb } from '../services/firebaseClient';
import { UserRole, AreaId, AreaInfo } from '../../types';
import {
  MessageSquare,
  FileText,
  Calendar,
  CheckSquare,
  BookOpen,
  Briefcase,
  Users,
  TrendingUp,
  MessageCircle,
  FolderKanban,
  Clock,
  CalendarRange,
  Wrench,
  Hammer,
  Factory,
  Cog,
  FileCode2,
  ShoppingCart,
  Package,
  Barcode,
  UserCheck,
  Palmtree,
  ClipboardList,
  Coins,
  Calculator,
  Receipt,
  FileSignature,
  LayoutDashboard,
  Globe2,
  SearchCheck,
  UserCircle2,
  ShieldCheck,
  Radar,
  Database,
} from 'lucide-react';

export interface ModuleDefinition {
  id: string;
  label: string;
  description: string;
  icon: any;
  areaId: AreaId;
}

export const ALL_AREAS: { [key in AreaId]: AreaInfo } = {
  empresa: {
    id: 'empresa',
    name: 'Módulos INTECKNO',
    tagline: 'Colaboración y herramientas transversales para toda la empresa',
    accentColor: '#00668F',
    bgBadge: 'bg-sky-100/70 text-sky-800',
    modules: [
      { id: 'conversaciones', label: 'Conversaciones', description: 'Canales internos y mensajería de equipo' },
      { id: 'documentos', label: 'Documentos', description: 'Repositorio documental, planos y certificados' },
      { id: 'calendario', label: 'Calendario', description: 'Cronograma de visitas e hitos de teleférico' },
      { id: 'actividades', label: 'Actividades pendientes', description: 'Mis tareas y compromisos prioritarios' },
      { id: 'perfil', label: 'Mi Perfil', description: 'Datos personales, foto, teléfono y credenciales' },
    ],
  },
  gobierno: {
    id: 'gobierno',
    name: 'Gobierno TI & Cumplimiento',
    tagline: 'Control de accesos, SAGRILAFT/PTEE, auditoría y saldos iniciales',
    accentColor: '#0F172A',
    bgBadge: 'bg-slate-200/70 text-slate-900',
    modules: [
      { id: 'usuarios-ti', label: 'Gestión Usuarios TI', description: 'Control de accesos y administración de cuentas' },
      { id: 'cumplimiento', label: 'Cumplimiento & SAGRILAFT', description: 'Oficialía de cumplimiento, PTEE, debida diligencia y auditoría' },
      { id: 'saldos-iniciales', label: 'Arranque & Saldos Iniciales', description: 'Migración real: consecutivos, stock inicial, proyectos, vacaciones y cartera' },
    ],
  },
  comercial: {
    id: 'comercial',
    name: 'La Gestión Comercial',
    tagline: 'Prospección, licitaciones y relaciones con clientes STC',
    accentColor: '#DC2626',
    bgBadge: 'bg-rose-100/70 text-rose-800',
    modules: [
      { id: 'crm', label: 'Gestión de Clientes (CRM)', description: 'Prospección de oportunidades y licitaciones STC' },
      { id: 'contactos', label: 'Contactos', description: 'Directorio de operadores, clientes y aliados' },
    ],
  },
  operaciones: {
    id: 'operaciones',
    name: 'Ingeniería y Operaciones en Campo',
    tagline: 'Gestión técnica de teleféricos, plan de trabajo y horas de campo',
    accentColor: '#16A34A',
    bgBadge: 'bg-emerald-100/70 text-emerald-800',
    modules: [
      { id: 'proyectos', label: 'Proyectos', description: 'Maestro de proyectos STC y control de avance de obra' },
      { id: 'registro-horas', label: 'Registro de horas', description: 'Control de Horas-Hombre de campo' },
      { id: 'planeacion', label: 'Planeación', description: 'Cronograma de actividades, ruta crítica y curva de avance' },
      { id: 'eam-operaciones', label: 'EAM, Metrología y Flota', description: 'Activos STC, órdenes de trabajo, cables EN 12927, calibración y flota' },
    ],
  },
  abastecimiento: {
    id: 'abastecimiento',
    name: 'Abastecimiento y Logística',
    tagline: 'Compras homologadas, existencias críticas y trazabilidad',
    accentColor: '#D97706',
    bgBadge: 'bg-amber-100/70 text-amber-800',
    modules: [
      { id: 'compras', label: 'Compras', description: 'Órdenes de compra y visto bueno de Gerencia General' },
      { id: 'inventario', label: 'Inventario', description: 'Existencias de repuestos críticos y herramientas' },
      { id: 'requisiciones', label: 'Peticiones de Compra', description: 'Solicitar materiales, repuestos o servicios a Compras' },
    ],
  },
  talento: {
    id: 'talento',
    name: 'Soporte Transversal: Talento Humano y SST',
    tagline: 'Personal técnico, certificaciones de altura y bienestar',
    accentColor: '#4B5563',
    bgBadge: 'bg-slate-200/70 text-slate-800',
    modules: [
      { id: 'empleados', label: 'Empleados', description: 'Fichas técnicas y certificaciones vigentes' },
      { id: 'cargos', label: 'Cargos y Vacantes', description: 'Estructura organizacional, perfiles ITK y reclutamiento IA' },
      { id: 'vacaciones', label: 'Vacaciones', description: 'Control de días y solicitudes' },
      { id: 'hseq', label: 'HSEQ, Calidad & Ambiental', description: 'Permisos ARO, NC/CAPA, ISO 14001 y EPP' },
      { id: 'nomina', label: 'Nómina', description: 'Cálculo de horas y recargos técnicos' },
    ],
  },
  financiera: {
    id: 'financiera',
    name: 'Gestión Administrativa y Financiera',
    tagline: 'Control de caja, facturación de hitos, viáticos y métricas',
    accentColor: '#EA580C',
    bgBadge: 'bg-orange-100/70 text-orange-800',
    modules: [
      { id: 'contabilidad', label: 'Contabilidad', description: 'Facturación oportuna tras hito, cartera y cuentas' },
      { id: 'gastos', label: 'Gastos', description: 'Legalización de viáticos en campo' },
      { id: 'tableros', label: 'Tableros de Control', description: 'Indicadores de gestión y rentabilidad' },
    ],
  },
  internacional: {
    id: 'internacional',
    name: 'Negocios Internacionales',
    tagline: 'Expansión global, cotizaciones de exportación y radar de oportunidades',
    accentColor: '#00668F',
    bgBadge: 'bg-sky-100 text-[#00668F]',
    modules: [
      { id: 'calculadora-precios', label: 'Calculadora de Exportación', description: 'Cotizaciones técnicas y financieras en USD con Incoterms 2020' },
      { id: 'radar-oportunidades', label: 'Radar de Oportunidades & Licitaciones', description: 'Monitoreo de licitaciones, compras y proyectos STC' },
    ],
  },
};

export const MODULE_ICONS: { [moduleId: string]: any } = {
  // Módulos INTECKNO
  conversaciones: MessageSquare,
  documentos: FileText,
  calendario: Calendar,
  actividades: CheckSquare,
  cargos: Briefcase,
  perfil: UserCircle2,
  requisiciones: ShoppingCart,
  'usuarios-ti': ShieldCheck,
  cumplimiento: ShieldCheck,
  'saldos-iniciales': Database,

  // Comercial
  crm: Briefcase,
  contactos: Users,

  // Operaciones
  proyectos: FolderKanban,
  'registro-horas': Clock,
  planeacion: CalendarRange,
  'eam-operaciones': Wrench,

  // Abastecimiento
  compras: ShoppingCart,
  inventario: Package,
  'codigo-barras': Barcode,

  // Talento Humano
  empleados: UserCheck,
  vacaciones: Palmtree,
  hseq: ShieldCheck,
  encuestas: ClipboardList,
  nomina: Coins,

  // Financiera
  contabilidad: Calculator,
  gastos: Receipt,
  'firma-electronica': FileSignature,
  tableros: LayoutDashboard,

  // Internacional
  'calculadora-precios': Calculator,
  'radar-oportunidades': Radar,
  'leads-internacionales': Radar,
};

// Suppress unused imports kept for future icons
void [BookOpen, TrendingUp, MessageCircle, Wrench, Hammer, Factory, Cog, FileCode2, SearchCheck];

// MATRIZ DE PERMISOS POR ROL
export const ROLE_PERMISSIONS: { [key in UserRole]: AreaId[] } = {
  admin_sistemas: ['empresa', 'gobierno', 'comercial', 'operaciones', 'abastecimiento', 'talento', 'financiera', 'internacional'],
  gerente_general: ['empresa', 'gobierno', 'comercial', 'operaciones', 'abastecimiento', 'talento', 'financiera', 'internacional'],
  gerente_administrativa: ['empresa', 'gobierno', 'comercial', 'operaciones', 'abastecimiento', 'talento', 'financiera', 'internacional'],
  coord_comercial: ['empresa', 'comercial', 'internacional'],
  asistente_negocios_internacionales: ['empresa', 'comercial', 'internacional'],
  gerente_proyectos: ['empresa', 'operaciones'],
  lider_proyectos: ['empresa', 'operaciones'],
  lider_ingenieria: ['empresa', 'operaciones'],
  ingeniero_proyectos: ['empresa', 'operaciones'],
  supervisor_tecnico: ['empresa', 'operaciones'],
  tecnico_stc: ['empresa', 'operaciones'],
  auxiliar_tecnico: ['empresa', 'operaciones'],
  practicante_ingenieria: ['empresa', 'operaciones'],
  conductor: ['empresa', 'operaciones', 'abastecimiento'],
  coord_compras: ['empresa', 'abastecimiento'],
  almacenista: ['empresa', 'abastecimiento'],
  hseq: ['empresa', 'talento', 'operaciones'],
  auxiliar_sst: ['empresa', 'talento', 'operaciones'],
  gestor_ambiental: ['empresa', 'talento', 'operaciones'],
  coord_talento_humano: ['empresa', 'talento'],
  auxiliar_talento_humano: ['empresa', 'talento'],
  coord_administrativo: ['empresa', 'gobierno', 'financiera', 'talento'],
  auxiliar_administrativo: ['empresa', 'talento', 'financiera'],
  contador_externo: ['financiera'],
  oficial_cumplimiento: ['empresa', 'gobierno'],
};

const MODULE_ID_ALIASES: Record<string, string> = {
  'chat': 'conversaciones',
  'mensajes': 'conversaciones',
  'documents': 'documentos',
  'archivos': 'documentos',
  'calendar': 'calendario',
  'tasks': 'actividades',
  'todos': 'actividades',
  'tablero-actividades': 'actividades',
  'base-conocimiento': 'conocimiento',
  'positions': 'cargos',
  'reclutamiento': 'cargos',
  'profile': 'perfil',
  'requisitions': 'requisiciones',
  'solped': 'requisiciones',
  'users': 'usuarios-ti',
  'usuarios': 'usuarios-ti',
  'onboarding-saldos': 'saldos-iniciales',
  'compliance': 'cumplimiento',
  'sagrilaft': 'cumplimiento',
  'ptee': 'cumplimiento',
  'habeas-data': 'cumplimiento',
  'commercial': 'crm',
  'comercial': 'crm',
  'pipeline': 'crm',
  'contacts': 'contactos',
  'clientes': 'contactos',
  'projects': 'proyectos',
  'ingenieria': 'proyectos',
  'mantenimiento': 'eam-operaciones',
  'eam': 'eam-operaciones',
  'flota': 'eam-operaciones',
  'metrologia': 'eam-operaciones',
  'planning': 'planeacion',
  'planificacion': 'planeacion',
  'gantt': 'planeacion',
  'wbs': 'planeacion',
  'timesheet': 'registro-horas',
  'horas': 'registro-horas',
  'timesheets': 'registro-horas',
  'procurement': 'compras',
  'orders': 'compras',
  'purchase-orders': 'compras',
  'inventory': 'inventario',
  'almacen': 'inventario',
  'stock': 'inventario',
  'bodega': 'inventario',
  'qr-herramientas': 'inventario',
  'codigo-barras': 'inventario',
  'activos': 'inventario',
  'employees': 'empleados',
  'hr': 'empleados',
  'talento-humano': 'empleados',
  'evaluacion-desempeno': 'empleados',
  'capacitacion': 'empleados',
  'vacations': 'vacaciones',
  'sst': 'hseq',
  'hseq': 'hseq',
  'hseq-gate': 'hseq',
  'encuestas': 'hseq',
  'payroll': 'nomina',
  'billing': 'contabilidad',
  'facturacion': 'contabilidad',
  'invoices': 'contabilidad',
  'firma-electronica': 'contabilidad',
  'signatures': 'contabilidad',
  'acts': 'contabilidad',
  'actas': 'contabilidad',
  'expenses': 'gastos',
  'viaticos': 'gastos',
  'caja-menor': 'gastos',
  'dashboard': 'tableros',
  'kpis': 'tableros',
  'indicadores': 'tableros',
  'international': 'calculadora-precios',
  'calculator': 'calculadora-precios',
  'calculadora': 'calculadora-precios',
  'leads-internacionales': 'radar-oportunidades',
  'radar': 'radar-oportunidades',
  'licitaciones': 'radar-oportunidades',
};

export function resolveCanonicalModuleId(moduleId: string): string {
  return MODULE_ID_ALIASES[moduleId] || moduleId;
}

export function getUserAccessibleAreas(role: UserRole): AreaInfo[] {
  const allowedAreaIds = ROLE_PERMISSIONS[role] || ['empresa'];
  const areasToInspect = new Set<AreaId>(allowedAreaIds);
  const custom = getCustomRbacMatrix()[role];
  if (custom) {
    Object.entries(custom).forEach(([modId, level]) => {
      if (level !== 'none') {
        areasToInspect.add(findAreaOfModule(modId));
      }
    });
  }

  const result: AreaInfo[] = [];
  (Object.keys(ALL_AREAS) as AreaId[]).forEach((id) => {
    if (!areasToInspect.has(id)) return;
    const area = ALL_AREAS[id];
    const visibleModules = area.modules.filter((m) => canUserAccessModule(role, m.id));
    if (visibleModules.length > 0) {
      result.push({
        ...area,
        modules: visibleModules,
      });
    }
  });
  return result;
}

export function canUserAccessModule(role: UserRole, moduleId: string): boolean {
  if ((role as string) === 'admin_sistemas') return true;
  const canonicalId = resolveCanonicalModuleId(moduleId);
  if (canonicalId === 'perfil') return true;
  if (canonicalId === 'usuarios-ti' && (role as string) === 'admin_sistemas') return true;
  if (canonicalId === 'saldos-iniciales' && (role as string) === 'admin_sistemas') return true;
  return getEffectiveModulePermission(role, canonicalId) !== 'none';
}

export function canUserWriteModule(role: UserRole, moduleId: string): boolean {
  const level = getEffectiveModulePermission(role, resolveCanonicalModuleId(moduleId));
  return level === 'write' || level === 'admin';
}

export function canUserAdminModule(role: UserRole, moduleId: string): boolean {
  return getEffectiveModulePermission(role, resolveCanonicalModuleId(moduleId)) === 'admin';
}

export function findAreaOfModule(moduleId: string): AreaId {
  for (const areaKey of Object.keys(ALL_AREAS) as AreaId[]) {
    if (ALL_AREAS[areaKey].modules.some((m) => m.id === moduleId)) {
      return areaKey;
    }
  }
  return 'empresa';
}

export type PermissionLevel = 'none' | 'read' | 'write' | 'admin';

export interface ModulePermissionInfo {
  id: string;
  label: string;
  areaId: AreaId;
  areaName: string;
}

export function getAllSystemModules(): ModulePermissionInfo[] {
  const list: ModulePermissionInfo[] = [];
  (Object.keys(ALL_AREAS) as AreaId[]).forEach((areaKey) => {
    const area = ALL_AREAS[areaKey];
    area.modules.forEach((mod) => {
      list.push({
        id: mod.id,
        label: mod.label,
        areaId: areaKey,
        areaName: area.name,
      });
    });
  });
  return list;
}

export function hasBaseRoleAreaAccess(role: UserRole, moduleId: string): boolean {
  const canonicalId = resolveCanonicalModuleId(moduleId);
  if (canonicalId === 'perfil') return true;
  if (canonicalId === 'usuarios-ti') {
    return [
      'admin_sistemas',
      'gerente_general',
      'gerente_administrativa',
    ].includes(role);
  }
  if (canonicalId === 'cumplimiento') {
    return [
      'admin_sistemas',
      'gerente_general',
      'gerente_administrativa',
      'oficial_cumplimiento',
    ].includes(role);
  }
  if (canonicalId === 'saldos-iniciales') {
    return [
      'admin_sistemas',
      'gerente_general',
      'gerente_administrativa',
      'coord_administrativo',
      'contador_externo',
    ].includes(role);
  }
  if (canonicalId === 'requisiciones') {
    return role !== 'contador_externo';
  }
  if (canonicalId === 'eam-operaciones' && role === 'almacenista') {
    return true;
  }
  const allowedAreaIds = ROLE_PERMISSIONS[role] || ['empresa'];
  return allowedAreaIds.some((areaId) =>
    Boolean(ALL_AREAS[areaId]?.modules.some((m) => m.id === canonicalId))
  );
}

export function getDefaultPermissionLevel(role: UserRole, moduleId: string): PermissionLevel {
  const canonicalId = resolveCanonicalModuleId(moduleId);
  if (canonicalId === 'perfil') return 'write';
  if (['admin_sistemas', 'gerente_general', 'gerente_administrativa'].includes(role)) {
    return 'admin';
  }
  if (canonicalId === 'usuarios-ti') {
    return 'none';
  }
  if (canonicalId === 'cumplimiento') {
    return role === 'oficial_cumplimiento' ? 'admin' : 'none';
  }
  if (canonicalId === 'saldos-iniciales') {
    if (role === 'coord_administrativo' || role === 'contador_externo') return 'write';
    return 'none';
  }

  const hasAccess = hasBaseRoleAreaAccess(role, canonicalId);
  if (!hasAccess) return 'none';

  if (role === 'oficial_cumplimiento') {
    return 'write';
  }

  if (role === 'tecnico_stc') {
    if (['conversaciones', 'calendario', 'actividades', 'requisiciones', 'registro-horas'].includes(canonicalId)) {
      return 'write';
    }
    return 'read';
  }
  if (role === 'auxiliar_tecnico' || role === 'practicante_ingenieria') {
    if (['conversaciones', 'calendario', 'actividades', 'registro-horas'].includes(canonicalId)) {
      return 'write';
    }
    return 'read';
  }
  if (role === 'conductor') {
    if (canonicalId === 'compras') return 'none';
    if (['conversaciones', 'calendario', 'actividades', 'registro-horas'].includes(canonicalId)) {
      return 'write';
    }
    return 'read';
  }
  if (role === 'auxiliar_talento_humano') {
    if (['conversaciones', 'documentos', 'calendario', 'actividades', 'empleados', 'vacaciones', 'encuestas', 'cargos'].includes(canonicalId)) {
      return 'write';
    }
    return 'read';
  }
  if (role === 'auxiliar_administrativo') {
    if (['conversaciones', 'documentos', 'calendario', 'actividades', 'gastos', 'firma-electronica', 'requisiciones', 'vacaciones'].includes(canonicalId)) {
      return 'write';
    }
    return 'read';
  }
  if (role === 'hseq' || role === 'auxiliar_sst' || role === 'gestor_ambiental') {
    if (canonicalId === 'nomina') return 'none';
    if (canonicalId === 'cargos') return 'read';
    if (role === 'hseq') {
      if (['hseq', 'encuestas', 'empleados', 'proyectos', 'planeacion', 'documentos'].includes(canonicalId)) {
        return 'admin';
      }
      return 'write';
    }
    if (['proyectos', 'planeacion', 'vacaciones'].includes(canonicalId)) return 'read';
    return 'write';
  }
  if (role === 'contador_externo') {
    if (canonicalId === 'requisiciones') return 'none';
    return 'read';
  }

  if (['lider_proyectos', 'gerente_proyectos', 'lider_ingenieria', 'coord_talento_humano', 'coord_compras', 'coord_comercial', 'coord_administrativo'].includes(role)) {
    return 'admin';
  }
  if (['ingeniero_proyectos', 'supervisor_tecnico', 'almacenista', 'asistente_negocios_internacionales'].includes(role)) {
    if (role === 'almacenista' && canonicalId === 'eam-operaciones') return 'read';
    return 'write';
  }
  return 'read';
}

let cloudRbacMatrix: Record<string, Record<string, PermissionLevel>> = {};
let rbacVersion = 0;
const rbacListeners = new Set<(v: number) => void>();

function notifyRbacListeners() {
  rbacVersion += 1;
  rbacListeners.forEach((cb) => {
    try {
      cb(rbacVersion);
    } catch {}
  });
}

export function getCustomRbacMatrix(): Record<string, Record<string, PermissionLevel>> {
  return cloudRbacMatrix;
}

export async function loadRbacPoliciesFromCloud(): Promise<Record<string, Record<string, PermissionLevel>>> {
  const db = getFirebaseDb();
  if (!db) return cloudRbacMatrix;
  try {
    const snap = await getDocs(collection(db, 'rbac_policies'));
    const nextMatrix: Record<string, Record<string, PermissionLevel>> = {};
    snap.forEach((d) => {
      const data = d.data() as { role?: string; permissions?: Record<string, PermissionLevel> };
      const roleKey = data?.role || d.id;
      if (roleKey && data?.permissions && typeof data.permissions === 'object') {
        nextMatrix[roleKey] = { ...data.permissions };
      }
    });
    cloudRbacMatrix = nextMatrix;
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.removeItem('itk_custom_rbac_permissions');
      } catch {}
    }
    notifyRbacListeners();
    return cloudRbacMatrix;
  } catch (err) {
    console.warn('[RBAC] Error cargando políticas RBAC desde Firestore:', err);
    return cloudRbacMatrix;
  }
}

export function subscribeToRbacPolicies(): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    return onSnapshot(
      collection(db, 'rbac_policies'),
      (snap) => {
        const nextMatrix: Record<string, Record<string, PermissionLevel>> = {};
        snap.forEach((d) => {
          const data = d.data() as { role?: string; permissions?: Record<string, PermissionLevel> };
          const roleKey = data?.role || d.id;
          if (roleKey && data?.permissions && typeof data.permissions === 'object') {
            nextMatrix[roleKey] = { ...data.permissions };
          }
        });
        cloudRbacMatrix = nextMatrix;
        notifyRbacListeners();
      },
      (err) => {
        console.warn('[RBAC] Error en listener de rbac_policies:', err);
      }
    );
  } catch {
    return null;
  }
}

export function useRbacSync(): number {
  const [ver, setVer] = useState(rbacVersion);
  useEffect(() => {
    const cb = (v: number) => setVer(v);
    rbacListeners.add(cb);
    return () => {
      rbacListeners.delete(cb);
    };
  }, []);
  return ver;
}

export async function saveCustomRbacMatrix(
  matrix: Record<string, Record<string, PermissionLevel>>,
  updatedBy = ''
): Promise<boolean> {
  cloudRbacMatrix = JSON.parse(JSON.stringify(matrix));
  notifyRbacListeners();

  const db = getFirebaseDb();
  if (!db) return false;
  try {
    const batch = writeBatch(db);
    const now = new Date().toISOString();
    (Object.keys(ROLE_PERMISSIONS) as UserRole[]).forEach((roleId) => {
      const rolePerms = matrix[roleId] || {};
      const ref = doc(db, 'rbac_policies', roleId);
      const payload: Record<string, unknown> = {
        role: roleId,
        permissions: rolePerms,
        updatedAt: now,
      };
      if (updatedBy) {
        payload.updatedBy = updatedBy;
      }
      batch.set(ref, payload, { merge: true });
    });
    await batch.commit();
    return true;
  } catch (err) {
    console.error('[RBAC] Error guardando políticas RBAC en Firestore:', err);
    return false;
  }
}

export function getEffectiveModulePermission(role: UserRole, moduleId: string): PermissionLevel {
  if ((role as string) === 'admin_sistemas') return 'admin';
  const canonicalId = resolveCanonicalModuleId(moduleId);
  const custom = getCustomRbacMatrix();
  if (custom[role] && custom[role][canonicalId]) {
    return custom[role][canonicalId];
  }
  return getDefaultPermissionLevel(role, canonicalId);
}

export const MODULE_SUB_PERMISSIONS: Record<string, Array<{ key: string; label: string }>> = {
  compras: [
    { key: 'orders', label: 'Órdenes de Compra' },
    { key: 'requisitions', label: 'SOLPED' },
    { key: 'quotes', label: 'Cuadro Comparativo' },
    { key: 'suppliers', label: 'Proveedores' },
    { key: 'matriz_compras', label: 'Matriz BD Compras' },
    { key: 'reports', label: 'Reportes' },
  ],
  contabilidad: [
    { key: 'milestones', label: 'Facturación e Hitos' },
    { key: 'acts', label: 'Actas Digitales' },
    { key: 'cartera', label: 'Cartera & Cobros' },
    { key: 'credit_debit_notes', label: 'Notas C/D' },
    { key: 'accounting_ledger', label: 'Contabilidad NIIF/PUC' },
    { key: 'zero_digitation', label: 'Cero Digitación RUT' },
    { key: 'support_docs', label: 'Doc. Soporte (DSE)' },
    { key: 'fev_radian', label: 'DIAN & RADIAN' },
    { key: 'payroll', label: 'Nómina Electrónica' },
    { key: 'payables', label: 'Cuentas x Pagar' },
    { key: 'cost_centers', label: 'Centros de Costos' },
  ],
  requisiciones: [
    { key: 'despachar_bodega', label: 'Despachar de Bodega' },
  ],
  inventario: [
    { key: 'unified', label: 'Catálogo y Existencias' },
    { key: 'dispatch', label: 'Movimientos / Despachos' },
    { key: 'history', label: 'Kardex Valorizado' },
    { key: 'writeoffs', label: 'Bajas, Calibración y Config.' },
  ],
  proyectos: [
    { key: 'dashboard', label: 'Resumen / Dashboard' },
    { key: 'costos', label: 'Costos / Presupuesto' },
    { key: 'wbs', label: 'Cronograma / WBS' },
    { key: 'entregables', label: 'Entregables' },
    { key: 'bitacora', label: 'Bitácora' },
    { key: 'otrosies', label: 'Otrosíes' },
  ],
  eam: [
    { key: 'activos', label: 'Activos STC y Planes' },
    { key: 'ots', label: 'Órdenes de Trabajo' },
    { key: 'cables', label: 'Cables EN 12927' },
    { key: 'metrologia', label: 'Metrología / Calibración' },
    { key: 'flota', label: 'Flota Vehicular' },
  ],
  empleados: [
    { key: 'empleados', label: 'Directorio & Contratos' },
    { key: 'vacaciones', label: 'Novedades & Vacaciones' },
    { key: 'nomina', label: 'Nómina, PILA & Liquidación' },
    { key: 'movilidad', label: 'Movilidad Internacional' },
    { key: 'encuestas', label: 'Clima Laboral' },
  ],
  cargos: [
    { key: 'cargos', label: 'Cargos ITK' },
    { key: 'vacantes', label: 'Vacantes' },
    { key: 'postulantes', label: 'Postulantes' },
    { key: 'evaluaciones', label: 'Evaluaciones' },
  ],
  hseq: [
    { key: 'permisos', label: 'Permisos ARO / Alturas' },
    { key: 'calidad', label: 'Calidad NC & CAPA' },
    { key: 'ambiental', label: 'Ambiental ISO 14001' },
    { key: 'epp', label: 'Dotación & EPP' },
    { key: 'aptitud', label: 'Aptitud Médica' },
    { key: 'incidentes', label: 'Incidentes Res. 0312' },
    { key: 'ipervr', label: 'Matriz IPEVR GTC 45' },
  ],
  gastos: [
    { key: 'comprobantes', label: 'Comprobantes & Facturas' },
    { key: 'caja_menor', label: 'Caja Menor & Gastos Menores' },
  ],
  'usuarios-ti': [
    { key: 'directorio', label: 'Directorio de Usuarios' },
    { key: 'permisos', label: 'Gobierno de Accesos (RBAC)' },
    { key: 'auditoria', label: 'Historial de Auditoría' },
  ],
  cumplimiento: [
    { key: 'habeas-data', label: 'Ley 1581 / Habeas Data' },
    { key: 'sagrilaft', label: 'SAGRILAFT / PTEE' },
  ],
};

const SUB_PERM_STORAGE_KEY = 'inteckno_rbac_sub_permissions_v1';

export function getStoredSubPermissions(): Record<string, Record<string, boolean>> {
  try {
    const raw = localStorage.getItem(SUB_PERM_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function hasSubPermission(role: UserRole | string, moduleId: string, subKey: string): boolean {
  if (role === 'admin_sistemas') return true;
  const canonicalId = resolveCanonicalModuleId(moduleId);
  const all = getStoredSubPermissions();
  const roleMap = all[role] || {};
  const fullKey = `${canonicalId}.${subKey}`;
  if (fullKey in roleMap) return Boolean(roleMap[fullKey]);
  return true;
}

export function setRoleSubPermission(role: UserRole | string, moduleId: string, subKey: string, allowed: boolean): void {
  const canonicalId = resolveCanonicalModuleId(moduleId);
  const all = getStoredSubPermissions();
  const roleMap = { ...(all[role] || {}), [`${canonicalId}.${subKey}`]: allowed };
  const next = { ...all, [role]: roleMap };
  try {
    localStorage.setItem(SUB_PERM_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

export interface SystemHubSubModule {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  icon: any;
}

export interface SystemHub {
  id: string;
  label: string;
  tagline: string;
  icon: any;
  areaId: AreaId;
  accentColor: string;
  bgBadge: string;
  defaultModuleId: string;
  subModules: SystemHubSubModule[];
}

export const SYSTEM_HUBS: SystemHub[] = [
  {
    id: 'empresa',
    label: 'Colaboración & Herramientas',
    tagline: 'Herramientas transversales y de equipo STC',
    icon: MessageSquare,
    areaId: 'empresa',
    accentColor: '#00668F',
    bgBadge: 'bg-sky-100/70 text-sky-800',
    defaultModuleId: 'conversaciones',
    subModules: [
      { id: 'conversaciones', label: 'Conversaciones', shortLabel: 'Chat', description: 'Canales internos y mensajería directa', icon: MessageSquare },
      { id: 'documentos', label: 'Gestión Documental', shortLabel: 'Documentos', description: 'Planos CAD, manuales y certificados STC', icon: FileText },
      { id: 'calendario', label: 'Calendario de Visitas', shortLabel: 'Calendario', description: 'Cronograma de visitas a campo e hitos', icon: Calendar },
      { id: 'actividades', label: 'Actividades & Tareas', shortLabel: 'Tareas', description: 'To-Dos y compromisos operativos', icon: CheckSquare },
    ],
  },
  {
    id: 'gobierno',
    label: 'Gobierno TI & Cumplimiento',
    tagline: 'Control de accesos, SAGRILAFT/PTEE y saldos iniciales',
    icon: ShieldCheck,
    areaId: 'gobierno',
    accentColor: '#0F172A',
    bgBadge: 'bg-slate-200/70 text-slate-900',
    defaultModuleId: 'usuarios-ti',
    subModules: [
      { id: 'usuarios-ti', label: 'Gestión Usuarios TI', shortLabel: 'Usuarios TI', description: 'Control de accesos y cuentas', icon: ShieldCheck },
      { id: 'cumplimiento', label: 'Cumplimiento & SAGRILAFT', shortLabel: 'Cumplimiento', description: 'Oficialía de cumplimiento, PTEE y auditoría', icon: ShieldCheck },
      { id: 'saldos-iniciales', label: 'Arranque & Saldos Iniciales', shortLabel: 'Saldos Iniciales', description: 'Migración real de empresa y saldos iniciales', icon: Database },
    ],
  },
  {
    id: 'comercial',
    label: 'Gestión Comercial',
    tagline: 'Prospección, cotizaciones y relaciones con clientes',
    icon: Briefcase,
    areaId: 'comercial',
    accentColor: '#DC2626',
    bgBadge: 'bg-rose-100/70 text-rose-800',
    defaultModuleId: 'crm',
    subModules: [
      { id: 'crm', label: 'Pipeline Oportunidades', shortLabel: 'Pipeline', description: 'Licitaciones y embudo comercial STC', icon: Briefcase },
      { id: 'contactos', label: 'Directorio Contactos', shortLabel: 'Contactos', description: 'Operadores, clientes y aliados', icon: Users },
    ],
  },
  {
    id: 'operaciones',
    label: 'Proyectos & Ingeniería',
    tagline: 'Maestro de proyectos, WBS y valor ganado EVM',
    icon: FolderKanban,
    areaId: 'operaciones',
    accentColor: '#16A34A',
    bgBadge: 'bg-emerald-100/70 text-emerald-800',
    defaultModuleId: 'proyectos',
    subModules: [
      { id: 'proyectos', label: 'Maestro de Proyectos', shortLabel: 'Proyectos', description: 'Control de proyectos STC y EVM', icon: FolderKanban },
      { id: 'planeacion', label: 'Planeación & Gantt', shortLabel: 'Planeación', description: 'Cronograma de actividades, ruta crítica y WBS', icon: CalendarRange },
      { id: 'registro-horas', label: 'Registro de Horas', shortLabel: 'Horas', description: 'Control de Horas-Hombre de campo', icon: Clock },
      { id: 'eam-operaciones', label: 'EAM, Metrología y Flota', shortLabel: 'EAM & Flota', description: 'Activos STC, OTs, Cables EN 12927, Metrología y Flota', icon: Wrench },
    ],
  },
  {
    id: 'abastecimiento',
    label: 'Abastecimiento & Almacén',
    tagline: 'Compras homologadas, existencias críticas y trazabilidad',
    icon: ShoppingCart,
    areaId: 'abastecimiento',
    accentColor: '#D97706',
    bgBadge: 'bg-amber-100/70 text-amber-800',
    defaultModuleId: 'compras',
    subModules: [
      { id: 'compras', label: 'Órdenes de Compra', shortLabel: 'Compras OC', description: 'Gestión de proveedores y aprobación GM', icon: ShoppingCart },
      { id: 'inventario', label: 'Inventario & Kardex', shortLabel: 'Inventario', description: 'Existencias de repuestos críticos STC', icon: Package },
      { id: 'requisiciones', label: 'Pedir Materiales (SOLPED)', shortLabel: 'SOLPED', description: 'Solicitudes de materiales y repuestos', icon: ShoppingCart },
    ],
  },
  {
    id: 'talento',
    label: 'Talento Humano & SST',
    tagline: 'Personal técnico, cargos, licencias de alturas y nómina',
    icon: UserCheck,
    areaId: 'talento',
    accentColor: '#4B5563',
    bgBadge: 'bg-slate-200/70 text-slate-800',
    defaultModuleId: 'empleados',
    subModules: [
      { id: 'empleados', label: 'Personal Técnico & Licencias', shortLabel: 'Colaboradores', description: 'Fichas, licencias de alturas y exámenes', icon: UserCheck },
      { id: 'cargos', label: 'Cargos & Reclutamiento IA', shortLabel: 'Cargos / Vacantes', description: 'Estructura organizacional y perfiles', icon: Briefcase },
      { id: 'vacaciones', label: 'Control de Vacaciones', shortLabel: 'Vacaciones', description: 'Programación de descansos y solicitudes', icon: Palmtree },
      { id: 'hseq', label: 'Centro HSEQ, Calidad & Ambiental', shortLabel: 'HSEQ / SGI', description: 'Permisos ARO, NC/CAPA, ISO 14001 y EPP', icon: ShieldCheck },
      { id: 'nomina', label: 'Nómina Técnica de Campo', shortLabel: 'Nómina', description: 'Cálculo de horas, recargos y asignaciones', icon: Coins },
    ],
  },
  {
    id: 'financiera',
    label: 'Finanzas & Facturación',
    tagline: 'Facturación de hitos, viáticos de campo y tableros',
    icon: Calculator,
    areaId: 'financiera',
    accentColor: '#EA580C',
    bgBadge: 'bg-orange-100/70 text-orange-800',
    defaultModuleId: 'contabilidad',
    subModules: [
      { id: 'contabilidad', label: 'Facturación & Cartera', shortLabel: 'Facturación', description: 'Facturación oportuna tras hito (Regla 48h)', icon: Calculator },
      { id: 'gastos', label: 'Gastos & Viáticos de Campo', shortLabel: 'Gastos Viáticos', description: 'Legalización fotográfica y centros de costos', icon: Receipt },
      { id: 'tableros', label: 'Tableros de Control & EBITDA', shortLabel: 'Dashboard KPIs', description: 'Rentabilidad de proyectos y margen real EAC', icon: LayoutDashboard },
    ],
  },
  {
    id: 'internacional',
    label: 'Negocios Internacionales',
    tagline: 'Radar de licitaciones globales y calculadora de exportación',
    icon: Globe2,
    areaId: 'internacional',
    accentColor: '#00668F',
    bgBadge: 'bg-sky-100 text-[#00668F]',
    defaultModuleId: 'radar-oportunidades',
    subModules: [
      { id: 'radar-oportunidades', label: 'Radar de Licitaciones Globales', shortLabel: 'Radar Licitaciones', description: 'Monitoreo de licitaciones y proyectos STC', icon: Radar },
      { id: 'calculadora-precios', label: 'Calculadora de Exportación', shortLabel: 'Incoterms 2020', description: 'Cotizaciones en USD con Incoterms y aranceles', icon: Calculator },
    ],
  },
];

export function getHubForModule(moduleId: string): SystemHub | undefined {
  return SYSTEM_HUBS.find((hub) => hub.subModules.some((m) => m.id === moduleId));
}

export function getUserAccessibleHubs(role: UserRole): SystemHub[] {
  return SYSTEM_HUBS.map((hub) => {
    const visibleSubs = hub.subModules.filter((sub) => canUserAccessModule(role, sub.id));
    if (visibleSubs.length === 0) return null;
    const defaultMod = canUserAccessModule(role, hub.defaultModuleId)
      ? hub.defaultModuleId
      : visibleSubs[0].id;
    return {
      ...hub,
      defaultModuleId: defaultMod,
      subModules: visibleSubs,
    };
  }).filter((h): h is SystemHub => h !== null);
}
