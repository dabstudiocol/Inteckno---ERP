import React from 'react';
import { FileText, X, ShieldCheck } from 'lucide-react';
import { DispatchRemission } from '../../../types';
import { formatCOP, getStoredTRM } from '../../../core/services/trmService';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-3xl bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 text-xs">
        <div className="flex items-center justify-between px-5 py-4 bg-[#161920]  ">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#262B38] text-[#00668F]  ">
              <FileText size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#F8FAFC]">
                  Remisión {remission.remissionNumber}
                </h3>
                {remission.returnRemissionNumber && (
                  <span className="text-[11px] font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded  ">
                    Reingreso: {remission.returnRemissionNumber}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#94A3B8]">
                Proyecto: <strong>{remission.projectCode}</strong> — {remission.projectName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#94A3B8] hover:bg-[#262B38] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 bg-[#161920] rounded-xl  ">
              <span className="text-[10px] text-[#94A3B8] block font-medium">Técnico Responsable</span>
              <span className="font-bold text-[#F8FAFC] block truncate mt-0.5">
                {remission.responsibleTechnicianName}{' '}
                <span className="text-[10px] font-mono text-[#00668F]">
                  ({remission.userId || remission.responsibleTechnicianId})
                </span>
              </span>
            </div>
            <div className="p-3 bg-[#161920] rounded-xl  ">
              <span className="text-[10px] text-[#94A3B8] block font-medium">Fecha de Salida</span>
              <span className="font-bold text-[#F8FAFC] block mt-0.5">{remission.departureDate}</span>
            </div>
            <div className="p-3 bg-[#161920] rounded-xl  ">
              <span className="text-[10px] text-[#94A3B8] block font-medium">Fecha Retorno</span>
              <span className="font-bold text-[#F8FAFC] block mt-0.5">
                {remission.actualReturnDate || remission.expectedReturnDate}
              </span>
            </div>
            <div className="p-3 bg-[#161920] rounded-xl  ">
              <span className="text-[10px] text-[#94A3B8] block font-medium">Costo Consumido</span>
              <span className="font-bold font-mono text-[#00668F] block mt-0.5">
                {formatCOP((remission as any).totalConsumedValueCOP ?? ((remission.totalConsumedValueUSD || 0) * getStoredTRM()))}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h4 className="font-bold text-[#F8FAFC] text-xs">Artículos Despachados y Conciliación:</h4>
            <div className="  rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#161920] text-white font-bold text-[11px]">
                  <tr>
                    <th className="p-2.5">Artículo / SKU</th>
                    <th className="p-2.5 text-center">Despachado</th>
                    <th className="p-2.5 text-center">Retornado</th>
                    <th className="p-2.5 text-center">Consumido</th>
                    <th className="p-2.5 text-center">Estado</th>
                    <th className="p-2.5 text-right">Costo Imputado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-200">
                  {remission.items.map((it) => (
                    <tr key={it.id} className="hover:bg-[#161920]/60">
                      <td className="p-2.5">
                        <span className="font-bold text-[#F8FAFC] block">{it.name}</span>
                        <span className="text-[10px] font-mono text-slate-400 block">{it.sku}</span>
                      </td>
                      <td className="p-2.5 text-center font-bold">{it.qtyDispatched} {it.unit}</td>
                      <td className="p-2.5 text-center font-bold text-emerald-700">{it.qtyReturned} {it.unit}</td>
                      <td className="p-2.5 text-center font-bold text-amber-700">{it.qtyConsumed} {it.unit}</td>
                      <td className="p-2.5 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#262B38] text-slate-200 capitalize">
                          {it.condition || 'Bueno'}
                        </span>
                      </td>
                      <td className="p-2.5 text-right font-mono font-bold text-[#F8FAFC]">
                        {formatCOP((it.qtyConsumed || 0) * ((it as any).unitCostCOP ?? ((it.unitCostUSD || 0) * getStoredTRM())))}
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
                <div className="p-3 bg-[#161920] rounded-xl  ">
                  <span className="text-[10px] text-[#94A3B8] font-bold block mb-1">Notas de Despacho:</span>
                  <p className="text-slate-200 text-[11px] leading-relaxed">{remission.notes}</p>
                </div>
              )}
              {remission.returnNotes && (
                <div className="p-3 bg-[#161920] rounded-xl  ">
                  <span className="text-[10px] text-[#94A3B8] font-bold block mb-1">Notas de Reingreso:</span>
                  <p className="text-slate-200 text-[11px] leading-relaxed">{remission.returnNotes}</p>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5 pt-1">
            <h4 className="font-bold text-[#F8FAFC] text-xs">Firmas Digitales Estampadas:</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 bg-[#161920] rounded-xl   space-y-2">
                <span className="text-[11px] font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-600" />
                  <span>Firma de Salida / Entrega</span>
                </span>
                {remission.recipientSignatureUrl ? (
                  <div className="space-y-1.5">
                    <img
                      src={remission.recipientSignatureUrl}
                      alt="Firma Salida"
                      className="h-16 w-full max-w-[240px] object-contain bg-[#1E222B] rounded-lg   p-1 mx-auto"
                    />
                    <div className="text-[10px] text-[#94A3B8] text-center">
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

              <div className="p-3.5 bg-[#161920] rounded-xl   space-y-2">
                <span className="text-[11px] font-bold text-[#F8FAFC] flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-sky-600" />
                  <span>Firma de Reingreso / Recepción</span>
                </span>
                {remission.returnSignatureUrl ? (
                  <div className="space-y-1.5">
                    <img
                      src={remission.returnSignatureUrl}
                      alt="Firma Reingreso"
                      className="h-16 w-full max-w-[240px] object-contain bg-[#1E222B] rounded-lg   p-1 mx-auto"
                    />
                    <div className="text-[10px] text-[#94A3B8] text-center">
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

            {((remission as any).urlArchivo || (remission as any).soporteUrl) && (
              <div className="p-3 bg-[#161920] rounded-xl flex items-center justify-between gap-2">
                <div className="text-[11px] text-[#94A3B8]">
                  <span className="font-bold text-[#F8FAFC] block">Acta de Remisión / Soporte Adjunto</span>
                  <span>{(remission as any).nombreArchivo || 'Documento de soporte'}</span>
                </div>
                <a
                  href={(remission as any).urlArchivo || (remission as any).soporteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 text-white text-xs font-bold transition-colors"
                >
                  <FileText size={13} /> Ver Soporte
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 bg-[#161920] print:hidden">
          <button
            type="button"
            onClick={() => {
              const w = window.open('', '_blank', 'width=900,height=700');
              if (!w) return;
              const rem = remission as any;
              const rowsHtml = (rem.items || [])
                .map((it: any) => {
                  const disp = it.dispatchedQty ?? it.quantity ?? 0;
                  const ret = it.returnedQty ?? it.returnedQuantity ?? 0;
                  const cons = it.consumedQty ?? it.consumedQuantity ?? 0;
                  const est = it.returnCondition || (ret + cons >= disp ? 'Cerrado' : 'En campo');
                  return `<tr>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;">${it.productSku || it.sku || ''} — ${it.productName || it.name || ''}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${disp} ${it.unit || ''}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${ret}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${cons}</td>
                    <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center;">${est}</td>
                  </tr>`;
                })
                .join('');
              const code = rem.remissionCode || rem.code || rem.id || '';
              const techName = rem.technicianName || rem.receiverName || '';
              const techCedula = rem.technicianCedula || rem.receiverCedula || 'S/N';
              const dispDate = rem.dispatchDate || rem.createdAt || '';
              const techSig = rem.technicianSignatureDataUrl || rem.receiverSignature || '';
              const whSig = rem.warehouseSignatureDataUrl || rem.warehouseSignature || '';
              w.document.write(`<!doctype html><html><head><title>Remisión ${code}</title></head>
                <body style="font-family:Arial,sans-serif;padding:24px;color:#0f172a;">
                  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0B1E38;padding-bottom:12px;margin-bottom:16px;">
                    <div>
                      <h2 style="margin:0;color:#0B1E38;">INTECKNO S.A.S.</h2>
                      <div style="font-size:12px;color:#475569;">Remisión de Almacén y Control de Campo</div>
                    </div>
                    <div style="text-align:right;">
                      <div style="font-size:18px;font-weight:bold;color:#0B1E38;">${code}</div>
                      <div style="font-size:12px;color:#475569;">Estado: ${rem.status || ''}</div>
                    </div>
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;margin-bottom:16px;">
                    <div><strong>Proyecto / Sede:</strong> ${rem.projectCode || ''} ${rem.projectName || ''}</div>
                    <div><strong>Técnico:</strong> ${techName} (${techCedula})</div>
                    <div><strong>Fecha Despacho:</strong> ${dispDate ? new Date(dispDate).toLocaleDateString('es-CO') : ''}</div>
                    <div><strong>Retorno Estimado:</strong> ${rem.expectedReturnDate ? new Date(rem.expectedReturnDate).toLocaleDateString('es-CO') : 'N/A'}</div>
                  </div>
                  <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:24px;">
                    <thead>
                      <tr style="background:#0B1E38;color:#fff;">
                        <th style="padding:8px;text-align:left;">Artículo</th>
                        <th style="padding:8px;text-align:center;">Despachado</th>
                        <th style="padding:8px;text-align:center;">Retornado</th>
                        <th style="padding:8px;text-align:center;">Consumido</th>
                        <th style="padding:8px;text-align:center;">Estado</th>
                      </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                  </table>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:32px;font-size:12px;">
                    <div style="text-align:center;border-top:1px solid #94a3b8;padding-top:8px;">
                      ${techSig ? `<img src="${techSig}" style="max-height:60px;display:block;margin:0 auto 6px;" />` : ''}
                      <strong>Firma Técnico Receptor</strong><br/>${techName}
                    </div>
                    <div style="text-align:center;border-top:1px solid #94a3b8;padding-top:8px;">
                      ${whSig ? `<img src="${whSig}" style="max-height:60px;display:block;margin:0 auto 6px;" />` : ''}
                      <strong>Firma Almacén / Entrega</strong><br/>${rem.warehouseManagerName || 'Almacén'}
                    </div>
                  </div>
                </body></html>`);
              w.document.close();
              w.focus();
              setTimeout(() => w.print(), 250);
            }}
            className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0284C7]/90 text-white font-bold cursor-pointer transition-colors"
          >
            Imprimir / Guardar PDF Remisión
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-white font-bold cursor-pointer transition-colors"
          >
            Cerrar Detalle
          </button>
        </div>
      </div>
    </div>
  );
};
