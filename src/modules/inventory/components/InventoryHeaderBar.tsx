import React from 'react';
import {
  Package,
  Truck,
  RotateCcw,
  History,
  Barcode,
  ShieldCheck,
  Scissors,
  Upload,
  Trash2,
  FileCheck2,
  Plus,
} from 'lucide-react';
import { Product, DispatchRemission } from '../../../types';

interface InventoryHeaderBarProps {
  activeTab: 'unified' | 'dispatch' | 'return' | 'history' | 'barcode' | 'audit' | 'writeoffs';
  onTabChange: (tab: 'unified' | 'dispatch' | 'return' | 'history' | 'barcode' | 'audit' | 'writeoffs') => void;
  products: Product[];
  remissions: DispatchRemission[];
  auditCount: number;
  canClear: boolean;
  onOpenExcelUpload: () => void;
  onOpenClear: () => void;
  onOpenReceipt: () => void;
  onNewProduct: () => void;
}

export const InventoryHeaderBar: React.FC<InventoryHeaderBarProps> = ({
  activeTab,
  onTabChange,
  products,
  remissions,
  auditCount,
  canClear,
  onOpenExcelUpload,
  onOpenClear,
  onOpenReceipt,
  onNewProduct,
}) => {
  const activeFieldCount = remissions.filter(
    (r) => r.status === 'en_campo' || r.status === 'retornado_parcial'
  ).length;

  const tabs: Array<{ id: InventoryHeaderBarProps['activeTab']; label: string; icon: React.ReactNode }> = [
    { id: 'unified', label: `Catálogo (${products.length})`, icon: <Package size={14} /> },
    { id: 'dispatch', label: 'Despacho / Salida', icon: <Truck size={14} /> },
    { id: 'return', label: `Reingreso (${activeFieldCount})`, icon: <RotateCcw size={14} /> },
    { id: 'history', label: `Historial (${remissions.length})`, icon: <History size={14} /> },
    { id: 'barcode', label: 'Escáner Óptico', icon: <Barcode size={14} /> },
    { id: 'writeoffs', label: 'Bajas y Mermas', icon: <Scissors size={14} /> },
    { id: 'audit', label: `Auditoría (${auditCount})`, icon: <ShieldCheck size={14} /> },
  ];

  return (
    <div className="bg-[#1E222B] rounded-2xl p-4 sm:p-5   shadow-2xs space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#00668F] block">
            Almacén, Bodega & Custodia STC
          </span>
          <h2 className="text-xl font-black text-[#F8FAFC]">
            Control de Inventarios y Logística de Campo
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenReceipt}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
          >
            <FileCheck2 size={14} />
            <span>Ingreso desde OC</span>
          </button>

          <button
            type="button"
            onClick={onOpenExcelUpload}
            className="px-3.5 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Upload size={14} />
            <span>Importar Excel</span>
          </button>

          {canClear && products.length > 0 && (
            <button
              type="button"
              onClick={onOpenClear}
              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700   text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Trash2 size={14} />
              <span>Vaciar Catálogo</span>
            </button>
          )}

          <button
            type="button"
            onClick={onNewProduct}
            className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
          >
            <Plus size={14} />
            <span>Nuevo Artículo</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 min-w-0">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                isActive
                  ? 'bg-[#161920] text-white shadow-xs'
                  : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
