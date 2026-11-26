import React, { useState } from 'react';
import { Send, Loader2, Check, Copy, Mail } from 'lucide-react';
import { Opportunity, User } from '../../../types';
import { generateCommercialProposalDraft } from '../../../core/services/lucianaService';
import { openOutlookWebCompose } from '../../../core/services/m365Sync';

interface OppProposalTabProps {
  editingOpp: Opportunity;
  currentUser: User;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const OppProposalTab: React.FC<OppProposalTabProps> = ({
  editingOpp,
  currentUser,
  notify,
}) => {
  const [isGeneratingProposal, setIsGeneratingProposal] = useState(false);
  const [proposalSubject, setProposalSubject] = useState(
    `Propuesta Técnico-Económica: ${editingOpp.title} - Inteckno S.A.S.`
  );
  const [proposalBody, setProposalBody] = useState('');
  const [proposalCopied, setProposalCopied] = useState(false);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <Send size={16} className="text-[#00668F]" />
              <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wide">
                Redacción de Propuesta Comercial Ejecutiva
              </h4>
            </div>
            <p className="text-xs text-gray-600 mt-0.5">
              Genera una carta formal de oferta técnico-económica en primera persona, redactada directamente
              con los estándares normativos EN 12927 y condiciones de Inteckno S.A.S. lista para enviar por Outlook.
            </p>
          </div>

          <button
            type="button"
            disabled={isGeneratingProposal}
            onClick={async () => {
              setIsGeneratingProposal(true);
              try {
                const quote = (editingOpp.quotations || [])[0];
                const draft = await generateCommercialProposalDraft(editingOpp, currentUser, quote);
                setProposalSubject(draft.subject);
                setProposalBody(draft.body);
                notify?.('success', 'Propuesta Generada', 'Carta comercial ejecutiva redactada con éxito.');
              } catch (err) {
                console.error('Error generando propuesta:', err);
              } finally {
                setIsGeneratingProposal(false);
              }
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer shrink-0 disabled:opacity-60"
          >
            {isGeneratingProposal ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Redactando carta ejecutiva...</span>
              </>
            ) : (
              <>
                <Send size={14} />
                <span>Redactar Propuesta Ejecutiva</span>
              </>
            )}
          </button>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-700 mb-1">
            Asunto de la Propuesta / Carta de Presentación
          </label>
          <input
            type="text"
            value={proposalSubject}
            onChange={(e) => setProposalSubject(e.target.value)}
            className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-700 mb-1">
            Cuerpo Oficial de la Oferta Comercial (Negociador Inteckno)
          </label>
          <textarea
            rows={12}
            value={proposalBody}
            onChange={(e) => setProposalBody(e.target.value)}
            placeholder="Haz clic en 'Redactar Propuesta Ejecutiva' para redactar el borrador formal con los datos de esta oportunidad y cotización..."
            className="w-full text-xs p-3 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F] font-mono leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={() => {
              if (!proposalBody) return;
              navigator.clipboard.writeText(`${proposalSubject}\n\n${proposalBody}`);
              setProposalCopied(true);
              setTimeout(() => setProposalCopied(false), 3000);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-gray-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            {proposalCopied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            <span>{proposalCopied ? '¡Copiado!' : 'Copiar al Portapapeles'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              openOutlookWebCompose(
                editingOpp.clientEmail || '',
                proposalSubject || `[${editingOpp.code}] Propuesta Comercial Inteckno S.A.S.`,
                proposalBody
              );
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Mail size={14} />
            <span>Redactar en Outlook Web</span>
          </button>
        </div>
      </div>
    </div>
  );
};
