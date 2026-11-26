import React from 'react';
import {
  Sparkles,
  Building2,
  Calendar,
  ExternalLink,
  CheckCircle2,
  Calculator,
  Plus,
  Copy,
  Check,
  FileText,
  Trash2,
} from 'lucide-react';
import { CurrencyRates, GlobalOpportunity } from '../types';
import { formatBudgetCOP } from '../services/exchangeRateService';

interface RadarOpportunityCardProps {
  opp: GlobalOpportunity;
  isConverted: boolean;
  copiedCode: string | null;
  currentRates: CurrencyRates;
  onCopyCode: (code: string, e?: React.MouseEvent) => void;
  onVerify: (opp: GlobalOpportunity) => void;
  onConvertToCrm: (opp: GlobalOpportunity) => void;
  onViewInCrm: (opp: GlobalOpportunity) => void;
  onSelectForQuotation?: (opp: GlobalOpportunity) => void;
  onRequestDelete: (opp: GlobalOpportunity) => void;
}

export const RadarOpportunityCard: React.FC<RadarOpportunityCardProps> = ({
  opp,
  isConverted,
  copiedCode,
  currentRates,
  onCopyCode,
  onVerify,
  onConvertToCrm,
  onViewInCrm,
  onSelectForQuotation,
  onRequestDelete,
}) => {
  const isCodeCopied = copiedCode === opp.procurementCode;
  const directTargetUrl = opp.directSourceUrl || opp.sourceUrl;
  const localBudgetFormatted = formatBudgetCOP(opp.budgetUSD, currentRates);

  return (
    <div className="bg-white rounded-xl p-3.5 sm:p-5 hover:bg-slate-50/50 transition-colors flex flex-col justify-between gap-3.5">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            <span className="text-base">{opp.flag}</span>
            <span className="text-xs font-bold text-slate-800">{opp.country}</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold break-words">
              {opp.categoryLabel}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold flex items-center gap-1 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              {opp.status === 'abierta' ? 'Vigente' : 'Próxima'}
            </span>
          </div>

          <div
            className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50 text-[#00668F] font-black text-xs shrink-0"
            title={opp.matchReason}
          >
            <Sparkles size={12} />
            <span>{opp.matchScore}% Match</span>
          </div>
        </div>

        <div>
          <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug break-words">{opp.title}</h3>
          <div className="flex items-center gap-1.5 text-xs text-[#00668F] font-semibold mt-1">
            <Building2 size={13} className="shrink-0" />
            <span className="break-words">{opp.entity}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 bg-slate-50/70 p-3 rounded-2xl text-xs">
          <div>
            <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">
              Presupuesto Estimado
            </span>
            {opp.country === 'Colombia' && opp.budgetLocal ? (
              <>
                <span className="text-sm sm:text-base font-black text-slate-900 block truncate">
                  {opp.budgetLocal}
                </span>
                <span className="text-[10.5px] text-[#00668F] block font-semibold truncate">
                  ≈ ${opp.budgetUSD.toLocaleString()} USD
                </span>
              </>
            ) : (
              <>
                <span className="text-sm sm:text-base font-black text-slate-900 block truncate">
                  {localBudgetFormatted}
                </span>
                <span className="text-[10.5px] text-[#00668F] block font-semibold truncate">
                  ≈ {opp.budgetLocal || `$${opp.budgetUSD.toLocaleString()} USD`}
                </span>
              </>
            )}
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">
              Cierre / Presentación
            </span>
            <span className="text-xs sm:text-sm font-bold text-slate-800 flex items-center gap-1 mt-0.5">
              <Calendar size={13} className="text-slate-400 shrink-0" />
              <span>{opp.deadline}</span>
            </span>
            {opp.procurementCode && (
              <div className="flex items-center gap-1.5 mt-1 min-w-0">
                <span className="text-[10px] text-slate-700 font-mono font-bold bg-white px-2 py-0.5 rounded-lg truncate max-w-[160px] sm:max-w-[200px]">
                  {opp.procurementCode}
                </span>
                <button
                  type="button"
                  onClick={(e) => onCopyCode(opp.procurementCode!, e)}
                  title="Copiar código del expediente"
                  className="text-slate-400 hover:text-[#00668F] cursor-pointer transition-colors shrink-0"
                >
                  {isCodeCopied ? (
                    <Check size={12} className="text-emerald-600" />
                  ) : (
                    <Copy size={12} />
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Alcance & Suministros Requeridos:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {opp.productsRequired.map((prod, idx) => (
              <span
                key={idx}
                className="text-[10.5px] px-2.5 py-1 rounded-xl bg-slate-100 text-slate-700 font-medium"
              >
                {prod}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-sky-50/60 p-3 rounded-2xl text-xs space-y-1">
          <div className="flex items-center gap-1 font-bold text-[#00668F]">
            <Sparkles size={13} />
            <span>Estrategia de Oferta Inteckno:</span>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">{opp.aiStrategy}</p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-3 border-t border-slate-100/60">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={directTargetUrl}
            target="_blank"
            rel="noreferrer"
            className="flex-1 sm:flex-none px-3 py-2 sm:py-1.5 bg-[#00668F] hover:bg-[#005073] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-transform active:scale-95 shadow-2xs"
          >
            <span>Abrir Licitación Oficial</span>
            <ExternalLink size={13} />
          </a>

          <button
            type="button"
            onClick={() => onVerify(opp)}
            className="flex-1 sm:flex-none text-xs font-bold text-slate-600 hover:text-[#00668F] hover:bg-slate-100 px-2.5 py-2 sm:py-1.5 rounded-xl border border-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileText size={13} />
            <span>Ficha & Pliego</span>
          </button>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => (isConverted ? onViewInCrm(opp) : onConvertToCrm(opp))}
            className={`w-full sm:w-auto justify-center px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              isConverted
                ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
            title={isConverted ? 'Ver Oportunidad en el CRM Comercial' : 'Incorporar Licitación al Pipeline Comercial'}
          >
            {isConverted ? (
              <>
                <CheckCircle2 size={13} className="text-emerald-600" />
                <span>En CRM ➔</span>
              </>
            ) : (
              <>
                <Plus size={13} />
                <span>Pasar a CRM</span>
              </>
            )}
          </button>

          {onSelectForQuotation && (
            <button
              type="button"
              onClick={() => onSelectForQuotation(opp)}
              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-2xs flex items-center gap-1 transition-transform active:scale-95 cursor-pointer"
            >
              <Calculator size={13} />
              <span>Cotizar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onRequestDelete(opp)}
            className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
            title="Descartar / Eliminar Oportunidad del Radar"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};
