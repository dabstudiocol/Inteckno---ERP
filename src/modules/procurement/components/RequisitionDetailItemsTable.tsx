import React from 'react';
import { Plus, Trash2 } from 'lucide-react';

interface Props {
  resolvedItems: any[];
  itemsLength: number;
  totalQtyFromStock: number;
  totalQtyToPurchase: number;
  selectedItemIdsForPo: string[];
  setSelectedItemIdsForPo: React.Dispatch<React.SetStateAction<string[]>>;
  onAddItem: () => void;
  onItemChange: (idx: number, field: string, value: any) => void;
  onRemoveItem: (idx: number) => void;
}

export const RequisitionDetailItemsTable: React.FC<Props> = ({
  resolvedItems,
  itemsLength,
  totalQtyFromStock,
  totalQtyToPurchase,
  selectedItemIdsForPo,
  setSelectedItemIdsForPo,
  onAddItem,
  onItemChange,
  onRemoveItem,
}) => (
  <div className="space-y-2">
    <div className="flex items-center justify-between">
      <div>
        <h4 className="font-bold text-[#F8FAFC] text-xs">
          Materiales e Insumos de la Petición ({resolvedItems.length})
        </h4>
        <p className="text-[11px] text-[#94A3B8]">
          Cruce automático con Bodega:{' '}
          <span className="font-bold text-emerald-700">{totalQtyFromStock} unid. disponibles en stock</span> y{' '}
          <span className="font-bold text-amber-700">{totalQtyToPurchase} unid. faltantes por comprar</span>.
        </p>
      </div>
      <button
        type="button"
        onClick={onAddItem}
        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#003650] font-bold text-xs  -sky-200 transition-colors cursor-pointer"
      >
        <Plus size={13} />
        <span>Agregar Ítem</span>
      </button>
    </div>

    <div className="  rounded-xl overflow-hidden bg-[#1E222B] shadow-2xs">
      <div className="grid grid-cols-12 bg-[#262B38] p-2.5 font-bold text-[#94A3B8] text-[11px] -b ">
        <div className="col-span-2">SKU / Ref</div>
        <div className="col-span-3">Descripción del Material</div>
        <div className="col-span-2">Medidas / Especif.</div>
        <div className="col-span-1 text-center">Unid.</div>
        <div className="col-span-1 text-center">Pedida</div>
        <div className="col-span-2 text-center">Bodega / Faltante</div>
        <div className="col-span-1 text-center">Acción</div>
      </div>

      <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
        {resolvedItems.map((item, idx) => (
          <div key={item.id || idx} className="grid grid-cols-12 gap-2 p-2.5 items-center hover:bg-[#161920]/60">
            <div className="col-span-2">
              <input
                type="number"
                min={0}
                value={item.estimatedPrice || ''}
                onChange={(e) => onItemChange(idx, 'estimatedPrice', Number(e.target.value) || 0)}
                placeholder="Precio Est. (COP)"
                className="w-full h-8 px-2 rounded-lg bg-[#1E222B] text-right font-mono text-xs text-[#F8FAFC]"
              />
            </div>

            <div className="col-span-2 flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={selectedItemIdsForPo.includes(String(idx))}
                onChange={(e) => {
                  const key = String(idx);
                  setSelectedItemIdsForPo((prev) =>
                    e.target.checked ? [...prev, key] : prev.filter((k) => k !== key)
                  );
                }}
                title="Seleccionar ítem para incluir en la Orden de Compra"
                className="w-3.5 h-3.5 rounded accent-[#00668F] cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={item.productSku || ''}
                onChange={(e) => onItemChange(idx, 'productSku', e.target.value)}
                placeholder="SKU"
                className="w-full h-8 px-2 rounded-lg   bg-[#1E222B] font-mono font-bold text-xs"
              />
            </div>

            <div className="col-span-3">
              <input
                type="text"
                required
                value={item.productName || ''}
                onChange={(e) => onItemChange(idx, 'productName', e.target.value)}
                placeholder="Nombre o descripción..."
                className="w-full h-8 px-2 rounded-lg   bg-[#1E222B] font-medium text-xs"
              />
            </div>

            <div className="col-span-2">
              <input
                type="number"
                min={0}
                value={item.estimatedPrice || ''}
                onChange={(e) => onItemChange(idx, 'estimatedPrice', Number(e.target.value) || 0)}
                placeholder="Precio Est. (COP)"
                className="w-full h-8 px-2 rounded-lg bg-[#1E222B] text-right font-mono text-xs text-[#F8FAFC]"
              />
            </div>

            <div className="col-span-2 flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={selectedItemIdsForPo.includes(String(idx))}
                onChange={(e) => {
                  const key = String(idx);
                  setSelectedItemIdsForPo((prev) =>
                    e.target.checked ? [...prev, key] : prev.filter((k) => k !== key)
                  );
                }}
                title="Seleccionar ítem para incluir en la Orden de Compra"
                className="w-3.5 h-3.5 rounded accent-[#00668F] cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={item.measures || ''}
                onChange={(e) => onItemChange(idx, 'measures', e.target.value)}
                placeholder="Medidas (opcional)"
                className="w-full h-8 px-2 rounded-lg   bg-[#1E222B] text-xs"
              />
            </div>

            <div className="col-span-1">
              <input
                type="text"
                value={item.unit || 'unid'}
                onChange={(e) => onItemChange(idx, 'unit', e.target.value)}
                className="w-full h-8 px-1 text-center rounded-lg   bg-[#1E222B] font-bold text-xs"
              />
            </div>

            <div className="col-span-1">
              <input
                type="number"
                min="1"
                value={item.qtyRequested || ''}
                placeholder="0"
                onChange={(e) => onItemChange(idx, 'qtyRequested', Number(e.target.value) || 0)}
                className="w-full h-8 px-1 text-center font-mono font-bold rounded-lg   bg-[#1E222B] text-xs"
              />
            </div>

            <div className="col-span-2 flex flex-col items-center justify-center gap-0.5 text-[10px]">
              <span
                className={`px-1.5 py-0.5 rounded font-bold ${
                  item.availableStock > 0
                    ? 'bg-emerald-50 text-emerald-700  -emerald-200'
                    : 'bg-[#262B38] text-[#94A3B8]'
                }`}
              >
                En Bodega: {item.availableStock} ({item.qtyFromStock} desp.)
              </span>
              {(item.qtyToPurchase || 0) > 0 && (
                <span className="px-1.5 py-0.5 rounded font-bold bg-amber-50 text-amber-800  -amber-200">
                  Comprar: {item.qtyToPurchase}
                </span>
              )}
            </div>

            <div className="col-span-1 text-center">
              <button
                type="button"
                onClick={() => onRemoveItem(idx)}
                disabled={itemsLength <= 1}
                className="text-slate-400 hover:text-rose-600 disabled:opacity-30 p-1 cursor-pointer transition-colors"
                title="Eliminar ítem"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
    <div className="flex justify-end items-center gap-2 pt-1 text-xs">
      <span className="text-[#94A3B8] font-semibold">Total Estimado:</span>
      <span className="font-mono font-bold text-[#F8FAFC]">
        {new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(
          resolvedItems.reduce((acc, it) => acc + Number(it.estimatedPrice || 0) * Number(it.quantity || 0), 0)
        )}
      </span>
    </div>
  </div>
);
