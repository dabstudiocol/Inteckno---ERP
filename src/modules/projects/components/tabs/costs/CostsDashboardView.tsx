import React, { useMemo } from 'react';
import {
  DollarSign,
  Filter,
  Receipt,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Project, WBSTask } from '../../../../../types';
import { CostMatrixItem, ProjectOfferBudget } from '../../../../../types/ProjectSchema';
import { calculateProjectFinancials } from '../../../../../core/services/projectFinancialEngine';
import { formatCOP } from '../../../../../core/services/trmService';
import { getCategoryMeta } from './costsHelpers';

interface CostsDashboardViewProps {
  project: Project;
  tasks: WBSTask[];
  costItems: CostMatrixItem[];
  offerBudget: ProjectOfferBudget;
  availableItemCodes: { code: string; name: string }[];
  dashboardItemFilter: string;
  onChangeItemFilter: (itemCode: string) => void;
  canViewFinancialProfit: boolean;
  currentTrm: number;
}

export const CostsDashboardView: React.FC<CostsDashboardViewProps> = ({
  project,
  tasks,
  costItems,
  offerBudget,
  availableItemCodes,
  dashboardItemFilter,
  onChangeItemFilter,
  canViewFinancialProfit,
}) => {
  const projectTasks = useMemo(
    () => tasks.filter((t) => t.projectId === project.id),
    [tasks, project.id]
  );

  // Fuente única de verdad EVM: calculateProjectFinancials
  const scopedProject = useMemo<Project>(() => {
    if (dashboardItemFilter === 'todos') return project;
    const scopedMatrix = costItems.filter(
      (c) => (c.itemCode || '').toUpperCase() === dashboardItemFilter.toUpperCase()
    );
    return {
      ...project,
      costMatrix: scopedMatrix,
      actualCostAC: scopedMatrix.reduce((s, c) => s + (c.actualTotal || 0), 0),
    };
  }, [project, costItems, dashboardItemFilter]);

  const fin = useMemo(
    () => calculateProjectFinancials(scopedProject, projectTasks),
    [scopedProject, projectTasks]
  );

  const visibleCostItems = useMemo(() => {
    if (dashboardItemFilter === 'todos') return costItems;
    return costItems.filter(
      (c) => (c.itemCode || '').toUpperCase() === dashboardItemFilter.toUpperCase()
    );
  }, [costItems, dashboardItemFilter]);

  const sumDirect = visibleCostItems
    .filter((c) => c.costType !== 'indirecto')
    .reduce((s, c) => s + (c.actualTotal || c.plannedTotal || 0), 0);
  const sumIndirect = visibleCostItems
    .filter((c) => c.costType === 'indirecto')
    .reduce((s, c) => s + (c.actualTotal || c.plannedTotal || 0), 0);

  const totalInvoiced = project.totalInvoiced || 0;
  const pendingToInvoice = Math.max(0, fin.contractValue - totalInvoiced);

  const csiVal = fin.cpi !== null ? Number((fin.cpi * fin.spi).toFixed(3)) : null;
  const etcVal = Math.max(0, fin.eac - fin.actualCostAC);
  const vacVal = fin.plannedCostPV - fin.eac;

  const categoryChartData = useMemo(() => {
    const map = new Map<string, { name: string; planeado: number; real: number }>();
    visibleCostItems.forEach((c) => {
      const meta = getCategoryMeta(c.category);
      const prev = map.get(meta.shortLabel) || { name: meta.shortLabel, planeado: 0, real: 0 };
      prev.planeado += c.plannedTotal || 0;
      prev.real += c.actualTotal || c.actualQuantity * c.actualUnitCost || 0;
      map.set(meta.shortLabel, prev);
    });
    return Array.from(map.values());
  }, [visibleCostItems]);

  const pieData = [
    { name: 'Costos Directos', value: sumDirect, color: '#00668F' },
    { name: 'Costos Indirectos', value: sumIndirect, color: '#7c3aed' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Panel Ejecutivo */}
      <div className="bg-gradient-to-br from-slate-950 via-slate-900 to-[#003b54] p-5 sm:p-6 rounded-3xl border border-sky-900/60 text-white shadow-xl space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-sky-500/20 text-cyan-300 border border-sky-400/30 px-2.5 py-0.5 rounded-full">
                Control de Proyecto • Motor EVM Único
              </span>
              <span className="text-xs text-sky-200 font-mono font-bold bg-white/5 px-2 py-0.5 rounded-lg border border-white/10">
                {project.code}
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-2">
              Balance financiero consolidado, costos reales, presupuesto contractual y márgenes proyectados.
            </p>
          </div>

          <div className="bg-white/5 p-3.5 rounded-2xl border border-white/10 backdrop-blur-sm flex items-center gap-3 self-start md:self-auto">
            <div
              className={`p-2.5 rounded-xl ${
                fin.projectedMarginPct === null
                  ? 'bg-slate-800 text-slate-400'
                  : fin.projectedMarginPct >= 30
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
              }`}
            >
              <TrendingUp size={22} />
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block uppercase font-bold tracking-wider">
                Margen Proyectado (EAC)
              </span>
              <span
                className={`text-xl font-black font-mono tracking-tight ${
                  fin.projectedMarginPct === null
                    ? 'text-slate-400'
                    : fin.projectedMarginPct >= 30
                    ? 'text-emerald-400'
                    : fin.projectedMarginPct >= 15
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {fin.projectedMarginPct !== null ? `${fin.projectedMarginPct.toFixed(1)}%` : 'N/D'}
              </span>
              <span className="text-[9px] text-slate-400 block mt-0.5">
                {fin.hasRegisteredCosts ? '(Contrato - EAC) / Contrato' : 'Sin costos registrados'}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Tarjetas Bento */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 bg-white/[0.07] rounded-2xl border border-white/10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-sky-300 text-[11px] font-bold uppercase tracking-wider">
                <span>Valor Contractual</span>
                <DollarSign size={14} className="text-sky-400" />
              </div>
              <div className="text-lg font-black text-white mt-1.5 font-mono">
                {formatCOP(fin.contractValue)}
              </div>
            </div>
            <div className="text-[11px] text-slate-300 mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between">
              <span>Línea Base PV:</span>
              <span className="font-mono font-bold text-sky-200">{formatCOP(fin.plannedCostPV)}</span>
            </div>
          </div>

          <div className="p-4 bg-white/[0.07] rounded-2xl border border-white/10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-rose-300 text-[11px] font-bold uppercase tracking-wider">
                <span>Costo Real (AC)</span>
                <TrendingDown size={14} className="text-rose-400" />
              </div>
              <div className="text-lg font-black text-rose-300 mt-1.5 font-mono">
                {formatCOP(fin.actualCostAC)}
              </div>
            </div>
            <div className="text-[11px] text-slate-300 mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between">
              <span>Comprometido OC:</span>
              <span className="font-mono font-bold text-amber-300">{formatCOP(fin.committedCostCOP)}</span>
            </div>
          </div>

          <div className="p-4 bg-white/[0.07] rounded-2xl border border-white/10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                <span>Utilidad Proyectada</span>
                <TrendingUp size={14} className="text-emerald-400" />
              </div>
              <div className="text-lg font-black text-emerald-300 mt-1.5 font-mono">
                {canViewFinancialProfit ? formatCOP(fin.projectedProfitCOP) : '•••••••••'}
              </div>
            </div>
            <div className="text-[11px] text-slate-300 mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between">
              <span>Sobre Costos Oferta:</span>
              <span className="font-semibold text-emerald-300 font-mono">
                {canViewFinancialProfit && offerBudget.totalBudgetedCost > 0
                  ? `${((offerBudget.totalBudgetedProfit / offerBudget.totalBudgetedCost) * 100).toFixed(1)}%`
                  : canViewFinancialProfit
                  ? 'N/D'
                  : 'Confidencial'}
              </span>
            </div>
          </div>

          <div className="p-4 bg-white/[0.07] rounded-2xl border border-white/10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-cyan-300 text-[11px] font-bold uppercase tracking-wider">
                <span>Facturación & Cobro</span>
                <Receipt size={14} className="text-cyan-400" />
              </div>
              <div className="text-lg font-black text-cyan-200 mt-1.5 font-mono">
                {formatCOP(totalInvoiced)}
              </div>
            </div>
            <div className="text-[11px] text-slate-300 mt-2.5 pt-2 border-t border-white/10 flex items-center justify-between">
              <span>Por Facturar:</span>
              <span className="font-mono font-bold text-sky-300">{formatCOP(pendingToInvoice)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filtro por ITEM */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-[#00668F]/10 text-[#00668F]">
            <Filter size={16} />
          </span>
          <div>
            <h4 className="text-xs font-bold text-slate-800">Filtro Interactivo por ITEM</h4>
            <p className="text-[10px] text-slate-400">
              {dashboardItemFilter === 'todos'
                ? 'Mostrando todos los ITEMS y costos consolidados del proyecto'
                : `Filtrando datos de la carpeta ${dashboardItemFilter}`}
            </p>
          </div>
        </div>
        <select
          value={dashboardItemFilter}
          onChange={(e) => onChangeItemFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700"
        >
          <option value="todos">Todos los ITEMS ({availableItemCodes.length})</option>
          {availableItemCodes.map((it) => (
            <option key={it.code} value={it.code}>
              {it.code} — {it.name}
            </option>
          ))}
        </select>
      </div>

      {/* Tarjetas EVM */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Valor Ganado (EV)</span>
          <div className="text-sm font-black font-mono text-slate-900 mt-1">{formatCOP(fin.earnedValueEV)}</div>
        </div>
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Variación Costo (CV)</span>
          <div className={`text-sm font-black font-mono mt-1 ${fin.costVarianceCV >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {formatCOP(fin.costVarianceCV)}
          </div>
        </div>
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase">CPI (Costo)</span>
          <div className={`text-sm font-black font-mono mt-1 ${fin.cpi === null ? 'text-slate-500' : fin.cpi >= 1 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {fin.cpi !== null ? fin.cpi.toFixed(2) : 'N/D'}
          </div>
        </div>
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase">SPI (Tiempo)</span>
          <div className={`text-sm font-black font-mono mt-1 ${fin.spi >= 1 ? 'text-emerald-600' : 'text-amber-600'}`}>
            {fin.spi.toFixed(2)}
          </div>
        </div>
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase">CSI (CPI×SPI)</span>
          <div className="text-sm font-black font-mono text-slate-900 mt-1">
            {csiVal !== null ? csiVal.toFixed(3) : 'N/D'}
          </div>
        </div>
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase">EAC Estimado</span>
          <div className="text-sm font-black font-mono text-cyan-800 mt-1">{formatCOP(fin.eac)}</div>
        </div>
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase">ETC Por Concluir</span>
          <div className="text-sm font-black font-mono text-teal-700 mt-1">{formatCOP(etcVal)}</div>
        </div>
        <div className="p-3.5 bg-white rounded-2xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-500 uppercase">VAC Variación</span>
          <div className={`text-sm font-black font-mono mt-1 ${vacVal >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {formatCOP(vacVal)}
          </div>
        </div>
      </div>

      {/* Gráficos */}
      {(categoryChartData.length > 0 || pieData.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Planeado vs. Ejecutado por Categoría (COP)
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(val: any) => formatCOP(Number(val) || 0)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="planeado" name="Planeado" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="real" name="Real Ejecutado" fill="#00668F" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-3">
              Directos vs. Indirectos
            </h4>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={3}>
                    {pieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: any) => formatCOP(Number(val) || 0)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
