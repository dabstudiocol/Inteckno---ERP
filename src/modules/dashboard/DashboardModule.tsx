import React, { useState, useMemo, useEffect } from 'react';
import { Sprint33ExecutiveBiPanel } from './Sprint33ExecutiveBiPanel';
import {
  FolderKanban,
  Clock,
  ShoppingCart,
  Package,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  FileText,
  ShieldAlert,
  ArrowUpRight,
  ShieldCheck,
  Receipt,
  Sparkles,
  Calendar,
  AlertTriangle,
  Coins,
  DollarSign,
  PieChart,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { PastelMetricCard } from '../../components/ui/PastelMetricCard';
import { DarkActionCard } from '../../components/ui/DarkActionCard';
import { LightTable } from '../../components/ui/LightTable';
import { BusinessRulesEngine } from '../../core/rules/businessRules';
import { getStoredTRM, isUsingFallbackTRM, formatCOP, formatUSD } from '../../core/services/trmService';
import type { JournalEntry } from '../../types/accounting';
import { subscribeJournalEntries } from '../billing/services/accountingRepository';
import { computeExecutiveBiMetrics } from './biMetricsEngine';
import { calculateProjectFinancials } from '../../core/services/projectFinancialEngine';
import { DataGuardianBackupsModal } from '../../components/common/DataGuardianBackupsModal';

export const DashboardModule: React.FC = () => {
  const [isBackupsModalOpen, setIsBackupsModalOpen] = useState(false);
  const {
    currentUser,
    projects,
    tasks = [],
    purchaseOrders,
    timesheets,
    milestones,
    requisitions,
    equipment,
    employees,
    partners,
    users,
    expenses = [],
    setActiveModule,
    approveTimesheet,
    approvePurchaseOrderGM,
    signMilestoneAct,
    navigateWithContext,
  } = useErp();

  // =========================================================================
  // MOTOR FINANCIERO: EBITDA CORPORATIVO Y CASCADA DE RENTABILIDAD OPERACIONAL
  // =========================================================================
  const trm = getStoredTRM();
  const isFallbackTrm = isUsingFallbackTRM();
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);

  useEffect(() => {
    const unsub = subscribeJournalEntries(setJournalEntries);
    return () => {
      if (unsub) unsub();
    };
  }, []);

  const biMetrics = useMemo(
    () =>
      computeExecutiveBiMetrics({
        projects,
        purchaseOrders,
        milestones,
        expenses,
        journalEntries,
        trmCOP: trm,
      }),
    [projects, purchaseOrders, milestones, expenses, journalEntries, trm]
  );

  const {
    invoicedRevenueCOP: totalInvoicedRevenueCOP,
    effectiveRevenueCOP,
    directCostsCOP: totalDirectCostsCOP,
    grossProfitCOP,
    grossMarginPercent,
    operatingExpensesCOP: totalOperatingExpensesCOP,
    ebitdaCOP,
    ebitdaMarginPercent,
    ebitdaUSD,
  } = biMetrics;

  // Métricas calculadas en tiempo real
  const activeProjects = projects.filter((p) => p.status === 'active');
  const pendingTimesheets = timesheets.filter((t) => t.status === 'submitted');
  const pendingGmPOs = purchaseOrders.filter((p) => p.status === 'pending_gm_approval');
  const countdownMilestones = milestones.filter(
    (m) => m.acceptanceActSigned && !m.invoiceIssued && m.invoiceDeadlineTimestamp
  );

  // Salud general de la cartera de proyectos
  const avgSpi = (
    projects.reduce((acc, p) => acc + p.spi, 0) / (projects.length || 1)
  ).toFixed(2);
  const projectsWithCpi = projects.filter((p) => p.cpi !== null && p.cpi !== undefined);
  const avgCpi = projectsWithCpi.length > 0
    ? (projectsWithCpi.reduce((acc, p) => acc + (p.cpi ?? 0), 0) / projectsWithCpi.length).toFixed(2)
    : 'N/D';

  const numericCpi = parseFloat(avgCpi);
  const cpiSavings = isNaN(numericCpi)
    ? 'Sin costos registrados'
    : numericCpi > 1
    ? `+${Math.round((numericCpi - 1) * 100)}% Ahorro`
    : numericCpi < 1
    ? `-${Math.round((1 - numericCpi) * 100)}% Desviación`
    : 'Presupuestado';

  const firstCountdown = countdownMilestones[0];
  const firstCountdownRemaining = firstCountdown
    ? BusinessRulesEngine.calculateInvoiceCountdown(
        firstCountdown.acceptanceActSigned,
        firstCountdown.invoiceDeadlineTimestamp ? firstCountdown.invoiceDeadlineTimestamp - 48 * 3600 * 1000 : undefined
      )
    : null;

  // Compuertas de Calidad con datos reales
  const totalStaffCount = (employees && employees.length > 0) ? employees.length : 0;
  const validStaffCount = (employees && employees.length > 0)
    ? employees.filter((e) => e.heightCertStatus !== 'vencido' && e.medicalExamStatus !== 'vencido').length
    : 0;

  const totalEquipCount = equipment.length;
  const validEquipCount = equipment.filter(
    (e) => e.isCalibrated && (!e.calibrationExpiry || new Date(e.calibrationExpiry).getTime() > Date.now())
  ).length;

  const totalPartnersCount = partners.length;
  const approvedPartnersCount = partners.filter((p) => p.type === 'supplier' || p.type === 'both').length;

  // Acción principal destacada para la Tarjeta Oscura (CTA) según el rol
  const getContextualCTA = () => {
    switch (currentUser.role) {
      case 'tecnico_stc':
        return {
          title: 'Registrar Jornada de Campo',
          subtitle: `Estás asignado a "${activeProjects[0]?.name || 'Servicio STC'}". Reporta tus horas en 3 toques.`,
          buttonText: 'Registrar Horas Ahora',
          action: () => setActiveModule('timesheet'),
          tag: 'Mi Tarea Principal',
        };
      case 'gerente_general':
        return {
          title: pendingGmPOs.length > 0
            ? `${pendingGmPOs.length} Compra(s) sobre Umbral USD $2.000`
            : 'Revisión Estratégica STC',
          subtitle: pendingGmPOs.length > 0
            ? `La orden ${pendingGmPOs[0].orderNumber} (${pendingGmPOs[0].supplierName}) por USD $${pendingGmPOs[0].totalAmountUSD.toLocaleString()} requiere tu Visto Bueno.`
            : `Todos los proyectos operan dentro de los márgenes previstos (SPI promedio ${avgSpi}).`,
          buttonText: pendingGmPOs.length > 0 ? 'Revisar y Autorizar Compra' : 'Ver Panel de Proyectos',
          action: () => setActiveModule(pendingGmPOs.length > 0 ? 'procurement' : 'projects'),
          tag: 'Dirección General',
        };
      case 'gerente_administrativa':
        return {
          title: countdownMilestones.length > 0
            ? 'Facturación Oportuna: Cuenta 48h Activa'
            : 'Flujo de Caja y Cartera',
          subtitle: firstCountdown
            ? `El Hito "${firstCountdown.title}" tiene el acta firmada por el cliente. Quedan ${firstCountdownRemaining?.hoursRemaining || 0}h para facturar.`
            : 'No hay actas pendientes de facturación en el sistema.',
          buttonText: countdownMilestones.length > 0 ? 'Ver Cuenta Regresiva' : 'Revisar Hitos',
          action: () => setActiveModule('billing'),
          tag: 'Procedimiento 2.4',
        };
      case 'hseq':
        return {
          title: 'Control de Liberaciones HSEQ',
          subtitle: 'Verifica vigencia de ARL, EPS y cursos de alturas antes de que los técnicos suban a pilonas.',
          buttonText: 'Verificar Cuadrilla',
          action: () => setActiveModule('hseq-gate'),
          tag: 'Política Cero Tolerancia',
        };
      default:
        return {
          title: pendingTimesheets.length > 0
            ? `${pendingTimesheets.length} Reportes de Horas por Validar`
            : 'Reporte Diario de Avances (DDR)',
          subtitle: pendingTimesheets.length > 0
            ? 'Valida las horas reportadas por la cuadrilla de campo para acreditar el avance físico (EV).'
            : 'Revisa el avance de los proyectos y las curvas de valor ganado.',
          buttonText: pendingTimesheets.length > 0 ? 'Aprobar Horas de Cuadrilla' : 'Ver Proyectos',
          action: () => setActiveModule(pendingTimesheets.length > 0 ? 'timesheet' : 'projects'),
          tag: 'Jefatura de Proyectos',
        };
    }
  };

  const cta = getContextualCTA();

  return (
    <div className="space-y-4 sm:space-y-5 animate-in fade-in duration-200">
      
      {/* Saludo Personalizado y Resumen de Estado en Tarjeta Bento Blanca */}
      <div className="bg-white border border-[rgba(17,24,39,0.08)] rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight">
            Hola, {currentUser.name.split(' ')[0]} 👋
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 font-medium mt-1">
            {currentUser.roleLabel} • Aquí está tu panorama y prioridades operativas para hoy.
          </p>
        </div>

        {/* Chip de Única Fuente de Verdad */}
        <div className="flex items-center gap-2.5 flex-wrap self-start sm:self-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gray-50 text-gray-700 border border-gray-200 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Única Fuente de Verdad Conectada</span>
          </div>

          <button
            onClick={() => setIsBackupsModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#18181B] text-white hover:bg-black text-xs font-semibold transition-all cursor-pointer shadow-2xs"
            title="Ver instantáneas de respaldo y puntos de control (Regla 14)"
          >
            <ShieldCheck size={15} className="text-[#E5F972]" />
            <span>Guardián de Datos</span>
          </button>
        </div>
      </div>

      {/* SECCIÓN EJECUTIVA: EBITDA CORPORATIVO Y CASCADA DE RENTABILIDAD */}
      <div className="bg-[#262930] text-[#E5E7EB] rounded-2xl p-5 sm:p-6 space-y-4 border-none shadow-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-none">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-[rgba(16,185,129,0.22)] text-[#6EE7B7] shrink-0 border-none">
              <Coins size={22} className="text-[#6EE7B7]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-base sm:text-xl font-bold tracking-tight text-[#FFFFFF]">EBITDA & Desempeño Operacional</h3>
                <span className="text-[11px] font-bold px-3 py-0.5 rounded-full bg-[rgba(16,185,129,0.24)] text-[#6EE7B7] whitespace-nowrap shrink-0 border-none">
                  Margen {ebitdaMarginPercent.toFixed(1)}%
                </span>
              </div>
              <p className="text-xs text-[#B0B7C3] mt-0.5">
                Utilidad Operacional consolidada en tiempo real.
              </p>
            </div>
          </div>

          <div className="text-right px-4 py-2.5 rounded-2xl self-start sm:self-auto bg-[#323640] border-none">
            <span className="text-[11px] text-[#B0B7C3] block font-medium">
              {isFallbackTrm ? 'TRM Referencia:' : 'TRM Aplicada:'} {formatCOP(trm)}
            </span>
            <span className="text-xs font-bold text-[#FFFFFF] tabular-nums">
              1 USD = ${trm.toLocaleString('es-CO')} COP
            </span>
          </div>
        </div>

        {/* Rejilla de Métricas EBITDA: 4 Sub-tarjetas Nivel 3 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          <div className="bg-[#323640] rounded-2xl p-4 flex flex-col justify-between gap-2 border-none">
            <span className="text-[11px] font-semibold text-[#949BA8] uppercase tracking-wider block">EBITDA Consolidado</span>
            <div className="text-2xl font-bold text-[#FFFFFF] tabular-nums">{formatCOP(ebitdaCOP)}</div>
            <div className="text-xs text-[#B0B7C3]">{formatUSD(ebitdaUSD)}</div>
          </div>

          <div className="bg-[#323640] rounded-2xl p-4 flex flex-col justify-between gap-2 border-none">
            <span className="text-[11px] font-semibold text-[#949BA8] uppercase tracking-wider block">Ingresos Operacionales</span>
            <div className="text-2xl font-bold text-[#6EE7B7] tabular-nums">{formatCOP(effectiveRevenueCOP)}</div>
            <div className="text-xs text-[#B0B7C3]">
              {totalInvoicedRevenueCOP > 0 ? 'Facturación expedida DIAN' : 'Base contractual proyectos'}
            </div>
          </div>

          <div className="bg-[#323640] rounded-2xl p-4 flex flex-col justify-between gap-2 border-none">
            <span className="text-[11px] font-semibold text-[#949BA8] uppercase tracking-wider block">Costos Directos (COGS)</span>
            <div className="text-2xl font-bold text-[#FCD34D] tabular-nums">{formatCOP(totalDirectCostsCOP)}</div>
            <div className="text-xs text-[#B0B7C3]">Materiales + M.O. Ley 2101 + Equipos</div>
          </div>

          <div className="bg-[#323640] rounded-2xl p-4 flex flex-col justify-between gap-2 border-none">
            <span className="text-[11px] font-semibold text-[#949BA8] uppercase tracking-wider block">Utilidad Bruta ({grossMarginPercent.toFixed(1)}%)</span>
            <div className="text-2xl font-bold text-[#FFFFFF] tabular-nums">{formatCOP(grossProfitCOP)}</div>
            <div className="text-xs text-[#B0B7C3]">OPEX: -{formatCOP(totalOperatingExpensesCOP)}</div>
          </div>
        </div>

        {/* Cascada de Margen Operacional (Waterfall Bridge) */}
        <div className="mt-5 bg-[#323640] rounded-2xl p-4 sm:p-5 border-none">
          <span className="text-xs font-bold uppercase tracking-wider text-[#E5E7EB] mb-3.5 block">
            Cascada Financiera de Margen (Waterfall Bridge)
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="bg-[#262930] rounded-xl p-3.5 flex flex-col items-center justify-center gap-1.5 text-center border-none">
              <span className="text-[10.5px] text-[#B0B7C3] font-semibold block">1. Ingresos</span>
              <span className="font-bold text-[#FFFFFF] text-base tabular-nums">{formatCOP(effectiveRevenueCOP)}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(16,185,129,0.22)] text-[#6EE7B7] font-bold block">100.0%</span>
              <div className="h-1.5 w-full rounded-full bg-[#3E4350] mt-1 overflow-hidden">
                <div className="h-full bg-[#6EE7B7] rounded-full" style={{ width: '100%' }} />
              </div>
            </div>
            <div className="bg-[#262930] rounded-xl p-3.5 flex flex-col items-center justify-center gap-1.5 text-center border-none">
              <span className="text-[10.5px] text-[#B0B7C3] font-semibold block">2. (–) COGS Directo</span>
              <span className="font-bold text-[#FCD34D] text-base tabular-nums">-{formatCOP(totalDirectCostsCOP)}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(245,158,11,0.22)] text-[#FCD34D] font-bold block">
                {effectiveRevenueCOP > 0 ? `-${((totalDirectCostsCOP / effectiveRevenueCOP) * 100).toFixed(1)}%` : '0%'}
              </span>
              <div className="h-1.5 w-full rounded-full bg-[#3E4350] mt-1 overflow-hidden">
                <div className="h-full bg-[#FCD34D] rounded-full" style={{ width: `${Math.min(100, effectiveRevenueCOP > 0 ? (totalDirectCostsCOP / effectiveRevenueCOP) * 100 : 0)}%` }} />
              </div>
            </div>
            <div className="bg-[#262930] rounded-xl p-3.5 flex flex-col items-center justify-center gap-1.5 text-center border-none">
              <span className="text-[10.5px] text-[#B0B7C3] font-semibold block">3. (=) Utilidad Bruta</span>
              <span className="font-bold text-[#FFFFFF] text-base tabular-nums">{formatCOP(grossProfitCOP)}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(16,185,129,0.22)] text-[#6EE7B7] font-bold block">{grossMarginPercent.toFixed(1)}%</span>
              <div className="h-1.5 w-full rounded-full bg-[#3E4350] mt-1 overflow-hidden">
                <div className="h-full bg-[#6EE7B7] rounded-full" style={{ width: `${Math.max(0, Math.min(100, grossMarginPercent))}%` }} />
              </div>
            </div>
            <div className="bg-[#262930] rounded-xl p-3.5 flex flex-col items-center justify-center gap-1.5 text-center border-none">
              <span className="text-[10.5px] text-[#B0B7C3] font-semibold block">4. (–) Gastos OPEX</span>
              <span className="font-bold text-[#FCD34D] text-base tabular-nums">-{formatCOP(totalOperatingExpensesCOP)}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(245,158,11,0.22)] text-[#FCD34D] font-bold block">
                {effectiveRevenueCOP > 0 ? `-${((totalOperatingExpensesCOP / effectiveRevenueCOP) * 100).toFixed(1)}%` : '0%'}
              </span>
              <div className="h-1.5 w-full rounded-full bg-[#3E4350] mt-1 overflow-hidden">
                <div className="h-full bg-[#FCD34D] rounded-full" style={{ width: `${Math.min(100, effectiveRevenueCOP > 0 ? (totalOperatingExpensesCOP / effectiveRevenueCOP) * 100 : 0)}%` }} />
              </div>
            </div>
            <div className="bg-[#262930] rounded-xl p-3.5 flex flex-col items-center justify-center gap-1.5 text-center border-none col-span-2 sm:col-span-1">
              <span className="text-[10.5px] text-[#B0B7C3] font-semibold block">5. (=) EBITDA</span>
              <span className="font-bold text-[#6EE7B7] text-base tabular-nums">{formatCOP(ebitdaCOP)}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[rgba(16,185,129,0.22)] text-[#6EE7B7] font-bold block">{ebitdaMarginPercent.toFixed(1)}%</span>
              <div className="h-1.5 w-full rounded-full bg-[#3E4350] mt-1 overflow-hidden">
                <div className="h-full bg-[#6EE7B7] rounded-full" style={{ width: `${Math.max(0, Math.min(100, ebitdaMarginPercent))}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FILA 1: Bento Grid: 1 Protagonista en Soft Lime #E5F972 + 3 Complementarias en Blanco #FFFFFF */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* TARJETA 1 PROTAGONISTA: Margen / Rentabilidad del Portafolio (Soft Lime #E5F972) */}
        <div
          onClick={() => setActiveModule('tableros')}
          className="relative p-5 rounded-2xl bg-[#E5F972] text-[#18181B] cursor-pointer flex flex-col justify-between overflow-hidden min-h-[145px] hover:-translate-y-0.5 transition-all shadow-xs border border-[#d8ec65]"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#18181B]/80">
              Margen de Portafolio
            </span>
            <div className="w-8 h-8 rounded-full bg-[#18181B] text-[#E5F972] flex items-center justify-center shrink-0">
              <TrendingUp size={16} />
            </div>
          </div>

          <div className="my-1">
            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#18181B] tabular-nums">
              {ebitdaMarginPercent > 0 ? `${ebitdaMarginPercent.toFixed(1)}%` : `CPI ${avgCpi}`}
            </div>
            <p className="text-xs text-[#18181B] font-medium mt-0.5 truncate">
              {projects.length > 0 ? `EBITDA ${formatCOP(ebitdaCOP)}` : 'Portafolio sin costos registrados'}
            </p>
          </div>

          <div className="flex items-center justify-between pt-1 text-[11px] font-bold text-[#18181B]">
            <span className="px-2.5 py-0.5 rounded-full bg-[#18181B] text-[#E5F972] text-[10px]">
              Rentabilidad Real EAC
            </span>
            <span>Ver analítica →</span>
          </div>
        </div>

        {/* Tarjeta 2 Complementaria: Proyectos Activos */}
        <div
          onClick={() => setActiveModule('projects')}
          className="relative p-5 rounded-3xl bg-[rgba(15,23,42,0.11)] text-[#0F172A] cursor-pointer flex flex-col justify-between overflow-hidden min-h-[145px] hover:-translate-y-0.5 transition-all border-none"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Proyectos Activos
            </span>
            <div className="w-8 h-8 rounded-2xl bg-[rgba(15,23,42,0.14)] text-[#1E3A8A] flex items-center justify-center shrink-0 border-none">
              <FolderKanban size={16} />
            </div>
          </div>
          <div className="my-1">
            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] tabular-nums">
              {activeProjects.length}
            </div>
            <p className="text-xs text-[#334155] font-medium mt-0.5 truncate">
              {activeProjects.length > 0 ? `${activeProjects.length} contratos en ejecución` : 'Sin proyectos en ejecución'}
            </p>
          </div>
          <div className="flex items-center justify-between pt-1 text-[11px] text-[#475569]">
            <span className="px-2.5 py-0.5 rounded-full bg-[rgba(5,150,105,0.16)] text-[#065F46] text-[10px] font-bold border-none">
              SPI Promedio {avgSpi}
            </span>
            <span className="font-semibold text-[#1E3A8A]">Detalle →</span>
          </div>
        </div>

        {/* Tarjeta 3 Complementaria: Horas Devengadas */}
        <div
          onClick={() => setActiveModule('timesheet')}
          className="relative p-5 rounded-3xl bg-[rgba(15,23,42,0.11)] text-[#0F172A] cursor-pointer flex flex-col justify-between overflow-hidden min-h-[145px] hover:-translate-y-0.5 transition-all border-none"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Horas Devengadas
            </span>
            <div className="w-8 h-8 rounded-2xl bg-[rgba(15,23,42,0.14)] text-[#1E3A8A] flex items-center justify-center shrink-0 border-none">
              <Clock size={16} />
            </div>
          </div>
          <div className="my-1">
            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] tabular-nums">
              {pendingTimesheets.length > 0 ? `${pendingTimesheets.length} Pend.` : `${timesheets.length} Horas`}
            </div>
            <p className="text-xs text-[#334155] font-medium mt-0.5 truncate">
              {pendingTimesheets.length > 0 ? 'Reportes de campo por aprobar' : 'Jornadas de cuadrilla al día'}
            </p>
          </div>
          <div className="flex items-center justify-between pt-1 text-[11px] text-[#475569]">
            <span className="px-2.5 py-0.5 rounded-full bg-[rgba(217,119,6,0.16)] text-[#92400E] text-[10px] font-bold border-none">
              {pendingTimesheets.length > 0 ? 'Revisión Requerida' : 'Al Día'}
            </span>
            <span className="font-semibold text-[#1E3A8A]">Aprobar →</span>
          </div>
        </div>

        {/* Tarjeta 4 Complementaria: Compromisos Abiertos */}
        <div
          onClick={() => setActiveModule('billing')}
          className="relative p-5 rounded-3xl bg-[rgba(15,23,42,0.11)] text-[#0F172A] cursor-pointer flex flex-col justify-between overflow-hidden min-h-[145px] hover:-translate-y-0.5 transition-all border-none"
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
              Compromisos & Hitos
            </span>
            <div className="w-8 h-8 rounded-2xl bg-[rgba(15,23,42,0.14)] text-[#1E3A8A] flex items-center justify-center shrink-0 border-none">
              <FileText size={16} />
            </div>
          </div>
          <div className="my-1">
            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0F172A] tabular-nums">
              {countdownMilestones.length > 0 ? `${countdownMilestones.length} Activas` : '0 Pend.'}
            </div>
            <p className="text-xs text-[#334155] font-medium mt-0.5 truncate">
              {firstCountdown ? `Hito: ${firstCountdown.title}` : 'Cumplimiento normativo 48h 100%'}
            </p>
          </div>
          <div className="flex items-center justify-between pt-1 text-[11px] text-[#475569]">
            <span className="px-2.5 py-0.5 rounded-full bg-[rgba(37,99,235,0.14)] text-[#1E3A8A] text-[10px] font-bold border-none">
              {firstCountdown ? `${firstCountdownRemaining?.hoursRemaining || 0}h Restantes` : 'Sin Vencimientos'}
            </span>
            <span className="font-semibold text-[#1E3A8A]">Facturar →</span>
          </div>
        </div>
      </div>

      {/* FILA 2: Proyectos en Curso (Tabla Ligera) + Tarjeta Oscura de Acento CTA */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        
        {/* Columna Izquierda (2/3): Proyectos Clave STC con Semáforos */}
        <div className="lg:col-span-2 bg-[rgba(15,23,42,0.11)] rounded-3xl p-5 space-y-3.5 border-none">
          <div className="flex items-center justify-between pb-1">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-[#0F172A] tracking-tight">
                Cartera de Proyectos STC (Avance y Salud)
              </h3>
              <p className="text-xs text-[#334155] font-medium mt-0.5">
                Seguimiento por Valor Ganado (EV), SPI, CPI y Margen Real.
              </p>
            </div>
            <button
              onClick={() => setActiveModule('projects')}
              className="px-3.5 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
            >
              <span>Ver todos</span>
              <ArrowUpRight size={14} />
            </button>
          </div>

          {/* Tabla Ligera Sin Bordes Pesados */}
          <LightTable
            data={projects.slice(0, 4)}
            keyExtractor={(p) => p.id}
            onRowClick={(p) => navigateWithContext('proyectos', 'view_project', { projectId: p.id, tab: 'dashboard' })}
            columns={[
              {
                key: 'name',
                header: 'Proyecto / Cliente',
                render: (p) => (
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-800 border border-gray-200 flex items-center justify-center font-bold text-[11px] shrink-0">
                      {p.code.split('-')[2] || 'STC'}
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900 text-xs line-clamp-1">{p.name}</div>
                      <div className="text-[11px] text-gray-500">{p.clientName}</div>
                    </div>
                  </div>
                ),
              },
              {
                key: 'serviceType',
                header: 'Línea de Servicio',
                render: (p) => (
                  <span className="text-xs text-gray-600 font-medium">{p.lineOfBusiness}</span>
                ),
              },
              {
                key: 'spi',
                header: 'SPI (Tiempo)',
                align: 'center',
                render: (p) => {
                  const projectTasks = (tasks || []).filter((t) => t.projectId === p.id);
                  const fin = calculateProjectFinancials(p, projectTasks);
                  return (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        fin.spi >= 1 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {fin.spi} {fin.spi >= 1 ? '↑' : '↓'}
                    </span>
                  );
                },
              },
              {
                key: 'cpi',
                header: 'CPI (Costo)',
                align: 'center',
                render: (p) => {
                  const projectTasks = (tasks || []).filter((t) => t.projectId === p.id);
                  const fin = calculateProjectFinancials(p, projectTasks);
                  if (!fin.hasRegisteredCosts || fin.cpi === null) {
                    return (
                      <span className="text-[11px] text-gray-400 font-medium" title="Sin costos reales ejecutados">
                        N/D
                      </span>
                    );
                  }
                  return (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        fin.cpi >= 1 ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {fin.cpi.toFixed(2)}
                    </span>
                  );
                },
              },
              {
                key: 'realMargin',
                header: 'Margen Real',
                align: 'center',
                render: (p) => {
                  const projectTasks = (tasks || []).filter((t) => t.projectId === p.id);
                  const fin = calculateProjectFinancials(p, projectTasks);
                  if (fin.projectedMarginPct === null || fin.contractValue <= 0 || !fin.hasRegisteredCosts) {
                    return (
                      <span className="text-[11px] text-gray-400 font-medium" title="Sin costos reales ejecutados">
                        N/D
                      </span>
                    );
                  }

                  const marginPct = Math.round(fin.projectedMarginPct);

                  return (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        marginPct >= 20 ? 'bg-emerald-50 text-emerald-700' : marginPct >= 10 ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {marginPct}%
                    </span>
                  );
                },
              },
              {
                key: 'status',
                header: 'Estado',
                align: 'right',
                render: (p) => (
                  <span
                    className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 px-3 py-1 rounded-full text-xs font-semibold border-none ${
                      p.status === 'active'
                        ? 'bg-[rgba(37,99,235,0.28)] text-[#93C5FD]'
                        : p.status === 'in_closing'
                        ? 'bg-[rgba(139,92,246,0.28)] text-[#DDD6FE]'
                        : 'bg-[#323640] text-[#E5E7EB]'
                    }`}
                  >
                    {p.status === 'active' ? 'En Ejecución' : p.status === 'in_closing' ? 'Cierre Técnico' : p.status}
                  </span>
                ),
              },
            ]}
          />
        </div>

        {/* Columna Derecha (1/3): Tarjeta Obsidian CTA */}
        <div className="space-y-4">
          <DarkActionCard
            tag={cta.tag}
            title={cta.title}
            subtitle={cta.subtitle}
            buttonText={cta.buttonText}
            onButtonClick={cta.action}
          />

          {/* Tarjeta de Calidad y Compuertas */}
          <div className="bg-[#262930] rounded-3xl p-5 space-y-3.5 border-none">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#FFFFFF] uppercase tracking-wider">
                Compuertas de Calidad Activas
              </span>
              <div className="w-8 h-8 rounded-2xl bg-[#323640] text-[#93C5FD] flex items-center justify-center border-none">
                <ShieldCheck size={16} />
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-3 rounded-2xl bg-[#323640] hover:bg-[#3E4350] transition-colors flex items-center justify-between border-none">
                <span className="text-[#FFFFFF] font-semibold">Compuerta SST Personal</span>
                <span className={`font-bold px-3 py-1 rounded-full text-[11px] border-none ${totalStaffCount === 0 ? 'bg-[#262930] text-[#B0B7C3]' : validStaffCount === totalStaffCount ? 'bg-[rgba(16,185,129,0.26)] text-[#6EE7B7]' : 'bg-[rgba(245,158,11,0.26)] text-[#FCD34D]'}`}>
                  {totalStaffCount > 0 ? `${validStaffCount} / ${totalStaffCount} Vigentes` : '0 / 0 Registrados'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#323640] hover:bg-[#3E4350] transition-colors flex items-center justify-between border-none">
                <span className="text-[#FFFFFF] font-semibold">Calibración Equipos END</span>
                <span className={`font-bold px-3 py-1 rounded-full text-[11px] border-none ${totalEquipCount === 0 ? 'bg-[#262930] text-[#B0B7C3]' : validEquipCount === totalEquipCount ? 'bg-[rgba(16,185,129,0.26)] text-[#6EE7B7]' : 'bg-[rgba(245,158,11,0.26)] text-[#FCD34D]'}`}>
                  {totalEquipCount > 0 ? `${validEquipCount} / ${totalEquipCount} Calibrados` : '0 / 0 Registrados'}
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-[#323640] hover:bg-[#3E4350] transition-colors flex items-center justify-between border-none">
                <span className="text-[#FFFFFF] font-semibold">Proveedores Homologados</span>
                <span className={`font-bold px-3 py-1 rounded-full text-[11px] border-none ${totalPartnersCount === 0 ? 'bg-[#262930] text-[#B0B7C3]' : approvedPartnersCount === totalPartnersCount ? 'bg-[rgba(16,185,129,0.26)] text-[#6EE7B7]' : 'bg-[rgba(245,158,11,0.26)] text-[#FCD34D]'}`}>
                  {totalPartnersCount > 0 ? `${approvedPartnersCount} / ${totalPartnersCount} Aprobados` : '0 / 0 Registrados'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

    
      {/* Modal de Respaldos Continuos del Guardián de Datos (Regla 14) */}
      <DataGuardianBackupsModal
        isOpen={isBackupsModalOpen}
        onClose={() => setIsBackupsModalOpen(false)}
      />
      <div className="mt-6">
        <Sprint33ExecutiveBiPanel />
      </div>
    </div>
  );
};
