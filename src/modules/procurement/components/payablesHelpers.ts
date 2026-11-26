import type { DianRutData, Partner, PurchaseOrder } from '../../../types';
import type { JournalLine, PaymentOrder } from '../../../types/accounting';
import { calculateRealizedFxDifference } from '../../billing/services/fxRevaluationEngine';

export function buildVendorRutFromPartner(po: PurchaseOrder, partners: Partner[]): DianRutData {
  const supplier = partners.find((p) => p.id === po.supplierId || p.name === po.supplierName);
  return {
    nit: (supplier?.nit || '').replace(/\D/g, '') || '0',
    dv: '0',
    razonSocial: po.supplierName,
    tipoPersona: 'juridica',
    responsabilidades: (supplier as any)?.isSimpleRegime
      ? [{ code: 'O-47', name: 'Régimen Simple', description: 'Régimen Simple' }]
      : (supplier as any)?.isSelfWithholder
      ? [{ code: 'O-15', name: 'Autorretenedor', description: 'Autorretenedor' }]
      : [],
    municipioCodeDANE: '05001',
    municipio: supplier?.city || 'Medellín',
    departamento: '',
    direccion: supplier?.address || '',
    telefono: supplier?.phone || '',
    actividadEconomicaPrincipal: '4329',
    tarifaReteICA: 0.007,
    requiereDocumentoSoporte: false,
  };
}

export function buildSodPaymentOrder(params: {
  po: PurchaseOrder;
  paymentAmountInput: number;
  date: string;
  reason?: string;
  createdBy: string;
  beneficiaryNit?: string;
}): PaymentOrder {
  const { po, paymentAmountInput, date, reason, createdBy, beneficiaryNit } = params;
  return {
    id: `po_ord_${po.id}`,
    orderNumber: `OP-${po.orderNumber}`,
    date,
    periodKey: date.slice(0, 7),
    beneficiaryId: po.supplierId || po.supplierName,
    beneficiaryNit: beneficiaryNit || '',
    beneficiaryName: po.supplierName,
    concept: `Excepción 3-Way Match OC ${po.orderNumber}: ${reason || 'Sin recepción física'}`,
    currency: po.currency || 'COP',
    amount: paymentAmountInput,
    amountCOP: paymentAmountInput,
    projectId: po.projectId || undefined,
    costCenter: po.projectCode || undefined,
    sourceType: 'PO',
    sourceId: po.id,
    status: 'pendiente_aprobacion',
    createdBy,
    createdAt: new Date().toISOString(),
  };
}

export function buildPayablesJournalLines(params: {
  payingPo: PurchaseOrder;
  paymentAmountInput: number;
  netPaidCOP: number;
  reteFuenteInput: number;
  reteIcaInput: number;
  reteIvaInput: number;
  paymentMethodInput: string;
  referenceNumberInput: string;
  supplierInvoiceInput: string;
  currentTrm: number;
}): JournalLine[] {
  const {
    payingPo,
    paymentAmountInput,
    netPaidCOP,
    reteFuenteInput,
    reteIcaInput,
    reteIvaInput,
    paymentMethodInput,
    referenceNumberInput,
    supplierInvoiceInput,
    currentTrm,
  } = params;

  const fxResult =
    payingPo.currency === 'USD'
      ? calculateRealizedFxDifference({
          amountUSD: payingPo.totalAmountUSD || Math.round((paymentAmountInput / currentTrm) * 100) / 100,
          accrualTrm: (payingPo as any).trmApplied || currentTrm,
          settlementTrm: currentTrm,
          direction: 'payable',
          reference: payingPo.orderNumber,
          thirdPartyName: payingPo.supplierName,
          projectId: payingPo.projectId,
          costCenter: payingPo.projectCode,
        })
      : null;

  const lines: JournalLine[] = [
    {
      lineNumber: 1,
      accountCode: '220505',
      accountName: 'Proveedores Nacionales',
      debitCOP: Math.round(paymentAmountInput),
      creditCOP: 0,
      description: `Pago OC ${payingPo.orderNumber} Factura ${supplierInvoiceInput}`,
      thirdPartyName: payingPo.supplierName,
      projectId: payingPo.projectId,
      costCenter: payingPo.projectCode,
    },
  ];

  if (netPaidCOP > 0) {
    lines.push({
      lineNumber: lines.length + 1,
      accountCode: '111005',
      accountName: 'Bancos Moneda Nacional',
      debitCOP: 0,
      creditCOP: Math.round(netPaidCOP),
      description: `Egreso ${paymentMethodInput} (${referenceNumberInput})`,
      thirdPartyName: payingPo.supplierName,
      projectId: payingPo.projectId,
      costCenter: payingPo.projectCode,
    });
  }
  if (reteFuenteInput > 0) {
    lines.push({
      lineNumber: lines.length + 1,
      accountCode: '236540',
      accountName: 'Retención en la Fuente - Compras',
      debitCOP: 0,
      creditCOP: Math.round(reteFuenteInput),
      description: `ReteFuente OC ${payingPo.orderNumber}`,
      thirdPartyName: payingPo.supplierName,
    });
  }
  if (reteIcaInput > 0) {
    lines.push({
      lineNumber: lines.length + 1,
      accountCode: '236801',
      accountName: 'ReteICA por Pagar',
      debitCOP: 0,
      creditCOP: Math.round(reteIcaInput),
      description: `ReteICA OC ${payingPo.orderNumber}`,
      thirdPartyName: payingPo.supplierName,
    });
  }
  if (reteIvaInput > 0) {
    lines.push({
      lineNumber: lines.length + 1,
      accountCode: '236701',
      accountName: 'IVA Retenido por Pagar (ReteIVA)',
      debitCOP: 0,
      creditCOP: Math.round(reteIvaInput),
      description: `ReteIVA OC ${payingPo.orderNumber}`,
      thirdPartyName: payingPo.supplierName,
    });
  }
  if (fxResult?.lines?.length) {
    fxResult.lines.forEach((l) => lines.push({ ...l, lineNumber: lines.length + 1 }));
  }

  return lines;
}

export function computePayablesSummary(
  purchaseOrders: PurchaseOrder[],
  statusFilter: 'all' | 'pending' | 'overdue' | 'paid',
  termFilter: 'all' | 'contado' | 'anticipo' | 'credito',
  searchTerm: string,
  todayStr: string,
  nowMs: number
) {
  const validPOs = purchaseOrders.filter((po) => po.status !== 'rejected');
  const payablesList = validPOs.filter((po) => {
    const isPaid = po.paymentStatus === 'paid';
    if (statusFilter === 'paid') return isPaid;
    if (statusFilter === 'overdue') return !isPaid && Boolean(po.paymentDueDate && po.paymentDueDate < todayStr);
    return !isPaid;
  });

  const totalDebtCOP = validPOs
    .filter((po) => po.paymentStatus !== 'paid')
    .reduce((sum, po) => sum + Math.max(0, (po.totalAmountCOP || 0) - (po.paidAmountCOP || 0)), 0);

  const overduePOs = validPOs.filter(
    (po) => po.paymentStatus !== 'paid' && Boolean(po.paymentDueDate && po.paymentDueDate < todayStr)
  );
  const totalOverdueDebtCOP = overduePOs.reduce(
    (sum, po) => sum + Math.max(0, (po.totalAmountCOP || 0) - (po.paidAmountCOP || 0)),
    0
  );

  const dueSoonPOs = validPOs.filter((po) => {
    if (po.paymentStatus === 'paid' || !po.paymentDueDate) return false;
    const diffDays = Math.ceil((new Date(po.paymentDueDate).getTime() - nowMs) / (1000 * 3600 * 24));
    return diffDays >= 0 && diffDays <= 15;
  });

  const q = searchTerm.trim().toLowerCase();
  const filteredList = payablesList.filter((po) => {
    if (termFilter !== 'all' && (po.paymentTermType || 'credito') !== termFilter) return false;
    if (!q) return true;
    return (
      (po.orderNumber || '').toLowerCase().includes(q) ||
      (po.supplierName || '').toLowerCase().includes(q) ||
      (po.projectCode || '').toLowerCase().includes(q) ||
      (po.solpedNumber || '').toLowerCase().includes(q)
    );
  });

  return { validPOs, totalDebtCOP, overduePOs, totalOverdueDebtCOP, dueSoonPOs, filteredList };
}
