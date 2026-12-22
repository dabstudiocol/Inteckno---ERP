import React, { useEffect, useState } from 'react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ChevronDown, ChevronUp, History, AlertTriangle } from 'lucide-react';
import { AttachmentPicker } from '../../../components/common/AttachmentPicker';
import { formatCOP } from '../../../core/services/trmService';
import { verificarCumplimientoTercero } from '../../../core/services/complianceGateService';
import { subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { useErp } from '../../../core/storage/erpStore';
import type { PurchaseOrder, PurchaseOrderPaymentRecord } from '../../../types';
import type { PaymentOrder } from '../../../types/accounting';
import type { DueDiligenceRecord } from '../../../types/compliance';
import type { ThreeWayMatchResult } from '../../../core/services/inventoryCostEngine';

interface Props {
  payingPo: PurchaseOrder | null;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  paymentAmountInput: number;
  setPaymentAmountInput: (v: number) => void;
  paymentDateInput: string;
  setPaymentDateInput: (v: string) => void;
  paymentMethodInput: PurchaseOrderPaymentRecord['paymentMethod'];
  setPaymentMethodInput: (v: PurchaseOrderPaymentRecord['paymentMethod']) => void;
  bankAccountInput: string;
  setBankAccountInput: (v: string) => void;
  referenceNumberInput: string;
  setReferenceNumberInput: (v: string) => void;
  supplierInvoiceInput: string;
  setSupplierInvoiceInput: (v: string) => void;
  showWithholdings: boolean;
  setShowWithholdings: React.Dispatch<React.SetStateAction<boolean>>;
  reteFuenteInput: number;
  setReteFuenteInput: (v: number) => void;
  reteIcaInput: number;
  setReteIcaInput: (v: number) => void;
  reteIvaInput: number;
  setReteIvaInput: (v: number) => void;
  netPaidCOP: number;
  paymentNotesInput: string;
  setPaymentNotesInput: (v: string) => void;
  attachmentName: string;
  onSelectAttachment: (name: string, dataUrl: string) => void;
  threeWayOverrideConfirmed: boolean;
  setThreeWayOverrideConfirmed: (v: boolean) => void;
  threeWayMatchResult?: ThreeWayMatchResult | null;
  activePaymentOrder?: PaymentOrder | null;
  currentUserId?: string;
  onRequestSodOrder?: () => void;
  onApproveSodOrder?: () => void;
}

export const PayablesRegisterPaymentModal: React.FC<Props> = ({
  payingPo,
  onClose,
  onSubmit,
  paymentAmountInput,
  setPaymentAmountInput,
  paymentDateInput,
  setPaymentDateInput,
  paymentMethodInput,
  setPaymentMethodInput,
  bankAccountInput,
  setBankAccountInput,
  referenceNumberInput,
  setReferenceNumberInput,
  supplierInvoiceInput,
  setSupplierInvoiceInput,
  showWithholdings,
  setShowWithholdings,
  reteFuenteInput,
  setReteFuenteInput,
  reteIcaInput,
  setReteIcaInput,
  reteIvaInput,
  setReteIvaInput,
  netPaidCOP,
  paymentNotesInput,
  setPaymentNotesInput,
  attachmentName,
  onSelectAttachment,
  threeWayOverrideConfirmed,
  setThreeWayOverrideConfirmed,
  threeWayMatchResult,
  activePaymentOrder,
  currentUserId,
  onRequestSodOrder,
  onApproveSodOrder,
}) => {
  const { currentUser, notify, partners } = useErp();
  const [ddRecords, setDdRecords] = useState<DueDiligenceRecord[]>([]);

  useEffect(() => {
    if (!payingPo) return;
    return subscribeGranularCollection<DueDiligenceRecord>(COLECCIONES_V3.debidaDiligencia, setDdRecords);
  }, [payingPo]);

  if (!payingPo) return null;

  const handleComplianceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const supplier = partners.find((p) => p.id === payingPo.supplierId || p.name === payingPo.supplierName);
    const doc = (supplier?.taxId || supplier?.nit || '').trim();
    if (doc && ddRecords.length > 0) {
      const supplierObj = partners.find((p) => p.taxId === doc);
      const check = verificarCumplimientoTercero(doc, ddRecords, supplierObj);
      if (!check.permitido && check.estado !== 'Sin Expediente') {
        const isAdmin = currentUser?.role === 'admin_sistemas' || currentUser?.role === 'gerente_general';
        if (!isAdmin) {
          notify('urgent', 'Pago bloqueado por SAGRILAFT/PTEE', check.motivo || `Expediente ${check.estado}.`);
          return;
        }
        notify('warning', 'Alerta SAGRILAFT/PTEE', `${check.motivo || check.estado} (autorizado por Gerencia/Admin).`);
      } else if (check.permitido && typeof check.diasRestantes === 'number' && check.diasRestantes < 15) {
        notify('warning', 'SAGRILAFT por vencer', `El expediente de ${payingPo.supplierName} vence en ${check.diasRestantes} días.`);
      }
    }
    onSubmit(e);
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-[#1E222B] rounded-2xl shadow-2xl   max-w-2xl w-full p-5 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between -b  pb-2.5">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[#F8FAFC]">Registrar Pago a Proveedor</h3>
              <span className="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 font-mono text-[10px] font-bold">
                CE-{new Date().getFullYear()}-{String((payingPo.paymentHistory?.length || 0) + 1).padStart(3, '0')}
              </span>
            </div>
            <p className="text-[11px] text-[#94A3B8] font-mono">
              {payingPo.orderNumber} • {payingPo.supplierName}
            </p>
            {(() => {
              const supplierPartner = (useErp().partners || []).find(
                (p: any) => p.id === payingPo.supplierId || p.name === payingPo.supplierName
              ) as any;
              const bankLabel = supplierPartner?.bankName || supplierPartner?.bank;
              const acctNum = supplierPartner?.bankAccount || supplierPartner?.accountNumber;
              const acctType = supplierPartner?.bankAccountType || supplierPartner?.accountType || 'Ahorros/Cte';
              const nit = supplierPartner?.taxId || supplierPartner?.nit || (payingPo as any).supplierTaxId || '';
              const dv = supplierPartner?.dv || supplierPartner?.taxIdDv || '';
              return (
                <p className="text-[10px] text-emerald-300/90 mt-0.5">
                  Cuenta Destino: {bankLabel ? `${bankLabel} (${acctType}) ${acctNum || ''}`.trim() : 'Sin cuenta bancaria registrada en ficha del proveedor'}{nit ? ` • NIT ${nit}${dv ? `-${dv}` : ''}` : ''}
                </p>
              );
            })()}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-[#94A3B8] font-bold px-2 py-1 rounded-lg hover:bg-[#262B38]"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleComplianceSubmit} className="space-y-3.5 text-xs">
          {(() => {
            const subtotalBruto = (payingPo.items || []).reduce((acc: number, it: any) => acc + Number(it.orderedQty ?? it.qty ?? 0) * Number(it.unitPriceCOP ?? it.unitPrice ?? 0), 0) || (payingPo as any).subtotalCOP || (payingPo.totalAmountCOP || 0);
            const discountCOP = Number((payingPo as any).discountAmount ?? (payingPo as any).discountCOP ?? 0);
            const baseGravable = Math.max(0, subtotalBruto - discountCOP);
            const ivaCOP = Number((payingPo as any).ivaAmount ?? (payingPo as any).ivaCOP ?? Math.round(baseGravable * 0.19));
            const invoicedTotal = Math.round(baseGravable + ivaCOP);
            const totalRet = (reteFuenteInput || 0) + (reteIcaInput || 0) + (reteIvaInput || 0);
            const paidSoFar = payingPo.paidAmountCOP || 0;
            const advancePaidCOP = Number((payingPo as any).advancePaidCOP || 0);
            const netRemaining = Math.max(0, invoicedTotal - paidSoFar - advancePaidCOP - totalRet);
            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-3 bg-[#161920] rounded-xl">
                <div>
                  <span className="block text-[10px] font-bold text-[#94A3B8] uppercase">Subtotal Bruto</span>
                  <span className="font-mono font-bold text-[#F8FAFC]">{formatCOP(subtotalBruto)}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold text-[#94A3B8] uppercase">(-) Descuentos</span>
                  <span className="font-mono font-semibold text-amber-300">-{formatCOP(discountCOP)}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold text-[#94A3B8] uppercase">(+) IVA</span>
                  <span className="font-mono font-semibold text-sky-300">{formatCOP(ivaCOP)}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold text-[#94A3B8] uppercase">= Valor Facturado</span>
                  <span className="font-mono font-bold text-white">{formatCOP(invoicedTotal)}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-bold text-[#94A3B8] uppercase">(-) Retenciones / Pagado</span>
                  <span className="font-mono font-semibold text-rose-300">-{formatCOP(totalRet)} / {formatCOP(paidSoFar)}</span>
                </div>
                {advancePaidCOP > 0 && (
                  <div>
                    <span className="block text-[10px] font-bold text-[#94A3B8] uppercase">(-) Anticipos Cruzados</span>
                    <span className="font-mono font-semibold text-amber-300">-{formatCOP(advancePaidCOP)}</span>
                  </div>
                )}
                <div>
                  <span className="block text-[10px] font-bold text-[#94A3B8] uppercase">Saldo Neto por Girar</span>
                  <span className="font-mono font-black text-emerald-400">{formatCOP(netRemaining)}</span>
                </div>
              </div>
            );
          })()}

          {(payingPo.items || []).length > 0 && (
            <details open className="rounded-xl bg-[#161920] overflow-hidden border border-white/5">
              <summary className="px-3 py-2 text-[11px] font-bold text-slate-200 cursor-pointer select-none flex items-center justify-between bg-[#0B1E38]/60">
                <span>Ítems de la Orden de Compra ({(payingPo.items || []).length})</span>
              </summary>
              <div className="max-h-36 overflow-y-auto">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-[#0B1E38] text-[10px] text-slate-300 uppercase">
                    <tr>
                      <th className="px-2.5 py-1.5">SKU</th>
                      <th className="px-2.5 py-1.5">Descripción</th>
                      <th className="px-2.5 py-1.5 text-center">Cant. (Rec/Ped)</th>
                      <th className="px-2.5 py-1.5 text-right">Precio Unit.</th>
                      <th className="px-2.5 py-1.5 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(payingPo.items || []).map((it: any, idx: number) => {
                      const ordered = Number(it.orderedQty ?? it.qty ?? 0);
                      const received = Number(it.receivedQty ?? 0);
                      const unitPrice = Number(it.unitPriceCOP ?? it.unitPrice ?? 0);
                      return (
                        <tr key={idx} className="text-slate-200">
                          <td className="px-2.5 py-1.5 font-mono text-sky-300">{it.sku || '—'}</td>
                          <td className="px-2.5 py-1.5">{it.name || it.description || '—'}</td>
                          <td className="px-2.5 py-1.5 text-center font-mono">{received} / {ordered}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono">{formatCOP(unitPrice)}</td>
                          <td className="px-2.5 py-1.5 text-right font-mono font-bold">{formatCOP(ordered * unitPrice)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#94A3B8] mb-1">Monto Bruto a Aplicar (COP) *</label>
              <input
                type="number"
                required
                min="1"
                max={Math.max(0, (payingPo.totalAmountCOP || 0) - (payingPo.paidAmountCOP || 0))}
                value={paymentAmountInput || ''}
                placeholder="0"
                onChange={(e) => {
                  const nextAmt = Number(e.target.value) || 0;
                  if (paymentAmountInput > 0 && nextAmt > 0 && nextAmt !== paymentAmountInput) {
                    const ratio = nextAmt / paymentAmountInput;
                    setReteFuenteInput(Math.round((reteFuenteInput || 0) * ratio));
                    setReteIcaInput(Math.round((reteIcaInput || 0) * ratio));
                    setReteIvaInput(Math.round((reteIvaInput || 0) * ratio));
                  }
                  setPaymentAmountInput(nextAmt);
                }}
                className="w-full px-3 py-2 bg-[#161920]   rounded-xl font-mono text-sm font-bold text-[#F8FAFC]"
              />
              <div className="text-[10px] font-mono text-sky-300 mt-0.5 text-right">{formatCOP(paymentAmountInput || 0)}</div>
            </div>
            <div>
              <label className="block font-bold text-[#94A3B8] mb-1">Fecha de Transferencia / Pago *</label>
              <input
                type="date"
                required
                value={paymentDateInput}
                onChange={(e) => setPaymentDateInput(e.target.value)}
                className="w-full px-3 py-2 bg-[#161920]   rounded-xl text-xs font-semibold text-[#F8FAFC]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <CreatableSelect
                label="Método de Pago *"
                value={paymentMethodInput}
                onChange={(val) => setPaymentMethodInput((val || 'Transferencia Bancaria') as PurchaseOrderPaymentRecord['paymentMethod'])}
                options={[
                  'Transferencia Bancaria',
                  'PSE',
                  'Cheque',
                  'Efectivo / Caja Menor',
                  'Tarjeta Corporativa',
                ]}
                allowCustomText={false}
                placeholder="Seleccionar método..."
              />
            </div>
            <div>
              <CreatableSelect
                label="Cuenta Bancaria / Caja Origen *"
                value={bankAccountInput}
                onChange={(val) => setBankAccountInput(val || 'Bancolombia Cta. Cte.')}
                options={[
                  'Bancolombia Cta. Cte.',
                  'Davivienda Cta. Cte.',
                  'Banco de Bogotá',
                  'Caja Menor Medellín',
                  'Tarjeta Corporativa',
                ]}
                allowCustomText={true}
                placeholder="Seleccionar cuenta..."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#94A3B8] mb-1">N° Comprobante / Referencia *</label>
              <input
                type="text"
                required
                value={referenceNumberInput}
                onChange={(e) => setReferenceNumberInput(e.target.value)}
                placeholder="Ej. TRF-908123 o Cheque #450"
                className="w-full px-3 py-2 bg-[#161920]   rounded-xl text-xs font-mono font-semibold text-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#94A3B8] mb-1">N° Factura del Proveedor *</label>
              {(() => {
                const radicatedInvoices = Array.from(new Set([
                  (payingPo as any).fiscalInvoiceNumber,
                  (payingPo as any).invoiceNumber,
                ].filter((v): v is string => Boolean(v && String(v).trim()))));
                return (
                  <select
                    required
                    value={supplierInvoiceInput}
                    onChange={(e) => setSupplierInvoiceInput(e.target.value)}
                    className="w-full px-3 py-2 bg-[#161920] rounded-xl text-xs font-mono font-semibold text-[#F8FAFC]"
                  >
                    {radicatedInvoices.length === 0 ? (
                      <option value="">Sin facturas radicadas (Use Solicitar Orden de Pago SoD)</option>
                    ) : (
                      <>
                        <option value="">-- Seleccionar factura radicada --</option>
                        {radicatedInvoices.map((inv) => (
                          <option key={inv} value={inv}>{inv}</option>
                        ))}
                      </>
                    )}
                  </select>
                );
              })()}
            </div>
          </div>

          <div className="  rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowWithholdings((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-2 bg-[#161920] hover:bg-[#262B38] text-xs font-bold text-[#94A3B8] transition-colors"
            >
              <span>Retenciones Aplicadas (Opcional: ReteFuente, ReteICA, ReteIVA)</span>
              {showWithholdings ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showWithholdings && (
              <div className="p-3 bg-[#1E222B] grid grid-cols-1 sm:grid-cols-3 gap-2.5 -t ">
                <div>
                  <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">ReteFuente (COP)</label>
                  <input
                    type="number"
                    min="0"
                    value={reteFuenteInput || ''}
                    placeholder="0"
                    onChange={(e) => setReteFuenteInput(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-[#161920]   rounded-lg font-mono text-xs text-[#F8FAFC]"
                  />
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5 text-right">{formatCOP(reteFuenteInput || 0)}</div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">ReteICA (COP)</label>
                  <input
                    type="number"
                    min="0"
                    value={reteIcaInput || ''}
                    placeholder="0"
                    onChange={(e) => setReteIcaInput(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-[#161920]   rounded-lg font-mono text-xs text-[#F8FAFC]"
                  />
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5 text-right">{formatCOP(reteIcaInput || 0)}</div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">ReteIVA (COP)</label>
                  <input
                    type="number"
                    min="0"
                    value={reteIvaInput || ''}
                    placeholder="0"
                    onChange={(e) => setReteIvaInput(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-[#161920]   rounded-lg font-mono text-xs text-[#F8FAFC]"
                  />
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5 text-right">{formatCOP(reteIvaInput || 0)}</div>
                </div>
              </div>
            )}
            <div className="px-3 py-2 bg-emerald-50/70 -t  flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-900">Neto a Girar / Pagado:</span>
              <span className="font-mono font-black text-emerald-700 text-sm">{formatCOP(netPaidCOP)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#94A3B8] mb-1">Observaciones</label>
              <input
                type="text"
                value={paymentNotesInput}
                onChange={(e) => setPaymentNotesInput(e.target.value)}
                placeholder="Detalle adicional del giro o abono..."
                className="w-full px-3 py-2 bg-[#161920]   rounded-xl text-xs text-[#F8FAFC]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#94A3B8] mb-1">Soporte / Comprobante (Cámara, PDF o Imagen)</label>
              <AttachmentPicker fileName={attachmentName} onSelect={onSelectAttachment} />
            </div>
          </div>

          {payingPo.paymentHistory && payingPo.paymentHistory.length > 0 && (
            <div className="  rounded-xl p-3 bg-[#161920]/60 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#94A3B8] uppercase">
                <History size={13} className="text-[#00668F]" />
                <span>Historial de Pagos Registrados ({payingPo.paymentHistory.length})</span>
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {payingPo.paymentHistory.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between bg-[#1E222B] px-2.5 py-1.5 rounded-lg   text-[11px]">
                    <div>
                      <span className="font-bold text-[#F8FAFC]">{rec.date}</span> •{' '}
                      <span className="text-[#94A3B8]">{rec.paymentMethod} ({rec.bankAccount})</span> •{' '}
                      <span className="font-mono text-[#94A3B8]">Ref: {rec.referenceNumber || 'N/A'}</span> •{' '}
                      <span className="font-mono text-[#94A3B8]">Fact: {rec.supplierInvoiceNumber || 'N/A'}</span>
                    </div>
                    <div className="text-right font-mono font-bold text-emerald-700 shrink-0 ml-2">
                      {formatCOP(rec.netPaidCOP)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {threeWayMatchResult && !threeWayMatchResult.matched && (
            <div className="p-3 rounded-xl bg-rose-50  -rose-200 text-rose-900 space-y-2">
              <div className="font-bold text-xs flex items-center gap-1.5">
                <AlertTriangle size={14} className="text-rose-600 shrink-0" />
                <span>3-Way Match No Superado: {threeWayMatchResult.reason}</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                {!activePaymentOrder ? (
                  <button
                    type="button"
                    onClick={onRequestSodOrder}
                    className="px-3 py-1 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    Solicitar Orden de Pago (SoD)
                  </button>
                ) : activePaymentOrder.status === 'pendiente_aprobacion' ? (
                  <>
                    <span className="font-semibold">Orden {activePaymentOrder.orderNumber} pendiente de 2ª firma SoD</span>
                    {activePaymentOrder.createdBy !== currentUserId && (
                      <button
                        type="button"
                        onClick={onApproveSodOrder}
                        className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        Aprobar Orden (SoD)
                      </button>
                    )}
                  </>
                ) : (
                  <span className="font-bold text-emerald-700">
                    Orden {activePaymentOrder.orderNumber} aprobada con SoD ({activePaymentOrder.approvedBy})
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 -t ">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl text-[#94A3B8] font-bold hover:bg-[#262B38]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={Boolean((!supplierInvoiceInput || (threeWayMatchResult && !threeWayMatchResult.matched)) && (!activePaymentOrder || activePaymentOrder.status !== 'aprobada'))}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Confirmar Pago
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
