import React from 'react';
import { ArrowRight, Check, CheckCircle2, Trash2 } from 'lucide-react';
import { InternalRequisition } from '../../../types';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

interface EngineeringBomDetailPanelProps {
  activeArea: 'diseno' | 'electrico';
  areaReqs: InternalRequisition[];
  activeReq: InternalRequisition | null;
  onSelectReqId: (id: string) => void;
  onHomologateItem: (itemId: string, sku: string, name: string) => void;
  onRemoveItem: (itemId: string) => void;
  onForwardToEngineeringApproval: () => void;
  onEngineeringApprove: () => void;
}

const isPendingEngineeringStatus = (status: string) =>
  status === 'pending_engineering_approval' || status === 'pending_wilson_approval';

export const EngineeringBomDetailPanel: React.FC<EngineeringBomDetailPanelProps> = ({
  activeArea,
  areaReqs,
  activeReq,
  onSelectReqId,
  onHomologateItem,
  onRemoveItem,
  onForwardToEngineeringApproval,
  onEngineeringApprove,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3.5 shadow-2xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
        <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
          Embudo de Validación & Aprobación BOM
        </span>
        {areaReqs.length > 0 && (
          <div className="w-64">
            <CreatableSelect
              value={activeReq ? `${activeReq.reqNumber} (${activeReq.items.length} ítems)` : ''}
              onChange={(val) => {
                const code = val.split(' ')[0];
                const found = areaReqs.find((r) => r.reqNumber === code);
                if (found) onSelectReqId(found.id);
              }}
              options={areaReqs.map((r) => ({
                id: r.id,
                name: `${r.reqNumber} (${r.items.length} ítems - ${r.status})`,
                code: r.reqNumber,
              }))}
              placeholder="Seleccionar requisición..."
              allowCustomText={false}
            />
          </div>
        )}
      </div>

      {activeReq ? (
        <div className="space-y-3.5">
          <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-xl text-center text-[10px] font-bold">
            <div className={`p-2 rounded-lg ${['submitted', 'draft'].includes(activeReq.status) ? 'bg-sky-600 text-white' : 'text-slate-600'}`}>
              1. Radicada
            </div>
            <div
              className={`p-2 rounded-lg ${
                activeReq.status === 'buyer_review'
                  ? 'bg-amber-600 text-white'
                  : isPendingEngineeringStatus(activeReq.status) || ['approved_for_quotation', 'approved'].includes(activeReq.status)
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'text-slate-600'
              }`}
            >
              2. Revisión Comprador
            </div>
            <div
              className={`p-2 rounded-lg ${
                isPendingEngineeringStatus(activeReq.status)
                  ? 'bg-purple-600 text-white'
                  : ['approved_for_quotation', 'approved'].includes(activeReq.status)
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'text-slate-600'
              }`}
            >
              3. Aprobación Coord.
            </div>
            <div className={`p-2 rounded-lg ${['approved_for_quotation', 'approved'].includes(activeReq.status) ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}>
              4. Cotizaciones
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl text-xs">
            <div>
              <span className="text-[10px] text-slate-400 block font-bold">Solicitante:</span>
              <span className="font-semibold text-slate-800">{activeReq.requesterName}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-bold">Fecha Envío:</span>
              <span className="font-semibold text-slate-800">{activeReq.submissionDate || activeReq.createdAt}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-bold">Fecha Requerida:</span>
              <span className="font-semibold text-slate-800">{activeReq.neededDate || 'Inmediata'}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block font-bold">Documento Base:</span>
              <span className="font-semibold text-slate-800 truncate block">{activeReq.sourceDocumentName || 'Plano Técnico'}</span>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0B1E38] text-white font-bold">
                <tr>
                  <th className="p-2.5">Ítem y Medidas</th>
                  <th className="p-2.5 text-center">Cant.</th>
                  <th className="p-2.5 text-center">En Stock</th>
                  <th className="p-2.5 text-center">Por Comprar</th>
                  <th className="p-2.5 text-right">Acciones Comprador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {activeReq.items.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50/60">
                    <td className="p-2.5">
                      <span className="font-bold text-slate-900 block">{it.description || it.productName}</span>
                      <span className="font-mono text-[10px] text-slate-500 block">{it.measures}</span>
                      {it.isHomologated && (
                        <span className="text-[10px] text-purple-700 font-semibold block mt-0.5">
                          ✓ Homologado: {it.homologatedWithName} ({it.homologatedWithSku})
                        </span>
                      )}
                    </td>
                    <td className="p-2.5 text-center font-bold">
                      {it.qtyRequested} {it.unit}
                    </td>
                    <td className="p-2.5 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {it.availableStock || 0} {it.unit}
                      </span>
                    </td>
                    <td className="p-2.5 text-center font-mono font-bold text-rose-700">
                      {it.qtyToPurchase || it.qtyRequested} {it.unit}
                    </td>
                    <td className="p-2.5 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {!it.isHomologated && (
                          <button
                            type="button"
                            onClick={() => onHomologateItem(it.id, 'HOM-ITK-01', 'Referencia Homologada Certificada STC')}
                            className="px-2 py-1 rounded bg-purple-50 hover:bg-purple-100 text-purple-700 text-[10px] font-bold cursor-pointer"
                          >
                            Homologar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemoveItem(it.id)}
                          className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
            {['submitted', 'draft', 'buyer_review'].includes(activeReq.status) && (
              <button
                type="button"
                onClick={onForwardToEngineeringApproval}
                className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs cursor-pointer flex items-center gap-1.5"
              >
                <ArrowRight size={13} />
                <span>Enviar a Coordinación de Ingeniería</span>
              </button>
            )}

            {isPendingEngineeringStatus(activeReq.status) && (
              <button
                type="button"
                onClick={onEngineeringApprove}
                className="px-4 py-2 rounded-xl bg-[#008A4B] hover:bg-[#00703C] text-white font-bold text-xs cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 size={13} />
                <span>Aprobar Lista (Visto Bueno Ingeniería)</span>
              </button>
            )}

            {['approved_for_quotation', 'approved'].includes(activeReq.status) && (
              <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center gap-1.5">
                <Check size={14} />
                <span>Aprobado por {activeReq.approvedBy || 'Coordinación'} • Listo para Cotizaciones</span>
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="text-slate-400 text-xs py-6 text-center">
          No hay peticiones de compra registradas para {activeArea === 'diseno' ? 'Diseño Mecánico' : 'Ingeniería Eléctrica'} en este proyecto.
        </p>
      )}
    </div>
  );
};
