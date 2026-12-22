import React, { useState, useEffect } from 'react';
import {
  X,
  Package,
  FileText,
  DollarSign,
  Truck,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Download,
  Upload,
  RotateCcw,
  Plus,
  Send,
  Building2,
  FileCheck,
  Receipt,
  Scale,
  ArrowRight,
  Printer,
  History,
} from 'lucide-react';
import { PurchaseOrder, Partner, Project } from '../../../types';
import type { DueDiligenceRecord } from '../../../types/compliance';
import { subscribeComplianceDueDiligenceShared } from '../../../core/storage/slices/cloudGranularSync';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP, formatUSD } from '../../../core/services/trmService';
import { openPurchaseOrderSupplierPdf } from '../../../core/services/purchaseOrderPdfService';
import { PoDetailFinancesTab } from './PoDetailFinancesTab';
import { PoDetailLogisticsTab } from './PoDetailLogisticsTab';
import { PoDetailReceiptsTab } from './PoDetailReceiptsTab';
import { PoDetailReturnNoteModal } from './PoDetailReturnNoteModal';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';

interface Props {
  po: PurchaseOrder;
  project?: Project;
  supplier?: Partner;
  currentTrm: number;
  onClose: () => void;
  onUpdatePo: (updatedFields: Partial<PurchaseOrder>) => void;
}

export const PurchaseOrderDetailDrawer: React.FC<Props> = ({
  po,
  project,
  supplier,
  currentTrm,
  onClose,
  onUpdatePo,
}) => {
  const { notify, navigateWithContext, approvePurchaseOrderGM, currentUser } = useErp();
  const [activeTab, setActiveTab] = useState<'items' | 'receipts' | 'finances' | 'logistics' | 'audit'>('items');
  const [dueDiligenceRecords, setDueDiligenceRecords] = useState<DueDiligenceRecord[]>([]);

  useEffect(() => {
    const unsub = subscribeComplianceDueDiligenceShared(setDueDiligenceRecords);
    return () => unsub();
  }, []);

  // Estado local para enmienda
  const [isAddingAmendment, setIsAddingAmendment] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [amendmentChanges, setAmendmentChanges] = useState('');
  const [amendItems, setAmendItems] = useState<{ name: string; qty: number; unitPriceCOP: number }[]>([]);
  const [amendArrivalDate, setAmendArrivalDate] = useState<string>(po.estimatedArrivalDate || '');

  // Estado local para anticipo
  const [advancePercent, setAdvancePercent] = useState<number>(po.advancePaymentPercentage || 0);
  const [advanceProofFile, setAdvanceProofFile] = useState<string>(po.advancePaymentProofUrl || '');

  // Estado local para factura fiscal y 3-way match
  const [fiscalInvoiceNum, setFiscalInvoiceNum] = useState<string>(po.fiscalInvoiceNumber || '');
  const [fiscalInvoiceNit, setFiscalInvoiceNit] = useState<string>(po.fiscalInvoiceNit || supplier?.taxId || '');
  const [fiscalInvoiceDate, setFiscalInvoiceDate] = useState<string>((po as any).fiscalInvoiceDate || '');
  const [invoicedQty, setInvoicedQty] = useState<number>(Number((po as any).invoicedQty || 0));

  // Estado local para no conformidad / nota de devolución
  const [nonConformingQty, setNonConformingQty] = useState<number>(po.nonConformingReceivedQty || 0);
  const [nonConformingReason, setNonConformingReason] = useState<string>(po.nonConformingReason || '');
  const [showReturnNoteModal, setShowReturnNoteModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);

  // Estado local para logística
  const [carrier, setCarrier] = useState<string>((po as any).carrier || po.carrierName || (po as any).transportCompany || 'Envía Colvanes');
  useEffect(() => {
    setCarrier((po as any).carrier || po.carrierName || (po as any).transportCompany || 'Envía Colvanes');
  }, [po.id, (po as any).carrier, po.carrierName]);

  const computedTotalCOP = (() => {
    const subtotalBruto = po.items.reduce(
      (acc, it) => acc + Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0)),
      0
    );
    const discountCOP = Number((po as any).discountAmount || 0);
    const retentionCOP = Number((po as any).retentionAmount || 0);
    const hasIvaFlag = (po as any).hasIva !== false;
    const ivaRateVal = Number((po as any).ivaRate ?? 19);
    const discountFactor = subtotalBruto > 0 ? Math.max(0, subtotalBruto - discountCOP) / subtotalBruto : 1;
    const ivaCOP = Math.round(po.items.reduce((acc, it) => {
      const lineSub = Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0));
      const rate = (it as any).ivaRate !== undefined ? Number((it as any).ivaRate) : hasIvaFlag ? ivaRateVal : 0;
      return acc + (lineSub * discountFactor * rate) / 100;
    }, 0));
    return Math.round(subtotalBruto - discountCOP + ivaCOP - retentionCOP);
  })();
  const [tracking, setTracking] = useState<string>(po.trackingNumber || '');
  const [certNumber, setCertNumber] = useState<string>(po.qualityCertificateNumber || '');
  const [certUrl, setCertUrl] = useState<string>(po.qualityCertificateUrl || '');

  // Cálculos de items y cantidades
  const totalOrderedQty = po.items.reduce((acc, it) => acc + (it.orderedQty || it.qty || 0), 0);
  const totalReceivedQty = po.items.reduce((acc, it) => acc + (it.receivedQty || 0), 0);
  const totalConformingQty = po.conformingReceivedQty ?? totalReceivedQty;

  // Cruce de 3 Vías (Three-Way Match)
  // Regla: Cantidad Ordenada >= Cantidad Recibida Conforme == Cantidad Facturada
  const isInvoiceEntered = Boolean(fiscalInvoiceNum.trim());
  const isReceivedFullOrPartial = totalReceivedQty > 0;
  const isMatchOk = isInvoiceEntered && isReceivedFullOrPartial && totalConformingQty > 0;

  // Impacto cambiario TRM
  const projectBudgetTrm = po.budgetProjectTrm || 4000;
  const trmDiffPercent = Number((((currentTrm - projectBudgetTrm) / projectBudgetTrm) * 100).toFixed(1));
  const hasExchangeAlert = po.currency === 'USD' && trmDiffPercent > 5;

  const handleSaveAmendment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amendmentReason.trim() || !amendmentChanges.trim()) return;

    for (let i = 0; i < po.items.length; i++) {
      const minRec = po.items[i]?.receivedQty || 0;
      const editedQty = Number(amendItems[i]?.qty || 0);
      if (editedQty < minRec) {
        notify('urgent', 'Cantidad Inválida', `La cantidad de "${po.items[i].name}" no puede ser menor a lo ya recibido (${minRec}).`);
        return;
      }
    }

    const currentAmendments = po.amendments || [];
    const revLabel = `Rev. ${currentAmendments.length + 1}`;
    const updatedItems = po.items.map((it, idx) => {
      const edited = amendItems[idx];
      if (!edited) return it;
      const qty = Math.max(1, Number(edited.qty) || 1);
      const unitPriceCOP = Math.max(0, Number(edited.unitPriceCOP) || 0);
      return {
        ...it,
        qty,
        orderedQty: qty,
        unitPriceCOP,
        subtotalCOP: Math.round(qty * unitPriceCOP),
      };
    });
    const prevSub = po.items.reduce((acc, it) => acc + Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0)), 0);
    const prevDisc = Number((po as any).discountAmount || 0);
    const prevRet = Number((po as any).retentionAmount || 0);
    const newSub = updatedItems.reduce((acc, it) => acc + Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0)), 0);

    const discPct = Number((po as any).discountPercent || 0);
    const isDiscPct = (po as any).discountMode === 'percent' || (po as any).discountType === '%' || discPct > 0;
    const newDiscountCOP = isDiscPct && discPct > 0
      ? Math.round(newSub * (discPct / 100))
      : prevSub > 0 && prevDisc > 0 && prevDisc < prevSub
      ? Math.round(newSub * (prevDisc / prevSub))
      : prevDisc;

    const prevBase = Math.max(0, prevSub - prevDisc);
    const newBase = Math.max(0, newSub - newDiscountCOP);
    const retPct = Number((po as any).retentionPercent || 0);
    const isRetPct = (po as any).retentionMode === 'percent' || (po as any).retentionType === '%' || retPct > 0;
    const newRetentionCOP = isRetPct && retPct > 0
      ? Math.round(newBase * (retPct / 100))
      : prevBase > 0 && prevRet > 0 && prevRet < prevBase
      ? Math.round(newBase * (prevRet / prevBase))
      : prevRet;

    const hasIvaFlag = (po as any).hasIva !== false;
    const ivaRateVal = Number((po as any).ivaRate ?? 19);
    const newIva = Math.round(
      updatedItems.reduce((acc, it) => {
        const lineSub = Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0));
        const rate = (it as any).ivaRate !== undefined ? Number((it as any).ivaRate) : hasIvaFlag ? ivaRateVal : 0;
        return acc + (lineSub * rate) / 100;
      }, 0)
    );
    const newTotalCOP = Math.round(newSub - newDiscountCOP + newIva - newRetentionCOP);
    const prevTotalCOP = computedTotalCOP || po.totalAmountCOP || 0;

    const newAmendment = {
      id: `${revLabel}-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      user: 'Coordinador de Compras',
      reason: amendmentReason.trim(),
      changes: `[${revLabel}] ${amendmentChanges.trim()}`,
    };

    onUpdatePo({
      amendments: [newAmendment, ...currentAmendments],
      items: updatedItems,
      totalAmountCOP: newTotalCOP,
      ...({
        discountAmount: newDiscountCOP,
        retentionAmount: newRetentionCOP,
        ivaAmount: newIva,
      } as any),
      ...(amendArrivalDate ? { estimatedArrivalDate: amendArrivalDate } : {}),
      ...(newTotalCOP > prevTotalCOP ? { status: 'pending_gm_approval', gmApproved: false } : {}),
    });

    setAmendmentReason('');
    setAmendmentChanges('');
    setIsAddingAmendment(false);
    notify('success', `Enmienda ${revLabel} Guardada`, 'La Orden de Compra y su total han sido actualizados.');
  };

  const handleSaveAdvancePayment = () => {
    const totalCOP = po.totalAmountCOP || (po.totalAmountUSD * currentTrm);
    const amountCOP = Math.round((totalCOP * advancePercent) / 100);

    onUpdatePo({
      advancePaymentPercentage: advancePercent,
      advancePaymentAmountCOP: amountCOP,
      advancePaymentProofUrl: advanceProofFile || 'Comprobante-Egreso-Anticipo.pdf',
      paymentStatus: 'advance_paid',
    });
  };

  const handleAuthorizeThreeWayMatch = () => {
    if (invoicedQty > totalConformingQty) {
      notify(
        'urgent',
        'Desviación en Cruce de 3 Vías',
        `La cantidad facturada (${invoicedQty}) supera la cantidad recibida conforme (${totalConformingQty}).`
      );
      return;
    }
    if (!isMatchOk) {
      notify('urgent', 'Cruce de 3 Vías', 'No se cumplen los requisitos: Se requiere factura fiscal, material recibido y certificado técnico.');
      return;
    }

    onUpdatePo({
      threeWayMatchStatus: 'matched',
      threeWayMatchApprovedAt: new Date().toISOString(),
      threeWayMatchApprovedBy: 'Dirección Administrativa y Contable',
      paymentStatus: 'authorized_for_payment',
      fiscalInvoiceNumber: fiscalInvoiceNum,
      fiscalInvoiceNit: fiscalInvoiceNit,
      ...({ fiscalInvoiceDate, invoicedQty } as any),
    });
  };

  const handleSaveLogistics = () => {
    onUpdatePo({
      carrierName: carrier,
      ...(carrier ? ({ carrier } as any) : {}),
      trackingNumber: tracking,
      trackingUrl: tracking ? `https://rastreo.coordinadora.com/tracking?guia=${tracking}` : '',
      qualityCertificateNumber: certNumber,
      qualityCertificateUrl: certUrl,
      qualityCertificateAttached: Boolean(certUrl || certNumber),
    });
  };

  const handleSaveNonConformity = () => {
    const returnNumber = `DEV-PROV-${Date.now().toString().slice(-5)}`;
    onUpdatePo({
      nonConformingReceivedQty: nonConformingQty,
      nonConformingReason: nonConformingReason,
      returnNoteNumber: returnNumber,
    });
    setShowReturnNoteModal(true);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-[95vw] max-w-6xl max-h-[94vh] bg-white shadow-2xl flex flex-col overflow-hidden rounded-2xl border border-slate-200">
        
        {/* ENCABEZADO DEL PANEL DE DETALLE */}
        <div className="p-4 sm:p-5 bg-[#003650] text-white flex items-start justify-between relative shrink-0">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-md bg-white/20 text-white tracking-wider">
                {po.orderNumber}
              </span>
              {Array.isArray((po as any).amendments) && (po as any).amendments.length > 0 && (
                <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 border border-amber-300/30">
                  Rev. {(po as any).amendments.length}
                </span>
              )}
              {po.solpedNumber && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigateWithContext('compras', 'open_requisition', {
                      reqNumber: po.solpedNumber,
                      requisitionId: po.originRequisitionId,
                    });
                  }}
                  className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-sky-400/20 hover:bg-sky-400/40 text-sky-200 border border-sky-300/30 cursor-pointer transition-colors"
                  title="Ir a la SOLPED origen"
                >
                  # SOLPED: {po.solpedNumber}
                </button>
              )}
              {(po as any).comparativeCode && (
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                  Cuadro Comparativo: {(po as any).comparativeCode}
                </span>
              )}
              {po.projectCode ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigateWithContext('proyectos', 'view_project', { 
                        projectId: po.projectId, 
                        tab: 'costs',
                        itemCode: po.itemCode,
                      });
                    }}
                    className="text-xs px-2.5 py-0.5 rounded-md bg-sky-500/30 hover:bg-sky-500/50 text-white font-bold flex items-center gap-1 transition-all cursor-pointer border border-sky-400/40"
                    title={po.itemCode ? `Ver en Matriz de Costos (${po.itemCode})` : "Ver en Matriz de Costos del Proyecto"}
                  >
                    <span>Proyecto: {po.projectCode}</span>
                    <ArrowRight size={12} />
                  </button>
                  {po.itemCode && (
                    <span className="text-xs px-2 py-0.5 rounded-md bg-white/20 text-white font-mono font-bold">
                      {po.itemCode}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs px-2.5 py-0.5 rounded-md bg-white/10 text-slate-200 truncate">
                  Gasto General / Oficina
                </span>
              )}
              {po.requesterName && (
                <span className="text-xs px-2 py-0.5 rounded-md bg-white/10 text-slate-200 truncate">
                  Solicitante: {po.requesterName}
                </span>
              )}
              {po.supplierHomologated ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                  <ShieldCheck size={12} /> Proveedor Homologado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-500/30 text-amber-200 border border-amber-400/30">
                  <AlertTriangle size={12} /> Proveedor No Homologado
                </span>
              )}
              {(po as any).gmApproved || po.status === 'ordered' || po.status === 'received' ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                  ✓ Aprobada GM
                </span>
              ) : po.status === 'pending_gm_approval' ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-500/30 text-amber-200 border border-amber-400/30">
                  Pendiente Firma GM
                </span>
              ) : null}
              {po.isFastTrackEmergency && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-orange-500 text-white animate-pulse">
                  Canal Rápido de Emergencia en Obra
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold truncate text-white">
              {po.supplierName}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Emisión: {po.date} • Moneda: {po.currency} • Total COP: {formatCOP(computedTotalCOP || po.totalAmountCOP || 0)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!po.gmApproved && (
              <button
                type="button"
                onClick={() => {
                  try {
                    onUpdatePo({
                      status: 'ordered',
                      gmApproved: true,
                      gmApprovedBy: currentUser?.name || 'Gerencia General',
                      gmApprovedAt: new Date().toISOString(),
                    } as any);
                    notify('success', 'Visto Bueno GM Registrado', `La orden ${po.orderNumber} fue aprobada por Gerencia.`);
                  } catch (err: any) {
                    notify('urgent', 'Error al aprobar OC', err?.message || 'No se pudo registrar el Visto Bueno GM.');
                  }
                }}
                disabled={
                  !currentUser ||
                  (currentUser.role !== 'gerente_general' && currentUser.role !== 'admin_sistemas')
                }
                className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-slate-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
                title="Autorizar orden de compra con visto bueno de Gerencia General"
              >
                <ShieldCheck size={14} />
                <span>Visto Bueno GM</span>
              </button>
            )}
            <button
              onClick={onClose}
              type="button"
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              title="Cerrar Panel"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ALERTA CAMBIARIA TRM (SI APLICA) */}
        {hasExchangeAlert && (
          <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-xs text-amber-900 shrink-0">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-600 shrink-0" />
              <span>
                <strong>⚠️ Alerta Cambiaria:</strong> Sobrecosto estimado del <strong>+{trmDiffPercent}%</strong> respecto a la TRM presupuestada del proyecto (${projectBudgetTrm.toLocaleString()} vs actual ${currentTrm.toLocaleString()}).
              </span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-950 uppercase tracking-wide">
              Riesgo TRM
            </span>
          </div>
        )}

        {/* BARRA DE PESTAÑAS (SIN RECORTE HORIZONTAL) */}
        <div className="flex flex-wrap items-center gap-1.5 px-4 pt-3 pb-2 border-b border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('items')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'items'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Package size={14} />
            Artículos y Precios ({po.items.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('receipts')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'receipts'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <CheckCircle2 size={14} />
            Entregas y No Conformidades
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('finances')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'finances'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <DollarSign size={14} />
            Anticipos y Cruce 3 Vías
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('logistics')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'logistics'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Truck size={14} />
            Calidad y Logística
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'audit'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <History size={14} />
            Log de Auditoría
          </button>
        </div>

        {/* CUERPO DEL PANEL CON SCROLL FLUIDO */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          
          {/* PESTAÑA 1: ARTÍCULOS Y PRECIOS */}
          {activeTab === 'items' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Insumos y Repuestos Ordenados</h3>
                  <p className="text-xs text-slate-500">Histórico de compras, verificación de precios y centro de costos</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAmendItems(
                      po.items.map((it) => ({
                        name: it.name,
                        qty: it.orderedQty || it.qty || 1,
                        unitPriceCOP: it.unitPriceCOP || 0,
                      }))
                    );
                    setAmendArrivalDate(po.estimatedArrivalDate || '');
                    setIsAddingAmendment(true);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus size={13} /> Registrar Enmienda
                </button>
              </div>

              {/* Formulario de Nueva Enmienda si está abierto */}
              {isAddingAmendment && (
                <form onSubmit={handleSaveAmendment} className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs animate-in fade-in duration-150">
                  <div className="font-bold text-amber-900 flex items-center gap-1.5">
                    <FileCheck size={14} /> Registrar Enmienda Formal a la Orden
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Motivo / Justificación *</label>
                    <input
                      type="text"
                      required
                      value={amendmentReason}
                      onChange={(e) => setAmendmentReason(e.target.value)}
                      placeholder="Ej: Cambio de cantidad por ajuste en diseño mecánico o retraso del proveedor"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Descripción de Modificaciones *</label>
                    <textarea
                      required
                      rows={2}
                      value={amendmentChanges}
                      onChange={(e) => setAmendmentChanges(e.target.value)}
                      placeholder="Ej: Se incrementan 2 metros de cable portador tractor y se amplía fecha de entrega"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-amber-900 mb-1">Fecha Prometida de Entrega</label>
                    <input
                      type="date"
                      value={amendArrivalDate}
                      onChange={(e) => setAmendArrivalDate(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-amber-300 bg-white font-mono"
                    />
                  </div>
                  {amendItems.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-white overflow-hidden">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-[#0B1E38] text-white">
                          <tr>
                            <th className="p-2">Ítem</th>
                            <th className="p-2 w-24 text-right whitespace-nowrap">Cantidad</th>
                            <th className="p-2 w-40 text-right whitespace-nowrap">Precio Unit. (COP)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-amber-100">
                          {amendItems.map((ait, idx) => (
                            <tr key={idx}>
                              <td className="p-2 font-medium text-slate-800">{ait.name}</td>
                              <td className="p-1.5">
                                <input
                                  type="number"
                                  min={po.items[idx]?.receivedQty || 1}
                                  value={ait.qty || ''}
                                  onChange={(e) => {
                                    const next = [...amendItems];
                                    next[idx] = { ...next[idx], qty: Number(e.target.value) || 1 };
                                    setAmendItems(next);
                                  }}
                                  className="w-full px-2 py-1 rounded border border-amber-200 text-right font-mono"
                                />
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={ait.unitPriceCOP || ''}
                                  onChange={(e) => {
                                    const next = [...amendItems];
                                    next[idx] = { ...next[idx], unitPriceCOP: Number(e.target.value) || 0 };
                                    setAmendItems(next);
                                  }}
                                  className="w-full px-2 py-1 rounded border border-amber-200 text-right font-mono"
                                />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingAmendment(false)}
                      className="px-3 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded-lg bg-[#003650] text-white font-bold"
                    >
                      Guardar Enmienda
                    </button>
                  </div>
                </form>
              )}

              {/* Tabla contenida de artículos */}
              <div className="w-full overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-2.5">Código / Insumo</th>
                      <th className="p-2.5 text-center">Cant. Requerida</th>
                      <th className="p-2.5 text-center">Cant. Recibida</th>
                      <th className="p-2.5 text-right">Precio Unitario</th>
                      <th className="p-2.5 text-right">Subtotal COP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    {po.items.map((it, idx) => {
                      const isInflated = it.priceInflationWarning || (it.priceInflationPercent && it.priceInflationPercent > 25);
                      return (
                        <tr key={it.productId || it.sku || idx} className="hover:bg-slate-50/70">
                          <td className="p-2.5">
                            <div className="font-mono font-bold text-slate-900">{it.sku}</div>
                            <div className="text-slate-600 line-clamp-1">{it.name}</div>
                            {it.historicalPriceCOP && (
                              <div className="text-[10px] text-slate-400">
                                Promedio 12 meses: {formatCOP(it.historicalPriceCOP)}
                              </div>
                            )}
                          </td>
                          <td className="p-2.5 text-center font-bold">
                            {it.orderedQty || it.qty} {it.sku.includes('ROP') ? 'm' : 'und'}
                          </td>
                          <td className="p-2.5 text-center font-bold">
                            <span className={it.receivedQty >= (it.orderedQty || it.qty) ? 'text-emerald-600' : 'text-amber-600'}>
                              {it.receivedQty || 0}
                            </span>
                          </td>
                          <td className="p-2.5 text-right font-mono">
                            {formatCOP(it.unitPriceCOP)}
                            {isInflated && (
                              <span className="block text-[10px] text-amber-700 font-bold">
                                ⚠️ +{it.priceInflationPercent}% vs histórico
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold">
                            {formatCOP(it.subtotalCOP || (it.unitPriceCOP * (it.orderedQty || it.qty)))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Historial de Enmiendas previas si existen */}
              {po.amendments && po.amendments.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText size={13} /> Historial de Enmiendas Registradas
                  </h4>
                  <div className="space-y-1.5">
                    {po.amendments.map((am) => (
                      <div key={am.id} className="p-2 rounded-lg bg-white border border-slate-200 text-xs">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                          <span>{am.date} • {am.user}</span>
                          <span className="font-mono text-[#00668F]">{String(am.id).replace(/-\d{10,}$/, '')}</span>
                        </div>
                        <div className="font-semibold text-slate-800 mt-0.5">{am.reason}</div>
                        <div className="text-slate-600 text-[11px] mt-0.5">{am.changes}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* DESGLOSE TRIBUTARIO COMPLETO */}
              {(() => {
                const subtotalBruto = po.items.reduce(
                  (acc, it) => acc + Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0)),
                  0
                );
                const discountCOP = Number((po as any).discountAmount || 0);
                const retentionCOP = Number((po as any).retentionAmount || 0);
                const hasIvaFlag = (po as any).hasIva !== false;
                const ivaRateVal = Number((po as any).ivaRate ?? 19);
                const discountFactor = subtotalBruto > 0 ? Math.max(0, subtotalBruto - discountCOP) / subtotalBruto : 1;
                const ivaCOP = Math.round(po.items.reduce((acc, it) => {
                  const lineSub = Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0));
                  const rate =
                    (it as any).ivaRate !== undefined
                      ? Number((it as any).ivaRate)
                      : hasIvaFlag
                      ? ivaRateVal
                      : 0;
                  return acc + (lineSub * discountFactor * rate) / 100;
                }, 0));
                const computedTotalCOP = Math.round(subtotalBruto - discountCOP + ivaCOP - retentionCOP);
                return (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex justify-between text-slate-600">
                      <span>Subtotal Bruto</span>
                      <span className="font-mono font-semibold text-slate-800">{formatCOP(subtotalBruto)}</span>
                    </div>
                    {discountCOP > 0 && (
                      <div className="flex justify-between text-rose-600">
                        <span>(-) Descuentos</span>
                        <span className="font-mono font-semibold">- {formatCOP(discountCOP)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>(+) Total IVA {hasIvaFlag ? `(${ivaRateVal}%)` : '(Exento)'}</span>
                      <span className="font-mono font-semibold text-slate-800">{formatCOP(ivaCOP)}</span>
                    </div>
                    {retentionCOP > 0 && (
                      <div className="flex justify-between text-amber-700">
                        <span>(-) Retenciones estimadas</span>
                        <span className="font-mono font-semibold">- {formatCOP(retentionCOP)}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#003650]">
                      <span>Total Oficial OC</span>
                      <span className="font-mono">{formatCOP(computedTotalCOP || po.totalAmountCOP || 0)}</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* PESTAÑA 2: ENTREGAS Y NO CONFORMIDADES */}
          {activeTab === 'receipts' && (
            <PoDetailReceiptsTab
              po={po}
              totalOrderedQty={totalOrderedQty}
              totalReceivedQty={totalReceivedQty}
              totalConformingQty={totalConformingQty}
              nonConformingQty={nonConformingQty}
              setNonConformingQty={setNonConformingQty}
              nonConformingReason={nonConformingReason}
              setNonConformingReason={setNonConformingReason}
              onSaveNonConformity={handleSaveNonConformity}
              onReceiveInWarehouse={() => {
                onClose();
                navigateWithContext('inventario', 'open_po_receipt', { poId: po.id, orderNumber: po.orderNumber });
              }}
              readOnly={true}
              onGoToInventory={() => {
                navigateWithContext('inventario', 'open_po_receipts', { poId: po.id, orderNumber: po.orderNumber });
                onClose();
              }}
              onRegisterPartialReceipt={(ea) => {
                const prevEas: any[] = (po as any).partialReceipts || [];
                const eaId = `EA-${new Date().getFullYear()}-${String(prevEas.length + 1).padStart(3, '0')}`;
                let remainingToDistribute = ea.qty;
                const updatedItems = po.items.map((it) => {
                  const ordered = it.orderedQty || it.qty || 0;
                  const already = it.receivedQty || 0;
                  const canTake = Math.max(0, ordered - already);
                  const add = Math.min(canTake, remainingToDistribute);
                  remainingToDistribute -= add;
                  return { ...it, receivedQty: already + add };
                });
                const newTotalReceived = updatedItems.reduce((acc, it) => acc + (it.receivedQty || 0), 0);
                onUpdatePo({
                  items: updatedItems,
                  physicalReceiptDone: newTotalReceived >= totalOrderedQty,
                  ...(newTotalReceived >= totalOrderedQty ? { status: 'received' as any } : {}),
                  ...({ partialReceipts: [{ id: eaId, ...ea }, ...prevEas] } as any),
                });
                notify('success', `Acta ${eaId} Registrada`, `Se ingresaron +${ea.qty} unidades con remisión ${ea.remision}.`);
              }}
            />
          )}

          {/* PESTAÑA 3: ANTICIPOS Y CRUCE DE 3 VÍAS */}
          {activeTab === 'finances' && (
            <PoDetailFinancesTab
              po={po}
              advancePercent={advancePercent}
              setAdvancePercent={setAdvancePercent}
              advanceProofFile={advanceProofFile}
              setAdvanceProofFile={setAdvanceProofFile}
              fiscalInvoiceNum={fiscalInvoiceNum}
              setFiscalInvoiceNum={setFiscalInvoiceNum}
              fiscalInvoiceNit={fiscalInvoiceNit}
              setFiscalInvoiceNit={setFiscalInvoiceNit}
              fiscalInvoiceDate={fiscalInvoiceDate}
              setFiscalInvoiceDate={setFiscalInvoiceDate}
              invoicedQty={invoicedQty}
              setInvoicedQty={setInvoicedQty}
              totalOrderedQty={totalOrderedQty}
              totalConformingQty={totalConformingQty}
              computedTotalCOP={computedTotalCOP}
              onUpdatePo={onUpdatePo}
              onSaveAdvancePayment={handleSaveAdvancePayment}
              onAuthorizeThreeWayMatch={handleAuthorizeThreeWayMatch}
              readOnly={true}
              onGoToPayables={() => {
                navigateWithContext('facturacion', 'open_payables', { poId: po.id, orderNumber: po.orderNumber });
                onClose();
              }}
            />
          )}

          {/* PESTAÑA 4: CALIDAD Y LOGÍSTICA */}
          {activeTab === 'logistics' && (
            <PoDetailLogisticsTab
              carrier={carrier}
              setCarrier={setCarrier}
              tracking={tracking}
              setTracking={setTracking}
              certNumber={certNumber}
              setCertNumber={setCertNumber}
              certUrl={certUrl}
              setCertUrl={setCertUrl}
              onSaveLogistics={handleSaveLogistics}
            />
          )}

          {/* PESTAÑA 5: LOG DE AUDITORÍA */}
          {activeTab === 'audit' && (
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <History size={14} className="text-[#00668F]" /> Línea de Tiempo y Auditoría de la Orden
              </h4>
              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-800">Creación / Emisión de Orden de Compra</div>
                    <div className="text-slate-500 text-[11px]">Responsable: {(po as any).requesterName || po.createdByUserId || 'Compras'}</div>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-[#00668F]">{po.date || (po as any).createdAt?.slice(0, 10) || '—'}</span>
                </div>
                {po.gmApproved && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-emerald-900">Aprobación Gerencial / Nivel de Firma</div>
                      <div className="text-emerald-700 text-[11px]">Orden autorizada para ejecución y despacho</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">Aprobada</span>
                  </div>
                )}
                {po.physicalReceiptDone && (
                  <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-sky-900">Recepción Física en Almacén</div>
                      <div className="text-sky-700 text-[11px]">Mercancía verificada en bodega</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-bold">Recibida</span>
                  </div>
                )}
                {po.paymentStatus === 'paid' && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-emerald-900">Pago Registrado en Tesorería</div>
                      <div className="text-emerald-700 text-[11px]">Estado de pago liquidado</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">Pagada</span>
                  </div>
                )}
                {(po.amendments || []).map((am) => (
                  <div key={am.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-amber-900">Enmienda: {am.reason}</div>
                      <div className="text-amber-700 text-[11px]">{am.changes} • Por {am.user}</div>
                    </div>
                    <span className="font-mono text-[11px] font-bold text-amber-800">{am.date}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* PIE DEL PANEL */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="text-xs text-slate-500">
            Última actualización: {po.date}
          </div>
          <div className="flex items-center gap-2">
            {totalConformingQty === 0 && po.paymentStatus !== 'paid' && (po.status as string) !== 'cancelled' && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Anular OC
              </button>
            )}
            <button
              type="button"
              onClick={() => openPurchaseOrderSupplierPdf(po, { nit: supplier?.taxId, address: supplier?.address })}
              className="px-4 py-2 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Printer size={14} /> PDF Oficial OC
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
            >
              Cerrar Detalle
            </button>
          </div>
        </div>

      </div>

      {showCancelModal && (
        <ConfirmDeleteModal
          isOpen={showCancelModal}
          title={`Anular Orden de Compra ${po.orderNumber}`}
          message="Esta acción anulará la Orden de Compra de forma permanente. Escribe BORRAR para confirmar."
          requireConfirmWord={true}
          onConfirm={() => {
            onUpdatePo({ status: 'cancelled' as any });
            notify('success', 'Orden Anulada', `La OC ${po.orderNumber} ha sido anulada.`);
            setShowCancelModal(false);
            onClose();
          }}
          onClose={() => setShowCancelModal(false)}
        />
      )}

      {/* MODAL NOTA DE DEVOLUCIÓN AL PROVEEDOR */}
      {showReturnNoteModal && (
        <PoDetailReturnNoteModal
          po={po}
          nonConformingQty={nonConformingQty}
          nonConformingReason={nonConformingReason}
          onClose={() => setShowReturnNoteModal(false)}
        />
      )}

    </div>
  );
};
