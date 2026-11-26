import React from 'react';
import { Check, AlertTriangle, XCircle, AlertCircle } from 'lucide-react';
import type { PurchaseOrder } from '../../../types';

export type ReceiptItemStatus = 'complete' | 'partial' | 'error';

export interface ReceiptItemState {
  qtyEntering: number;
  status: ReceiptItemStatus;
  notes: string;
}

interface Props {
  selectedPO: PurchaseOrder | null;
  itemsState: Record<string, ReceiptItemState>;
  onUpdateQty: (sku: string, qty: number, pendingMax: number) => void;
  onUpdateStatus: (sku: string, status: ReceiptItemStatus) => void;
  onUpdateNotes: (sku: string, notes: string) => void;
}

export const WarehouseReceiptItemsList: React.FC<Props> = ({
  selectedPO,
  itemsState,
  onUpdateQty,
  onUpdateStatus,
  onUpdateNotes,
}) => {
  if (!selectedPO) {
    return (
      <div className="p-8 text-center bg-slate-50 rounded-xl border border-slate-200 text-slate-500">
        Selecciona una orden de compra para iniciar la recepción.
      </div>
    );
  }

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
      <div className="p-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between font-bold text-slate-800">
        <span>Ítems Comprados ({selectedPO.items.length})</span>
        <span className="text-[11px] text-slate-500 font-medium">
          Indica la cantidad real recibida en bodega y su estado
        </span>
      </div>

      <div className="divide-y divide-slate-100">
        {selectedPO.items.map((it) => {
          const ordered = it.orderedQty !== undefined ? it.orderedQty : (it.qty || 0);
          const alreadyReceived = it.receivedQty || 0;
          const pending = Math.max(0, ordered - alreadyReceived);
          const itState = itemsState[it.sku] || { qtyEntering: pending, status: 'complete', notes: '' };

          return (
            <div key={it.sku} className="p-3.5 space-y-2.5 hover:bg-slate-50/60 transition-colors">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                <div className="sm:col-span-5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 text-xs px-2 py-0.5 rounded bg-slate-100">
                      {it.sku}
                    </span>
                    <span className="text-xs font-bold text-slate-800 line-clamp-1">{it.name}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Unidad: {(it as any).unit || 'und'} • Comprados: <strong>{ordered}</strong> | Recibidos antes:{' '}
                    <strong className="text-emerald-700">{alreadyReceived}</strong> | Saldo:{' '}
                    <strong className="text-amber-700">{pending}</strong>
                  </div>
                </div>

                <div className="sm:col-span-3">
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Cantidad que Ingresa Hoy:</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min="0"
                      max={pending}
                      value={itState.qtyEntering}
                      onChange={(e) => onUpdateQty(it.sku, Number(e.target.value), pending)}
                      className="w-24 h-9 px-2 text-center rounded-lg border border-slate-300 font-bold font-mono text-xs focus:bg-white focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => onUpdateQty(it.sku, pending, pending)}
                      className="px-2 py-1 text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
                      title="Recibir el saldo pendiente completo"
                    >
                      Max ({pending})
                    </button>
                  </div>
                </div>

                <div className="sm:col-span-4">
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Estado de la Entrega:</label>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(it.sku, 'complete')}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                        itState.status === 'complete'
                          ? 'bg-emerald-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <Check size={12} />
                      <span>Completo</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onUpdateStatus(it.sku, 'partial')}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                        itState.status === 'partial'
                          ? 'bg-amber-500 text-slate-950 shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <AlertTriangle size={12} />
                      <span>Parcial</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onUpdateStatus(it.sku, 'error')}
                      className={`flex-1 py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer transition-all ${
                        itState.status === 'error'
                          ? 'bg-rose-600 text-white shadow-2xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      <XCircle size={12} />
                      <span>Discrepancia</span>
                    </button>
                  </div>
                </div>
              </div>

              {(itState.status === 'partial' || itState.status === 'error') && (
                <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 space-y-1 animate-in fade-in duration-100">
                  <label className="text-[10px] font-bold text-amber-950 flex items-center gap-1">
                    <AlertCircle size={12} className="text-amber-600" />
                    <span>
                      {itState.status === 'partial'
                        ? 'Especificar motivo de entrega parcial (Saldo pendiente por entregar):'
                        : 'Especificar discrepancia o error en la entrega (Material incorrecto o averiado):'}
                    </span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder={
                      itState.status === 'partial'
                        ? 'Ej: Proveedor despachará las unidades restantes el próximo viernes...'
                        : 'Ej: Llegó diámetro 38mm en vez de 52mm / Empaque roto...'
                    }
                    value={itState.notes}
                    onChange={(e) => onUpdateNotes(it.sku, e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg bg-white border border-amber-300 text-xs text-amber-950 font-medium focus:outline-hidden"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
