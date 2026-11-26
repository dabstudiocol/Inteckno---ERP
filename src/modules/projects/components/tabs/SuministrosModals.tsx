import React from 'react';
import { FileText, PackageCheck, Radio, ShieldCheck } from 'lucide-react';
import { CriticalSparePart, InspectionEquipment } from '../../../../types/ProjectSchema';
import { Product } from '../../../../types';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import { DetailModal } from '../../../../components/common/DetailModal';
import { CreatableSelect } from '../../../../components/common/CreatableSelect';
import { BomExtractorDiffModal } from '../../../procurement/components/BomExtractorDiffModal';

export interface SpareFormState {
  partCode: string;
  name: string;
  category: CriticalSparePart['category'];
  quantityReceived: number;
  supplier: string;
  batchNumber: string;
  verifiedBy: string;
  certificatePdf: File | null;
  certificateUrl: string;
  certificateNumber: string;
}

export interface EquipFormState {
  equipmentName: string;
  serialNumber: string;
  brand: string;
  model: string;
  calibrationDate: string;
  calibrationExpiryDate: string;
  laboratoryName: string;
  certificatePdf: File | null;
}

interface SuministrosModalsProps {
  projectId: string;
  isEquipModalOpen: boolean;
  onCloseEquipModal: () => void;
  equipForm: EquipFormState;
  setEquipForm: React.Dispatch<React.SetStateAction<EquipFormState>>;
  onSaveEquipment: (e: React.FormEvent) => void;
  isSpareModalOpen: boolean;
  onCloseSpareModal: () => void;
  spareForm: SpareFormState;
  setSpareForm: React.Dispatch<React.SetStateAction<SpareFormState>>;
  onSaveSpare: (e: React.FormEvent) => void;
  productOptions: { value: string; label: string; code?: string }[];
  products: Product[];
  supplierOptions: { value: string; label: string }[];
  staffOptions: { value: string; label: string }[];
  selectedPdfPreview: { name: string; url: string } | null;
  onClosePdfPreview: () => void;
  equipToDelete: InspectionEquipment | null;
  onCancelDeleteEquip: () => void;
  onConfirmDeleteEquip: () => void;
  spareToDelete: CriticalSparePart | null;
  onCancelDeleteSpare: () => void;
  onConfirmDeleteSpare: () => void;
  detailEquip: InspectionEquipment | null;
  onCloseDetailEquip: () => void;
  detailSpare: CriticalSparePart | null;
  onCloseDetailSpare: () => void;
  isBomDiffModalOpen: boolean;
  onCloseBomDiffModal: () => void;
}

export const SuministrosModals: React.FC<SuministrosModalsProps> = ({
  projectId,
  isEquipModalOpen,
  onCloseEquipModal,
  equipForm,
  setEquipForm,
  onSaveEquipment,
  isSpareModalOpen,
  onCloseSpareModal,
  spareForm,
  setSpareForm,
  onSaveSpare,
  productOptions,
  products,
  supplierOptions,
  staffOptions,
  selectedPdfPreview,
  onClosePdfPreview,
  equipToDelete,
  onCancelDeleteEquip,
  onConfirmDeleteEquip,
  spareToDelete,
  onCancelDeleteSpare,
  onConfirmDeleteSpare,
  detailEquip,
  onCloseDetailEquip,
  detailSpare,
  onCloseDetailSpare,
  isBomDiffModalOpen,
  onCloseBomDiffModal,
}) => {
  return (
    <>
      {isEquipModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] flex flex-col overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Radio className="w-5 h-5 text-[#00668F]" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  Registrar Equipo de Inspección (MRT / END)
                </h3>
              </div>
              <button type="button" onClick={onCloseEquipModal} className="text-slate-400 hover:text-slate-600 font-bold">
                ×
              </button>
            </div>
            <form onSubmit={onSaveEquipment} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre del Equipo *</label>
                <input type="text" required value={equipForm.equipmentName} onChange={(e) => setEquipForm({ ...equipForm, equipmentName: e.target.value })} placeholder="Ej. Equipo MRT de Cables" className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Marca</label>
                  <input type="text" value={equipForm.brand} onChange={(e) => setEquipForm({ ...equipForm, brand: e.target.value })} placeholder="Intron / DMT" className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Modelo</label>
                  <input type="text" value={equipForm.model} onChange={(e) => setEquipForm({ ...equipForm, model: e.target.value })} placeholder="MH-60" className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Número de Serie *</label>
                  <input type="text" required value={equipForm.serialNumber} onChange={(e) => setEquipForm({ ...equipForm, serialNumber: e.target.value })} placeholder="SN-2024-MRT-09" className="w-full text-xs font-mono px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Laboratorio Calibrador</label>
                  <input type="text" value={equipForm.laboratoryName} onChange={(e) => setEquipForm({ ...equipForm, laboratoryName: e.target.value })} className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Fecha de Calibración</label>
                  <input type="date" value={equipForm.calibrationDate} onChange={(e) => setEquipForm({ ...equipForm, calibrationDate: e.target.value })} className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Vencimiento Calibración *</label>
                  <input type="date" required value={equipForm.calibrationExpiryDate} onChange={(e) => setEquipForm({ ...equipForm, calibrationExpiryDate: e.target.value })} className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Certificado de Calibración (PDF)</label>
                <input type="file" accept=".pdf" onChange={(e) => setEquipForm({ ...equipForm, certificatePdf: e.target.files?.[0] || null })} className="w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-[#00668F]" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={onCloseEquipModal} className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 text-xs font-semibold text-white bg-[#00668F] hover:bg-[#005273] rounded-lg shadow-sm">
                  Registrar Equipo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isSpareModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] flex flex-col overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">Recepción de Repuesto Crítico STC</h3>
              </div>
              <button type="button" onClick={onCloseSpareModal} className="text-slate-400 hover:text-slate-600 font-bold">
                ×
              </button>
            </div>
            <form onSubmit={onSaveSpare} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Código de Repuesto *</label>
                  <input type="text" required value={spareForm.partCode} onChange={(e) => setSpareForm({ ...spareForm, partCode: e.target.value })} placeholder="Ej. SKF-23140-CC" className="w-full text-xs font-mono px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Categoría Crítica *</label>
                  <CreatableSelect
                    value={spareForm.category}
                    onChange={(val) => setSpareForm({ ...spareForm, category: val as CriticalSparePart['category'] })}
                    options={[
                      { id: 'rodamientos', name: 'Rodamientos (Balancín / Volante)' },
                      { id: 'guarniciones', name: 'Guarniciones de Volante' },
                      { id: 'mordazas', name: 'Mordazas Desembragables' },
                      { id: 'ejes', name: 'Ejes y Bulones' },
                      { id: 'sensores', name: 'Sensores de Seguridad' },
                      { id: 'otros', name: 'Otros Repuestos Críticos' },
                    ]}
                    placeholder="Categoría..."
                    allowCustomText={false}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre del Repuesto *</label>
                <CreatableSelect
                  options={productOptions}
                  value={spareForm.name}
                  onChange={(val) => {
                    const matched = products.find((p) => p.name === val || `${p.sku} — ${p.name}` === val || p.sku === val);
                    setSpareForm({ ...spareForm, name: matched ? matched.name : val, partCode: spareForm.partCode || matched?.sku || '' });
                  }}
                  placeholder="Seleccionar o escribir repuesto..."
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Cant. Recibida *</label>
                  <input type="number" min="1" required value={spareForm.quantityReceived || ''} placeholder="0" onChange={(e) => setSpareForm({ ...spareForm, quantityReceived: Number(e.target.value) || 0 })} className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Proveedor / Fabricante *</label>
                  <CreatableSelect options={supplierOptions} value={spareForm.supplier} onChange={(val) => setSpareForm({ ...spareForm, supplier: val })} placeholder="Seleccionar proveedor..." />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Lote / Trazabilidad</label>
                  <input type="text" value={spareForm.batchNumber} onChange={(e) => setSpareForm({ ...spareForm, batchNumber: e.target.value })} placeholder="LOT-2026-X8" className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Inspector QC</label>
                  <CreatableSelect options={staffOptions} value={spareForm.verifiedBy} onChange={(val) => setSpareForm({ ...spareForm, verifiedBy: val })} placeholder="Seleccionar inspector QC..." />
                </div>
              </div>
              <div className="p-3 bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 rounded-xl space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                  <span>Certificado de Calidad del Fabricante (OBLIGATORIO) *</span>
                </div>
                <input type="file" required={!spareForm.certificateUrl} accept=".pdf" onChange={(e) => setSpareForm({ ...spareForm, certificatePdf: e.target.files?.[0] || null })} className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-100 file:text-amber-900" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={onCloseSpareModal} className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg shadow-sm">
                  Aprobar y Recibir Repuesto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedPdfPreview && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 w-full max-w-3xl h-[80vh] flex flex-col shadow-2xl p-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#00668F]" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">{selectedPdfPreview.name}</h3>
              </div>
              <button type="button" onClick={onClosePdfPreview} className="text-slate-400 hover:text-slate-600 font-bold text-lg">
                ×
              </button>
            </div>
            <div className="flex-1 mt-3 bg-slate-100 rounded-xl overflow-hidden">
              <iframe src={selectedPdfPreview.url} title="Visor Certificado" className="w-full h-full border-0" />
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(equipToDelete)}
        title="¿Eliminar Equipo de Inspección?"
        itemName={equipToDelete ? `${equipToDelete.equipmentName} (${equipToDelete.serialNumber})` : ''}
        description="Esta acción eliminará el registro de calibración del equipo del proyecto. Escribe BORRAR para confirmar:"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Equipo"
        onConfirm={onConfirmDeleteEquip}
        onCancel={onCancelDeleteEquip}
      />
      <ConfirmDeleteModal
        isOpen={Boolean(spareToDelete)}
        title="¿Eliminar Repuesto Crítico?"
        itemName={spareToDelete ? `${spareToDelete.partCode} - ${spareToDelete.name}` : ''}
        description="Esta acción eliminará el componente recibido y su trazabilidad de calidad. Escribe BORRAR para confirmar:"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Repuesto"
        onConfirm={onConfirmDeleteSpare}
        onCancel={onCancelDeleteSpare}
      />
      <DetailModal
        isOpen={Boolean(detailEquip)}
        title={detailEquip?.equipmentName || 'Ficha de Equipo'}
        subtitle={detailEquip ? `Serie: ${detailEquip.serialNumber} | Marca: ${detailEquip.brand}` : ''}
        onClose={onCloseDetailEquip}
        fields={
          detailEquip
            ? [
                { label: 'Nombre del Equipo', value: detailEquip.equipmentName, colSpan: 2 },
                { label: 'Número de Serie', value: detailEquip.serialNumber, isMono: true },
                { label: 'Marca / Fabricante', value: detailEquip.brand },
                { label: 'Modelo', value: detailEquip.model },
                { label: 'Laboratorio', value: detailEquip.laboratoryName },
                { label: 'Calibración', value: detailEquip.calibrationDate },
                { label: 'Vencimiento', value: detailEquip.calibrationExpiryDate },
              ]
            : []
        }
      />
      <DetailModal
        isOpen={Boolean(detailSpare)}
        title={detailSpare?.name || 'Ficha de Repuesto Crítico'}
        subtitle={detailSpare ? `Código: ${detailSpare.partCode} | Categoría: ${detailSpare.category.toUpperCase()}` : ''}
        onClose={onCloseDetailSpare}
        fields={
          detailSpare
            ? [
                { label: 'Código de Parte', value: detailSpare.partCode, isMono: true },
                { label: 'Nombre / Descripción', value: detailSpare.name },
                { label: 'Cantidad Recibida', value: `${detailSpare.quantityReceived} UND`, isMono: true },
                { label: 'Proveedor', value: detailSpare.supplier },
                { label: 'Lote', value: detailSpare.batchNumber || 'N/A', isMono: true },
                { label: 'Inspector QC', value: detailSpare.verifiedBy },
              ]
            : []
        }
      />
      <BomExtractorDiffModal isOpen={isBomDiffModalOpen} onClose={onCloseBomDiffModal} defaultProjectId={projectId} />
    </>
  );
};
