import React from 'react';
import { ChevronDown, ChevronUp, History, AlertTriangle } from 'lucide-react';
import { AttachmentPicker } from '../../../components/common/AttachmentPicker';
import { formatCOP } from '../../../core/services/trmService';
import type { PurchaseOrder, PurchaseOrderPaymentRecord } from '../../../types';
import type { PaymentOrder } from '../../../types/accounting';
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
  if (!payingPo) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full p-5 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Registrar Pago a Proveedor</h3>
            <p className="text-[11px] text-slate-500 font-mono">
              {payingPo.orderNumber} • {payingPo.supplierName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 font-bold px-2 py-1 rounded-lg hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <span className="block text-[10px] font-bold text-slate-500 uppercase">Valor Total OC</span>
              <span className="font-mono font-bold text-slate-900">{formatCOP(payingPo.totalAmountCOP || 0)}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold text-slate-500 uppercase">Ya Pagado</span>
              <span className="font-mono font-semibold text-emerald-700">{formatCOP(payingPo.paidAmountCOP || 0)}</span>
            </div>
            <div>
              <span className="block text-[10px] font-bold text-slate-500 uppercase">Saldo por Liquidar</span>
              <span className="font-mono font-bold text-rose-600">
                {formatCOP(Math.max(0, (payingPo.totalAmountCOP || 0) - (payingPo.paidAmountCOP || 0)))}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Monto Bruto a Aplicar (COP) *</label>
              <input
                type="number"
                required
                min="1"
                max={Math.max(0, (payingPo.totalAmountCOP || 0) - (payingPo.paidAmountCOP || 0))}
                value={paymentAmountInput || ''}
                placeholder="0"
                onChange={(e) => setPaymentAmountInput(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Fecha de Transferencia / Pago *</label>
              <input
                type="date"
                required
                value={paymentDateInput}
                onChange={(e) => setPaymentDateInput(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Método de Pago *</label>
              <select
                value={paymentMethodInput}
                onChange={(e) => setPaymentMethodInput(e.target.value as PurchaseOrderPaymentRecord['paymentMethod'])}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
              >
                <option value="Transferencia Bancaria">Transferencia Bancaria</option>
                <option value="PSE">PSE</option>
                <option value="Cheque">Cheque</option>
                <option value="Efectivo / Caja Menor">Efectivo / Caja Menor</option>
                <option value="Tarjeta Corporativa">Tarjeta Corporativa</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Cuenta Bancaria / Caja Origen *</label>
              <select
                value={bankAccountInput}
                onChange={(e) => setBankAccountInput(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
              >
                <option value="Bancolombia Cta. Cte.">Bancolombia Cta. Cte.</option>
                <option value="Davivienda Cta. Cte.">Davivienda Cta. Cte.</option>
                <option value="Banco de Bogotá">Banco de Bogotá</option>
                <option value="Caja Menor Medellín">Caja Menor Medellín</option>
                <option value="Tarjeta Corporativa">Tarjeta Corporativa</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">N° Comprobante / Referencia *</label>
              <input
                type="text"
                required
                value={referenceNumberInput}
                onChange={(e) => setReferenceNumberInput(e.target.value)}
                placeholder="Ej. TRF-908123 o Cheque #450"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">N° Factura del Proveedor *</label>
              <input
                type="text"
                required
                value={supplierInvoiceInput}
                onChange={(e) => setSupplierInvoiceInput(e.target.value)}
                placeholder="Ej. FE-10452"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-semibold text-slate-900"
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowWithholdings((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
            >
              <span>Retenciones Aplicadas (Opcional: ReteFuente, ReteICA, ReteIVA)</span>
              {showWithholdings ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
            {showWithholdings && (
              <div className="p-3 bg-white grid grid-cols-1 sm:grid-cols-3 gap-2.5 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">ReteFuente (COP)</label>
                  <input
                    type="number"
                    min="0"
                    value={reteFuenteInput || ''}
                    placeholder="0"
                    onChange={(e) => setReteFuenteInput(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">ReteICA (COP)</label>
                  <input
                    type="number"
                    min="0"
                    value={reteIcaInput || ''}
                    placeholder="0"
                    onChange={(e) => setReteIcaInput(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">ReteIVA (COP)</label>
                  <input
                    type="number"
                    min="0"
                    value={reteIvaInput || ''}
                    placeholder="0"
                    onChange={(e) => setReteIvaInput(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-mono text-xs text-slate-900"
                  />
                </div>
              </div>
            )}
            <div className="px-3 py-2 bg-emerald-50/70 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-900">Neto a Girar / Pagado:</span>
              <span className="font-mono font-black text-emerald-700 text-sm">{formatCOP(netPaidCOP)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Observaciones</label>
              <input
                type="text"
                value={paymentNotesInput}
                onChange={(e) => setPaymentNotesInput(e.target.value)}
                placeholder="Detalle adicional del giro o abono..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Soporte / Comprobante (Cámara, PDF o Imagen)</label>
              <AttachmentPicker fileName={attachmentName} onSelect={onSelectAttachment} />
            </div>
          </div>

          {payingPo.paymentHistory && payingPo.paymentHistory.length > 0 && (
            <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/60 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 uppercase">
                <History size={13} className="text-[#00668F]" />
                <span>Historial de Pagos Registrados ({payingPo.paymentHistory.length})</span>
              </div>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {payingPo.paymentHistory.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]">
                    <div>
                      <span className="font-bold text-slate-800">{rec.date}</span> •{' '}
                      <span className="text-slate-600">{rec.paymentMethod} ({rec.bankAccount})</span> •{' '}
                      <span className="font-mono text-slate-500">Ref: {rec.referenceNumber || 'N/A'}</span> •{' '}
                      <span className="font-mono text-slate-500">Fact: {rec.supplierInvoiceNumber || 'N/A'}</span>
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
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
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
              <label className="flex items-start gap-2 text-[11px] font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={threeWayOverrideConfirmed}
                  onChange={(e) => setThreeWayOverrideConfirmed(e.target.checked)}
                  className="mt-0.5 rounded border-rose-300 text-rose-600"
                />
                <span>Confirmo trazabilidad de excepción 3-Way Match.</span>
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl text-slate-600 font-bold hover:bg-slate-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition-all shadow-2xs"
            >
              Confirmar Pago
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
