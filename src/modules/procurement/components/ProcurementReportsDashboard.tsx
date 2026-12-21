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
  const { requisitions } = useErp();
  const [subTab, setSubTab] = useState<SubTab>('executive');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [amountMode, setAmountMode] = useState<AmountMode>('gross');
  const [supplierFilter, setSupplierFilter] = useState<string>('all');
  const [deliveryFilter, setDeliveryFilter] = useState<string>('all');
  const [drillFilter, setDrillFilter] = useState<{ type: 'dest' | 'supplier'; value: string } | null>(null);
  const [expandedPoId, setExpandedPoId] = useState<string | null>(null);
  const [hoveredSplineIdx, setHoveredSplineIdx] = useState<number | null>(null);
  const [hiddenDests, setHiddenDests] = useState<string[]>([]);
  const [hoveredDestIdx, setHoveredDestIdx] = useState<number | null>(null);
  const [hoveredSupIdx, setHoveredSupIdx] = useState<number | null>(null);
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
    const monthMap = new Map<string, { amount: number; caused: number }>();
    baseOrders.forEach((po) => {
      const key = (po.date || '').slice(0, 7);
      if (!key) return;
      const val = getValue(po);
      const pct = getPoDeliveryPct(po);
      const cur = monthMap.get(key) || { amount: 0, caused: 0 };
      cur.amount += val;
      cur.caused += Math.round(val * (pct / 100));
      monthMap.set(key, cur);
    });
    if (monthMap.size >= 2) {
      return Array.from(monthMap.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([label, v]) => ({ label, amount: v.amount, caused: v.caused }));
    }
    // Ventana mínima de 7 días para evitar un bloque gigante cuando hay 1 sola orden
    const dayMap = new Map<string, { amount: number; caused: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 86400000).toISOString().split('T')[0];
      dayMap.set(d, { amount: 0, caused: 0 });
    }
    baseOrders.forEach((po) => {
      const key = (po.date || '').slice(0, 10);
      if (!key) return;
      const val = getValue(po);
      const pct = getPoDeliveryPct(po);
      const cur = dayMap.get(key) || { amount: 0, caused: 0 };
      cur.amount += val;
      cur.caused += Math.round(val * (pct / 100));
      dayMap.set(key, cur);
    });
    return Array.from(dayMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([label, v]) => ({ label, amount: v.amount, caused: v.caused }));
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

          {/* Gráficos interactivos en 2 filas */}
          <div className="space-y-4">
            {/* Fila 1: 40% Dona / 60% Top Proveedores */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* 1. Gasto por Destino (Donut Chart SVG Interactivo) */}
              <div className="lg:col-span-5 bg-[#111827] border border-white/[0.08] rounded-2xl p-4 space-y-3 relative">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Gasto por Destino (Dona Interactiva)</h4>
                {byDestination.length === 0 ? (
                  <div className="text-xs text-slate-500 py-8 text-center">Sin órdenes en el periodo.</div>
                ) : (() => {
                  const colors = ['#0EA5E9', '#3B82F6', '#10B981', '#F59E0B', '#6366F1', '#EC4899'];
                  const visibleDests = byDestination.filter((d) => !hiddenDests.includes(d.label));
                  const visibleTotal = visibleDests.reduce((acc, d) => acc + d.amount, 0);
                  const r = 64;
                  const circ = 2 * Math.PI * r;
                  let accPct = 0;
                  const hovered = hoveredDestIdx !== null ? visibleDests[hoveredDestIdx] : null;
                  return (
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <div className="relative shrink-0">
                        <svg width="184" height="184" viewBox="0 0 184 184">
                          <circle cx="92" cy="92" r={r} fill="none" stroke="#1E293B" strokeWidth="22" />
                          {visibleDests.map((d, i) => {
                            const pct = visibleTotal > 0 ? d.amount / visibleTotal : 0;
                            const gap = visibleDests.length > 1 ? 4 : 0;
                            const dash = Math.max(0, pct * circ - gap);
                            const offset = -accPct * circ;
                            accPct += pct;
                            const color = colors[i % colors.length];
                            return (
                              <circle
                                key={d.label}
                                cx="92"
                                cy="92"
                                r={r}
                                fill="none"
                                stroke={color}
                                strokeLinecap="round"
                                strokeWidth={hoveredDestIdx === i ? 24 : 20}
                                strokeDasharray={`${dash} ${circ - dash}`}
                                strokeDashoffset={offset}
                                transform="rotate(-90 92 92)"
                                className="cursor-pointer transition-all"
                                onMouseEnter={() => setHoveredDestIdx(i)}
                                onMouseLeave={() => setHoveredDestIdx(null)}
                                onClick={() => setDrillFilter(drillFilter?.type === 'dest' && drillFilter.value === d.label ? null : { type: 'dest', value: d.label })}
                              />
                            );
                          })}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="text-[10px] text-slate-400 uppercase font-bold">Total</span>
                          <span className="text-sm font-black text-white font-mono">
                            {visibleTotal >= 1_000_000 ? `$ ${(visibleTotal / 1_000_000).toFixed(1)}M` : formatCOP(visibleTotal)}
                          </span>
                        </div>
                        {hovered && (
                          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 z-20 w-52 p-2 rounded-xl bg-[#0F172A] border border-cyan-400/40 shadow-xl text-[10px] pointer-events-none">
                            <div className="font-bold text-white truncate">{hovered.label}</div>
                            <div className="text-cyan-300 font-mono">{formatCOP(hovered.amount)}</div>
                            <div className="text-slate-400 font-mono">≈ {formatUSD(trm > 0 ? hovered.amount / trm : 0)} USD</div>
                            <div className="text-slate-300 mt-0.5">
                              {visibleTotal > 0 ? Math.round((hovered.amount / visibleTotal) * 100) : 0}% • {hovered.count} OC
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="flex-1 w-full space-y-1.5 max-h-48 overflow-y-auto">
                        {byDestination.slice(0, 6).map((d, i) => {
                          const isHidden = hiddenDests.includes(d.label);
                          const active = drillFilter?.type === 'dest' && drillFilter.value === d.label;
                          const color = colors[i % colors.length];
                          return (
                            <div
                              key={d.label}
                              className={`flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded-lg border ${
                                active ? 'bg-sky-500/15 border-sky-400/40' : 'border-transparent hover:bg-white/[0.03]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setDrillFilter(active ? null : { type: 'dest', value: d.label })}
                                className={`flex items-center gap-1.5 truncate cursor-pointer ${isHidden ? 'opacity-40 line-through' : 'text-slate-200 font-semibold'}`}
                              >
                                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                                <span className="truncate">{d.label}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setHiddenDests((prev) => prev.includes(d.label) ? prev.filter((x) => x !== d.label) : [...prev, d.label])}
                                className="text-[10px] text-slate-400 hover:text-white cursor-pointer shrink-0"
                                title={isHidden ? 'Mostrar' : 'Ocultar'}
                              >
                                {isHidden ? 'Mostrar' : 'Ocultar'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* 2. Top Proveedores (Barras Horizontales Agrupadas con Ejes) */}
              <div className="lg:col-span-7 bg-[#111827] border border-white/[0.08] rounded-2xl p-4 space-y-3 relative">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider">Top Proveedores</h4>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#0EA5E9]" /> OC</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#10B981]" /> EA</span>
                  </div>
                </div>
                {bySupplier.length === 0 ? (
                  <div className="text-xs text-slate-500 py-8 text-center">Sin proveedores en el periodo.</div>
                ) : (() => {
                  const maxSup = Math.max(...bySupplier.map((s) => s.amount), 1);
                  const maxM = Math.ceil(maxSup / 1_000_000);
                  return (
                    <div className="space-y-2.5">
                      {bySupplier.slice(0, 5).map((s, idx) => {
                        const ocPct = Math.round((s.amount / maxSup) * 100);
                        const eaPct = Math.round((s.receivedAmount / maxSup) * 100);
                        const otif = s.received + s.overdue > 0 ? `${Math.round((s.onTime / (s.received + s.overdue)) * 100)}%` : 'N/D';
                        const active = drillFilter?.type === 'supplier' && drillFilter.value === s.name;
                        return (
                          <div
                            key={s.name}
                            onMouseEnter={() => setHoveredSupIdx(idx)}
                            onMouseLeave={() => setHoveredSupIdx(null)}
                            onClick={() => setDrillFilter(active ? null : { type: 'supplier', value: s.name })}
                            className={`relative p-1.5 rounded-xl border cursor-pointer transition-all ${
                              active ? 'bg-sky-500/15 border-sky-400/40' : 'border-transparent hover:bg-white/[0.03]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[11px] mb-1 gap-2">
                              <span className="font-bold text-slate-200 truncate">{s.name}</span>
                              <span className="font-mono text-slate-300 tabular-nums shrink-0">{formatCOP(s.amount)}</span>
                            </div>
                            <div className="space-y-1.5 relative">
                              <div className="w-full h-5 bg-[#1E293B] rounded-r-md overflow-hidden relative">
                                <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-white/10 pointer-events-none" />
                                <div
                                  className="h-full rounded-r-md"
                                  style={{
                                    width: `${Math.max(4, ocPct)}%`,
                                    background: 'linear-gradient(to right, #38BDF8, #0284C7)',
                                  }}
                                />
                              </div>
                              <div className="w-full h-3 bg-[#1E293B] rounded-r-md overflow-hidden">
                                <div className="h-full bg-[#10B981] rounded-r-md" style={{ width: `${eaPct}%` }} />
                              </div>
                            </div>
                            {hoveredSupIdx === idx && (
                              <div className="absolute right-2 -top-12 z-20 p-2 rounded-xl bg-[#0F172A] border border-cyan-400/40 shadow-xl text-[10px] pointer-events-none">
                                <div className="font-bold text-white">{s.count} OC • OTIF: {otif}</div>
                                <div className="text-slate-300 font-mono">Pend. EA: {formatCOP(Math.max(0, s.amount - s.receivedAmount))}</div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      <div className="flex justify-between text-[9px] font-mono text-slate-500 border-t border-white/5 pt-1">
                        <span>$0</span>
                        <span>${Math.round(maxM / 2)}M</span>
                        <span>${maxM}M COP</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Fila 2: Ancho completo 100% — Evolución Temporal del Gasto */}
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 flex flex-col relative">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Evolución Temporal del Gasto</h4>
                <div className="flex items-center gap-3 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setShowCommittedSeries((v) => !v)}
                    className={`flex items-center gap-1 cursor-pointer ${showCommittedSeries ? 'text-sky-300 font-bold' : 'text-slate-500 line-through'}`}
                  >
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#0EA5E9]" /> Comprometido (OC)
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCausedSeries((v) => !v)}
                    className={`flex items-center gap-1 cursor-pointer ${showCausedSeries ? 'text-emerald-300 font-bold' : 'text-slate-500 line-through'}`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" /> Causado (EA)
                  </button>
                </div>
              </div>
              {(() => {
                const maxVal = Math.max(...timeSeries.map((t) => Math.max(t.amount, t.caused)), 1);
                const maxM = Math.ceil(maxVal / 1_000_000);
                const w = 600;
                const h = 130;
                const barW = Math.min(28, Math.max(12, Math.floor(w / Math.max(2, timeSeries.length * 2.5))));
                const pts = timeSeries.map((t, i) => {
                  const x = timeSeries.length === 1 ? w / 2 : (i / (timeSeries.length - 1)) * (w - 60) + 30;
                  return {
                    x,
                    yAmt: h - (t.amount / maxVal) * (h - 18) - 8,
                    yCaused: h - (t.caused / maxVal) * (h - 18) - 8,
                    ...t,
                  };
                });
                let splineAmt = `M${pts[0].x},${pts[0].yAmt}`;
                for (let i = 1; i < pts.length; i++) {
                  const prev = pts[i - 1];
                  const curr = pts[i];
                  const cx = (prev.x + curr.x) / 2;
                  splineAmt += ` C${cx},${prev.yAmt} ${cx},${curr.yAmt} ${curr.x},${curr.yAmt}`;
                }
                const areaAmt = `${splineAmt} L${pts[pts.length - 1].x},${h} L${pts[0].x},${h} Z`;
                const lineCaused = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.yCaused}`).join(' ');
                const hovered = hoveredSplineIdx !== null ? pts[hoveredSplineIdx] : null;
                return (
                  <div className="flex-1 flex flex-col justify-end relative">
                    {hovered && (
                      <div className="absolute -top-1 right-0 z-20 px-2.5 py-1 rounded-lg bg-[#0F172A] border border-cyan-400/40 text-[10px] font-mono text-slate-200 pointer-events-none">
                        <div className="font-bold text-white">{hovered.label}</div>
                        <div className="text-sky-300">OC: {formatCOP(hovered.amount)}</div>
                        <div className="text-emerald-300">EA: {formatCOP(hovered.caused)}</div>
                      </div>
                    )}
                    <div className="flex items-stretch gap-2">
                      <div className="flex flex-col justify-between text-[9px] font-mono text-slate-500 py-1 text-right w-10 shrink-0">
                        <span>${maxM}M</span>
                        <span>${Math.round(maxM / 2)}M</span>
                        <span>$0</span>
                      </div>
                      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-36 overflow-visible border-l border-b border-white/10">
                        <defs>
                          <linearGradient id="procAreaCyan" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.38" />
                            <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        <line x1="0" y1={h * 0.25} x2={w} y2={h * 0.25} stroke="rgba(255,255,255,0.05)" />
                        <line x1="0" y1={h * 0.5} x2={w} y2={h * 0.5} stroke="rgba(255,255,255,0.05)" />
                        <line x1="0" y1={h * 0.75} x2={w} y2={h * 0.75} stroke="rgba(255,255,255,0.05)" />
                        {showCommittedSeries && (
                          <>
                            <path d={areaAmt} fill="url(#procAreaCyan)" />
                            <path d={splineAmt} fill="none" stroke="#0EA5E9" strokeWidth="2.5" strokeLinecap="round" />
                            {pts.map((p, i) => (
                              <circle
                                key={`amt-${i}`}
                                cx={p.x}
                                cy={p.yAmt}
                                r={hoveredSplineIdx === i ? 6 : 3.5}
                                fill="#0EA5E9"
                                stroke="#0F172A"
                                strokeWidth="2"
                                className="cursor-pointer transition-all"
                                onMouseEnter={() => setHoveredSplineIdx(i)}
                                onMouseLeave={() => setHoveredSplineIdx(null)}
                              />
                            ))}
                          </>
                        )}
                        {showCausedSeries && pts.length >= 2 && (
                          <path d={lineCaused} fill="none" stroke="#10B981" strokeWidth="2" strokeDasharray="4 3" />
                        )}
                        {showCausedSeries && pts.map((p, i) => (
                          <circle
                            key={`dot-${i}`}
                            cx={p.x}
                            cy={p.yCaused}
                            r="3.5"
                            fill="#10B981"
                            stroke="#0F172A"
                            strokeWidth="1.5"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredSplineIdx(i)}
                            onMouseLeave={() => setHoveredSplineIdx(null)}
                          />
                        ))}
                      </svg>
                    </div>
                    <div className="flex justify-between text-[9px] font-mono text-slate-500 mt-1 pl-12">
                      <span>{pts[0]?.label}</span>
                      <span>{pts[pts.length - 1]?.label}</span>
                    </div>
                  </div>
                );
              })()}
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
        const evaluatedCount = bySupplier.length;
        const otifValues = bySupplier
          .filter((s) => s.received + s.overdue > 0)
          .map((s) => Math.round((s.onTime / (s.received + s.overdue)) * 100));
        const globalOtif = otifValues.length > 0 ? `${Math.round(otifValues.reduce((a, b) => a + b, 0) / otifValues.length)}%` : 'N/D';
        const docAlerts = bySupplier.filter((s) => {
          const p = partners.find((pt) => pt.name === s.name);
          return !isSupplierHomologated(p);
        }).length;
        return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Proveedores Evaluados</div>
              <div className="text-lg font-black text-white font-mono mt-1">{evaluatedCount}</div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Promedio Global OTIF</div>
              <div className="text-lg font-black text-sky-400 font-mono mt-1">{globalOtif}</div>
            </div>
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Alertas Documentales</div>
              <div className={`text-lg font-black font-mono mt-1 ${docAlerts > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>{docAlerts}</div>
            </div>
          </div>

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
                    <th className="px-3 py-2.5 text-center">Estado Homologación</th>
                    <th className="px-3 py-2.5 text-center">Órdenes</th>
                    <th className="px-3 py-2.5 text-right">Monto Total</th>
                    <th className="px-3 py-2.5 text-center">Lead Time Prom.</th>
                    <th className="px-3 py-2.5 text-center">% OTIF</th>
                    <th className="px-3 py-2.5 text-center">% Calidad / Cert.</th>
                    <th className="px-3 py-2.5 text-center">Rechazos</th>
                    <th className="px-3 py-2.5 text-center">Calificación ISO 9001</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {bySupplier.length === 0 ? (
                    <tr><td colSpan={9} className="px-4 py-8 text-center text-slate-500">Sin datos de proveedores en el periodo.</td></tr>
                  ) : (
                    bySupplier.map((s) => {
                      const partner = partners.find((pt) => pt.name === s.name);
                      const isHomol = isSupplierHomologated(partner);
                      const evalCount = s.received + s.overdue;
                      const otifNum = evalCount > 0 ? Math.round((s.onTime / evalCount) * 100) : null;
                      const leadAvg =
                        s.leadTimeCount > 0
                          ? `${Math.round(s.leadTimeSum / s.leadTimeCount)} d`
                          : s.openDaysMax > 0
                          ? `En curso (${s.openDaysMax} d)`
                          : 'N/D';
                      const qualPct = s.certRequired > 0 ? Math.round((s.certAttached / s.certRequired) * 100) : 100;
                      const isoScore = Math.max(0, Math.min(100, Math.round(
                        (isHomol ? 30 : 10) +
                        (otifNum !== null ? (otifNum * 0.4) : 30) +
                        (qualPct * 0.3) -
                        (s.nonConform * 10)
                      )));
                      return (
                        <tr key={s.name} className="hover:bg-white/[0.03] text-slate-200">
                          <td className="px-3 py-2.5 font-bold">{s.name}</td>
                          <td className="px-3 py-2.5 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isHomol ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                            }`}>
                              {isHomol ? 'Homologado' : 'Pendiente'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center font-mono">{s.count}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-white">{formatCOP(s.amount)}</td>
                          <td className="px-3 py-2.5 text-center font-mono">{leadAvg}</td>
                          <td className="px-3 py-2.5 text-center font-mono">{otifNum !== null ? `${otifNum}%` : 'N/D'}</td>
                          <td className="px-3 py-2.5 text-center font-mono">{qualPct}%</td>
                          <td className="px-3 py-2.5 text-center font-mono">{s.nonConform}</td>
                          <td className="px-3 py-2.5 text-center">
                            <span className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold ${
                              isoScore >= 85 ? 'bg-emerald-500/20 text-emerald-300' : isoScore >= 70 ? 'bg-amber-500/20 text-amber-300' : 'bg-rose-500/20 text-rose-300'
                            }`}>
                              {isoScore} / 100
                            </span>
                          </td>
                        </tr>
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

      {subTab === 'budget' && (
        <div className="space-y-4">
          {budgetRows.length > 0 && (
            <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">Presupuesto vs. Comprometido vs. Causado</h4>
                <div className="flex items-center gap-3 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-500" /> Presupuesto</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#0EA5E9]" /> Comprometido OC</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#10B981]" /> Causado EA</span>
                </div>
              </div>
              <div className="space-y-2.5">
                {budgetRows.slice(0, 6).map((b) => {
                  const maxB = Math.max(...budgetRows.map((x) => Math.max(x.budget, x.committed, x.causedEA)), 1);
                  return (
                    <div key={b.code} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-bold text-slate-200">{b.code} — {b.name}</span>
                        <span className="font-mono text-slate-400">{formatCOP(b.committed)} / {formatCOP(b.budget)}</span>
                      </div>
                      <div className="space-y-1">
                        <div className="w-full h-2 bg-[#1E293B] rounded-full overflow-hidden">
                          <div className="h-full bg-slate-500 rounded-full" style={{ width: `${Math.round((b.budget / maxB) * 100)}%` }} />
                        </div>
                        <div className="w-full h-2 bg-[#1E293B] rounded-full overflow-hidden">
                          <div className="h-full bg-[#0EA5E9] rounded-full" style={{ width: `${Math.round((b.committed / maxB) * 100)}%` }} />
                        </div>
                        <div className="w-full h-2 bg-[#1E293B] rounded-full overflow-hidden">
                          <div className="h-full bg-[#10B981] rounded-full" style={{ width: `${Math.round((b.causedEA / maxB) * 100)}%` }} />
                        </div>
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
                    <th className="px-3 py-2.5 text-right">Reservado SOLPED</th>
                    <th className="px-3 py-2.5 text-right">Comprometido (OC)</th>
                    <th className="px-3 py-2.5 text-right">Causado (EA)</th>
                    <th className="px-3 py-2.5 text-center">% Ejecución</th>
                    <th className="px-3 py-2.5 text-right">Saldo Disponible</th>
                    <th className="px-3 py-2.5 text-right">Ahorro / Desv. APU</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {budgetRows.length === 0 ? (
                    <tr><td colSpan={10} className="px-4 py-8 text-center text-slate-500">Sin centros de costos registrados.</td></tr>
                  ) : (
                    budgetRows.map((b) => {
                      const barColor = b.execPct > 90 ? 'bg-rose-500' : b.execPct >= 75 ? 'bg-amber-500' : 'bg-emerald-500';
                      return (
                        <tr key={b.code} className="hover:bg-white/[0.03] text-slate-200">
                          <td className="px-3 py-2.5 font-mono font-bold text-sky-400">{b.code}</td>
                          <td className="px-3 py-2.5 font-semibold">{b.name}</td>
                          <td className="px-3 py-2.5 uppercase text-[10px] text-slate-400">{b.type}</td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums">{formatCOP(b.budget)}</td>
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
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
