import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { uploadInventoryDocument, deleteInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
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
  const [uploading, setUploading] = useState(false);
  if (!detailModalProduct) return null;

  const activeRems = (remissions || []).filter(
    (r: any) =>
      (r.status === 'activa' || r.status === 'en_campo' || r.status === 'parcial') &&
      r.items?.some((it: any) => it.productId === detailModalProduct.id && it.qtyDispatched > (it.qtyReturned || 0))
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#1E222B] rounded-2xl shadow-2xl   max-w-lg w-full overflow-hidden">
        <div className="bg-[#161920] text-white px-5 py-3.5 flex items-center justify-between">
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
          <div className="p-3 rounded-xl bg-blue-50/70  ">
            <div className="font-bold text-[#003650] mb-1">Trazabilidad / Ubicación Actual:</div>
            {activeRems.length === 0 ? (
              <div className="text-emerald-700 font-semibold">En Bodega ({detailModalProduct.location || 'Almacén Central'})</div>
            ) : (
              activeRems.map((r: any) => (
                <div key={r.id} className="text-slate-200 py-0.5">
                  • <span className="font-bold">{r.projectCode || ''} {r.projectName || 'En Campo'}</span> — Responsable: <span className="font-semibold">{r.deliveredToName || 'N/D'}</span> ({r.remissionNumber})
                </div>
              ))
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-200 flex items-center gap-1.5">
                <Paperclip size={14} /> Fotos y Documentos / Certificados
              </span>
              <label className="px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 text-white font-bold cursor-pointer text-[11px]">
                {uploading ? 'Subiendo...' : '+ Adjuntar Archivo'}
                <input
                  type="file"
                  className="hidden"
                  disabled={uploading}
                  accept="image/*,.pdf"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setUploading(true);
                    try {
                      const uploaded = await uploadInventoryDocument(
                        `productos/${detailModalProduct.sku || detailModalProduct.id}`,
                        file
                      );
                      const existing = Array.isArray(detailModalProduct.attachments)
                        ? detailModalProduct.attachments
                        : [];
                      const nextAtt = {
                        id: `att-${Date.now()}`,
                        name: uploaded.nombreArchivo,
                        urlArchivo: uploaded.urlArchivo,
                        storagePath: uploaded.storagePath,
                        date: new Date().toISOString().split('T')[0],
                      };
                      const updated = [...existing, nextAtt];
                      const db = getFirebaseDb();
                      if (db) {
                        await updateDoc(doc(db, COLECCIONES_V3.productos, detailModalProduct.id), {
                          attachments: updated,
                        });
                      }
                      updateProduct(detailModalProduct.id, { attachments: updated } as any);
                      setDetailModalProduct({ ...detailModalProduct, attachments: updated });
                      notify('success', 'Adjunto Guardado', `Se subió y vinculó "${file.name}" al artículo.`);
                    } catch (err: any) {
                      notify('urgent', 'Error al Adjuntar', err?.message || 'No se pudo subir el archivo.');
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {Array.isArray(detailModalProduct.attachments) && detailModalProduct.attachments.length > 0 ? (
                detailModalProduct.attachments.map((att: any) => (
                  <div key={att.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#161920]">
                    <div className="min-w-0 flex-1">
                      {att.urlArchivo ? (
                        <a
                          href={att.urlArchivo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[#0284C7] hover:underline truncate block"
                        >
                          {att.name}
                        </a>
                      ) : (
                        <span className="font-semibold text-[#F8FAFC] truncate block">{att.name}</span>
                      )}
                      <span className="text-[10px] text-[#94A3B8] font-mono">{att.date}</span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (att.storagePath || att.urlArchivo) {
                            await deleteInventoryDocument(att.storagePath || att.urlArchivo);
                          }
                          const updated = (detailModalProduct.attachments || []).filter((a: any) => a.id !== att.id);
                          const db = getFirebaseDb();
                          if (db) {
                            await updateDoc(doc(db, COLECCIONES_V3.productos, detailModalProduct.id), {
                              attachments: updated,
                            });
                          }
                          updateProduct(detailModalProduct.id, { attachments: updated } as any);
                          setDetailModalProduct({ ...detailModalProduct, attachments: updated });
                          notify('info', 'Adjunto Eliminado', `Se eliminó "${att.name}".`);
                        } catch (err: any) {
                          notify('urgent', 'Error al Eliminar', err?.message || 'No se pudo eliminar el adjunto.');
                        }
                      }}
                      className="px-2 py-1 rounded bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-[10px] font-bold cursor-pointer shrink-0"
                    >
                      Eliminar
                    </button>
                  </div>
                ))
              ) : (
                <div className="text-slate-400 italic py-2 text-center    rounded-lg">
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
