import React from 'react';
import { FolderPlus, Receipt, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  CostMatrixItem,
  ProjectBillingItem,
  ProjectItemFolder,
  ProjectOfferBudgetItem,
} from '../../../../../types/ProjectSchema';
import { formatCOP } from '../../../../../core/services/trmService';
import { ConfirmDeleteModal } from '../../../../../components/common/ConfirmDeleteModal';
import { formatThousands, parseThousands } from './costsHelpers';
import type { BillingFormState } from './CostEntryModals';

interface CostSupportingModalsProps {
  projectTaxRate: { countryName: string; label: string; rate: number };
  isCreateFolderModalOpen: boolean;
  onCloseCreateFolder: () => void;
  folderForm: { code: string; name: string; budgetPlanned: number };
  setFolderForm: React.Dispatch<React.SetStateAction<{ code: string; name: string; budgetPlanned: number }>>;
  onSubmitCreateFolder: (e: React.FormEvent) => void;
  isAddBillingModalOpen: boolean;
  onCloseAddBilling: () => void;
  billingForm: BillingFormState;
  setBillingForm: React.Dispatch<React.SetStateAction<BillingFormState>>;
  billingHasIva: boolean;
  setBillingHasIva: (v: boolean) => void;
  onSubmitAddBilling: (e: React.FormEvent) => void;
  isAddOfferItemModalOpen: boolean;
  onCloseAddOfferItem: () => void;
  offerItemForm: { rubroName: string; description: string; budgetPlanned: number; hasIva: boolean };
  setOfferItemForm: React.Dispatch<React.SetStateAction<{ rubroName: string; description: string; budgetPlanned: number; hasIva: boolean }>>;
  onSubmitAddOfferItem: (e: React.FormEvent) => void;
  editingOfferItem: { index: number; item: ProjectOfferBudgetItem } | null;
  setEditingOfferItem: React.Dispatch<React.SetStateAction<{ index: number; item: ProjectOfferBudgetItem } | null>>;
  onSubmitEditOfferItem: (e: React.FormEvent) => void;
  viewingReceiptPhotos: { title: string; invoiceNumber?: string; photos: string[] } | null;
  onClosePhotoViewer: () => void;
  activePhotoIndex: number;
  setActivePhotoIndex: (idx: number) => void;
  photoZoom: number;
  setPhotoZoom: React.Dispatch<React.SetStateAction<number>>;
  itemToDelete: CostMatrixItem | null;
  onCancelDeleteItem: () => void;
  onConfirmDeleteItem: () => void;
  folderToDelete: ProjectItemFolder | null;
  onCancelDeleteFolder: () => void;
  onConfirmDeleteFolder: () => void;
  billingToDelete: ProjectBillingItem | null;
  onCancelDeleteBilling: () => void;
  onConfirmDeleteBilling: () => void;
  offerItemToDelete: ProjectOfferBudgetItem | null;
  onCancelDeleteOfferItem: () => void;
  onConfirmDeleteOfferItem: () => void;
}

export const CostSupportingModals: React.FC<CostSupportingModalsProps> = ({
  projectTaxRate,
  isCreateFolderModalOpen,
  onCloseCreateFolder,
  folderForm,
  setFolderForm,
  onSubmitCreateFolder,
  isAddBillingModalOpen,
  onCloseAddBilling,
  billingForm,
  setBillingForm,
  billingHasIva,
  setBillingHasIva,
  onSubmitAddBilling,
  isAddOfferItemModalOpen,
  onCloseAddOfferItem,
  offerItemForm,
  setOfferItemForm,
  onSubmitAddOfferItem,
  editingOfferItem,
  setEditingOfferItem,
  onSubmitEditOfferItem,
  viewingReceiptPhotos,
  onClosePhotoViewer,
  activePhotoIndex,
  setActivePhotoIndex,
  photoZoom,
  setPhotoZoom,
  itemToDelete,
  onCancelDeleteItem,
  onConfirmDeleteItem,
  folderToDelete,
  onCancelDeleteFolder,
  onConfirmDeleteFolder,
  billingToDelete,
  onCancelDeleteBilling,
  onConfirmDeleteBilling,
  offerItemToDelete,
  onCancelDeleteOfferItem,
  onConfirmDeleteOfferItem,
}) => {
  const billingComputedIva = billingHasIva ? Math.round((Number(billingForm.subtotal) || 0) * projectTaxRate.rate) : 0;
  const billingGrandTotal =
    (Number(billingForm.subtotal) || 0) +
    billingComputedIva -
    (Number(billingForm.retentionAmount) || 0) -
    (Number(billingForm.advanceAmount) || 0);

  return (
    <>
      {isCreateFolderModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <FolderPlus size={16} className="text-[#00668F]" />
                <span>Crear Carpeta ITEM Contractual</span>
              </h3>
              <button type="button" onClick={onCloseCreateFolder} className="text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={onSubmitCreateFolder} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Código ITEM *</label>
                  <input
                    type="text"
                    required
                    value={folderForm.code}
                    onChange={(e) => setFolderForm((f) => ({ ...f, code: e.target.value }))}
                    placeholder="Ej. ITEM 01"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Presupuesto Asignado</label>
                  <input
                    type="number"
                    min="0"
                    value={folderForm.budgetPlanned || ''}
                    onChange={(e) => setFolderForm((f) => ({ ...f, budgetPlanned: Number(e.target.value) || 0 }))}
                    placeholder="0"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nombre / Alcance del ITEM *</label>
                <input
                  type="text"
                  required
                  value={folderForm.name}
                  onChange={(e) => setFolderForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ej. Empalme de cable tractor Línea A"
                  className="w-full text-xs px-3 py-2 border rounded-xl border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={onCloseCreateFolder} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-bold text-white bg-[#00668F] hover:bg-[#005273] rounded-xl">
                  Guardar ITEM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isAddBillingModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-emerald-900 flex items-center gap-2">
                <Receipt size={16} />
                <span>Agregar Facturación — {billingForm.itemCode}</span>
              </h3>
              <button type="button" onClick={onCloseAddBilling} className="text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={onSubmitAddBilling} className="p-5 space-y-3.5 overflow-y-auto flex-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">N° Factura *</label>
                  <input
                    type="text"
                    required
                    value={billingForm.invoiceNumber}
                    onChange={(e) => setBillingForm((f) => ({ ...f, invoiceNumber: e.target.value }))}
                    placeholder="Ej. FE-1045"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Fecha Factura *</label>
                  <input
                    type="date"
                    required
                    value={billingForm.invoiceDate}
                    onChange={(e) => setBillingForm((f) => ({ ...f, invoiceDate: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subtotal (COP) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={billingForm.subtotal || ''}
                    onChange={(e) => setBillingForm((f) => ({ ...f, subtotal: Number(e.target.value) || 0 }))}
                    placeholder="0"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">IVA ({projectTaxRate.label})</label>
                  <button
                    type="button"
                    onClick={() => setBillingHasIva(!billingHasIva)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-bold border ${
                      billingHasIva ? 'bg-sky-50 text-[#00668F] border-sky-300' : 'bg-slate-100 text-slate-500 border-slate-300'
                    }`}
                  >
                    {billingHasIva ? `Con IVA: ${formatCOP(billingComputedIva)}` : 'Sin IVA ($ 0)'}
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Anticipo Amortizado</label>
                  <input
                    type="number"
                    min="0"
                    value={billingForm.advanceAmount || ''}
                    onChange={(e) => setBillingForm((f) => ({ ...f, advanceAmount: Number(e.target.value) || 0 }))}
                    placeholder="0"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Retención</label>
                  <input
                    type="number"
                    min="0"
                    value={billingForm.retentionAmount || ''}
                    onChange={(e) => setBillingForm((f) => ({ ...f, retentionAmount: Number(e.target.value) || 0 }))}
                    placeholder="0"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900">Gran Total Factura (Solo lectura)</span>
                <span className="text-sm font-black font-mono text-emerald-700">{formatCOP(billingGrandTotal)}</span>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Observaciones</label>
                <input
                  type="text"
                  value={billingForm.observations}
                  onChange={(e) => setBillingForm((f) => ({ ...f, observations: e.target.value }))}
                  placeholder="Acta de entrega, corte de obra..."
                  className="w-full text-xs px-3 py-2 border rounded-xl border-slate-300"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={onCloseAddBilling} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl">
                  Registrar Factura
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {(isAddOfferItemModalOpen || editingOfferItem) && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {editingOfferItem ? 'Editar Rubro de Oferta' : 'Añadir Rubro al Consolidado de Oferta'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  onCloseAddOfferItem();
                  setEditingOfferItem(null);
                }}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={editingOfferItem ? onSubmitEditOfferItem : onSubmitAddOfferItem} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nombre del Rubro *</label>
                <input
                  type="text"
                  required
                  value={editingOfferItem ? editingOfferItem.item.rubroName : offerItemForm.rubroName}
                  onChange={(e) =>
                    editingOfferItem
                      ? setEditingOfferItem({ ...editingOfferItem, item: { ...editingOfferItem.item, rubroName: e.target.value } })
                      : setOfferItemForm((f) => ({ ...f, rubroName: e.target.value }))
                  }
                  placeholder="Ej. RECURSO HUMANO / VIÁTICOS"
                  className="w-full text-xs px-3 py-2 border rounded-xl border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Descripción</label>
                <textarea
                  rows={2}
                  value={editingOfferItem ? editingOfferItem.item.description || '' : offerItemForm.description}
                  onChange={(e) =>
                    editingOfferItem
                      ? setEditingOfferItem({ ...editingOfferItem, item: { ...editingOfferItem.item, description: e.target.value } })
                      : setOfferItemForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="Alcance del rubro..."
                  className="w-full text-xs px-3 py-2 border rounded-xl border-slate-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Valor Presupuestado</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={formatThousands(editingOfferItem ? editingOfferItem.item.budgetPlanned : offerItemForm.budgetPlanned)}
                    onChange={(e) => {
                      const val = parseThousands(e.target.value);
                      if (editingOfferItem) {
                        setEditingOfferItem({ ...editingOfferItem, item: { ...editingOfferItem.item, budgetPlanned: val } });
                      } else {
                        setOfferItemForm((f) => ({ ...f, budgetPlanned: val }));
                      }
                    }}
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300 text-right"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">¿Aplica IVA?</label>
                  <button
                    type="button"
                    onClick={() =>
                      editingOfferItem
                        ? setEditingOfferItem({
                            ...editingOfferItem,
                            item: { ...editingOfferItem.item, hasIva: editingOfferItem.item.hasIva === false },
                          })
                        : setOfferItemForm((f) => ({ ...f, hasIva: !f.hasIva }))
                    }
                    className={`w-full py-2 px-3 rounded-xl text-xs font-bold border ${
                      (editingOfferItem ? editingOfferItem.item.hasIva !== false : offerItemForm.hasIva)
                        ? 'bg-sky-50 text-[#00668F] border-sky-300'
                        : 'bg-slate-100 text-slate-500 border-slate-300'
                    }`}
                  >
                    {(editingOfferItem ? editingOfferItem.item.hasIva !== false : offerItemForm.hasIva)
                      ? `Con IVA (${projectTaxRate.label})`
                      : 'Sin IVA'}
                  </button>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    onCloseAddOfferItem();
                    setEditingOfferItem(null);
                  }}
                  className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-bold text-white bg-[#00668F] hover:bg-[#005273] rounded-xl">
                  Guardar Rubro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingReceiptPhotos && (
        <div className="fixed inset-0 z-[9999] bg-black/80 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-3xl bg-slate-900 rounded-2xl overflow-hidden border border-slate-700">
            <div className="px-4 py-3 flex items-center justify-between border-b border-slate-800 text-white text-xs">
              <span className="font-bold truncate">
                {viewingReceiptPhotos.invoiceNumber || viewingReceiptPhotos.title} ({activePhotoIndex + 1}/{viewingReceiptPhotos.photos.length})
              </span>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => setPhotoZoom((z) => Math.max(0.5, z - 0.25))} className="p-1 hover:bg-slate-800 rounded">
                  <ZoomOut size={15} />
                </button>
                <button type="button" onClick={() => setPhotoZoom((z) => Math.min(3, z + 0.25))} className="p-1 hover:bg-slate-800 rounded">
                  <ZoomIn size={15} />
                </button>
                <button type="button" onClick={onClosePhotoViewer} className="p-1 hover:bg-slate-800 rounded">
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="p-4 flex items-center justify-center max-h-[70vh] overflow-auto bg-black">
              <img
                src={viewingReceiptPhotos.photos[activePhotoIndex]}
                alt="Soporte"
                style={{ transform: `scale(${photoZoom})` }}
                className="max-h-[60vh] object-contain transition-transform"
              />
            </div>
            {viewingReceiptPhotos.photos.length > 1 && (
              <div className="px-4 py-2 bg-slate-900 border-t border-slate-800 flex gap-2 overflow-x-auto">
                {viewingReceiptPhotos.photos.map((ph, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-12 h-12 rounded border-2 overflow-hidden ${idx === activePhotoIndex ? 'border-sky-400' : 'border-transparent'}`}
                  >
                    <img src={ph} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(itemToDelete)}
        title="¿Eliminar Rubro de Costo?"
        itemName={itemToDelete?.concept || ''}
        description="Esta acción eliminará el rubro de la matriz de costos. Para confirmar, escribe BORRAR:"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Rubro"
        onConfirm={onConfirmDeleteItem}
        onCancel={onCancelDeleteItem}
      />
      <ConfirmDeleteModal
        isOpen={Boolean(folderToDelete)}
        title="¿Eliminar Carpeta ITEM?"
        itemName={folderToDelete ? `${folderToDelete.code} - ${folderToDelete.name}` : ''}
        description="Esta acción eliminará el ITEM completo junto con todos sus rubros de costos y facturación. Escribe BORRAR:"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar ITEM"
        onConfirm={onConfirmDeleteFolder}
        onCancel={onCancelDeleteFolder}
      />
      <ConfirmDeleteModal
        isOpen={Boolean(billingToDelete)}
        title="¿Eliminar Registro de Facturación?"
        itemName={billingToDelete?.invoiceNumber || ''}
        description="Esta acción eliminará el registro de facturación asociado a este ITEM. Escribe BORRAR:"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Factura"
        onConfirm={onConfirmDeleteBilling}
        onCancel={onCancelDeleteBilling}
      />
      <ConfirmDeleteModal
        isOpen={Boolean(offerItemToDelete)}
        title="¿Eliminar Rubro del Consolidado de Oferta?"
        itemName={offerItemToDelete?.rubroName || ''}
        description="Esta acción eliminará este rubro del Consolidado de Oferta y recalculará los totales. Escribe BORRAR:"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Rubro"
        onConfirm={onConfirmDeleteOfferItem}
        onCancel={onCancelDeleteOfferItem}
      />
    </>
  );
};
