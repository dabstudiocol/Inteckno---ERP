import React from 'react';
import { Camera, Check, Plus, X } from 'lucide-react';
import {
  CostMatrixItem,
  ProjectBillingItem,
  ProjectItemFolder,
  ProjectOfferBudgetItem,
} from '../../../../../types/ProjectSchema';
import { formatCOP } from '../../../../../core/services/trmService';
import { CreatableSelect } from '../../../../../components/common/CreatableSelect';
import { INTECKNO_OFFICIAL_CATEGORIES, getCategoryMeta } from './costsHelpers';
import { CostSupportingModals } from './CostSupportingModals';

export interface CostItemFormState {
  itemCode: string;
  itemName: string;
  category: CostMatrixItem['category'];
  costType: 'directo' | 'indirecto';
  concept: string;
  unit: string;
  plannedQuantity: number;
  plannedUnitCost: number;
  actualQuantity: number;
  actualUnitCost: number;
  date: string;
  invoiceNumber: string;
  ivaAmount: number;
  retentionAmount: number;
  observations: string;
  splitPercentage: number;
  splitWithProjectCode: string;
  receiptPhotos: string[];
}

export interface BillingFormState {
  itemCode: string;
  invoiceDate: string;
  invoiceNumber: string;
  advanceAmount: number;
  subtotal: number;
  ivaAmount: number;
  retentionAmount: number;
  observations: string;
  paymentDate: string;
}

interface CostEntryModalsProps {
  projectTaxRate: { countryName: string; label: string; rate: number };
  allAvailableItems: { code: string; name: string }[];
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
  isAddItemModalOpen: boolean;
  onCloseAddItem: () => void;
  editingCostItem: CostMatrixItem | null;
  itemForm: CostItemFormState;
  setItemForm: React.Dispatch<React.SetStateAction<CostItemFormState>>;
  hasIva: boolean;
  setHasIva: (v: boolean) => void;
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemovePhoto: (idx: number) => void;
  onSubmitAddItem: (e: React.FormEvent) => void;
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

export const CostEntryModals: React.FC<CostEntryModalsProps> = (props) => {
  const {
    projectTaxRate,
    allAvailableItems,
    isAddItemModalOpen,
    onCloseAddItem,
    editingCostItem,
    itemForm,
    setItemForm,
    hasIva,
    setHasIva,
    onPhotoUpload,
    onRemovePhoto,
    onSubmitAddItem,
  } = props;

  const catMeta = getCategoryMeta(itemForm.category);
  const baseActual = (Number(itemForm.actualQuantity) || 0) * (Number(itemForm.actualUnitCost) || 0);
  const computedIva = hasIva ? Math.round(baseActual * projectTaxRate.rate) : 0;
  const computedCostGrandTotal = baseActual + computedIva - (Number(itemForm.retentionAmount) || 0);

  return (
    <>
      {isAddItemModalOpen && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Plus size={16} className="text-[#00668F]" />
                <span>{editingCostItem ? 'Editar Rubro de Costo' : 'Registrar Costo de Ejecución'}</span>
              </h3>
              <button type="button" onClick={onCloseAddItem} className="text-slate-400 hover:text-slate-700">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={onSubmitAddItem} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <CreatableSelect
                    label="Carpeta ITEM Contractual *"
                    required
                    value={itemForm.itemCode}
                    onChange={(val) =>
                      setItemForm((f) => ({
                        ...f,
                        itemCode: val,
                        itemName: allAvailableItems.find((i) => i.code === val)?.name || val,
                      }))
                    }
                    options={allAvailableItems.map((it) => ({ id: it.code, name: `${it.code} - ${it.name}` }))}
                    placeholder="Seleccionar ITEM..."
                    allowCustomText={true}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tipo de Costo *</label>
                  <select
                    value={itemForm.costType}
                    onChange={(e) => setItemForm((f) => ({ ...f, costType: e.target.value as 'directo' | 'indirecto' }))}
                    className="w-full text-xs px-3 py-2 border rounded-xl border-slate-300 bg-white"
                  >
                    <option value="directo">Costo Directo (Obra / Repuestos / MO)</option>
                    <option value="indirecto">Costo Indirecto (Grúas / Pólizas / Contingencia)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <CreatableSelect
                    label="Categoría Financiera *"
                    required
                    value={itemForm.category}
                    onChange={(val) => {
                      const nextMeta = getCategoryMeta(val);
                      setItemForm((f) => ({
                        ...f,
                        category: val as CostMatrixItem['category'],
                        unit: nextMeta.defaultUnit,
                      }));
                    }}
                    options={INTECKNO_OFFICIAL_CATEGORIES.map((c) => ({ id: c.key, name: c.label }))}
                    placeholder="Seleccionar categoría..."
                  />
                </div>
                <div>
                  <CreatableSelect
                    key={itemForm.category}
                    label="Unidad de Medida *"
                    required
                    value={itemForm.unit}
                    onChange={(val) => setItemForm((f) => ({ ...f, unit: val }))}
                    options={catMeta.allowedUnits.map((u) => ({ id: u, name: u }))}
                    placeholder="Unidad..."
                    allowCustomText={true}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Concepto / Descripción *</label>
                <input
                  type="text"
                  required
                  value={itemForm.concept}
                  onChange={(e) => setItemForm((f) => ({ ...f, concept: e.target.value }))}
                  placeholder={catMeta.conceptPlaceholder}
                  className="w-full text-xs px-3 py-2 border rounded-xl border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Cant. Real *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={itemForm.actualQuantity || ''}
                    onChange={(e) => setItemForm((f) => ({ ...f, actualQuantity: Number(e.target.value) || 0 }))}
                    placeholder="0"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Costo Unit. (COP) *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={itemForm.actualUnitCost || ''}
                    onChange={(e) => setItemForm((f) => ({ ...f, actualUnitCost: Number(e.target.value) || 0 }))}
                    placeholder="0"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">IVA ({projectTaxRate.label})</label>
                  <button
                    type="button"
                    onClick={() => setHasIva(!hasIva)}
                    className={`w-full py-2 px-2.5 rounded-xl text-xs font-bold border ${
                      hasIva ? 'bg-sky-50 text-[#00668F] border-sky-300' : 'bg-slate-100 text-slate-500 border-slate-300'
                    }`}
                  >
                    {hasIva ? `Con IVA (${formatCOP(computedIva)})` : 'Sin IVA'}
                  </button>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Retención</label>
                  <input
                    type="number"
                    min="0"
                    value={itemForm.retentionAmount || ''}
                    onChange={(e) => setItemForm((f) => ({ ...f, retentionAmount: Number(e.target.value) || 0 }))}
                    placeholder="0"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Fecha</label>
                  <input
                    type="date"
                    value={itemForm.date}
                    onChange={(e) => setItemForm((f) => ({ ...f, date: e.target.value }))}
                    className="w-full text-xs px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">N° Factura / Recibo</label>
                  <input
                    type="text"
                    value={itemForm.invoiceNumber}
                    onChange={(e) => setItemForm((f) => ({ ...f, invoiceNumber: e.target.value }))}
                    placeholder="Ej. FAC-9021"
                    className="w-full text-xs font-mono px-3 py-2 border rounded-xl border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Soporte Fotográfico / Factura</label>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
                    <Camera size={14} />
                    <span>Adjuntar Foto</span>
                    <input type="file" accept="image/*" multiple onChange={onPhotoUpload} className="hidden" />
                  </label>
                  {itemForm.receiptPhotos.map((src, i) => (
                    <div key={i} className="relative w-12 h-12 rounded-lg overflow-hidden border border-slate-200">
                      <img src={src} alt="Soporte" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => onRemovePhoto(i)}
                        className="absolute top-0 right-0 bg-rose-600 text-white p-0.5 rounded-bl"
                      >
                        <X size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between">
                <span className="text-xs font-bold text-[#00668F]">Gran Total Costo (Solo lectura)</span>
                <span className="text-sm font-black font-mono text-[#00668F]">{formatCOP(computedCostGrandTotal)}</span>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={onCloseAddItem} className="px-4 py-2 text-xs text-slate-600 hover:bg-slate-100 rounded-xl">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 text-xs font-bold text-white bg-[#00668F] hover:bg-[#005273] rounded-xl flex items-center gap-1.5">
                  <Check size={14} />
                  <span>{editingCostItem ? 'Guardar Cambios' : 'Registrar Costo'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CostSupportingModals {...props} />
    </>
  );
};
