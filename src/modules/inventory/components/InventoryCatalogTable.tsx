import React from 'react';
import { Filter, Activity, Eye, Scissors, QrCode, Pencil, Trash2, Truck } from 'lucide-react';
import { Product } from '../../../types';
import { getCalibrationStatus } from '../../../utils/calibrationUtils';
import { formatCOP, formatUSD } from '../../../core/services/trmService';

interface ColumnHeaderWithFilterProps {
  colKey: string;
  label: string;
  values: string[];
  sortable?: boolean;
  align?: 'left' | 'center';
  activeFilterCol: string | null;
  setActiveFilterCol: (col: string | null) => void;
  colSearchQuery: string;
  setColSearchQuery: (q: string) => void;
  colFilters: Record<string, string[]>;
  setColFilters: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  colSort: { col: string; dir: 'asc' | 'desc' } | null;
  setColSort: (s: { col: string; dir: 'asc' | 'desc' } | null) => void;
}

const ColumnHeaderWithFilter: React.FC<ColumnHeaderWithFilterProps> = ({
  colKey,
  label,
  values,
  sortable = true,
  align = 'left',
  activeFilterCol,
  setActiveFilterCol,
  colSearchQuery,
  setColSearchQuery,
  colFilters,
  setColFilters,
  colSort,
  setColSort,
}) => {
  const isActive = (colFilters[colKey]?.length ?? 0) > 0 || colSort?.col === colKey;

  return (
    <th className={`p-2 relative select-none ${align === 'center' ? 'text-center' : ''}`}>
      <div className={`flex items-center ${align === 'center' ? 'justify-center' : 'justify-between'} gap-1`}>
        <span className="truncate">{label}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setActiveFilterCol(activeFilterCol === colKey ? null : colKey);
            setColSearchQuery('');
          }}
          className={`p-1 rounded hover:bg-[#323846] transition-colors ${
            isActive ? 'text-[#00668F] font-black' : 'text-slate-400'
          }`}
          title="Filtrar u ordenar columna"
        >
          <Filter size={11} />
        </button>
      </div>
      {activeFilterCol === colKey && (
        <div
          className="absolute left-0 top-full mt-1 w-56 bg-[#1E222B]   rounded-xl shadow-xl z-50 p-2.5 text-xs font-normal text-left"
          onClick={(e) => e.stopPropagation()}
        >
          {sortable && (
            <div className="flex flex-col gap-1 pb-2  ">
              <button
                type="button"
                onClick={() => {
                  setColSort({ col: colKey, dir: 'asc' });
                  setActiveFilterCol(null);
                }}
                className="text-left px-2 py-1 rounded hover:bg-[#262B38] flex items-center justify-between font-medium text-slate-200"
              >
                <span>Ordenar A a Z</span>
                <span className="text-[10px] text-slate-400 font-bold">↑</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setColSort({ col: colKey, dir: 'desc' });
                  setActiveFilterCol(null);
                }}
                className="text-left px-2 py-1 rounded hover:bg-[#262B38] flex items-center justify-between font-medium text-slate-200"
              >
                <span>Ordenar Z a A</span>
                <span className="text-[10px] text-slate-400 font-bold">↓</span>
              </button>
            </div>
          )}
          <div className={sortable ? 'pt-2' : ''}>
            <input
              type="text"
              placeholder="Buscar en lista..."
              value={colSearchQuery}
              onChange={(e) => setColSearchQuery(e.target.value)}
              className="w-full px-2 py-1 text-xs   rounded-lg mb-2 focus:outline-hidden text-[#F8FAFC]"
            />
            <div className="max-h-36 overflow-y-auto space-y-1">
              {values
                .filter((s) => s.toLowerCase().includes(colSearchQuery.toLowerCase()))
                .slice(0, 40)
                .map((val) => {
                  const isChecked = colFilters[colKey]?.includes(val) ?? false;
                  return (
                    <label key={val} className="flex items-center gap-2 px-1 py-0.5 hover:bg-[#161920] rounded cursor-pointer text-slate-200">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => {
                          const prev = colFilters[colKey] || [];
                          const next = e.target.checked
                            ? [...prev, val]
                            : prev.filter((v) => v !== val);
                          setColFilters({ ...colFilters, [colKey]: next });
                        }}
                        className="rounded  text-[#00668F]"
                      />
                      <span className="truncate font-mono">{val}</span>
                    </label>
                  );
                })}
            </div>
            <div className="pt-2 mt-2   flex justify-between">
              <button
                type="button"
                onClick={() => setColFilters({ ...colFilters, [colKey]: [] })}
                className="text-[10px] text-rose-600 font-bold hover:underline"
              >
                Limpiar filtro
              </button>
              <button
                type="button"
                onClick={() => setActiveFilterCol(null)}
                className="text-[10px] bg-[#00668F] text-white px-2 py-0.5 rounded font-bold"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </th>
  );
};

interface InventoryCatalogTableProps {
  products: Product[];
  paginatedProducts: Product[];
  filteredTotal: number;
  currentPage: number;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  itemsPerPage: number;
  totalPages: number;
  activeFilterCol: string | null;
  setActiveFilterCol: (col: string | null) => void;
  colSearchQuery: string;
  setColSearchQuery: (q: string) => void;
  colFilters: Record<string, string[]>;
  setColFilters: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  colSort: { col: string; dir: 'asc' | 'desc' } | null;
  setColSort: (s: { col: string; dir: 'asc' | 'desc' } | null) => void;
  onSelectDetail: (p: Product) => void;
  onOpenWriteOff: (p: Product) => void;
  onOpenTraceability: (p: Product) => void;
  onOpenQr: (p: Product) => void;
  onOpenEdit: (p: Product) => void;
  onRequestDelete: (p: Product) => void;
  onQuickDispatch: (p: Product) => void;
  onRequestReplenishment?: (p: Product) => void;
  onOpenPhysicalCount?: (p: Product) => void;
}

export const InventoryCatalogTable: React.FC<InventoryCatalogTableProps> = ({
  products,
  paginatedProducts,
  filteredTotal,
  currentPage,
  setCurrentPage,
  itemsPerPage,
  totalPages,
  activeFilterCol,
  setActiveFilterCol,
  colSearchQuery,
  setColSearchQuery,
  colFilters,
  setColFilters,
  colSort,
  setColSort,
  onSelectDetail,
  onOpenWriteOff,
  onOpenTraceability,
  onOpenQr,
  onOpenEdit,
  onRequestDelete,
  onQuickDispatch,
  onRequestReplenishment,
  onOpenPhysicalCount,
}) => {
  const headerShared = {
    activeFilterCol,
    setActiveFilterCol,
    colSearchQuery,
    setColSearchQuery,
    colFilters,
    setColFilters,
    colSort,
    setColSort,
  };

  return (
    <div className="hidden md:block rounded-xl overflow-hidden bg-[#1E222B] w-full max-w-full min-w-0   shadow-2xs">
      <div className="overflow-x-auto w-full max-w-full">
        <table className="w-full text-left text-xs  min-w-[760px]">
          <thead>
            <tr className="bg-[#161920] text-[#94A3B8] font-bold text-[11px]">
              <ColumnHeaderWithFilter colKey="sku" label="Código Referencia" values={Array.from(new Set(products.map((p) => p.sku)))} {...headerShared} />
              <ColumnHeaderWithFilter colKey="name" label="Descripción" values={Array.from(new Set(products.map((p) => p.name)))} {...headerShared} />
              <ColumnHeaderWithFilter colKey="category" label="Categoría" values={Array.from(new Set(products.map((p) => p.category)))} {...headerShared} />
              <th className="p-2 text-center select-none">Stock Operativo Disp.</th>
              <ColumnHeaderWithFilter colKey="unit" label="Unidad" values={Array.from(new Set(products.map((p) => p.unit)))} sortable={false} align="center" {...headerShared} />
              <ColumnHeaderWithFilter
                colKey="locationName"
                label="Ubicación"
                values={Array.from(new Set(products.map((p) => p.shelf || p.locationName || 'Sin ubicación')))}
                {...headerShared}
              />
              <th className="p-2 text-right select-none">Valor Unit. COP</th>
              <th className="p-2 text-center select-none">Estado</th>
              <th className="p-2 text-center select-none">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">
            {paginatedProducts.map((p) => (
              <tr
                key={p.id}
                onClick={() => onSelectDetail(p)}
                className="bg-[#1E222B] hover:bg-[#262B38] transition-colors cursor-pointer group"
                title="Haz clic para ver la ficha completa, especificaciones técnicas y hoja de seguridad"
              >
                <td className="p-3 font-mono font-bold text-[#F8FAFC] whitespace-nowrap">
                  <span className="px-2 py-0.5 rounded-md bg-[#262B38] group-hover:bg-[#323846] transition-all">
                    {p.sku}
                  </span>
                </td>

                <td className="p-3 font-semibold text-[#F8FAFC] max-w-xs">
                  <div className="group-hover:text-[#F97316] transition-colors">{p.name}</div>
                  <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                    {p.isCriticalSpare && (
                      <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 text-[9px] font-black text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">
                        REPUESTO CRÍTICO STC
                      </span>
                    )}
                    {p.physicalState && (
                      <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 text-[9px] font-semibold text-[#94A3B8] bg-[#262B38] px-1.5 py-0.5 rounded capitalize">
                        {p.physicalState}
                      </span>
                    )}
                    {p.calibrationInfo && (() => {
                      const cal = getCalibrationStatus(p.calibrationInfo);
                      if (!cal.hasCalibration) return null;
                      return (
                        <span className={`whitespace-nowrap inline-flex items-center gap-1 text-[9px] px-1.5 py-0.5 rounded font-bold ${cal.badgeClass}`}>
                          <Activity size={10} />
                          {cal.label}
                        </span>
                      );
                    })()}
                  </div>
                </td>

                <td className="p-3">
                  <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-50 text-[#00668F]">
                    {p.category}
                  </span>
                </td>

                <td className="p-3 text-center whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5 bg-[#161920] rounded-xl p-1" onClick={(e) => e.stopPropagation()}>
                    <span
                      title="Stock operativo disponible (usar Movimiento formal de Ajuste para modificar)"
                      className="px-2 py-1 text-center font-black text-xs rounded-lg bg-[#1E222B] text-[#F8FAFC]  "
                    >
                      {p.availableStock}
                    </span>
                    <span className="text-[10px] text-gray-400 font-medium pr-1">{p.unit}</span>
                  </div>
                  <div className="text-[9px] text-gray-500 mt-0.5" title="Físico: existencia en almacén | Res: apartado para proyectos activos">
                    Físico: <strong>{p.realStock ?? p.availableStock}</strong> | Res: <strong>{p.reservedStock || 0}</strong>
                    {(p.totalEntradas !== undefined || p.totalSalidas !== undefined) && (
                      <div className="text-[8px] text-slate-400">
                        Ent: {p.totalEntradas || 0} • Sal: {p.totalSalidas || 0}
                      </div>
                    )}
                  </div>
                </td>

                <td className="p-3 text-center">
                  <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-gray-100 text-[#F8FAFC]">{p.unit}</span>
                </td>

                <td className="p-3 text-[11px] whitespace-nowrap">
                  <span className="font-mono font-bold text-[#F8FAFC] bg-[#262B38] px-2 py-0.5 rounded-md inline-block">
                    {p.shelf && !p.shelf.toLowerCase().includes('bodega central')
                      ? p.shelf
                      : p.locationName && !p.locationName.toLowerCase().includes('bodega central')
                      ? p.locationName
                      : p.shelf || p.locationName || 'Sin ubicación'}
                  </span>
                  {p.purchaseYear && <div className="text-[10px] text-gray-400 mt-0.5 font-mono">Año: {p.purchaseYear}</div>}
                </td>

                <td className="p-3 text-right whitespace-nowrap">
                  <div className="font-mono font-bold text-[#F8FAFC] text-xs">{formatCOP(p.costPriceCOP)}</div>
                  <div className="text-[10px] text-gray-400 font-mono">≈ {formatUSD(p.costPriceUSD)} USD</div>
                </td>

                <td className="p-3 text-center whitespace-nowrap">
                  {(() => {
                    const cal = p.calibrationInfo ? getCalibrationStatus(p.calibrationInfo) : null;
                    const isExpiredCal = cal && cal.status === 'expired';
                    const isCriticalCal = cal && cal.status === 'critical_1m';
                    if (p.availableStock <= 0 || isExpiredCal) {
                      return (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700  ">
                          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                          {p.availableStock <= 0 ? 'Sin Stock' : 'Calibración Vencida'}
                        </span>
                      );
                    }
                    if (isCriticalCal) {
                      return (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#F97316]/20 text-[#F97316]">
                          <span className="w-2 h-2 rounded-full bg-[#F97316] animate-pulse" />
                          {cal.label}
                        </span>
                      );
                    }
                    if (p.availableStock <= p.minStock) {
                      return (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700  ">
                          <span className="w-2 h-2 rounded-full bg-amber-500" />
                          Bajo Mínimo ({p.minStock})
                        </span>
                      );
                    }
                    return (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700  ">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        Óptimo Operativo
                      </span>
                    );
                  })()}
                </td>

                <td className="p-3 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center justify-center gap-1">
                    <button onClick={() => onSelectDetail(p)} title="Ver Ficha Técnica y Detalle Maestro" className="p-1.5 rounded-lg text-gray-400 hover:text-sky-700 hover:bg-sky-50 transition-colors cursor-pointer">
                      <Eye size={14} />
                    </button>
                    <button title="Solicitar Baja por Retazo, Merma o Daño" onClick={() => onOpenWriteOff(p)} className="p-1.5 rounded-lg text-gray-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer">
                      <Scissors size={14} />
                    </button>
                    <button onClick={() => onOpenTraceability(p)} className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#00668F] hover:bg-blue-50 transition-colors cursor-pointer" title="Ver Trazabilidad y Adjuntos Técnicos">
                      <Eye size={13} />
                    </button>
                    <button onClick={() => onOpenQr(p)} title="Generar Etiqueta QR" className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer">
                      <QrCode size={14} />
                    </button>
                    <button onClick={() => onOpenEdit(p)} title="Editar Ficha del Artículo" className="p-1.5 rounded-lg text-gray-400 hover:text-[#00668F] hover:bg-sky-50 transition-colors cursor-pointer">
                      <Pencil size={14} />
                    </button>
                    <button type="button" onClick={() => onRequestDelete(p)} title="Eliminar artículo del catálogo" className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer">
                      <Trash2 size={14} />
                    </button>
                    <button onClick={() => onQuickDispatch(p)} title="Despachar a frente de obra" className="p-1.5 rounded-lg text-gray-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer">
                      <Truck size={14} />
                    </button>
                    {onOpenPhysicalCount && (
                      <button
                        type="button"
                        onClick={() => onOpenPhysicalCount(p)}
                        title="Conteo Físico / Ajuste NIC 2"
                        className="px-2 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-[10px] font-bold transition-colors cursor-pointer"
                      >
                        Conteo Físico
                      </button>
                    )}
                    {onRequestReplenishment &&
                      (p.availableStock ?? ((p.realStock ?? 0) - (p.reservedStock ?? 0))) <= (p.minStock || 0) && (
                        <button
                          type="button"
                          onClick={() => onRequestReplenishment(p)}
                          title="Solicitar Reposición (SOLPED)"
                          className="px-2 py-1 rounded-lg bg-[#F97316] hover:bg-[#F97316]/90 text-white text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          Solicitar Reposición (SOLPED)
                        </button>
                      )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-[#161920]   rounded-b-xl text-xs text-gray-600">
          <div>
            Mostrando <span className="font-bold text-[#F8FAFC]">{(currentPage - 1) * itemsPerPage + 1}</span> a{' '}
            <span className="font-bold text-[#F8FAFC]">{Math.min(currentPage * itemsPerPage, filteredTotal)}</span> de{' '}
            <span className="font-bold text-[#F8FAFC]">{filteredTotal}</span> artículos
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 rounded-lg   bg-[#1E222B] font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Anterior
            </button>
            <span className="font-semibold text-[#F8FAFC]">Página {currentPage} de {totalPages}</span>
            <button
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 rounded-lg   bg-[#1E222B] font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Siguiente
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
