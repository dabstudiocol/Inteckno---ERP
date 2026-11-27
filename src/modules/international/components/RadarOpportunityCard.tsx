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
    <div className="bg-[rgba(15,23,42,0.11)] rounded-3xl p-5 sm:p-6 transition-all flex flex-col justify-between gap-4 border-none">
      <div className="space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
            <span className="text-base">{opp.flag}</span>
            <span className="text-xs font-bold text-[#0F172A]">{opp.country}</span>
            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[rgba(15,23,42,0.14)] text-[#1E293B] font-semibold break-words border-none">
              {opp.categoryLabel}
            </span>
            <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-[rgba(5,150,105,0.16)] text-[#065F46] font-bold flex items-center gap-1 shrink-0 border-none">
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse" />
              {opp.status === 'abierta' ? 'Vigente' : 'Próxima'}
            </span>
          </div>

          <div
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[rgba(37,99,235,0.13)] text-[#1E3A8A] font-black text-xs shrink-0 border-none"
            title={opp.matchReason}
          >
            <Sparkles size={12} />
            <span>{opp.matchScore}% Match</span>
          </div>
        </div>

        <div>
          <h3 className="text-xs sm:text-sm font-bold text-[#0F172A] leading-snug break-words">{opp.title}</h3>
          <div className="flex items-center gap-1.5 text-xs text-[#1E3A8A] font-semibold mt-1">
            <Building2 size={13} className="shrink-0" />
            <span className="break-words">{opp.entity}</span>
          </div>
        </div>

        {/* Bloque de Presupuesto y Cierre con contraste blanco translúcido */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 bg-[rgba(255,255,255,0.72)] p-4 rounded-2xl text-xs border-none">
          <div>
            <span className="text-[10px] text-[#64748B] block font-bold uppercase tracking-wider">
              Presupuesto Estimado
            </span>
            {opp.country === 'Colombia' && opp.budgetLocal ? (
              <>
                <span className="text-sm sm:text-base font-black text-[#0F172A] block truncate">
                  {opp.budgetLocal}
                </span>
                <span className="text-[10.5px] text-[#1E3A8A] block font-semibold truncate">
                  ≈ ${opp.budgetUSD.toLocaleString()} USD
                </span>
              </>
            ) : (
              <>
                <span className="text-sm sm:text-base font-black text-[#0F172A] block truncate">
                  {localBudgetFormatted}
                </span>
                <span className="text-[10.5px] text-[#1E3A8A] block font-semibold truncate">
                  ≈ {opp.budgetLocal || `$${opp.budgetUSD.toLocaleString()} USD`}
                </span>
              </>
            )}
          </div>

          <div>
            <span className="text-[10px] text-[#64748B] block font-bold uppercase tracking-wider">
              Cierre / Presentación
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#0F172A] flex items-center gap-1 mt-0.5">
              <Calendar size={13} className="text-[#64748B] shrink-0" />
              <span>{opp.deadline}</span>
            </span>
            {opp.procurementCode && (
              <div className="flex items-center gap-1.5 mt-1 min-w-0">
                <span className="text-[10px] text-[#0F172A] font-mono font-bold bg-[rgba(15,23,42,0.08)] px-2 py-0.5 rounded-lg truncate max-w-[160px] sm:max-w-[200px] border-none">
                  {opp.procurementCode}
                </span>
                <button
                  type="button"
                  onClick={(e) => onCopyCode(opp.procurementCode!, e)}
                  title="Copiar código del expediente"
                  className="text-[#64748B] hover:text-[#1E3A8A] cursor-pointer transition-colors shrink-0 border-none"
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
          <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">
            Alcance & Suministros Requeridos:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {opp.productsRequired.map((prod, idx) => (
              <span
                key={idx}
                className="text-[10.5px] px-2.5 py-1 rounded-xl bg-[rgba(255,255,255,0.65)] text-[#1E293B] font-medium border-none"
              >
                {prod}
              </span>
            ))}
          </div>
        </div>

        {/* Bloque de Estrategia con color azul institucional translúcido */}
        <div className="bg-[rgba(37,99,235,0.12)] p-3.5 rounded-2xl text-xs space-y-1 border-none">
          <div className="flex items-center gap-1 font-bold text-[#1E3A8A]">
            <Sparkles size={13} />
            <span>Estrategia de Oferta Inteckno:</span>
          </div>
          <p className="text-[11px] text-[#1E293B] leading-relaxed">{opp.aiStrategy}</p>
        </div>
      </div>

      {/* Barra de Acciones Unificada con whitespace-nowrap y sin botones viejos oscuros */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-none">
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={directTargetUrl}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2.5 bg-[rgba(37,99,235,0.92)] hover:bg-[rgba(29,78,216,1)] text-white font-semibold rounded-2xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap border-none"
          >
            <span className="whitespace-nowrap">Abrir Licitación Oficial</span>
            <ExternalLink size={13} className="shrink-0" />
          </a>

          <button
            type="button"
            onClick={() => onVerify(opp)}
            className="text-xs font-bold text-[#1E3A8A] bg-[rgba(37,99,235,0.14)] hover:bg-[rgba(37,99,235,0.22)] px-3 py-2.5 rounded-2xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap border-none"
          >
            <FileText size={13} className="shrink-0" />
            <span className="whitespace-nowrap">Ficha & Pliego</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => (isConverted ? onViewInCrm(opp) : onConvertToCrm(opp))}
            className={`px-4 py-2.5 rounded-2xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap border-none ${
              isConverted
                ? 'bg-[rgba(5,150,105,0.22)] text-[#065F46] font-bold'
                : 'bg-[rgba(5,150,105,0.17)] hover:bg-[rgba(5,150,105,0.25)] text-[#065F46]'
            }`}
            title={isConverted ? 'Ver Oportunidad en el CRM Comercial' : 'Incorporar Licitación al Pipeline Comercial'}
          >
            {isConverted ? (
              <>
                <CheckCircle2 size={13} className="text-[#059669] shrink-0" />
                <span className="whitespace-nowrap">En CRM ➔</span>
              </>
            ) : (
              <>
                <Plus size={13} className="shrink-0" />
                <span className="whitespace-nowrap">+ Pasar a CRM</span>
              </>
            )}
          </button>

          {onSelectForQuotation && (
            <button
              type="button"
              onClick={() => onSelectForQuotation(opp)}
              className="px-4 py-2.5 bg-[rgba(124,58,237,0.18)] hover:bg-[rgba(124,58,237,0.26)] text-[#5B21B6] font-semibold rounded-2xl text-xs flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap border-none"
            >
              <Calculator size={13} className="shrink-0" />
              <span className="whitespace-nowrap">Cotizar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onRequestDelete(opp)}
            className="w-9 h-9 rounded-2xl bg-[rgba(220,38,38,0.12)] hover:bg-[rgba(220,38,38,0.22)] text-[#991B1B] flex items-center justify-center transition-colors cursor-pointer border-none shrink-0"
            title="Descartar / Eliminar Oportunidad del Radar"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
