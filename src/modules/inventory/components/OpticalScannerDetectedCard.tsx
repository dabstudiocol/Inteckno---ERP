import React from 'react';
import { Package, Truck, PlusCircle, History, Printer } from 'lucide-react';
import { Product, EquipmentTool } from '../../../types';
import { formatCOP } from '../../../core/services/trmService';

export interface ScanHistoryItem {
  id: string;
  timestamp: string;
  code: string;
  name: string;
  type: 'repuesto' | 'equipo' | 'no_encontrado';
  stock: number;
  item?: Product | EquipmentTool;
}

interface OpticalScannerDetectedCardProps {
  scannedItem: Product | EquipmentTool | null;
  scanHistory: ScanHistoryItem[];
  kardexCount: number;
  onOpenDispatch: () => void;
  onOpenQuickEntry: () => void;
  onOpenKardex: () => void;
  onPrintLabel: (product: Product) => void;
  onClearHistory: () => void;
  onSelectFromHistory: (item: ScanHistoryItem) => void;
}

export const OpticalScannerDetectedCard: React.FC<OpticalScannerDetectedCardProps> = ({
  scannedItem,
  scanHistory,
  kardexCount,
  onOpenDispatch,
  onOpenQuickEntry,
  onOpenKardex,
  onPrintLabel,
  onClearHistory,
  onSelectFromHistory,
}) => (
  <>
    {scannedItem && (
      <div className="bg-white rounded-2xl border-2 border-sky-600/30 p-5 shadow-md space-y-4 animate-in zoom-in-95 duration-150">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-sky-100 text-[#00668F] flex items-center justify-center shrink-0 font-bold shadow-xs">
              <Package size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-sm text-[#00668F] bg-sky-50 px-2.5 py-0.5 rounded-lg border border-sky-200">
                  {(scannedItem as any).sku || (scannedItem as any).code}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  Registrado en Bodega
                </span>
                {(scannedItem as any).isCriticalSpare && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300">
                    Repuesto Crítico STC
                  </span>
                )}
              </div>
              <h4 className="font-bold text-base text-slate-900 mt-1">{scannedItem.name}</h4>
            </div>
          </div>

          <div className="text-right">
            <span className="text-[11px] text-slate-400 block">Ubicación Física:</span>
            <span className="font-bold text-xs text-slate-800">
              {(scannedItem as any).locationName || 'Bodega Central'} • Estante: {(scannedItem as any).shelf || 'General'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stock Real</span>
            <span className="text-lg font-black text-slate-900">
              {(scannedItem as any).realStock !== undefined ? (scannedItem as any).realStock : 1}{' '}
              <span className="text-xs font-normal text-slate-500">{(scannedItem as any).unit || 'unid'}</span>
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Stock Disponible</span>
            <span
              className={`text-lg font-black ${
                ((scannedItem as any).availableStock || 0) <= ((scannedItem as any).minStock || 0)
                  ? 'text-rose-600'
                  : 'text-emerald-700'
              }`}
            >
              {(scannedItem as any).availableStock !== undefined ? (scannedItem as any).availableStock : 1}{' '}
              <span className="text-xs font-normal text-slate-500">{(scannedItem as any).unit || 'unid'}</span>
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Costo Unitario COP</span>
            <span className="text-xs font-black text-slate-800 block truncate">
              {formatCOP((scannedItem as any).costPriceCOP || 0)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Costo Unitario USD</span>
            <span className="text-xs font-black text-slate-800 block">
              ${Number((scannedItem as any).costPriceUSD || 0).toLocaleString()} USD
            </span>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-600">Acciones Inmediatas de Almacén:</span>

          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={onOpenDispatch}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Truck size={14} />
              <span>Despachar a Proyecto</span>
            </button>

            <button
              type="button"
              onClick={onOpenQuickEntry}
              className="px-3.5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle size={14} />
              <span>Entrada Rápida a Bodega</span>
            </button>

            <button
              type="button"
              onClick={onOpenKardex}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <History size={14} />
              <span>Ver Kardex ({kardexCount})</span>
            </button>

            <button
              type="button"
              onClick={() => onPrintLabel(scannedItem as Product)}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <Printer size={14} />
              <span>Imprimir Etiqueta</span>
            </button>
          </div>
        </div>
      </div>
    )}

    {scanHistory.length > 0 && (
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Historial de Escaneos en Esta Sesión ({scanHistory.length})
          </h4>
          <button
            type="button"
            onClick={onClearHistory}
            className="text-[11px] text-slate-400 hover:text-slate-600 font-semibold cursor-pointer"
          >
            Limpiar Historial
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="text-slate-400 border-b border-slate-100">
                <th className="py-1.5 font-bold">Hora</th>
                <th className="py-1.5 font-bold">Código</th>
                <th className="py-1.5 font-bold">Nombre / Descripción</th>
                <th className="py-1.5 font-bold text-center">Tipo</th>
                <th className="py-1.5 font-bold text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {scanHistory.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="py-2 font-mono text-slate-400">{item.timestamp}</td>
                  <td className="py-2 font-mono font-bold text-slate-800">{item.code}</td>
                  <td className="py-2 text-slate-700 font-medium">{item.name}</td>
                  <td className="py-2 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        item.type === 'repuesto'
                          ? 'bg-sky-50 text-[#00668F]'
                          : item.type === 'equipo'
                          ? 'bg-purple-50 text-purple-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {item.type}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    {item.item && (
                      <button
                        type="button"
                        onClick={() => onSelectFromHistory(item)}
                        className="text-[#00668F] font-bold hover:underline cursor-pointer"
                      >
                        Ver Ficha
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )}
  </>
);
