import React, { useEffect, useState } from 'react';
import { FileMinus2, Plus } from 'lucide-react';
import type { BillingMilestone, User } from '../../../types';
import { formatCOP } from '../../../core/services/trmService';
import {
  getNextAtomicConsecutive,
  subscribeToGranularCollection,
  upsertGranularDoc,
} from '../../../core/services/granularRepositories';
import { postJournalEntryToCloud, stripUndefined } from '../services/accountingRepository';

interface CreditDebitNoteRecord {
  id: string;
  noteNumber: string;
  noteType: 'NC' | 'ND';
  date: string;
  periodKey: string;
  milestoneId: string;
  invoiceNumber: string;
  clientName: string;
  clientNit?: string;
  projectId: string;
  projectCode: string;
  reason: string;
  subtotalCOP: number;
  ivaCOP: number;
  totalCOP: number;
  createdBy: string;
  createdAt: string;
}

interface BillingCreditDebitNotesTabProps {
  milestones: BillingMilestone[];
  currentUser: User;
  notify: (type: 'success' | 'urgent' | 'warning' | 'info', title: string, message: string) => void;
}

export const BillingCreditDebitNotesTab: React.FC<BillingCreditDebitNotesTabProps> = ({
  milestones,
  currentUser,
  notify,
}) => {
  const [notes, setNotes] = useState<CreditDebitNoteRecord[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [noteType, setNoteType] = useState<'NC' | 'ND'>('NC');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState('');
  const [reason, setReason] = useState('');
  const [subtotalCOP, setSubtotalCOP] = useState<number>(0);
  const [applyIva, setApplyIva] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const invoicedMilestones = React.useMemo(
    () => (milestones || []).filter((m) => m.invoiceIssued),
    [milestones]
  );

  useEffect(() => {
    const unsub = subscribeToGranularCollection<CreditDebitNoteRecord>(
      'credit_debit_notes',
      (items) => setNotes([...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''))),
      { maxDocs: 500 }
    );
    return () => {
      if (unsub) unsub();
    };
  }, []);

  const ivaCOP = applyIva ? Math.round(subtotalCOP * 0.19) : 0;
  const totalCOP = subtotalCOP + ivaCOP;

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const ms = invoicedMilestones.find((m) => m.id === selectedMilestoneId);
    if (!ms || subtotalCOP <= 0 || !reason.trim()) {
      notify('warning', 'Datos Incompletos', 'Seleccione la factura origen, motivo y valor mayor a cero.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { formattedCode } = await getNextAtomicConsecutive({
        counterKey: noteType === 'NC' ? 'NC_ITK' : 'ND_ITK',
        prefix: noteType,
        padLength: 4,
        includeYear: true,
        actorId: currentUser.id,
      });
      const date = new Date().toISOString().split('T')[0];
      const periodKey = date.slice(0, 7);
      const id = `cdn_${formattedCode}_${Date.now()}`;

      const isCredit = noteType === 'NC';
      const lines = [
        {
          lineNumber: 1,
          accountCode: '413505',
          accountName: 'Ingresos Servicios Ingeniería y Montaje STC',
          debitCOP: isCredit ? subtotalCOP : 0,
          creditCOP: isCredit ? 0 : subtotalCOP,
          description: `${formattedCode} - ${reason.trim()}`,
          thirdPartyNit: ms.clientNit || '',
          thirdPartyName: ms.clientName,
          projectId: ms.projectId,
          costCenter: ms.projectCode,
        },
        ...(ivaCOP > 0
          ? [{
              lineNumber: 2,
              accountCode: '240801',
              accountName: 'IVA Generado por Pagar',
              debitCOP: isCredit ? ivaCOP : 0,
              creditCOP: isCredit ? 0 : ivaCOP,
              description: `IVA ${formattedCode}`,
              thirdPartyNit: ms.clientNit || '',
              thirdPartyName: ms.clientName,
              projectId: ms.projectId,
              costCenter: ms.projectCode,
            }]
          : []),
        {
          lineNumber: 3,
          accountCode: '130505',
          accountName: 'Clientes Nacionales',
          debitCOP: isCredit ? 0 : totalCOP,
          creditCOP: isCredit ? totalCOP : 0,
          description: `Ajuste CxC ${ms.invoiceNumber || ms.id}`,
          thirdPartyNit: ms.clientNit || '',
          thirdPartyName: ms.clientName,
          projectId: ms.projectId,
          costCenter: ms.projectCode,
        },
      ];

      await postJournalEntryToCloud(
        {
          entryNumber: formattedCode,
          date,
          description: `${noteType === 'NC' ? 'Nota Crédito' : 'Nota Débito'} ${formattedCode} sobre ${ms.invoiceNumber || ms.title}`,
          originType: 'INVOICE',
          originId: id,
          idempotencyKey: `CDN:${id}`,
          lines,
          createdBy: currentUser.id,
          projectId: ms.projectId,
          costCenter: ms.projectCode,
        },
        currentUser.id
      );

      const record: CreditDebitNoteRecord = stripUndefined({
        id,
        noteNumber: formattedCode,
        noteType,
        date,
        periodKey,
        milestoneId: ms.id,
        invoiceNumber: ms.invoiceNumber || ms.id,
        clientName: ms.clientName,
        clientNit: ms.clientNit || undefined,
        projectId: ms.projectId,
        projectCode: ms.projectCode,
        reason: reason.trim(),
        subtotalCOP,
        ivaCOP,
        totalCOP,
        createdBy: currentUser.id,
        createdAt: new Date().toISOString(),
      });
      await upsertGranularDoc('credit_debit_notes', record, currentUser.id);
      notify('success', 'Nota Contabilizada', `${formattedCode} emitida y contabilizada por ${formatCOP(totalCOP)}.`);
      setIsModalOpen(false);
      setSelectedMilestoneId('');
      setReason('');
      setSubtotalCOP(0);
    } catch (err: any) {
      notify('urgent', 'Error en Nota C/D', err?.message || 'No se pudo emitir la nota.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <FileMinus2 size={22} className="text-[#00668F] shrink-0" />
          <div>
            <h3 className="text-sm font-bold text-gray-900">Notas Crédito y Débito Electrónicas</h3>
            <p className="text-xs text-gray-500">
              Vinculadas a facturas emitidas con consecutivo atómico y asiento contable automático.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
        >
          <Plus size={14} />
          <span>Emitir Nota C/D</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
        <table className="w-full text-xs text-left min-w-[700px]">
          <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-gray-200">
            <tr>
              <th className="p-3">Nota / Tipo</th>
              <th className="p-3">Factura Origen</th>
              <th className="p-3">Cliente / Proyecto</th>
              <th className="p-3">Motivo</th>
              <th className="p-3 text-right">Subtotal</th>
              <th className="p-3 text-right">IVA</th>
              <th className="p-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {notes.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-gray-400">
                  No hay Notas Crédito o Débito registradas.
                </td>
              </tr>
            ) : (
              notes.map((n) => (
                <tr key={n.id} className="hover:bg-slate-50/70">
                  <td className="p-3 font-bold">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] mr-1.5 ${n.noteType === 'NC' ? 'bg-rose-100 text-rose-800' : 'bg-sky-100 text-sky-800'}`}>
                      {n.noteType}
                    </span>
                    {n.noteNumber}
                  </td>
                  <td className="p-3 font-mono text-slate-700">{n.invoiceNumber}</td>
                  <td className="p-3">
                    <span className="font-semibold block">{n.clientName}</span>
                    <span className="text-[11px] text-[#00668F]">{n.projectCode} • {n.date}</span>
                  </td>
                  <td className="p-3 text-slate-600">{n.reason}</td>
                  <td className="p-3 text-right">{formatCOP(n.subtotalCOP)}</td>
                  <td className="p-3 text-right">{formatCOP(n.ivaCOP)}</td>
                  <td className="p-3 text-right font-bold text-slate-900">{formatCOP(n.totalCOP)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-bold text-slate-900">Emitir Nota Crédito / Débito</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">×</button>
            </div>
            <form onSubmit={handleCreateNote} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setNoteType('NC')}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${noteType === 'NC' ? 'bg-rose-50 border-rose-300 text-rose-800' : 'border-slate-200 text-slate-600'}`}
                >
                  Nota Crédito (NC)
                </button>
                <button
                  type="button"
                  onClick={() => setNoteType('ND')}
                  className={`py-2 rounded-xl font-bold border cursor-pointer ${noteType === 'ND' ? 'bg-sky-50 border-sky-300 text-sky-800' : 'border-slate-200 text-slate-600'}`}
                >
                  Nota Débito (ND)
                </button>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Factura Origen *</label>
                <select
                  required
                  value={selectedMilestoneId}
                  onChange={(e) => setSelectedMilestoneId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                >
                  <option value="">Seleccionar factura emitida...</option>
                  {invoicedMilestones.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.invoiceNumber || m.id} — {m.projectCode} ({m.clientName})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Motivo DIAN *</label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Ej. Descuento comercial / Ajuste de cantidades"
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Valor Subtotal (COP) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={subtotalCOP || ''}
                  placeholder="0"
                  onChange={(e) => setSubtotalCOP(Number(e.target.value) || 0)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-right font-mono font-bold"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={applyIva} onChange={(e) => setApplyIva(e.target.checked)} />
                <span>Incluir IVA 19% ({formatCOP(ivaCOP)}) — Total: {formatCOP(totalCOP)}</span>
              </label>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 cursor-pointer">Cancelar</button>
                <button type="submit" disabled={isSubmitting} className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer disabled:opacity-50">
                  {isSubmitting ? 'Emitiendo...' : 'Confirmar y Contabilizar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
