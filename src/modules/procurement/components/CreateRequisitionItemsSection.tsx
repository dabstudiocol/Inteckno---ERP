import React from 'react';
import { Plus, Trash2, AlertCircle } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { SmartProductCombobox } from '../../../components/common/SmartProductCombobox';

export interface RequisitionItemDraft {
  id: string;
  name: string;
  sku: string;
  qty: number;
  unit: string;
  estimatedPriceCOP?: number;
  availableStockInWarehouse?: number;
}

interface Props {
  items: RequisitionItemDraft[];
  onAddItem: () => void;
  onRemoveItem: (id: string) => void;
  onUpdateItem: (id: string, field: keyof RequisitionItemDraft, val: any) => void;
  setItems: React.Dispatch<React.SetStateAction<RequisitionItemDraft[]>>;
}

export const CreateRequisitionItemsSection: React.FC<Props> = ({
  items,
  onAddItem,
  onRemoveItem,
  onUpdateItem,
  setItems,
}) => (
  <div className="space-y-2.5">
    <div className="flex items-center justify-between pb-1 border-b border-slate-200">
      <div>
        <h4 className="font-bold text-slate-900 text-xs">2. Ítems Solicitados ({items.length})</h4>
        <p className="text-[11px] text-slate-500">
          Ingresa los productos o materiales que necesitas que el área de compras adquiera.
        </p>
      </div>
      <button
        type="button"
        onClick={onAddItem}
        className="px-3 py-1.5 rounded-xl bg-sky-50 text-[#003650] font-bold hover:bg-sky-100 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
      >
        <Plus size={13} />
        <span>Agregar Ítem</span>
      </button>
    </div>

    <div className="space-y-2">
      {items.map((item, idx) => (
        <div key={item.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[11px] text-slate-700">Renglón #{idx + 1}</span>
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => onRemoveItem(item.id)}
                className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                title="Eliminar fila"
              >
                <Trash2 size={13} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-6 space-y-1">
              <SmartProductCombobox
                value={item.name}
                onChangeText={(raw) => onUpdateItem(item.id, 'name', raw)}
                onSelectProduct={(prod) => {
                  setItems((prev) =>
                    prev.map((it) =>
                      it.id === item.id
                        ? {
                            ...it,
                            name: prod.name,
                            sku: prod.sku,
                            unit: prod.unit || 'unid',
                            estimatedPriceCOP: prod.estimatedCostCOP,
                            availableStockInWarehouse: prod.stockCentral,
                          }
                        : it
                    )
                  );
                }}
                placeholder="Escribe 3 letras o SKU (ej. ROD, CABLE, TALADRO)..."
              />
            </div>

            <div className="sm:col-span-3">
              <input
                type="text"
                placeholder="Código / Ref (Opcional)"
                value={item.sku}
                onChange={(e) => onUpdateItem(item.id, 'sku', e.target.value)}
                className="w-full h-9 px-2 rounded-lg border border-slate-300 bg-white font-mono text-xs focus:outline-hidden"
              />
            </div>

            <div className="sm:col-span-1">
              <input
                type="number"
                min="1"
                required
                value={item.qty}
                onChange={(e) => onUpdateItem(item.id, 'qty', Number(e.target.value) || 1)}
                className="w-full h-9 px-1 text-center font-bold font-mono rounded-lg border border-slate-300 bg-white text-xs focus:outline-hidden"
                title="Cantidad solicitada"
              />
            </div>

            <div className="sm:col-span-2">
              <CreatableSelect
                value={item.unit || 'unid'}
                onChange={(val) => onUpdateItem(item.id, 'unit', val)}
                options={['unid', 'm (metros)', 'kg', 'gal (galón)', 'juego / set', 'par', 'caja', 'paquete', 'litro']}
                placeholder="Unidad..."
                allowCustomText={true}
                inputClassName="w-full h-9 px-1 text-center font-bold rounded-lg border border-slate-300 bg-white text-[11px] focus:outline-hidden"
              />
            </div>
          </div>

          {item.availableStockInWarehouse !== undefined && item.availableStockInWarehouse > 0 && (
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-medium">
                <AlertCircle size={14} className="text-amber-600 shrink-0" />
                <span>
                  Hay <strong>{item.availableStockInWarehouse} {item.unit || 'unid'}</strong> disponibles en bodega principal. ¿Deseas solicitar transferencia en vez de comprar?
                </span>
              </div>
              <span className="font-bold text-amber-950 uppercase text-[9px] bg-amber-200 px-2 py-0.5 rounded">
                Existencias Disponibles
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  </div>
);
