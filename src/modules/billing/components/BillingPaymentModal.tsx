import React, { useState, useEffect, useMemo } from 'react';
import { DollarSign } from 'lucide-react';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import type { BillingMilestone } from '../../../types';
import { AttachmentPicker } from '../../../components/common/AttachmentPicker';
import { postJournalEntryToCloud } from '../services/accountingRepository';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { useErp } from '../../../core/storage/erpStore';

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
      supportUrl?: string;
    }
  ) => void | Promise<void>;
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
  const { projects, navigateWithContext } = useErp();
  const project = useMemo(
    () => (projects || []).find((p: any) => p.id === milestone.projectId || p.code === milestone.projectCode),
    [projects, milestone.projectId, milestone.projectCode]
  );
  const icaRate = Number((project as any)?.icaRatePerMil || 6.9);
  const taxProf = String((project as any)?.clientTaxProfile || 'Régimen Común');
  const rivaApplies = taxProf === 'Gran Contribuyente' || taxProf === 'Entidad Estatal';
  const rfRate = taxProf === 'Autorretenedor' ? 0 : Number((project as any)?.reteFuentePct ?? 2);

  const matchingActa = useMemo(
    () =>
      ((project as any)?.progressCertificates || []).find(
        (a: any) => a.id === milestone.id || (milestone.invoiceNumber && a.dianInvoiceNumber === milestone.invoiceNumber)
      ),
    [project, milestone.id, milestone.invoiceNumber]
  );

  const getTaxBases = (grossWithIva: number) => {
    if (matchingActa && Number(matchingActa.grossAmount || 0) > 0) {
      const taxableBase =
        matchingActa.taxRegime === 'aiu'
          ? Math.round(Number(matchingActa.grossAmount || 0) * (Number(matchingActa.aiuU || 0) / 100))
          : Number(matchingActa.grossAmount || 0);
      const ivaBase = Number(matchingActa.ivaAmount || 0);
      return { taxableBase, ivaBase };
    }
    const taxableBase = Math.round(grossWithIva / 1.19);
    const ivaBase = Math.max(0, grossWithIva - taxableBase);
    return { taxableBase, ivaBase };
  };

  const initialGross = initialAmountCOP || milestone.amountCOP || 0;
  const initialBases = getTaxBases(initialGross);

  const [paymentRef, setPaymentRef] = useState('');
  const [paymentAmountCOP, setPaymentAmountCOP] = useState<number>(initialAmountCOP);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentBankAccount, setPaymentBankAccount] = useState('');
  const [bankAccounts, setBankAccounts] = useState<Array<{ value: string; label: string; puc?: string }>>([]);
  const [reteFuente, setReteFuente] = useState<number>(() => Math.round(initialBases.taxableBase * (rfRate / 100)));
  const [reteIca, setReteIca] = useState<number>(() => Math.round(initialBases.taxableBase * (icaRate / 1000)));
  const [reteIva, setReteIva] = useState<number>(() => (rivaApplies ? Math.round(initialBases.ivaBase * 0.15) : 0));
  const [notes, setNotes] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState('');
  const [supportUrl, setSupportUrl] = useState('');
  const [isUploadingSupport, setIsUploadingSupport] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;
    const unsub = onSnapshot(doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        const rawList = Array.isArray(data?.cuentas) ? data.cuentas : [];
        const formatted = rawList
          .filter((c: any) => {
            if (typeof c === 'string') return Boolean(c.trim());
            if (c && typeof c === 'object') {
              const active = c.activa !== false && String(c.estado || 'Activa').toLowerCase() !== 'inactiva';
              const currencyOk = !c.moneda || String(c.moneda).toUpperCase() === 'COP';
              return active && currencyOk;
            }
            return false;
          })
          .map((c: any) => {
            if (typeof c === 'string') return { value: c, label: c };
            const mask = c.numeroCuenta ? ` ***${String(c.numeroCuenta).slice(-4)}` : '';
            const label = `${c.banco || 'Banco'} - ${c.tipoCuenta || 'Cta.'}${mask} (${c.moneda || 'COP'})`;
            return { value: label, label, puc: c.cuentaPuc };
          });
        setBankAccounts(formatted);
      }
    });
    return () => unsub();
  }, []);

  const recalcSuggested = () => {
    const base = Number(paymentAmountCOP) || milestone.amountCOP || 0;
    const { taxableBase, ivaBase } = getTaxBases(base);
    setReteFuente(Math.round(taxableBase * (rfRate / 100)));
    setReteIca(Math.round(taxableBase * (icaRate / 1000)));
    setReteIva(rivaApplies ? Math.round(ivaBase * 0.15) : 0);
    notify('info', 'Retenciones sugeridas aplicadas', 'Se recalcularon las retenciones sobre la base gravable actual.');
  };

  const gross = Number(paymentAmountCOP) || milestone.amountCOP || 0;
  const retTotal = (reteFuente || 0) + (reteIca || 0) + (reteIva || 0);
  const netReceived = Math.max(0, gross - retTotal);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!paymentBankAccount.trim()) {
      notify('urgent', 'Cuenta bancaria requerida', 'Selecciona o crea la cuenta bancaria destino.');
      return;
    }
    if (retTotal > gross) {
      notify('urgent', 'Deducciones excesivas', 'Las retenciones no pueden superar el Monto Bruto Aplicado.');
      return;
    }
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

      const cleanPayload = JSON.parse(
        JSON.stringify({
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
          supportUrl: supportUrl || undefined,
        })
      );
      await onConfirmPayment(milestone.id, cleanPayload);
      try {
        const db = getFirebaseDb();
        if (db && netReceived > 0) {
          const refDoc = doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias');
          const snap = await getDoc(refDoc);
          if (snap.exists()) {
            const data = snap.data() as any;
            const cuentas = Array.isArray(data?.cuentas) ? data.cuentas : [];
            const nextCuentas = cuentas.map((c: any) => {
              if (!c || typeof c !== 'object') return c;
              const mask = c.numeroCuenta ? ` ***${String(c.numeroCuenta).slice(-4)}` : '';
              const label = `${c.banco || 'Banco'} - ${c.tipoCuenta || 'Cta.'}${mask} (${c.moneda || 'COP'})`;
              if (label !== paymentBankAccount) return c;
              const prevBal = Number(c.saldoLibros || 0);
              const newBal = prevBal + netReceived;
              const newMov = {
                id: `MOV-${Date.now()}`,
                fecha: paymentDate,
                tipo: 'Recaudo CXC',
                concepto: `Recaudo factura ${milestone.invoiceNumber || milestone.id}`,
                referencia: refNum,
                debito: netReceived,
                credito: 0,
                saldo: newBal,
                supportUrl: supportUrl || attachmentDataUrl || '',
                projectCode: milestone.projectCode || '',
                clientName: (milestone as any).clientName || '',
                retentionsSummary: { reteFuente, reteIca, reteIva },
              };
              return {
                ...c,
                saldoLibros: newBal,
                movimientos: [newMov, ...(Array.isArray(c.movimientos) ? c.movimientos : [])],
              };
            });
            await setDoc(refDoc, JSON.parse(JSON.stringify({ cuentas: nextCuentas, updatedAt: new Date().toISOString() })), { merge: true });
          }
        }
      } catch (bankErr) {
        console.error('Error actualizando saldo bancario:', bankErr);
      }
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
                required
                value={paymentBankAccount}
                onChange={(e) => setPaymentBankAccount(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 font-semibold text-slate-800 bg-white"
              >
                <option value="">
                  {bankAccounts.length > 0
                    ? 'Seleccionar cuenta bancaria...'
                    : 'Sin cuentas activas en Tesorería'}
                </option>
                {bankAccounts.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
              {bankAccounts.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigateWithContext?.('facturacion', 'treasury_banks', {});
                  }}
                  className="text-xs text-sky-400 hover:text-sky-300 mt-1 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                >
                  Configurar cuentas en Tesorería →
                </button>
              )}
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Soporte {isUploadingSupport ? '(Subiendo...)' : ''}
              </label>
              <AttachmentPicker
                fileName={attachmentName}
                onSelect={async (name, dataUrl) => {
                  setAttachmentName(name);
                  setAttachmentDataUrl(dataUrl);
                  if (!dataUrl) {
                    setSupportUrl('');
                    return;
                  }
                  setIsUploadingSupport(true);
                  try {
                    const blob = await fetch(dataUrl).then((r) => r.blob());
                    const file = new File([blob], name || 'soporte_recaudo', { type: blob.type || 'application/octet-stream' });
                    const res = await uploadInventoryDocument(`documentos_erp/${milestone.projectId || 'general'}`, file);
                    setSupportUrl(res.urlArchivo);
                    notify('info', 'Soporte cargado', 'El comprobante se subió a Firebase Storage.');
                  } catch (err: any) {
                    notify('urgent', 'Error al subir soporte', err?.message || 'No se pudo subir el soporte a Storage.');
                  } finally {
                    setIsUploadingSupport(false);
                  }
                }}
              />
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-3 py-2 bg-slate-50 text-[11px] font-bold text-slate-700 flex justify-between items-center">
              <span>Retenciones Practicadas (ReteFuente, ReteICA, ReteIVA)</span>
              <button
                type="button"
                onClick={recalcSuggested}
                className="text-[11px] font-semibold text-sky-600 hover:text-sky-700 underline cursor-pointer"
              >
                Recalcular sugeridas
              </button>
            </div>
            <div className="p-3 bg-white border-t border-slate-100">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600 mb-1">
                    ReteFuente ({rfRate}%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={reteFuente || ''}
                    placeholder="0"
                    onChange={(e) => setReteFuente(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                  <span className="text-[11px] text-slate-400 mt-0.5 block text-right">
                    $ {Number(reteFuente || 0).toLocaleString('es-CO')}
                  </span>
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600 mb-1">
                    ReteICA ({icaRate}‰)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={reteIca || ''}
                    placeholder="0"
                    onChange={(e) => setReteIca(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                  <span className="text-[11px] text-slate-400 mt-0.5 block text-right">
                    $ {Number(reteIca || 0).toLocaleString('es-CO')}
                  </span>
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600 mb-1">
                    ReteIVA ({rivaApplies ? '15%' : '0%'})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={reteIva || ''}
                    placeholder="0"
                    onChange={(e) => setReteIva(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                  <span className="text-[11px] text-slate-400 mt-0.5 block text-right">
                    $ {Number(reteIva || 0).toLocaleString('es-CO')}
                  </span>
                </div>
              </div>
            </div>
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
            </div>
            <input
              type="number"
              required
              min="0"
              step="any"
              value={paymentAmountCOP || ''}
              onChange={(e) => setPaymentAmountCOP(Number(e.target.value))}
              placeholder="0"
              className="w-full p-2.5 rounded-xl border border-slate-200 font-bold text-slate-800 text-right"
            />
            <span className="text-[11px] text-slate-400 mt-0.5 block text-right">
              $ {Number(paymentAmountCOP || 0).toLocaleString('es-CO')}
            </span>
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
