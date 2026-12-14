import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Download, ShieldCheck } from 'lucide-react';
import { DispatchRemission } from '../../../types';
import { subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { formatCOP } from '../../../core/services/trmService';
import { useErp } from '../../../core/storage/erpStore';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

function formatKardexDate(mov: any): string {
  const raw =
    mov?.fecha ??
    mov?.fechaMovimiento ??
    mov?.createdAt ??
    mov?.updatedAt ??
    mov?.timestamp;
  if (!raw) return 'Sin fecha';
  let dateObj: Date | null = null;
  if (typeof raw?.toDate === 'function') {
    dateObj = raw.toDate();
  } else if (typeof raw?.seconds === 'number') {
    dateObj = new Date(raw.seconds * 1000);
  } else {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) dateObj = parsed;
  }
  if (!dateObj || Number.isNaN(dateObj.getTime())) return String(raw);
  return dateObj.toLocaleString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface InventoryHistoryTabProps {
  remissions: DispatchRemission[];
  onSelectRemission: (rem: DispatchRemission) => void;
  navigateWithContext: (module: any, action: string, data?: any) => void;
}

export const InventoryHistoryTab: React.FC<InventoryHistoryTabProps> = ({
  remissions,
  onSelectRemission,
  navigateWithContext,
}) => {
  const { products } = useErp();
  const [kardexRows, setKardexRows] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [kardexSearch, setKardexSearch] = useState('');
  const [kardexWarehouse, setKardexWarehouse] = useState('');
  const [kardexType, setKardexType] = useState('');
  const [kardexFrom, setKardexFrom] = useState('');
  const [kardexTo, setKardexTo] = useState('');

  useEffect(() => {
    const unsub = subscribeGranularCollection<any>(COLECCIONES_V3.movimientosKardex, (rows) => {
      const sorted = [...rows].sort((a, b) =>
        String(b.fecha || b.createdAt || '').localeCompare(String(a.fecha || a.createdAt || ''))
      );
      setKardexRows(sorted);
    });
    const unsubWh = subscribeGranularCollection<any>(COLECCIONES_V3.bodegas, setWarehouses);
    return () => {
      unsub();
      unsubWh();
    };
  }, []);

  const filteredKardex = useMemo(() => {
    return kardexRows.filter((row) => {
      const fecha = String(row.fecha || row.createdAt || '').slice(0, 10);
      const q = kardexSearch.trim().toLowerCase();
      const matchQuery =
        !q ||
        String(row.productoNombre || row.productName || '').toLowerCase().includes(q) ||
        String(row.sku || row.productSku || '').toLowerCase().includes(q) ||
        String(row.documentoOrigen || row.documentRef || '').toLowerCase().includes(q);
      const matchWh =
        !kardexWarehouse ||
        String(row.bodegaId || row.warehouseId || '') === kardexWarehouse ||
        String(row.bodegaNombre || '') === kardexWarehouse;
      const matchType = !kardexType || String(row.tipoMovimiento || row.type || '') === kardexType;
      const matchFrom = !kardexFrom || (fecha && fecha >= kardexFrom);
      const matchTo = !kardexTo || (fecha && fecha <= kardexTo);
      return matchQuery && matchWh && matchType && matchFrom && matchTo;
    });
  }, [kardexRows, kardexSearch, kardexWarehouse, kardexType, kardexFrom, kardexTo]);

  const warehouseOptions = useMemo(() => {
    const fromKardex = kardexRows.map((r) => String(r.bodegaId || r.warehouseId || '')).filter(Boolean);
    const fromBodegas = warehouses.map((w) => String(w.code || w.id || '')).filter(Boolean);
    return Array.from(new Set([...fromBodegas, ...fromKardex]));
  }, [kardexRows, warehouses]);

  const movementTypes = useMemo(
    () => Array.from(new Set(kardexRows.map((r) => String(r.tipoMovimiento || r.type || '')).filter(Boolean))),
    [kardexRows]
  );

  const resolveWarehouseName = (idOrCode?: string, fallbackName?: string) => {
    if (fallbackName) return fallbackName;
    const key = String(idOrCode || 'BOD-01');
    if (key === 'wh-1' || key === 'wh-central') {
      return warehouses.find((w) => w.esPrincipal)?.name || 'Almacén Central Medellín';
    }
    const found = warehouses.find((w) => w.id === key || w.code === key);
    return found?.name || key;
  };

  const handleExportCsv = () => {
    const headers = [
      'Fecha',
      'Documento Origen',
      'Bodega',
      'Movimiento',
      'Producto / SKU',
      'Entrada Cant',
      'Entrada Valor COP',
      'Salida Cant',
      'Salida Valor COP',
      'Saldo Cant',
      'Costo Promedio COP',
      'Saldo Valor COP',
    ];
    const lines = filteredKardex.map((r) => {
      const qty = Number(r.cantidad ?? r.delta ?? 0);
      const prod = products.find(
        (p) => p.id === (r.productoId || r.productId) || p.sku === (r.sku || r.productSku)
      );
      const fallbackUnitCost = Number(prod?.costPriceCOP ?? 0);
      const unitCost = Number(r.costoUnitarioCOP ?? r.saldoCostoPromedioCOP ?? 0) || fallbackUnitCost;
      const val = Number(r.costoTotalCOP || 0) > 0 ? Number(r.costoTotalCOP) : Math.abs(qty) * unitCost;
      const isIn = qty >= 0;
      return [
        formatKardexDate(r),
        r.documentoOrigen || r.documentRef || r.id,
        resolveWarehouseName(r.bodegaId || r.warehouseId, r.bodegaNombre),
        r.tipoMovimiento || r.type || 'ajuste',
        `${r.sku || r.productSku || ''} ${r.productoNombre || r.productName || ''}`.trim(),
        isIn ? Math.abs(qty) : 0,
        isIn ? val : 0,
        !isIn ? Math.abs(qty) : 0,
        !isIn ? val : 0,
        Number(r.saldoCantidad ?? r.newStock ?? 0),
        unitCost,
        Number(r.saldoValorTotalCOP || 0) > 0 ? Number(r.saldoValorTotalCOP) : Number(r.saldoCantidad ?? r.newStock ?? 0) * unitCost,
      ]
        .map((c) => `"${String(c).replace(/"/g, '""')}"`)
        .join(',');
    });
    const csv = [headers.join(','), ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kardex_nic2_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
  <div className="bg-[#1E222B] rounded-xl p-3.5 sm:p-5 space-y-5">
    <div className="flex items-center justify-between pb-2">
      <div>
        <h3 className="text-lg font-bold text-[#F8FAFC]">
          Historial de Remisiones y Custodia en Terreno
        </h3>
        <p className="text-xs text-[#94A3B8]">
          Trazabilidad completa de responsables, fechas de despacho, reingresos y costos liquidados.
        </p>
      </div>
    </div>

    <div className="md:hidden space-y-3">
      {remissions.map((rem) => (
        <div
          key={rem.id}
          onClick={() => onSelectRemission(rem)}
          className="p-3.5 bg-[#161920] rounded-xl space-y-2.5 cursor-pointer hover:bg-[#262B38] transition-colors  "
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-mono font-bold text-xs text-[#00668F]">
                {rem.remissionNumber}
              </span>
              {rem.returnRemissionNumber && (
                <span className="font-mono text-[10px] text-gray-500">
                  → {rem.returnRemissionNumber}
                </span>
              )}
            </div>
            <span
              className={`whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                rem.status === 'retornado_total'
                  ? 'bg-emerald-100 text-emerald-800'
                  : rem.status === 'retornado_parcial'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-blue-100 text-blue-800'
              }`}
            >
              {rem.status === 'retornado_total'
                ? 'Retornado Total'
                : rem.status === 'retornado_parcial'
                ? 'Retornado Parcial'
                : 'En Campo'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-[10px] text-gray-400 block font-medium">Proyecto STC:</span>
              {rem.projectId ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigateWithContext('proyectos', 'view_project', { projectId: rem.projectId, tab: 'costs' });
                  }}
                  className="font-semibold text-[#00668F] hover:underline flex items-center gap-1 group text-xs text-left"
                >
                  <span className="truncate">{rem.projectCode}</span>
                  <ArrowRight size={10} className="shrink-0" />
                </button>
              ) : (
                <span className="font-semibold text-[#F8FAFC] truncate block">{rem.projectCode}</span>
              )}
              {rem.itemCode && (
                <span className="px-1.5 py-0.2 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold block mt-0.5">
                  {rem.itemCode}
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] text-gray-400 block font-medium">Técnico Responsable:</span>
              <span className="font-medium text-[#F8FAFC] truncate block">{rem.responsibleTechnicianName}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 block font-medium">Fecha Salida:</span>
              <span className="text-gray-600 block">{rem.departureDate}</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 block font-medium">Fecha Retorno:</span>
              <span className="text-gray-600 block">{rem.actualReturnDate || rem.expectedReturnDate}</span>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between text-xs bg-[#1E222B] p-2.5 rounded-lg">
            <span className="text-gray-500 text-[11px] font-medium">Costo Consumido:</span>
            <span className="font-mono font-bold text-[#F8FAFC]">
              ${rem.totalConsumedValueUSD.toLocaleString()} USD
            </span>
          </div>
        </div>
      ))}
    </div>

    <div className="hidden md:block rounded-xl overflow-hidden bg-[#1E222B] w-full max-w-full min-w-0">
      <div className="overflow-x-auto w-full max-w-full">
        <table className="w-full text-left text-xs  min-w-[700px]">
          <thead>
            <tr className="bg-[#161920] text-white font-bold text-[11px]">
              <th className="p-3">Remisión Salida</th>
              <th className="p-3">Remisión Reingreso</th>
              <th className="p-3">Proyecto STC</th>
              <th className="p-3">Técnico Responsable</th>
              <th className="p-3">Fecha Salida</th>
              <th className="p-3">Fecha Retorno</th>
              <th className="p-3 text-center">Estado</th>
              <th className="p-3 text-right">Costo Consumido Imputado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-[#94A3B8]">
            {remissions.map((rem) => (
              <tr
                key={rem.id}
                onClick={() => onSelectRemission(rem)}
                className="hover:bg-[#161920] cursor-pointer transition-colors"
                title="Haz clic para ver el detalle completo de la remisión y firmas"
              >
                <td className="p-3 font-mono font-bold text-[#00668F]">{rem.remissionNumber}</td>
                <td className="p-3 font-mono text-gray-600">{rem.returnRemissionNumber || 'Pendiente'}</td>
                <td className="p-3 font-semibold text-[#F8FAFC]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {rem.projectId ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigateWithContext('proyectos', 'view_project', {
                            projectId: rem.projectId,
                            tab: 'costs',
                            itemCode: rem.itemCode,
                          });
                        }}
                        className="font-bold text-[#00668F] hover:underline flex items-center gap-1 group text-xs cursor-pointer"
                        title={rem.itemCode ? `Ir al Proyecto ${rem.projectCode} (ITEM ${rem.itemCode})` : `Ir al Proyecto ${rem.projectCode} (Matriz de Costos)`}
                      >
                        <span>{rem.projectCode}</span>
                        <ArrowRight size={10} className="opacity-60 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ) : (
                      rem.projectCode
                    )}
                    {rem.itemCode && (
                      <span className="px-1.5 py-0.2 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold">
                        {rem.itemCode}
                      </span>
                    )}
                  </div>
                </td>
                <td className="p-3 font-medium text-[#F8FAFC]">{rem.responsibleTechnicianName}</td>
                <td className="p-3 text-gray-500">{rem.departureDate}</td>
                <td className="p-3 text-gray-500">{rem.actualReturnDate || rem.expectedReturnDate}</td>
                <td className="p-3 text-center">
                  <span
                    className={`whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                      rem.status === 'retornado_total'
                        ? 'bg-emerald-100 text-emerald-800'
                        : rem.status === 'retornado_parcial'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {rem.status === 'retornado_total'
                      ? 'Retornado Total'
                      : rem.status === 'retornado_parcial'
                      ? 'Retornado Parcial'
                      : 'En Campo'}
                  </span>
                </td>
                <td className="p-3 text-right font-mono font-bold text-[#F8FAFC]">
                  <div>{formatCOP(Number(rem.totalConsumedValueUSD || 0))}</div>
                  <div className="flex items-center justify-end gap-1.5 mt-0.5">
                    {rem.recipientSignatureUrl && (
                      <span className="text-[10px] text-emerald-600 font-sans font-medium inline-flex items-center gap-0.5" title={`Firma Salida: ${rem.recipientSignerName || 'Receptor'}`}>
                        <ShieldCheck size={11} /> Salida
                      </span>
                    )}
                    {rem.returnSignatureUrl && (
                      <span className="text-[10px] text-sky-600 font-sans font-medium inline-flex items-center gap-0.5" title={`Firma Retorno: ${rem.returnSignerName || 'Receptor'}`}>
                        <ShieldCheck size={11} /> Reingreso
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>

    {/* Kardex Histórico Valorizado NIIF NIC 2 */}
    <div className="pt-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#F8FAFC]">
            Kardex Histórico Valorizado (NIIF NIC 2)
          </h3>
          <p className="text-xs text-[#94A3B8]">
            Movimientos por bodega, costo promedio ponderado y saldos valorizados en tiempo real.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0284C7] hover:bg-[#0284C7]/90 text-white text-xs font-bold cursor-pointer self-start sm:self-auto"
        >
          <Download size={13} /> Exportar CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <div>
          <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Producto / Documento</label>
          <input
            type="text"
            value={kardexSearch}
            onChange={(e) => setKardexSearch(e.target.value)}
            placeholder="SKU, nombre o documento..."
            className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] placeholder-[#94A3B8]/60"
          />
        </div>
        <div>
          <CreatableSelect
            label="Bodega"
            value={kardexWarehouse ? resolveWarehouseName(kardexWarehouse) : ''}
            onChange={(val) => {
              const found = warehouseOptions.find((id) => resolveWarehouseName(id) === val || id === val);
              setKardexWarehouse(found || val);
            }}
            options={warehouseOptions.map((id) => ({ id, name: resolveWarehouseName(id) }))}
            placeholder="Todas las bodegas"
            allowCreate={false}
          />
        </div>
        <div>
          <CreatableSelect
            label="Tipo de Movimiento"
            value={kardexType}
            onChange={(val) => setKardexType(val)}
            options={movementTypes}
            placeholder="Todos los tipos"
            allowCreate={false}
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Desde</label>
          <input
            type="date"
            value={kardexFrom}
            onChange={(e) => setKardexFrom(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC]"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Hasta</label>
          <input
            type="date"
            value={kardexTo}
            onChange={(e) => setKardexTo(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC]"
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl bg-[#161920]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#262B38] text-[#F8FAFC] font-bold text-[11px]">
            <tr>
              <th className="p-2.5">Fecha</th>
              <th className="p-2.5">Documento Origen</th>
              <th className="p-2.5">Bodega</th>
              <th className="p-2.5">Movimiento</th>
              <th className="p-2.5 text-right">Entrada (Cant / $)</th>
              <th className="p-2.5 text-right">Salida (Cant / $)</th>
              <th className="p-2.5 text-right">Saldo Cant.</th>
              <th className="p-2.5 text-right">Costo Promedio ($)</th>
              <th className="p-2.5 text-right">Saldo Valor ($)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">
            {filteredKardex.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-4 text-center text-[#94A3B8]">
                  Sin movimientos registrados en Kardex para los filtros seleccionados.
                </td>
              </tr>
            ) : (
              filteredKardex.slice(0, 100).map((row) => {
                const qty = Number(row.cantidad ?? row.delta ?? 0);
                const prod = products.find(
                  (p) => p.id === (row.productoId || row.productId) || p.sku === (row.sku || row.productSku)
                );
                const fallbackUnitCost = Number(prod?.costPriceCOP ?? 0);
                const unitCost = Number(row.costoUnitarioCOP ?? row.saldoCostoPromedioCOP ?? 0) || fallbackUnitCost;
                const val = Number(row.costoTotalCOP || 0) > 0 ? Number(row.costoTotalCOP) : Math.abs(qty) * unitCost;
                const saldoCant = Number(row.saldoCantidad ?? row.newStock ?? 0);
                const saldoVal = Number(row.saldoValorTotalCOP || 0) > 0 ? Number(row.saldoValorTotalCOP) : saldoCant * unitCost;
                const isIn = qty >= 0;
                return (
                  <tr key={row.id} className="hover:bg-[#262B38]/60">
                    <td className="p-2.5 font-mono text-[#94A3B8]">
                      {formatKardexDate(row)}
                    </td>
                    <td className="p-2.5 font-mono text-[#0284C7]">
                      {row.documentoOrigen || row.documentRef || row.id}
                    </td>
                    <td className="p-2.5">{resolveWarehouseName(row.bodegaId || row.warehouseId, row.bodegaNombre)}</td>
                    <td className="p-2.5">{row.tipoMovimiento || row.type || 'ajuste'}</td>
                    <td className="p-2.5 text-right font-mono text-emerald-400">
                      {isIn ? `${Math.abs(qty)} / ${formatCOP(val)}` : '—'}
                    </td>
                    <td className="p-2.5 text-right font-mono text-rose-400">
                      {!isIn ? `${Math.abs(qty)} / ${formatCOP(val)}` : '—'}
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold">
                      {saldoCant}
                    </td>
                    <td className="p-2.5 text-right font-mono">
                      {formatCOP(unitCost)}
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-[#F97316]">
                      {formatCOP(saldoVal)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  </div>
  );
};
