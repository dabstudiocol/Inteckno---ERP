import React from 'react';
import { Scale, DollarSign, ShieldCheck, FileCheck2, Sparkles, Coins, RefreshCw } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type {
  InternationalCalculationState,
  QuoteCostBreakdown,
  AiHsCodeRecommendation,
} from '../types';

interface CalcCustomsFinanceSectionProps {
  state: InternationalCalculationState;
  setState: React.Dispatch<React.SetStateAction<InternationalCalculationState>>;
  breakdown: QuoteCostBreakdown;
  aiLoadingCustoms: boolean;
  aiCustomsQuery: string;
  setAiCustomsQuery: (q: string) => void;
  aiCustomsResult: AiHsCodeRecommendation | null;
  handleRunAiCustoms: () => void;
  handleApplyAiCustoms: () => void;
  isLoadingForex: boolean;
  handleRefreshForex: () => void;
  onOpenInspector: () => void;
  aiLoadingCompliance: boolean;
  aiComplianceSummary: string | null;
  handleRunAiCompliance: () => void;
}

export const CalcCustomsFinanceSection: React.FC<CalcCustomsFinanceSectionProps> = ({
  state,
  setState,
  breakdown,
  aiLoadingCustoms,
  aiCustomsQuery,
  setAiCustomsQuery,
  aiCustomsResult,
  handleRunAiCustoms,
  handleApplyAiCustoms,
  isLoadingForex,
  handleRefreshForex,
  onOpenInspector,
  aiLoadingCompliance,
  aiComplianceSummary,
  handleRunAiCompliance,
}) => {
  return (
    <div className="xl:col-span-5 space-y-6">
      {/* MÓDULO 3: ADUANERO E IMPUESTOS (TLC & HS CODE) */}
      <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-amber-50 text-amber-700 rounded-2xl font-bold">
              <Scale size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">3. Módulo Aduanero e Impuestos</h3>
              <p className="text-[11px] text-slate-500">
                Partida arancelaria (HS Code) y beneficios de Tratados de Libre Comercio (TLC)
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] font-bold text-gray-700 mb-0.5">
                Partida Arancelaria (HS Code)
              </label>
              <input
                type="text"
                value={state.hsCode}
                onChange={(e) => setState({ ...state, hsCode: e.target.value })}
                className="w-full p-2 rounded-xl border border-gray-300 bg-white font-mono font-bold text-[#00668F]"
                placeholder="8428.60.00"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-gray-700 mb-0.5">Arancel General (%)</label>
              <input
                type="number"
                step="0.5"
                value={state.baseDutyPct || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, baseDutyPct: Number(e.target.value) })}
                className="w-full p-2 rounded-xl border border-gray-300 bg-white font-bold text-center"
              />
            </div>
          </div>

          <div
            className={`p-3 rounded-xl border transition-all ${
              state.isFtaApplied
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-slate-50 border-gray-200 text-gray-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer font-bold text-xs">
                <input
                  type="checkbox"
                  checked={state.isFtaApplied}
                  onChange={(e) => setState({ ...state, isFtaApplied: e.target.checked })}
                  className="w-4 h-4 rounded accent-emerald-600"
                />
                <span>Activar Beneficio Tratado de Libre Comercio (TLC)</span>
              </label>
              {state.isFtaApplied && (
                <span className="text-[10px] font-extrabold bg-emerald-600 text-white px-2 py-0.5 rounded-full">
                  Arancel: 0%
                </span>
              )}
            </div>

            {state.isFtaApplied && (
              <div className="mt-2 text-[10.5px] text-emerald-800 space-y-1">
                <div className="font-semibold">Acuerdo: {state.ftaAgreementName}</div>
                <div className="bg-white/80 p-2 rounded-lg border border-emerald-200 flex items-center gap-1.5 font-medium">
                  <FileCheck2 size={14} className="text-emerald-700 shrink-0" />
                  <span>
                    Recordatorio: Emitir <strong>Certificado de Origen oficial</strong> con valor agregado
                    nacional antes del zarpe.
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 space-y-2">
            <span className="font-bold text-amber-900 text-xs flex items-center gap-1">
              <Sparkles size={14} className="text-amber-600" />
              <span>Asistente de Clasificación Arancelaria con IA</span>
            </span>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="Describa la pieza (ej: mordaza desembragable, bomba hidráulica)..."
                value={aiCustomsQuery}
                onChange={(e) => setAiCustomsQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleRunAiCustoms();
                  }
                }}
                className="flex-1 text-xs p-2 rounded-xl border border-gray-300 bg-white"
              />
              <button
                type="button"
                onClick={handleRunAiCustoms}
                disabled={aiLoadingCustoms}
                className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                {aiLoadingCustoms ? 'Buscando...' : 'Clasificar'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span className="text-[10px] text-gray-500 font-semibold">Ejemplos rápidos:</span>
              {[
                'Bomba hidráulica de tensión',
                'Mordaza desembragable 10pax',
                'Bobina cable acero 52mm',
                'Motor eléctrico 450kW',
                'Balancín de 8 poleas',
              ].map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setAiCustomsQuery(ex)}
                  className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100/80 hover:bg-amber-200 text-amber-900 font-medium transition-colors cursor-pointer"
                >
                  {ex}
                </button>
              ))}
            </div>

            {aiCustomsResult && (
              <div className="p-2.5 bg-white rounded-xl border border-amber-200 text-xs space-y-1.5">
                <div className="flex justify-between items-center font-bold">
                  <span className="text-[#00668F] font-mono">HS: {aiCustomsResult.hsCode}</span>
                  <span className="text-emerald-700">
                    TLC: {aiCustomsResult.hasFtaAgreement ? 'Disponible (0%)' : 'No'}
                  </span>
                </div>
                <p className="text-[11px] text-gray-700 font-medium">{aiCustomsResult.nomenclatureTitle}</p>
                <p className="text-[10px] text-gray-500">{aiCustomsResult.rationale}</p>
                <button
                  type="button"
                  onClick={handleApplyAiCustoms}
                  className="w-full mt-1 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-[11px] cursor-pointer"
                >
                  Aplicar Partida y TLC
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MÓDULO 4: FINANCIERO Y GESTIÓN DE RIESGO CAMBIARIO */}
      <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-purple-50 text-purple-700 rounded-2xl font-bold">
              <DollarSign size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">4. Módulo Financiero y Gestión de Riesgo</h3>
              <p className="text-[11px] text-slate-500">
                Cobertura cambiaria, cartas de crédito y costo de financiamiento
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div className="p-3.5 bg-slate-50/80 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <Coins size={14} className="text-[#00668F]" />
                <span>Tasas de Cambio Oficiales (TRM Activa)</span>
              </div>
              <button
                type="button"
                onClick={handleRefreshForex}
                disabled={isLoadingForex}
                className="text-[11px] font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw size={11} className={isLoadingForex ? 'animate-spin' : ''} />
                <span>{isLoadingForex ? 'Actualizando...' : 'Actualizar TRM'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              <div className="bg-white p-2 rounded-xl shadow-2xs">
                <span className="text-[10px] text-slate-400 block font-bold">USD / COP</span>
                <span className="text-xs font-black text-slate-900">
                  ${state.exchangeRates.COP.toLocaleString()}
                </span>
              </div>
              <div className="bg-white p-2 rounded-xl shadow-2xs">
                <span className="text-[10px] text-slate-400 block font-bold">USD / MXN</span>
                <span className="text-xs font-black text-slate-900">${state.exchangeRates.MXN}</span>
              </div>
              <div className="bg-white p-2 rounded-xl shadow-2xs">
                <span className="text-[10px] text-slate-400 block font-bold">EUR / USD</span>
                <span className="text-xs font-black text-slate-900">€{state.exchangeRates.EUR}</span>
              </div>
              <div className="bg-white p-2 rounded-xl shadow-2xs">
                <span className="text-[10px] text-slate-400 block font-bold">USD / CLP</span>
                <span className="text-xs font-black text-slate-900">
                  ${state.exchangeRates.CLP.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[10.5px] text-slate-500 pt-1">
              <span>Fuentes: BanRep, Banxico, BCE, BCCh</span>
              <button
                type="button"
                onClick={onOpenInspector}
                className="text-[#00668F] font-bold hover:underline"
              >
                Ver trazabilidad y fuentes completas
              </button>
            </div>
          </div>

          <div>
            <div className="flex justify-between font-bold text-gray-700 mb-1">
              <span>Margen de Cobertura Cambiaria (Forex Buffer):</span>
              <span className="text-[#00668F]">
                +{state.forexRiskMarginPct}% (+${breakdown.forexRiskBufferUSD.toLocaleString()} USD)
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="5"
              step="0.5"
              value={state.forexRiskMarginPct}
              onChange={(e) => setState({ ...state, forexRiskMarginPct: Number(e.target.value) })}
              className="w-full accent-[#00668F] cursor-pointer"
            />
            <span className="text-[10px] text-gray-400 block">
              Protege la cotización contra fluctuaciones de TRM durante 30 a 60 días de vigencia de oferta.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="p-2.5 bg-slate-50 rounded-xl space-y-1">
              <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.hasLetterOfCredit}
                  onChange={(e) => setState({ ...state, hasLetterOfCredit: e.target.checked })}
                  className="rounded accent-[#00668F]"
                />
                <span>Carta de Crédito (L/C)</span>
              </label>
              {state.hasLetterOfCredit && (
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-[10px] text-gray-500">Costo:</span>
                  <input
                    type="number"
                    step="0.1"
                    value={state.letterOfCreditCostPct || ''}
                    placeholder="0"
                    onChange={(e) => setState({ ...state, letterOfCreditCostPct: Number(e.target.value) })}
                    className="w-14 p-1 rounded border border-gray-300 text-center font-bold"
                  />
                  <span className="text-[10px] font-bold text-gray-600">%</span>
                </div>
              )}
            </div>

            <div className="p-2.5 bg-slate-50 rounded-xl space-y-1">
              <label className="flex items-center gap-1.5 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={state.hasBankGuarantee}
                  onChange={(e) => setState({ ...state, hasBankGuarantee: e.target.checked })}
                  className="rounded accent-[#00668F]"
                />
                <span>Póliza / Garantía Bancaria</span>
              </label>
              {state.hasBankGuarantee && (
                <div className="flex items-center gap-1 mt-1">
                  <span className="text-[10px] text-gray-500">$ USD:</span>
                  <input
                    type="number"
                    value={state.bankGuaranteeCostUSD || ''}
                    placeholder="0"
                    onChange={(e) => setState({ ...state, bankGuaranteeCostUSD: Number(e.target.value) })}
                    className="w-20 p-1 rounded border border-gray-300 text-center font-bold"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="p-2.5 bg-slate-50 rounded-xl flex items-center justify-between gap-2">
            <div>
              <span className="font-bold text-slate-800 block">Financiamiento Comercial:</span>
              <span className="text-[10px] text-gray-500">Plazo de pago diferido a cliente</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-44">
                <CreatableSelect
                  value={
                    state.creditTermDays === 0
                      ? 'De contado (0 días)'
                      : state.creditTermDays === 30
                        ? '30 Días'
                        : state.creditTermDays === 60
                          ? '60 Días'
                          : state.creditTermDays === 90
                            ? '90 Días'
                            : '120 Días'
                  }
                  onChange={(val) => {
                    if (val === '30 Días') setState({ ...state, creditTermDays: 30 });
                    else if (val === '60 Días') setState({ ...state, creditTermDays: 60 });
                    else if (val === '90 Días') setState({ ...state, creditTermDays: 90 });
                    else if (val === '120 Días') setState({ ...state, creditTermDays: 120 });
                    else setState({ ...state, creditTermDays: 0 });
                  }}
                  options={['De contado (0 días)', '30 Días', '60 Días', '90 Días', '120 Días']}
                  placeholder="Plazo..."
                  allowCustomText={false}
                  inputClassName="p-1 rounded-lg border border-gray-300 bg-white font-bold text-xs"
                />
              </div>
              {state.creditTermDays > 0 && (
                <span className="text-xs font-bold text-purple-700">
                  +${breakdown.financingCostUSD.toLocaleString()} USD
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MÓDULO 5: CUMPLIMIENTO TÉCNICO (COMPLIANCE INTERNACIONAL) */}
      <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-rose-50 text-rose-700 rounded-2xl font-bold">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">5. Módulo de Cumplimiento Técnico (Compliance)</h3>
              <p className="text-[11px] text-slate-500">
                Validación de normativas obligatorias (ASME B77, Marcado CE, NTC 5957, NOM)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunAiCompliance}
            disabled={aiLoadingCompliance}
            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={aiLoadingCompliance ? 'animate-spin' : ''} />
            <span>{aiLoadingCompliance ? 'Auditando...' : 'Auditar con IA'}</span>
          </button>
        </div>

        {aiComplianceSummary && (
          <div className="p-3 bg-rose-50/80 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-start gap-2">
            <Sparkles size={16} className="text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">Dictamen de Auditoría de IA ({state.destinationCountry}):</div>
              <p className="text-[11px] text-rose-800 leading-relaxed">{aiComplianceSummary}</p>
            </div>
          </div>
        )}

        <div className="space-y-2.5 text-xs">
          {state.complianceStandards.map((std) => (
            <div
              key={std.id}
              className={`p-3 rounded-xl border transition-all ${
                std.selected ? 'bg-sky-50/60 border-sky-300' : 'bg-slate-50 border-gray-200 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={std.selected}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setState((prev) => ({
                        ...prev,
                        complianceStandards: prev.complianceStandards.map((s) =>
                          s.id === std.id ? { ...s, selected: val } : s
                        ),
                      }));
                    }}
                    className="mt-0.5 rounded accent-[#00668F]"
                  />
                  <div>
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{std.code}</span>
                      {std.mandatory && (
                        <span className="text-[9px] bg-rose-100 text-rose-700 px-1.5 py-0.2 rounded font-bold uppercase">
                          Obligatoria en {state.destinationCountry}
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] text-slate-600 mt-0.5">{std.name}</div>
                  </div>
                </label>
                <span className="font-extrabold text-[#00668F] shrink-0">
                  +${std.estimatedCostUSD.toLocaleString()} USD
                </span>
              </div>
              <p className="text-[10px] text-slate-500 mt-1.5 pl-6">{std.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
