import React from 'react';
import { UniversalModuleConfigModal } from '../../components/common/UniversalModuleConfigModal';
import { formatCOP } from '../../core/services/trmService';
import type { LaborRatesConfig } from '../../core/services/moduleConfigService';

interface Props {
  isDetailedLaborMode: boolean;
  laborRates: LaborRatesConfig;
  baseSalaryCOP: number;
  baseHourlyRateCOP: number;
  calculatedLaborCostCOP: number;
  hours: number;
  setHours: (val: number) => void;
  quickHourMultiplier: number;
  setQuickHourMultiplier: (val: number) => void;
  hodHours: number;
  setHodHours: (val: number) => void;
  hedHours: number;
  setHedHours: (val: number) => void;
  rnHours: number;
  setRnHours: (val: number) => void;
  henHours: number;
  setHenHours: (val: number) => void;
  domHours: number;
  setDomHours: (val: number) => void;
  heddHours: number;
  setHeddHours: (val: number) => void;
  hendHours: number;
  setHendHours: (val: number) => void;
  isConfigModalOpen: boolean;
  setIsConfigModalOpen: (open: boolean) => void;
}

export const TimesheetRatesModal: React.FC<Props> = ({
  isDetailedLaborMode,
  laborRates,
  baseSalaryCOP,
  baseHourlyRateCOP,
  calculatedLaborCostCOP,
  hours,
  setHours,
  quickHourMultiplier,
  setQuickHourMultiplier,
  hodHours,
  setHodHours,
  hedHours,
  setHedHours,
  rnHours,
  setRnHours,
  henHours,
  setHenHours,
  domHours,
  setDomHours,
  heddHours,
  setHeddHours,
  hendHours,
  setHendHours,
  isConfigModalOpen,
  setIsConfigModalOpen,
}) => {
  const detailedFields = [
    { label: `Ordinarias (×${laborRates.hod})`, value: hodHours, setter: setHodHours },
    { label: `Ext. Diurnas (×${laborRates.hed})`, value: hedHours, setter: setHedHours },
    { label: `Rec. Nocturno (×${laborRates.rn})`, value: rnHours, setter: setRnHours },
    { label: `Ext. Nocturnas (×${laborRates.hen})`, value: henHours, setter: setHenHours },
    { label: `Dominical (×${laborRates.dom})`, value: domHours, setter: setDomHours },
    { label: `Ext. Dom. D. (×${laborRates.hedd})`, value: heddHours, setter: setHeddHours },
    { label: `Ext. Dom. N. (×${laborRates.hend})`, value: hendHours, setter: setHendHours },
  ];

  return (
    <>
      {isDetailedLaborMode ? (
        <div className="p-3.5 rounded-xl bg-slate-50/90 border border-slate-200/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-800">
                Desglose Ley 2101 (Factor 1.52 ÷ 210h/mes)
              </span>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${baseSalaryCOP > 0 ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'}`}>
                {baseSalaryCOP > 0 ? `Tarifa Legal: ${formatCOP(baseHourlyRateCOP)}/h` : 'Tarifa pendiente (sin salario en RRHH)'}
              </span>
            </div>
            <span className="text-xs font-bold text-emerald-700">
              Costo Total: {formatCOP(calculatedLaborCostCOP)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {detailedFields.map((f) => (
              <div key={f.label}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">{f.label}</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={f.value || ''}
                  placeholder="0"
                  onChange={(e) => f.setter(parseFloat(e.target.value) || 0)}
                  className="w-full p-2 text-xs font-bold text-center border border-slate-300 rounded-lg bg-white"
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <label className="block text-xs font-bold text-gray-700">
              5. Total Horas Trabajadas (Tarifa Legal RRHH: Salario × 1.52 ÷ 210h)
            </label>
            <span className="text-[11px] text-slate-600">
              {baseSalaryCOP > 0 ? (
                <>
                  Tarifa Legal: <strong>{formatCOP(baseHourlyRateCOP)}/h</strong> × <strong>{quickHourMultiplier}</strong> • Costo Total:{' '}
                  <strong className="text-emerald-700">{formatCOP(calculatedLaborCostCOP)}</strong>
                </>
              ) : (
                <strong className="text-amber-700">Tarifa pendiente: colaborador sin salario base en RRHH</strong>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {[4, 8, 9, 10].map((h) => (
              <button
                type="button"
                key={h}
                onClick={() => setHours(h)}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  hours === h ? 'bg-[#00668F] text-white shadow-xs' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {h}h
              </button>
            ))}
            <div className="w-24">
              <input
                type="number"
                min="0.5"
                max="24"
                step="0.5"
                value={hours || ''}
                placeholder="0"
                onChange={(e) => setHours(parseFloat(e.target.value) || 0)}
                className="w-full p-2 text-xs font-bold text-center border border-slate-300 rounded-xl bg-white"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 mb-1">
                Tipo de Hora (Ordinaria vs Extra)
              </label>
              <select
                value={String(quickHourMultiplier)}
                onChange={(e) => setQuickHourMultiplier(parseFloat(e.target.value) || 1.0)}
                className="w-full p-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
              >
                <option value="1">Hora Ordinaria Normal (×1.00 Sin Recargo)</option>
                <option value={String(laborRates.hed)}>Hora Extra Diurna (×{laborRates.hed})</option>
                <option value={String(laborRates.hen)}>Hora Extra Nocturna (×{laborRates.hen})</option>
                <option value={String(laborRates.dom)}>Dominical / Festivo (×{laborRates.dom})</option>
                <option value={String(laborRates.hedd)}>Extra Dom. Diurna (×{laborRates.hedd})</option>
                <option value={String(laborRates.hend)}>Extra Dom. Nocturna (×{laborRates.hend})</option>
              </select>
            </div>
            <div className="flex flex-col justify-center px-3 py-1.5 rounded-lg bg-white border border-slate-200">
              <span className="text-[10px] font-bold text-slate-500">Fórmula Legal Colombia (Ley 2101/2021)</span>
              <span className="text-xs font-extrabold text-[#0B1E38]">
                {baseSalaryCOP > 0
                  ? `${formatCOP(baseSalaryCOP)} × 1.52 ÷ 210h = ${formatCOP(baseHourlyRateCOP)}/h`
                  : 'Pendiente parametrizar salario en Talento Humano'}
              </span>
            </div>
          </div>
        </div>
      )}

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="registro-horas"
        moduleTitle="Registro de Horas de Campo"
      />
    </>
  );
};
