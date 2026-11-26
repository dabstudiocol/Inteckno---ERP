import React, { useState } from 'react';
import { CheckCircle2, Settings } from 'lucide-react';
import type { BillingMilestone, Project, User } from '../../../types';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { getNextAtomicConsecutive } from '../../../core/services/granularRepositories';
import { getStoredTRM, formatCOP } from '../../../core/services/trmService';
import { getProjectTaxRate } from '../../../core/services/taxService';
import { calculateAiuBreakdown } from '../services/taxColombiaEngine';
import { postJournalEntryToCloud } from '../services/accountingRepository';

interface CatalogOption {
  id: string;
  name: string;
  code?: string;
}

interface BillingInvoiceModalProps {
  milestone: BillingMilestone;
  projects: Project[];
  currentUser: User;
  catalogBanks: CatalogOption[];
  catalogPaymentTerms: CatalogOption[];
  selectedBankId: string;
  onChangeBankId: (val: string) => void;
  selectedPaymentTerm: string;
  onChangePaymentTerm: (val: string) => void;
  onOpenConfig: () => void;
  onClose: () => void;
  onIssue: (
    milestoneId: string,
    invoiceNumber: string,
    aiuConfig?: { isAiu: boolean; adminPct: number; unforeseenPct: number; utilityPct: number }
  ) => void;
  notify: (type: 'success' | 'urgent' | 'warning' | 'info', title: string, message: string) => void;
}

export const BillingInvoiceModal: React.FC<BillingInvoiceModalProps> = ({
  milestone,
  projects,
  currentUser,
  catalogBanks,
  catalogPaymentTerms,
  selectedBankId,
  onChangeBankId,
  selectedPaymentTerm,
  onChangePaymentTerm,
  onOpenConfig,
  onClose,
  onIssue,
  notify,
}) => {
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [isAiu, setIsAiu] = useState(false);
  const [adminPct, setAdminPct] = useState(10);
  const [unforeseenPct, setUnforeseenPct] = useState(5);
  const [utilityPct, setUtilityPct] = useState(10);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const project = projects.find((p) => p.id === milestone.projectId || p.code === milestone.projectCode);
  const trm = project?.trmApplied || getStoredTRM();
  const baseCop = milestone.amountCOP || Math.round((milestone.amountUSD || 0) * trm);
  const taxRate = getProjectTaxRate(project?.location || (project as any)?.country).rate;
  const aiuPreview = isAiu
    ? calculateAiuBreakdown(baseCop, adminPct, unforeseenPct, utilityPct, taxRate)
    : null;

  const subtotalCOP = aiuPreview ? aiuPreview.subtotalContractCOP : baseCop;
  const ivaCOP = aiuPreview ? aiuPreview.ivaAmountCOP : Math.round(baseCop * taxRate);
  const grandTotalCOP = subtotalCOP + ivaCOP;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      let finalNumber = invoiceNumber.trim();
      if (!finalNumber) {
        const { formattedCode } = await getNextAtomicConsecutive({
          counterKey: 'FE_ITK',
          prefix: 'FE-ITK',
          padLength: 4,
          includeYear: true,
          actorId: currentUser.id,
        });
        finalNumber = formattedCode;
      }

      const issueDate = new Date().toISOString().split('T')[0];
      const lines = [
        {
          lineNumber: 1,
          accountCode: '130505',
          accountName: 'Clientes Nacionales',
          debitCOP: grandTotalCOP,
          creditCOP: 0,
          description: `Factura ${finalNumber} - ${milestone.title}`,
          thirdPartyNit: milestone.clientNit || '',
          thirdPartyName: milestone.clientName,
          projectId: milestone.projectId,
          costCenter: milestone.projectCode,
        },
        {
          lineNumber: 2,
          accountCode: '413505',
          accountName: 'Ingresos Servicios Ingeniería y Montaje STC',
          debitCOP: 0,
          creditCOP: subtotalCOP,
          description: `Ingreso Hito ${finalNumber}${isAiu ? ' (AIU Art. 462-1 E.T.)' : ''}`,
          thirdPartyNit: milestone.clientNit || '',
          thirdPartyName: milestone.clientName,
          projectId: milestone.projectId,
          costCenter: milestone.projectCode,
        },
        ...(ivaCOP > 0
          ? [
              {
                lineNumber: 3,
                accountCode: '240801',
                accountName: 'IVA Generado por Pagar',
                debitCOP: 0,
                creditCOP: ivaCOP,
                description: `IVA ${finalNumber}`,
                thirdPartyNit: milestone.clientNit || '',
                thirdPartyName: milestone.clientName,
                projectId: milestone.projectId,
                costCenter: milestone.projectCode,
              },
            ]
          : []),
      ];

      await postJournalEntryToCloud(
        {
          entryNumber: finalNumber,
          date: issueDate,
          description: `Causación Factura de Venta ${finalNumber} (${milestone.projectCode})`,
          originType: 'INVOICE',
          originId: milestone.id,
          idempotencyKey: `INVOICE:${milestone.id}`,
          lines,
          createdBy: currentUser.id,
          projectId: milestone.projectId,
          costCenter: milestone.projectCode,
        },
        currentUser.id
      );

      onIssue(
        milestone.id,
        finalNumber,
        isAiu ? { isAiu: true, adminPct, unforeseenPct, utilityPct } : undefined
      );
      onClose();
    } catch (err: any) {
      notify('urgent', 'Error de Facturación Contable', err?.message || 'No se pudo contabilizar la factura.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white rounded-t-2xl sm:rounded-xl p-5 sm:p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Expedir Factura de Hito</h3>
            <p className="text-xs text-slate-500 font-medium">
              {milestone.projectCode} — USD ${milestone.amountUSD.toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenConfig}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Settings size={13} className="text-[#00668F]" />
              <span>Configuración</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-800 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <CheckCircle2 size={13} /> Acta Parcial de Aceptación Verificada
            </div>
            <div className="text-[11px]">
              Si deja el número vacío se asignará consecutivo atómico oficial (`FE-ITK-...`).
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Número de Factura (Opcional para consecutivo atómico)</label>
            <input
              type="text"
              value={invoiceNumber}
              onChange={(e) => setInvoiceNumber(e.target.value)}
              placeholder="Automático FE-ITK-2026-XXXX o manual"
              className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#00668F] font-bold"
            />
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={isAiu}
                onChange={(e) => setIsAiu(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Aplicar Modalidad AIU (Art. 462-1 E.T. — IVA 19% solo sobre Utilidad)</span>
            </label>
            {isAiu && (
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Admin (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={adminPct || ''}
                    placeholder="0"
                    onChange={(e) => setAdminPct(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Imprevistos (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={unforeseenPct || ''}
                    placeholder="0"
                    onChange={(e) => setUnforeseenPct(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-1">Utilidad (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={utilityPct || ''}
                    placeholder="0"
                    onChange={(e) => setUtilityPct(Number(e.target.value) || 0)}
                    className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono"
                  />
                </div>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] border-t border-slate-200">
              <div>
                <span className="text-slate-500 block">Subtotal</span>
                <span className="font-bold text-slate-900">{formatCOP(subtotalCOP)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">IVA ({isAiu ? 's/Utilidad' : `${Math.round(taxRate * 100)}%`})</span>
                <span className="font-bold text-slate-900">{formatCOP(ivaCOP)}</span>
              </div>
              <div className="text-right">
                <span className="text-slate-500 block">Total Factura</span>
                <span className="font-black text-[#00668F]">{formatCOP(grandTotalCOP)}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CreatableSelect
              label="Cuenta Bancaria Receptora"
              required
              value={catalogBanks.find((b) => b.id === selectedBankId)?.name || selectedBankId}
              onChange={(val) => {
                const match = catalogBanks.find((b) => b.name.toLowerCase() === val.toLowerCase() || b.id === val);
                onChangeBankId(match?.id || val);
              }}
              options={catalogBanks.map((b) => ({ id: b.id, name: b.name, code: b.code }))}
              placeholder="Seleccionar cuenta bancaria..."
              moduleId="contabilidad"
              catalogKey="banks"
              allowCustomText={true}
            />
            <CreatableSelect
              label="Término de Pago"
              required
              value={selectedPaymentTerm}
              onChange={onChangePaymentTerm}
              options={catalogPaymentTerms.map((pt) => ({ id: pt.id, name: pt.name, code: pt.code }))}
              placeholder="Seleccionar plazo..."
              moduleId="contabilidad"
              catalogKey="paymentTerms"
              allowCustomText={true}
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Contabilizando...' : 'Confirmar Emisión'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
