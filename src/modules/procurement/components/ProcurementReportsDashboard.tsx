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
import { useErp } from '../../../core/storage/erpStore';
import { isSupplierHomologated } from '../../../core/services/complianceGateService';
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
  const { requisitions, navigateWithContext } = useErp();
  const [subTab, setSubTab] = useState<SubTab>('executive');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [amountMode, setAmountMode] = useState<AmountMode>('gross');
  const [supplierFilter, setSupplierFilter] = useState<string>('all');
  const [deliveryFilter, setDeliveryFilter] = useState<string>('all');
  const [drillFilter, setDrillFilter] = useState<{ type: 'dest' | 'supplier' | 'date'; value: string } | null>(null);
  const [expandedPoId, setExpandedPoId] = useState<string | null>(null);
  const [expandedSupplierName, setExpandedSupplierName] = useState<string | null>(null);
  const [hoveredSplineIdx, setHoveredSplineIdx] = useState<number | null>(null);
  const [hiddenDests, setHiddenDests] = useState<string[]>([]);
  const [hoveredDestIdx, setHoveredDestIdx] = useState<number | null>(null);
  const [hoveredSupIdx, setHoveredSupIdx] = useState<number | null>(null);
  const [hoveredBudgetIdx, setHoveredBudgetIdx] = useState<number | null>(null);
  const [isoHomolFilter, setIsoHomolFilter] = useState<'all' | 'homologado' | 'condicionado' | 'vencido'>('all');
  const [isoSearch, setIsoSearch] = useState('');
  const [isoClassFilter, setIsoClassFilter] = useState<'all' | 'A' | 'B' | 'C' | 'Preliminar'>('all');
  const [expandedIsoSupplier, setExpandedIsoSupplier] = useState<string | null>(null);
  const [budgetTypeFilter, setBudgetTypeFilter] = useState<'all' | 'projects' | 'office'>('all');
  const [budgetStatusFilter, setBudgetStatusFilter] = useState<'all' | 'ok' | 'alert' | 'over'>('all');
  const [hoveredBudgetBarIdx, setHoveredBudgetBarIdx] = useState<number | null>(null);
  const [expandedBudgetCode, setExpandedBudgetCode] = useState<string | null>(null);
  const [showCommittedSeries, setShowCommittedSeries] = useState(true);
  const [showCausedSeries, setShowCausedSeries] = useState(true);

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
    return baseOrders.filter((po) => {
      if (drillFilter.type === 'dest') return getDestinationLabel(po) === drillFilter.value;
      if (drillFilter.type === 'supplier') return po.supplierName === drillFilter.value;
      return (po.date || '').startsWith(drillFilter.value);
    });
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
    const map = new Map<string, {
      name: string;
      amount: number;
      receivedAmount: number;
      count: number;
      received: number;
      onTime: number;
      overdue: number;
      nonConform: number;
      leadTimeSum: number;
      leadTimeCount: number;
      openDaysMax: number;
      certRequired: number;
      certAttached: number;
    }>();
    baseOrders.forEach((po) => {
      const name = po.supplierName || 'Sin proveedor';
      const cur = map.get(name) || {
        name, amount: 0, receivedAmount: 0, count: 0, received: 0, onTime: 0, overdue: 0, nonConform: 0,
        leadTimeSum: 0, leadTimeCount: 0, openDaysMax: 0, certRequired: 0, certAttached: 0,
      };
      const val = getValue(po);
      const pct = getPoDeliveryPct(po);
      cur.amount += val;
      cur.receivedAmount += Math.round(val * (pct / 100));
      cur.count += 1;
      const promised = (po as any).expectedArrivalDate || (po as any).estimatedArrivalDate || '';
      const actual = (po as any).receivedAt || (po as any).updatedAt || po.date;
      if (pct === 100 && po.date && actual) {
        const diffDays = Math.max(1, Math.round((new Date(String(actual).slice(0, 10)).getTime() - new Date(po.date).getTime()) / 86400000));
        cur.leadTimeSum += diffDays;
        cur.leadTimeCount += 1;
      } else if (pct < 100 && po.date) {
        const elapsed = Math.max(0, Math.round((new Date(todayIso).getTime() - new Date(po.date).getTime()) / 86400000));
        if (elapsed > cur.openDaysMax) cur.openDaysMax = elapsed;
      }
      if (po.qualityCertificateRequired) {
        cur.certRequired += 1;
        if (po.qualityCertificateAttached) cur.certAttached += 1;
      }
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
    const monthMap = new Map<string, { amount: number; caused: number; orders: string[] }>();
    baseOrders.forEach((po) => {
      const key = (po.date || '').slice(0, 7);
      if (!key) return;
      const val = getValue(po);
      const pct = getPoDeliveryPct(po);
      const cur = monthMap.get(key) || { amount: 0, caused: 0, orders: [] };
      cur.amount += val;
      cur.caused += Math.round(val * (pct / 100));
      if (po.orderNumber) cur.orders.push(po.orderNumber);
      monthMap.set(key, cur);
    });
    if (monthMap.size >= 2) {
      return Array.from(monthMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([label, v]) => ({ label, amount: v.amount, caused: v.caused, orders: v.orders }));
    }
    const dayMap = new Map<string, { amount: number; caused: number; orders: string[] }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000).toISOString().split('T')[0];
      dayMap.set(d, { amount: 0, caused: 0, orders: [] });
    }
    baseOrders.forEach((po) => {
      const key = (po.date || '').slice(0, 10);
      if (!key) return;
      const val = getValue(po);
      const pct = getPoDeliveryPct(po);
      const cur = dayMap.get(key) || { amount: 0, caused: 0, orders: [] };
      cur.amount += val;
      cur.caused += Math.round(val * (pct / 100));
      if (po.orderNumber) cur.orders.push(po.orderNumber);
      dayMap.set(key, cur);
    });
    return Array.from(dayMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, v]) => ({ label, amount: v.amount, caused: v.caused, orders: v.orders }));
  }, [baseOrders, amountMode]);

  const budgetRows = useMemo(() => {
    const rows: Array<{
      code: string;
      name: string;
      type: string;
      budget: number;
      reservedSolped: number;
      committed: number;
      causedEA: number;
      available: number;
      apuSavings: number;
      execPct: number;
    }> = [];
    costCenters.forEach((cc) => {
      const matchesCc = (projectId?: string, projectCode?: string) => {
        if (projectCode === cc.code) return true;
        if (cc.code === 'CC-ADM-01' && (projectCode === 'dep-1' || projectCode === 'OFICINA-ADMIN')) return true;
        if (cc.linkedProjectId && projectId === cc.linkedProjectId) return true;
        return false;
      };
      const matchingPos = purchaseOrders.filter(
        (po) => po && (po.status as string) !== 'cancelled' && po.status !== 'rejected' && matchesCc(po.projectId, po.projectCode)
      );
      const committed = matchingPos.reduce((acc, po) => acc + getValue(po), 0);
      const causedEA = matchingPos.reduce((acc, po) => acc + Math.round(getValue(po) * (getPoDeliveryPct(po) / 100)), 0);
      const reservedSolped = (requisitions || [])
        .filter((r: any) =>
          r &&
          r.status === 'approved' &&
          !r.generatedPoNumber &&
          matchesCc(r.projectId, r.projectCode)
        )
        .reduce((acc: number, r: any) => {
          const itemsSum = (r.items || []).reduce((s: number, it: any) => s + (Number(it.estimatedPrice || 0) * Number(it.qty || 1)), 0);
          return acc + itemsSum;
        }, 0);
      const apuSavings = comparatives
        .filter((c) => c.status === 'adjudicada' && Number(c.baseBudgetCOP) > 0 && Number(c.bestOfferCOP) > 0 && matchesCc(c.projectId, c.projectCode))
        .reduce((acc, c) => acc + (Number(c.baseBudgetCOP) - Number(c.bestOfferCOP)), 0);
      const budget = Number(cc.monthlyBudget || 0);
      const execPct = budget > 0 ? Math.round((committed / budget) * 100) : 0;
      rows.push({
        code: cc.code,
        name: cc.name,
        type: cc.costCenterType || 'administrativo',
        budget,
        reservedSolped,
        committed,
        causedEA,
        available: budget - committed - reservedSolped,
        apuSavings,
        execPct,
      });
    });
    return rows;
  }, [costCenters, purchaseOrders, requisitions, comparatives, amountMode]);

  const uniqueSuppliers = useMemo(
    () => Array.from(new Set(purchaseOrders.map((p) => p.supplierName).filter(Boolean))).sort(),
    [purchaseOrders]
  );

  const handlePrintReport = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const rowsHtml = filteredOrders
      .map(
        (po) => `
        <tr>
          <td>${po.orderNumber}</td>
          <td>${po.date}</td>
          <td>${po.solpedNumber || 'Sin SOLPED'}</td>
          <td>${po.supplierName}</td>
          <td>${getDestinationLabel(po)}</td>
          <td style="text-align:center">${getPoDeliveryPct(po)}%</td>
          <td>${getThreeWayLabel(po)}</td>
          <td style="text-align:right">${formatCOP(getPoNetSubtotal(po))}</td>
          <td style="text-align:right"><strong>${formatCOP(getPoGrossWithIva(po))}</strong></td>
        </tr>`
      )
      .join('');
    win.document.write(`<!DOCTYPE html><html><head><title>Informe de Compras - INTECKNO S.A.S.</title>
      <style>
        body { font-family: Arial, sans-serif; color: #111; margin: 24px; font-size: 11px; }
        h1 { margin: 0; font-size: 16px; color: #0B1E38; }
        .meta { color: #555; margin: 4px 0 16px; }
        .kpis { display: flex; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
        .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; min-width: 130px; }
        .kpi-label { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: bold; }
        .kpi-val { font-size: 13px; font-weight: bold; margin-top: 2px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #0B1E38; color: #fff; text-align: left; padding: 6px 8px; font-size: 10px; }
        td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; }
      </style></head><body>
      <h1>INTECKNO S.A.S. — Informe Ejecutivo de Compras</h1>
      <div class="meta">Fecha de corte: ${todayIso} | TRM Oficial: ${formatCOP(trm)} | Modo: ${amountMode === 'net' ? 'Antes de IVA (Neto)' : 'Con IVA (Bruto)'}</div>
      <div class="kpis">
        <div class="kpi"><div class="kpi-label">Total Comprado</div><div class="kpi-val">${formatCOP(kpis.total)}</div></div>
        <div class="kpi"><div class="kpi-label">En Proyectos STC</div><div class="kpi-val">${formatCOP(kpis.projectsTotal)}</div></div>
        <div class="kpi"><div class="kpi-label">En Oficina & Sede</div><div class="kpi-val">${formatCOP(kpis.officeTotal)}</div></div>
        <div class="kpi"><div class="kpi-label">OTIF</div><div class="kpi-val">${kpis.otifPct !== null ? `${kpis.otifPct}%` : 'N/D'}</div></div>
      </div>
      <table>
        <thead><tr><th>N° Orden</th><th>Fecha</th><th>SOLPED</th><th>Proveedor</th><th>Destino</th><th>Entrega</th><th>Estado 3-Way</th><th style="text-align:right">Subtotal Neto</th><th style="text-align:right">Total</th></tr></thead>
        <tbody>${rowsHtml || '<tr><td colspan="9" style="text-align:center">Sin órdenes en el periodo</td></tr>'}</tbody>
      </table>
      <script>window.onload = function() { window.print(); };</script>
      </body></html>`);
    win.document.close();
  };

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
            onClick={handlePrintReport}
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
          {subTab !== 'suppliers_iso' && subTab !== 'budget' && (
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
          )}
          {subTab === 'suppliers_iso' ? (
            <>
              <input
                type="text"
                value={isoSearch}
                onChange={(e) => setIsoSearch(e.target.value)}
                placeholder="Buscar proveedor / NIT..."
                className="px-2.5 py-1.5 rounded-xl bg-[#111827] border border-white/[0.08] text-slate-200 font-semibold w-44"
              />
              <select
                value={isoHomolFilter}
                onChange={(e) => setIsoHomolFilter(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-xl bg-[#111827] border border-white/[0.08] text-slate-200 font-semibold"
              >
                <option value="all">Homologación: Todos</option>
                <option value="homologado">Homologado</option>
                <option value="condicionado">Condicionado / Pendiente</option>
                <option value="vencido">Doc. Vencido</option>
              </select>
            </>
          ) : subTab === 'budget' ? (
            <>
              <select
                value={budgetTypeFilter}
                onChange={(e) => setBudgetTypeFilter(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-xl bg-[#111827] border border-white/[0.08] text-slate-200 font-semibold"
              >
                <option value="all">Tipo de Destino: Todos</option>
                <option value="projects">Proyectos</option>
                <option value="office">Administrativo</option>
              </select>
              <select
                value={budgetStatusFilter}
                onChange={(e) => setBudgetStatusFilter(e.target.value as any)}
                className="px-2.5 py-1.5 rounded-xl bg-[#111827] border border-white/[0.08] text-slate-200 font-semibold"
              >
                <option value="all">Estado: Todos</option>
                <option value="ok">En Control (&lt;80%)</option>
                <option value="alert">Alerta (80-95%)</option>
                <option value="over">Sobregirado (&gt;95%)</option>
              </select>
            </>
          ) : (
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
          )}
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
              const r = 19;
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
                      <svg width="48" height="48" viewBox="0 0 48 48" className="shrink-0">
                        <circle cx="24" cy="24" r={r} fill="none" stroke="#1E293B" strokeWidth="4.5" strokeDasharray="3 2" />
                        <circle
                          cx="24"
                          cy="24"
                          r={r}
                          fill="none"
                          stroke={(k as any).ringColor || '#38bdf8'}
                          strokeWidth="4.5"
                          strokeLinecap="round"
                          strokeDasharray={circ}
                          strokeDashoffset={offset}
                          transform="rotate(-90 24 24)"
                        />
                        <text x="24" y="27.5" textAnchor="middle" className="fill-white text-[10px] font-mono font-bold">
                          {k.ring}%
                        </text>
                      </svg>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Bento Grid 2x2 simétrico */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Tarjeta 1: Gasto por Destino (Dona Centrada con Callouts SVG) */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between relative overflow-visible">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-2">Gasto por Destino (clic para filtrar)</h4>
              {byDestination.length === 0 ? (
                <div className="text-xs text-slate-500 py-12 text-center">Sin órdenes en el periodo.</div>
              ) : (() => {
                const colors = ['#0EA5E9', '#3B82F6', '#10B981', '#F59E0B', '#6366F1', '#EC4899'];
                const visibleDests = byDestination.slice(0, 5);
                const visibleTotal = visibleDests.reduce((acc, d) => acc + d.amount, 0);
                const r = 64;
                const cx = 170;
                const cy = 105;
                const circ = 2 * Math.PI * r;
                let accAngle = -Math.PI / 2;
                let accPct = 0;
                const hoveredDest = hoveredDestIdx !== null ? visibleDests[hoveredDestIdx] : null;
                return (
                  <div className="flex items-center justify-center relative">
                    {hoveredDest && (
                      <div className="absolute -top-2 right-0 z-30 w-52 p-2.5 rounded-xl bg-[#0F172A] border border-cyan-400/40 shadow-2xl text-[10px] pointer-events-none">
                        <div className="font-bold text-white truncate">{hoveredDest.label}</div>
                        <div className="text-cyan-300 font-mono">{formatCOP(hoveredDest.amount)}</div>
                        <div className="text-slate-400 font-mono">≈ {formatUSD(trm > 0 ? hoveredDest.amount / trm : 0)} USD</div>
                        <div className="text-slate-300 mt-0.5">
                          {visibleTotal > 0 ? Math.round((hoveredDest.amount / visibleTotal) * 100) : 0}% del total • {hoveredDest.count} OC
                        </div>
                      </div>
                    )}
                    <svg viewBox="0 0 340 210" className="w-full max-w-[360px] h-52 overflow-visible">
                      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1E293B" strokeWidth="20" />
                      {visibleDests.map((d, i) => {
                        const pct = visibleTotal > 0 ? d.amount / visibleTotal : 0;
                        const gap = visibleDests.length > 1 ? 4 : 0;
                        const dash = Math.max(0, pct * circ - gap);
                        const offset = -accPct * circ;
                        const angleSpan = pct * 2 * Math.PI;
                        const midAngle = accAngle + angleSpan / 2;
                        accAngle += angleSpan;
                        accPct += pct;
                        const color = colors[i % colors.length];
                        const active = drillFilter?.type === 'dest' && drillFilter.value === d.label;
                        const x1 = cx + Math.cos(midAngle) * (r + 12);
                        const y1 = cy + Math.sin(midAngle) * (r + 12);
                        const x2 = cx + Math.cos(midAngle) * (r + 28);
                        const y2 = cy + Math.sin(midAngle) * (r + 28);
                        const isRight = Math.cos(midAngle) >= 0;
                        const x3 = isRight ? x2 + 18 : x2 - 18;
                        return (
                          <g
                            key={d.label}
                            className="cursor-pointer"
                            onClick={() => setDrillFilter(active ? null : { type: 'dest', value: d.label })}
                          >
                            <circle
                              cx={cx}
                              cy={cy}
                              r={r}
                              fill="none"
                              stroke={color}
                              strokeLinecap="round"
                              strokeWidth={20}
                              strokeOpacity={hoveredDestIdx !== null && hoveredDestIdx !== i ? 0.55 : 1}
                              strokeDasharray={`${dash} ${circ - dash}`}
                              strokeDashoffset={offset}
                              transform={`rotate(-90 ${cx} ${cy})`}
                              className="transition-opacity duration-150"
                              onMouseEnter={() => setHoveredDestIdx(i)}
                              onMouseLeave={() => setHoveredDestIdx(null)}
                            />
                            <polyline
                              points={`${x1},${y1} ${x2},${y2} ${x3},${y2}`}
                              fill="none"
                              stroke={color}
                              strokeWidth="1.2"
                              strokeOpacity="0.7"
                            />
                            <text
                              x={isRight ? x3 + 4 : x3 - 4}
                              y={y2 - 2}
                              textAnchor={isRight ? 'start' : 'end'}
                              className="fill-slate-200 text-[9px] font-bold"
                            >
                              {d.label} ({Math.round(pct * 100)}%)
                            </text>
                            <text
                              x={isRight ? x3 + 4 : x3 - 4}
                              y={y2 + 9}
                              textAnchor={isRight ? 'start' : 'end'}
                              className="fill-cyan-300 text-[8.5px] font-mono"
                            >
                              {formatCOP(d.amount)}
                            </text>
                          </g>
                        );
                      })}
                      <text x={cx} y={cy - 4} textAnchor="middle" className="fill-slate-400 text-[8.5px] font-bold uppercase">
                        {hoveredDest ? hoveredDest.label : 'TOTAL'}
                      </text>
                      <text x={cx} y={cy + 12} textAnchor="middle" className="fill-white text-[12px] font-black font-mono">
                        {(() => {
                          const amt = hoveredDest ? hoveredDest.amount : visibleTotal;
                          return amt >= 1_000_000 ? `$ ${(amt / 1_000_000).toFixed(1)}M` : formatCOP(amt);
                        })()}
                      </text>
                    </svg>
                  </div>
                );
              })()}
            </div>

            {/* Tarjeta 2: Ranking de Proveedores (Tabla Visual Compacta) */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 flex flex-col relative overflow-visible">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Ranking de Proveedores (clic para ver órdenes)</h4>
              {bySupplier.length === 0 ? (
                <div className="text-xs text-slate-500 py-12 text-center">Sin proveedores en el periodo.</div>
              ) : (
                <div className="overflow-visible">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="text-[10px] uppercase text-slate-400 border-b border-white/[0.06]">
                        <th className="py-1.5 pr-2">#</th>
                        <th className="py-1.5 pr-2">Proveedor</th>
                        <th className="py-1.5 pr-2 w-24">Part.</th>
                        <th className="py-1.5 pr-2 text-right">Monto Total</th>
                        <th className="py-1.5 text-center">OTIF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {bySupplier.slice(0, 5).map((s, idx) => {
                        const pct = kpis.total > 0 ? Math.round((s.amount / kpis.total) * 100) : 0;
                        const otif = s.received + s.overdue > 0 ? `${Math.round((s.onTime / (s.received + s.overdue)) * 100)}%` : 'N/D';
                        const isExpanded = expandedSupplierName === s.name;
                        const supOrders = baseOrders.filter((o) => o.supplierName === s.name);
                        const partner = partners.find((pt) => pt.name === s.name);
                        const isHomol = isSupplierHomologated(partner);
                        const leadAvg = s.leadTimeCount > 0 ? `${Math.round(s.leadTimeSum / s.leadTimeCount)} d` : s.openDaysMax > 0 ? `En curso (${s.openDaysMax} d)` : 'N/D';
                        return (
                          <React.Fragment key={s.name}>
                            <tr
                              onMouseEnter={() => setHoveredSupIdx(idx)}
                              onMouseLeave={() => setHoveredSupIdx(null)}
                              onClick={() => setExpandedSupplierName(isExpanded ? null : s.name)}
                              className={`cursor-pointer transition-colors ${isExpanded ? 'bg-sky-500/15' : 'hover:bg-white/[0.03]'}`}
                            >
                              <td className="py-2 pr-2 font-mono text-slate-400">{idx + 1}</td>
                              <td className="py-2 pr-2 font-bold text-slate-200 truncate max-w-[140px]">{s.name}</td>
                              <td className="py-2 pr-2 relative">
                                <div className="w-20 h-2 bg-[#1E293B] rounded-full overflow-hidden">
                                  <div className="h-full bg-[#0EA5E9] rounded-full" style={{ width: `${Math.max(5, pct)}%` }} />
                                </div>
                                {hoveredSupIdx === idx && (
                                  <div className="absolute -top-7 left-0 z-30 px-2 py-0.5 rounded bg-[#0F172A] border border-cyan-400/40 text-[10px] font-mono text-cyan-200 whitespace-nowrap pointer-events-none">
                                    Concentración: {pct}%
                                  </div>
                                )}
                              </td>
                              <td className="py-2 pr-2 text-right font-mono tabular-nums font-bold text-white">{formatCOP(s.amount)}</td>
                              <td className="py-2 text-center">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#1E293B] text-cyan-300">
                                  {otif}
                                </span>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="bg-[#090D16] border-l-[3px] border-[#0EA5E9]">
                                <td colSpan={5} className="p-2.5 space-y-2 text-[11px]">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isHomol ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                                        {isHomol ? 'Homologado' : 'No Homologado'}
                                      </span>
                                      <span className="text-slate-400 font-mono">Lead Time: {leadAvg}</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => setDrillFilter(drillFilter?.type === 'supplier' && drillFilter.value === s.name ? null : { type: 'supplier', value: s.name })}
                                      className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      Filtrar Tablero
                                    </button>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {supOrders.map((o) => (
                                      <button
                                        key={o.id}
                                        type="button"
                                        onClick={() => onSelectPo?.(o)}
                                        className="px-2 py-0.5 rounded bg-[#1E293B] hover:bg-sky-500/20 text-sky-300 font-mono text-[10px] cursor-pointer"
                                      >
                                        {o.orderNumber} ({formatCOP(getValue(o))})
                                      </button>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Tarjeta 3: Evolución Acumulada del Gasto (Crosshair + Tooltip) */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between relative overflow-visible">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Evolución Acumulada del Gasto</h4>
              {(() => {
                let running = 0;
                const cumSeries = timeSeries.map((t) => {
                  running += t.amount;
                  return { label: t.label, dayAmount: t.amount, orders: t.orders, amount: running };
                });
                const rawMax = Math.max(...cumSeries.map((t) => t.amount), 1);
                const maxVal = Math.max(Math.round(rawMax * 1.2), 1);
                const maxM = Math.ceil(maxVal / 1_000_000);
                const w = 320;
                const h = 120;
                const pts = cumSeries.map((t, i) => ({
                  x: cumSeries.length === 1 ? w / 2 : (i / (cumSeries.length - 1)) * (w - 24) + 12,
                  y: h - (t.amount / maxVal) * (h - 24) - 10,
                  ...t,
                }));
                let spline = `M${pts[0].x},${pts[0].y}`;
                for (let i = 1; i < pts.length; i++) {
                  const prev = pts[i - 1];
                  const curr = pts[i];
                  const cx = (prev.x + curr.x) / 2;
                  spline += ` C${cx},${prev.y} ${cx},${curr.y} ${curr.x},${curr.y}`;
                }
                const area = `${spline} L${pts[pts.length - 1].x},${h} L${pts[0].x},${h} Z`;
                const peak = pts[pts.length - 1];
                const hovered = hoveredSplineIdx !== null ? pts[hoveredSplineIdx] : null;
                return (
                  <div className="flex-1 flex flex-col justify-end relative">
                    {hovered ? (
                      <div className="absolute -top-2 right-0 z-30 p-2 rounded-xl bg-[#0F172A] border border-cyan-400/40 shadow-2xl text-[10px] font-mono pointer-events-none">
                        <div className="font-bold text-white">{hovered.label}</div>
                        <div className="text-cyan-300">Acumulado: {formatCOP(hovered.amount)}</div>
                        <div className="text-emerald-300">Del día: {formatCOP(hovered.dayAmount)}</div>
                        {hovered.orders.length > 0 && (
                          <div className="text-slate-400 mt-0.5">{hovered.orders.join(', ')}</div>
                        )}
                      </div>
                    ) : peak && (
                      <div className="self-end mb-1 px-2 py-0.5 rounded-full bg-[#0F172A] border border-cyan-400/40 text-[10px] font-mono text-cyan-300 font-bold">
                        Acumulado: {formatCOP(peak.amount)}
                      </div>
                    )}
                    <div className="flex items-stretch gap-2">
                      <div className="flex flex-col justify-between text-[9px] font-mono text-slate-500 py-1 text-right w-9 shrink-0">
                        <span>${maxM}M</span>
                        <span>${Math.round(maxM / 2)}M</span>
                        <span>$0</span>
                      </div>
                      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible border-l border-b border-white/10">
                        <defs>
                          <linearGradient id="procCumGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.4" />
                            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <line x1="0" y1={h * 0.25} x2={w} y2={h * 0.25} stroke="rgba(255,255,255,0.05)" />
                        <line x1="0" y1={h * 0.5} x2={w} y2={h * 0.5} stroke="rgba(255,255,255,0.05)" />
                        <line x1="0" y1={h * 0.75} x2={w} y2={h * 0.75} stroke="rgba(255,255,255,0.05)" />
                        <path d={area} fill="url(#procCumGrad)" />
                        <path d={spline} fill="none" stroke="#0EA5E9" strokeWidth="2.5" strokeLinecap="round" />
                        {hovered && (
                          <line x1={hovered.x} y1={0} x2={hovered.x} y2={h} stroke="#0EA5E9" strokeWidth="1" strokeDasharray="3 3" className="pointer-events-none" />
                        )}
                        {pts.map((p, i) => (
                          <circle
                            key={`vis-${i}`}
                            cx={p.x}
                            cy={p.y}
                            r={hoveredSplineIdx === i ? 6 : i === pts.length - 1 ? 4.5 : 3.5}
                            fill="#0EA5E9"
                            stroke="#0F172A"
                            strokeWidth="1.5"
                            className="pointer-events-none"
                          />
                        ))}
                        {pts.map((p, i) => {
                          const colW = w / Math.max(1, pts.length);
                          return (
                            <rect
                              key={`hit-${i}`}
                              x={p.x - colW / 2}
                              y={0}
                              width={colW}
                              height={h}
                              fill="transparent"
                              className="cursor-pointer"
                              onMouseEnter={() => setHoveredSplineIdx(i)}
                              onMouseLeave={() => setHoveredSplineIdx(null)}
                              onClick={() => setDrillFilter(drillFilter?.type === 'date' && drillFilter.value === p.label ? null : { type: 'date', value: p.label })}
                            />
                          );
                        })}
                      </svg>
                    </div>
                    <div className="flex justify-between text-[9px] font-mono text-slate-500 mt-1 pl-11">
                      <span>{pts[0]?.label}</span>
                      <span>{pts[pts.length - 1]?.label}</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Tarjeta 4: Ejecución Presupuestal por Destino (Barras Verticales con Pista) */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between relative overflow-visible">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Ejecución Presupuestal por Destino</h4>
              {budgetRows.length === 0 ? (
                <div className="text-xs text-slate-500 py-12 text-center">Sin centros de costos configurados.</div>
              ) : (
                <div className="flex items-end justify-around gap-3 h-44 pt-4">
                  {budgetRows.slice(0, 6).map((b, idx) => {
                    const pct = Math.min(100, Math.max(0, b.execPct));
                    const colorClass = b.execPct > 95 ? 'bg-[#EF4444]' : b.execPct >= 80 ? 'bg-[#F59E0B]' : 'bg-[#0EA5E9]';
                    const textClass = b.execPct > 95 ? 'text-rose-400' : b.execPct >= 80 ? 'text-amber-400' : 'text-cyan-300';
                    const active = drillFilter?.type === 'dest' && drillFilter.value === b.code;
                    return (
                      <div
                        key={b.code}
                        onMouseEnter={() => setHoveredBudgetIdx(idx)}
                        onMouseLeave={() => setHoveredBudgetIdx(null)}
                        onClick={() => setDrillFilter(active ? null : { type: 'dest', value: b.code })}
                        className="relative flex flex-col items-center gap-1.5 flex-1 max-w-[68px] h-full justify-end cursor-pointer"
                      >
                        {hoveredBudgetIdx === idx && (
                          <div className="absolute -top-20 left-1/2 -translate-x-1/2 z-30 w-48 p-2 rounded-xl bg-[#0F172A] border border-cyan-400/40 shadow-2xl text-[10px] font-mono pointer-events-none">
                            <div className="font-bold text-white truncate">{b.code}</div>
                            <div className="text-slate-300">Presup: {formatCOP(b.budget)}</div>
                            <div className="text-sky-300">Comprom: {formatCOP(b.committed)}</div>
                            <div className="text-emerald-300">Causado EA: {formatCOP(b.causedEA)}</div>
                            <div className="text-cyan-200 font-bold">Disp: {formatCOP(b.available)}</div>
                          </div>
                        )}
                        <span className={`text-[10px] font-mono font-bold ${textClass}`}>{b.execPct}%</span>
                        <div className={`w-8 flex-1 bg-[#1E293B] rounded-t-lg overflow-hidden flex items-end ${active ? 'ring-2 ring-cyan-400' : ''}`}>
                          <div
                            className={`w-full rounded-t-lg transition-all ${colorClass}`}
                            style={{ height: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                        <span className="text-[9px] font-mono text-slate-300 truncate w-full text-center" title={b.name}>
                          {b.code}
                        </span>
                      </div>
                    );
                  })}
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
                              <span className="px-2 py-0.5 rounded font-mono text-[10px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/35">
                                {getDestinationLabel(po)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono text-[11px]">{pct}%</td>
                            <td className="px-3 py-2.5 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                threeWay === 'Pagado'
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                                  : threeWay === 'Listo para Pago'
                                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/35'
                                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/40'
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
                            <tr className="bg-[#090D16] border-l-[3px] border-[#0EA5E9]">
                              <td colSpan={9} className="px-6 py-3.5">
                                {(() => {
                                  const steps = [
                                    { label: 'SOLPED', detail: po.solpedNumber ? '100%' : 'Directa', done: true },
                                    { label: 'OC Emitida', detail: '100%', done: true },
                                    { label: 'Almacén EA', detail: `${pct}%`, done: pct === 100 },
                                    { label: 'Factura', detail: invoiceDone ? 'Validada' : 'Pendiente', done: invoiceDone },
                                  ];
                                  const currentIdx = steps.findIndex((s) => !s.done);
                                  return (
                                    <div className="flex items-center justify-between gap-2 max-w-2xl">
                                      {steps.map((step, i, arr) => {
                                        const isCurrent = i === currentIdx;
                                        return (
                                          <React.Fragment key={step.label}>
                                            <div className="flex items-center gap-2">
                                              <span
                                                className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                                  step.done
                                                    ? 'bg-[#10B981] text-[#090D16]'
                                                    : isCurrent
                                                    ? 'bg-[#0F172A] border-2 border-[#0EA5E9] text-white shadow-[0_0_8px_rgba(14,165,233,0.5)]'
                                                    : 'bg-[#0F172A] border border-slate-600 text-slate-400'
                                                }`}
                                              >
                                                {step.done ? '✓' : i + 1}
                                              </span>
                                              <div className="text-[11px]">
                                                <div className={`font-bold ${step.done || isCurrent ? 'text-white' : 'text-slate-400'}`}>{step.label}</div>
                                                <div className="text-slate-400 font-mono text-[10px]">{step.detail}</div>
                                              </div>
                                            </div>
                                            {i < arr.length - 1 && (
                                              <div
                                                className={`flex-1 h-0.5 ${
                                                  step.done
                                                    ? 'bg-[#10B981]'
                                                    : isCurrent
                                                    ? 'border-t-2 border-dashed border-[#0EA5E9]'
                                                    : 'bg-slate-700'
                                                }`}
                                              />
                                            )}
                                          </React.Fragment>
                                        );
                                      })}
                                    </div>
                                  );
                                })()}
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

      {subTab === 'suppliers_iso' && (() => {
        const enrichedSuppliers = bySupplier.map((s) => {
          const partner = partners.find((pt) => pt.name === s.name);
          const isHomol = isSupplierHomologated(partner);
          const docs: any[] = (partner as any)?.documents || [];
          const hasExpiredDoc = docs.some((d) => d?.expiryDate && String(d.expiryDate).trim().length > 0 && d.expiryDate < todayIso);
          const homolState: 'homologado' | 'condicionado' | 'vencido' = hasExpiredDoc ? 'vencido' : isHomol ? 'homologado' : 'condicionado';
          const evalCount = s.received + s.overdue;
          const otifNum = evalCount > 0 ? Math.round((s.onTime / evalCount) * 100) : null;
          const leadAvg =
            s.leadTimeCount > 0
              ? `${Math.round(s.leadTimeSum / s.leadTimeCount)} d`
              : s.openDaysMax > 0
              ? `En curso (${s.openDaysMax} d)`
              : 'N/D';
          const qualPct = s.certRequired > 0 ? Math.round((s.certAttached / s.certRequired) * 100) : 100;
          const docPts = isHomol && !hasExpiredDoc ? 20 : 10;
          const commPts = partner?.paymentTerms ? 10 : 6;
          const isoScore =
            otifNum === null
              ? null
              : Math.max(0, Math.min(100, Math.round(otifNum * 0.4 + qualPct * 0.3 + docPts + commPts - s.nonConform * 10)));
          const isoClass: 'A' | 'B' | 'C' | 'Preliminar' =
            isoScore === null ? 'Preliminar' : isoScore >= 85 ? 'A' : isoScore >= 70 ? 'B' : 'C';
          return {
            ...s,
            partner,
            isHomol,
            hasExpiredDoc,
            homolState,
            otifNum,
            leadAvg,
            qualPct,
            docPts,
            commPts,
            isoScore,
            isoClass,
            category: (partner as any)?.specialty || partner?.category || 'General',
            nit: partner?.taxId || partner?.nit || 'Sin NIT',
          };
        });

        const filteredIso = enrichedSuppliers.filter((s) => {
          if (isoHomolFilter !== 'all' && s.homolState !== isoHomolFilter) return false;
          if (isoClassFilter !== 'all' && s.isoClass !== isoClassFilter) return false;
          if (isoSearch.trim()) {
            const q = isoSearch.toLowerCase();
            if (!s.name.toLowerCase().includes(q) && !s.nit.toLowerCase().includes(q)) return false;
          }
          return true;
        });

        const evaluatedCount = filteredIso.length;
        const otifValues = filteredIso.filter((s) => s.otifNum !== null).map((s) => s.otifNum as number);
        const globalOtif = otifValues.length > 0 ? `${Math.round(otifValues.reduce((a, b) => a + b, 0) / otifValues.length)}%` : 'N/D';
        const docAlerts = filteredIso.filter((s) => !s.isHomol || s.hasExpiredDoc).length;

        const classCounts = [
          { key: 'A' as const, label: 'Tipo A (85-100)', count: enrichedSuppliers.filter((s) => s.isoClass === 'A').length, color: 'bg-[#10B981]' },
          { key: 'B' as const, label: 'Tipo B (70-84)', count: enrichedSuppliers.filter((s) => s.isoClass === 'B').length, color: 'bg-[#0EA5E9]' },
          { key: 'C' as const, label: 'Tipo C (<70)', count: enrichedSuppliers.filter((s) => s.isoClass === 'C').length, color: 'bg-[#EF4444]' },
          { key: 'Preliminar' as const, label: 'Preliminar (N/D)', count: enrichedSuppliers.filter((s) => s.isoClass === 'Preliminar').length, color: 'bg-slate-500' },
        ];

        const printSupplierIsoPdf = (s: typeof enrichedSuppliers[0]) => {
          const win = window.open('', '_blank');
          if (!win) return;
          win.document.write(`<!DOCTYPE html><html><head><title>Ficha ISO 9001 - ${s.name}</title>
            <style>
              body { font-family: Arial, sans-serif; color: #111; margin: 28px; font-size: 12px; }
              h1 { margin: 0; font-size: 16px; color: #0B1E38; }
              .meta { color: #555; margin: 4px 0 18px; }
              .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; }
              .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px; }
              table { width: 100%; border-collapse: collapse; margin-top: 10px; }
              th { background: #0B1E38; color: #fff; text-align: left; padding: 7px; }
              td { border-bottom: 1px solid #e2e8f0; padding: 7px; }
            </style></head><body>
            <h1>INTECKNO S.A.S. — Ficha de Evaluación ISO 9001</h1>
            <div class="meta">Fecha de corte: ${todayIso} | Proveedor: <strong>${s.name}</strong> | NIT: ${s.nit}</div>
            <div class="grid">
              <div class="box"><strong>Categoría:</strong> ${s.category}<br/><strong>Homologación:</strong> ${s.isHomol ? 'Homologado' : 'Condicionado'}</div>
              <div class="box"><strong>Calificación Final:</strong> ${s.isoScore !== null ? `${s.isoScore} / 100 (Tipo ${s.isoClass})` : 'Preliminar (N/D)'}<br/><strong>Monto Periodo:</strong> ${formatCOP(s.amount)}</div>
            </div>
            <table>
              <thead><tr><th>Criterio Ponderado</th><th>Peso</th><th>Resultado</th></tr></thead>
              <tbody>
                <tr><td>Entregas a Tiempo (OTIF)</td><td>40%</td><td>${s.otifNum !== null ? `${s.otifNum}%` : 'N/D (Sin entregas cerradas)'}</td></tr>
                <tr><td>Calidad / Certificados Mill Test</td><td>30%</td><td>${s.qualPct}%</td></tr>
                <tr><td>Documentación SAGRILAFT / HSEQ</td><td>20%</td><td>${s.docPts} / 20 pts</td></tr>
                <tr><td>Condiciones Comerciales / Crédito</td><td>10%</td><td>${s.commPts} / 10 pts</td></tr>
              </tbody>
            </table>
            <script>window.onload = function() { window.print(); };</script>
            </body></html>`);
          win.document.close();
        };

        return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Proveedores Evaluados</div>
              <div className="text-base font-black text-white font-mono mt-0.5">{evaluatedCount}</div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Promedio Global OTIF</div>
              <div className="text-base font-black text-sky-400 font-mono mt-0.5">{globalOtif}</div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Alertas Documentales</div>
              <div className={`text-base font-black font-mono mt-0.5 ${docAlerts > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{docAlerts}</div>
            </div>
          </div>

          {/* 2 Gráficos Ejecutivos ISO 9001 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Clasificación ISO 9001 (clic para filtrar)</h4>
              <div className="space-y-2">
                {classCounts.map((c) => {
                  const pct = enrichedSuppliers.length > 0 ? Math.round((c.count / enrichedSuppliers.length) * 100) : 0;
                  const active = isoClassFilter === c.key;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setIsoClassFilter(active ? 'all' : c.key)}
                      className={`w-full text-left p-1.5 rounded-lg border cursor-pointer transition-all ${
                        active ? 'bg-sky-500/15 border-sky-400/40' : 'border-transparent hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex justify-between text-[11px] mb-1">
                        <span className="font-bold text-slate-200">{c.label}</span>
                        <span className="font-mono text-slate-300">{c.count} ({pct}%)</span>
                      </div>
                      <div className="w-full h-2 bg-[#1E293B] rounded-full overflow-hidden">
                        <div className={`h-full ${c.color} rounded-full`} style={{ width: `${Math.max(c.count > 0 ? 6 : 0, pct)}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 space-y-2.5">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">Concentración de Gasto vs. Calificación ISO</h4>
              {filteredIso.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">Sin proveedores en el filtro actual.</div>
              ) : (
                <div className="space-y-2">
                  {filteredIso.slice(0, 5).map((s) => {
                    const spendPct = kpis.total > 0 ? Math.round((s.amount / kpis.total) * 100) : 0;
                    return (
                      <div key={s.name} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-bold text-slate-200 truncate">{s.name}</span>
                          <span className="font-mono text-slate-400">
                            {formatCOP(s.amount)} • {s.isoScore !== null ? `${s.isoScore} pts` : 'Prelim.'}
                          </span>
                        </div>
                        <div className="w-full h-2 bg-[#1E293B] rounded-full overflow-hidden">
                          <div className="h-full bg-[#0EA5E9] rounded-full" style={{ width: `${Math.max(4, spendPct)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Desempeño de Proveedores (ISO 9001) — clic en fila para auditoría
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="bg-[#0B1E38] text-white text-[10px] uppercase tracking-wider">
                    <th className="px-3 py-2.5">Proveedor</th>
                    <th className="px-3 py-2.5">Categoría / Rubro</th>
                    <th className="px-3 py-2.5 text-center">Homologación</th>
                    <th className="px-3 py-2.5 text-center">Órdenes</th>
                    <th className="px-3 py-2.5 text-right">Monto Total</th>
                    <th className="px-3 py-2.5 text-center">Lead Time</th>
                    <th className="px-3 py-2.5 text-center">% OTIF</th>
                    <th className="px-3 py-2.5 text-center">% Calidad</th>
                    <th className="px-3 py-2.5 text-center">Clasificación</th>
                    <th className="px-3 py-2.5 text-center">Calificación ISO 9001</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredIso.length === 0 ? (
                    <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-500">Sin datos de proveedores en el periodo.</td></tr>
                  ) : (
                    filteredIso.map((s) => {
                      const isExp = expandedIsoSupplier === s.name;
                      const docs: any[] = (s.partner as any)?.documents || [];
                      const checkDoc = (kw: string) => docs.some((d) => String(d?.name || d?.type || '').toLowerCase().includes(kw) && (!d?.expiryDate || d.expiryDate >= todayIso));
                      return (
                        <React.Fragment key={s.name}>
                          <tr
                            onClick={() => setExpandedIsoSupplier(isExp ? null : s.name)}
                            className="hover:bg-white/[0.03] text-slate-200 cursor-pointer"
                          >
                            <td className="px-3 py-2.5 font-bold">{s.name}</td>
                            <td className="px-3 py-2.5 text-slate-400 text-[11px]">{s.category}</td>
                            <td className="px-3 py-2.5 text-center">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                s.homolState === 'homologado'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : s.homolState === 'vencido'
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}>
                                {s.homolState === 'homologado' ? 'Homologado' : s.homolState === 'vencido' ? 'Doc. Vencido' : 'Condicionado'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono">{s.count}</td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-white">{formatCOP(s.amount)}</td>
                            <td className="px-3 py-2.5 text-center font-mono">{s.leadAvg}</td>
                            <td className="px-3 py-2.5 text-center font-mono">{s.otifNum !== null ? `${s.otifNum}%` : 'N/D'}</td>
                            <td className="px-3 py-2.5 text-center font-mono">{s.qualPct}%</td>
                            <td className="px-3 py-2.5 text-center">
                              <span className="px-2 py-0.5 rounded bg-[#1E293B] text-cyan-300 font-mono text-[10px] font-bold">
                                {s.isoClass}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {s.isoScore === null ? (
                                <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-slate-700/60 text-slate-300">
                                  Preliminar / N/D
                                </span>
                              ) : (
                                <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                                  s.isoScore >= 85 ? 'bg-emerald-500/20 text-emerald-300' : s.isoScore >= 70 ? 'bg-amber-500/20 text-amber-300' : 'bg-rose-500/20 text-rose-300'
                                }`}>
                                  {s.isoScore} / 100
                                </span>
                              )}
                            </td>
                          </tr>
                          {isExp && (
                            <tr className="bg-[#090D16] border-l-[3px] border-[#0EA5E9]">
                              <td colSpan={10} className="p-4 space-y-3 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap gap-3 text-[11px]">
                                    <span className="text-slate-300">OTIF (40%): <strong className="text-white font-mono">{s.otifNum !== null ? `${s.otifNum}%` : 'N/D'}</strong></span>
                                    <span className="text-slate-300">Calidad/Mill Test (30%): <strong className="text-white font-mono">{s.qualPct}%</strong></span>
                                    <span className="text-slate-300">SAGRILAFT/HSEQ (20%): <strong className="text-white font-mono">{s.docPts}/20</strong></span>
                                    <span className="text-slate-300">Comercial (10%): <strong className="text-white font-mono">{s.commPts}/10</strong></span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        navigateWithContext('compras', 'view_suppliers', { supplierName: s.name });
                                      }}
                                      className="px-3 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-[11px] font-bold cursor-pointer"
                                    >
                                      Gestionar Estado
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        printSupplierIsoPdf(s);
                                      }}
                                      className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      Exportar Ficha ISO 9001 (PDF)
                                    </button>
                                  </div>
                                </div>
                                <div className="flex flex-wrap gap-2 text-[10px]">
                                  {[
                                    { label: 'RUT', kw: 'rut', ok: checkDoc('rut') || s.isHomol },
                                    { label: 'Cámara de Comercio', kw: 'camara', ok: checkDoc('camara') || checkDoc('cámara') || s.isHomol },
                                    { label: 'SAGRILAFT', kw: 'sagri', ok: s.isHomol },
                                    { label: 'HSEQ', kw: 'hseq', ok: checkDoc('hseq') || checkDoc('sst') || s.isHomol },
                                  ].map((doc) => {
                                    const foundDoc = docs.find((d) => String(d?.name || d?.type || '').toLowerCase().includes(doc.kw));
                                    const expiryTitle = foundDoc?.expiryDate ? `Vigencia: ${foundDoc.expiryDate}` : doc.ok ? 'Vigente / Homologado' : 'Sin fecha de vigencia registrada';
                                    return (
                                      <span
                                        key={doc.label}
                                        title={expiryTitle}
                                        className={`px-2 py-0.5 rounded-full font-bold cursor-help ${
                                          doc.ok ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                        }`}
                                      >
                                        {doc.ok ? '✓' : '!'} {doc.label}
                                      </span>
                                    );
                                  })}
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
        </div>
        );
      })()}

      {subTab === 'budget' && (() => {
        const filteredBudgetRows = budgetRows.filter((b) => {
          if (scope === 'projects' && b.type !== 'proyecto') return false;
          if (scope === 'office' && b.type === 'proyecto') return false;
          if (budgetTypeFilter === 'projects' && b.type !== 'proyecto') return false;
          if (budgetTypeFilter === 'office' && b.type === 'proyecto') return false;
          if (budgetStatusFilter === 'ok' && b.execPct >= 80) return false;
          if (budgetStatusFilter === 'alert' && (b.execPct < 80 || b.execPct > 95)) return false;
          if (budgetStatusFilter === 'over' && b.execPct <= 95) return false;
          if (drillFilter?.type === 'dest' && b.code !== drillFilter.value) return false;
          return true;
        });

        const totalAssigned = filteredBudgetRows.reduce((acc, b) => acc + b.budget, 0);
        const totalCommRes = filteredBudgetRows.reduce((acc, b) => acc + b.committed + b.reservedSolped, 0);
        const totalCaused = filteredBudgetRows.reduce((acc, b) => acc + b.causedEA, 0);
        const totalAvail = filteredBudgetRows.reduce((acc, b) => acc + b.available, 0);
        const commPct = totalAssigned > 0 ? Math.round((totalCommRes / totalAssigned) * 100) : 0;

        const matchesDestination = (bCode: string, projectId?: string, projectCode?: string) => {
          if (projectCode === bCode) return true;
          if (bCode === 'CC-ADM-01' && (projectCode === 'dep-1' || projectCode === 'OFICINA-ADMIN')) return true;
          const cc = costCenters.find((c) => c.code === bCode);
          if (cc?.linkedProjectId && projectId === cc.linkedProjectId) return true;
          return false;
        };

        const exportCostCenterCsv = (b: typeof filteredBudgetRows[0], pos: PurchaseOrder[]) => {
          const headers = ['Centro Costos', 'N° OC', 'Fecha', 'Proveedor', 'Estado Entrega', 'Monto COP'];
          const rows = pos.map((po) =>
            [b.code, po.orderNumber, po.date, `"${(po.supplierName || '').replace(/"/g, '""')}"`, `${getPoDeliveryPct(po)}%`, getValue(po)].join(',')
          );
          const csv = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows].join('\n');
          const a = document.createElement('a');
          a.href = encodeURI(csv);
          a.download = `ESTADO_CUENTA_${b.code}_${todayIso}.csv`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        };

        const printCostCenterPdf = (b: typeof filteredBudgetRows[0], pos: PurchaseOrder[]) => {
          const win = window.open('', '_blank');
          if (!win) return;
          const rowsHtml = pos
            .map((po) => `<tr><td>${po.orderNumber}</td><td>${po.date}</td><td>${po.supplierName}</td><td>${getPoDeliveryPct(po)}%</td><td style="text-align:right">${formatCOP(getValue(po))}</td></tr>`)
            .join('');
          win.document.write(`<!DOCTYPE html><html><head><title>Estado de Cuenta ${b.code}</title>
            <style>body{font-family:Arial,sans-serif;color:#111;margin:24px;font-size:12px;}h1{font-size:16px;color:#0B1E38;margin:0;}table{width:100%;border-collapse:collapse;margin-top:12px;}th{background:#0B1E38;color:#fff;padding:6px;text-align:left;}td{border-bottom:1px solid #e2e8f0;padding:6px;}</style></head><body>
            <h1>INTECKNO S.A.S. — Estado de Cuenta Presupuestal (${b.code})</h1>
            <p>${b.name} | Corte: ${todayIso} | Asignado: ${formatCOP(b.budget)} | Comprometido: ${formatCOP(b.committed)} | Disponible: ${formatCOP(b.available)}</p>
            <table><thead><tr><th>N° OC</th><th>Fecha</th><th>Proveedor</th><th>Entrega EA</th><th style="text-align:right">Monto</th></tr></thead><tbody>${rowsHtml || '<tr><td colspan="5">Sin OCs</td></tr>'}</tbody></table>
            <script>window.onload=function(){window.print();};</script></body></html>`);
          win.document.close();
        };

        return (
        <div className="space-y-4">
          {/* 4 Tarjetas KPI Compactas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Presupuesto Total Asignado</div>
              <div className="text-base font-black text-white font-mono mt-0.5">{formatCOP(totalAssigned)}</div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Comprometido + Reservado</div>
              <div className="text-base font-black text-sky-400 font-mono mt-0.5">{formatCOP(totalCommRes)} <span className="text-[11px] text-slate-400">({commPct}%)</span></div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Causado en Almacén (EA)</div>
              <div className="text-base font-black text-emerald-400 font-mono mt-0.5">{formatCOP(totalCaused)}</div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-xl p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Saldo Disponible Neto</div>
              <div className={`text-base font-black font-mono mt-0.5 ${totalAvail < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{formatCOP(totalAvail)}</div>
            </div>
          </div>

          {filteredBudgetRows.length > 0 && (
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-3.5 space-y-2.5 relative overflow-visible">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Presupuesto vs. Comprometido vs. Causado</h4>
                <div className="flex items-center gap-3 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#1E293B] border border-slate-500" /> Presupuesto (100%)</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#0EA5E9]" /> Comprometido OC</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#10B981]" /> Causado EA</span>
                </div>
              </div>
              <div className="space-y-2">
                {filteredBudgetRows.slice(0, 6).map((b, idx) => {
                  const base = Math.max(b.budget, b.committed, 1);
                  const ocPct = Math.min(100, Math.round((b.committed / base) * 100));
                  const eaPct = Math.min(100, Math.round((b.causedEA / base) * 100));
                  return (
                    <div
                      key={b.code}
                      onMouseEnter={() => setHoveredBudgetBarIdx(idx)}
                      onMouseLeave={() => setHoveredBudgetBarIdx(null)}
                      className="space-y-1 relative"
                    >
                      {hoveredBudgetBarIdx === idx && (
                        <div className="absolute right-0 -top-20 z-30 w-56 p-2 rounded-xl bg-[#0F172A] border border-cyan-400/40 shadow-2xl text-[10px] font-mono pointer-events-none">
                          <div className="font-bold text-white truncate">{b.code} ({b.execPct}%)</div>
                          <div className="text-slate-300">Asignado: {formatCOP(b.budget)}</div>
                          <div className="text-amber-300">SOLPED: {formatCOP(b.reservedSolped)}</div>
                          <div className="text-sky-300">OC: {formatCOP(b.committed)}</div>
                          <div className="text-emerald-300">EA: {formatCOP(b.causedEA)}</div>
                          <div className="text-cyan-200 font-bold">Disp: {formatCOP(b.available)}</div>
                        </div>
                      )}
                      <div className="flex justify-between text-[11px]">
                        <span className="font-bold text-slate-200">{b.code} — {b.name}</span>
                        <span className="font-mono text-slate-400">{formatCOP(b.committed)} / {formatCOP(b.budget)}</span>
                      </div>
                      <div className="w-full h-4 bg-[#1E293B] rounded-full overflow-hidden relative">
                        <div className="absolute inset-y-0 left-0 bg-[#0EA5E9] rounded-full" style={{ width: `${ocPct}%` }} />
                        <div className="absolute inset-y-0 left-0 bg-[#10B981] rounded-full" style={{ width: `${eaPct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="bg-[#111827] border border-white/[0.08] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-white/[0.08]">
              <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                Control Presupuestal por Proyecto y Centro de Costos (clic en fila para auditoría)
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
                    <th className="px-3 py-2.5 text-right">Reservado SOLPED</th>
                    <th className="px-3 py-2.5 text-right">Comprometido (OC)</th>
                    <th className="px-3 py-2.5 text-right">Causado (EA)</th>
                    <th className="px-3 py-2.5 text-center">% Ejecución</th>
                    <th className="px-3 py-2.5 text-right">Saldo Disponible</th>
                    <th className="px-3 py-2.5 text-right">Ahorro / Desv. APU</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {filteredBudgetRows.length === 0 ? (
                    <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-500">Sin centros de costos que coincidan con el filtro.</td></tr>
                  ) : (
                    filteredBudgetRows.map((b) => {
                      const barColor = b.execPct > 95 ? 'bg-[#EF4444]' : b.execPct >= 80 ? 'bg-[#F59E0B]' : 'bg-[#0EA5E9]';
                      const isExp = expandedBudgetCode === b.code;
                      const destPos = purchaseOrders.filter(
                        (po) => po && (po.status as string) !== 'cancelled' && po.status !== 'rejected' && matchesDestination(b.code, po.projectId, po.projectCode)
                      );
                      const destSolpeds = (requisitions || []).filter(
                        (r: any) => r && r.status === 'approved' && !r.generatedPoNumber && matchesDestination(b.code, r.projectId, r.projectCode)
                      );
                      return (
                        <React.Fragment key={b.code}>
                          <tr
                            onClick={() => setExpandedBudgetCode(isExp ? null : b.code)}
                            className="hover:bg-white/[0.03] text-slate-200 cursor-pointer"
                          >
                            <td className="px-3 py-2.5 font-mono font-bold text-sky-400">{b.code}</td>
                            <td className="px-3 py-2.5 font-semibold">{b.name}</td>
                            <td className="px-3 py-2.5 uppercase text-[10px] text-slate-400">{b.type}</td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                              {b.budget === 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-sans font-bold bg-slate-700/60 text-slate-300">
                                  Sin presupuesto asignado
                                </span>
                              ) : (
                                formatCOP(b.budget)
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-300">{formatCOP(b.reservedSolped)}</td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-white">{formatCOP(b.committed)}</td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-300">{formatCOP(b.causedEA)}</td>
                            <td className="px-3 py-2.5">
                              <div className="w-24 mx-auto">
                                <div className="text-[10px] font-mono text-center mb-0.5">{b.execPct}%</div>
                                <div className="w-full h-1.5 bg-[#1E293B] rounded-full overflow-hidden">
                                  <div className={`h-full ${barColor}`} style={{ width: `${Math.min(100, b.execPct)}%` }} />
                                </div>
                              </div>
                            </td>
                            <td className={`px-3 py-2.5 text-right font-mono tabular-nums font-bold ${b.available < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                              {formatCOP(b.available)}
                            </td>
                            <td className={`px-3 py-2.5 text-right font-mono tabular-nums font-bold ${b.apuSavings < 0 ? 'text-rose-400' : 'text-cyan-300'}`}>
                              {formatCOP(b.apuSavings)}
                            </td>
                          </tr>
                          {isExp && (
                            <tr className="bg-[#090D16] border-l-[3px] border-[#0EA5E9]">
                              <td colSpan={10} className="p-4 space-y-3 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="text-[11px] text-slate-300">
                                    SOLPEDs activas: <strong className="text-amber-300">{destSolpeds.length}</strong> • Órdenes de Compra: <strong className="text-sky-300">{destPos.length}</strong>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); exportCostCenterCsv(b, destPos); }}
                                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      Exportar CSV
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); printCostCenterPdf(b, destPos); }}
                                      className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold cursor-pointer"
                                    >
                                      Estado de Cuenta (PDF)
                                    </button>
                                  </div>
                                </div>
                                {destPos.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5">
                                    {destPos.map((po) => (
                                      <button
                                        key={po.id}
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); onSelectPo?.(po); }}
                                        className="px-2 py-1 rounded bg-[#1E293B] hover:bg-sky-500/20 text-sky-300 font-mono text-[10px] cursor-pointer"
                                      >
                                        {po.orderNumber} • {formatCOP(getValue(po))} • EA {getPoDeliveryPct(po)}%
                                      </button>
                                    ))}
                                  </div>
                                )}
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
        </div>
        );
      })()}
    </div>
  );
};
