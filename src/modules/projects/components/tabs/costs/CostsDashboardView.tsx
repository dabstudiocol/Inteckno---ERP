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
      {/* Panel Ejecutivo Flat-Translucent */}
      <div className="bg-[rgba(37,99,235,0.06)] p-5 sm:p-6 rounded-2xl text-[#0F172A] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-[rgba(37,99,235,0.12)] text-[#1D4ED8] px-2.5 py-0.5 rounded-full">
                Control de Proyecto • Motor EVM Único
              </span>
              <span className="text-xs text-[#0F172A] font-semibold bg-[rgba(15,23,42,0.06)] px-2.5 py-0.5 rounded-lg">
                {project.code}
              </span>
            </div>
            <p className="text-xs text-gray-500 font-medium mt-1.5">
              Balance financiero consolidado, costos reales, presupuesto contractual y márgenes proyectados.
            </p>
          </div>

          <div className="bg-[rgba(217,119,6,0.12)] p-3.5 rounded-2xl flex items-center gap-3 self-start md:self-auto">
            <div
              className={`p-2.5 rounded-xl ${
                fin.projectedMarginPct === null
                  ? 'bg-[rgba(15,23,42,0.06)] text-gray-400'
                  : fin.projectedMarginPct >= 30
                  ? 'bg-[rgba(5,150,105,0.16)] text-[#047857]'
                  : 'bg-[rgba(217,119,6,0.16)] text-[#B45309]'
              }`}
            >
              <TrendingUp size={22} />
            </div>
            <div>
              <span className="text-[10px] text-gray-600 block uppercase font-bold tracking-wider">
                Margen Proyectado (EAC)
              </span>
              <span
                className={`text-xl font-bold tracking-tight tabular-nums ${
                  fin.projectedMarginPct === null
                    ? 'text-gray-400'
                    : fin.projectedMarginPct >= 30
                    ? 'text-[#047857]'
                    : fin.projectedMarginPct >= 15
                    ? 'text-[#B45309]'
                    : 'text-[#B91C1C]'
                }`}
              >
                {fin.projectedMarginPct !== null ? `${fin.projectedMarginPct.toFixed(1)}%` : 'N/D'}
              </span>
              <span className="text-[9.5px] text-gray-500 block mt-0.5 font-medium">
                {fin.hasRegisteredCosts ? '(Contrato - EAC) / Contrato' : 'Sin costos registrados'}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Tarjetas Bento Flat-Translucent */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 bg-[rgba(37,99,235,0.10)] rounded-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[#1D4ED8] text-[11px] font-bold uppercase tracking-wider">
                <span>Valor Contractual</span>
                <DollarSign size={14} className="text-[#1D4ED8]" />
              </div>
              <div className="text-lg font-bold text-[#0F172A] mt-1.5 tabular-nums">
                {formatCOP(fin.contractValue)}
              </div>
            </div>
            <div className="text-[11px] text-gray-600 mt-2.5 pt-2 flex items-center justify-between font-medium">
              <span>Línea Base PV:</span>
              <span className="font-bold text-[#1D4ED8] tabular-nums">{formatCOP(fin.plannedCostPV)}</span>
            </div>
          </div>

          <div className="p-4 bg-[rgba(220,38,38,0.09)] rounded-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[#B91C1C] text-[11px] font-bold uppercase tracking-wider">
                <span>Costo Real (AC)</span>
                <TrendingDown size={14} className="text-[#B91C1C]" />
              </div>
              <div className="text-lg font-bold text-[#B91C1C] mt-1.5 tabular-nums">
                {formatCOP(fin.actualCostAC)}
              </div>
            </div>
            <div className="text-[11px] text-gray-600 mt-2.5 pt-2 flex items-center justify-between font-medium">
              <span>Comprometido OC:</span>
              <span className="font-bold text-[#B45309] tabular-nums">{formatCOP(fin.committedCostCOP)}</span>
            </div>
          </div>

          <div className="p-4 bg-[rgba(5,150,105,0.10)] rounded-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[#047857] text-[11px] font-bold uppercase tracking-wider">
                <span>Utilidad Proyectada</span>
                <TrendingUp size={14} className="text-[#047857]" />
              </div>
              <div className="text-lg font-bold text-[#047857] mt-1.5 tabular-nums">
                {canViewFinancialProfit ? formatCOP(fin.projectedProfitCOP) : '•••••••••'}
              </div>
            </div>
            <div className="text-[11px] text-gray-600 mt-2.5 pt-2 flex items-center justify-between font-medium">
              <span>Sobre Costos Oferta:</span>
              <span className="font-semibold text-[#047857] tabular-nums">
                {canViewFinancialProfit && offerBudget.totalBudgetedCost > 0
                  ? `${((offerBudget.totalBudgetedProfit / offerBudget.totalBudgetedCost) * 100).toFixed(1)}%`
                  : canViewFinancialProfit
                  ? 'N/D'
                  : 'Confidencial'}
              </span>
            </div>
          </div>

          <div className="p-4 bg-[rgba(124,58,237,0.09)] rounded-2xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between text-[#6D28D9] text-[11px] font-bold uppercase tracking-wider">
                <span>Facturación & Cobro</span>
                <Receipt size={14} className="text-[#6D28D9]" />
              </div>
              <div className="text-lg font-bold text-[#6D28D9] mt-1.5 tabular-nums">
                {formatCOP(totalInvoiced)}
              </div>
            </div>
            <div className="text-[11px] text-gray-600 mt-2.5 pt-2 flex items-center justify-between font-medium">
              <span>Por Facturar:</span>
              <span className="font-bold text-[#1D4ED8] tabular-nums">{formatCOP(pendingToInvoice)}</span>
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
