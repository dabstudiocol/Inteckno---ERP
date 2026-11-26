import React from 'react';
import { Paperclip } from 'lucide-react';
import { DispatchRemission } from '../../../types';

interface InventoryItemTraceabilityModalProps {
  detailModalProduct: any | null;
  setDetailModalProduct: React.Dispatch<React.SetStateAction<any | null>>;
  remissions: DispatchRemission[];
  updateProduct: (id: string, updates: any) => void;
  notify: (type: 'urgent' | 'warning' | 'info' | 'success', title: string, message: string) => void;
}

export const InventoryItemTraceabilityModal: React.FC<InventoryItemTraceabilityModalProps> = ({
  detailModalProduct,
  setDetailModalProduct,
  remissions,
  updateProduct,
  notify,
}) => {
  if (!detailModalProduct) return null;

  const activeRems = (remissions || []).filter(
    (r: any) =>
      (r.status === 'activa' || r.status === 'en_campo' || r.status === 'parcial') &&
      r.items?.some((it: any) => it.productId === detailModalProduct.id && it.qtyDispatched > (it.qtyReturned || 0))
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
        <div className="bg-[#0B1E38] text-white px-5 py-3.5 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-sm">{detailModalProduct.name}</h3>
            <p className="text-[11px] text-slate-300 font-mono">SKU: {detailModalProduct.sku}</p>
          </div>
          <button
            type="button"
            onClick={() => setDetailModalProduct(null)}
            className="text-slate-300 hover:text-white text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
        <div className="p-5 space-y-4 text-xs">
          <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-200">
            <div className="font-bold text-[#003650] mb-1">Trazabilidad / Ubicación Actual:</div>
            {activeRems.length === 0 ? (
              <div className="text-emerald-700 font-semibold">En Bodega ({detailModalProduct.location || 'Almacén Central'})</div>
            ) : (
              activeRems.map((r: any) => (
                <div key={r.id} className="text-slate-700 py-0.5">
                  • <span className="font-bold">{r.projectCode || ''} {r.projectName || 'En Campo'}</span> — Responsable: <span className="font-semibold">{r.deliveredToName || 'N/D'}</span> ({r.remissionNumber})
                </div>
              ))
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-700 flex items-center gap-1.5">
                <Paperclip size={14} /> Fotos y Documentos / Certificados
              </span>
              <label className="px-3 py-1.5 rounded-lg bg-[#00668F] hover:bg-[#005073] text-white font-bold cursor-pointer text-[11px]">
                + Adjuntar Archivo
                <input
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const existing = Array.isArray(detailModalProduct.attachments) ? detailModalProduct.attachments : [];
                    const updated = [...existing, { id: `att-${Date.now()}`, name: file.name, date: new Date().toISOString().split('T')[0] }];
                    updateProduct(detailModalProduct.id, { attachments: updated } as any);
                    setDetailModalProduct({ ...detailModalProduct, attachments: updated });
                    notify('success', 'Adjunto Guardado', `Se vinculó "${file.name}" al artículo.`);
                  }}
                />
              </label>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {Array.isArray(detailModalProduct.attachments) && detailModalProduct.attachments.length > 0 ? (
                detailModalProduct.attachments.map((att: any) => (
                  <div key={att.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="font-semibold text-slate-800 truncate">{att.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{att.date}</span>
                  </div>
                ))
              ) : (
                <div className="text-slate-400 italic py-2 text-center border border-dashed border-slate-200 rounded-lg">
                  Sin fotos, fichas técnicas o certificados adjuntos.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
