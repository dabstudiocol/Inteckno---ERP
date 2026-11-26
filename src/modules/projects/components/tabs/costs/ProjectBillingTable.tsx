import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ProjectBillingItem } from '../../../../../types/ProjectSchema';
import { BillingMilestone } from '../../../../../types';
import { formatCOP } from '../../../../../core/services/trmService';

interface ProjectBillingTableProps {
  selectedFolderCode: string;
  billingItems: ProjectBillingItem[];
  projectMilestones?: BillingMilestone[];
  taxRateLabel: string;
  onAddBilling: () => void;
  onDeleteBilling: (item: ProjectBillingItem) => void;
}

export const ProjectBillingTable: React.FC<ProjectBillingTableProps> = ({
  selectedFolderCode,
  billingItems,
  projectMilestones = [],
  taxRateLabel,
  onAddBilling,
  onDeleteBilling,
}) => {
  const bills = billingItems.filter(
    (b) => (b.itemCode || '').toUpperCase() === selectedFolderCode.toUpperCase()
  );

  const sumAnt = bills.reduce((acc, b) => acc + (b.advanceAmount || 0), 0);
  const sumSub = bills.reduce((acc, b) => acc + (b.subtotal || 0), 0);
  const sumIva = bills.reduce((acc, b) => acc + (b.ivaAmount || 0), 0);
  const sumRet = bills.reduce((acc, b) => acc + (b.retentionAmount || 0), 0);
  const sumGrand = bills.reduce((acc, b) => acc + (b.grandTotal || 0), 0);

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
      <div className="px-5 py-3 border-b border-slate-100 bg-emerald-50/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
          <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
            Facturación — {selectedFolderCode}
          </h4>
          <span className="text-[11px] text-slate-500 font-mono">
            ({bills.length} facturas{projectMilestones.length > 0 ? ` • ${projectMilestones.length} hitos` : ''})
          </span>
        </div>
        <button
          type="button"
          onClick={onAddBilling}
          className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
        >
          <Plus size={13} />
          <span>Agregar Factura</span>
        </button>
      </div>

      {bills.length === 0 ? (
        <div className="p-8 text-center text-slate-400 text-xs">
          No hay facturas emitidas ni registradas para {selectedFolderCode}. Registra facturas FE con su subtotal e IVA.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-xs text-left border-collapse min-w-[920px]">
            <colgroup>
              <col className="w-[95px]" />
              <col className="w-[115px]" />
              <col className="w-[105px]" />
              <col className="w-[110px]" />
              <col className="w-[100px]" />
              <col className="w-[100px]" />
              <col className="w-[115px]" />
              <col className="w-auto" />
              <col className="w-[95px]" />
              <col className="w-[65px]" />
            </colgroup>
            <thead>
              <tr className="bg-[#0B1E38] text-white border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider">
                <th className="py-2.5 px-3">Fecha Factura</th>
                <th className="py-2.5 px-3">Número Factura</th>
                <th className="py-2.5 px-3 text-right">Anticipo</th>
                <th className="py-2.5 px-3 text-right">Subtotal</th>
                <th className="py-2.5 px-3 text-right">IVA ({taxRateLabel})</th>
                <th className="py-2.5 px-3 text-right">Retención</th>
                <th className="py-2.5 px-3 text-right">Gran Total</th>
                <th className="py-2.5 px-4">Observaciones</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Fecha Pago</th>
                <th className="py-2.5 px-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-sans">
              {bills.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                    {b.invoiceDate || '—'}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold text-slate-800 truncate">
                    {b.invoiceNumber}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                    {b.advanceAmount ? formatCOP(b.advanceAmount) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                    {formatCOP(b.subtotal)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                    {b.ivaAmount ? formatCOP(b.ivaAmount) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                    {b.retentionAmount ? formatCOP(b.retentionAmount) : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                    {formatCOP(b.grandTotal)}
                  </td>
                  <td className="py-2.5 px-4 text-slate-500 text-[11px] italic truncate">
                    {b.observations || '—'}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                    {b.paymentDate || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteBilling(b)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                      title="Eliminar factura"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            {bills.length > 1 && (
              <tfoot>
                <tr className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900 text-xs">
                  <td colSpan={2} className="py-2.5 px-4 text-center font-bold">
                    Consolidados Totales ({bills.length} facturas)
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {sumAnt > 0 ? formatCOP(sumAnt) : '$ -'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">{formatCOP(sumSub)}</td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {sumIva > 0 ? formatCOP(sumIva) : '$ -'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    {sumRet > 0 ? formatCOP(sumRet) : '$ -'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-emerald-800">
                    {formatCOP(sumGrand)}
                  </td>
                  <td colSpan={3} className="py-2.5 px-3 text-right text-emerald-700 font-medium italic text-[11px]">
                    Total facturado en carpeta {selectedFolderCode}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  );
};
