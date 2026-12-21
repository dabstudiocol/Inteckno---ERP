import React, { useState, useMemo, useEffect } from 'react';
import {
  FileSpreadsheet,
  Download,
  Search,
  Eye,
  List,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import { PurchaseOrder, Partner, Project } from '../../../types';
import { LightTable } from '../../../components/ui/LightTable';
import { formatCOP, formatUSD } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { useErp } from '../../../core/storage/erpStore';
import { subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import type { ComparativeQuoteRecord } from './ProcurementQuotesTab';

interface Props {
  purchaseOrders: PurchaseOrder[];
  partners: Partner[];
  projects: Project[];
  currentTrm: number;
  onSelectPo: (po: PurchaseOrder) => void;
}

export const ProcurementCorporateMatrixTab: React.FC<Props> = ({
  purchaseOrders,
  partners,
  projects,
  currentTrm,
  onSelectPo,
}) => {
  const { navigateWithContext } = useErp();
  const [viewMode, setViewMode] = useState<'po' | 'item'>('po');
  const [onlyBlockedOrOverdue, setOnlyBlockedOrOverdue] = useState(false);
  const [comparatives, setComparatives] = useState<ComparativeQuoteRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedWeek, setSelectedWeek] = useState<string>('all');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<string>('all');
  const [selectedDeliveryStatus, setSelectedDeliveryStatus] = useState<string>('all');

  useEffect(() => {
    return subscribeGranularCollection<ComparativeQuoteRecord>(
      COLECCIONES_V3.cuadrosComparativos,
      (rows) => setComparatives(rows.filter((r) => !r.isDeleted))
    );
  }, []);

  const todayIso = new Date().toISOString().split('T')[0];

  const getPoDeliveryProgress = (po: PurchaseOrder) => {
    const items = po.items || [];
    const totalOrdered = items.reduce((acc, it) => acc + (Number(it.orderedQty ?? it.qty) || 0), 0);
    const totalReceived = items.reduce((acc, it) => acc + (Number(it.receivedQty) || 0), 0);
    const pct =
      totalOrdered > 0
        ? Math.min(100, Math.round((totalReceived / totalOrdered) * 100))
        : po.status === 'received' || po.physicalReceiptDone
        ? 100
        : 0;
    const promisedDate = (po as any).expectedArrivalDate || (po as any).estimatedArrivalDate || '';
    const isOverdue = Boolean(promisedDate && promisedDate < todayIso && pct < 100 && (po.status as string) !== 'cancelled');
    return { totalOrdered, totalReceived, pct, promisedDate, isOverdue };
  };

  const getThreeWayMatchLabel = (po: PurchaseOrder) => {
    if (po.paymentStatus === 'paid') return 'Pagado';
    const { pct } = getPoDeliveryProgress(po);
    if (pct < 100 && !po.physicalReceiptDone) return 'Bloqueado (Falta EA)';
    if (!(po as any).supplierInvoiceNumber && po.threeWayMatchStatus !== 'matched') {
      return 'Bloqueado (Falta Factura)';
    }
    return 'Listo para Pago';
  };

  // Cálculo de Semanas Únicas
  const weeksList = useMemo(() => {
    const set = new Set<string>();
    purchaseOrders.forEach((po) => {
      if (po.weekOfYear) {
        set.add(`Semana ${po.weekOfYear}`);
      } else if (po.date) {
        // Calcular número de semana ISO aproximada
        const d = new Date(po.date);
        const start = new Date(d.getFullYear(), 0, 1);
        const weekNum = Math.ceil((((d.getTime() - start.getTime()) / 86400000) + start.getDay() + 1) / 7);
        set.add(`Semana ${weekNum}`);
      }
    });
    return Array.from(set).sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numB - numA;
    });
  }, [purchaseOrders]);

  // Filtrado de POs
  const filteredList = useMemo(() => {
    return purchaseOrders.filter((po) => {
      if (selectedProject !== 'all' && po.projectCode !== selectedProject) {
        return false;
      }
      if (selectedPaymentStatus !== 'all' && po.paymentStatus !== selectedPaymentStatus) {
        return false;
      }
      if (selectedDeliveryStatus !== 'all') {
        const deliv = po.deliveryStatus || (po.status === 'received' ? 'entregado' : 'pendiente');
        if (deliv !== selectedDeliveryStatus) return false;
      }
      if (selectedWeek !== 'all') {
        const poWeekStr = po.weekOfYear ? `Semana ${po.weekOfYear}` : '';
        if (poWeekStr !== selectedWeek) {
          // Intentar calcular
          const d = new Date(po.date);
          const start = new Date(d.getFullYear(), 0, 1);
          const weekNum = Math.ceil((((d.getTime() - start.getTime()) / 86400000) + start.getDay() + 1) / 7);
          if (`Semana ${weekNum}` !== selectedWeek) return false;
        }
      }

      if (onlyBlockedOrOverdue) {
        const { isOverdue } = getPoDeliveryProgress(po);
        const matchLabel = getThreeWayMatchLabel(po);
        if (!isOverdue && !matchLabel.startsWith('Bloqueado')) return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchNum = (po.orderNumber || '').toLowerCase().includes(q);
        const matchSolped = (po.solpedNumber || '').toLowerCase().includes(q);
        const matchSup = (po.supplierName || '').toLowerCase().includes(q);
        const matchProj = (po.projectCode || '').toLowerCase().includes(q);
        const matchReq = (po.requesterName || '').toLowerCase().includes(q);
        const matchNotes = (po.notes || '').toLowerCase().includes(q);
        const matchItems = po.items?.some((it) => (it.name || '').toLowerCase().includes(q)) || false;
        if (!matchNum && !matchSolped && !matchSup && !matchProj && !matchReq && !matchNotes && !matchItems) {
          return false;
        }
      }

      return true;
    });
  }, [purchaseOrders, selectedWeek, selectedProject, selectedPaymentStatus, selectedDeliveryStatus, searchTerm, onlyBlockedOrOverdue]);

  // Exportar a CSV (Matriz Excel BD COMPRAS - 28 columnas planas por ítem)
  const handleExportCSV = () => {
    const headers = [
      'Semana',
      'Fecha Emisión',
      'N° OC',
      'Versión/Enmienda',
      '# SOLPED',
      'Solicitante',
      'Proyecto/Centro Costos',
      'Cuadro Comparativo',
      'NIT Proveedor',
      'Razón Social',
      'Estado Homologación',
      'SKU/Código',
      'Descripción Ítem',
      'UM',
      'Cant. Pedida',
      'Cant. Recibida',
      'Cant. Pendiente',
      'Moneda',
      'TRM',
      'Precio Unitario',
      'Subtotal',
      'IVA',
      'Descuentos',
      'Retenciones',
      'Total Neto',
      'Estado 3-Way Match',
      'Estado Pago',
      'Fecha Prometida',
    ];

    const rows: string[] = [];
    filteredList.forEach((po) => {
      const d = new Date(po.date);
      const start = new Date(d.getFullYear(), 0, 1);
      const weekNum = po.weekOfYear || Math.ceil((((d.getTime() - start.getTime()) / 86400000) + start.getDay() + 1) / 7);
      const amendmentsCount = Array.isArray((po as any).amendments) ? (po as any).amendments.length : 0;
      const versionStr = amendmentsCount > 0 ? `Rev. ${amendmentsCount}` : 'Original';
      const partner = partners.find((p) => p.id === po.supplierId);
      const homolStr = (po as any).supplierHomologated || (partner as any)?.homologationStatus === 'HOMOLOGADO' ? 'Homologado' : 'No Homologado';
      const matchLabel = getThreeWayMatchLabel(po);
      const promisedDate = (po as any).expectedArrivalDate || (po as any).estimatedArrivalDate || 'S/F';
      const items = po.items && po.items.length > 0 ? po.items : [{ sku: 'GEN', name: po.notes || 'Insumo general', qty: 1, orderedQty: 1, receivedQty: 0, unitPriceCOP: po.totalAmountCOP || 0, subtotalCOP: po.totalAmountCOP || 0, unit: 'UND' } as any];

      items.forEach((it: any) => {
        const ordered = Number(it.orderedQty ?? it.qty) || 0;
        const received = Number(it.receivedQty) || 0;
        const pending = Math.max(0, ordered - received);
        const unitPrice = Number(it.unitPriceCOP) || 0;
        const lineSub = Number(it.subtotalCOP) || ordered * unitPrice;
        const ivaRate = Number(it.ivaRate ?? 19);
        const lineIva = Math.round(lineSub * (ivaRate / 100));
        const discount = Number((po as any).discountCOP) || 0;
        const retention = Number((po as any).retentionCOP) || 0;
        const totalNeto = lineSub + lineIva;

        rows.push([
          `Semana ${weekNum}`,
          po.date,
          po.orderNumber,
          versionStr,
          po.solpedNumber || 'S/N',
          `"${(po.requesterName || 'Sin asignar').replace(/"/g, '""')}"`,
          po.projectCode || 'General / Oficina',
          (po as any).comparativeCode || 'Directa',
          po.supplierTaxId || 'S/N',
          `"${(po.supplierName || '').replace(/"/g, '""')}"`,
          homolStr,
          it.sku || it.productId || 'S/N',
          `"${(it.name || '').replace(/"/g, '""')}"`,
          it.unit || 'UND',
          ordered,
          received,
          pending,
          po.currency || 'COP',
          currentTrm,
          unitPrice,
          lineSub,
          lineIva,
          discount,
          retention,
          totalNeto,
          `"${matchLabel}"`,
          po.paymentStatus || 'pending',
          promisedDate,
        ].join(','));
      });
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `BD_COMPRAS_INTECKNO_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getPoGrossWithIvaCOP = (po: PurchaseOrder) => {
    const items = po.items || [];
    if (items.length === 0) return po.totalAmountCOP || 0;
    const { subtotalBruto, ivaCOP } = items.reduce(
      (acc, it: any) => {
        const ordered = Number(it.orderedQty ?? it.qty) || 0;
        const unitPrice = Number(it.unitPriceCOP) || 0;
        const sub = Number(it.subtotalCOP) || ordered * unitPrice;
        const ivaRate = Number(it.ivaRate ?? 19);
        return {
          subtotalBruto: acc.subtotalBruto + sub,
          ivaCOP: acc.ivaCOP + Math.round(sub * (ivaRate / 100)),
        };
      },
      { subtotalBruto: 0, ivaCOP: 0 }
    );
    const discountCOP = Number((po as any).discountCOP ?? (po as any).discountAmount ?? 0);
    return Math.round(subtotalBruto - discountCOP + ivaCOP);
  };

  const totalFilteredGrossCOP = filteredList.reduce((acc, po) => acc + getPoGrossWithIvaCOP(po), 0);
  const totalFilteredCOP = filteredList.reduce((acc, po) => acc + (po.totalAmountCOP || 0), 0);
  const totalFilteredPaidCOP = filteredList.reduce((acc, po) => acc + (po.paidAmountCOP || (po.paymentStatus === 'paid' ? (po.totalAmountCOP || 0) : 0)), 0);

  const otifStats = useMemo(() => {
    const receivedPos = filteredList.filter((po) => getPoDeliveryProgress(po).pct === 100 || po.status === 'received');
    const overduePos = filteredList.filter((po) => getPoDeliveryProgress(po).isOverdue);
    const totalEvaluated = receivedPos.length + overduePos.length;
    if (totalEvaluated === 0) return { pct: null as number | null, count: 0 };
    const onTime = receivedPos.filter((po) => {
      const promised = (po as any).expectedArrivalDate || (po as any).estimatedArrivalDate;
      const actual = (po as any).receivedAt || (po as any).updatedAt || po.date;
      if (!promised || !actual) return true;
      return String(actual).slice(0, 10) <= String(promised).slice(0, 10);
    }).length;
    return { pct: Math.round((onTime / totalEvaluated) * 100), count: totalEvaluated };
  }, [filteredList]);

  const totalSavingsCOP = useMemo(() => {
    return comparatives
      .filter((c) => c.status === 'adjudicada' && Number(c.baseBudgetCOP) > 0 && Number(c.bestOfferCOP) > 0)
      .reduce((acc, c) => acc + Math.max(0, Number(c.baseBudgetCOP) - Number(c.bestOfferCOP)), 0);
  }, [comparatives]);

  const blockedOrOverdueCount = useMemo(() => {
    return purchaseOrders.filter((po) => {
      const { isOverdue } = getPoDeliveryProgress(po);
      const m = getThreeWayMatchLabel(po);
      return isOverdue || m.startsWith('Bloqueado');
    }).length;
  }, [purchaseOrders]);

  const detailedItemRows = useMemo(() => {
    const rows: Array<{
      rowId: string;
      po: PurchaseOrder;
      item: any;
      ordered: number;
      received: number;
      pending: number;
      unitPrice: number;
      ivaRate: number;
      lineDiscount: number;
      lineTotal: number;
    }> = [];
    filteredList.forEach((po) => {
      const items = po.items && po.items.length > 0 ? po.items : [{ sku: 'GEN', name: po.notes || 'Insumo general', qty: 1, orderedQty: 1, receivedQty: 0, unitPriceCOP: po.totalAmountCOP || 0, subtotalCOP: po.totalAmountCOP || 0, unit: 'UND' } as any];
      const subtotalBrutoOC = items.reduce((acc: number, it: any) => {
        const ordered = Number(it.orderedQty ?? it.qty) || 0;
        const unitPrice = Number(it.unitPriceCOP) || 0;
        return acc + (Number(it.subtotalCOP) || ordered * unitPrice);
      }, 0);
      const discountCOP = Number((po as any).discountCOP ?? (po as any).discountAmount ?? 0);
      items.forEach((it: any, idx: number) => {
        const ordered = Number(it.orderedQty ?? it.qty) || 0;
        const received = Number(it.receivedQty) || 0;
        const pending = Math.max(0, ordered - received);
        const unitPrice = Number(it.unitPriceCOP) || 0;
        const sub = Number(it.subtotalCOP) || ordered * unitPrice;
        const ivaRate = Number(it.ivaRate ?? 19);
        const lineIva = Math.round(sub * (ivaRate / 100));
        const lineDiscount = subtotalBrutoOC > 0 ? Math.round((sub / subtotalBrutoOC) * discountCOP) : 0;
        const lineTotal = Math.round(sub - lineDiscount + lineIva);
        rows.push({
          rowId: `${po.id}-item-${idx}`,
          po,
          item: it,
          ordered,
          received,
          pending,
          unitPrice,
          ivaRate,
          lineDiscount,
          lineTotal,
        });
      });
    });
    return rows;
  }, [filteredList]);

  return (
    <div className="space-y-4">
      {/* 1. CABECERA & ACCIÓN DE DESCARGA EXCEL */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700">
              <FileSpreadsheet size={16} />
            </span>
            <h3 className="text-sm font-bold text-slate-900">
              Matriz Consolidada de Compras (BD COMPRAS)
            </h3>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Réplica interactiva del libro corporativo de compras: 25 columnas de trazabilidad financiera, presupuestal y logística
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('po')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-all ${
                viewMode === 'po' ? 'bg-[#003650] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers size={13} /> Vista por OC
            </button>
            <button
              type="button"
              onClick={() => setViewMode('item')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer transition-all ${
                viewMode === 'item' ? 'bg-[#003650] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List size={13} /> Vista Detallada por Ítem
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
          >
            <Download size={14} />
            <span>Exportar a Excel (CSV)</span>
          </button>
        </div>
      </div>

      {/* 2. BARRA DE FILTROS MULTICRITERIO */}
      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        {/* Búsqueda */}
        <div className="relative">
          <Search size={13} className="absolute left-2.5 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar en la matriz..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-7 pr-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800 text-xs focus:ring-1 focus:ring-[#00668F]"
          />
        </div>

        {/* Filtro por Semana */}
        <div>
          <CreatableSelect
            value={selectedWeek === 'all' ? 'Todas las Semanas' : selectedWeek}
            onChange={(val) => {
              if (val === 'Todas las Semanas' || !val) setSelectedWeek('all');
              else setSelectedWeek(val);
            }}
            options={['Todas las Semanas', ...weeksList]}
            placeholder="Semana..."
            
            allowCustomText={false}
            inputClassName="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 text-xs focus:outline-hidden"
          />
        </div>

        {/* Filtro por Proyecto */}
        <div>
          <CreatableSelect
            value={
              selectedProject === 'all'
                ? 'Todos los Proyectos'
                : (() => {
                    const found = projects.find((p) => p.code === selectedProject);
                    return found ? `${found.code} — ${found.clientName}` : selectedProject;
                  })()
            }
            onChange={(val) => {
              if (val === 'Todos los Proyectos' || !val) {
                setSelectedProject('all');
              } else {
                const code = val.split(' — ')[0]?.trim() || val;
                setSelectedProject(code);
              }
            }}
            options={[
              'Todos los Proyectos',
              ...projects.map((p) => `${p.code} — ${p.clientName}`),
            ]}
            placeholder="Proyecto..."
            
            allowCustomText={false}
            inputClassName="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 text-xs focus:outline-hidden"
          />
        </div>

        {/* Filtro por Pago */}
        <div>
          <CreatableSelect
            value={
              selectedPaymentStatus === 'all' ? 'Estado de Pago: Todos' :
              selectedPaymentStatus === 'pending' ? 'Pendiente de Pago' :
              selectedPaymentStatus === 'advance_paid' ? 'Anticipo Pagado' :
              selectedPaymentStatus === 'paid' ? 'Pagado 100%' :
              selectedPaymentStatus
            }
            onChange={(val) => {
              if (val === 'Estado de Pago: Todos' || !val) setSelectedPaymentStatus('all');
              else if (val === 'Pendiente de Pago') setSelectedPaymentStatus('pending');
              else if (val === 'Anticipo Pagado') setSelectedPaymentStatus('advance_paid');
              else if (val === 'Pagado 100%') setSelectedPaymentStatus('paid');
              else setSelectedPaymentStatus(val);
            }}
            options={[
              'Estado de Pago: Todos',
              'Pendiente de Pago',
              'Anticipo Pagado',
              'Pagado 100%',
            ]}
            placeholder="Estado de Pago..."
            
            allowCustomText={false}
            inputClassName="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 text-xs focus:outline-hidden"
          />
        </div>

        {/* Filtro por Entrega */}
        <div>
          <CreatableSelect
            value={
              selectedDeliveryStatus === 'all' ? 'Estado Entrega: Todos' :
              selectedDeliveryStatus === 'pendiente' ? 'Por Despachar' :
              selectedDeliveryStatus === 'en_transito' ? 'En Tránsito' :
              selectedDeliveryStatus === 'entregado' ? 'Entregado en Bodega' :
              selectedDeliveryStatus
            }
            onChange={(val) => {
              if (val === 'Estado Entrega: Todos' || !val) setSelectedDeliveryStatus('all');
              else if (val === 'Por Despachar') setSelectedDeliveryStatus('pendiente');
              else if (val === 'En Tránsito') setSelectedDeliveryStatus('en_transito');
              else if (val === 'Entregado en Bodega') setSelectedDeliveryStatus('entregado');
              else setSelectedDeliveryStatus(val);
            }}
            options={[
              'Estado Entrega: Todos',
              'Por Despachar',
              'En Tránsito',
              'Entregado en Bodega',
            ]}
            placeholder="Estado Entrega..."
            
            allowCustomText={false}
            inputClassName="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-700 text-xs focus:outline-hidden"
          />
        </div>
      </div>

      {/* 3. RESUMEN FINANCIERO Y KPIs OPERATIVOS */}
      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-slate-500">Registros: <strong className="text-slate-800">{viewMode === 'po' ? filteredList.length : detailedItemRows.length}</strong></span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-500">Total Comprado: <strong className="text-slate-900 font-mono">{formatCOP(totalFilteredGrossCOP)}</strong></span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-500">Total Pagado: <strong className="text-emerald-700 font-mono">{formatCOP(totalFilteredPaidCOP)}</strong></span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-500">Saldo Cartera (Neto): <strong className="text-rose-600 font-mono">{formatCOP(Math.max(0, totalFilteredCOP - totalFilteredPaidCOP))}</strong></span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-500">OTIF: <strong className="text-[#003650] font-mono">{otifStats.pct !== null ? `${otifStats.pct}%` : 'N/D'}</strong></span>
          <span className="text-slate-300">•</span>
          <span className="text-slate-500">Ahorro Consolidado: <strong className="text-emerald-700 font-mono">{formatCOP(totalSavingsCOP)}</strong></span>
        </div>
        <button
          type="button"
          onClick={() => setOnlyBlockedOrOverdue((prev) => !prev)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-all ${
            onlyBlockedOrOverdue
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
          }`}
        >
          Órdenes Vencidas / Bloqueadas: {blockedOrOverdueCount}
        </button>
      </div>

      {/* 4. TABLA CONSOLIDADA */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5">
        {viewMode === 'po' ? (
        <LightTable
          data={filteredList}
          keyExtractor={(po) => po.id}
          onRowClick={(po) => onSelectPo(po)}
          columns={[
            {
              key: 'week',
              header: 'Semana / Fecha',
              render: (po) => {
                const d = new Date(po.date);
                const start = new Date(d.getFullYear(), 0, 1);
                const weekNum = po.weekOfYear || Math.ceil((((d.getTime() - start.getTime()) / 86400000) + start.getDay() + 1) / 7);
                return (
                  <div>
                    <span className="px-1.5 py-0.5 rounded bg-sky-100 text-[#003650] font-mono font-bold text-[10px]">
                      Sem {weekNum}
                    </span>
                    <div className="text-[11px] text-slate-400 mt-0.5 font-mono">{po.date}</div>
                  </div>
                );
              },
            },
            {
              key: 'orderAndSolped',
              header: 'N° OC & # SOLPED',
              render: (po) => {
                const compCode = (po as any).comparativeCode;
                const linkedComp = compCode ? comparatives.find((c) => c.code === compCode) : undefined;
                const savingsPct =
                  linkedComp && Number(linkedComp.baseBudgetCOP) > 0 && Number(linkedComp.bestOfferCOP) > 0
                    ? Math.round(((Number(linkedComp.baseBudgetCOP) - Number(linkedComp.bestOfferCOP)) / Number(linkedComp.baseBudgetCOP)) * 100)
                    : null;
                return (
                  <div className="space-y-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPo(po);
                      }}
                      className="font-bold text-xs text-[#003650] hover:underline font-mono cursor-pointer block"
                    >
                      {po.orderNumber}
                    </button>
                    {po.solpedNumber ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigateWithContext('compras', 'view_requisition', { solpedNumber: po.solpedNumber });
                        }}
                        className="text-[11px] text-[#00668F] hover:underline font-mono cursor-pointer block"
                      >
                        # SOLPED: {po.solpedNumber}
                      </button>
                    ) : (
                      <div className="text-[11px] text-slate-400 font-mono">Sin SOLPED</div>
                    )}
                    {compCode && (
                      <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-mono text-[10px] font-bold">
                        {compCode}{savingsPct !== null ? ` (${savingsPct >= 0 ? `-${savingsPct}%` : `+${Math.abs(savingsPct)}%`})` : ''}
                      </span>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'supplier',
              header: 'Proveedor & NIT',
              render: (po) => (
                <div>
                  <div className="font-bold text-xs text-slate-900 line-clamp-1">{po.supplierName}</div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    NIT: {po.supplierTaxId || 'Identificado'}
                  </div>
                </div>
              ),
            },
            {
              key: 'projectAndRequester',
              header: 'Proyecto & Solicitante',
              render: (po) => (
                <div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigateWithContext(po.projectId ? 'proyectos' : 'cost_centers', 'view', {
                        projectId: po.projectId,
                        projectCode: po.projectCode,
                      });
                    }}
                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-sky-100 text-slate-800 hover:text-[#003650] font-bold text-[10px] font-mono cursor-pointer"
                  >
                    {po.projectCode || 'General'}
                  </button>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate max-w-[150px]">
                    {po.requesterName || 'Sin asignar'}
                  </div>
                </div>
              ),
            },
            {
              key: 'concepts',
              header: 'Insumos / Rubro',
              render: (po) => (
                <div className="text-xs">
                  <div className="font-semibold text-slate-800 line-clamp-1">
                    {po.items?.[0]?.name || po.notes || 'Insumo de compra'}
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase font-semibold">
                    {po.items && po.items.length > 1 ? `+${po.items.length - 1} ítems más` : '1 ítem'}
                  </div>
                </div>
              ),
            },
            {
              key: 'amount',
              header: 'Valor Total COP',
              align: 'right',
              render: (po) => {
                const grossWithIvaCOP = getPoGrossWithIvaCOP(po);
                const netTotalCOP = po.totalAmountCOP || 0;
                const hasAdj =
                  Number((po as any).discountCOP) > 0 ||
                  Number((po as any).retentionCOP) > 0 ||
                  grossWithIvaCOP !== netTotalCOP;
                return (
                  <div className="text-right">
                    <div className="font-mono text-xs font-black text-slate-900">
                      {formatCOP(grossWithIvaCOP)}
                    </div>
                    {hasAdj && (
                      <div className="font-mono text-[10px] font-bold text-[#003650]">
                        Neto a Pagar: {formatCOP(netTotalCOP)}
                      </div>
                    )}
                    <div className="font-mono text-[10px] text-slate-400">
                      ≈ {formatUSD(po.totalAmountUSD || netTotalCOP / currentTrm)} USD
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'paymentStatus',
              header: 'Estado de Pago (3-Way)',
              align: 'center',
              render: (po) => {
                const matchLabel = getThreeWayMatchLabel(po);
                const badgeClass =
                  matchLabel === 'Pagado'
                    ? 'bg-emerald-100 text-emerald-900'
                    : matchLabel === 'Listo para Pago'
                    ? 'bg-sky-100 text-sky-900'
                    : 'bg-amber-100 text-amber-900';
                return (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${badgeClass}`}>
                    {matchLabel}
                  </span>
                );
              },
            },
            {
              key: 'deliveryStatus',
              header: 'Entrega en Almacén',
              align: 'center',
              render: (po) => {
                const { pct, promisedDate, isOverdue } = getPoDeliveryProgress(po);
                const label = pct === 100 ? '100% Recibido' : pct > 0 ? `${pct}% Parcial` : '0% En Tránsito';
                const barColor = pct === 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-amber-500' : 'bg-slate-300';
                return (
                  <div className="w-28 mx-auto text-left">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-700 mb-0.5">
                      <span>{label}</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div className={`h-full ${barColor}`} style={{ width: `${pct}%` }} />
                    </div>
                    {promisedDate && (
                      <div className={`text-[9px] font-mono mt-0.5 ${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-400'}`}>
                        Prom: {promisedDate}
                      </div>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'actions',
              header: 'Acción',
              align: 'right',
              render: (po) => (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPo(po);
                  }}
                  className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                  title="Ver detalle"
                >
                  <Eye size={13} />
                </button>
              ),
            },
          ]}
        />
        ) : (
        <LightTable
          data={detailedItemRows}
          keyExtractor={(r) => r.rowId}
          onRowClick={(r) => onSelectPo(r.po)}
          columns={[
            {
              key: 'oc',
              header: 'N° OC / Proyecto',
              render: (r) => (
                <div>
                  <div className="font-bold text-xs text-[#003650] font-mono">{r.po.orderNumber}</div>
                  <div className="text-[10px] text-slate-500 font-mono">{r.po.projectCode || 'General'}</div>
                </div>
              ),
            },
            {
              key: 'sku',
              header: 'SKU / Descripción',
              render: (r) => (
                <div>
                  <div className="font-mono text-[10px] text-slate-500">{r.item.sku || r.item.productId || 'S/N'}</div>
                  <div className="font-semibold text-xs text-slate-900 line-clamp-1">{r.item.name}</div>
                </div>
              ),
            },
            {
              key: 'um',
              header: 'UM',
              align: 'center',
              render: (r) => <span className="font-mono text-xs text-slate-700">{r.item.unit || 'UND'}</span>,
            },
            {
              key: 'qty',
              header: 'Pedida / Recibida / Pend.',
              align: 'center',
              render: (r) => (
                <div className="font-mono text-xs">
                  <span className="font-bold text-slate-900">{r.ordered}</span>
                  <span className="text-slate-400"> / </span>
                  <span className="font-bold text-emerald-700">{r.received}</span>
                  <span className="text-slate-400"> / </span>
                  <span className={r.pending > 0 ? 'font-bold text-amber-700' : 'text-slate-400'}>{r.pending}</span>
                </div>
              ),
            },
            {
              key: 'price',
              header: 'Precio Unit. / IVA',
              align: 'right',
              render: (r) => (
                <div className="text-right font-mono">
                  <div className="text-xs font-bold text-slate-800">{formatCOP(r.unitPrice)}</div>
                  <div className="text-[10px] text-slate-400">IVA {r.ivaRate}%</div>
                </div>
              ),
            },
            {
              key: 'total',
              header: 'Total Línea',
              align: 'right',
              render: (r) => {
                const hasAdj = Number((r.po as any).discountCOP) > 0 || Number((r.po as any).retentionCOP) > 0;
                return (
                  <div className="text-right">
                    <div className="font-mono text-xs font-black text-slate-900">{formatCOP(r.lineTotal)}</div>
                    {r.lineDiscount > 0 && (
                      <div className="text-[10px] text-amber-700 font-mono">
                        Dcto: -{formatCOP(r.lineDiscount)}
                      </div>
                    )}
                    {hasAdj && (
                      <div className="text-[10px] text-slate-500 font-mono">
                        Neto OC (con Dcto/Ret): {formatCOP(r.po.totalAmountCOP || 0)}
                      </div>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'quality',
              header: 'Mill Test / Calidad',
              align: 'center',
              render: (r) => (
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  r.po.qualityCertificateRequired
                    ? r.po.qualityCertificateAttached
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600'
                }`}>
                  <ShieldCheck size={11} />
                  {r.po.qualityCertificateRequired
                    ? r.po.qualityCertificateAttached
                      ? 'Adjunto'
                      : 'Pendiente'
                    : 'N/A'}
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'Acción',
              align: 'right',
              render: (r) => (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPo(r.po);
                  }}
                  className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                  title="Ver detalle de OC"
                >
                  <Eye size={13} />
                </button>
              ),
            },
          ]}
        />
        )}
      </div>
    </div>
  );
};
