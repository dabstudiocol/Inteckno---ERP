import React from 'react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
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
  quoteNumber?: string;
  setQuoteNumber?: (val: string) => void;
  incoterm?: string;
  setIncoterm?: (val: string) => void;
  supplierContact?: string;
  setSupplierContact?: (val: string) => void;
  isOfficeExpense?: boolean;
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
  quoteNumber = '',
  setQuoteNumber,
  incoterm = 'Puesto en obra (DDP)',
  setIncoterm,
  supplierContact = '',
  setSupplierContact,
  isOfficeExpense = false,
}) => {
  const catalogIncoterms = useModuleCatalog('compras', 'incoterms');
  const incotermOptions = catalogIncoterms.length > 0
    ? catalogIncoterms.map((i) => i.name)
    : ['Puesto en obra (DDP)', 'Recoge en bodega (EXW)', 'CIF', 'FOB'];
  return (
  <>
    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-[#161920] rounded-2xl p-4">
      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1">Moneda de Negociación</label>
        <CreatableSelect
          value={activeCurrencies.find((c) => c.code === currency)?.name || currency}
          onChange={(val) => {
            const matched = activeCurrencies.find((c) => c.name === val || c.code === val);
            setCurrency(matched ? matched.code : (val.split(' ')[0] || 'COP').toUpperCase());
          }}
          options={activeCurrencies.map((c) => c.name)}
          placeholder="Moneda..."
          allowCustomText={false}
          inputClassName="w-full px-3 py-1.5 rounded-lg   bg-[#1E222B] font-bold"
        />
      </div>

      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1">Fecha de Emisión</label>
        <input
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg   bg-[#1E222B]"
        />
      </div>

      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1">Fecha Estimada / Límite de Entrega</label>
        <input
          type="date"
          value={estimatedArrivalDate}
          onChange={(e) => setEstimatedArrivalDate(e.target.value)}
          className="w-full px-3 py-1.5 rounded-lg   bg-[#1E222B]"
        />
      </div>

      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1"># SOLPED de Origen</label>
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

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-[#161920] rounded-xl">
      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1">Solicitante Técnico</label>
        <CreatableSelect
          options={staffNames.map((name) => ({ id: name, name }))}
          value={requesterName}
          onChange={(val) => setRequesterName(val)}
          allowCustomText={true}
          placeholder="Seleccionar o escribir solicitante..."
          inputClassName="w-full px-3 py-1.5 rounded-lg   bg-[#262B38] text-[#F8FAFC] text-xs"
        />
      </div>

      {!isOfficeExpense && (
      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1">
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
      )}

      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1">
          {isOfficeExpense ? 'Clasificación Contable del Gasto *' : 'Tipo de Costo Adjudicado *'}
        </label>
        <div className="grid grid-cols-2 gap-1.5 h-9">
          <button
            type="button"
            onClick={() => setCostType('directo')}
            className={`rounded-lg text-xs font-bold transition-all cursor-pointer  ${
              costType === 'directo'
                ? 'bg-[#003650] text-white -[#003650] shadow-xs'
                : 'bg-[#1E222B] text-[#94A3B8]  hover:bg-[#161920]'
            }`}
          >
            {isOfficeExpense ? 'Gasto Administrativo (Oficina)' : 'Directo (Obra)'}
          </button>
          <button
            type="button"
            onClick={() => setCostType('indirecto')}
            className={`rounded-lg text-xs font-bold transition-all cursor-pointer  ${
              costType === 'indirecto'
                ? 'bg-purple-700 text-white -purple-700 shadow-xs'
                : 'bg-[#1E222B] text-purple-700 -purple-200 hover:bg-purple-50'
            }`}
          >
            {isOfficeExpense ? 'Gasto Operativo / Ventas' : 'Indirecto (Logística)'}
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
          inputClassName="bg-[#1E222B] "
        />
      </div>

      <div className="sm:col-span-2">
        <label className="block text-[#94A3B8] font-semibold mb-1">Dirección de Entrega</label>
        <input
          type="text"
          value={deliveryAddress}
          onChange={(e) => setDeliveryAddress(e.target.value)}
          placeholder="Calle 31 # 65F - 71 - Belén Malibu"
          className="w-full px-3 py-1.5 rounded-lg   bg-[#262B38] text-[#F8FAFC] text-xs"
        />
      </div>

      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1"># Cotización / Cuadro Comparativo</label>
        <input
          type="text"
          value={quoteNumber}
          onChange={(e) => setQuoteNumber?.(e.target.value)}
          placeholder="Ej: COT-2026-045"
          className="w-full px-3 py-1.5 rounded-lg bg-[#262B38] text-[#F8FAFC] text-xs"
        />
      </div>

      <div>
        <CreatableSelect
          label="Condición de Entrega / Incoterm"
          value={incoterm}
          onChange={(val) => setIncoterm?.(val || 'Puesto en obra (DDP)')}
          options={incotermOptions}
          allowCustomText={true}
        />
      </div>

      <div className="sm:col-span-2">
        <label className="block text-[#94A3B8] font-semibold mb-1">Contacto del Proveedor</label>
        <input
          type="text"
          value={supplierContact}
          onChange={(e) => setSupplierContact?.(e.target.value)}
          placeholder="Correo / Teléfono de contacto"
          className="w-full px-3 py-1.5 rounded-lg bg-[#262B38] text-[#F8FAFC] text-xs"
        />
      </div>
    </div>
  </>
  );
};
