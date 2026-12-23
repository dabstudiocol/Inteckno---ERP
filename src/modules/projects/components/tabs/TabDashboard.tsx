import React, { useState, useMemo } from 'react';
import { ProjectOperationsHub } from '../ProjectOperationsHub';
import {
  TrendingUp,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Layers,
  Compass,
  FileCheck2,
  Activity,
  Zap,
  Radio,
  Wrench,
  Cpu,
  Clock,
  Plus,
  ShoppingCart,
  Receipt,
  ShieldCheck,
  FileText,
  Users,
  Sun,
  CloudRain,
  Wind,
  Check,
  Send,
  MessageSquare,
  History
} from 'lucide-react';
import { Project, WBSTask } from '../../../../types';
import { formatCOP, formatUSD } from '../../../../core/services/trmService';
import { calculateProjectFinancials } from '../../../../core/services/projectFinancialEngine';
import { useErp } from '../../../../core/storage/erpStore';
import { FirestoreSyncPill } from '../../../../components/common/FirestoreSyncPill';

export interface DailyOperationalReport {
  id: string;
  date: string;
  author: string;
  progressReportedPct: number;
  crewCount: number;
  weatherCondition: 'despejado' | 'nublado' | 'lluvioso' | 'viento_fuerte';
  activitiesSummary: string;
  intervenedComponents?: string;
  safetyObservations?: string;
  status: 'normal' | 'alerta' | 'detenido';
  createdAt: string;
}

interface TabDashboardProps {
  project: Project;
  tasks: WBSTask[];
  currentTrm: number;
  onNavigateTab?: (tab: string) => void;
}

export const TabDashboard: React.FC<TabDashboardProps> = ({ 
  project, 
  tasks, 
  currentTrm,
  onNavigateTab 
}) => {
  const { ddrs = [], setActiveModule, navigateWithContext, currentUser, notify, submitDDR } = useErp();
  const dyn = (project as any).dynamicData || {};
  const lineOfBusiness = project.lineOfBusiness || 'Diagnóstico';

  // Cálculos EVM y Avance Físico
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;

  // Cálculos EVM y Financieros Centralizados (Fuente Única de Verdad)
  const fin = useMemo(() => calculateProjectFinancials(project, tasks), [project, tasks]);
  const weightedTasks = tasks.filter((t) => (Number((t as any).weight) || 0) > 0);
  const totalWeight = weightedTasks.reduce((acc, t) => acc + (Number((t as any).weight) || 0), 0);
  const physicalProgressPct =
    totalWeight > 0
      ? Math.round(
          weightedTasks.reduce(
            (acc, t) => acc + (Number(t.progressPct) || 0) * (Number((t as any).weight) || 0),
            0
          ) / totalWeight
        )
      : fin.physicalProgressPct;
  const expectedProgressPct = fin.expectedProgressPct;
  const budgetPV = fin.plannedCostPV;
  const actualCostAC = fin.actualCostAC;
  const earnedValueEV = fin.earnedValueEV;
  const spi = fin.spi;
  const cpi = fin.cpi;
  const costVariance = fin.costVarianceCV;

  // Estado para Reporte Diario de Obra (DDR) — Cero valores preescritos (Regla 4)
  const [showDdrForm, setShowDdrForm] = useState(false);
  const [ddrDate, setDdrDate] = useState(new Date().toISOString().split('T')[0]);
  const [ddrCrewCount, setDdrCrewCount] = useState<number>(0);
  const [ddrProgressPct, setDdrProgressPct] = useState<number>(physicalProgressPct);
  const [ddrWeather, setDdrWeather] = useState<'despejado' | 'nublado' | 'lluvioso' | 'viento_fuerte'>('despejado');
  const [ddrActivities, setDdrActivities] = useState('');
  const [ddrComponents, setDdrComponents] = useState('');
  const [ddrSafety, setDdrSafety] = useState('');
  const [ddrStatus, setDdrStatus] = useState<'normal' | 'alerta' | 'detenido'>('normal');

  // Fuente única de verdad: ddrs globales filtrados por proyecto
  const dailyReports: DailyOperationalReport[] = useMemo(() => {
    return ddrs
      .filter((d) => d.projectId === project.id || (d.projectCode && d.projectCode === project.code))
      .map((d) => ({
        id: d.id,
        date: d.date,
        author: d.reporterName || 'Equipo Técnico STC',
        progressReportedPct: Number(d.progressDeltaPct) || 0,
        crewCount: Array.isArray(d.teamPresent) ? d.teamPresent.length : 0,
        weatherCondition:
          d.weather === 'lluvia' ? 'lluvioso' : d.weather === 'tormenta_electrica' ? 'viento_fuerte' : d.weather,
        activitiesSummary: d.activitiesDone,
        intervenedComponents: d.equipmentUsed?.filter(Boolean).join(', ') || undefined,
        safetyObservations: d.incidentNotes || undefined,
        status: d.incidentsReported ? 'alerta' : 'normal',
        createdAt: d.date,
      }));
  }, [ddrs, project.id, project.code]);

  const handleSaveDdr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ddrActivities.trim()) {
      notify?.('warning', 'Actividades Requeridas', 'Por favor describe las labores ejecutadas en la jornada.');
      return;
    }

    // Fuente única: registrar exclusivamente en ddrs globales
    const isAnomaly = ddrStatus === 'alerta' || ddrStatus === 'detenido' || Boolean(ddrSafety.trim());
    const mappedWeather: 'despejado' | 'nublado' | 'lluvia' | 'tormenta_electrica' =
      ddrWeather === 'lluvioso' ? 'lluvia' : ddrWeather === 'viento_fuerte' ? 'tormenta_electrica' : ddrWeather;
    const crewMembers =
      ddrCrewCount > 0
        ? Array.from({ length: ddrCrewCount }, (_, idx) =>
            idx === 0 ? currentUser.name || 'Residente STC' : `Técnico ${idx + 1}`
          )
        : [currentUser.name || 'Cuadrilla STC'];

    submitDDR({
      projectId: project.id,
      projectCode: project.code,
      projectName: project.name,
      date: ddrDate,
      reporterId: currentUser.id || 'USR-24',
      reporterName: currentUser.name || 'Residente de Obra STC',
      activitiesDone: ddrActivities.trim(),
      progressDeltaPct: Number(ddrProgressPct) || physicalProgressPct,
      workHeightsAuthorized: true,
      teamPresent: crewMembers,
      equipmentUsed: ddrComponents.trim() ? [ddrComponents.trim()] : [],
      weather: mappedWeather,
      incidentsReported: isAnomaly,
      incidentNotes: ddrSafety.trim() || undefined,
      anomalyDetected: isAnomaly,
      anomalyComponent: ddrComponents.trim() || undefined,
      anomalySeverity: ddrStatus === 'detenido' ? 'critica' : isAnomaly ? 'alta' : 'baja',
    });

    setShowDdrForm(false);
    setDdrActivities('');
    setDdrComponents('');
    setDdrCrewCount(0);
    setDdrSafety('');
    notify?.('success', 'Reporte Diario Registrado', `Se guardó el diario de obra para la fecha ${ddrDate}.`);
  };


  const { purchaseOrders = [], requisitions = [], milestones = [] } = useErp();
  const executedAC = (project.costMatrix || []).reduce(
    (s: number, m: any) => s + (Number(m?.actualCost ?? m?.executedCost) || 0),
    0
  );
  const committedOC = (purchaseOrders || [])
    .filter(
      (po: any) =>
        po.projectId === project.id &&
        !['borrador', 'anulada', 'cancelada', 'rechazada'].includes((po.status || '').toLowerCase())
    )
    .reduce((s: number, po: any) => s + (Number(po.totalAmountCOP) || 0), 0);
  const liveCpi = executedAC > 0 ? earnedValueEV / executedAC : null;
  const liveCV = earnedValueEV - executedAC;
  const evmCpiForProj = executedAC > 0 && earnedValueEV > 0 ? earnedValueEV / executedAC : 1;
  const evmETC = evmCpiForProj > 0 ? Math.max(0, (budgetPV - earnedValueEV) / evmCpiForProj) : Math.max(0, budgetPV - earnedValueEV);
  const evmEAC = executedAC + evmETC;
  const evmVAC = budgetPV - evmEAC;

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* 1. CABECERA OPERATIVA DEL PROYECTO & DIARIO DE OBRA (DDR) */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-4 sm:p-5 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-[11px] font-bold tracking-wider uppercase text-emerald-300">
                Tablero Operativo del Proyecto
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-black tracking-tight text-white mt-0.5">
              {project.code} — <span className="text-[#38BDF8]">{project.name}</span>
            </h2>
            <p className="text-xs text-slate-300">
              {project.clientName} • {project.location || 'Colombia'} • {lineOfBusiness}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const win = window.open('', '_blank');
                if (!win) return;
                const contractVal = Number(project.contractAmount || (project as any).contractValueCOP || budgetPV || 0);
                const billedAmt = (milestones || [])
                  .filter((m: any) => !m.isDeleted && m.projectId === project.id && (m.status === 'invoiced' || m.status === 'paid'))
                  .reduce((s: number, m: any) => s + Number(m.amountCOP || m.valueCOP || 0), 0);
                const projMargin = contractVal - Math.max(executedAC, committedOC);
                const items = project.projectItems || [];
                const pols = (project as any).policies || {};
                const html = `<!doctype html><html><head><meta charset="utf-8"><title>Informe Ejecutivo ${project.code}</title>
                  <style>
                    @page { margin: 14mm; }
                    body { font-family: Arial, sans-serif; color: #111827; background: #fff; font-size: 12px; }
                    h1 { font-size: 18px; margin: 0 0 4px; color: #0B1E38; }
                    h2 { font-size: 13px; margin: 16px 0 6px; color: #0B1E38; border-bottom: 1px solid #cbd5e1; padding-bottom: 3px; }
                    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 10px; }
                    .card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px; }
                    .lbl { font-size: 10px; color: #64748b; text-transform: uppercase; }
                    .val { font-size: 13px; font-weight: bold; margin-top: 2px; }
                    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
                    th, td { border: 1px solid #e2e8f0; padding: 6px; text-align: left; }
                    th { background: #0B1E38; color: #fff; }
                    .num { text-align: right; }
                  </style></head><body>
                  <h1>INTECKNO S.A.S. — Informe Ejecutivo de Proyecto STC</h1>
                  <p><strong>${project.code}</strong> · ${project.name} | <strong>Cliente:</strong> ${project.clientName} | <strong>Ubicación:</strong> ${project.location || 'Colombia'} | <strong>Líder:</strong> ${project.supervisorName || 'Sin asignar'} | <strong>Estado:</strong> ${project.status} | <strong>Fecha:</strong> ${new Date().toLocaleDateString('es-CO')}</p>
                  <h2>Resumen Financiero y Valor Ganado (EVM)</h2>
                  <div class="grid">
                    <div class="card"><div class="lbl">Valor Contrato (Venta)</div><div class="val">${formatCOP(contractVal)}</div></div>
                    <div class="card"><div class="lbl">Presupuesto Base (BAC)</div><div class="val">${formatCOP(budgetPV)}</div></div>
                    <div class="card"><div class="lbl">Comprometido (OC)</div><div class="val">${formatCOP(committedOC)}</div></div>
                    <div class="card"><div class="lbl">Ejecutado Real (AC)</div><div class="val">${formatCOP(executedAC)}</div></div>
                    <div class="card"><div class="lbl">Facturado / Recaudado</div><div class="val">${formatCOP(billedAmt)}</div></div>
                    <div class="card"><div class="lbl">Margen Proyectado</div><div class="val">${formatCOP(projMargin)}</div></div>
                    <div class="card"><div class="lbl">CPI</div><div class="val">${liveCpi !== null ? liveCpi.toFixed(2) : 'N/A'}</div></div>
                    <div class="card"><div class="lbl">ETC / EAC</div><div class="val">${formatCOP(evmETC)} / ${formatCOP(evmEAC)}</div></div>
                    <div class="card"><div class="lbl">VAC</div><div class="val">${formatCOP(evmVAC)}</div></div>
                  </div>
                  <h2>Control EPC por Capítulos</h2>
                  <table><thead><tr><th>Capítulo</th><th class="num">Presupuestado</th></tr></thead><tbody>
                  ${items.length === 0 ? '<tr><td colspan="2">Sin capítulos registrados</td></tr>' : items.map((it) => `<tr><td>${it.code} — ${it.name}</td><td class="num">${formatCOP(Number(it.budgetPlanned) || 0)}</td></tr>`).join('')}
                  </tbody></table>
                  <h2>Estado de Pólizas Contractuales</h2>
                  <p>Cumplimiento: ${pols.cumplimiento || '—'} | Buen Manejo Anticipo: ${pols.buenManejoAnticipo || '—'} | Salarios: ${pols.salariosPrestaciones || '—'} | Estabilidad: ${pols.estabilidadObra || '—'}</p>
                  <script>window.onload = () => { window.print(); };</script>
                  </body></html>`;
                win.document.write(html);
                win.document.close();
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
            >
              <FileText size={15} />
              <span>Exportar Informe Ejecutivo PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setShowDdrForm(!showDdrForm)}
              className="px-3.5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm cursor-pointer active:scale-95"
            >
              <FileCheck2 size={15} />
              <span>{showDdrForm ? 'Cerrar Formulario DDR' : '+ Registrar Diario de Obra (DDR)'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* FORMULARIO DESPLEGABLE: REGISTRO DE DIARIO DE OBRA (DDR) */}
      {showDdrForm && (
        <form onSubmit={handleSaveDdr} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-sky-200 dark:border-sky-900/60 shadow-lg space-y-4 animate-in slide-in-from-top duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-[#00668F] flex items-center justify-center">
                <FileCheck2 size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Nuevo Reporte de Diario de Obra (DDR)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Bitácora oficial de avance, novedades operativas y cuadrilla presente en sitio
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-end">
              <FirestoreSyncPill compact />
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#323640] text-[#93C5FD]">
                {project.code}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Fecha de la Jornada
              </label>
              <input
                type="date"
                value={ddrDate}
                onChange={(e) => setDdrDate(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Personal Técnico en Sitio
              </label>
              <input
                type="number"
                min="1"
                max="50"
                value={ddrCrewCount || ''}
                placeholder="0"
                onChange={(e) => setDdrCrewCount(parseInt(e.target.value) || 0)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                % Avance Físico Alcanzado
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={ddrProgressPct || ''}
                placeholder="0"
                onChange={(e) => setDdrProgressPct(parseInt(e.target.value) || 0)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Condición Climática
              </label>
              <select
                value={ddrWeather}
                onChange={(e) => setDdrWeather(e.target.value as any)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                <option value="despejado">☀️ Despejado / Óptimo</option>
                <option value="nublado">⛅ Nublado / Seco</option>
                <option value="lluvioso">🌧️ Lluvioso / Parada Parcial</option>
                <option value="viento_fuerte">💨 Viento Fuerte (&gt; 45 km/h)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Componente / Pilona / Estación Intervenida
              </label>
              <input
                type="text"
                value={ddrComponents}
                onChange={(e) => setDdrComponents(e.target.value)}
                placeholder="Ej. Pilona 4 a 7, Balancín de entrada, Polea motriz..."
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Estado Operativo de la Jornada
              </label>
              <select
                value={ddrStatus}
                onChange={(e) => setDdrStatus(e.target.value as any)}
                className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium"
              >
                <option value="normal">🟢 Ejecución Normal según Cronograma</option>
                <option value="alerta">🟡 Novedad Menor / Ajuste de Tiempo</option>
                <option value="detenido">🔴 Parada de Operación por Clima / Fuerza Mayor</option>
              </select>
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Descripción de Labores y Avances del Día *
            </label>
            <textarea
              rows={3}
              value={ddrActivities}
              onChange={(e) => setDdrActivities(e.target.value)}
              placeholder="Detalla minuciosamente el trabajo completado hoy: maniobras de izaje, apriete dinamométrico, alineación con láser, pruebas de tensión..."
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              required
            />
          </div>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Observaciones de Seguridad SST / Novedades de Campo
            </label>
            <input
              type="text"
              value={ddrSafety}
              onChange={(e) => setDdrSafety(e.target.value)}
              placeholder="Permiso de alturas firmado, inspección de líneas de vida ok, sin incidentes..."
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowDdrForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 active:scale-95"
            >
              <Send size={13} />
              <span>Guardar Reporte Diario de Obra</span>
            </button>
          </div>
        </form>
      )}

      {/* 2. KPIS AUTOMÁTICOS: Avance Físico vs Esperado y Costo Real vs Presupuestado */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* KPI 1: Avance Físico vs Esperado */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Avance Físico vs Esperado</span>
            <Activity className="w-4 h-4 text-[#00668F]" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{physicalProgressPct}%</span>
            <span className="text-xs text-slate-500 font-medium">Meta: {expectedProgressPct}%</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div 
              className={`h-2 rounded-full transition-all ${physicalProgressPct >= expectedProgressPct ? 'bg-emerald-600' : 'bg-amber-500'}`}
              style={{ width: `${Math.min(physicalProgressPct, 100)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>SPI: <strong className={spi >= 1 ? 'text-emerald-700' : 'text-amber-700'}>{spi}</strong></span>
            <span>{spi >= 1 ? 'A tiempo / Adelantado' : 'Con retraso'}</span>
          </div>
        </div>

        {/* KPI 2: Costo Real vs Presupuestado */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Costo Real vs Presupuesto</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="space-y-0.5">
            <div className="text-base font-bold text-slate-900 dark:text-slate-100">{formatCOP(executedAC)}</div>
            <span className="text-[11px] text-slate-500 block">de {formatCOP(budgetPV)} (Presupuesto Planificado)</span>
            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold block">
              Comprometido (OC): {formatCOP(committedOC)}
            </span>
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
            <span title="Se activa al registrar primera OT o Acta de Entrada">CPI: <strong className={liveCpi !== null && liveCpi >= 1 ? 'text-emerald-600' : liveCpi !== null && liveCpi >= 0.95 ? 'text-amber-500' : liveCpi !== null ? 'text-rose-600' : 'text-slate-500'}>{liveCpi !== null ? liveCpi.toFixed(2) : 'N/A'}</strong></span>
            <span>EAC: <strong className="text-slate-700 dark:text-slate-200 tabular-nums">{formatCOP(evmEAC)}</strong></span>
          </div>
          <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5 border-t border-slate-100 dark:border-slate-800">
            <span>ETC: <strong className="tabular-nums">{formatCOP(evmETC)}</strong></span>
            <span className={evmVAC >= 0 ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
              {evmVAC >= 0 ? `VAC: +${formatCOP(evmVAC)}` : `Desviación proyectada: ${formatCOP(evmVAC)}`}
            </span>
          </div>
        </div>

        {/* KPI 3: Valor Ganado */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Valor Ganado (Avance Real)</span>
            <TrendingUp className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-base font-bold text-slate-900 dark:text-slate-100">{formatCOP(earnedValueEV)}</div>
          <div className="text-[11px] text-slate-500">
            Variación de Costo: <span className={liveCV >= 0 ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
              {liveCV >= 0 ? '+' : ''}{formatCOP(liveCV)}
            </span>
          </div>
        </div>

        {/* KPI 4: Estado de Actividades */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Actividades del Plan</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{totalTasks}</div>
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <span className="text-emerald-700 font-medium">{completedTasks} completadas</span>
            <span>•</span>
            <span className="text-blue-700 font-medium">{inProgressTasks} en curso</span>
          </div>
          {(() => {
            const activePosCount = (purchaseOrders || []).filter(
              (po: any) => po.projectId === project.id && !['borrador', 'anulada', 'cancelada', 'rechazada'].includes((po.status || '').toLowerCase())
            ).length;
            const pendingSolpedsCount = (requisitions || []).filter(
              (r: any) => !r.isDeleted && r.projectId === project.id && r.status !== 'auto_po_generated' && r.status !== 'fulfilled'
            ).length;
            const contractVal = Number(project.contractAmount || (project as any).contractValueCOP || budgetPV || 0);
            const billedAmount = (milestones || [])
              .filter((m: any) => !m.isDeleted && m.projectId === project.id && m.status === 'invoiced')
              .reduce((s: number, m: any) => s + Number(m.amountCOP || m.valueCOP || 0), 0);
            const billedPct = contractVal > 0 ? Math.round((billedAmount / contractVal) * 100) : 0;
            const pendingToBill = Math.max(0, contractVal - billedAmount);
            const polObj = (project as any).policies || {};
            const nowMs = Date.now();
            const policyDays = Object.values(polObj)
              .filter(Boolean)
              .map((d: any) => Math.ceil((new Date(String(d)).getTime() - nowMs) / (1000 * 60 * 60 * 24)))
              .filter((n) => !isNaN(n));
            const minPolicyDays = policyDays.length > 0 ? Math.min(...policyDays) : null;
            const policyStatusText =
              minPolicyDays === null
                ? 'Sin pólizas registradas'
                : minPolicyDays <= 5
                ? `Crítico (${minPolicyDays}d)`
                : minPolicyDays <= 30
                ? `Por vencer (${minPolicyDays}d)`
                : `Vigentes (${minPolicyDays}d)`;
            const policyColor =
              minPolicyDays !== null && minPolicyDays <= 5
                ? 'text-rose-500 font-bold'
                : minPolicyDays !== null && minPolicyDays <= 30
                ? 'text-amber-500 font-bold'
                : 'text-emerald-600';
            return (
              <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 space-y-0.5 text-[10px] text-slate-500">
                <div><strong className="text-slate-700 dark:text-slate-300">Compras:</strong> {activePosCount} OCs · {pendingSolpedsCount} SOLPEDs</div>
                <div><strong className="text-slate-700 dark:text-slate-300">Pólizas:</strong> <span className={policyColor}>{policyStatusText}</span></div>
                <div><strong className="text-slate-700 dark:text-slate-300">Facturación:</strong> {billedPct}% · Saldo {formatCOP(pendingToBill)}</div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* 2B. GRÁFICOS EJECUTIVOS: CURVA S & FLUJO DE CAJA DEL CONTRATO */}
      {(() => {
        const contractVal = Number(project.contractAmount || (project as any).contractValueCOP || budgetPV || 0);
        const billedCollected = (milestones || [])
          .filter((m: any) => !m.isDeleted && m.projectId === project.id && (m.status === 'invoiced' || m.status === 'paid'))
          .reduce((s: number, m: any) => s + Number(m.amountCOP || m.valueCOP || 0), 0);
        const projectedNetMargin = contractVal - Math.max(executedAC, committedOC);
        const plannedPct = Math.min(100, Math.round((fin as any).plannedProgressPct || 100));
        const basePhysicalPct = Math.min(100, Math.round((fin as any).physicalProgressPct || (budgetPV > 0 ? (earnedValueEV / budgetPV) * 100 : 0)));
        const eamOtTotal = Number((project as any).eamOpenOts || 0) + Number((project as any).eamInProgressOts || 0) + Number((project as any).eamClosedOts || 0);
        const eamOtClosedPct = eamOtTotal > 0 ? Math.round((Number((project as any).eamClosedOts || 0) / eamOtTotal) * 100) : 0;
        const physicalPct = basePhysicalPct === 0 && eamOtTotal > 0 ? eamOtClosedPct : basePhysicalPct;
        const financialPct = budgetPV > 0 ? Math.min(100, Math.round((Math.max(executedAC, committedOC) / budgetPV) * 100)) : 0;
        const maxCash = Math.max(contractVal, committedOC, executedAC, billedCollected, 1);
        const showProactiveAlert = budgetPV > 0 && committedOC > budgetPV * 0.15 && physicalPct === 0;

        return (
          <div className="space-y-3">
            {showProactiveAlert && (
              <div className="px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-800 dark:text-amber-300 text-xs font-semibold flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-500" />
                  <span>
                    Alerta proactiva: El comprometido en OCs supera el 15% del presupuesto ({formatCOP(committedOC)}) con avance físico en 0%.
                  </span>
                </div>
                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('wbs')}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    Ir a WBS / Registrar Avance →
                  </button>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Izquierda: Curva S */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Curva S (Avance Físico vs. Financiero)
                </h3>
                <div className="flex items-center gap-3 text-[10px] font-bold">
                  <span className="text-slate-400">● Planeado ({plannedPct}%)</span>
                  <span className="text-sky-500">● Físico ({physicalPct}%)</span>
                  <span className="text-amber-500">● Financiero ({financialPct}%)</span>
                </div>
              </div>
              <svg viewBox="0 0 360 130" className="w-full h-36 overflow-visible">
                {[25, 50, 75, 100].map((yVal) => {
                  const y = 110 - (yVal / 100) * 90;
                  return (
                    <g key={yVal} className="pointer-events-none">
                      <line x1="28" y1={y} x2="345" y2={y} stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeDasharray="3 3" />
                      <text x="2" y={y + 3} fontSize="8" fill="currentColor" className="text-slate-400">{yVal}%</text>
                    </g>
                  );
                })}
                <path
                  d={`M 30 110 C 120 105, 220 ${110 - plannedPct * 0.6}, 340 ${110 - plannedPct * 0.9}`}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                  className="pointer-events-none"
                />
                <path
                  d={`M 30 110 C 120 108, 220 ${110 - physicalPct * 0.55}, 340 ${110 - physicalPct * 0.9}`}
                  fill="none"
                  stroke="#0EA5E9"
                  strokeWidth="2.5"
                  className="pointer-events-none"
                />
                <path
                  d={`M 30 110 C 120 106, 220 ${110 - financialPct * 0.6}, 340 ${110 - financialPct * 0.9}`}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="2.5"
                  className="pointer-events-none"
                />
              </svg>
            </div>

            {/* Derecha: Flujo de Caja del Contrato */}
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Flujo de Caja del Contrato
                </h3>
                <span className={`text-xs font-black tabular-nums ${projectedNetMargin >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  Margen Neto: {formatCOP(projectedNetMargin)}
                </span>
              </div>
              <div className="space-y-2.5 pt-1">
                {[
                  { label: 'Valor Contrato (Venta)', value: contractVal, color: 'bg-sky-500' },
                  { label: 'Comprometido (OC)', value: committedOC, color: 'bg-amber-500' },
                  { label: 'Ejecutado Real (AC)', value: executedAC, color: 'bg-emerald-500' },
                  { label: 'Facturado / Recaudado', value: billedCollected, color: 'bg-indigo-500' },
                ].map((bar) => (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">{bar.label}</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">{formatCOP(bar.value)}</span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-2.5 rounded-full ${bar.color} transition-all`}
                        style={{ width: `${Math.min(100, Math.round((bar.value / maxCash) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
                {(() => {
                  const advPct = Number(project.advancePaymentPercentage || 0);
                  const retPct = Number(project.retentionGuaranteePercentage || 0);
                  const advAmort = Math.round(billedCollected * (advPct / 100));
                  const retGar = Math.round(billedCollected * (retPct / 100));
                  return (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
                      <span>Amort. Anticipo ({advPct}%): <strong className="text-slate-700 dark:text-slate-200 tabular-nums">{formatCOP(advAmort)}</strong></span>
                      <span>Rete-garantía ({retPct}%): <strong className="text-slate-700 dark:text-slate-200 tabular-nums">{formatCOP(retGar)}</strong></span>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
          </div>
        );
      })()}

      {/* 3. HISTORIAL DE BITÁCORA DIARIA (DDR) */}
      {dailyReports.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                <History size={16} />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                  Bitácora de Campo Reciente (Diario de Obra DDR)
                </h3>
                <p className="text-[10px] text-slate-500">
                  {dailyReports.length} reporte(s) de jornada registrados por el equipo técnico
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowDdrForm(true)}
              className="text-xs font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} />
              <span>Añadir Reporte</span>
            </button>
          </div>

          <div className="space-y-2.5">
            {dailyReports.slice(0, 5).map((rep) => (
              <div
                key={rep.id}
                className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-800/40 space-y-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{rep.date}</span>
                    <span className="text-[11px] text-slate-400">• Por {rep.author}</span>
                    {rep.intervenedComponents && (
                      <span className="px-2 py-0.5 rounded-md bg-sky-100 text-[#00668F] text-[10px] font-bold">
                        {rep.intervenedComponents}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-500">
                      Cuadrilla: <strong>{rep.crewCount} técnicos</strong>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      Avance: {rep.progressReportedPct}%
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {rep.activitiesSummary}
                </p>

                {rep.safetyObservations && (
                  <div className="text-[11px] text-slate-500 bg-white dark:bg-slate-900/60 p-2 rounded-lg border border-slate-200/60 dark:border-slate-700/60 flex items-center gap-1.5">
                    <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
                    <span>SST: {rep.safetyObservations}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. RENDERIZADOR DE PARÁMETROS TÉCNICOS STC TELEFÉRICOS */}
      {Object.keys(dyn).length === 0 && Object.keys((project as any).technicalParameters || {}).length === 0 ? (
        <div className="bg-white dark:bg-slate-900 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Radio size={15} className="text-[#00668F] shrink-0" />
            <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
              Parámetros Técnicos — {(project as any).service || project.serviceType || 'STC'}
            </span>
            <span className="text-slate-400 hidden sm:inline">· Sin parámetros configurados</span>
          </div>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab('suministros')}
              className="px-2.5 py-1 rounded-lg bg-[#00668F] hover:bg-[#005273] text-white text-[11px] font-bold cursor-pointer shrink-0"
            >
              + Configurar Parámetros
            </button>
          )}
        </div>
      ) : (
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#00668F] flex items-center justify-center">
              <Radio size={16} />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                Parámetros Técnicos — {(project as any).service || project.serviceType || 'STC'}
              </h3>
              <p className="text-[10px] text-slate-500">
                Especificaciones de teleférico según la especialidad técnica
              </p>
            </div>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
            Centro de Costos: {project.costCenter}
          </span>
        </div>

        {/* Renderizado Condicional por Especialidad de Cable */}
        {Object.keys(dyn).length === 0 && Object.keys((project as any).technicalParameters || {}).length === 0 ? (
          <div className="px-4 py-2.5 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl text-xs">
            <span className="text-slate-400">Sin parámetros técnicos configurados para este servicio.</span>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('suministros')}
                className="px-2.5 py-1 rounded-lg bg-[#00668F] hover:bg-[#005273] text-white text-[11px] font-bold cursor-pointer shrink-0"
              >
                + Configurar Parámetros
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {/* Inspecciones END / MRT */}
            {dyn.testType && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold block">Método de Ensayo END</span>
                <span className="text-xs sm:text-sm font-bold text-[#00668F] block">{dyn.testType}</span>
                <span className="text-[10px] text-slate-400 block">Norma: {dyn.applicableStandard || 'UNE EN 12927'}</span>
              </div>
            )}

            {dyn.cableDiameterMm !== undefined && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold block">Diámetro de Cable</span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block">{dyn.cableDiameterMm} mm</span>
                <span className="text-[10px] text-slate-400 block">Longitud: {dyn.cableLengthMeters || 0} m</span>
              </div>
            )}

            {dyn.cableConstruction && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold block">Construcción Cable</span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block truncate">{dyn.cableConstruction}</span>
                <span className="text-[10px] text-slate-400 block">Sensor: {dyn.mrtSensorHead || 'Estándar'}</span>
              </div>
            )}

            {/* Mantenimiento y Montaje */}
            {dyn.component && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold block">Componente Intervenido</span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block">{dyn.component}</span>
                <span className="text-[10px] text-slate-400 block">Sistema: {dyn.systemType ? dyn.systemType.replace('_', ' ') : 'Monocable'}</span>
              </div>
            )}

            {dyn.towersCount !== undefined && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold block">Pilonas / Torres</span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block">{dyn.towersCount} torres</span>
                <span className="text-[10px] text-slate-400 block">{dyn.heavyLiftingRequired ? 'Requiere grúa en torre' : 'Sin grúa'}</span>
              </div>
            )}

            {dyn.cableSplicingRequired !== undefined && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold block">Empalme de Cable</span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block">
                  {dyn.cableSplicingRequired ? 'Recorte & Empalme Requerido' : 'No requiere empalme'}
                </span>
                {dyn.splicingLengthMeters && (
                  <span className="text-[10px] text-slate-400 block">Longitud empalme: {dyn.splicingLengthMeters}m</span>
                )}
              </div>
            )}

            {/* Proyectos Especiales / Modernización */}
            {dyn.modernizationType && (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold block">Tipo Modernización</span>
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 block capitalize">{dyn.modernizationType.replace('_', ' ')}</span>
                <span className="text-[10px] text-slate-400 block">Parada max: {dyn.interruptionHoursAllowed || 0} hrs</span>
              </div>
            )}

            {dyn.technicalScope && (
              <div className="col-span-2 sm:col-span-3 p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                <span className="text-[10px] text-slate-500 font-bold block">Alcance Técnico del Proyecto</span>
                <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">{dyn.technicalScope}</p>
              </div>
            )}
          </div>
        )}
      </div>
      )}
      <ProjectOperationsHub project={project} />
    </div>
  );
};