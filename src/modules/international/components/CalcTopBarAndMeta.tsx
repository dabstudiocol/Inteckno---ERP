import React from 'react';
import { Globe, Sparkles, ArrowRight, Printer, Database, Settings } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type {
  InternationalCalculationState,
  QuoteCostBreakdown,
  CurrencyCode,
  GlobalOpportunity,
  AiHsCodeRecommendation,
} from '../types';
import type { Partner, CRMContact } from '../../../types';

interface CalcTopBarAndMetaProps {
  initialOpportunity?: GlobalOpportunity | null;
  state: InternationalCalculationState;
  setState: React.Dispatch<React.SetStateAction<InternationalCalculationState>>;
  breakdown: QuoteCostBreakdown;
  volumeFitPct: number;
  quoteTitle: string;
  setQuoteTitle: (v: string) => void;
  clientName: string;
  setClientName: (v: string) => void;
  partners: Partner[];
  contacts: CRMContact[];
  originCountryOptions: string[];
  destinationCountryOptions: string[];
  handleDestinationCountryChange: (country: string) => void;
  showInspector: boolean;
  setShowInspector: (v: boolean) => void;
  hasGeminiApiKey: boolean;
  onOpenApiKeyModal: () => void;
  onSendToCrm: () => void;
  isSendingToCrm: boolean;
  aiCustomsResult: AiHsCodeRecommendation | null;
  onSendOemRequisition: () => void;
  onOpenPdfModal: () => void;
  onOpenConfigModal: () => void;
  onBackToRadar: () => void;
}

export const CalcTopBarAndMeta: React.FC<CalcTopBarAndMetaProps> = ({
  initialOpportunity,
  state,
  setState,
  breakdown,
  volumeFitPct,
  quoteTitle,
  setQuoteTitle,
  clientName,
  setClientName,
  partners,
  contacts,
  originCountryOptions,
  destinationCountryOptions,
  handleDestinationCountryChange,
  showInspector,
  setShowInspector,
  hasGeminiApiKey,
  onOpenApiKeyModal,
  onSendToCrm,
  isSendingToCrm,
  onSendOemRequisition,
  onOpenPdfModal,
  onOpenConfigModal,
  onBackToRadar,
}) => {
  return (
    <>
      {initialOpportunity && (
        <div className="bg-sky-50 border border-sky-200 text-sky-900 px-4 py-2.5 rounded-2xl flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span>
              Cotización vinculada a la licitación del Radar: <strong>{initialOpportunity.title}</strong> (
              {initialOpportunity.entity})
            </span>
          </div>
          <button
            type="button"
            onClick={onBackToRadar}
            className="text-[#00668F] font-bold hover:underline flex items-center gap-1 cursor-pointer bg-white px-2.5 py-1 rounded-lg border border-sky-200"
          >
            <span>Volver al Radar</span>
            <ArrowRight size={11} />
          </button>
        </div>
      )}

      {/* Barra Superior */}
      <div className="bg-white p-3 rounded-2xl shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 bg-slate-100/80 px-3 py-1.5 rounded-xl text-xs">
          <span className="text-slate-500 font-bold shrink-0">Moneda Cotización:</span>
          <div className="w-36">
            <CreatableSelect
              value={state.quoteCurrency}
              onChange={(val) => {
                if (val) setState({ ...state, quoteCurrency: val as CurrencyCode });
              }}
              options={[
                { id: 'USD', name: 'USD ($ Dólar)', code: 'USD' },
                { id: 'EUR', name: 'EUR (€ Euro)', code: 'EUR' },
                { id: 'COP', name: 'COP ($ Pesos Col)', code: 'COP' },
                { id: 'MXN', name: 'MXN ($ Pesos Mex)', code: 'MXN' },
                { id: 'CLP', name: 'CLP ($ Pesos Ch)', code: 'CLP' },
                { id: 'PEN', name: 'PEN (S/ Soles)', code: 'PEN' },
                { id: 'BOB', name: 'BOB (Bs. Bolivianos)', code: 'BOB' },
                { id: 'CHF', name: 'CHF (Franco Suizo)', code: 'CHF' },
              ]}
              placeholder="Moneda..."
              allowCustomText={false}
              inputClassName="bg-white font-bold text-[#00668F] py-1 px-2.5 rounded-lg border-0 shadow-2xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInspector(!showInspector)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              showInspector ? 'bg-sky-100 text-[#00668F]' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
            }`}
          >
            <Database size={14} className={showInspector ? 'text-[#00668F]' : 'text-slate-500'} />
            <span>{showInspector ? 'Ocultar Fuentes IA' : 'Fuentes & TRMs IA'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenApiKeyModal}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              hasGeminiApiKey
                ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            <Sparkles size={14} className={hasGeminiApiKey ? 'text-emerald-600' : 'text-amber-600'} />
            <span>{hasGeminiApiKey ? 'IA Gemini Activa' : 'IA Modo Local'}</span>
          </button>

          <button
            type="button"
            onClick={onSendToCrm}
            disabled={isSendingToCrm}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-transform active:scale-95 cursor-pointer disabled:opacity-50"
          >
            <ArrowRight size={15} />
            <span>{isSendingToCrm ? 'Enviando...' : 'Enviar al CRM'}</span>
          </button>

          <button
            type="button"
            onClick={onSendOemRequisition}
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition-transform active:scale-95 cursor-pointer"
          >
            <ArrowRight size={14} />
            <span>Solicitud OEM</span>
          </button>

          <button
            type="button"
            onClick={onOpenPdfModal}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#00668F] hover:bg-[#005073] text-white rounded-xl text-xs font-bold shadow-xs transition-transform active:scale-95 cursor-pointer"
          >
            <Printer size={15} />
            <span>Generar Oferta PDF</span>
          </button>

          <button
            type="button"
            onClick={onOpenConfigModal}
            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-[#00668F] hover:bg-slate-50 transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer"
          >
            <Settings size={16} />
            <span className="hidden sm:inline">Configuración</span>
          </button>
        </div>
      </div>

      {/* Tarjeta KPI Ejecutiva */}
      <div className="bg-[#0B1E28] text-white p-4 sm:p-5 rounded-2xl shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap inline-flex items-center justify-center text-center leading-none text-[10px] uppercase tracking-wider font-extrabold px-2.5 py-1 rounded-full bg-[#00668F] text-white shrink-0">
              Incoterm {state.selectedIncoterm} 2020
            </span>
            <span className="text-xs text-slate-300 font-medium">
              Destino: <strong className="text-white">{state.destinationCountry || 'Por definir'}</strong> (
              {state.destinationCity || 'Ciudad por definir'})
            </span>
          </div>
          <div className="flex items-baseline gap-2">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              ${breakdown.selectedIncotermPriceUSD.toLocaleString()}{' '}
              <span className="text-xs sm:text-sm font-normal text-slate-300">USD</span>
            </h2>
            {state.quoteCurrency !== 'USD' && (
              <span className="text-base sm:text-lg font-bold text-emerald-300">
                ≈ {breakdown.selectedIncotermPriceTargetCurrency.toLocaleString()} {state.quoteCurrency}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 font-medium">
            Costo Directo Inteckno: ${breakdown.totalCostIntecknoUSD.toLocaleString()} USD
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-6 pt-3 lg:pt-0 border-t border-slate-700/60 lg:border-t-0 lg:border-l lg:border-slate-700/60 lg:pl-6 text-left">
          <div className="space-y-0.5">
            <span className="text-[10px] text-emerald-400 font-bold block uppercase tracking-wider">
              Utilidad Neta Real
            </span>
            <div className="text-base sm:text-lg font-black text-emerald-300">
              +${breakdown.totalProfitIntecknoUSD.toLocaleString()} USD
            </div>
            <span className="text-[10px] text-slate-400 font-medium block">
              +${(breakdown.totalProfitIntecknoCOP / 1_000_000).toFixed(1)}M COP ({breakdown.netMarginPct}% margen)
            </span>
          </div>

          <div className="space-y-0.5">
            <span className="text-[10px] text-sky-300 font-bold block uppercase tracking-wider">
              Carga Consolidada
            </span>
            <div className="text-xs sm:text-sm font-bold text-white">
              {breakdown.totalGrossWeightKg.toLocaleString()} kg | {breakdown.totalCBM} CBM
            </div>
            <span className="text-[10px] text-slate-400 block font-medium">
              Ocupación: {volumeFitPct}% del {state.targetContainer.toUpperCase()}
            </span>
          </div>
        </div>
      </div>

      {/* Datos de la Cotización */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center gap-2.5 pb-1">
          <div className="p-2.5 bg-sky-50 text-[#00668F] rounded-2xl font-bold">
            <Globe size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Datos de la Cotización & Ruta Comercial</h3>
            <p className="text-[11px] text-slate-500">
              Personaliza la máquina o repuestos, la entidad compradora y el país destino
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-gray-700 mb-1">
              Nombre del Proyecto / Equipo Cotizado
            </label>
            <input
              type="text"
              value={quoteTitle}
              onChange={(e) => setQuoteTitle(e.target.value)}
              placeholder="Ej: Grupo Motriz 450 kW con Reductor Epicicloidal..."
              className="w-full h-11 px-3.5 py-0 bg-slate-100 rounded-xl font-semibold text-xs text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#00668F]/25"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-gray-700 mb-1">Cliente / Entidad Operadora</label>
            <CreatableSelect
              value={clientName}
              onChange={(val) => setClientName(val)}
              options={[
                ...partners
                  .filter((p) => p.type === 'customer' || p.type === 'both')
                  .map((p) => ({ id: p.id, name: p.name, code: p.country })),
                ...contacts.map((c) => ({ id: c.id, name: `${c.company} (${c.name})`, code: c.country })),
              ]}
              placeholder="Seleccionar cliente del CRM o escribir..."
              allowCustomText={true}
              inputClassName="h-11 px-3.5 bg-slate-100 rounded-xl font-semibold text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 mb-1">País de Origen (Fabricación)</label>
            <CreatableSelect
              value={state.originCountry}
              onChange={(val) => setState({ ...state, originCountry: val })}
              options={originCountryOptions}
              placeholder="País de origen..."
              allowCustomText={true}
              inputClassName="h-11 px-3.5 bg-slate-100 rounded-xl font-semibold text-xs text-slate-800"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 mb-1">País de Destino</label>
            <CreatableSelect
              value={state.destinationCountry}
              onChange={(val) => handleDestinationCountryChange(val)}
              options={destinationCountryOptions}
              placeholder="País de destino..."
              allowCustomText={true}
              inputClassName="h-11 px-3.5 bg-slate-100 rounded-xl font-bold text-xs text-[#00668F]"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-[11px] font-bold text-gray-700 mb-1">
              Ciudad / Puerto / Estación de Destino
            </label>
            <input
              type="text"
              value={state.destinationCity}
              onChange={(e) => setState({ ...state, destinationCity: e.target.value })}
              placeholder="Ej: Ciudad de México (Cablebús Línea 3)"
              className="w-full h-11 px-3.5 py-0 bg-slate-100 rounded-xl font-semibold text-xs text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#00668F]/25"
            />
          </div>
        </div>
      </div>
    </>
  );
};
