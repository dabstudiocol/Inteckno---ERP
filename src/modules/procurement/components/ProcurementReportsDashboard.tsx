import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  Building2,
  FolderKanban,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowUpRight,
  Printer,
  Download,
  Filter,
  DollarSign,
  PackageCheck,
  Truck,
} from 'lucide-react';
import { PurchaseOrder, Project, Partner } from '../../../types';
import { formatCOP, formatUSD, formatTRM } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ProcurementDonutBreakdownCard } from './ProcurementDonutBreakdownCard';

interface ProcurementReportsDashboardProps {
  purchaseOrders: PurchaseOrder[];
  projects: Project[];
  partners: Partner[];
  trm: number;
}

type PeriodFilter = 'current_month' | 'last_month' | 'year' | 'all';
type ScopeFilter = 'all' | 'projects' | 'office';

export const ProcurementReportsDashboard: React.FC<ProcurementReportsDashboardProps> = ({
  purchaseOrders,
  projects,
  partners,
  trm,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('current_month');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [hoveredProjectIdx, setHoveredProjectIdx] = useState<number | null>(null);
  const [hoveredSupplierIdx, setHoveredSupplierIdx] = useState<number | null>(null);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed

  // Filtrado de órdenes de compra
  const filteredOrders = useMemo(() => {
    return purchaseOrders.filter((po) => {
      if (!po || po.status === 'rejected') return false;

      // Filtro de periodo
      if (po.date) {
        const orderDate = new Date(po.date);
        if (period === 'current_month') {
          if (
            orderDate.getFullYear() !== currentYear ||
            orderDate.getMonth() !== currentMonth
          ) {
            return false;
          }
        } else if (period === 'last_month') {
          const targetMonth = currentMonth === 0 ? 11 : currentMonth - 1;
          const targetYear = currentMonth === 0 ? currentYear - 1 : currentYear;
          if (
            orderDate.getFullYear() !== targetYear ||
            orderDate.getMonth() !== targetMonth
          ) {
            return false;
          }
        } else if (period === 'year') {
          if (orderDate.getFullYear() !== currentYear) {
            return false;
          }
        }
      }

      // Filtro por alcance (Proyectos vs Oficina)
      const isProjectPo = Boolean(
        po.projectCode &&
        po.projectCode !== 'OFICINA' &&
        po.projectCode !== 'Administración & Oficina' &&
        po.projectCode !== 'General'
      );

      if (scope === 'projects' && !isProjectPo) return false;
      if (scope === 'office' && isProjectPo) return false;

      // Filtro específico de proyecto
      if (selectedProjectId !== 'all') {
        const proj = projects.find((p) => p.id === selectedProjectId);
        if (proj && po.projectCode !== proj.code) return false;
      }

      return true;
    });
  }, [purchaseOrders, period, scope, selectedProjectId, currentYear, currentMonth, projects]);

  // Cálculos consolidados en COP y USD
  const metrics = useMemo(() => {
    let totalCOP = 0;
    let projectCOP = 0;
    let officeCOP = 0;
    let receivedCount = 0;
    let pendingCount = 0;
    let overdueCount = 0;

    const todayStr = new Date().toISOString().split('T')[0];

    filteredOrders.forEach((po) => {
      const orderTotalCOP =
        po.totalAmountCOP ||
        (po.totalAmountUSD ? Math.round(po.totalAmountUSD * trm) : 0) ||
        (po.items || []).reduce((acc, it) => acc + (it.orderedQty || it.qty || 0) * (it.unitPriceCOP || 0), 0);

      totalCOP += orderTotalCOP;

      const isProject = Boolean(
        po.projectCode &&
        po.projectCode !== 'OFICINA' &&
        po.projectCode !== 'Administración & Oficina' &&
        po.projectCode !== 'General'
      );

      if (isProject) {
        projectCOP += orderTotalCOP;
      } else {
        officeCOP += orderTotalCOP;
      }

      if (po.status === 'received') {
        receivedCount++;
      } else {
        pendingCount++;
        if (po.estimatedArrivalDate && po.estimatedArrivalDate < todayStr) {
          overdueCount++;
        }
      }
    });

    const totalUSD = totalCOP > 0 ? Number((totalCOP / trm).toFixed(2)) : 0;
    const projectPct = totalCOP > 0 ? Math.round((projectCOP / totalCOP) * 100) : 0;
    const officePct = totalCOP > 0 ? Math.round((officeCOP / totalCOP) * 100) : 0;

    return {
      totalCOP,
      totalUSD,
      projectCOP,
      projectPct,
      officeCOP,
      officePct,
      ordersCount: filteredOrders.length,
      receivedCount,
      pendingCount,
      overdueCount,
    };
  }, [filteredOrders, trm]);

  // Desglose Integral de Compras (Proyectos STC + Sedes, Oficinas y Taller)
  const projectsBreakdown = useMemo(() => {
    const map = new Map<string, { code: string; name: string; category: string; totalCOP: number; count: number }>();

    filteredOrders.forEach((po) => {
      let code = po.projectCode || 'OFICINA';
      let name = 'Administración & Sede Principal';
      let category = 'Oficina / General';

      const proj = projects.find((p) => p.code === code || p.id === po.projectId);
      if (proj) {
        code = proj.code;
        name = proj.name;
        category = 'Proyecto STC';
      } else if (code.toUpperCase().includes('TALLER') || code.toUpperCase().includes('MANT')) {
        name = 'Taller Central & Mantenimiento';
        category = 'Taller / Operación';
      } else if (code.toUpperCase().includes('EPP') || code.toUpperCase().includes('DOTACION')) {
        name = 'Dotación & Seguridad Industrial';
        category = 'Seguridad / SST';
      } else if (code === 'OFICINA' || code === 'General' || code.toUpperCase().includes('ADMIN')) {
        name = 'Sede Administrativa & Operaciones';
        category = 'Oficina & Sedes';
      } else {
        name = code;
        category = 'Destino Operativo';
      }

      const orderTotalCOP =
        po.totalAmountCOP ||
        (po.totalAmountUSD ? Math.round(po.totalAmountUSD * trm) : 0) ||
        (po.items || []).reduce((acc, it) => acc + (it.orderedQty || it.qty || 0) * (it.unitPriceCOP || 0), 0);

      const existing = map.get(code) || { code, name, category, totalCOP: 0, count: 0 };
      existing.totalCOP += orderTotalCOP;
      existing.count += 1;
      map.set(code, existing);
    });

    return Array.from(map.values()).sort((a, b) => b.totalCOP - a.totalCOP);
  }, [filteredOrders, projects, trm]);

  // Top Proveedores
  const topSuppliers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; totalCOP: number; count: number }>();

    filteredOrders.forEach((po) => {
      const suppName = po.supplierName || 'Proveedor no especificado';
      const orderTotalCOP =
        po.totalAmountCOP ||
        (po.totalAmountUSD ? Math.round(po.totalAmountUSD * trm) : 0) ||
        (po.items || []).reduce((acc, it) => acc + (it.orderedQty || it.qty || 0) * (it.unitPriceCOP || 0), 0);

      const existing = map.get(suppName) || { id: po.supplierId || suppName, name: suppName, totalCOP: 0, count: 0 };
      existing.totalCOP += orderTotalCOP;
      existing.count += 1;
      map.set(suppName, existing);
    });

    return Array.from(map.values())
      .sort((a, b) => b.totalCOP - a.totalCOP)
      .slice(0, 5);
  }, [filteredOrders, trm]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      
      {/* Barra de Filtros y Acciones del Reporte */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          
          {/* Selector de Periodo */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setPeriod('current_month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                period === 'current_month'
                  ? 'bg-[#003650] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mes Actual
            </button>
            <button
              onClick={() => setPeriod('last_month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                period === 'last_month'
                  ? 'bg-[#003650] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mes Anterior
            </button>
            <button
              onClick={() => setPeriod('year')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                period === 'year'
                  ? 'bg-[#003650] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Año {currentYear}
            </button>
            <button
              onClick={() => setPeriod('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                period === 'all'
                  ? 'bg-[#003650] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Histórico Completo
            </button>
          </div>

          {/* Filtro por Ámbito */}
          <div className="w-56 shrink-0">
            <CreatableSelect
              value={
                scope === 'all' ? 'Todo (Proyectos + Oficina)' :
                scope === 'projects' ? 'Solo Proyectos STC' :
                scope === 'office' ? 'Solo Oficina & Administrativo' :
                scope
              }
              onChange={(val) => {
                if (val === 'Todo (Proyectos + Oficina)' || !val) setScope('all');
                else if (val === 'Solo Proyectos STC') setScope('projects');
                else if (val === 'Solo Oficina & Administrativo') setScope('office');
                else setScope(val as any);
              }}
              options={[
                'Todo (Proyectos + Oficina)',
                'Solo Proyectos STC',
                'Solo Oficina & Administrativo',
              ]}
              placeholder="Ámbito..."
              
              allowCustomText={false}
              inputClassName="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden"
            />
          </div>

          {/* Filtro por Proyecto específico */}
          {scope !== 'office' && (
            <div className="w-64 shrink-0">
              <CreatableSelect
                value={
                  selectedProjectId === 'all'
                    ? 'Todos los Proyectos'
                    : (() => {
                        const found = projects.find((p) => p.id === selectedProjectId);
                        return found ? `${found.code} - ${found.name}` : selectedProjectId;
                      })()
                }
                onChange={(val) => {
                  if (val === 'Todos los Proyectos' || !val) {
                    setSelectedProjectId('all');
                  } else {
                    const code = val.split(' - ')[0]?.trim();
                    const found = projects.find((p) => p.code === code || p.id === val);
                    setSelectedProjectId(found ? found.id : val);
                  }
                }}
                options={[
                  'Todos los Proyectos',
                  ...projects.map((p) => `${p.code} - ${p.name}`),
                ]}
                placeholder="Proyecto..."
                
                allowCustomText={false}
                inputClassName="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-hidden"
              />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            title="Imprimir informe de compras"
          >
            <Printer size={14} className="text-[#003650]" />
            <span>Imprimir Informe</span>
          </button>
        </div>
      </div>

      {/* KPI CARDS CON COLORES SÓLIDOS Y MONEDA PRINCIPAL COP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        
        {/* Total Comprado */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Comprado ({period === 'current_month' ? 'Mes' : 'Periodo'})</span>
            <DollarSign size={16} className="text-[#003650]" />
          </div>
          <div className="text-xl font-black text-slate-900 tracking-tight">
            {formatCOP(metrics.totalCOP)}
          </div>
          <div className="text-[11px] font-semibold text-slate-500 flex items-center justify-between pt-0.5">
            <span>Equivalente TRM:</span>
            <span className="font-mono text-slate-700 font-bold">{formatUSD(metrics.totalUSD)}</span>
          </div>
        </div>

        {/* Destinado a Proyectos */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">En Proyectos STC</span>
            <FolderKanban size={16} className="text-[#00668F]" />
          </div>
          <div className="text-xl font-black text-[#003650] tracking-tight">
            {formatCOP(metrics.projectCOP)}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
            <span>Participación:</span>
            <span className="font-bold text-[#00668F] bg-sky-50 px-2 py-0.5 rounded-md">
              {metrics.projectPct}% del gasto
            </span>
          </div>
        </div>

        {/* Destinado a Oficina / General */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">En Oficina & Sede</span>
            <Building2 size={16} className="text-slate-600" />
          </div>
          <div className="text-xl font-black text-slate-800 tracking-tight">
            {formatCOP(metrics.officeCOP)}
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
            <span>Participación:</span>
            <span className="font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
              {metrics.officePct}% del gasto
            </span>
          </div>
        </div>

        {/* Estado Operativo de Órdenes */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-1">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-bold uppercase tracking-wider">Estado de Entregas</span>
            <Truck size={16} className="text-emerald-700" />
          </div>
          <div className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <span>{metrics.ordersCount}</span>
            <span className="text-xs font-normal text-slate-400 font-sans">órdenes emitidas</span>
          </div>
          <div className="flex items-center gap-2 text-[11px] pt-0.5">
            <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">
              {metrics.receivedCount} en almacén
            </span>
            <span className="text-amber-700 font-bold bg-amber-50 px-1.5 py-0.5 rounded">
              {metrics.pendingCount} en tránsito
            </span>
            {metrics.overdueCount > 0 && (
              <span className="text-rose-700 font-bold bg-rose-50 px-1.5 py-0.5 rounded">
                {metrics.overdueCount} atrasadas
              </span>
            )}
          </div>
        </div>

      </div>

      {/* SECCIÓN ANALÍTICA: DESGLOSE POR PROYECTO & TOP PROVEEDORES CON GRÁFICOS DE PIE INTERACTIVOS Y RESPONSIVOS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        
        <ProcurementDonutBreakdownCard
          title="Distribución de Compras por Destino"
          subtitle="Pase el cursor sobre el gráfico o la lista para explorar"
          icon={<FolderKanban size={18} />}
          iconBgClass="bg-sky-50 text-[#00668F]"
          countBadge={`${projectsBreakdown.length} destinos`}
          emptyText="No hay órdenes registradas en este período."
          items={projectsBreakdown.map((item) => ({
            key: item.code,
            codeBadge: item.code,
            categoryBadge: item.category,
            title: item.name,
            totalCOP: item.totalCOP,
            countLabel: `${item.count} ${item.count === 1 ? 'orden emitida' : 'órdenes emitidas'}`,
          }))}
          colors={['#00668F', '#F59E0B', '#10B981', '#8B5CF6', '#0EA5E9', '#EC4899', '#14B8A6']}
          totalCOP={metrics.totalCOP}
          totalUSD={metrics.totalUSD}
          trm={trm}
          hoveredIdx={hoveredProjectIdx}
          setHoveredIdx={setHoveredProjectIdx}
        />

        <ProcurementDonutBreakdownCard
          title="Origen de las Compras (Proveedores)"
          subtitle="Volumen y cuota por proveedor contratado"
          icon={<Building2 size={18} />}
          iconBgClass="bg-emerald-50 text-emerald-600"
          countBadge={`${topSuppliers.length} aliados`}
          emptyText="No hay órdenes registradas con proveedores en este período."
          items={topSuppliers.map((supp) => ({
            key: supp.id,
            title: supp.name,
            totalCOP: supp.totalCOP,
            countLabel: `${supp.count} ${supp.count === 1 ? 'orden registrada' : 'órdenes registradas'}`,
          }))}
          colors={['#00668F', '#F59E0B', '#10B981', '#8B5CF6', '#0EA5E9', '#EC4899', '#14B8A6']}
          totalCOP={metrics.totalCOP}
          totalUSD={metrics.totalUSD}
          trm={trm}
          hoveredIdx={hoveredSupplierIdx}
          setHoveredIdx={setHoveredSupplierIdx}
        />

      </div>

      {/* RESUMEN DETALLADO DE ÓRDENES EN EL PERÍODO */}
      <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div>
            <h4 className="text-sm font-bold text-slate-900">Listado de Órdenes del Período ({filteredOrders.length})</h4>
            <p className="text-xs text-slate-500">Registro auditable con fecha, proveedor, proyecto e importe en COP y USD</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-bold">
                <th className="py-2.5 px-3">N° Orden</th>
                <th className="py-2.5 px-3">Fecha</th>
                <th className="py-2.5 px-3">Proveedor</th>
                <th className="py-2.5 px-3">Imputación (Destino)</th>
                <th className="py-2.5 px-3">Estado Almacén</th>
                <th className="py-2.5 px-3 text-right">Total COP</th>
                <th className="py-2.5 px-3 text-right">Total USD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map((po) => {
                const totalCOP =
                  po.totalAmountCOP ||
                  (po.totalAmountUSD ? Math.round(po.totalAmountUSD * trm) : 0) ||
                  (po.items || []).reduce((acc, it) => acc + (it.orderedQty || it.qty || 0) * (it.unitPriceCOP || 0), 0);
                const totalUSD = totalCOP > 0 ? Number((totalCOP / trm).toFixed(2)) : 0;

                return (
                  <tr key={po.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#003650]">{po.orderNumber}</td>
                    <td className="py-2.5 px-3 text-slate-500">{po.date || '—'}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{po.supplierName}</td>
                    <td className="py-2.5 px-3">
                      <span className="font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                        {po.projectCode || 'Oficina'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          po.status === 'received'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {po.status === 'received' ? 'En Bodega' : 'En Tránsito'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      {formatCOP(totalCOP)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                      {formatUSD(totalUSD)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
