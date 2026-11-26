import React from 'react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type { InternalRequisition, Project } from '../../../types';

interface Props {
  currency: string;
  setCurrency: (val: string) => void;
  activeCurrencies: { code: string; name: string }[];
  date: string;
  setDate: (val: string) => void;
  estimatedArrivalDate: string;
  setEstimatedArrivalDate: (val: string) => void;
  originReqId: string;
  onOriginReqChange: (val: string) => void;
  requisitions: InternalRequisition[];
  solpedNumber: string;
  setSolpedNumber: (val: string) => void;
  requesterName: string;
  setRequesterName: (val: string) => void;
  staffNames: string[];
  selectedProject?: Project;
  availableProjectItemOptions: { id: string; name: string; code: string }[];
  selectedItemCode: string;
  setSelectedItemCode: (val: string) => void;
  selectedCostItemId: string;
  setSelectedCostItemId: (val: string) => void;
  costCategory: string;
  setCostCategory: (val: string) => void;
  costType: 'directo' | 'indirecto';
  setCostType: (val: 'directo' | 'indirecto') => void;
  paymentTermType: string;
  setPaymentTermType: (val: string) => void;
  paymentTermsOptions: { id: string; name: string; code?: string }[];
  deliveryAddress: string;
  setDeliveryAddress: (val: string) => void;
}

export const PoModalCorporateParamsSection: React.FC<Props> = ({
  currency,
  setCurrency,
  activeCurrencies,
  date,
  setDate,
  estimatedArrivalDate,
  setEstimatedArrivalDate,
  originReqId,
  onOriginReqChange,
  requisitions,
  solpedNumber,
  setSolpedNumber,
  requesterName,
  setRequesterName,
  staffNames,
  selectedProject,
  availableProjectItemOptions,
  selectedItemCode,
  setSelectedItemCode,
  selectedCostItemId,
  setSelectedCostItemId,
  costCategory,
  setCostCategory,
  costType,
  setCostType,
  paymentTermType,
  setPaymentTermType,
  paymentTermsOptions,
  deliveryAddress,
  setDeliveryAddress,
}) => (
  <>
    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
      <div>
        <label className="block text-slate-700 font-semibold mb-1">Moneda de Negociación</label>
        <CreatableSelect
          value={activeCurrencies.find((c) => c.code === currency)?.name || currency}
          onChange={(val) => {
            const matched = activeCurrencies.find((c) => c.name === val || c.code === val);
            setCurrency(matched ? matched.code : (val.split(' ')[0] || 'COP').toUpperCase());
          }}
          options={activeCurrencies.map((c) => c.name)}
          placeholder="Moneda..."
          allowCustomText={false}
          inputClassName="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
        />
      </div>

      <div>
        <label className="block text-slate-700 font-semibold mb-1">Fecha de Emisión</label>
        <input
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
        />
      </div>

      <div>
        <label className="block text-slate-700 font-semibold mb-1">Fecha Prometida de Entrega</label>
        <input
          type="date"
          value={estimatedArrivalDate}
          onChange={(e) => setEstimatedArrivalDate(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
        />
      </div>

      <div>
        <label className="block text-slate-700 font-semibold mb-1"># SOLPED de Origen</label>
        <CreatableSelect
          options={[
            { id: '', name: 'Sin SOLPED vinculada' },
            ...requisitions.map((r) => ({
              id: r.id,
              name: `${r.reqNumber} — ${r.projectName}`,
              code: r.reqNumber,
            })),
          ]}
          value={originReqId}
          onChange={(val) => onOriginReqChange(val)}
          placeholder="Buscar o vincular SOLPED..."
        />
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl">
      <div>
        <label className="block text-slate-700 font-semibold mb-1">N° # SOLPED</label>
        <input
          type="text"
          placeholder="ej. SOLPED-018"
          value={solpedNumber}
          onChange={(e) => setSolpedNumber(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
        />
      </div>

      <div>
        <label className="block text-slate-700 font-semibold mb-1">Solicitante Técnico</label>
        <CreatableSelect
          options={staffNames.map((name) => ({ id: name, name }))}
          value={requesterName}
          onChange={(val) => setRequesterName(val)}
          allowCustomText={true}
          placeholder="Seleccionar o escribir solicitante..."
          inputClassName="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
        />
      </div>

      <div>
        <label className="block text-slate-700 font-semibold mb-1">
          Ítem Contractual / Carpeta Presupuestal *
          {selectedProject && (
            <span className="ml-1 text-[10px] text-emerald-600 font-normal">
              ({availableProjectItemOptions.length} opciones disponibles)
            </span>
          )}
        </label>
        <CreatableSelect
          options={availableProjectItemOptions}
          value={
            selectedItemCode
              ? availableProjectItemOptions.find((o) => o.code === selectedItemCode || o.id === selectedItemCode)?.name || selectedItemCode
              : selectedCostItemId
              ? (() => {
                  const found = selectedProject?.costMatrix?.find((cm) => cm.id === selectedCostItemId);
                  return found ? `${found.itemCode ? `[${found.itemCode}] ` : ''}${found.concept}` : selectedCostItemId;
                })()
              : costCategory
          }
          onChange={(val) => {
            const foundItem = availableProjectItemOptions.find((o) => o.id === val || o.name === val || o.code === val);
            if (foundItem) {
              setSelectedItemCode(foundItem.code || '');
              setSelectedCostItemId(foundItem.id);
              setCostCategory(foundItem.name);
            } else {
              const foundMatrix = selectedProject?.costMatrix?.find((cm) => cm.id === val || cm.concept === val);
              if (foundMatrix) {
                setSelectedItemCode(foundMatrix.itemCode || '');
                setSelectedCostItemId(foundMatrix.id);
                setCostCategory(foundMatrix.concept || foundMatrix.category);
              } else {
                setSelectedItemCode('');
                setSelectedCostItemId('');
                setCostCategory(val);
              }
            }
          }}
          allowCustomText={true}
          placeholder="Seleccionar Ítem contractual (ej: ITEM 01) o rubro..."
        />
      </div>

      <div>
        <label className="block text-slate-700 font-semibold mb-1">Tipo de Costo Adjudicado *</label>
        <div className="grid grid-cols-2 gap-1.5 h-9">
          <button
            type="button"
            onClick={() => setCostType('directo')}
            className={`rounded-lg text-xs font-bold transition-all cursor-pointer border ${
              costType === 'directo'
                ? 'bg-[#003650] text-white border-[#003650] shadow-xs'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Directo (Obra)
          </button>
          <button
            type="button"
            onClick={() => setCostType('indirecto')}
            className={`rounded-lg text-xs font-bold transition-all cursor-pointer border ${
              costType === 'indirecto'
                ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                : 'bg-white text-purple-700 border-purple-200 hover:bg-purple-50'
            }`}
          >
            Indirecto (Logística)
          </button>
        </div>
      </div>

      <div>
        <CreatableSelect
          label="Forma / Plazo de Pago"
          value={paymentTermType}
          onChange={(val) => setPaymentTermType(val)}
          options={paymentTermsOptions.map((term) => ({ id: term.id, name: term.name, code: term.code }))}
          placeholder="Seleccionar o escribir forma de pago..."
          moduleId="compras"
          catalogKey="paymentTerms"
          allowCustomText={true}
          inputClassName="bg-white border-slate-300"
        />
      </div>

      <div>
        <label className="block text-slate-700 font-semibold mb-1">Dirección de Entrega</label>
        <input
          type="text"
          value={deliveryAddress}
          onChange={(e) => setDeliveryAddress(e.target.value)}
          placeholder="Calle 31 # 65F - 71 - Belén Malibu"
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
        />
      </div>
    </div>
  </>
);
