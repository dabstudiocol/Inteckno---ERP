import React, { useState } from 'react';
import { DollarSign } from 'lucide-react';
import type { BillingMilestone } from '../../../types';
import { AttachmentPicker } from '../../../components/common/AttachmentPicker';
import { postJournalEntryToCloud } from '../services/accountingRepository';

interface BillingPaymentModalProps {
  milestone: BillingMilestone;
  initialAmountCOP: number;
  actorId: string;
  onClose: () => void;
  onConfirmPayment: (
    milestoneId: string,
    payload: {
      paidAt: string;
      paymentReference: string;
      paymentAmountCOP: number;
      bankAccount: string;
      reteFuenteCOP: number;
      reteIcaCOP: number;
      reteIvaCOP: number;
      netReceivedCOP: number;
      notes?: string;
      attachmentName?: string;
      attachmentDataUrl?: string;
    }
  ) => void;
  notify: (type: 'success' | 'urgent' | 'warning' | 'info', title: string, message: string) => void;
}

export const BillingPaymentModal: React.FC<BillingPaymentModalProps> = ({
  milestone,
  initialAmountCOP,
  actorId,
  onClose,
  onConfirmPayment,
  notify,
}) => {
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentAmountCOP, setPaymentAmountCOP] = useState<number>(initialAmountCOP);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentBankAccount, setPaymentBankAccount] = useState('Bancolombia Cta. Cte.');
  const [showWithholdings, setShowWithholdings] = useState(false);
  const [reteFuente, setReteFuente] = useState<number>(0);
  const [reteIca, setReteIca] = useState<number>(0);
  const [reteIva, setReteIva] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const gross = Number(paymentAmountCOP) || milestone.amountCOP || 0;
  const retTotal = (reteFuente || 0) + (reteIca || 0) + (reteIva || 0);
  const netReceived = Math.max(0, gross - retTotal);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const refNum = paymentRef.trim() || 'Transferencia Bancaria';
      const lines = [
        ...(netReceived > 0
          ? [{
              lineNumber: 1,
              accountCode: '111005',
              accountName: 'Bancos Moneda Nacional',
              debitCOP: Math.round(netReceived),
              creditCOP: 0,
              description: `Recaudo ${milestone.invoiceNumber || milestone.id} (${refNum})`,
              thirdPartyNit: milestone.clientNit || '',
              thirdPartyName: milestone.clientName,
              projectId: milestone.projectId,
              costCenter: milestone.projectCode,
            }]
          : []),
        ...(reteFuente > 0
          ? [{
              lineNumber: 2,
              accountCode: '135515',
              accountName: 'Anticipo Retención en la Fuente',
              debitCOP: Math.round(reteFuente),
              creditCOP: 0,
              description: `ReteFuente practicada ${milestone.invoiceNumber || milestone.id}`,
              thirdPartyNit: milestone.clientNit || '',
              thirdPartyName: milestone.clientName,
              projectId: milestone.projectId,
              costCenter: milestone.projectCode,
            }]
          : []),
        ...(reteIva > 0
          ? [{
              lineNumber: 3,
              accountCode: '135517',
              accountName: 'Impuesto a las Ventas Retenido (ReteIVA)',
              debitCOP: Math.round(reteIva),
              creditCOP: 0,
              description: `ReteIVA practicado ${milestone.invoiceNumber || milestone.id}`,
              thirdPartyNit: milestone.clientNit || '',
              thirdPartyName: milestone.clientName,
              projectId: milestone.projectId,
              costCenter: milestone.projectCode,
            }]
          : []),
        ...(reteIca > 0
          ? [{
              lineNumber: 4,
              accountCode: '135518',
              accountName: 'Impuesto de Industria y Comercio Retenido',
              debitCOP: Math.round(reteIca),
              creditCOP: 0,
              description: `ReteICA practicado ${milestone.invoiceNumber || milestone.id}`,
              thirdPartyNit: milestone.clientNit || '',
              thirdPartyName: milestone.clientName,
              projectId: milestone.projectId,
              costCenter: milestone.projectCode,
            }]
          : []),
        {
          lineNumber: 5,
          accountCode: '130505',
          accountName: 'Clientes Nacionales',
          debitCOP: 0,
          creditCOP: Math.round(netReceived + retTotal),
          description: `Cancelación CxC ${milestone.invoiceNumber || milestone.id}`,
          thirdPartyNit: milestone.clientNit || '',
          thirdPartyName: milestone.clientName,
          projectId: milestone.projectId,
          costCenter: milestone.projectCode,
        },
      ];

      await postJournalEntryToCloud(
        {
          entryNumber: `REC-${milestone.invoiceNumber || milestone.id}`,
          date: paymentDate,
          description: `Recaudo Cartera ${milestone.invoiceNumber || milestone.title} (${milestone.clientName})`,
          originType: 'PAYMENT_ORDER',
          originId: `${milestone.id}:${paymentDate}:${refNum}`,
          idempotencyKey: `RECEIPT:${milestone.id}:${paymentDate}:${refNum}`,
          lines,
          createdBy: actorId,
          projectId: milestone.projectId,
          costCenter: milestone.projectCode,
        },
        actorId
      );

      onConfirmPayment(milestone.id, {
        paidAt: paymentDate,
        paymentReference: refNum,
        paymentAmountCOP: gross,
        bankAccount: paymentBankAccount,
        reteFuenteCOP: reteFuente || 0,
        reteIcaCOP: reteIca || 0,
        reteIvaCOP: reteIva || 0,
        netReceivedCOP: netReceived,
        notes: notes.trim() || undefined,
        attachmentName: attachmentName || undefined,
        attachmentDataUrl: attachmentDataUrl || undefined,
      });
      onClose();
    } catch (err: any) {
      notify('urgent', 'Error Contable en Recaudo', err?.message || 'No se pudo contabilizar el recaudo.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
              <DollarSign size={18} />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900">Registrar Pago / Recaudo</h3>
              <p className="text-xs text-slate-500">
                Factura {milestone.invoiceNumber || 'Emitida'} — {milestone.projectCode}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 cursor-pointer p-1">
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Fecha de Pago / Recaudo *</label>
            <input
              type="date"
              required
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Referencia / Comprobante *</label>
            <input
              type="text"
              required
              value={paymentRef}
              onChange={(e) => setPaymentRef(e.target.value)}
              placeholder="Ej. Transferencia Bancolombia #839201"
              className="w-full p-2.5 rounded-xl border border-slate-200 font-medium text-slate-800"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Cuenta Bancaria *</label>
              <select
                value={paymentBankAccount}
                onChange={(e) => setPaymentBankAccount(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800"
              >
                <option value="Bancolombia Cta. Cte.">Bancolombia Cta. Cte.</option>
                <option value="Davivienda Cta. Cte.">Davivienda Cta. Cte.</option>
                <option value="Banco de Bogotá">Banco de Bogotá</option>
                <option value="Caja General">Caja General</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Soporte</label>
              <AttachmentPicker
                fileName={attachmentName}
                onSelect={(name, dataUrl) => {
                  setAttachmentName(name);
                  setAttachmentDataUrl(dataUrl);
                }}
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowWithholdings((p) => !p)}
              className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-100 text-left text-[11px] font-bold text-slate-700 flex justify-between items-center"
            >
              <span>Retenciones Practicadas (ReteFuente, ReteICA, ReteIVA)</span>
              <span>{showWithholdings ? '▲' : '▼'}</span>
            </button>
            {showWithholdings && (
              <div className="p-3 grid grid-cols-3 gap-2 bg-white border-t border-slate-100">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">ReteFuente</label>
                  <input
                    type="number"
                    min="0"
                    value={reteFuente || ''}
                    placeholder="0"
                    onChange={(e) => setReteFuente(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">ReteICA</label>
                  <input
                    type="number"
                    min="0"
                    value={reteIca || ''}
                    placeholder="0"
                    onChange={(e) => setReteIca(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">ReteIVA</label>
                  <input
                    type="number"
                    min="0"
                    value={reteIva || ''}
                    placeholder="0"
                    onChange={(e) => setReteIva(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                </div>
              </div>
            )}
            <div className="px-3 py-2 bg-emerald-50/70 border-t border-slate-200 flex justify-between items-center">
              <span className="font-bold text-emerald-900">Neto Consignado:</span>
              <span className="font-mono font-black text-emerald-700">
                $ {netReceived.toLocaleString('es-CO')} COP
              </span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-bold text-slate-700">Monto Bruto Aplicado (COP) *</label>
              <span className="text-[11px] font-bold text-emerald-700">$ {Number(paymentAmountCOP || 0).toLocaleString('es-CO')} COP</span>
            </div>
            <input
              type="number"
              required
              min="0"
              step="1000"
              value={paymentAmountCOP || ''}
              onChange={(e) => setPaymentAmountCOP(Number(e.target.value))}
              placeholder="0"
              className="w-full p-2.5 rounded-xl border border-slate-200 font-bold text-slate-800 text-right"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Observaciones</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalle del abono..."
              className="w-full p-2.5 rounded-xl border border-slate-200 text-xs"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer">
              Cancelar
            </button>
            <button type="submit" disabled={isSubmitting} className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50">
              {isSubmitting ? 'Contabilizando...' : 'Confirmar Recaudo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
