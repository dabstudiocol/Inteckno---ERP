import React from 'react';
import { ErpProvider, useErp } from './core/storage/erpStore';
import { AppShell } from './components/layout/AppShell';
import { LoginView } from './components/auth/LoginView';
import { ErrorBoundary } from './components/common/ErrorBoundary';

// Módulos Especializados con Code-Splitting Dinámico (React.lazy) para Carga Instantánea en Firebase Hosting
const CrmModule = React.lazy(() => import('./modules/commercial/CrmModule').then((m) => ({ default: m.CrmModule })));
const ConversacionesModule = React.lazy(() => import('./modules/collaboration/ConversacionesModule').then((m) => ({ default: m.ConversacionesModule })));
const EdmsModule = React.lazy(() => import('./modules/edms/EdmsModule').then((m) => ({ default: m.EdmsModule })));
const CalendarioModule = React.lazy(() => import('./modules/collaboration/CalendarioModule').then((m) => ({ default: m.CalendarioModule })));
const ActividadesModule = React.lazy(() => import('./modules/collaboration/ActividadesModule').then((m) => ({ default: m.ActividadesModule })));
const InternationalModule = React.lazy(() => import('./modules/international/InternationalModule').then((m) => ({ default: m.InternationalModule })));
const TalentoHumanoModule = React.lazy(() => import('./modules/hr/TalentoHumanoModule').then((m) => ({ default: m.TalentoHumanoModule })));
const ProjectsModule = React.lazy(() => import('./modules/projects/ProjectsModule').then((m) => ({ default: m.ProjectsModule })));
const ProcurementModule = React.lazy(() => import('./modules/procurement/ProcurementModule').then((m) => ({ default: m.ProcurementModule })));
const InventoryModule = React.lazy(() => import('./modules/inventory/InventoryModule').then((m) => ({ default: m.InventoryModule })));
const TimesheetModule = React.lazy(() => import('./modules/timesheet/TimesheetModule').then((m) => ({ default: m.TimesheetModule })));
const ExpensesModule = React.lazy(() => import('./modules/expenses/ExpensesModule').then((m) => ({ default: m.ExpensesModule })));
const BillingModule = React.lazy(() => import('./modules/billing/BillingModule').then((m) => ({ default: m.BillingModule })));
const DashboardModule = React.lazy(() => import('./modules/dashboard/DashboardModule').then((m) => ({ default: m.DashboardModule })));
const UserProfileModule = React.lazy(() => import('./modules/governance/UserProfileModule').then((m) => ({ default: m.UserProfileModule })));
const UserManagementModule = React.lazy(() => import('./modules/governance/UserManagementModule').then((m) => ({ default: m.UserManagementModule })));
const CargosModule = React.lazy(() => import('./modules/hr/CargosModule').then((m) => ({ default: m.CargosModule })));
const RequisitionsModule = React.lazy(() => import('./modules/requisitions/RequisitionsModule').then((m) => ({ default: m.RequisitionsModule })));
const OpeningBalancesWizardModule = React.lazy(() => import('./modules/system/OpeningBalancesWizardModule').then((m) => ({ default: m.OpeningBalancesWizardModule })));
const ComplianceModule = React.lazy(() => import('./modules/compliance/ComplianceModule').then((m) => ({ default: m.ComplianceModule })));
const EamOperationsModule = React.lazy(() => import('./modules/eam/EamOperationsModule').then((m) => ({ default: m.EamOperationsModule })));
const HseqModule = React.lazy(() => import('./modules/hseq/HseqModule').then((m) => ({ default: m.HseqModule })));

import { Forbidden403View } from './components/common/Forbidden403View';
import { canUserAccessModule, getUserAccessibleAreas, resolveCanonicalModuleId, useRbacSync, getHubForModule } from './core/auth/rbac';

const MainContent: React.FC = () => {
  const { activeModuleId, isAuthenticated, currentUser, setActiveModule, navigateWithContext } = useErp();
  useRbacSync();

  // -------------------------------------------------------------------------
  // INTEGRACIÓN NATIVA CON HISTORY API (pushState, replaceState & popstate)
  // -------------------------------------------------------------------------
  const isHandlingPopStateRef = React.useRef(false);
  const isInitialMountRef = React.useRef(true);

  // 1. Al montar (Mount): Hidratar estado a partir de los parámetros de la URL
  React.useEffect(() => {
    if (!isAuthenticated) return;

    const params = new URLSearchParams(window.location.search);
    const urlModule = params.get('module') || params.get('modulo');
    const urlProjectId = params.get('projectId') || params.get('id');
    const urlTab = params.get('tab');

    if (urlModule) {
      const canonical = resolveCanonicalModuleId(urlModule);
      if (canonical && canonical !== activeModuleId) {
        if (urlProjectId && (canonical === 'proyectos' || canonical === 'projects')) {
          navigateWithContext(canonical, 'view_project', { projectId: urlProjectId, tab: urlTab || 'dashboard' });
        } else {
          setActiveModule(canonical);
        }
      } else if (urlProjectId && (activeModuleId === 'proyectos' || activeModuleId === 'projects')) {
        navigateWithContext(activeModuleId, 'view_project', { projectId: urlProjectId, tab: urlTab || 'dashboard' });
      }
    }

    // Dejar asentado el punto de partida en el historial
    const hub = getHubForModule(urlModule || activeModuleId);
    const initialRoute = {
      area: hub?.id || 'empresa',
      module: urlModule || activeModuleId,
      projectId: urlProjectId || undefined,
      tab: urlTab || undefined,
    };
    window.history.replaceState(initialRoute, '', window.location.href);
    isInitialMountRef.current = false;
  }, [isAuthenticated]);

  // 2. Al cambiar de módulo: Sincronizar URL con pushState
  React.useEffect(() => {
    if (!isAuthenticated || isInitialMountRef.current) return;

    if (isHandlingPopStateRef.current) {
      isHandlingPopStateRef.current = false;
      return;
    }

    const hub = getHubForModule(activeModuleId);
    const currentParams = new URLSearchParams(window.location.search);
    const prevModule = currentParams.get('module');

    if (prevModule !== activeModuleId) {
      const newParams = new URLSearchParams();
      if (hub?.id) newParams.set('area', hub.id);
      newParams.set('module', activeModuleId);

      const nextUrl = `${window.location.pathname}?${newParams.toString()}`;
      window.history.pushState(
        {
          area: hub?.id || 'empresa',
          module: activeModuleId,
        },
        '',
        nextUrl
      );
    }
  }, [activeModuleId, isAuthenticated]);

  // 3. Listener popstate: Botones Atrás / Adelante del navegador y gestos móviles
  React.useEffect(() => {
    const handlePopState = (e: PopStateEvent) => {
      const params = new URLSearchParams(window.location.search);
      const state = e.state || {};
      const targetModule = state.module || params.get('module') || 'dashboard';
      const targetProjectId = state.projectId || params.get('projectId');
      const targetTab = state.tab || params.get('tab');

      isHandlingPopStateRef.current = true;
      const canonical = resolveCanonicalModuleId(targetModule);

      if (targetProjectId && (canonical === 'proyectos' || canonical === 'projects')) {
        navigateWithContext(canonical, 'view_project', { projectId: targetProjectId, tab: targetTab || 'dashboard' });
      } else {
        setActiveModule(canonical);
        // Si salimos del detalle de proyecto a proyectos general, limpiar proyecto en context
        if (canonical === 'proyectos' || canonical === 'projects') {
          navigateWithContext(canonical, 'close_project', {});
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [setActiveModule, navigateWithContext]);

  if (!isAuthenticated) {
    return <LoginView />;
  }

  // Auditoría Práctica Parte 6: Blindaje de Roles y Guardián de Rutas (Route Guard)
  // Previene 'Security by Obscurity' si un usuario digita o fuerza la URL de costos, nómina o tableros
  const role = currentUser?.role || 'tecnico_stc';
  const canonicalModuleId = resolveCanonicalModuleId(activeModuleId);
  const isAuthorized = canUserAccessModule(role, canonicalModuleId);

  if (!isAuthorized) {
    const accessibleAreas = getUserAccessibleAreas(role);
    const fallbackModuleId = accessibleAreas[0]?.modules[0]?.id || 'perfil';
    return (
      <AppShell activeTitle="403 Acceso Denegado" activeSubtitle="Violación de Control de Acceso RBAC">
        <Forbidden403View
          moduleName={canonicalModuleId.toUpperCase()}
          userRole={currentUser?.roleLabel || role}
          onGoBack={() => setActiveModule(fallbackModuleId)}
        />
      </AppShell>
    );
  }

  const getModuleInfo = () => {
    switch (canonicalModuleId) {
      // 1. MÓDULOS INTECKNO (TRANSVERSALES)
      case 'conversaciones':
      case 'chat':
      case 'mensajes':
        return {
          title: 'Conversaciones Internas',
          subtitle: 'Canales de comunicación directa de equipo STC',
          component: <ConversacionesModule />,
        };
      case 'documentos':
      case 'documents':
      case 'archivos':
        return {
          title: 'Gestión Documental & Planos',
          subtitle: 'Planos CAD, manuales STC, certificados HSEQ y carpetas por proyecto',
          component: <EdmsModule />,
        };
      case 'calendario':
      case 'calendar':
        return {
          title: 'Calendario de Operaciones',
          subtitle: 'Cronograma mensual de visitas a campo, paradas programadas e hitos',
          component: <CalendarioModule />,
        };
      case 'actividades':
      case 'tasks':
      case 'todos':
        return {
          title: 'Actividades Pendientes',
          subtitle: 'Control de compromisos, tareas operativas, To-Dos y asignación',
          component: <ActividadesModule />,
        };
      case 'cargos':
      case 'positions':
        return {
          title: 'Gestión de Cargos, Vacantes & Reclutamiento IA',
          subtitle: 'Estructuración organizacional, fichas de 8 pilares, evaluación de CVs con LUC-IA-NA y evaluaciones de desempeño',
          component: <CargosModule />,
        };
      case 'perfil':
      case 'profile':
        return {
          title: 'Mi Perfil & Configuración de Cuenta',
          subtitle: 'Datos personales, contraseña, foto corporativa y registros de seguridad',
          component: <UserProfileModule />,
        };
      case 'requisiciones':
      case 'requisitions':
      case 'solped':
        return {
          title: 'Peticiones de Compra y Solicitudes de Materiales',
          subtitle: 'Creación y seguimiento de solicitudes de materiales de proyectos y oficinas para Abastecimiento',
          component: <RequisitionsModule />,
        };
      case 'usuarios-ti':
      case 'users':
      case 'usuarios':
        return {
          title: 'Administración de Usuarios TI',
          subtitle: 'Control de accesos, creación de cuentas y reseteo de contraseñas de personal',
          component: <UserManagementModule />,
        };
      case 'saldos-iniciales':
      case 'onboarding-saldos':
        return {
          title: 'Asistente de Arranque & Saldos Iniciales',
          subtitle: 'Migración operativa y financiera desde Excel/papel hacia Firestore sin datos de ejemplo',
          component: <OpeningBalancesWizardModule />,
        };
      case 'cumplimiento':
      case 'compliance':
      case 'sagrilaft':
      case 'habeas-data':
        return {
          title: 'Cumplimiento Corporativo (Ley 1581 & SAGRILAFT/PTEE)',
          subtitle: 'Oficialía de cumplimiento, solicitudes ARCO, incidentes SIC y debida diligencia de terceros',
          component: <ComplianceModule />,
        };

      // 2. LA GESTIÓN COMERCIAL
      case 'crm':
      case 'commercial':
      case 'comercial':
      case 'pipeline':
        return {
          title: 'CRM - Pipeline de Oportunidades & Licitaciones',
          subtitle: 'Seguimiento por etapas a propuestas y contratos para sistemas de cable STC',
          component: <CrmModule activeTab="pipeline" />,
        };
      case 'contratos':
      case 'contracts':
      case 'contratos_rup':
        return {
          title: 'Contratos, Pólizas & RUP',
          subtitle: 'Gestión contractual, amparos, otrosíes, cupo RUP y custodia EDMS',
          component: <CrmModule activeTab="contratos" />,
        };
      case 'contactos':
      case 'contacts':
      case 'clientes':
        return {
          title: 'Directorio de Contactos Comerciales',
          subtitle: 'Directorio de operadores, clientes estratégicos y aliados de teleféricos',
          component: <CrmModule activeTab="contactos" />,
        };
      // 3. INGENIERÍA Y OPERACIONES EN CAMPO
      case 'proyectos':
      case 'projects':
        return {
          title: 'Proyectos STC y Control Operativo',
          subtitle: 'Maestro de proyectos, gestión por Valor Ganado (EVM) y reportes diarios DDR',
          component: <ProjectsModule initialView="list" />,
        };
      case 'planeacion':
      case 'planning':
      case 'gantt':
      case 'wbs':
        return {
          title: 'Planeación & Cronograma Gantt',
          subtitle: 'Diagrama de Gantt interactivo, ruta crítica WBS y dependencias de ingeniería',
          component: <ProjectsModule initialView="gantt" />,
        };
      case 'registro-horas':
      case 'timesheet':
      case 'horas':
      case 'timesheets':
        return {
          title: 'Registro de Horas de Campo',
          subtitle: 'Control de Horas-Hombre (HH) con imputación a proyectos',
          component: <TimesheetModule />,
        };
      case 'eam-operaciones':
      case 'mantenimiento':
      case 'eam':
      case 'flota':
      case 'metrologia':
        return {
          title: 'EAM, Metrología y Flota STC',
          subtitle: 'Activos de transporte por cable, órdenes de trabajo, inspección EN 12927, calibración y flota',
          component: <EamOperationsModule />,
        };
      // 4. ABASTECIMIENTO Y LOGÍSTICA
      case 'compras':
      case 'procurement':
      case 'orders':
      case 'purchase-orders':
        return {
          title: 'Compras y Proveedores',
          subtitle: 'Órdenes de compra homologadas y regla de aprobación GM > USD $2.000',
          component: <ProcurementModule />,
        };
      case 'inventario':
      case 'inventory':
      case 'almacen':
      case 'stock':
      case 'bodega':
        return {
          title: 'Inventario Técnico & Repuestos STC',
          subtitle: 'Stock en bodega, control de mínimos y trazabilidad de piezas',
          component: <InventoryModule initialTab="unified" />,
        };

      // 5. SOPORTE TRANSVERSAL: TALENTO HUMANO Y SST
      case 'empleados':
      case 'employees':
      case 'hr':
      case 'talento-humano':
        return {
          title: 'Personal Técnico & Certificaciones',
          subtitle: 'Fichas técnicas, licencias de trabajo en alturas y exámenes médicos',
          component: <TalentoHumanoModule initialTab="empleados" />,
        };
      case 'vacaciones':
      case 'vacations':
        return {
          title: 'Control de Vacaciones',
          subtitle: 'Programación de descansos y solicitudes de personal técnico',
          component: <TalentoHumanoModule initialTab="vacaciones" />,
        };
      case 'encuestas':
      case 'sst':
      case 'hseq':
      case 'hseq-gate':
        return {
          title: 'Centro Unificado HSEQ, Calidad & Ambiental',
          subtitle: 'Permisos ARO en alturas, NC/CAPA, ISO 14001, Dotación EPP e indicadores SST',
          component: <HseqModule />,
        };
      case 'nomina':
      case 'payroll':
        return {
          title: 'Nómina Técnica de Campo',
          subtitle: 'Cálculo de horas, recargos y asignaciones salariales por proyecto',
          component: <TalentoHumanoModule initialTab="nomina" />,
        };

      // 6. GESTIÓN ADMINISTRATIVA Y FINANCIERA
      case 'contabilidad':
      case 'billing':
      case 'facturacion':
      case 'invoices':
      case 'firma-electronica':
      case 'signatures':
      case 'acts':
      case 'actas': {
        const isActsView = ['firma-electronica', 'signatures', 'acts', 'actas'].includes(activeModuleId);
        return {
          title: isActsView ? 'Firma Electrónica & Actas de Recibo' : 'Facturación y Contabilidad (Regla 48h)',
          subtitle: isActsView
            ? 'Actas de entrega, hitos firmados digitalmente y validez jurídica'
            : 'Hitos contractuales cumplidos, actas de recibo y facturación DIAN',
          component: <BillingModule initialView={isActsView ? 'acts' : 'invoices'} />,
        };
      }
      case 'gastos':
      case 'expenses':
      case 'viaticos':
      case 'caja-menor':
        return {
          title: 'Gastos y Viáticos de Campo',
          subtitle: 'Legalización con comprobante fotográfico y centros de costos',
          component: <ExpensesModule />,
        };
      case 'tableros':
      case 'dashboard':
      case 'kpis':
      case 'indicadores':
        return {
          title: 'Tableros de Control & EBITDA',
          subtitle: 'EBITDA, rentabilidad de proyectos y métricas de desempeño',
          component: <DashboardModule />,
        };

      // 7. NEGOCIOS INTERNACIONALES
      case 'calculadora-precios':
      case 'international':
      case 'calculator':
      case 'calculadora':
        return {
          title: 'Calculadora de Exportación & Incoterms',
          subtitle: 'Cotizaciones técnicas y financieras en USD con Incoterms 2020 y aranceles',
          component: <InternationalModule initialView="calculadora" />,
        };
      case 'radar-oportunidades':
      case 'leads-internacionales':
      case 'radar':
      case 'licitaciones':
        return {
          title: 'Radar de Oportunidades & Licitaciones Globales',
          subtitle: 'Inteligencia artificial explorando licitaciones, compras de repuestos y proyectos STC en todo el mundo',
          component: <InternationalModule initialView="radar" />,
        };

      default:
        return {
          title: 'Proyectos STC y Operaciones',
          subtitle: 'Panorama general de proyectos activos en teleféricos',
          component: <ProjectsModule />,
        };
    }
  };

  const current = getModuleInfo();

  return (
    <AppShell activeTitle={current.title} activeSubtitle={current.subtitle}>
      <ErrorBoundary fallbackTitle={`Error en ${current.title}`}>
        <React.Suspense
          fallback={
            <div className="flex items-center justify-center py-20 text-xs font-semibold text-slate-500">
              Cargando módulo {current.title}...
            </div>
          }
        >
          {current.component}
        </React.Suspense>
      </ErrorBoundary>
    </AppShell>
  );
};

export function App() {
  return (
    <ErrorBoundary fallbackTitle="Error al inicializar Inteckno ERP">
      <ErpProvider>
        <ErrorBoundary fallbackTitle="Error en vista principal">
          <MainContent />
        </ErrorBoundary>
      </ErpProvider>
    </ErrorBoundary>
  );
}

export default App;
