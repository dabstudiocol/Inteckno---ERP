import React from 'react';
import {
  X,
  Copy,
  Check,
  Calendar,
  FileText,
  CheckCircle2,
  Building2,
  ExternalLink,
  Search,
} from 'lucide-react';
import { CurrencyRates, GlobalOpportunity } from '../types';
import { formatBudgetCOP } from '../services/exchangeRateService';

interface RadarVerifyModalProps {
  opportunity: GlobalOpportunity | null;
  copiedCode: string | null;
  currentRates: CurrencyRates;
  onClose: () => void;
  onCopyCode: (code: string, e?: React.MouseEvent) => void;
  onConvertToCrm: (opp: GlobalOpportunity) => void;
  onSelectForQuotation?: (opp: GlobalOpportunity) => void;
}

export const RadarVerifyModal: React.FC<RadarVerifyModalProps> = ({
  opportunity,
  copiedCode,
  currentRates,
  onClose,
  onCopyCode,
  onConvertToCrm,
  onSelectForQuotation,
}) => {
  if (!opportunity) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="max-w-xl w-full bg-white rounded-2xl shadow-xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto space-y-4 animate-in zoom-in-95 duration-150 font-sans">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xl">{opportunity.flag}</span>
              <span className="text-xs uppercase tracking-wider font-extrabold text-[#00668F] bg-sky-50 px-2.5 py-0.5 rounded-full">
                {opportunity.country} • {opportunity.categoryLabel}
              </span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                Proceso Oficial Activo
              </span>
            </div>
            <h2 className="text-base font-black text-slate-900 leading-snug">{opportunity.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 bg-slate-50/80 p-4 rounded-2xl text-xs">
          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">
              Entidad Contratante
            </span>
            <span className="font-bold text-slate-900 text-xs block mt-0.5">{opportunity.entity}</span>
            {opportunity.entityTaxId && (
              <span className="text-[10.5px] text-slate-500 font-mono block mt-0.5">{opportunity.entityTaxId}</span>
            )}
          </div>

          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">
              Código de Expediente
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-xs font-bold font-mono text-[#00668F] bg-white px-2 py-0.5 rounded border border-sky-100 shadow-2xs">
                {opportunity.procurementCode || 'N/A'}
              </span>
              {opportunity.procurementCode && (
                <button
                  type="button"
                  onClick={(e) => onCopyCode(opportunity.procurementCode!, e)}
                  className="px-2 py-0.5 rounded bg-sky-50 text-[#00668F] hover:bg-sky-100 text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer"
                >
                  {copiedCode === opportunity.procurementCode ? (
                    <>
                      <Check size={11} className="text-emerald-600" />
                      <span className="text-emerald-700 font-bold">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy size={11} />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">
              Presupuesto Oficial
            </span>
            {opportunity.country === 'Colombia' && opportunity.budgetLocal ? (
              <>
                <span className="text-sm font-black text-slate-900 block mt-0.5">{opportunity.budgetLocal}</span>
                <span className="text-[10.5px] text-[#00668F] font-semibold block">
                  ≈ ${opportunity.budgetUSD.toLocaleString()} USD
                </span>
              </>
            ) : (
              <>
                <span className="text-sm font-black text-slate-900 block mt-0.5">
                  {formatBudgetCOP(opportunity.budgetUSD, currentRates)}
                </span>
                <span className="text-[10.5px] text-[#00668F] font-semibold block">
                  ≈ {opportunity.budgetLocal || `$${opportunity.budgetUSD.toLocaleString()} USD`}
                </span>
              </>
            )}
          </div>

          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-bold">
              Fecha Límite
            </span>
            <span className="text-xs font-bold text-slate-800 block mt-0.5 flex items-center gap-1">
              <Calendar size={13} className="text-slate-400" />
              {opportunity.deadline}
            </span>
            <span className="text-[10.5px] text-slate-500 block">Publicado: {opportunity.publishedDate}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
              <FileText size={14} className="text-[#00668F]" />
              Objeto Contractual Oficial de la Licitación:
            </span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full flex items-center gap-1">
              <CheckCircle2 size={11} className="text-emerald-600" />
              Expediente Oficial Verificado
            </span>
          </div>
          <div className="bg-sky-50/50 p-3.5 rounded-2xl border-l-4 border-[#00668F] text-xs text-slate-700 leading-relaxed font-normal">
            "{opportunity.officialExcerpt || opportunity.scopeSummary}"
          </div>
          <p className="text-[10.5px] text-slate-400 italic">
            * Este texto corresponde al objeto contractual registrado en el portal oficial de contratación pública.
          </p>
        </div>

        <div className="space-y-2 pt-2">
          <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider block">
            Portal Oficial de Contratación ({opportunity.sourcePlatform}):
          </span>

          <a
            href={opportunity.directSourceUrl || opportunity.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="w-full py-3.5 px-4 bg-[#00668F] hover:bg-[#005073] text-white rounded-2xl text-xs font-bold flex items-center justify-between gap-2 shadow-sm transition-transform active:scale-98"
          >
            <div className="flex items-center gap-2 truncate">
              <Building2 size={16} className="shrink-0 text-sky-200" />
              <span className="truncate">Abrir Licitación Oficial en {opportunity.sourcePlatform}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0 text-sky-100 text-xs font-bold">
              <span>Ir al Portal Oficial</span>
              <ExternalLink size={14} />
            </div>
          </a>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <a
            href={
              opportunity.directSearchUrl ||
              `https://www.google.com/search?q=${encodeURIComponent(
                `"${opportunity.procurementCode || opportunity.title}" ${opportunity.entity}`
              )}`
            }
            target="_blank"
            rel="noreferrer"
            className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors"
          >
            <Search size={12} />
            <span>Google Directo</span>
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onConvertToCrm(opportunity);
                onClose();
              }}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Pasar al CRM
            </button>

            {onSelectForQuotation && (
              <button
                type="button"
                onClick={() => {
                  onSelectForQuotation(opportunity);
                  onClose();
                }}
                className="px-3.5 py-2 bg-[#00668F] hover:bg-[#005073] text-white rounded-xl text-xs font-bold shadow-2xs transition-transform active:scale-95 cursor-pointer"
              >
                Cotizar en Calculadora
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
