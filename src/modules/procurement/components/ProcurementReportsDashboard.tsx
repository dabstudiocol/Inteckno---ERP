import React, { useState, useMemo, useEffect } from 'react';
import {
  BarChart3,
  Building2,
  FolderKanban,
  Printer,
  Download,
  CheckCircle2,
  AlertTriangle,
  Truck,
  X,
  Award,
  Wallet,
  TrendingUp,
} from 'lucide-react';
import { PurchaseOrder, Project, Partner } from '../../../types';
import { formatCOP, formatUSD } from '../../../core/services/trmService';
import { subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import type { ComparativeQuoteRecord } from './ProcurementQuotesTab';
import type { CostCenterAreaRecord } from '../../../types/compliance';

interface ProcurementReportsDashboardProps {
  purchaseOrders: PurchaseOrder[];
  projects: Project[];
  partners: Partner[];
  trm: number;
  onSelectPo?: (po: PurchaseOrder) => void;
}

type PeriodFilter = 'current_month' | 'last_month' | 'year' | 'all';
type ScopeFilter = 'all' | 'projects' | 'office';
type SubTab = 'executive' | 'suppliers_iso' | 'budget';
type AmountMode = 'net' | 'gross';

const isAdminCode = (code?: string) => {
  const c = (code || '').trim().toUpperCase();
  if (!c) return true;
  return (
    c.startsWith('CC-ADM') ||
    c === 'OFICINA' ||
    c === 'OFICINA-ADMIN' ||
    c === 'DEP-1' ||
    c === 'GENERAL' ||
    c === 'ADMINISTRACIÓN & OFICINA'
  );
};

export const isProjectPurchaseOrder = (po: PurchaseOrder): boolean => {
  return Boolean(po.projectId) && !isAdminCode(po.projectCode);
};

const getPoNetSubtotal = (po: PurchaseOrder): number => {
  const items = po.items || [];
  if (items.length > 0) {
    const sub = items.reduce((acc, it: any) => {
      const qty = Number(it.orderedQty ?? it.qty) || 0;
      const unit = Number(it.unitPriceCOP) || 0;
      return acc + (Number(it.subtotalCOP) || qty * unit);
    }, 0);
    const discount = Number((po as any).discountCOP ?? (po as any).discountAmount ?? 0);
    return Math.max(0, Math.round(sub - discount));
  }
  return Math.round(po.totalAmountCOP || 0);
};

const getPoGrossWithIva = (po: PurchaseOrder): number => {
  const items = po.items || [];
  if (items.length > 0) {
    const { sub, iva } = items.reduce(
      (acc, it: any) => {
        const qty = Number(it.orderedQty ?? it.qty) || 0;
        const unit = Number(it.unitPriceCOP) || 0;
        const lineSub = Number(it.subtotalCOP) || qty * unit;
        const ivaRate = Number(it.ivaRate ?? 19);
        return {
          sub: acc.sub + lineSub,
          iva: acc.iva + Math.round(lineSub * (ivaRate / 100)),
        };
      },
      { sub: 0, iva: 0 }
    );
    const discount = Number((po as any).discountCOP ?? (po as any).discountAmount ?? 0);
    return Math.round(sub - discount + iva);
  }
  return Math.round(po.totalAmountCOP || 0);
};

const getPoDeliveryPct = (po: PurchaseOrder): number => {
  const items = po.items || [];
  const ordered = items.reduce((acc, it: any) => acc + (Number(it.orderedQty ?? it.qty) || 0), 0);
  const received = items.reduce((acc, it: any) => acc + (Number(it.receivedQty) || 0), 0);
  if (ordered > 0) return Math.min(100, Math.round((received / ordered) * 100));
  return po.status === 'received' || po.physicalReceiptDone ? 100 : 0;
};

const getThreeWayLabel = (po: PurchaseOrder): string => {
  if (po.paymentStatus === 'paid') return 'Pagado';
  const pct = getPoDeliveryPct(po);
  if (pct < 100 && !po.physicalReceiptDone) return 'Bloqueado (Falta EA)';
  if (!(po as any).supplierInvoiceNumber && po.threeWayMatchStatus !== 'matched') return 'Bloqueado (Falta Factura)';
  return 'Listo para Pago';
};

export const ProcurementReportsDashboard: React.FC<ProcurementReportsDashboardProps> = ({
  purchaseOrders,
  projects,
  partners,
  trm,
  onSelectPo,
}) => {
  const [subTab, setSubTab] = useState<SubTab>('executive');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [amountMode, setAmountMode] = useState<AmountMode>('gross');
  const [supplierFilter, setSupplierFilter] = useState<string>('all');
  const [deliveryFilter, setDeliveryFilter] = useState<string>('all');
  const [drillFilter, setDrillFilter] = useState<{ type: 'dest' | 'supplier'; value: string } | null>(null);
  const [expandedPoId, setExpandedPoId] = useState<string | null>(null);
  const [hoveredSplineIdx, setHoveredSplineIdx] = useState<number | null>(null);

  const [comparatives, setComparatives] = useState<ComparativeQuoteRecord[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterAreaRecord[]>([]);

  useEffect(() => {
    const u1 = subscribeGranularCollection<ComparativeQuoteRecord>(
      COLECCIONES_V3.cuadrosComparativos,
      (rows) => setComparatives(rows.filter((r) => !r.isDeleted))
    );
    const u2 = subscribeGranularCollection<CostCenterAreaRecord>(
      COLECCIONES_V3.centrosCostos,
      (rows) => setCostCenters(rows.filter((r) => !(r as any).isDeleted))
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const todayIso = now.toISOString().split('T')[0];

  const getValue = (po: PurchaseOrder) =>
    amountMode === 'net' ? getPoNetSubtotal(po) : getPoGrossWithIva(po);

  const getDestinationLabel = (po: PurchaseOrder) => {
    if (isProjectPurchaseOrder(po)) return po.projectCode || 'Proyecto STC';
    return po.projectCode || 'Oficina & Sede';
  };

  const baseOrders = useMemo(() => {
    return purchaseOrders.filter((po) => {
      if (!po || po.status === 'rejected' || (po.status as string) === 'cancelled') return false;
      if (po.date) {
        const d = new Date(po.date);
        if (period === 'current_month' && (d.getFullYear() !== currentYear || d.getMonth() !== currentMonth)) return false;
        if (period === 'last_month') {
          const tm = currentMonth === 0 ? 11 : currentMonth - 1;
          const ty = currentMonth === 0 ? currentYear - 1 : currentYear;
          if (d.getFullYear() !== ty || d.getMonth() !== tm) return false;
        }
        if (period === 'year' && d.getFullYear() !== currentYear) return false;
      }
      const isProj = isProjectPurchaseOrder(po);
      if (scope === 'projects' && !isProj) return false;
      if (scope === 'office' && isProj) return false;
      if (supplierFilter !== 'all' && po.supplierName !== supplierFilter) return false;
      if (deliveryFilter !== 'all') {
        const pct = getPoDeliveryPct(po);
        if (deliveryFilter === 'received' && pct < 100) return false;
        if (deliveryFilter === 'partial' && (pct === 0 || pct === 100)) return false;
        if (deliveryFilter === 'pending' && pct > 0) return false;
      }
      return true;
    });
  }, [purchaseOrders, period, scope, supplierFilter, deliveryFilter, currentYear, currentMonth]);

  const filteredOrders = useMemo(() => {
    if (!drillFilter) return baseOrders;
    return baseOrders.filter((po) =>
      drillFilter.type === 'dest'
        ? getDestinationLabel(po) === drillFilter.value
        : po.supplierName === drillFilter.value
    );
  }, [baseOrders, drillFilter]);

  const kpis = useMemo(() => {
    let total = 0;
    let projectsTotal = 0;
    let officeTotal = 0;
    let receivedCount = 0;
    let overdueCount = 0;
    let atRiskCount = 0;
    let evaluatedOtif = 0;
    let onTimeOtif = 0;

    const threeDaysFromNow = new Date(now.getTime() + 3 * 86400000).toISOString().split('T')[0];

    baseOrders.forEach((po) => {
      const val = getValue(po);
      total += val;
      if (isProjectPurchaseOrder(po)) projectsTotal += val;
      else officeTotal += val;

      const pct = getPoDeliveryPct(po);
      const promised = (po as any).expectedArrivalDate || (po as any).estimatedArrivalDate || '';
      const actual = (po as any).receivedAt || (po as any).updatedAt || po.date;

      if (pct === 100) {
        receivedCount += 1;
        evaluatedOtif += 1;
        if (!promised || String(actual).slice(0, 10) <= String(promised).slice(0, 10)) {
          onTimeOtif += 1;
        }
      } else if (promised) {
        if (promised < todayIso) {
          overdueCount += 1;
          atRiskCount += 1;
          evaluatedOtif += 1;
        } else if (promised <= threeDaysFromNow) {
          atRiskCount += 1;
        }
      }
    });

    const savings = comparatives
      .filter((c) => c.status === 'adjudicada' && Number(c.baseBudgetCOP) > 0 && Number(c.bestOfferCOP) > 0)
      .reduce((acc, c) => acc + Math.max(0, Number(c.baseBudgetCOP) - Number(c.bestOfferCOP)), 0);

    return {
      total,
      projectsTotal,
      officeTotal,
      receivedCount,
      pendingCount: baseOrders.length - receivedCount,
      atRiskCount,
      overdueCount,
      otifPct: evaluatedOtif > 0 ? Math.round((onTimeOtif / evaluatedOtif) * 100) : null,
      savings,
    };
  }, [baseOrders, amountMode, comparatives, todayIso]);

  const byDestination = useMemo(() => {
    const map = new Map<string, { label: string; amount: number; count: number; isProject: boolean }>();
    baseOrders.forEach((po) => {
      const label = getDestinationLabel(po);
      const cur = map.get(label) || { label, amount: 0, count: 0, isProject: isProjectPurchaseOrder(po) };
      cur.amount += getValue(po);
      cur.count += 1;
      map.set(label, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [baseOrders, amountMode]);

  const bySupplier = useMemo(() => {
    const map = new Map<string, { name: string; amount: number; count: number; received: number; onTime: number; overdue: number; nonConform: number }>();
    baseOrders.forEach((po) => {
      const name = po.supplierName || 'Sin proveedor';
      const cur = map.get(name) || { name, amount: 0, count: 0, received: 0, onTime: 0, overdue: 0, nonConform: 0 };
      cur.amount += getValue(po);
      cur.count += 1;
      const pct = getPoDeliveryPct(po);
      const promised = (po as any).expectedArrivalDate || (po as any).estimatedArrivalDate || '';
      const actual = (po as any).receivedAt || (po as any).updatedAt || po.date;
      if (pct === 100) {
        cur.received += 1;
        if (!promised || String(actual).slice(0, 10) <= String(promised).slice(0, 10)) cur.onTime += 1;
      } else if (promised && promised < todayIso) {
        cur.overdue += 1;
      }
      if ((po as any).nonConformityCount || (po as any).nonConformities?.length) {
        cur.nonConform += Number((po as any).nonConformityCount || (po as any).nonConformities?.length || 0);
      }
      map.set(name, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.amount - a.amount);
  }, [baseOrders, amountMode, todayIso]);

  const timeSeries = useMemo(() => {
    const monthMap = new Map<string, number>();
    baseOrders.forEach((po) => {
      const key = (po.date || '').slice(0, 7);
      if (!key) return;
      monthMap.set(key, (monthMap.get(key) || 0) + getValue(po));
    });
    if (monthMap.size >= 2) {
      return Array.from(monthMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([label, amount]) => ({ label, amount }));
    }
    const dayMap = new Map<string, number>();
    baseOrders.forEach((po) => {
      const key = (po.date || '').slice(0, 10);
      if (!key) return;
      dayMap.set(key, (dayMap.get(key) || 0) + getValue(po));
    });
    return Array.from(dayMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, amount]) => ({ label, amount }));
  }, [baseOrders, amountMode]);

  const budgetRows = useMemo(() => {
    const rows: Array<{ code: string; name: string; type: string; budget: number; committed: number; available: number }> = [];
    costCenters.forEach((cc) => {
      const committed = purchaseOrders
        .filter((po) => {
          if (!po || (po.status as string) === 'cancelled' || po.status === 'rejected') return false;
          if (po.projectCode === cc.code) return true;
          if (cc.code === 'CC-ADM-01' && (po.projectCode === 'dep-1' || po.projectCode === 'OFICINA-ADMIN')) return true;
          if (cc.linkedProjectId && po.projectId === cc.linkedProjectId) return true;
          return false;
        })
        .reduce((acc, po) => acc + getValue(po), 0);
      const budget = Number(cc.monthlyBudget || 0);
      rows.push({
        code: cc.code,
        name: cc.name,
        type: cc.costCenterType || 'administrativo',
        budget,
        committed,
        available: budget - committed,
      });
    });
    return rows;
  }, [costCenters, purchaseOrders, amountMode]);

  const uniqueSuppliers = useMemo(
    () => Array.from(new Set(purchaseOrders.map((p) => p.supplierName).filter(Boolean))).sort(),
    [purchaseOrders]
  );

  const handleExportCSV = () => {
    const headers = [
      'N° Orden',
      'Fecha',
      'SOLPED',
      'Licitación',
      'Proveedor',
      'Destino',
      'Clasificación',
      'Estado Entrega (%)',
      'Estado Pago (3-Way)',
      'Subtotal Neto COP',
      'Valor Total con IVA COP',
    ];
    const rows = filteredOrders.map((po) =>
      [
        po.orderNumber,
        po.date,
        po.solpedNumber || 'S/N',
        (po as any).comparativeCode || 'Directa',
        `"${(po.supplierName || '').replace(/"/g, '""')}"`,
        getDestinationLabel(po),
        isProjectPurchaseOrder(po) ? 'Proyecto STC' : 'Oficina & Sede',
        `${getPoDeliveryPct(po)}%`,
        `"${getThreeWayLabel(po)}"`,
        getPoNetSubtotal(po),
        getPoGrossWithIva(po),
      ].join(',')
    );
    const csv = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows].join('\n');
    const a = document.createElement('a');
    a.href = encodeURI(csv);
    a.download = `REPORTE_COMPRAS_INTECKNO_${todayIso}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="space-y-4">
      {/* Cabecera & Controles */}
      <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <BarChart3 size={16} className="text-sky-400" />
            Reportes y Analítica de Compras
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Control ejecutivo en tiempo real • TRM Oficial: {formatCOP(trm)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Switch Neto / Bruto */}
          <div className="flex rounded-xl border border-white/10 bg-[#0B0F19] p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setAmountMode('net')}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                amountMode === 'net' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Antes de IVA (Neto)
            </button>
            <button
              type="button"
              onClick={() => setAmountMode('gross')}
              className={`px-2.5 py-1 rounded-lg cursor-pointer transition-all ${
                amountMode === 'gross' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Con IVA (Bruto)
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={13} /> Exportar Excel (CSV)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer size={13} /> Imprimir Informe
          </button>
        </div>
      </div>

      {/* Sub-pestañas + Filtros */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[#111827] border border-white/[0.08] p-1 rounded-xl w-fit">
          {[
            { id: 'executive', label: 'Resumen Ejecutivo', icon: <TrendingUp size={13} /> },
            { id: 'suppliers_iso', label: 'Desempeño de Proveedores (ISO 9001)', icon: <Award size={13} /> },
            { id: 'budget', label: 'Control Presupuestal', icon: <Wallet size={13} /> },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as SubTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                subTab === t.id ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
            className="px-2.5 py-1.5 rounded-xl bg-[#111827] border border-white/[0.08] text-slate-200 font-semibold"
          >
            <option value="all">Todo el Histórico</option>
            <option value="current_month">Mes Actual</option>
            <option value="last_month">Mes Anterior</option>
            <option value="year">Año Actual</option>
          </select>
          <select
            value={scope}
            onChange={(e) => setScope(e.target.value as ScopeFilter)}
            className="px-2.5 py-1.5 rounded-xl bg-[#111827] border border-white/[0.08] text-slate-200 font-semibold"
          >
            <option value="all">Todos los Destinos</option>
            <option value="projects">Solo Proyectos STC</option>
            <option value="office">Solo Oficina & Sede</option>
          </select>
          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#111827] border border-white/[0.08] text-slate-200 font-semibold"
          >
            <option value="all">Todos los Proveedores</option>
            {uniqueSuppliers.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={deliveryFilter}
            onChange={(e) => setDeliveryFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#111827] border border-white/[0.08] text-slate-200 font-semibold"
          >
            <option value="all">Entrega: Todas</option>
            <option value="received">100% Recibidas</option>
            <option value="partial">Parciales</option>
            <option value="pending">En Tránsito / Pend.</option>
          </select>
        </div>
      </div>

      {drillFilter && (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-200 text-xs font-bold">
            Filtrado por: {drillFilter.value}
            <button type="button" onClick={() => setDrillFilter(null)} className="hover:text-white cursor-pointer">
              <X size={12} />
            </button>
          </span>
        </div>
      )}

      {subTab === 'executive' && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
            {[
              { label: 'Total Comprado', value: formatCOP(kpis.total), sub: `≈ ${formatUSD(trm > 0 ? kpis.total / trm : 0)} USD`, icon: <BarChart3 size={14} className="text-sky-400" />, ring: null as number | null },
              { label: 'En Proyectos STC', value: formatCOP(kpis.projectsTotal), sub: `${kpis.total > 0 ? Math.round((kpis.projectsTotal / kpis.total) * 100) : 0}% del gasto`, icon: <FolderKanban size={14} className="text-indigo-400" />, ring: null as number | null },
              { label: 'En Oficina & Sede', value: formatCOP(kpis.officeTotal), sub: `${kpis.total > 0 ? Math.round((kpis.officeTotal / kpis.total) * 100) : 0}% del gasto`, icon: <Building2 size={14} className="text-amber-400" />, ring: null as number | null },
              {
                label: 'Estado Entregas',
                value: `${kpis.receivedCount} / ${baseOrders.length}`,
                sub: `${kpis.pendingCount} pendientes`,
                icon: <Truck size={14} className="text-emerald-400" />,
                ring: baseOrders.length > 0 ? Math.round((kpis.receivedCount / baseOrders.length) * 100) : 0,
                ringColor: '#10b981',
              },
              { label: 'Ahorro Negociación', value: formatCOP(kpis.savings), sub: 'vs. presupuesto APU', icon: <CheckCircle2 size={14} className="text-emerald-400" />, ring: null as number | null },
              {
                label: 'Cumplimiento OTIF',
                value: kpis.otifPct !== null ? `${kpis.otifPct}%` : 'N/D',
                sub: kpis.otifPct !== null ? 'Sobre cerradas/vencidas' : 'Esperando 1ra Acta EA',
                icon: <CheckCircle2 size={14} className="text-sky-400" />,
                ring: kpis.otifPct !== null ? kpis.otifPct : 0,
                ringColor: kpis.otifPct !== null ? '#38bdf8' : '#475569',
              },
              { label: 'Órdenes en Riesgo', value: String(kpis.atRiskCount), sub: `${kpis.overdueCount} vencidas`, icon: <AlertTriangle size={14} className="text-rose-400" />, ring: null as number | null },
            ].map((k) => {
              const r = 16;
              const circ = 2 * Math.PI * r;
              const offset = k.ring !== null ? circ - (Math.min(100, Math.max(0, k.ring)) / 100) * circ : 0;
              return (
                <div key={k.label} className="bg-[#111827] border border-white/[0.08] hover:border-white/20 transition-colors rounded-2xl p-3.5 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    <span className="truncate">{k.label}</span>
                    {k.icon}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-base font-black text-white font-mono tabular-nums truncate">{k.value}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5 truncate">{k.sub}</div>
                    </div>
                    {k.ring !== null && (
                      <svg width="40" height="40" viewBox="0 0 40 40" className="shrink-0">
                        <circle cx="20" cy="20" r={r} fill="none" stroke="#1E293B" strokeWidth="4" strokeDasharray="3 2" />
                        <circle
                          cx="20"
                          cy="20"
                          r={r}
                          fill="none"
                          stroke={(k as any).ringColor || '#38bdf8'}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={offset}
                          transform="rotate(-90 20 20)"
                        />
                        <text x="20" y="23" textAnchor="middle" className="fill-slate-200 text-[9px] font-mono font-bold">
                          {k.ring}%
                        </text>
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Gráficos interactivos */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Destinos (Gradient Pill Bars) */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Gasto por Destino (clic para filtrar)</h4>
              {byDestination.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">Sin órdenes en el periodo.</div>
              ) : (
                <div className="space-y-3">
                  {byDestination.slice(0, 6).map((d) => {
                    const pct = kpis.total > 0 ? Math.round((d.amount / kpis.total) * 100) : 0;
                    const active = drillFilter?.type === 'dest' && drillFilter.value === d.label;
                    return (
                      <button
                        key={d.label}
                        type="button"
                        onClick={() => setDrillFilter(active ? null : { type: 'dest', value: d.label })}
                        className={`w-full text-left group transition-all cursor-pointer rounded-lg p-1 ${
                          active ? 'ring-1 ring-cyan-400/60 bg-cyan-500/5' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                          <span className="font-bold text-slate-200 group-hover:text-cyan-300 truncate">{d.label}</span>
                          <span className="font-mono text-slate-300 tabular-nums shrink-0">
                            {formatCOP(d.amount)} <span className="text-[10px] text-cyan-400 font-bold">({pct}%)</span>
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#1E293B] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 group-hover:shadow-[0_0_10px_rgba(34,211,238,0.6)] ${
                              d.isProject
                                ? 'bg-gradient-to-r from-blue-600 to-cyan-400'
                                : 'bg-gradient-to-r from-amber-500 to-cyan-400'
                            }`}
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top Proveedores (Gradient Pill Bars) */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 space-y-3">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Top Proveedores (clic para filtrar)</h4>
              {bySupplier.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">Sin proveedores en el periodo.</div>
              ) : (
                <div className="space-y-3">
                  {bySupplier.slice(0, 6).map((s) => {
                    const pct = kpis.total > 0 ? Math.round((s.amount / kpis.total) * 100) : 0;
                    const otif = s.received + s.overdue > 0 ? `${Math.round((s.onTime / (s.received + s.overdue)) * 100)}%` : 'N/D';
                    const active = drillFilter?.type === 'supplier' && drillFilter.value === s.name;
                    return (
                      <button
                        key={s.name}
                        type="button"
                        onClick={() => setDrillFilter(active ? null : { type: 'supplier', value: s.name })}
                        className={`w-full text-left group transition-all cursor-pointer rounded-lg p-1 ${
                          active ? 'ring-1 ring-cyan-400/60 bg-cyan-500/5' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                          <span className="font-bold text-slate-200 group-hover:text-cyan-300 truncate">{s.name}</span>
                          <span className="font-mono text-slate-300 tabular-nums shrink-0">
                            {formatCOP(s.amount)} <span className="text-[10px] text-cyan-400 font-bold">({pct}%)</span>
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-[#1E293B] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-300 group-hover:shadow-[0_0_10px_rgba(34,211,238,0.6)]"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                        <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
                          <span>{s.count} OC</span>
                          <span>OTIF: {otif}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Evolución temporal SVG Spline Area Chart */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 flex flex-col">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Evolución Temporal del Gasto</h4>
              {timeSeries.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-xs text-slate-500 text-center py-8">
                  Sin órdenes registradas en el periodo.
                </div>
              ) : (
                <div className="flex-1 flex flex-col justify-end relative">
                  {(() => {
                    const data = timeSeries.length === 1
                      ? [{ label: 'Inicio', amount: 0 }, timeSeries[0]]
                      : timeSeries;
                    const maxVal = Math.max(...data.map((t) => t.amount), 1);
                    const w = 300;
                    const h = 120;
                    const pts = data.map((t, i) => ({
                      x: (i / Math.max(1, data.length - 1)) * w,
                      y: h - (t.amount / maxVal) * (h - 24) - 12,
                      label: t.label,
                      amount: t.amount,
                    }));
                    let line = `M${pts[0].x},${pts[0].y}`;
                    for (let i = 1; i < pts.length; i++) {
                      const prev = pts[i - 1];
                      const curr = pts[i];
                      const cx = (prev.x + curr.x) / 2;
                      line += ` C${cx},${prev.y} ${cx},${curr.y} ${curr.x},${curr.y}`;
                    }
                    const area = `${line} L${w},${h} L0,${h} Z`;
                    const hovered = hoveredSplineIdx !== null ? pts[hoveredSplineIdx] : null;
                    return (
                      <>
                        {hovered && (
                          <div className="absolute -top-1 right-0 px-2 py-0.5 rounded bg-[#0B1E38] border border-cyan-400/40 text-[10px] font-mono text-cyan-200">
                            {hovered.label}: {formatCOP(hovered.amount)}
                          </div>
                        )}
                        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible">
                          <defs>
                            <linearGradient id="procSplineGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.45" />
                              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <path d={area} fill="url(#procSplineGrad)" />
                          <path d={line} fill="none" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" />
                          {pts.map((p, i) => (
                            <circle
                              key={i}
                              cx={p.x}
                              cy={p.y}
                              r={hoveredSplineIdx === i ? 5.5 : 3.5}
                              fill="#22d3ee"
                              stroke="#0B1E38"
                              strokeWidth="2"
                              className="cursor-pointer transition-all"
                              onMouseEnter={() => setHoveredSplineIdx(i)}
                              onMouseLeave={() => setHoveredSplineIdx(null)}
                            />
                          ))}
                        </svg>
                        <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                          <span>{data[0].label}</span>
                          <span>{data[data.length - 1].label}</span>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* Tabla Enriquecida */}
          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Listado de Órdenes del Periodo ({filteredOrders.length})
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-[#0B1E38] text-white text-[10px] uppercase tracking-wider">
                    <th className="px-3 py-2.5">N° Orden</th>
                    <th className="px-3 py-2.5">Fecha</th>
                    <th className="px-3 py-2.5">SOLPED / Licitación</th>
                    <th className="px-3 py-2.5">Proveedor</th>
                    <th className="px-3 py-2.5">Destino</th>
                    <th className="px-3 py-2.5 text-center">Estado Entrega</th>
                    <th className="px-3 py-2.5 text-center">Estado Pago (3-Way)</th>
                    <th className="px-3 py-2.5 text-right">Subtotal Neto</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                        No hay órdenes de compra que coincidan con los filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((po) => {
                      const pct = getPoDeliveryPct(po);
                      const threeWay = getThreeWayLabel(po);
                      const isExpanded = expandedPoId === po.id;
                      const invoiceDone = po.paymentStatus === 'paid' || Boolean((po as any).supplierInvoiceNumber) || po.threeWayMatchStatus === 'matched';
                      return (
                        <React.Fragment key={po.id}>
                          <tr
                            onClick={() => setExpandedPoId(isExpanded ? null : po.id)}
                            className="hover:bg-white/[0.03] text-slate-200 cursor-pointer"
                          >
                            <td className="px-3 py-2.5 font-mono font-bold">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectPo?.(po);
                                }}
                                className="text-sky-400 hover:underline cursor-pointer"
                              >
                                {po.orderNumber}
                              </button>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-400">{po.date}</td>
                            <td className="px-3 py-2.5 font-mono text-[11px] text-slate-300">
                              <div>{po.solpedNumber || 'Sin SOLPED'}</div>
                              {(po as any).comparativeCode && (
                                <div className="text-emerald-400 text-[10px]">{(po as any).comparativeCode}</div>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-semibold">{po.supplierName}</td>
                            <td className="px-3 py-2.5">
                              <span className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                                isProjectPurchaseOrder(po)
                                  ? 'bg-indigo-500/20 text-indigo-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}>
                                {getDestinationLabel(po)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono text-[11px]">{pct}%</td>
                            <td className="px-3 py-2.5 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                threeWay === 'Pagado'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : threeWay === 'Listo para Pago'
                                  ? 'bg-sky-500/20 text-sky-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}>
                                {threeWay}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-300">
                              {formatCOP(getPoNetSubtotal(po))}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-white">
                              {formatCOP(getPoGrossWithIva(po))}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-[#0B1E38]/40">
                              <td colSpan={9} className="px-6 py-3">
                                <div className="flex items-center justify-between gap-2 max-w-2xl">
                                  {[
                                    { label: 'SOLPED', detail: po.solpedNumber ? '100%' : 'Directa', done: true },
                                    { label: 'OC Emitida', detail: '100%', done: true },
                                    { label: 'Almacén EA', detail: `${pct}%`, done: pct === 100 },
                                    { label: 'Factura', detail: invoiceDone ? 'Validada' : 'Pendiente', done: invoiceDone },
                                  ].map((step, i, arr) => (
                                    <React.Fragment key={step.label}>
                                      <div className="flex items-center gap-2">
                                        <span
                                          className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                            step.done
                                              ? 'bg-cyan-400 text-[#0B1E38]'
                                              : 'bg-slate-700 text-slate-300'
                                          }`}
                                        >
                                          {step.done ? '✓' : i + 1}
                                        </span>
                                        <div className="text-[11px]">
                                          <div className="font-bold text-white">{step.label}</div>
                                          <div className="text-slate-400 font-mono text-[10px]">{step.detail}</div>
                                        </div>
                                      </div>
                                      {i < arr.length - 1 && (
                                        <div className={`flex-1 h-0.5 rounded-full ${step.done ? 'bg-cyan-400/60' : 'bg-slate-700'}`} />
                                      )}
                                    </React.Fragment>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {subTab === 'suppliers_iso' && (
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.08]">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Desempeño de Proveedores (ISO 9001)
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#0B1E38] text-white text-[10px] uppercase tracking-wider">
                  <th className="px-3 py-2.5">Proveedor</th>
                  <th className="px-3 py-2.5 text-center">Órdenes</th>
                  <th className="px-3 py-2.5 text-right">Monto Total</th>
                  <th className="px-3 py-2.5 text-center">% Entregas a Tiempo (OTIF)</th>
                  <th className="px-3 py-2.5 text-center">Rechazos / No Conf.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {bySupplier.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Sin datos de proveedores en el periodo.</td></tr>
                ) : (
                  bySupplier.map((s) => {
                    const evalCount = s.received + s.overdue;
                    const otif = evalCount > 0 ? `${Math.round((s.onTime / evalCount) * 100)}%` : 'N/D';
                    return (
                      <tr key={s.name} className="hover:bg-white/[0.03] text-slate-200">
                        <td className="px-3 py-2.5 font-bold">{s.name}</td>
                        <td className="px-3 py-2.5 text-center font-mono">{s.count}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-white">{formatCOP(s.amount)}</td>
                        <td className="px-3 py-2.5 text-center font-mono">{otif}</td>
                        <td className="px-3 py-2.5 text-center font-mono">{s.nonConform}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'budget' && (
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/[0.08]">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Control Presupuestal por Proyecto y Centro de Costos
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#0B1E38] text-white text-[10px] uppercase tracking-wider">
                  <th className="px-3 py-2.5">Código</th>
                  <th className="px-3 py-2.5">Nombre</th>
                  <th className="px-3 py-2.5">Tipo</th>
                  <th className="px-3 py-2.5 text-right">Presupuesto Asignado</th>
                  <th className="px-3 py-2.5 text-right">Comprometido (OC)</th>
                  <th className="px-3 py-2.5 text-right">Disponible</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {budgetRows.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Sin centros de costos registrados.</td></tr>
                ) : (
                  budgetRows.map((b) => (
                    <tr key={b.code} className="hover:bg-white/[0.03] text-slate-200">
                      <td className="px-3 py-2.5 font-mono font-bold text-sky-400">{b.code}</td>
                      <td className="px-3 py-2.5 font-semibold">{b.name}</td>
                      <td className="px-3 py-2.5 uppercase text-[10px] text-slate-400">{b.type}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCOP(b.budget)}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-white">{formatCOP(b.committed)}</td>
                      <td className={`px-3 py-2.5 text-right font-mono tabular-nums font-bold ${b.available < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                        {formatCOP(b.available)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
