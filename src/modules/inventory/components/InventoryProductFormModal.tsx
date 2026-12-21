import React, { useState, useEffect } from 'react';
import { Settings, DollarSign } from 'lucide-react';
import { deleteInventoryDocument, uploadInventoryDocument, subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { Product } from '../../../types';
import { formatTRM, convertCOPToUSD, convertUSDToCOP } from '../../../core/services/trmService';
import { getCalibrationStatus } from '../../../utils/calibrationUtils';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { useErp } from '../../../core/storage/erpStore';

export interface ProductFormState {
  sku: string;
  name: string;
  category: string;
  unit: string;
  costPriceUSD: number;
  costPriceCOP: number;
  realStock: number;
  reservedStock: number;
  availableStock: number;
  minStock: number;
  isCriticalSpare: boolean;
  isHomologatedITK: boolean;
  locationName: string;
  shelf: string;
  observations: string;
  physicalState: string;
  safetyDataSheetUrl: string;
  technicalDataSheetUrl: string;
  calibrationInfo: string;
  purchaseDate: string;
}

interface InventoryProductFormModalProps {
  isOpen: boolean;
  editingProduct: Product | null;
  prodForm: ProductFormState;
  setProdForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  currentTRM: number;
  catalogCategories: any[];
  catalogUnits: any[];
  catalogWarehouses: any[];
  catalogShelves: any[];
  onClose: () => void;
  onOpenConfig: () => void;
  onSubmit: (e: React.FormEvent, updatedForm?: ProductFormState) => void;
}

export const InventoryProductFormModal: React.FC<InventoryProductFormModalProps> = ({
  isOpen,
  editingProduct,
  prodForm,
  setProdForm,
  currentTRM,
  catalogCategories,
  catalogUnits,
  catalogWarehouses,
  catalogShelves,
  onClose,
  onOpenConfig,
  onSubmit,
}) => {
  const [uploading, setUploading] = useState(false);
  const [firestoreWarehouses, setFirestoreWarehouses] = useState<any[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeGranularCollection<any>(COLECCIONES_V3.bodegas, setFirestoreWarehouses);
    return () => unsub();
  }, [isOpen]);

  const combinedWarehouses = React.useMemo(() => {
    const map = new Map<string, any>();
    firestoreWarehouses.forEach((w) => {
      if (w?.name) map.set(w.name.toLowerCase(), { id: w.id, name: w.name, code: w.code, estantes: w.estantes });
    });
    (catalogWarehouses || []).forEach((cw: any, idx: number) => {
      const name = typeof cw === 'string' ? cw : cw?.label || cw?.name || '';
      if (!name) return;
      if (!map.has(name.toLowerCase())) {
        const id = typeof cw === 'object' && cw?.id ? cw.id : `CAT-BOD-${idx + 1}`;
        map.set(name.toLowerCase(), { id, name, estantes: cw?.estantes || [] });
      }
    });
    return Array.from(map.values());
  }, [firestoreWarehouses, catalogWarehouses]);

  if (!isOpen) return null;

  const selectedWarehouse = combinedWarehouses.find(
    (w) =>
      w.name?.toLowerCase() === prodForm.locationName?.toLowerCase() ||
      w.code?.toLowerCase() === prodForm.locationName?.toLowerCase()
  );
  const shelfOptions = prodForm.locationName
    ? (Array.isArray(selectedWarehouse?.estantes) ? selectedWarehouse.estantes : [])
    : catalogShelves;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let updatedForm: ProductFormState = prodForm;
    const pending = (prodForm as any)._pendingFile as File | undefined;
    if (pending) {
      setUploading(true);
      try {
        const previousPathOrUrl = (prodForm as any).storagePath || (prodForm as any).urlArchivo;
        const res = await uploadInventoryDocument(`productos/${prodForm.sku || 'general'}`, pending);
        if (previousPathOrUrl) {
          await deleteInventoryDocument(previousPathOrUrl);
        }
        updatedForm = {
          ...(updatedForm as any),
          technicalDataSheetUrl: res.urlArchivo,
          urlArchivo: res.urlArchivo,
          storagePath: res.storagePath,
          nombreArchivo: res.nombreArchivo,
          _pendingFile: null,
        };
      } finally {
        setUploading(false);
      }
    }
    const pendingPhoto = (prodForm as any)._pendingPhoto as File | undefined;
    if (pendingPhoto) {
      setUploading(true);
      try {
        const resPhoto = await uploadInventoryDocument(`productos/${prodForm.sku || 'general'}/foto`, pendingPhoto);
        updatedForm = {
          ...(updatedForm as any),
          imageUrl: resPhoto.urlArchivo,
          _pendingPhoto: null,
        };
      } finally {
        setUploading(false);
      }
    }
    const pendingCalCert = (prodForm as any)._pendingCalCert as File | undefined;
    if (pendingCalCert) {
      setUploading(true);
      try {
        const resCal = await uploadInventoryDocument(`productos/${prodForm.sku || 'general'}/calibracion`, pendingCalCert);
        updatedForm = {
          ...(updatedForm as any),
          calibracionCertificadoUrl: resCal.urlArchivo,
          _pendingCalCert: null,
        };
      } finally {
        setUploading(false);
      }
    }
    setProdForm(updatedForm);
    try {
      await onSubmit(e, updatedForm);
    } catch (err: any) {
      console.error('Error al guardar artículo:', err);
      alert(`Error al guardar artículo: ${err?.message || 'Error inesperado'}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150 pt-16 sm:pt-4">
      <div className="w-full max-w-xl bg-[#1E222B] rounded-t-[28px] sm:rounded-2xl shadow-2xl   max-h-[88vh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5   bg-[#161920]/60 shrink-0">
          <div>
            <span className="text-[10px] font-bold text-[#00668F] uppercase tracking-wider block">
              Ficha Técnica de Bodega
            </span>
            <h3 className="text-base font-bold text-[#F8FAFC]">
              {editingProduct ? 'Editar Artículo de Inventario' : 'Nuevo Artículo de Inventario'}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenConfig();
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Configurar bodegas, categorías y unidades"
            >
              <Settings size={13} className="text-[#00668F]" />
              <span>Configuración</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-200/60 text-sm font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        <form onSubmit={handleFormSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden text-xs">
          <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center">Código de Referencia (SKU)</label>
                <input
                  type="text"
                  required
                  value={prodForm.sku}
                  onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] font-bold focus:bg-[#1E222B] focus:outline-hidden"
                />
              </div>
              <div>
                <CreatableSelect
                  label="Categoría"
                  value={prodForm.category}
                  onChange={(val) => setProdForm({ ...prodForm, category: val })}
                  options={catalogCategories}
                  moduleId="inventario"
                  catalogKey="categories"
                  placeholder="Seleccionar o escribir categoría..."
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center">Descripción del Artículo</label>
              <input
                type="text"
                required
                placeholder="Ej: Cable tractor 52mm galvanizado..."
                value={prodForm.name}
                onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] focus:bg-[#1E222B] focus:outline-hidden"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
              <div>
                <CreatableSelect
                  label="Unidad"
                  value={prodForm.unit}
                  onChange={(val) => setProdForm({ ...prodForm, unit: val })}
                  options={catalogUnits}
                  moduleId="inventario"
                  catalogKey="units"
                  placeholder="Seleccionar o escribir unidad..."
                />
              </div>
              <div>
                <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center">Stock Disponible</label>
                <input
                  type="number"
                  min="0"
                  value={prodForm.realStock || ''}
                  placeholder="0"
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      realStock: Number(e.target.value) || 0,
                      availableStock: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] font-bold text-center focus:bg-[#1E222B] focus:outline-hidden"
                />
              </div>
              <div>
                <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center">Stock Mínimo</label>
                <input
                  type="number"
                  min="0"
                  value={prodForm.minStock || ''}
                  placeholder="0"
                  onChange={(e) => setProdForm({ ...prodForm, minStock: Number(e.target.value) || 0 })}
                  className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] text-center focus:bg-[#1E222B] focus:outline-hidden"
                />
              </div>
            </div>

            <div className="bg-emerald-50/50 p-3.5 rounded-xl  ">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-emerald-800 uppercase flex items-center gap-1">
                  <DollarSign size={14} /> Precios & Costeo (TRM Oficial del Día: ${formatTRM(currentTRM)} COP)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <div>
                  <label className="font-bold text-emerald-900 mb-1 min-h-[22px] flex items-center text-xs">
                    Costo Unitario COP (Moneda Principal) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={prodForm.costPriceCOP || ''}
                    placeholder="0"
                    onChange={(e) => {
                      const valCOP = parseInt(e.target.value) || 0;
                      setProdForm({
                        ...prodForm,
                        costPriceCOP: valCOP,
                        costPriceUSD: convertCOPToUSD(valCOP, currentTRM),
                      });
                    }}
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-[#F8FAFC] font-bold focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center text-xs">
                    Costo Unitario USD (Equivalente)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.costPriceUSD || ''}
                    placeholder="0"
                    onChange={(e) => {
                      const valUSD = parseFloat(e.target.value) || 0;
                      setProdForm({
                        ...prodForm,
                        costPriceUSD: valUSD,
                        costPriceCOP: convertUSDToCOP(valUSD, currentTRM),
                      });
                    }}
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-[#F8FAFC] font-bold focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <CreatableSelect
                  label="Ubicación / Bodega"
                  value={prodForm.locationName}
                  onChange={(val) => setProdForm({ ...prodForm, locationName: val, shelf: '' })}
                  options={combinedWarehouses}
                  moduleId="inventario"
                  catalogKey="warehouses"
                  placeholder="Seleccionar o escribir bodega..."
                />
              </div>
              <div>
                <CreatableSelect
                  key={prodForm.locationName}
                  label="Estante / Fila"
                  value={prodForm.shelf}
                  onChange={(val) => setProdForm({ ...prodForm, shelf: val })}
                  options={shelfOptions}
                  moduleId="inventario"
                  catalogKey="shelves"
                  placeholder="Seleccionar o escribir estante..."
                />
              </div>
            </div>

            <div className="p-3.5 bg-[#161920]   rounded-xl space-y-3">
              <span className="text-xs font-bold text-[#94A3B8] uppercase block">
                Especificaciones Técnicas & Seguridad Industrial
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Estado Físico / Materia</label>
                  <CreatableSelect
                    value={
                      prodForm.physicalState === 'liquido' ? 'Líquido' :
                      prodForm.physicalState === 'gas_vapor' ? 'Gas / Vapor' :
                      prodForm.physicalState === 'otro' ? 'Otro' :
                      'Sólido'
                    }
                    onChange={(val) => {
                      let st = 'solido';
                      if (val === 'Líquido') st = 'liquido';
                      else if (val.includes('Gas')) st = 'gas_vapor';
                      else if (val === 'Otro') st = 'otro';
                      setProdForm({ ...prodForm, physicalState: st });
                    }}
                    options={['Sólido', 'Líquido', 'Gas / Vapor', 'Otro']}
                    placeholder="Estado físico..."
                    allowCustomText={false}
                    inputClassName="w-full p-2.5 rounded-xl bg-[#1E222B]   text-[#F8FAFC] text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Fecha de Compra</label>
                  <input
                    type="date"
                    value={prodForm.purchaseDate || ''}
                    onChange={(e) => setProdForm({ ...prodForm, purchaseDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-[#F8FAFC] text-xs focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#94A3B8] flex items-center text-xs">
                      Vigencia de Calibración
                    </label>
                    {prodForm.calibrationInfo && (() => {
                      const cal = getCalibrationStatus(prodForm.calibrationInfo);
                      return (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${cal.badgeClass}`}>
                          {cal.status === 'warning_2m'
                            ? '🟠 < 2 meses'
                            : cal.status === 'critical_1m' || cal.status === 'expired'
                            ? '🔴 < 1 mes'
                            : '🟢 Vigente'}
                        </span>
                      );
                    })()}
                  </div>
                  <input
                    type="date"
                    value={prodForm.calibrationInfo || ''}
                    onChange={(e) => setProdForm({ ...prodForm, calibrationInfo: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-[#F8FAFC] text-xs focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Número de Serie / Lote</label>
                  <input
                    type="text"
                    value={(prodForm as any).serialNumber || ''}
                    onChange={(e) => setProdForm({ ...(prodForm as any), serialNumber: e.target.value })}
                    placeholder="Ej. SN-2026-001"
                    className="w-full p-2.5 rounded-xl bg-[#1E222B] text-[#F8FAFC] text-xs focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Proveedor</label>
                  <CreatableSelect
                    options={useErp().partners
                      .filter((p: any) => !p.isDeleted && (p.type === 'supplier' || p.type === 'both' || p.type === 'proveedor' || p.role === 'proveedor' || p.isSupplier === true))
                      .map((p: any) => ({ value: p.name, label: `${p.name}${p.taxId ? ` (${p.taxId})` : ''}` }))}
                    value={(prodForm as any).supplierName || ''}
                    onChange={(val) => setProdForm({ ...(prodForm as any), supplierName: val })}
                    placeholder="Seleccionar o buscar proveedor..."
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[#F8FAFC] font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(prodForm.isCriticalSpare)}
                    onChange={(e) => setProdForm({ ...prodForm, isCriticalSpare: e.target.checked })}
                    className="rounded accent-[#F97316]"
                  />
                  Repuesto Crítico STC
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#F8FAFC] font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(prodForm.isHomologatedITK)}
                    onChange={(e) => setProdForm({ ...prodForm, isHomologatedITK: e.target.checked })}
                    className="rounded accent-[#0284C7]"
                  />
                  Homologado ITK
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                <label className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-[11px] font-bold text-center cursor-pointer transition-colors">
                  {(prodForm as any)._pendingPhoto ? `Foto: ${(prodForm as any)._pendingPhoto.name}` : 'Subir Foto del Producto'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setProdForm({ ...(prodForm as any), _pendingPhoto: e.target.files?.[0] || null })}
                  />
                </label>
                <label className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-[11px] font-bold text-center cursor-pointer transition-colors">
                  {(prodForm as any)._pendingFile ? `PDF: ${(prodForm as any)._pendingFile.name}` : 'Subir Ficha Técnica (PDF)'}
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => setProdForm({ ...(prodForm as any), _pendingFile: e.target.files?.[0] || null })}
                  />
                </label>
                <label className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-[11px] font-bold text-center cursor-pointer transition-colors">
                  {(prodForm as any)._pendingCalCert ? `Cert: ${(prodForm as any)._pendingCalCert.name}` : 'Subir Cert. Calibración'}
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={(e) => setProdForm({ ...(prodForm as any), _pendingCalCert: e.target.files?.[0] || null })}
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Hoja de Seguridad (MSDS / Link)</label>
                  <input
                    type="text"
                    placeholder="URL de SharePoint o enlace de SDS"
                    value={prodForm.safetyDataSheetUrl || ''}
                    onChange={(e) => setProdForm({ ...prodForm, safetyDataSheetUrl: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-[#F8FAFC] text-xs focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-300 mb-1 flex items-center text-xs">Foto / Ficha Técnica PDF</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-xs font-bold cursor-pointer">
                      <span>{(prodForm as any)._pendingFile ? `Listo: ${(prodForm as any)._pendingFile.name}` : 'Seleccionar PDF / Foto'}</span>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setProdForm({ ...(prodForm as any), _pendingFile: f });
                        }}
                      />
                    </label>
                    {(prodForm as any)._pendingFile && (
                      <button
                        type="button"
                        onClick={() => setProdForm({ ...(prodForm as any), _pendingFile: null })}
                        className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-xs font-bold cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                    {prodForm.technicalDataSheetUrl && (
                      <a
                        href={prodForm.technicalDataSheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-[#262B38] text-emerald-400 text-xs font-bold"
                      >
                        Ver Foto / Ficha
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center">Observaciones</label>
              <textarea
                rows={2}
                value={prodForm.observations}
                onChange={(e) => setProdForm({ ...prodForm, observations: e.target.value })}
                placeholder="Detalles sobre certificados de calidad, lubricantes recomendados, etc."
                className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] focus:bg-[#1E222B] focus:outline-hidden"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 px-5 py-3 bg-gray-50   shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-gray-600 font-bold hover:bg-gray-200/70 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={uploading}
              className="px-5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold cursor-pointer disabled:opacity-50"
            >
              {uploading ? 'Subiendo archivo...' : 'Guardar Artículo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
