import React from 'react';
import {
  FileSpreadsheet,
  Upload,
  Plus,
  DollarSign,
  RotateCcw,
  Search,
  Barcode,
  Tag,
  X,
  Activity,
  Eye,
  QrCode,
  Pencil,
  Trash2,
  Truck,
} from 'lucide-react';
import { Product } from '../../../types';
import { formatCOP, formatUSD, formatTRM, fetchLiveTRM } from '../../../core/services/trmService';
import { getCalibrationStatus } from '../../../utils/calibrationUtils';
import { InventoryCatalogTable } from './InventoryCatalogTable';

interface InventoryCatalogTabProps {
  products: Product[];
  filteredProducts: Product[];
  paginatedProducts: Product[];
  currentTRM: number;
  setCurrentTRM: (trm: number) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  categories: string[];
  selectedCategory: string;
  setSelectedCategory: (c: string) => void;
  hasActiveFilters: boolean;
  clearAllFilters: () => void;
  activeFilterCol: string | null;
  setActiveFilterCol: (col: string | null) => void;
  colSearchQuery: string;
  setColSearchQuery: (q: string) => void;
  colFilters: Record<string, string[]>;
  setColFilters: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  colSort: { col: string; dir: 'asc' | 'desc' } | null;
  setColSort: (s: { col: string; dir: 'asc' | 'desc' } | null) => void;
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  itemsPerPage: number;
  totalPages: number;
  onOpenExcelUpload: () => void;
  onOpenNewProduct: () => void;
  onOpenScannerSearch: () => void;
  onSelectDetail: (p: Product) => void;
  onOpenWriteOff: (p: Product) => void;
  onOpenTraceability: (p: Product) => void;
  onOpenQr: (p: Product) => void;
  onOpenEdit: (p: Product) => void;
  onRequestDelete: (p: Product) => void;
  onQuickDispatch: (p: Product) => void;
  updateProductStockDirect: (id: string, stock: number) => void;
}

export const InventoryCatalogTab: React.FC<InventoryCatalogTabProps> = ({
  products,
  filteredProducts,
  paginatedProducts,
  currentTRM,
  setCurrentTRM,
  searchQuery,
  setSearchQuery,
  categories,
  selectedCategory,
  setSelectedCategory,
  hasActiveFilters,
  clearAllFilters,
  activeFilterCol,
  setActiveFilterCol,
  colSearchQuery,
  setColSearchQuery,
  colFilters,
  setColFilters,
  colSort,
  setColSort,
  currentPage,
  setCurrentPage,
  itemsPerPage,
  totalPages,
  onOpenExcelUpload,
  onOpenNewProduct,
  onOpenScannerSearch,
  onSelectDetail,
  onOpenWriteOff,
  onOpenTraceability,
  onOpenQr,
  onOpenEdit,
  onRequestDelete,
  onQuickDispatch,
  updateProductStockDirect,
}) => (
  <div className="space-y-3.5">
    {products.length === 0 && (
      <div className="bg-white rounded-2xl p-8 sm:p-12 border-2 border-dashed border-slate-200 text-center flex flex-col items-center justify-center max-w-xl mx-auto my-6 space-y-4 shadow-2xs animate-in fade-in duration-200">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs">
          <FileSpreadsheet size={32} />
        </div>
        <div className="space-y-1">
          <h4 className="text-base font-bold text-slate-900">Catálogo de Inventario Vacío</h4>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            No hay artículos registrados actualmente en el ERP. Sube tu archivo Excel (.xlsx) oficial una sola vez para inicializar el catálogo de repuestos y materiales de Inteckno S.A.S.
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenExcelUpload}
            className="px-5 py-2.5 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm active:scale-95 transition-all"
          >
            <Upload size={15} />
            <span>Subir Archivo Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewProduct}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Plus size={15} />
            <span>Crear Artículo Manual</span>
          </button>
        </div>
      </div>
    )}

    <div className="bg-white rounded-xl p-3.5 sm:p-5 space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-gray-100">
        <div>
          <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <span>Catálogo e Inventario General Unificado</span>
            <span className="text-xs font-normal text-gray-500">
              ({filteredProducts.length} de {products.length} artículos)
            </span>
          </h3>
          <p className="text-xs text-gray-500">
            Control de existencias en tiempo real con edición numérica directa de stock disponible.
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 shrink-0"
            title="Tasa Representativa del Mercado oficial de Colombia (Superfinanciera)"
          >
            <DollarSign size={13} className="text-emerald-700" />
            <span>TRM Hoy: <strong className="text-emerald-800 font-mono">${formatTRM(currentTRM)}</strong></span>
            <button
              type="button"
              onClick={async () => {
                const fresh = await fetchLiveTRM(true);
                if (fresh) setCurrentTRM(fresh);
              }}
              title="Actualizar TRM oficial en tiempo real desde Superfinanciera"
              className="p-1 hover:bg-slate-200 rounded-md text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw size={11} />
            </button>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-2.5 text-gray-400" size={15} />
              <input
                type="text"
                placeholder="Buscar por código, descripción, ubicación..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-gray-200 focus:outline-hidden focus:border-[#00668F] bg-slate-50/50"
              />
            </div>
            <button
              type="button"
              onClick={onOpenScannerSearch}
              className="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#00668F] text-xs font-bold border border-sky-200 shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Escanear Código de Barras o QR para Búsqueda"
            >
              <Barcode size={15} />
              <span className="hidden md:inline">Escanear Código</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pb-1">
        <span className="text-xs font-semibold text-gray-500 flex items-center gap-1 shrink-0">
          <Tag size={13} />
          Categorías:
        </span>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 w-full">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all capitalize text-center flex items-center justify-center cursor-pointer ${
                selectedCategory.toLowerCase() === cat.toLowerCase()
                  ? 'bg-[#00668F] text-white shadow-xs'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              <span className="truncate">{cat === 'todos' ? 'Todas' : cat}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2.5 py-1 text-xs">
        <div className="flex items-center gap-2">
          <span className="text-slate-500 font-medium">
            Tip: Haz clic en el encabezado de cualquier columna para ordenar (A-Z) o filtrar por valores específicos como en Excel.
          </span>
          {(Object.keys(colFilters).some((k) => colFilters[k]?.length > 0) || colSort || hasActiveFilters) && (
            <button
              type="button"
              onClick={() => {
                clearAllFilters();
                setColFilters({});
                setColSort(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-sky-50 text-[#00668F] hover:bg-sky-100 transition-colors flex items-center gap-1 cursor-pointer font-bold text-[11px]"
            >
              <X size={12} />
              <span>Limpiar todos los filtros y orden</span>
            </button>
          )}
        </div>

        <div className="text-[11px] font-semibold text-slate-500 shrink-0">
          Mostrando <strong className="text-slate-900">{filteredProducts.length}</strong> de {products.length} artículos
        </div>
      </div>

      <div className="md:hidden space-y-3">
        {paginatedProducts.map((p) => {
          const isLowStock = p.availableStock <= p.minStock;
          return (
            <div
              key={p.id}
              onClick={() => onSelectDetail(p)}
              className="p-3.5 bg-slate-50 hover:bg-sky-50/50 transition-colors rounded-xl space-y-2.5 cursor-pointer border border-transparent hover:border-sky-200"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-white text-gray-900 shadow-2xs">
                      {p.sku}
                    </span>
                    <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-50 text-[#00668F]">
                      {p.category}
                    </span>
                    {p.physicalState && (
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-gray-200 text-gray-700 font-semibold capitalize">
                        {p.physicalState}
                      </span>
                    )}
                    {p.calibrationInfo && (() => {
                      const cal = getCalibrationStatus(p.calibrationInfo);
                      if (!cal.hasCalibration) return null;
                      return (
                        <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold flex items-center gap-1 ${cal.badgeClass}`}>
                          <Activity size={10} />
                          {cal.label}
                        </span>
                      );
                    })()}
                  </div>
                  <h4 className="font-semibold text-gray-900 text-sm mt-1">{p.name}</h4>
                  {p.isCriticalSpare && (
                    <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 text-[9px] font-black text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded mt-1">
                      REPUESTO CRÍTICO STC
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => onSelectDetail(p)} title="Ver Ficha Completa del Artículo" className="p-2 rounded-xl text-sky-700 hover:text-sky-800 bg-white transition-colors cursor-pointer shadow-2xs">
                    <Eye size={14} />
                  </button>
                  <button onClick={() => onOpenQr(p)} title="Generar Etiqueta QR de Asignación por Proyecto" className="p-2 rounded-xl text-amber-600 hover:text-amber-700 bg-white transition-colors cursor-pointer shadow-2xs">
                    <QrCode size={14} />
                  </button>
                  <button onClick={() => onOpenEdit(p)} title="Editar Ficha del Artículo" className="p-2 rounded-xl text-gray-500 hover:text-[#00668F] bg-white transition-colors cursor-pointer shadow-2xs">
                    <Pencil size={14} />
                  </button>
                  <button onClick={() => onRequestDelete(p)} title="Eliminar este artículo" className="p-2 rounded-xl text-gray-500 hover:text-rose-600 bg-white transition-colors cursor-pointer shadow-2xs">
                    <Trash2 size={14} />
                  </button>
                  <button onClick={() => onQuickDispatch(p)} title="Despachar este artículo" className="p-2 rounded-xl text-emerald-700 hover:text-emerald-800 bg-white transition-colors cursor-pointer shadow-2xs">
                    <Truck size={14} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs bg-white p-2.5 rounded-lg shadow-2xs">
                <div>
                  <span className="text-[10px] text-gray-400 block font-medium">Stock Disponible:</span>
                  <div className="inline-flex items-center gap-1 mt-1" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="number"
                      min="0"
                      value={p.availableStock}
                      onChange={(e) => updateProductStockDirect(p.id, Number(e.target.value))}
                      className="w-16 p-1 text-center font-black text-xs rounded-lg bg-slate-50 focus:outline-hidden"
                    />
                    <span className="text-[10px] text-gray-500 font-bold">{p.unit}</span>
                  </div>
                  <span className="text-[9px] text-gray-500 block mt-0.5" title="Físico: cantidad real en bodega | Res: unidades reservadas para proyectos">
                    Físico: <strong>{p.realStock}</strong> | Res: <strong>{p.reservedStock}</strong>
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block font-medium">Estado Stock:</span>
                  <div className="mt-1">
                    {isLowStock ? (
                      <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 text-[10px] font-black text-rose-700 bg-rose-50 px-2 py-1 rounded-md animate-pulse">
                        ⚠️ STOCK BAJO
                      </span>
                    ) : (
                      <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md">
                        ✓ Óptimo
                      </span>
                    )}
                  </div>
                  <span className="text-[9px] text-gray-400 block mt-0.5">Mínimo: {p.minStock} {p.unit}</span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block font-medium">Ubicación:</span>
                  <span className="font-mono font-bold text-gray-900 text-xs block mt-0.5">
                    {p.shelf && !p.shelf.toLowerCase().includes('bodega central')
                      ? p.shelf
                      : p.locationName && !p.locationName.toLowerCase().includes('bodega central')
                      ? p.locationName
                      : p.shelf || p.locationName || 'Sin ubicación'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block font-medium">Valor Unitario:</span>
                  <span className="font-mono font-bold text-emerald-700 text-xs block">{formatCOP(p.costPriceCOP)}</span>
                  <span className="text-gray-400 font-mono text-[10px] block">≈ {formatUSD(p.costPriceUSD)} USD</span>
                </div>
              </div>

              {p.observations && <p className="text-[11px] text-gray-500 italic px-1 line-clamp-2">{p.observations}</p>}
            </div>
          );
        })}
      </div>

      <InventoryCatalogTable
        products={products}
        paginatedProducts={paginatedProducts}
        filteredTotal={filteredProducts.length}
        currentPage={currentPage}
        setCurrentPage={setCurrentPage}
        itemsPerPage={itemsPerPage}
        totalPages={totalPages}
        activeFilterCol={activeFilterCol}
        setActiveFilterCol={setActiveFilterCol}
        colSearchQuery={colSearchQuery}
        setColSearchQuery={setColSearchQuery}
        colFilters={colFilters}
        setColFilters={setColFilters}
        colSort={colSort}
        setColSort={setColSort}
        onSelectDetail={onSelectDetail}
        onOpenWriteOff={onOpenWriteOff}
        onOpenTraceability={onOpenTraceability}
        onOpenQr={onOpenQr}
        onOpenEdit={onOpenEdit}
        onQuickDispatch={onQuickDispatch}
      />
    </div>
  </div>
);
