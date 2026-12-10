import React from 'react';
import { Check, Edit3, FileSpreadsheet, Info, Plus, Trash2 } from 'lucide-react';
import { ProjectOfferBudget, ProjectOfferBudgetItem } from '../../../../../types/ProjectSchema';
import { formatCOP } from '../../../../../core/services/trmService';
import { formatThousands, parseThousands } from './costsHelpers';

interface OfferBudgetConsolidadoProps {
  offerBudget: ProjectOfferBudget;
  taxRateInfo: { countryName: string; label: string; rate: number };
  onOpenAddModal: () => void;
  onEditItem: (index: number, item: ProjectOfferBudgetItem) => void;
  onDeleteItem: (item: ProjectOfferBudgetItem) => void;
  onUpdateDescription: (index: number, description: string) => void;
  onToggleItemIva: (index: number) => void;
  onUpdateItemValue: (index: number, val: number) => void;
  onToggleProfitIva: () => void;
  onUpdateProfit: (val: number) => void;
  onSyncFromApu?: () => void;
}

export const OfferBudgetConsolidado: React.FC<OfferBudgetConsolidadoProps> = ({
  offerBudget,
  taxRateInfo,
  onOpenAddModal,
  onEditItem,
  onDeleteItem,
  onUpdateDescription,
  onToggleItemIva,
  onUpdateItemValue,
  onToggleProfitIva,
  onUpdateProfit,
  onSyncFromApu,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden animate-in fade-in duration-150">
      <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-[#00668F]/10 text-[#00668F]">
              <FileSpreadsheet size={18} />
            </span>
            <h3 className="text-sm font-bold text-slate-900">
              Presupuesto del Proyecto
            </h3>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Desglose presupuestal aprobado desde oferta comercial y APU / AIU.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-100 text-[#00668F] font-mono">
            IVA {taxRateInfo.countryName}: {taxRateInfo.label}
          </span>
          <span className="bg-[#262B38] text-xs text-slate-300 px-3 py-1.5 rounded-xl font-medium">
            Sincronizado con APU
          </span>
          <button
            type="button"
            onClick={onOpenAddModal}
            className="px-3 py-1.5 bg-[#00668F] hover:bg-[#005273] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer transition-all active:scale-95"
          >
            <Plus size={14} />
            <span>Añadir Rubro Presupuestal</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto -mx-2 px-2 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[860px] text-xs text-left border-collapse table-fixed">
          <colgroup>
            <col className="w-[16%]" />
            <col />
            <col className="w-24" />
            <col className="w-32" />
            <col className="w-28" />
            <col className="w-44" />
            <col className="w-24" />
          </colgroup>
          <thead>
            <tr className="bg-[#0B1E38] text-white border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider">
              <th className="py-3 px-4">Rubro</th>
              <th className="py-3 px-4">Descripción y Recurso</th>
              <th className="py-3 px-3 text-center">Cant. / Und.</th>
              <th className="py-3 px-3 text-right">Vr. Unitario</th>
              <th className="py-3 px-3 text-center">¿Aplica IVA?</th>
              <th className="py-3 px-4 text-right">Valor Presupuestado</th>
              <th className="py-3 pr-4 pl-2 text-right min-w-[96px]">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-sans">
            {offerBudget.items.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <FileSpreadsheet size={32} className="opacity-30 text-slate-400" />
                    <p className="font-bold text-xs text-slate-600">
                      No hay rubros en el presupuesto de este proyecto
                    </p>
                    <p className="text-[11px] text-slate-400 max-w-md">
                      Haz clic en <strong className="text-slate-700">"Añadir Rubro Presupuestal"</strong> para agregar los conceptos estimados de la oferta comercial.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              offerBudget.items.map((row, idx) => {
                const isImprevistos = (row.rubroName || '').toLowerCase().includes('imprevist');
                const itemHasIva = row.hasIva !== false;
                return (
                  <tr key={row.id || idx} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-800 align-top">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">{row.rubroName}</span>
                        {isImprevistos && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 shrink-0">
                            Mandatorio
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 align-top">
                      {(row as any).roleOrItemName ? (
                        <div className="space-y-1">
                          <div className="text-xs font-bold text-slate-900">{(row as any).roleOrItemName}</div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {(row as any).employeeName && (
                              <span>
                                Empleado: <span className="text-sky-600 font-semibold">{(row as any).employeeName}</span>
                              </span>
                            )}
                            {((row as any).chapterLabel || (row as any).partidaLabel) && (
                              <span>
                                {(row as any).chapterLabel}
                                {(row as any).partidaLabel ? ` · ${(row as any).partidaLabel}` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <textarea
                          rows={2}
                          value={row.description || ''}
                          placeholder="Descripción o alcance de este rubro..."
                          onChange={(e) => onUpdateDescription(idx, e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-slate-50 border border-transparent hover:border-slate-200 focus:border-[#00668F] focus:bg-white rounded-lg text-xs transition-all resize-none leading-relaxed"
                        />
                      )}
                    </td>
                    <td className="py-3 px-3 text-center align-top pt-3.5 font-mono text-xs text-slate-700">
                      {(row as any).quantity !== undefined
                        ? `${(row as any).quantity} ${(row as any).unit || 'und'}`
                        : '1 gl'}
                    </td>
                    <td className="py-3 px-3 text-right align-top pt-3.5 font-mono text-xs text-slate-700">
                      {(row as any).unitPrice !== undefined
                        ? `$ ${formatThousands(Math.round(Number((row as any).unitPrice) || 0))} / ${(row as any).unit || 'und'}`
                        : `$ ${formatThousands(Math.round(Number(row.budgetPlanned) || 0))}`}
                    </td>
                    <td className="py-3 px-3 text-center align-top pt-3.5">
                      <button
                        type="button"
                        onClick={() => onToggleItemIva(idx)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                          itemHasIva
                            ? 'bg-sky-100 text-[#00668F] hover:bg-sky-200 ring-1 ring-[#00668F]/30'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200 line-through'
                        }`}
                        title={
                          itemHasIva
                            ? 'Este rubro causa IVA (Haz clic para excluirlo)'
                            : 'Rubro exento de IVA (Haz clic para aplicarlo)'
                        }
                      >
                        <span>{itemHasIva ? `Con IVA (${taxRateInfo.label})` : 'Sin IVA'}</span>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right align-top">
                      <div className="flex justify-end">
                        <div className="relative w-full max-w-[180px]">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-slate-400 pointer-events-none">
                            $
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="0"
                            value={formatThousands(Math.round(Number(row.budgetPlanned) || 0))}
                            onChange={(e) => onUpdateItemValue(idx, parseThousands(e.target.value))}
                            className="w-full pl-6 pr-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-right font-mono font-bold text-xs text-slate-800 focus:bg-white focus:border-[#00668F] transition-all"
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center align-middle">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditItem(idx, { ...row })}
                          className="p-1.5 text-slate-400 hover:text-[#00668F] hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
                          title="Editar nombre y alcance de este rubro"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(row)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Eliminar rubro presupuestal"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
          {offerBudget.items.length > 1 && (
            <tfoot className="border-t-2 border-slate-300">
              <tr className="bg-slate-50 font-bold text-slate-800 border-b border-slate-200">
                <td colSpan={3} className="py-2.5 px-4 uppercase text-[11px] tracking-wider text-slate-700">
                  Costos Totales Presupuestados
                </td>
                <td className="py-2.5 px-4 text-right">
                  <div className="flex justify-end font-mono text-sm text-slate-900 font-bold pr-2.5">
                    {formatCOP(offerBudget.totalBudgetedCost)}
                  </div>
                </td>
                <td />
              </tr>

              <tr className="bg-emerald-50/40 font-bold text-slate-800 border-b border-slate-200">
                <td colSpan={2} className="py-2.5 px-4 uppercase text-[11px] tracking-wider text-emerald-900 align-middle">
                  <div className="flex items-center gap-2">
                    <span>Utilidad Total Presupuestada</span>
                    <span className="text-[10px] text-emerald-700 font-normal">
                      (
                      {offerBudget.totalBudgetedCost > 0
                        ? ((offerBudget.totalBudgetedProfit / offerBudget.totalBudgetedCost) * 100).toFixed(1)
                        : 0}
                      % sobre costos)
                    </span>
                  </div>
                </td>
                <td className="py-2.5 px-3 text-center align-middle">
                  <button
                    type="button"
                    onClick={onToggleProfitIva}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer inline-flex items-center gap-1 ${
                      offerBudget.profitHasIva !== false
                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 ring-1 ring-emerald-600/30'
                        : 'bg-slate-100 text-slate-500 hover:bg-slate-200 line-through'
                    }`}
                  >
                    <span>
                      {offerBudget.profitHasIva !== false ? `Con IVA (${taxRateInfo.label})` : 'Sin IVA'}
                    </span>
                  </button>
                </td>
                <td className="py-2 px-4 text-right">
                  <div className="flex justify-end">
                    <div className="relative w-full max-w-[180px]">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-mono font-bold text-emerald-600 pointer-events-none">
                        $
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        value={formatThousands(offerBudget.totalBudgetedProfit)}
                        onChange={(e) => onUpdateProfit(parseThousands(e.target.value))}
                        className="w-full pl-6 pr-2.5 py-1.5 bg-white border border-emerald-300 rounded-xl text-right font-mono font-bold text-xs text-emerald-700 focus:bg-white focus:border-emerald-600 transition-all"
                      />
                    </div>
                  </div>
                </td>
                <td />
              </tr>

              <tr className="bg-slate-100 font-bold text-slate-900 border-b border-slate-200">
                <td colSpan={3} className="py-2.5 px-4 uppercase text-[11px] tracking-wider text-slate-800">
                  Valor Subtotal
                </td>
                <td className="py-2.5 px-4 text-right">
                  <div className="flex justify-end font-mono text-sm text-slate-900 font-black pr-2.5">
                    {formatCOP(offerBudget.subtotal)}
                  </div>
                </td>
                <td />
              </tr>

              <tr className="bg-slate-50 font-bold text-slate-800 border-b border-slate-200">
                <td colSpan={3} className="py-2.5 px-4 uppercase text-[11px] tracking-wider text-slate-700">
                  <div className="flex items-center gap-2">
                    <span>
                      IVA ({taxRateInfo.countryName}: {taxRateInfo.label})
                    </span>
                    <span className="text-[10px] text-slate-400 font-normal">
                      Calculado solo en rubros gravados
                    </span>
                  </div>
                </td>
                <td className="py-2.5 px-4 text-right">
                  <div className="flex justify-end font-mono text-sm text-slate-700 font-bold pr-2.5">
                    {formatCOP(offerBudget.ivaAmount)}
                  </div>
                </td>
                <td />
              </tr>

              <tr className="bg-[#00668F]/10 font-bold text-slate-900 border-b border-[#00668F]/20">
                <td colSpan={3} className="py-3 px-4 uppercase text-xs tracking-wider text-[#00668F] font-black">
                  Valor Total de la Oferta
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="flex justify-end font-mono text-base font-black text-[#00668F] pr-2.5">
                    {formatCOP(offerBudget.grandTotalOffer)}
                  </div>
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="text-slate-500 text-[11px] flex items-center gap-1.5">
          <Info size={14} className="text-[#00668F]" />
          <span>
            Cálculos automáticos sincronizados en tiempo real: Subtotal = Costos Totales + Utilidad. IVA automático ({taxRateInfo.label}).
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
            <Check size={14} /> Sincronizado en la nube
          </span>
        </div>
      </div>
    </div>
  );
};
