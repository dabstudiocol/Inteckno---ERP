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
import { useErp } from '../../../core/storage/erpStore';
import { hasSubPermission } from '../../../core/auth/rbac';

interface InventoryHeaderBarProps {
  activeTab: 'unified' | 'dispatch' | 'return' | 'logistics' | 'history' | 'barcode' | 'audit' | 'writeoffs' | 'po_receipts';
  onTabChange: (tab: 'unified' | 'dispatch' | 'return' | 'logistics' | 'history' | 'barcode' | 'audit' | 'writeoffs' | 'po_receipts') => void;
  products: Product[];
  remissions: DispatchRemission[];
  auditCount: number;
  canClear: boolean;
  onOpenExcelUpload: () => void;
  onOpenClear: () => void;
  onOpenReceipt: () => void;
  onNewProduct: () => void;
  onOpenSettings?: () => void;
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
  onOpenSettings,
}) => {
  const { currentUser } = useErp();
  const activeFieldCount = remissions.filter(
    (r) =>
      (r.status === 'en_campo' || r.status === 'retornado_parcial') &&
      (r as any).estado !== 'cerrada' &&
      !(r as any).reingresoCompletado
  ).length;

  const tabs: Array<{ id: InventoryHeaderBarProps['activeTab']; label: string; icon: React.ReactNode }> = [
    { id: 'unified', label: `Catálogo (${products.length})`, icon: <Package size={14} /> },
    { id: 'dispatch', label: 'Despacho / Salida', icon: <Truck size={14} /> },
    { id: 'return', label: `Reingreso (${activeFieldCount})`, icon: <RotateCcw size={14} /> },
    { id: 'history', label: `Historial (${remissions.length})`, icon: <History size={14} /> },
    { id: 'barcode', label: 'Escáner Óptico', icon: <Barcode size={14} /> },
    { id: 'writeoffs', label: 'Bajas y Mermas', icon: <Scissors size={14} /> },
    { id: 'po_receipts', label: 'Recepciones OC', icon: <Truck size={14} /> },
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

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3.5 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F97316] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <span>Configuración</span>
            </button>
          )}

          {canClear && products.length > 0 && (
            <button
              type="button"
              onClick={onOpenClear}
              className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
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

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 min-w-0">
          {[
            {
              key: 'area_catalogo',
              subKey: 'unified',
              label: `1. Catálogo y Existencias (${products.length})`,
              icon: <Package size={14} />,
              active: activeTab === 'unified',
              onClick: () => onTabChange('unified'),
            },
            {
              key: 'area_movimientos',
              subKey: 'dispatch',
              label: `2. Movimientos (${activeFieldCount})`,
              icon: <Truck size={14} />,
              active: activeTab === 'dispatch' || activeTab === 'return' || activeTab === 'logistics',
              onClick: () => onTabChange('dispatch'),
            },
            {
              key: 'area_kardex',
              subKey: 'history',
              label: `3. Kardex Valorizado (NIC 2) (${remissions.length})`,
              icon: <History size={14} />,
              active: activeTab === 'history',
              onClick: () => onTabChange('history'),
            },
            {
              key: 'area_bajas_calib',
              subKey: 'writeoffs',
              label: `4. Bajas, Calibración y Configuración (${auditCount})`,
              icon: <Scissors size={14} />,
              active: activeTab === 'writeoffs' || activeTab === 'barcode' || activeTab === 'audit',
              onClick: () => onTabChange('writeoffs'),
            },
          ]
            .filter((area) => hasSubPermission(currentUser?.role || '', 'inventario', area.subKey))
            .map((area) => (
            <button
              key={area.key}
              type="button"
              onClick={area.onClick}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                area.active
                  ? 'bg-[#F97316] text-white shadow-xs'
                  : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
              }`}
            >
              {area.icon}
              <span>{area.label}</span>
            </button>
          ))}
        </div>

        {(activeTab === 'dispatch' || activeTab === 'return' || activeTab === 'logistics') && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 min-w-0">
            <button
              type="button"
              onClick={onOpenReceipt}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#161920] text-emerald-400 hover:bg-[#262B38] flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <FileCheck2 size={13} />
              <span>Entradas (OC)</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('dispatch')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'dispatch' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'
              }`}
            >
              <Truck size={13} />
              <span>Despachos / Remisiones</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('return')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'return' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'
              }`}
            >
              <RotateCcw size={13} />
              <span>Reingresos desde Obra ({activeFieldCount})</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('logistics')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'logistics' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'
              }`}
            >
              <Package size={13} />
              <span>Traslados / Logística</span>
            </button>
          </div>
        )}

        {(activeTab === 'writeoffs' || activeTab === 'barcode' || activeTab === 'audit') && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 min-w-0">
            <button
              type="button"
              onClick={() => onTabChange('writeoffs')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'writeoffs' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'
              }`}
            >
              <Scissors size={13} />
              <span>Bajas y Mermas</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('barcode')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'barcode' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'
              }`}
            >
              <Barcode size={13} />
              <span>Escáner Óptico / Placas</span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('audit')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                activeTab === 'audit' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'
              }`}
            >
              <ShieldCheck size={13} />
              <span>Auditoría Forense ({auditCount})</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
