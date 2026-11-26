import React, { useState } from 'react';
import { FileCheck, FileText, Loader2, Sparkles, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Opportunity } from '../../../types';
import { analyzeBiddingPliego } from '../../../core/services/lucianaService';

interface OppTenderPliegosTabProps {
  editingOpp: Opportunity;
  setEditingOpp: React.Dispatch<React.SetStateAction<Opportunity | null>>;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const OppTenderPliegosTab: React.FC<OppTenderPliegosTabProps> = ({
  editingOpp,
  setEditingOpp,
  notify,
}) => {
  const [isAnalyzingPliego, setIsAnalyzingPliego] = useState(false);
  const [pliegoInputText, setPliegoInputText] = useState(
    editingOpp.pliegoRawText || editingOpp.technicalSpecs || ''
  );
  const [pliegoFileName] = useState(`Pliego_${editingOpp.code}.pdf`);

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCheck size={16} className="text-[#00668F]" />
            <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wide">
              Analizador de Pliegos de Licitación Pública
            </h4>
          </div>
          <span className="text-[10px] text-gray-500 font-medium">
            SECOP II • CompraNet • Sercop • Mercado Público
          </span>
        </div>

        <p className="text-xs text-gray-600">
          Pega a continuación el objeto contractual, requisitos técnicos o pliego de condiciones. LUC-IA-NA
          extraerá los habilitantes y verificará si Inteckno cumple con los requisitos normativos y de experiencia.
        </p>

        <textarea
          rows={4}
          placeholder="Pega aquí los términos de referencia, pliego de condiciones o requisitos técnicos..."
          value={pliegoInputText}
          onChange={(e) => setPliegoInputText(e.target.value)}
          className="w-full text-xs p-3 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F] font-mono"
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <FileText size={14} className="text-gray-400" />
            <span>Documento: {pliegoFileName}</span>
          </div>

          <button
            type="button"
            disabled={isAnalyzingPliego}
            onClick={async () => {
              setIsAnalyzingPliego(true);
              try {
                const result = await analyzeBiddingPliego(
                  pliegoFileName,
                  pliegoInputText || editingOpp.technicalSpecs || editingOpp.title,
                  editingOpp
                );
                setEditingOpp({
                  ...editingOpp,
                  pliegoAnalysis: result,
                  pliegoRawText: pliegoInputText,
                });
                notify?.(
                  'success',
                  'Pliego Analizado',
                  `Veredicto de cumplimiento: ${result.intecknoFitVerdict.toUpperCase()}`
                );
              } catch (err) {
                console.error('Error analizando pliego:', err);
              } finally {
                setIsAnalyzingPliego(false);
              }
            }}
            className="flex items-center justify-center gap-2 px-4 py-2 bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {isAnalyzingPliego ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                <span>Analizando Pliego con LUC-IA-NA...</span>
              </>
            ) : (
              <>
                <Sparkles size={14} className="text-amber-300" />
                <span>Ejecutar Análisis con LUC-IA-NA</span>
              </>
            )}
          </button>
        </div>
      </div>

      {editingOpp.pliegoAnalysis && (
        <div className="space-y-4">
          <div
            className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
              editingOpp.pliegoAnalysis.intecknoFitVerdict === 'cumple'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : editingOpp.pliegoAnalysis.intecknoFitVerdict === 'parcial'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 font-bold ${
                  editingOpp.pliegoAnalysis.intecknoFitVerdict === 'cumple'
                    ? 'bg-emerald-600'
                    : editingOpp.pliegoAnalysis.intecknoFitVerdict === 'parcial'
                    ? 'bg-amber-500'
                    : 'bg-rose-600'
                }`}
              >
                <ShieldCheck size={20} />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider block">
                  Veredicto de Cumplimiento Inteckno
                </span>
                <h4 className="text-sm font-bold">
                  {editingOpp.pliegoAnalysis.intecknoFitVerdict === 'cumple'
                    ? 'INTECKNO CUMPLE CON EL 100% DE LOS REQUISITOS HABILITANTES'
                    : editingOpp.pliegoAnalysis.intecknoFitVerdict === 'parcial'
                    ? 'CUMPLIMIENTO PARCIAL - REQUIERE ASOCIACIÓN O AJUSTE DE CERTIFICACIONES'
                    : 'ALERTA: INTECKNO NO CUMPLE CONDICIONES TÉCNICAS O LEGALES EXIGIDAS'}
                </h4>
              </div>
            </div>

            <span className="text-xs font-mono font-bold text-gray-600 shrink-0">
              Analizado: {editingOpp.pliegoAnalysis.analyzedAt}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-1.5 text-xs">
              <span className="font-bold text-[#00668F] uppercase text-[10px] tracking-wide block">
                Objeto & Alcance Técnico Licitado
              </span>
              <p className="text-gray-800 font-medium leading-relaxed">
                {editingOpp.pliegoAnalysis.summary}
              </p>
              {editingOpp.pliegoAnalysis.extractedScope && (
                <p className="text-gray-600 text-[11px] pt-1 border-t border-gray-100">
                  {editingOpp.pliegoAnalysis.extractedScope}
                </p>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-2 text-xs">
              <span className="font-bold text-[#00668F] uppercase text-[10px] tracking-wide block">
                Presupuesto Oficial Estimado
              </span>
              <p className="text-lg font-bold text-gray-900 font-mono">
                {editingOpp.pliegoAnalysis.budget}
              </p>

              <span className="font-bold text-gray-500 uppercase text-[10px] tracking-wide block pt-1">
                Cronograma de Hitos Clave del Proceso
              </span>
              <div className="space-y-1">
                {editingOpp.pliegoAnalysis.keyDates.map((kd, idx) => (
                  <div key={idx} className="flex justify-between text-[11px]">
                    <span className="text-gray-600">{kd.label}:</span>
                    <span className="font-bold text-gray-900 font-mono">{kd.date}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-2">
            <span className="font-bold text-gray-800 uppercase text-[10px] tracking-wide block">
              Requisitos Habilitantes y Certificaciones Exigidas
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {editingOpp.pliegoAnalysis.requirements.map((req, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-xl bg-slate-50 border border-gray-200 text-xs flex items-start gap-2 text-gray-800 font-medium"
                >
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                  <span>{req}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
