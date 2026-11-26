import React from 'react';
import { Ship, ShieldCheck, Calendar, Package } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type {
  InternationalCalculationState,
  QuoteCostBreakdown,
  Incoterm,
  ExportRegime,
} from '../types';
import type { EquipmentTool } from '../../../types';

interface CalcIncotermsSectionProps {
  state: InternationalCalculationState;
  setState: React.Dispatch<React.SetStateAction<InternationalCalculationState>>;
  breakdown: QuoteCostBreakdown;
  equipmentList?: EquipmentTool[];
}

export const CalcIncotermsSection: React.FC<CalcIncotermsSectionProps> = ({
  state,
  setState,
  breakdown,
  equipmentList = [],
}) => {
  const regime: ExportRegime = state.exportRegime || 'exportacion_definitiva';
  const isTemporalEnd = regime === 'exportacion_temporal_end';
  const linkedIds = state.linkedEquipmentIds || [];

  const toggleEquipment = (id: string) => {
    setState((prev) => {
      const current = prev.linkedEquipmentIds || [];
      const next = current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id];
      return { ...prev, linkedEquipmentIds: next };
    });
  };

  return (
    <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-2xl font-bold">
            <Ship size={18} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">2. Módulo de Costos en Cascada (Incoterms 2020)</h3>
            <p className="text-[11px] text-slate-500">
              Acumulación progresiva desde fábrica (EXW) hasta entrega final (DDP) o reimportación temporal
            </p>
          </div>
        </div>
      </div>

      {/* Selector de Régimen Aduanero: Exportación Definitiva vs Temporal END / Cuaderno ATA */}
      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
        <label className="block text-xs font-bold text-slate-800">
          Régimen Aduanero de Operación:
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, exportRegime: 'exportacion_definitiva' }))}
            className={`p-2.5 rounded-xl text-left text-xs border transition-all cursor-pointer ${
              !isTemporalEnd
                ? 'bg-[#00668F] text-white border-[#00668F] shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <div className="font-bold">Exportación Definitiva (Venta)</div>
            <div className={`text-[10px] mt-0.5 ${!isTemporalEnd ? 'text-sky-100' : 'text-slate-500'}`}>
              Transferencia definitiva de repuestos, cables o maquinaria con pago de aranceles en destino.
            </div>
          </button>

          <button
            type="button"
            onClick={() => setState((prev) => ({ ...prev, exportRegime: 'exportacion_temporal_end' }))}
            className={`p-2.5 rounded-xl text-left text-xs border transition-all cursor-pointer ${
              isTemporalEnd
                ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <div className="font-bold flex items-center gap-1.5">
              <ShieldCheck size={14} />
              <span>Exportación Temporal END / Cuaderno ATA</span>
            </div>
            <div className={`text-[10px] mt-0.5 ${isTemporalEnd ? 'text-indigo-100' : 'text-slate-500'}`}>
              Suspende aranceles e IVA de importación; suma póliza aduanera y logística de retorno.
            </div>
          </button>
        </div>

        {isTemporalEnd && (
          <div className="pt-2 border-t border-slate-200 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Número de Cuaderno ATA / DEX Temporal
                </label>
                <input
                  type="text"
                  value={state.ataCarnetNumber || ''}
                  onChange={(e) => setState((prev) => ({ ...prev, ataCarnetNumber: e.target.value }))}
                  placeholder="Ej: CO-ATA-2026-0041"
                  className="w-full p-2 rounded-lg border border-slate-300 bg-white font-semibold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-600 flex items-center gap-1 mb-0.5">
                  <Calendar size={11} />
                  <span>Fecha Límite de Reimportación</span>
                </label>
                <input
                  type="date"
                  value={state.reimportDeadlineDate || ''}
                  onChange={(e) => setState((prev) => ({ ...prev, reimportDeadlineDate: e.target.value }))}
                  className="w-full p-2 rounded-lg border border-slate-300 bg-white font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Póliza / Garantía Aduanera ($ USD)
                </label>
                <input
                  type="number"
                  min="0"
                  value={state.customsGuaranteeBondUSD || ''}
                  placeholder="0"
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, customsGuaranteeBondUSD: Number(e.target.value) }))
                  }
                  className="w-full p-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Flete de Retorno ($ USD)
                </label>
                <input
                  type="number"
                  min="0"
                  value={state.returnFreightUSD || ''}
                  placeholder="0"
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, returnFreightUSD: Number(e.target.value) }))
                  }
                  className="w-full p-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-600 block mb-0.5">
                  Agenciamiento Retorno ($ USD)
                </label>
                <input
                  type="number"
                  min="0"
                  value={state.returnBrokerageUSD || ''}
                  placeholder="0"
                  onChange={(e) =>
                    setState((prev) => ({ ...prev, returnBrokerageUSD: Number(e.target.value) }))
                  }
                  className="w-full p-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                />
              </div>
            </div>

            {/* Vincular equipos calibrados END/MRT */}
            <div>
              <label className="text-[10px] font-bold text-slate-600 flex items-center gap-1 mb-1">
                <Package size={11} />
                <span>Equipos Calibrados END / MRT Vinculados ({linkedIds.length} seleccionados)</span>
              </label>
              {equipmentList.length > 0 ? (
                <div className="max-h-28 overflow-y-auto bg-white border border-slate-200 rounded-lg p-2 space-y-1">
                  {equipmentList.map((eq) => {
                    const checked = linkedIds.includes(eq.id);
                    return (
                      <label key={eq.id} className="flex items-center gap-2 text-[11px] cursor-pointer hover:bg-slate-50 px-1.5 py-0.5 rounded">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleEquipment(eq.id)}
                          className="rounded accent-indigo-600"
                        />
                        <span className="font-semibold text-slate-800">{eq.name}</span>
                        <span className="text-slate-400 text-[10px]">({eq.serialNumber || eq.code || eq.id})</span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[11px] text-slate-500 bg-white border border-slate-200 rounded-lg p-2">
                  No hay equipos calibrados registrados en el inventario técnico.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Selector Visual de Incoterm */}
      <div>
        <label className="block text-xs font-bold text-gray-700 mb-2">
          Seleccionar Término de Venta Internacional (Incoterm Objetivo):
        </label>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {(['EXW', 'FOB', 'CFR', 'CIF', 'DAP', 'DDP'] as Incoterm[]).map((inc) => (
            <button
              key={inc}
              type="button"
              onClick={() => setState({ ...state, selectedIncoterm: inc })}
              className={`py-2 px-1 text-center rounded-xl text-xs font-bold transition-all cursor-pointer ${
                state.selectedIncoterm === inc
                  ? 'bg-[#00668F] text-white shadow-xs scale-102 ring-2 ring-[#00668F]/30'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {inc}
            </button>
          ))}
        </div>
      </div>

      {/* Cascada de Costos Editable */}
      <div className="space-y-3 pt-2">
        {/* 1. EXW */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-900">1. Fábrica Inteckno (EXW)</span>
            <span className="font-extrabold text-[#00668F]">${breakdown.exwPriceUSD.toLocaleString()} USD</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-gray-500 block">Costo Fabricación / Materiales ($ USD)</label>
              <input
                type="number"
                value={state.manufacturingCostUSD || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, manufacturingCostUSD: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block">Margen Básico Fabricante (%)</label>
              <input
                type="number"
                step="0.5"
                value={state.baseMarginPct || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, baseMarginPct: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-bold text-emerald-700"
              />
            </div>
          </div>
        </div>

        {/* 2. FOB / FCA */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-900">2. Puesto a Bordo / Aduana Origen (FOB)</span>
            <span className="font-extrabold text-slate-800">${breakdown.fobPriceUSD.toLocaleString()} USD</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] text-gray-500 block">Embalaje Expo ($ USD)</label>
              <input
                type="number"
                value={state.packagingCostUSD || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, packagingCostUSD: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-medium"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block">Flete Origen a Puerto ($ USD)</label>
              <input
                type="number"
                value={state.inlandFreightOriginUSD || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, inlandFreightOriginUSD: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-medium"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block">THC + Aduana Origen ($ USD)</label>
              <input
                type="number"
                value={state.exportCustomsAndThcUSD || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, exportCustomsAndThcUSD: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-medium"
              />
            </div>
          </div>
        </div>

        {/* 3. CFR & CIF */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-900">3. Flete & Seguro Internacional (CIF)</span>
            <span className="font-extrabold text-slate-800">${breakdown.cifPriceUSD.toLocaleString()} USD</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-gray-500 block">Flete Internacional Marítimo/Aéreo ($ USD)</label>
              <input
                type="number"
                value={state.internationalFreightUSD || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, internationalFreightUSD: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-medium"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block">Tasa Seguro Póliza Todo Riesgo (%)</label>
              <input
                type="number"
                step="0.05"
                value={state.insuranceRatePct ?? ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, insuranceRatePct: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-medium"
              />
            </div>
          </div>
        </div>

        {/* 4. DAP */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-900">4. Llegada a Destino & Transporte en Destino (DAP)</span>
            <span className="font-extrabold text-slate-800">${breakdown.dapPriceUSD.toLocaleString()} USD</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-gray-500 block">Gastos Portuarios THC Destino ($ USD)</label>
              <input
                type="number"
                value={state.destinationThcAndPortUSD || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, destinationThcAndPortUSD: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-medium"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block">Flete Terrestre a Sitio en Destino ($ USD)</label>
              <input
                type="number"
                value={state.inlandFreightDestinationUSD || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, inlandFreightDestinationUSD: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-medium"
              />
            </div>
          </div>
        </div>

        {/* 5. DDP */}
        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
          <div className="flex justify-between items-center">
            <span className="font-bold text-slate-900">
              {isTemporalEnd
                ? '5. Entrega Temporal y Retorno (Cuaderno ATA / DDP)'
                : '5. Entrega con Derechos Pagados (DDP)'}
            </span>
            <span className="font-extrabold text-[#00668F]">${breakdown.ddpPriceUSD.toLocaleString()} USD</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-gray-500 block">Agente Aduanal Destino ($ USD)</label>
              <input
                type="number"
                value={state.destinationCustomsBrokerUSD || ''}
                placeholder="0"
                onChange={(e) => setState({ ...state, destinationCustomsBrokerUSD: Number(e.target.value) })}
                className="w-full p-1.5 rounded-lg border border-gray-300 bg-white font-medium"
              />
            </div>
            <div>
              <label className="text-[10px] text-gray-500 block">
                {isTemporalEnd ? 'Aranceles Suspendidos (Temporal END)' : 'Aranceles e Impuestos Destino'}
              </label>
              <div className="p-2 bg-white rounded-lg border border-gray-200 text-xs font-bold text-slate-800">
                {isTemporalEnd
                  ? `$0 USD (Suspendido: $${breakdown.dutySuspendedUSD.toLocaleString()} USD)`
                  : state.isFtaApplied
                    ? '0% (Exento por TLC)'
                    : `$${breakdown.importDutyUSD.toLocaleString()} USD (${state.baseDutyPct}%)`}
              </div>
            </div>
          </div>
          {isTemporalEnd && (
            <div className="text-[11px] text-indigo-800 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1.5 flex flex-wrap justify-between gap-2">
              <span>Póliza Aduanera: <strong>${breakdown.customsGuaranteeBondUSD.toLocaleString()} USD</strong></span>
              <span>Logística Retorno: <strong>${breakdown.returnLogisticsUSD.toLocaleString()} USD</strong></span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
