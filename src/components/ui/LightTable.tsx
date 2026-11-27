import React from 'react';

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

interface LightTableProps<T> {
  data: T[];
  columns: Column<T>[];
  keyExtractor: (item: T) => string;
  onRowClick?: (item: T) => void;
  emptyMessage?: string;
  emptySubtitle?: string;
  emptyAction?: {
    label: string;
    onClick: () => void;
  };
}

export function LightTable<T>({
  data,
  columns,
  keyExtractor,
  onRowClick,
  emptyMessage = 'No hay registros disponibles.',
  emptySubtitle,
  emptyAction,
}: LightTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className="p-8 text-center bg-white border border-[rgba(17,24,39,0.08)] rounded-2xl space-y-1.5 shadow-xs">
        <p className="text-xs sm:text-sm text-gray-900 font-bold">{emptyMessage}</p>
        {emptySubtitle && (
          <p className="text-xs text-gray-500 font-medium max-w-sm mx-auto">{emptySubtitle}</p>
        )}
        {emptyAction && (
          <div className="pt-2.5">
            <button
              type="button"
              onClick={emptyAction.onClick}
              className="px-4 py-2 rounded-full bg-[#18181B] hover:bg-black text-white text-xs font-semibold transition-all inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{emptyAction.label}</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-full min-w-0">
      {/* VISTA MÓVIL (< 768px): Tarjetas de Datos Táctiles Curvas */}
      <div className="md:hidden space-y-2.5">
        {data.map((item) => {
          const key = keyExtractor(item);
          const firstCol = columns[0];
          const lastCol = columns.length > 1 ? columns[columns.length - 1] : null;
          const middleCols = columns.slice(1, lastCol ? columns.length - 1 : undefined);

          return (
            <div
              key={key}
              onClick={() => onRowClick && onRowClick(item)}
              className={`bg-white border border-[rgba(17,24,39,0.08)] rounded-2xl p-4 space-y-2.5 transition-colors shadow-xs ${
                onRowClick ? 'cursor-pointer active:bg-gray-50' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  {firstCol.render ? firstCol.render(item) : (item as any)[firstCol.key]}
                </div>
                {lastCol && (
                  <div className={`shrink-0 ${lastCol.align === 'center' ? 'text-center' : lastCol.align === 'left' ? 'text-left' : 'text-right'}`}>
                    {lastCol.render ? lastCol.render(item) : (item as any)[lastCol.key]}
                  </div>
                )}
              </div>

              {middleCols.length > 0 && (
                <div className="pt-2 grid grid-cols-2 gap-2.5 text-xs">
                  {middleCols.map((col) => (
                    <div key={col.key} className={`min-w-0 ${col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'}`}>
                      <span className="text-[10.5px] text-gray-500 block font-semibold uppercase tracking-wider">
                        {col.header}
                      </span>
                      <div className="mt-0.5 truncate text-gray-900 font-medium">
                        {col.render ? col.render(item) : (item as any)[col.key]}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* VISTA TABLET & DESKTOP (>= 768px): Tabla Capsule Executive */}
      <div className="hidden md:block w-full max-w-full min-w-0 overflow-x-auto rounded-2xl bg-white border border-[rgba(17,24,39,0.08)] shadow-xs">
        <table className="w-full text-left min-w-full">
          <thead>
            <tr className="border-b border-gray-100 bg-[#F9FAFB]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-3.5 px-4 text-[11px] font-semibold text-gray-500 uppercase tracking-wider ${
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.map((item) => {
              const key = keyExtractor(item);
              return (
                <tr
                  key={key}
                  onClick={() => onRowClick && onRowClick(item)}
                  className={`group transition-colors duration-150 hover:bg-gray-50/80 ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-3.5 px-4 text-xs font-medium text-gray-800 align-middle ${
                        col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                      } ${col.className || ''}`}
                    >
                      {col.render ? col.render(item) : (item as any)[col.key]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
