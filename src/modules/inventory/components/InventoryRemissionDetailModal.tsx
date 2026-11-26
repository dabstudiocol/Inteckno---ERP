import React from 'react';
import { FileText, X, ShieldCheck } from 'lucide-react';
import { DispatchRemission } from '../../../types';

interface InventoryRemissionDetailModalProps {
  remission: DispatchRemission | null;
  onClose: () => void;
}

export const InventoryRemissionDetailModal: React.FC<InventoryRemissionDetailModalProps> = ({
  remission,
  onClose,
}) => {
  if (!remission) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 text-xs">
        <div className="flex items-center justify-between px-5 py-4 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-slate-100 text-[#00668F] border border-slate-200">
              <FileText size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Remisión {remission.remissionNumber}
                </h3>
                {remission.returnRemissionNumber && (
                  <span className="text-[11px] font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Reingreso: {remission.returnRemissionNumber}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Proyecto: <strong>{remission.projectCode}</strong> — {remission.projectName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 block font-medium">Técnico Responsable</span>
              <span className="font-bold text-slate-900 block truncate mt-0.5">
                {remission.responsibleTechnicianName}{' '}
                <span className="text-[10px] font-mono text-[#00668F]">
                  ({remission.userId || remission.responsibleTechnicianId})
                </span>
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 block font-medium">Fecha de Salida</span>
              <span className="font-bold text-slate-900 block mt-0.5">{remission.departureDate}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 block font-medium">Fecha Retorno</span>
              <span className="font-bold text-slate-900 block mt-0.5">
                {remission.actualReturnDate || remission.expectedReturnDate}
              </span>
            </div>
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
              <span className="text-[10px] text-slate-500 block font-medium">Costo Consumido</span>
              <span className="font-bold font-mono text-[#00668F] block mt-0.5">
                ${(remission.totalConsumedValueUSD || 0).toLocaleString()} USD
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h4 className="font-bold text-slate-900 text-xs">Artículos Despachados y Conciliación:</h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0B1E38] text-white font-bold text-[11px]">
                  <tr>
                    <th className="p-2.5">Artículo / SKU</th>
                    <th className="p-2.5 text-center">Despachado</th>
                    <th className="p-2.5 text-center">Retornado</th>
                    <th className="p-2.5 text-center">Consumido</th>
                    <th className="p-2.5 text-center">Estado</th>
                    <th className="p-2.5 text-right">Costo Imputado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {remission.items.map((it) => (
                    <tr key={it.id} className="hover:bg-slate-50/60">
                      <td className="p-2.5">
                        <span className="font-bold text-slate-900 block">{it.name}</span>
                        <span className="text-[10px] font-mono text-slate-400 block">{it.sku}</span>
                      </td>
                      <td className="p-2.5 text-center font-bold">{it.qtyDispatched} {it.unit}</td>
                      <td className="p-2.5 text-center font-bold text-emerald-700">{it.qtyReturned} {it.unit}</td>
                      <td className="p-2.5 text-center font-bold text-amber-700">{it.qtyConsumed} {it.unit}</td>
                      <td className="p-2.5 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 capitalize">
                          {it.condition || 'Bueno'}
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-slate-900">
                        ${((it.qtyConsumed || 0) * (it.unitCostUSD || 0)).toLocaleString()} USD
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {(remission.notes || remission.returnNotes) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {remission.notes && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-bold block mb-1">Notas de Despacho:</span>
                  <p className="text-slate-700 text-[11px] leading-relaxed">{remission.notes}</p>
                </div>
              )}
              {remission.returnNotes && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 font-bold block mb-1">Notas de Reingreso:</span>
                  <p className="text-slate-700 text-[11px] leading-relaxed">{remission.returnNotes}</p>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <h4 className="font-bold text-slate-900 text-xs">Firmas Digitales Estampadas:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  <span>Firma de Salida / Entrega</span>
                </span>
                {remission.recipientSignatureUrl ? (
                  <div className="space-y-1.5">
                    <img
                      src={remission.recipientSignatureUrl}
                      alt="Firma Salida"
                      className="h-16 w-full max-w-[240px] object-contain bg-white rounded-lg border border-slate-200 p-1 mx-auto"
                    />
                    <div className="text-[10px] text-slate-500 text-center">
                      <div>Firmado por: <strong>{remission.recipientSignerName || remission.responsibleTechnicianName}</strong></div>
                      {remission.recipientSignerDoc && <div>C.C. {remission.recipientSignerDoc}</div>}
                      <div>Fecha: {remission.recipientSignedAt || remission.departureDate}</div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic py-3 text-center">
                    Sin firma digital registrada en la salida.
                  </p>
                )}
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-sky-600" />
                  <span>Firma de Reingreso / Recepción</span>
                </span>
                {remission.returnSignatureUrl ? (
                  <div className="space-y-1.5">
                    <img
                      src={remission.returnSignatureUrl}
                      alt="Firma Reingreso"
                      className="h-16 w-full max-w-[240px] object-contain bg-white rounded-lg border border-slate-200 p-1 mx-auto"
                    />
                    <div className="text-[10px] text-slate-500 text-center">
                      <div>Firmado por: <strong>{remission.returnSignerName || 'Receptor Bodega'}</strong></div>
                      {remission.returnSignerDoc && <div>C.C. {remission.returnSignerDoc}</div>}
                      <div>Fecha: {remission.returnSignedAt || remission.actualReturnDate}</div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic py-3 text-center">
                    {remission.status === 'en_campo'
                      ? 'Pendiente por reingreso de campo.'
                      : 'Sin firma digital registrada en el retorno.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end px-5 py-3.5 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer transition-colors"
          >
            Cerrar Detalle
          </button>
        </div>
      </div>
    </div>
  );
};
