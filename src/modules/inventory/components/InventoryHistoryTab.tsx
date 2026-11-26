import React from 'react';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { DispatchRemission } from '../../../types';

interface InventoryHistoryTabProps {
  remissions: DispatchRemission[];
  onSelectRemission: (rem: DispatchRemission) => void;
  navigateWithContext: (module: any, action: string, data?: any) => void;
}

export const InventoryHistoryTab: React.FC<InventoryHistoryTabProps> = ({
  remissions,
  onSelectRemission,
  navigateWithContext,
}) => (
  <div className="bg-white rounded-xl p-3.5 sm:p-5 space-y-3.5">
    <div className="flex items-center justify-between pb-2 border-b border-gray-100">
      <div>
        <h3 className="text-lg font-bold text-gray-900">
          Historial de Remisiones y Custodia en Terreno
        </h3>
        <p className="text-xs text-gray-500">
          Trazabilidad completa de responsables, fechas de despacho, reingresos y costos liquidados.
        </p>
      </div>
    </div>

    <div className="md:hidden space-y-3">
      {remissions.map((rem) => (
        <div
          key={rem.id}
          onClick={() => onSelectRemission(rem)}
          className="p-3.5 bg-slate-50 rounded-xl space-y-2.5 cursor-pointer hover:bg-slate-100 transition-colors border border-slate-200/80"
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
                <span className="font-semibold text-gray-900 truncate block">{rem.projectCode}</span>
              )}
              {rem.itemCode && (
                <span className="px-1.5 py-0.2 rounded-md bg-blue-100 text-blue-800 text-[10px] font-bold block mt-0.5">
                  {rem.itemCode}
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] text-gray-400 block font-medium">Técnico Responsable:</span>
              <span className="font-medium text-gray-800 truncate block">{rem.responsibleTechnicianName}</span>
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

          <div className="pt-2 flex items-center justify-between text-xs bg-white p-2.5 rounded-lg">
            <span className="text-gray-500 text-[11px] font-medium">Costo Consumido:</span>
            <span className="font-mono font-bold text-gray-900">
              ${rem.totalConsumedValueUSD.toLocaleString()} USD
            </span>
          </div>
        </div>
      ))}
    </div>

    <div className="hidden md:block rounded-xl overflow-hidden bg-white w-full max-w-full min-w-0">
      <div className="overflow-x-auto w-full max-w-full">
        <table className="w-full text-left text-xs border-collapse min-w-[700px]">
          <thead>
            <tr className="bg-[#0B1E38] text-white font-bold text-[11px]">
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
          <tbody className="divide-y divide-gray-100 text-gray-700">
            {remissions.map((rem) => (
              <tr
                key={rem.id}
                onClick={() => onSelectRemission(rem)}
                className="hover:bg-slate-50 cursor-pointer transition-colors"
                title="Haz clic para ver el detalle completo de la remisión y firmas"
              >
                <td className="p-3 font-mono font-bold text-[#00668F]">{rem.remissionNumber}</td>
                <td className="p-3 font-mono text-gray-600">{rem.returnRemissionNumber || 'Pendiente'}</td>
                <td className="p-3 font-semibold text-gray-900">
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
                <td className="p-3 font-medium text-gray-800">{rem.responsibleTechnicianName}</td>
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
                <td className="p-3 text-right font-mono font-bold text-gray-900">
                  <div>${rem.totalConsumedValueUSD.toLocaleString()} USD</div>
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
  </div>
);
