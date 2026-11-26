import React from 'react';
import { Box, Plus, Trash2, Sparkles, RefreshCw } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type {
  InternationalCalculationState,
  UnitSystem,
  AiPackagingRecommendation,
} from '../types';

interface CalcLogisticsSectionProps {
  state: InternationalCalculationState;
  setState: React.Dispatch<React.SetStateAction<InternationalCalculationState>>;
  cargoMetrics: {
    totalCBM: number;
    totalGrossWeightKg: number;
  };
  currentContainerSpec: {
    maxCBM: number;
    maxPayloadKg: number;
  };
  volumeFitPct: number;
  weightFitPct: number;
  toggleUnitSystem: (newSystem: UnitSystem) => void;
  handleAddPackage: () => void;
  handleRemovePackage: (id: string) => void;
  aiLoadingLogistics: boolean;
  aiLogisticsResult: AiPackagingRecommendation | null;
  handleRunAiLogistics: () => void;
  handleApplyAiLogistics: () => void;
}

export const CalcLogisticsSection: React.FC<CalcLogisticsSectionProps> = ({
  state,
  setState,
  cargoMetrics,
  currentContainerSpec,
  volumeFitPct,
  weightFitPct,
  toggleUnitSystem,
  handleAddPackage,
  handleRemovePackage,
  aiLoadingLogistics,
  aiLogisticsResult,
  handleRunAiLogistics,
  handleApplyAiLogistics,
}) => {
  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-sky-50 text-[#00668F] rounded-2xl font-bold">
            <Box size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">1. Módulo Logístico (Dimensiones & Cubicaje)</h3>
            <p className="text-[11px] text-slate-500">
              Calcula volumen CBM, peso volumétrico y ocupación en contenedor
            </p>
          </div>
        </div>

        {/* Selector Métrico vs Imperial */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => toggleUnitSystem('metric')}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              state.unitSystem === 'metric'
                ? 'bg-white text-[#00668F] shadow-xs'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            Métrico (cm, kg)
          </button>
          <button
            type="button"
            onClick={() => toggleUnitSystem('imperial')}
            className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
              state.unitSystem === 'imperial'
                ? 'bg-white text-[#00668F] shadow-xs'
                : 'text-gray-500 hover:text-gray-900'
            }`}
          >
            Imperial (in, lbs)
          </button>
        </div>
      </div>

      {/* Lista de Bultos / Componentes */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-bold text-gray-700">
          <span>Lista de Carga y Bultos ({state.packages.length} ítems):</span>
          <button
            type="button"
            onClick={handleAddPackage}
            className="flex items-center gap-1 text-[#00668F] hover:text-[#005073] cursor-pointer"
          >
            <Plus size={14} />
            <span>Añadir Bulto</span>
          </button>
        </div>

        {state.packages.map((pkg, idx) => (
          <div
            key={pkg.id}
            className="p-3 bg-slate-50/80 rounded-xl border border-gray-200/80 space-y-2.5 text-xs transition-all hover:border-gray-300"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-800 text-[11px]">Bulto #{idx + 1}</span>
              <input
                type="text"
                value={pkg.description}
                onChange={(e) => {
                  const val = e.target.value;
                  setState((prev) => ({
                    ...prev,
                    packages: prev.packages.map((p) => (p.id === pkg.id ? { ...p, description: val } : p)),
                  }));
                }}
                className="flex-1 text-xs p-1.5 rounded-lg border border-gray-300 bg-white font-medium focus:outline-none focus:border-[#00668F]"
                placeholder="Descripción de la pieza o maquinaria..."
              />
              {state.packages.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemovePackage(pkg.id)}
                  className="text-gray-400 hover:text-red-600 p-1 cursor-pointer"
                  title="Eliminar bulto"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <label className="text-[10px] text-gray-500 block">
                  Largo ({state.unitSystem === 'metric' ? 'cm' : 'in'})
                </label>
                <input
                  type="number"
                  min="1"
                  value={pkg.length || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setState((prev) => ({
                      ...prev,
                      packages: prev.packages.map((p) => (p.id === pkg.id ? { ...p, length: val } : p)),
                    }));
                  }}
                  className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-bold text-center"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 block">
                  Ancho ({state.unitSystem === 'metric' ? 'cm' : 'in'})
                </label>
                <input
                  type="number"
                  min="1"
                  value={pkg.width || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setState((prev) => ({
                      ...prev,
                      packages: prev.packages.map((p) => (p.id === pkg.id ? { ...p, width: val } : p)),
                    }));
                  }}
                  className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-bold text-center"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 block">
                  Alto ({state.unitSystem === 'metric' ? 'cm' : 'in'})
                </label>
                <input
                  type="number"
                  min="1"
                  value={pkg.height || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setState((prev) => ({
                      ...prev,
                      packages: prev.packages.map((p) => (p.id === pkg.id ? { ...p, height: val } : p)),
                    }));
                  }}
                  className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-bold text-center"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 block">
                  Peso Unit. ({state.unitSystem === 'metric' ? 'kg' : 'lbs'})
                </label>
                <input
                  type="number"
                  min="1"
                  value={pkg.weight || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setState((prev) => ({
                      ...prev,
                      packages: prev.packages.map((p) => (p.id === pkg.id ? { ...p, weight: val } : p)),
                    }));
                  }}
                  className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-bold text-center text-[#00668F]"
                />
              </div>
              <div>
                <label className="text-[10px] text-gray-500 block">Cantidad</label>
                <input
                  type="number"
                  min="1"
                  value={pkg.quantity || ''}
                  placeholder="1"
                  onChange={(e) => {
                    const val = Math.max(1, Number(e.target.value));
                    setState((prev) => ({
                      ...prev,
                      packages: prev.packages.map((p) => (p.id === pkg.id ? { ...p, quantity: val } : p)),
                    }));
                  }}
                  className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-bold text-center"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1 text-[11px] text-gray-600">
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pkg.fragile}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setState((prev) => ({
                      ...prev,
                      packages: prev.packages.map((p) => (p.id === pkg.id ? { ...p, fragile: val } : p)),
                    }));
                  }}
                  className="rounded accent-[#00668F]"
                />
                <span>Frágil</span>
              </label>
              <label className="flex items-center gap-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pkg.moistureSensitive}
                  onChange={(e) => {
                    const val = e.target.checked;
                    setState((prev) => ({
                      ...prev,
                      packages: prev.packages.map((p) => (p.id === pkg.id ? { ...p, moistureSensitive: val } : p)),
                    }));
                  }}
                  className="rounded accent-[#00668F]"
                />
                <span>Sensible a Humedad/Salitre</span>
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* Resumen de Espacio & Ocupación en Contenedor */}
      <div className="p-4 bg-slate-100/80 rounded-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold text-slate-800">Cálculo Automático de Espacio & Capacidad:</span>
          <div className="flex items-center gap-2">
            <span className="text-gray-500 font-medium shrink-0">Contenedor Seleccionado:</span>
            <div className="w-64">
              <CreatableSelect
                value={
                  state.targetContainer === '20ft'
                    ? '20ft Standard (33.2 m³ / 28 ton)'
                    : state.targetContainer === '40ft'
                      ? '40ft Standard (67.7 m³ / 26.6 ton)'
                      : state.targetContainer === '40hc'
                        ? '40ft High Cube (76.4 m³ / 26.4 ton)'
                        : 'Flat Rack (Sobredimensionado)'
                }
                onChange={(val) => {
                  if (val.includes('40ft Standard')) setState({ ...state, targetContainer: '40ft' });
                  else if (val.includes('40ft High Cube')) setState({ ...state, targetContainer: '40hc' });
                  else if (val.includes('Flat Rack')) setState({ ...state, targetContainer: 'flat_rack' });
                  else setState({ ...state, targetContainer: '20ft' });
                }}
                options={[
                  '20ft Standard (33.2 m³ / 28 ton)',
                  '40ft Standard (67.7 m³ / 26.6 ton)',
                  '40ft High Cube (76.4 m³ / 26.4 ton)',
                  'Flat Rack (Sobredimensionado)',
                ]}
                placeholder="Contenedor..."
                allowCustomText={false}
                inputClassName="p-1 rounded-lg border border-gray-300 bg-white font-bold text-xs"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <div className="flex justify-between font-semibold text-slate-700 mb-1">
              <span>Ocupación por Volumen (CBM):</span>
              <span className="font-bold text-[#00668F]">
                {volumeFitPct}% ({cargoMetrics.totalCBM} m³)
              </span>
            </div>
            <div className="progress-track w-full bg-slate-200 h-2.5 rounded-full overflow-hidden relative">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  volumeFitPct > 90 ? 'bg-amber-500' : 'bg-[#00668F]'
                }`}
                style={{ width: `${Math.min(100, volumeFitPct)}%` }}
              />
            </div>
            <span className="text-[10px] text-gray-500 mt-0.5 block">
              Capacidad máxima: {currentContainerSpec.maxCBM} CBM
            </span>
          </div>

          <div>
            <div className="flex justify-between font-semibold text-slate-700 mb-1">
              <span>Ocupación por Peso (Payload):</span>
              <span className={`font-bold ${weightFitPct > 90 ? 'text-rose-600' : 'text-emerald-700'}`}>
                {weightFitPct}% ({cargoMetrics.totalGrossWeightKg.toLocaleString()} kg)
              </span>
            </div>
            <div className="progress-track w-full bg-slate-200 h-2.5 rounded-full overflow-hidden relative">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  weightFitPct > 90 ? 'bg-rose-500' : 'bg-emerald-600'
                }`}
                style={{ width: `${Math.min(100, weightFitPct)}%` }}
              />
            </div>
            <span className="text-[10px] text-gray-500 mt-0.5 block">
              Carga útil máxima: {currentContainerSpec.maxPayloadKg.toLocaleString()} kg
            </span>
          </div>
        </div>
      </div>

      {/* Asistente de IA */}
      <div className="p-4 bg-sky-50/70 rounded-xl border border-sky-200/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 font-bold text-xs text-[#00668F]">
            <Sparkles size={16} className="text-[#00668F]" />
            <span>Asistente de IA: Recomendador de Embalaje y Modalidad Óptima</span>
          </div>
          <button
            type="button"
            onClick={handleRunAiLogistics}
            disabled={aiLoadingLogistics}
            className="px-3 py-1.5 bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold rounded-xl transition-all shadow-2xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={aiLoadingLogistics ? 'animate-spin' : ''} />
            <span>{aiLoadingLogistics ? 'Analizando carga con IA...' : 'Analizar con IA'}</span>
          </button>
        </div>

        {aiLogisticsResult ? (
          <div className="p-3 bg-white rounded-xl border border-sky-200 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 text-sm">{aiLogisticsResult.packagingName}</span>
              <span className="font-extrabold text-[#00668F]">
                ${aiLogisticsResult.packagingCostUSD.toLocaleString()} USD
              </span>
            </div>
            <p className="text-slate-600 text-[11px] leading-relaxed">{aiLogisticsResult.rationale}</p>
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div>
                Modalidad sugerida:{' '}
                <strong className="text-emerald-700">{aiLogisticsResult.freightModeName}</strong> (
                {aiLogisticsResult.containerRecommendation.toUpperCase()})
              </div>
              <button
                type="button"
                onClick={handleApplyAiLogistics}
                className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors cursor-pointer"
              >
                Aplicar esta sugerencia al presupuesto
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">
            Haz clic en <strong>Analizar con IA</strong> para que nuestro motor industrial examine dimensiones,
            peso y riesgo de corrosión marítima, sugiriendo el embalaje óptimo (NIMF 15, VCI al vacío, cuna
            metálica) y la modalidad más económica (FCL, LCL o Aéreo).
          </p>
        )}
      </div>
    </div>
  );
};
