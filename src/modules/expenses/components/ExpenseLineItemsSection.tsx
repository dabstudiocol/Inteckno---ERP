import React from 'react';
import { Layers, Plus, Trash2 } from 'lucide-react';
import type { InvoiceLineItem } from '../../../types';

interface ExpenseLineItemsSectionProps {
  lineItems: InvoiceLineItem[];
  onAdd: () => void;
  onUpdate: (id: string, field: keyof InvoiceLineItem, value: any) => void;
  onRemove: (id: string) => void;
}

export const ExpenseLineItemsSection: React.FC<ExpenseLineItemsSectionProps> = ({
  lineItems,
  onAdd,
  onUpdate,
  onRemove,
}) => (
  <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl">
    <div className="flex items-center justify-between">
      <div>
        <h4 className="font-bold text-gray-800 text-xs flex items-center gap-1.5">
          <Layers size={14} className="text-[#00668F]" />
          <span>Detalle de Productos / Servicios Facturados ({lineItems.length})</span>
        </h4>
        <p className="text-[10px] text-gray-400">Desglose de cantidades, precios unitarios e importes</p>
      </div>
      <button
        type="button"
        onClick={onAdd}
        className="px-2.5 py-1 rounded-xl bg-white hover:bg-[#00668F] hover:text-white text-slate-700 text-[11px] font-bold shadow-2xs transition-all flex items-center gap-1 active:scale-95 cursor-pointer"
      >
        <Plus size={13} />
        <span>Agregar Producto</span>
      </button>
    </div>

    {lineItems.length === 0 ? (
      <div className="text-center py-4 bg-white rounded-xl text-gray-400 text-xs">
        No hay líneas registradas. Haz clic en "Agregar Producto" o sube la factura para que la IA las extraiga.
      </div>
    ) : (
      <div className="space-y-2">
        <div className="md:hidden space-y-2.5">
          {lineItems.map((item, idx) => (
            <div key={item.id} className="bg-white p-3 rounded-2xl shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
                <span className="text-[11px] font-bold text-slate-500">Línea #{idx + 1}</span>
                <button type="button" onClick={() => onRemove(item.id)} className="p-1 text-gray-400 hover:text-rose-600 rounded-lg cursor-pointer">
                  <Trash2 size={14} />
                </button>
              </div>
              <input
                type="text"
                value={item.description}
                onChange={(e) => onUpdate(item.id, 'description', e.target.value)}
                placeholder="Descripción del producto..."
                className="w-full h-10 px-3 rounded-xl bg-slate-100 text-xs font-medium text-gray-900"
              />
              <div className="grid grid-cols-3 gap-2 text-xs">
                <input
                  type="number"
                  min="1"
                  value={item.quantity || ''}
                  placeholder="0"
                  onChange={(e) => onUpdate(item.id, 'quantity', e.target.value)}
                  className="w-full h-10 px-2 rounded-xl bg-slate-100 text-xs font-bold text-center text-gray-900"
                />
                <input
                  type="number"
                  min="0"
                  value={item.unitPrice || ''}
                  placeholder="0"
                  onChange={(e) => onUpdate(item.id, 'unitPrice', e.target.value)}
                  className="w-full h-10 px-2 rounded-xl bg-slate-100 text-xs font-bold text-right text-gray-900"
                />
                <div className="h-10 flex items-center justify-end font-bold text-xs text-gray-900 pr-1">
                  ${item.total.toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden md:block space-y-1.5">
          <div className="grid grid-cols-12 gap-2 text-[10px] font-bold text-gray-500 px-2 uppercase">
            <span className="col-span-6">Producto / Servicio</span>
            <span className="col-span-2 text-center">Cant.</span>
            <span className="col-span-2 text-right">Precio Unit.</span>
            <span className="col-span-2 text-right">Importe</span>
          </div>
          {lineItems.map((item) => (
            <div key={item.id} className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-xl shadow-2xs">
              <input
                type="text"
                value={item.description}
                onChange={(e) => onUpdate(item.id, 'description', e.target.value)}
                placeholder="Descripción del producto..."
                className="col-span-6 h-9 px-2 rounded-lg bg-slate-50 text-xs font-medium text-gray-900"
              />
              <input
                type="number"
                min="1"
                value={item.quantity || ''}
                placeholder="0"
                onChange={(e) => onUpdate(item.id, 'quantity', e.target.value)}
                className="col-span-2 h-9 px-2 rounded-lg bg-slate-50 text-xs font-bold text-center text-gray-900"
              />
              <input
                type="number"
                min="0"
                value={item.unitPrice || ''}
                placeholder="0"
                onChange={(e) => onUpdate(item.id, 'unitPrice', e.target.value)}
                className="col-span-2 h-9 px-2 rounded-lg bg-slate-50 text-xs font-bold text-right text-gray-900"
              />
              <div className="col-span-2 flex items-center justify-end gap-1.5 pr-1">
                <span className="font-bold text-xs text-gray-900">${item.total.toLocaleString()}</span>
                <button type="button" onClick={() => onRemove(item.id)} className="w-6 h-6 rounded-lg text-gray-400 hover:text-rose-600 flex items-center justify-center cursor-pointer">
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);
