import React, { useEffect, useState } from 'react';
import {
  DollarSign,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Calendar,
  Building2,
  FileText,
  Search,
  Filter,
  Eye,
  Check,
  CreditCard,
  AlertCircle,
  TrendingDown,
  ArrowUpRight,
  Paperclip,
  ChevronDown,
  ChevronUp,
  History,
} from 'lucide-react';
import { PurchaseOrder, PurchaseOrderPaymentRecord, Partner, Project } from '../../../types';
import type { PaymentOrder } from '../../../types/accounting';
import { LightTable } from '../../../components/ui/LightTable';
import { formatCOP, formatUSD } from '../../../core/services/trmService';
import { validateThreeWayMatch } from '../../../core/services/inventoryCostEngine';
import { calculateColombianTaxesAndWithholdings } from '../../billing/services/dianTaxRulesEngine';
import {
  buildPayablesJournalLines,
  buildSodPaymentOrder,
  buildVendorRutFromPartner,
  computePayablesSummary,
} from './payablesHelpers';
import {
  loadPaymentOrders,
  postJournalEntryToCloud,
  savePaymentOrder,
} from '../../billing/services/accountingRepository';
import { useErp } from '../../../core/storage/erpStore';
import { PayablesRegisterPaymentModal } from './PayablesRegisterPaymentModal';

interface Props {
  purchaseOrders: PurchaseOrder[];
  partners: Partner[];
  projects: Project[];
  currentTrm: number;
  onSelectPo: (po: PurchaseOrder) => void;
  onUpdatePo: (poId: string, updates: Partial<PurchaseOrder>) => void;
  initialPoId?: string | null;
  onClearInitialPoId?: () => void;
}

export const ProcurementPayablesTab: React.FC<Props> = ({
  purchaseOrders,
  partners,
  projects,
  currentTrm,
  onSelectPo,
  onUpdatePo,
  initialPoId,
  onClearInitialPoId,
}) => {
  const { currentUser, notify } = useErp();
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!initialPoId) return;
    const found = purchaseOrders.find((p) => p.id === initialPoId || p.orderNumber === initialPoId);
    if (found) {
      setSearchTerm(found.orderNumber || '');
      onClearInitialPoId?.();
    }
  }, [initialPoId, purchaseOrders]);
  const [termFilter, setTermFilter] = useState<'all' | 'contado' | 'anticipo' | 'credito'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'overdue' | 'paid'>('all');
  const [payingPo, setPayingPo] = useState<PurchaseOrder | null>(null);
  const [paymentOrders, setPaymentOrders] = useState<PaymentOrder[]>([]);
  const [paymentAmountInput, setPaymentAmountInput] = useState<number>(0);
  const [paymentDateInput, setPaymentDateInput] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentMethodInput, setPaymentMethodInput] = useState<PurchaseOrderPaymentRecord['paymentMethod']>('Transferencia Bancaria');
  const [bankAccountInput, setBankAccountInput] = useState<string>('Bancolombia Cta. Cte.');
  const [referenceNumberInput, setReferenceNumberInput] = useState<string>('');
  const [supplierInvoiceInput, setSupplierInvoiceInput] = useState<string>('');
  const [showWithholdings, setShowWithholdings] = useState<boolean>(false);
  const [reteFuenteInput, setReteFuenteInput] = useState<number>(0);
  const [reteIcaInput, setReteIcaInput] = useState<number>(0);
  const [reteIvaInput, setReteIvaInput] = useState<number>(0);
  const [paymentNotesInput, setPaymentNotesInput] = useState<string>('');
  const [attachmentName, setAttachmentName] = useState<string>('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string>('');
  const [threeWayOverrideConfirmed, setThreeWayOverrideConfirmed] = useState<boolean>(false);

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  const { validPOs, totalDebtCOP, overduePOs, totalOverdueDebtCOP, dueSoonPOs, filteredList } =
    computePayablesSummary(purchaseOrders, statusFilter, termFilter, searchTerm, todayStr, now.getTime());

  const handleOpenPaymentModal = (po: PurchaseOrder) => {
    setPayingPo(po);
    const subtotalBruto = (po.items || []).reduce((acc: number, it: any) => acc + Number(it.orderedQty ?? it.qty ?? 0) * Number(it.unitPriceCOP ?? it.unitPrice ?? 0), 0) || (po as any).subtotalCOP || (po.totalAmountCOP || 0);
    const discountCOP = Number((po as any).discountAmount ?? (po as any).discountCOP ?? 0);
    const baseGravable = Math.max(0, subtotalBruto - discountCOP);
    const ivaCOP = Number((po as any).ivaAmount ?? (po as any).ivaCOP ?? Math.round(baseGravable * 0.19));
    const invoicedTotal = Math.round(baseGravable + ivaCOP);
    const advancePaidCOP = Number((po as any).advancePaidCOP || 0);
    const balance = Math.max(0, invoicedTotal - (po.paidAmountCOP || 0) - advancePaidCOP);
    setPaymentAmountInput(balance);
    setPaymentDateInput(new Date().toISOString().split('T')[0]);
    setPaymentMethodInput('Transferencia Bancaria');
    setBankAccountInput('Bancolombia Cta. Cte.');
    setReferenceNumberInput('');
    setSupplierInvoiceInput(po.fiscalInvoiceNumber || (po as any).invoiceNumber || '');

    const poRetTotal = Number((po as any).retentionAmount ?? (po as any).retentionCOP ?? 0);
    const vendorRut = buildVendorRutFromPartner(po, partners);
    const taxCalc = calculateColombianTaxesAndWithholdings(
      baseGravable,
      'compra_repuestos',
      vendorRut,
      true,
      { applyUvtThresholds: true }
    );
    setReteFuenteInput(poRetTotal > 0 ? poRetTotal : taxCalc.reteFuenteAmount);
    setReteIcaInput(poRetTotal > 0 ? 0 : taxCalc.reteIcaAmount);
    setReteIvaInput(poRetTotal > 0 ? 0 : taxCalc.reteIvaAmount);
    setShowWithholdings(poRetTotal > 0 || taxCalc.totalWithholdings > 0);
    setPaymentNotesInput('');
    setAttachmentName('');
    setAttachmentDataUrl('');
    setThreeWayOverrideConfirmed(false);
    void loadPaymentOrders().then(setPaymentOrders).catch((err) => console.warn('[Payables] Error cargando payment_orders:', err));
  };

  const threeWayMatchResult = React.useMemo(() => {
    if (!payingPo) return null;
    const itemReceipts = (payingPo.items || []).map((it: any) => ({
      sku: it.sku || it.productId || it.name,
      receivedQty:
        typeof it.receivedQty === 'number'
          ? it.receivedQty
          : payingPo.physicalReceiptDone || payingPo.deliveryStatus === 'entregado'
          ? Number(it.quantity) || 0
          : 0,
    }));
    return validateThreeWayMatch({
      po: payingPo,
      itemReceipts,
      invoiceNumber: supplierInvoiceInput,
      invoiceTotalCOP: paymentAmountInput,
    });
  }, [payingPo, supplierInvoiceInput, paymentAmountInput]);

  const activePoPaymentOrder = React.useMemo(() => {
    if (!payingPo) return null;
    return paymentOrders.find((o) => o.sourceId === payingPo.id && o.status !== 'anulada' && o.status !== 'rechazada') || null;
  }, [payingPo, paymentOrders]);

  const totalWithholdings = (reteFuenteInput || 0) + (reteIcaInput || 0) + (reteIvaInput || 0);
  const netPaidCOP = Math.max(0, (paymentAmountInput || 0) - totalWithholdings);

  const handleRequestSodPaymentOrder = async () => {
    if (!payingPo) return;
    const date = paymentDateInput || new Date().toISOString().split('T')[0];
    const order = buildSodPaymentOrder({
      po: payingPo,
      paymentAmountInput,
      date,
      reason: threeWayMatchResult?.reason,
      createdBy: currentUser.id,
    });
    await savePaymentOrder(order, currentUser.id);
    setPaymentOrders((prev) => [order, ...prev.filter((x) => x.id !== order.id)]);
    notify('info', 'Orden de Pago Creada (SoD)', 'Requiere aprobación de un segundo usuario financiero/gerente.');
  };

  const handleApproveSodPaymentOrder = async () => {
    if (!activePoPaymentOrder) return;
    if (activePoPaymentOrder.createdBy === currentUser.id) {
      notify('urgent', 'Violación SoD', 'El creador de la orden de pago no puede auto-aprobarla.');
      return;
    }
    const updated: PaymentOrder = {
      ...activePoPaymentOrder,
      status: 'aprobada',
      approvedBy: currentUser.id,
      approvedAt: new Date().toISOString(),
    };
    await savePaymentOrder(updated, currentUser.id);
    setPaymentOrders((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
    notify('success', 'Orden de Pago Aprobada', `${updated.orderNumber} aprobada por segundo usuario.`);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingPo) return;

    const matchOk = Boolean(threeWayMatchResult?.matched);
    const sodApproved = Boolean(
      activePoPaymentOrder &&
        activePoPaymentOrder.status === 'aprobada' &&
        activePoPaymentOrder.createdBy !== activePoPaymentOrder.approvedBy
    );

    if (!matchOk && !sodApproved) {
      notify(
        'warning',
        'Bloqueo 3-Way Match / SoD',
        threeWayMatchResult?.reason || 'Genere y apruebe una Orden de Pago con doble control (SoD) antes de pagar.'
      );
      return;
    }

    const currentPaid = payingPo.paidAmountCOP || 0;
    const newPaid = currentPaid + paymentAmountInput;
    const isFullyPaid = newPaid >= (payingPo.totalAmountCOP || 0);
    const refNum = referenceNumberInput.trim();

    try {
      const journalLines = buildPayablesJournalLines({
        payingPo,
        paymentAmountInput,
        netPaidCOP,
        reteFuenteInput,
        reteIcaInput,
        reteIvaInput,
        paymentMethodInput,
        referenceNumberInput: refNum,
        supplierInvoiceInput,
        currentTrm,
      });

      await postJournalEntryToCloud(
        {
          entryNumber: `CXP-${payingPo.orderNumber}`,
          date: paymentDateInput,
          description: `Pago Proveedor ${payingPo.supplierName} (${payingPo.orderNumber})`,
          originType: 'PAYMENT_ORDER',
          originId: `${payingPo.id}:${paymentDateInput}:${refNum}`,
          idempotencyKey: `CXP_PAY:${payingPo.id}:${paymentDateInput}:${refNum}`,
          lines: journalLines,
          createdBy: currentUser.id,
          projectId: payingPo.projectId,
          costCenter: payingPo.projectCode,
        },
        currentUser.id
      );

      if (activePoPaymentOrder && activePoPaymentOrder.status === 'aprobada') {
        await savePaymentOrder(
          { ...activePoPaymentOrder, status: 'pagada', paidBy: currentUser.id, paidAt: new Date().toISOString() },
          currentUser.id
        );
      }
    } catch (err: any) {
      notify('urgent', 'Error Contable CxP', err?.message || 'No se pudo contabilizar el pago.');
      return;
    }

    const newRecord: PurchaseOrderPaymentRecord = {
      id: `PAY-${Date.now()}`,
      date: paymentDateInput,
      grossAmountCOP: paymentAmountInput,
      reteFuenteCOP: reteFuenteInput || 0,
      reteIcaCOP: reteIcaInput || 0,
      reteIvaCOP: reteIvaInput || 0,
      netPaidCOP,
      paymentMethod: paymentMethodInput,
      bankAccount: bankAccountInput,
      referenceNumber: refNum,
      supplierInvoiceNumber: supplierInvoiceInput.trim(),
      notes: paymentNotesInput.trim() || undefined,
      attachmentName: attachmentName || undefined,
      attachmentDataUrl: attachmentDataUrl || undefined,
      recordedAt: new Date().toISOString(),
    };

    const updatedHistory = [...(payingPo.paymentHistory || []), newRecord];

    onUpdatePo(payingPo.id, {
      paidAmountCOP: newPaid,
      paymentStatus: isFullyPaid ? 'paid' : 'advance_paid',
      fiscalInvoiceNumber: supplierInvoiceInput.trim() || payingPo.fiscalInvoiceNumber,
      paymentHistory: updatedHistory,
      notes: `${payingPo.notes || ''} [Pago ${paymentMethodInput} Ref:${refNum || 'N/A'} el ${paymentDateInput}: Bruto ${formatCOP(paymentAmountInput)}, Neto ${formatCOP(netPaidCOP)}]`.trim(),
    });

    setPayingPo(null);
  };

  return (
    <div className="space-y-4">
      {/* 1. TARJETAS DE CONTROL FINANCIERO DE CARTERA */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#1E222B] p-4 rounded-2xl  /80 shadow-2xs">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold text-[#94A3B8] uppercase">Total Cartera por Pagar</span>
            <span className="p-1.5 rounded-lg bg-sky-50 text-[#00668F]">
              <DollarSign size={14} />
            </span>
          </div>
          <div className="text-base font-black text-[#F8FAFC] truncate">{formatCOP(totalDebtCOP)}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            ≈ {formatUSD(totalDebtCOP / currentTrm)} USD • {validPOs.filter((p) => p.paymentStatus !== 'paid').length} facturas pendientes
          </div>
        </div>

        <div className="bg-[#1E222B] p-4 rounded-2xl  -rose-200 bg-rose-50/20 shadow-2xs">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold text-rose-700 uppercase">Facturas Vencidas</span>
            <span className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
              <AlertTriangle size={14} />
            </span>
          </div>
          <div className="text-base font-black text-rose-700 truncate">{formatCOP(totalOverdueDebtCOP)}</div>
          <div className="text-[10px] text-rose-600 font-semibold mt-0.5">
            {overduePOs.length} órdenes vencidas que requieren pago urgente
          </div>
        </div>

        <div className="bg-[#1E222B] p-4 rounded-2xl  -amber-200 bg-amber-50/20 shadow-2xs">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold text-amber-700 uppercase">Por Vencer (15 Días)</span>
            <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
              <Clock size={14} />
            </span>
          </div>
          <div className="text-base font-black text-amber-800 truncate">
            {dueSoonPOs.length} Facturas
          </div>
          <div className="text-[10px] text-amber-700 mt-0.5">
            Programación de tesorería y flujo de caja quincenal
          </div>
        </div>

        <div className="bg-[#1E222B] p-4 rounded-2xl  -emerald-200 bg-emerald-50/20 shadow-2xs">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold text-emerald-700 uppercase">Cruce de 3 Vías</span>
            <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
              <CheckCircle2 size={14} />
            </span>
          </div>
          <div className="text-base font-black text-emerald-800 truncate">
            {validPOs.filter((p) => p.threeWayMatchStatus === 'matched').length} Conciliadas
          </div>
          <div className="text-[10px] text-emerald-700 mt-0.5">
            OC + Remisión de Almacén + Factura Aprobada
          </div>
        </div>
      </div>

      {/* 2. FILTROS Y BÚSQUEDA */}
      <div className="bg-[#1E222B] p-3.5 rounded-2xl  /80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por N° OC, # SOLPED, proveedor o proyecto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-[#161920]   rounded-xl text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs">
          {/* Filtro por Plazo */}
          <div className="flex items-center gap-1 bg-[#262B38] p-1 rounded-xl">
            {(['all', 'contado', 'anticipo', 'credito'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTermFilter(t)}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all capitalize ${
                  termFilter === t ? 'bg-[#003650] text-white shadow-2xs' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {t === 'all' ? 'Todos los Plazos' : t}
              </button>
            ))}
          </div>

          {/* Filtro por Estado */}
          <div className="flex items-center gap-1 bg-[#262B38] p-1 rounded-xl">
            {(['pending', 'overdue', 'paid'] as const).map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all ${
                  statusFilter === s ? 'bg-[#003650] text-white shadow-2xs' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {s === 'pending' ? 'Por Pagar' : s === 'overdue' ? 'Vencidas' : 'Pagadas 100%'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 3. TABLA DE CUENTAS POR PAGAR */}
      <div className="bg-[#1E222B] rounded-2xl  /80 shadow-2xs p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between pb-2 -b ">
          <div>
            <h3 className="text-sm font-bold text-[#F8FAFC]">
              Cuentas por Pagar & Programación de Tesorería ({filteredList.length} Facturas)
            </h3>
            <p className="text-[11px] text-[#94A3B8]">
              Matriz corporativa de vencimientos, anticipos y compromisos con proveedores
            </p>
          </div>
        </div>

        <LightTable
          data={filteredList}
          keyExtractor={(po) => po.id}
          onRowClick={(po) => onSelectPo(po)}
          columns={[
            {
              key: 'orderNumber',
              header: 'N° Orden / # SOLPED',
              render: (po) => (
                <div>
                  <div className="font-bold text-xs text-[#003650] font-mono flex items-center gap-1">
                    <span>{po.orderNumber}</span>
                    {po.exchangeRateAlert && (
                      <span className="text-[8px] px-1 bg-amber-100 text-amber-800 rounded font-bold">TRM</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {po.solpedNumber ? `# SOLPED: ${po.solpedNumber}` : `Emisión: ${po.date}`}
                  </div>
                </div>
              ),
            },
            {
              key: 'supplier',
              header: 'Proveedor / Imputación',
              render: (po) => (
                <div>
                  <div className="font-bold text-xs text-[#F8FAFC] line-clamp-1">{po.supplierName}</div>
                  <div className="text-[11px] text-[#94A3B8]">
                    {po.projectCode ? `Proyecto: ${po.projectCode}` : 'Gasto General / Oficina'}
                  </div>
                </div>
              ),
            },
            {
              key: 'paymentTermType',
              header: 'Condición de Pago',
              render: (po) => {
                const term = po.paymentTermType || 'credito';
                return (
                  <div>
                    <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                      term === 'contado' 
                        ? 'bg-blue-50 text-blue-700  -blue-200'
                        : term === 'anticipo'
                        ? 'bg-purple-50 text-purple-700  -purple-200'
                        : 'bg-[#262B38] text-[#94A3B8]  '
                    }`}>
                      {term === 'contado' ? 'Contado' : term === 'anticipo' ? 'Anticipo 50%' : 'Crédito'}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {po.paymentTerms || '30 días F/F'}
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'dueDate',
              header: 'Vencimiento Factura',
              render: (po) => {
                if (!po.paymentDueDate) {
                  return <span className="text-[11px] text-slate-400 italic">Sin fecha pactada</span>;
                }
                const isOverdue = po.paymentDueDate < todayStr && po.paymentStatus !== 'paid';
                return (
                  <div>
                    <div className={`font-mono text-xs font-bold ${isOverdue ? 'text-rose-600' : 'text-[#F8FAFC]'}`}>
                      {po.paymentDueDate}
                    </div>
                    {isOverdue && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 bg-rose-100 text-rose-800 rounded">
                        VENCIDA
                      </span>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'amounts',
              header: 'Total / Saldo Pendiente',
              align: 'right',
              render: (po) => {
                const total = po.totalAmountCOP || 0;
                const paid = po.paidAmountCOP || 0;
                const balance = Math.max(0, total - paid);
                return (
                  <div className="text-right">
                    <div className="font-mono text-xs font-black text-[#F8FAFC]">
                      {formatCOP(total)}
                    </div>
                    <div className={`font-mono text-[11px] font-bold ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      Saldo: {formatCOP(balance)}
                    </div>
                  </div>
                );
              },
            },
            {
              key: 'actions',
              header: 'Acciones',
              align: 'right',
              render: (po) => (
                <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                  {po.paymentStatus !== 'paid' && (
                    <button
                      type="button"
                      onClick={() => handleOpenPaymentModal(po)}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                      title="Registrar Abono o Pago Total"
                    >
                      <CreditCard size={12} />
                      <span>Pagar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectPo(po)}
                    className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-[#262B38] rounded transition-colors cursor-pointer"
                    title="Ver detalle de la orden"
                  >
                    <Eye size={13} />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      <PayablesRegisterPaymentModal
        payingPo={payingPo}
        onClose={() => setPayingPo(null)}
        onSubmit={handleConfirmPayment}
        paymentAmountInput={paymentAmountInput}
        setPaymentAmountInput={setPaymentAmountInput}
        paymentDateInput={paymentDateInput}
        setPaymentDateInput={setPaymentDateInput}
        paymentMethodInput={paymentMethodInput}
        setPaymentMethodInput={setPaymentMethodInput}
        bankAccountInput={bankAccountInput}
        setBankAccountInput={setBankAccountInput}
        referenceNumberInput={referenceNumberInput}
        setReferenceNumberInput={setReferenceNumberInput}
        supplierInvoiceInput={supplierInvoiceInput}
        setSupplierInvoiceInput={setSupplierInvoiceInput}
        showWithholdings={showWithholdings}
        setShowWithholdings={setShowWithholdings}
        reteFuenteInput={reteFuenteInput}
        setReteFuenteInput={setReteFuenteInput}
        reteIcaInput={reteIcaInput}
        setReteIcaInput={setReteIcaInput}
        reteIvaInput={reteIvaInput}
        setReteIvaInput={setReteIvaInput}
        netPaidCOP={netPaidCOP}
        paymentNotesInput={paymentNotesInput}
        setPaymentNotesInput={setPaymentNotesInput}
        attachmentName={attachmentName}
        onSelectAttachment={(name, dataUrl) => {
          setAttachmentName(name);
          setAttachmentDataUrl(dataUrl);
        }}
        threeWayOverrideConfirmed={threeWayOverrideConfirmed}
        setThreeWayOverrideConfirmed={setThreeWayOverrideConfirmed}
        threeWayMatchResult={threeWayMatchResult}
        activePaymentOrder={activePoPaymentOrder}
        currentUserId={currentUser.id}
        onRequestSodOrder={handleRequestSodPaymentOrder}
        onApproveSodOrder={handleApproveSodPaymentOrder}
      />
    </div>
  );
};
