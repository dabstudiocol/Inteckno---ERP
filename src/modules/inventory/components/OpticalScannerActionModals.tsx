import React, { useState, useMemo } from 'react';
import { Truck, PlusCircle, History, X } from 'lucide-react';
import { Product, EquipmentTool, Project, DispatchRemission } from '../../../types';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

export interface KardexMovementItem {
  remNumber: string;
  date: string;
  projectName: string;
  projectCode: string;
  dispatchedBy: string;
  receiver: string;
  qtyDispatched: number;
  qtyConsumed: number;
  qtyReturned: number;
  status: string;
}

interface OpticalScannerActionModalsProps {
  scannedItem: Product | EquipmentTool | null;
  setScannedItem: React.Dispatch<React.SetStateAction<Product | EquipmentTool | null>>;
  projects: Project[];
  remissions: DispatchRemission[];
  isDispatchModalOpen: boolean;
  setIsDispatchModalOpen: (v: boolean) => void;
  isQuickEntryModalOpen: boolean;
  setIsQuickEntryModalOpen: (v: boolean) => void;
  isKardexModalOpen: boolean;
  setIsKardexModalOpen: (v: boolean) => void;
  onDispatchItem: (product: Product, qty: number, projectId: string) => void;
  onQuickStockEntry: (product: Product, addedQty: number, targetWarehouse: string, reason: string) => void;
  notify?: (type: 'urgent' | 'warning' | 'info' | 'success', title: string, message: string) => void;
}

export function useItemKardexMovements(
  scannedItem: Product | EquipmentTool | null,
  remissions: DispatchRemission[]
): KardexMovementItem[] {
  return useMemo(() => {
    if (!scannedItem) return [];
    const sku = (scannedItem as any).sku || (scannedItem as any).code;
    return remissions
      .filter((rem) => rem.items.some((it) => it.sku === sku))
      .map((rem) => {
        const it = rem.items.find((i) => i.sku === sku)!;
        return {
          remNumber: rem.remissionNumber,
          date: rem.departureDate,
          projectName: rem.projectName,
          projectCode: rem.projectCode,
          dispatchedBy: rem.responsibleTechnicianName,
          receiver: rem.recipientSignerName || 'Receptor en obra',
          qtyDispatched: it.qtyDispatched,
          qtyConsumed: it.qtyConsumed || 0,
          qtyReturned: it.qtyReturned || 0,
          status: rem.status,
        };
      });
  }, [scannedItem, remissions]);
}

export const OpticalScannerActionModals: React.FC<OpticalScannerActionModalsProps> = ({
  scannedItem,
  setScannedItem,
  projects,
  remissions,
  isDispatchModalOpen,
  setIsDispatchModalOpen,
  isQuickEntryModalOpen,
  setIsQuickEntryModalOpen,
  isKardexModalOpen,
  setIsKardexModalOpen,
  onDispatchItem,
  onQuickStockEntry,
  notify,
}) => {
  const [quickEntryQty, setQuickEntryQty] = useState<number>(1);
  const [quickEntryWarehouse, setQuickEntryWarehouse] = useState<string>('Almacén Central Medellín');
  const [quickEntryReason, setQuickEntryReason] = useState<string>('Compra local directa / Reposición rápida');
  const [dispatchQty, setDispatchQty] = useState<number>(1);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projects[0]?.id || '');

  const itemKardexMovements = useItemKardexMovements(scannedItem, remissions);

  const handleExecuteQuickEntry = () => {
    if (!scannedItem || !('availableStock' in scannedItem)) return;
    const product = scannedItem as Product;
    const qty = Number(quickEntryQty) || 0;
    if (qty <= 0) {
      if (notify) notify('urgent', 'Validación', 'La cantidad a ingresar debe ser mayor a 0');
      return;
    }
    onQuickStockEntry(product, qty, quickEntryWarehouse, quickEntryReason);
    if (notify) notify('success', 'Operación Exitosa', `Ingresadas ${qty} ${product.unit} a ${quickEntryWarehouse}`);
    setIsQuickEntryModalOpen(false);
    setQuickEntryQty(1);
    setScannedItem({
      ...product,
      realStock: product.realStock + qty,
      availableStock: product.availableStock + qty,
    });
  };

  const handleExecuteDispatch = () => {
    if (!scannedItem || !('availableStock' in scannedItem)) return;
    const product = scannedItem as Product;
    const qty = Number(dispatchQty) || 0;
    if (qty <= 0) {
      if (notify) notify('urgent', 'Validación', 'La cantidad a despachar debe ser mayor a 0');
      return;
    }
    if (qty > product.availableStock) {
      if (notify) notify('urgent', 'Validación', `Stock insuficiente. Disponible: ${product.availableStock}`);
      return;
    }
    onDispatchItem(product, qty, selectedProjectId);
    if (notify) notify('success', 'Operación Exitosa', `Cargadas ${qty} ${product.unit} para remisión de salida`);
    setIsDispatchModalOpen(false);
  };

  if (!scannedItem) return null;

  return (
    <>
      {isDispatchModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Truck size={18} className="text-emerald-600" />
                <h4 className="font-bold text-sm text-slate-900">Despachar a Proyecto STC</h4>
              </div>
              <button type="button" onClick={() => setIsDispatchModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <span className="font-mono font-bold text-[#00668F]">{(scannedItem as any).sku}</span>
              <p className="font-bold text-slate-800">{scannedItem.name}</p>
              <span className="text-slate-500">Disponible: {(scannedItem as any).availableStock} {(scannedItem as any).unit || 'unid'}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Proyecto de Destino:</label>
              <CreatableSelect
                options={projects.map((p) => ({ id: p.id, name: `[${p.code}] ${p.name}` }))}
                value={selectedProjectId}
                onChange={(val) => setSelectedProjectId(val)}
                placeholder="Seleccionar Proyecto..."
                isClearable={true}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Cantidad a Despachar:</label>
              <input
                type="number"
                min={1}
                max={(scannedItem as any).availableStock || 9999}
                value={dispatchQty || ''}
                onChange={(e) => setDispatchQty(Math.max(1, Number(e.target.value) || 0))}
                className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-bold focus:outline-hidden focus:border-emerald-600"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setIsDispatchModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer">
                Cancelar
              </button>
              <button type="button" onClick={handleExecuteDispatch} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs cursor-pointer">
                Cargar a Remisión
              </button>
            </div>
          </div>
        </div>
      )}

      {isQuickEntryModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <PlusCircle size={18} className="text-[#00668F]" />
                <h4 className="font-bold text-sm text-slate-900">Entrada Rápida a Bodega</h4>
              </div>
              <button type="button" onClick={() => setIsQuickEntryModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <span className="font-mono font-bold text-[#00668F]">{(scannedItem as any).sku}</span>
              <p className="font-bold text-slate-800">{scannedItem.name}</p>
              <span className="text-slate-500">Stock Actual: {(scannedItem as any).realStock} {(scannedItem as any).unit || 'unid'}</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Cantidad a Ingresar:</label>
              <input
                type="number"
                min={1}
                value={quickEntryQty || ''}
                placeholder="0"
                onChange={(e) => setQuickEntryQty(Math.max(1, Number(e.target.value) || 0))}
                className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-bold focus:outline-hidden focus:border-[#00668F]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Bodega de Destino:</label>
              <select
                value={quickEntryWarehouse}
                onChange={(e) => setQuickEntryWarehouse(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-hidden focus:border-[#00668F]"
              >
                <option value="Almacén Central Medellín">Almacén Central Medellín (Sede Poblado)</option>
                <option value="Taller Central Guayabal">Taller Central Guayabal (Banco Ensayos)</option>
                <option value="Vehículo Cuadrilla Móvil">Vehículo Cuadrilla Móvil STC</option>
                <option value="Bodega en Sitio Proyecto">Bodega en Sitio de Obra / Proyecto</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Motivo / Novedad de Ingreso:</label>
              <input
                type="text"
                value={quickEntryReason}
                onChange={(e) => setQuickEntryReason(e.target.value)}
                placeholder="Ej: Compra local directa, retorno de cuadrilla, ajuste físico..."
                className="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:outline-hidden focus:border-[#00668F]"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button type="button" onClick={() => setIsQuickEntryModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer">
                Cancelar
              </button>
              <button type="button" onClick={handleExecuteQuickEntry} className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs cursor-pointer">
                Registrar Ingreso
              </button>
            </div>
          </div>
        </div>
      )}

      {isKardexModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 animate-in fade-in duration-150">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <History size={18} className="text-[#00668F]" />
                <h4 className="font-bold text-sm text-slate-900">
                  Trazabilidad / Kardex: {(scannedItem as any).sku}
                </h4>
              </div>
              <button type="button" onClick={() => setIsKardexModalOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-2">
              {itemKardexMovements.length === 0 ? (
                <div className="p-8 text-center text-slate-400 text-xs">
                  No hay movimientos registrados de salida para esta referencia aún.
                </div>
              ) : (
                <div className="space-y-2">
                  {itemKardexMovements.map((mov, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                      <div className="flex items-center justify-between font-bold text-slate-800">
                        <span className="font-mono text-[#00668F]">{mov.remNumber}</span>
                        <span className="text-[11px] text-slate-400 font-normal">{mov.date}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-600">
                        <span>Proyecto: <strong>{mov.projectCode}</strong> - {mov.projectName}</span>
                        <span className="font-bold text-slate-900">
                          {mov.qtyDispatched} despachados (Consumo: {mov.qtyConsumed}, Retorno: {mov.qtyReturned})
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400">
                        Despachó: {mov.dispatchedBy} • Recibió en obra: {mov.receiver}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end shrink-0">
              <button type="button" onClick={() => setIsKardexModalOpen(false)} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
