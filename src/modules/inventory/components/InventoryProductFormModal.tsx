import React, { useState } from 'react';
import { Settings, DollarSign } from 'lucide-react';
import { deleteInventoryDocument, uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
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
  safetyDataSheetStoragePath?: string;
  technicalDataSheetUrl: string;
  technicalDataSheetStoragePath?: string;
  photoUrl?: string;
  fotoUrl?: string;
  photoStoragePath?: string;
  calibrationCertUrl?: string;
  calibracionCertificadoUrl?: string;
  calibrationCertStoragePath?: string;
  calibrationInfo: string;
  purchaseDate: string;
  providerId?: string;
  providerName?: string;
  serialNumber?: string;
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
  onSubmit: (e: React.FormEvent, overrideForm?: ProductFormState) => void;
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
  const { partners = [] } = useErp();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    const formAny = prodForm as any;
    const pendingFoto = formAny._pendingFotoFile as File | undefined;
    const pendingFicha = (formAny._pendingFichaFile || formAny._pendingFile) as File | undefined;
    const pendingMsds = formAny._pendingMsdsFile as File | undefined;
    const pendingCalib = formAny._pendingCalibFile as File | undefined;

    if (pendingFoto || pendingFicha || pendingMsds || pendingCalib) {
      setUploading(true);
      try {
        const skuFolder = `productos/${prodForm.sku || 'general'}`;
        const updates: Record<string, any> = {
          _pendingFile: null,
          _pendingFotoFile: null,
          _pendingFichaFile: null,
          _pendingMsdsFile: null,
          _pendingCalibFile: null,
        };

        if (pendingFoto) {
          const prev = formAny.photoStoragePath || formAny.fotoStoragePath;
          const res = await uploadInventoryDocument(skuFolder, pendingFoto);
          if (prev) await deleteInventoryDocument(prev);
          updates.photoUrl = res.urlArchivo;
          updates.fotoUrl = res.urlArchivo;
          updates.photoStoragePath = res.storagePath;
          updates.fotoStoragePath = res.storagePath;
        }
        if (pendingFicha) {
          const prev = formAny.technicalDataSheetStoragePath || formAny.fichaTecnicaStoragePath || formAny.storagePath;
          const res = await uploadInventoryDocument(skuFolder, pendingFicha);
          if (prev) await deleteInventoryDocument(prev);
          updates.fichaTecnicaUrl = res.urlArchivo;
          updates.technicalDataSheetUrl = res.urlArchivo;
          updates.urlArchivo = res.urlArchivo;
          updates.technicalDataSheetStoragePath = res.storagePath;
          updates.fichaTecnicaStoragePath = res.storagePath;
          updates.storagePath = res.storagePath;
          updates.nombreArchivo = res.nombreArchivo;
        }
        if (pendingMsds) {
          const prev = formAny.safetyDataSheetStoragePath || formAny.msdsStoragePath;
          const res = await uploadInventoryDocument(skuFolder, pendingMsds);
          if (prev) await deleteInventoryDocument(prev);
          updates.msdsUrl = res.urlArchivo;
          updates.safetyDataSheetUrl = res.urlArchivo;
          updates.safetyDataSheetStoragePath = res.storagePath;
          updates.msdsStoragePath = res.storagePath;
        }
        if (pendingCalib) {
          const prev = formAny.calibrationCertStoragePath;
          const res = await uploadInventoryDocument(skuFolder, pendingCalib);
          if (prev) await deleteInventoryDocument(prev);
          updates.calibrationCertUrl = res.urlArchivo;
          updates.calibracionCertificadoUrl = res.urlArchivo;
          updates.calibrationCertStoragePath = res.storagePath;
        }

        const mergedCleanPayload: any = {
          ...prodForm,
          ...updates,
        };
        delete mergedCleanPayload._pendingFile;
        delete mergedCleanPayload._pendingFotoFile;
        delete mergedCleanPayload._pendingFichaFile;
        delete mergedCleanPayload._pendingMsdsFile;
        delete mergedCleanPayload._pendingCalibFile;

        setProdForm(mergedCleanPayload);
        onSubmit(e, mergedCleanPayload);
        return;
      } catch (err: any) {
        setUploadError(err?.message || 'Error al subir documentos a Firebase Storage.');
        setUploading(false);
        return;
      } finally {
        setUploading(false);
      }
    }
    const cleanCurrent: any = { ...prodForm };
    delete cleanCurrent._pendingFile;
    delete cleanCurrent._pendingFotoFile;
    delete cleanCurrent._pendingFichaFile;
    delete cleanCurrent._pendingMsdsFile;
    delete cleanCurrent._pendingCalibFile;
    onSubmit(e, cleanCurrent);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150 pt-16 sm:pt-4">
      <div className="w-full max-w-xl bg-[#1E222B] rounded-t-[28px] sm:rounded-2xl shadow-2xl   max-h-[88vh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-5 py-3.5   bg-[#161920]/60 shrink-0">
          <div>
            <span className="text-[10px] font-bold text-[#00668F] uppercase tracking-wider block">
              Ficha Técnica de Bodega
            </span>
            <h3 className="text-base font-bold text-gray-900">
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
                <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Código de Referencia (SKU)</label>
                <input
                  type="text"
                  required
                  value={prodForm.sku}
                  onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 font-bold focus:bg-[#1E222B] focus:outline-hidden"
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
              <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Descripción del Artículo</label>
              <input
                type="text"
                required
                placeholder="Ej: Cable tractor 52mm galvanizado..."
                value={prodForm.name}
                onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 focus:bg-[#1E222B] focus:outline-hidden"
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
                <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Stock Disponible</label>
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
                  className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 font-bold text-center focus:bg-[#1E222B] focus:outline-hidden"
                />
              </div>
              <div>
                <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Stock Mínimo</label>
                <input
                  type="number"
                  min="0"
                  value={prodForm.minStock || ''}
                  placeholder="0"
                  onChange={(e) => setProdForm({ ...prodForm, minStock: Number(e.target.value) || 0 })}
                  className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 text-center focus:bg-[#1E222B] focus:outline-hidden"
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
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-900 font-bold focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center text-xs">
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
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-800 font-bold focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <CreatableSelect
                  label="Ubicación / Bodega"
                  value={prodForm.locationName}
                  onChange={(val) => setProdForm({ ...prodForm, locationName: val })}
                  options={catalogWarehouses}
                  moduleId="inventario"
                  catalogKey="warehouses"
                  placeholder="Seleccionar o escribir bodega..."
                />
              </div>
              <div>
                <CreatableSelect
                  label="Estante / Fila"
                  value={prodForm.shelf}
                  onChange={(val) => setProdForm({ ...prodForm, shelf: val })}
                  options={catalogShelves}
                  moduleId="inventario"
                  catalogKey="shelves"
                  placeholder="Seleccionar o escribir estante..."
                />
              </div>
            </div>

            <div className="p-3.5 bg-[#161920]   rounded-xl space-y-3">
              <span className="text-xs font-bold text-gray-700 uppercase block">
                Especificaciones Técnicas & Seguridad Industrial
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-gray-700 mb-1 flex items-center text-xs">Estado Físico / Materia</label>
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
                    inputClassName="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-800 text-xs"
                  />
                </div>
                <div>
                  <label className="font-bold text-gray-700 mb-1 flex items-center text-xs">Fecha de Compra</label>
                  <input
                    type="date"
                    value={prodForm.purchaseDate || ''}
                    onChange={(e) => setProdForm({ ...prodForm, purchaseDate: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-800 text-xs focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-gray-700 flex items-center text-xs">
                      Vigencia de Calibración
                    </label>
                    {prodForm.calibrationInfo && (() => {
                      const cal = getCalibrationStatus(prodForm.calibrationInfo);
                      return (
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${cal.badgeClass}`}>
                          {cal.status === 'warning_2m'
                            ? '🟠 < 2 meses'
                            : cal.status === 'critical_1m' || cal.status === 'expired'
                            ? '< 1 mes'
                            : '🟢 Vigente'}
                        </span>
                      );
                    })()}
                  </div>
                  <input
                    type="date"
                    value={prodForm.calibrationInfo || ''}
                    onChange={(e) => setProdForm({ ...prodForm, calibrationInfo: e.target.value })}
                    className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-800 text-xs focus:bg-[#1E222B] focus:outline-hidden"
                  />
                </div>
              </div>

              {uploadError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-300 text-xs font-bold">
                  {uploadError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Foto del Artículo */}
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Foto del Artículo (Imagen)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#0284C7] text-xs font-bold cursor-pointer">
                      <span>{(prodForm as any)._pendingFotoFile ? `Listo: ${(prodForm as any)._pendingFotoFile.name}` : 'Seleccionar Foto'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setProdForm({ ...(prodForm as any), _pendingFotoFile: f });
                        }}
                      />
                    </label>
                    {(prodForm as any)._pendingFotoFile && (
                      <button
                        type="button"
                        onClick={() => setProdForm({ ...(prodForm as any), _pendingFotoFile: null })}
                        className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-xs font-bold cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                    {((prodForm as any).photoUrl || (prodForm as any).fotoUrl) && (
                      <a href={(prodForm as any).photoUrl || (prodForm as any).fotoUrl} target="_blank" rel="noreferrer" className="px-2.5 py-1.5 rounded-xl bg-[#262B38] text-emerald-400 text-xs font-bold">
                        Ver Archivo
                      </a>
                    )}
                  </div>
                </div>

                {/* 2. Ficha Técnica Oficial PDF */}
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Ficha Técnica Oficial (PDF / Imagen / Office)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#0284C7] text-xs font-bold cursor-pointer">
                      <span>{(prodForm as any)._pendingFichaFile ? `Listo: ${(prodForm as any)._pendingFichaFile.name}` : 'Seleccionar PDF'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/*,.doc,.docx,.xls,.xlsx"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setProdForm({ ...(prodForm as any), _pendingFichaFile: f });
                        }}
                      />
                    </label>
                    {(prodForm as any)._pendingFichaFile && (
                      <button
                        type="button"
                        onClick={() => setProdForm({ ...(prodForm as any), _pendingFichaFile: null })}
                        className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-xs font-bold cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                    {((prodForm as any).fichaTecnicaUrl || prodForm.technicalDataSheetUrl) && (
                      <a
                        href={(prodForm as any).fichaTecnicaUrl || prodForm.technicalDataSheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-[#262B38] text-emerald-400 text-xs font-bold"
                      >
                        Ver PDF
                      </a>
                    )}
                  </div>
                </div>

                {/* 3. Hoja de Seguridad MSDS PDF */}
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Hoja de Seguridad MSDS (PDF / Imagen / Office)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#0284C7] text-xs font-bold cursor-pointer">
                      <span>{(prodForm as any)._pendingMsdsFile ? `Listo: ${(prodForm as any)._pendingMsdsFile.name}` : 'Seleccionar MSDS PDF'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/*,.doc,.docx,.xls,.xlsx"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setProdForm({ ...(prodForm as any), _pendingMsdsFile: f });
                        }}
                      />
                    </label>
                    {(prodForm as any)._pendingMsdsFile && (
                      <button
                        type="button"
                        onClick={() => setProdForm({ ...(prodForm as any), _pendingMsdsFile: null })}
                        className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-xs font-bold cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                    {((prodForm as any).msdsUrl || prodForm.safetyDataSheetUrl) && (
                      <a
                        href={(prodForm as any).msdsUrl || prodForm.safetyDataSheetUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-2.5 py-1.5 rounded-xl bg-[#262B38] text-emerald-400 text-xs font-bold"
                      >
                        Ver PDF
                      </a>
                    )}
                  </div>
                </div>

                {/* 4. Certificado de Calibración de Laboratorio PDF */}
                <div>
                  <label className="font-bold text-[#94A3B8] mb-1 flex items-center text-xs">Certificado de Calibración (PDF / Imagen / Office)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#0284C7] text-xs font-bold cursor-pointer">
                      <span>{(prodForm as any)._pendingCalibFile ? `Listo: ${(prodForm as any)._pendingCalibFile.name}` : 'Seleccionar Certificado'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/*,.doc,.docx,.xls,.xlsx"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setProdForm({ ...(prodForm as any), _pendingCalibFile: f });
                        }}
                      />
                    </label>
                    {(prodForm as any)._pendingCalibFile && (
                      <button
                        type="button"
                        onClick={() => setProdForm({ ...(prodForm as any), _pendingCalibFile: null })}
                        className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-xs font-bold cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                    {((prodForm as any).calibrationCertUrl || (prodForm as any).calibracionCertificadoUrl) && (
                      <a href={(prodForm as any).calibrationCertUrl || (prodForm as any).calibracionCertificadoUrl} target="_blank" rel="noreferrer" className="px-2.5 py-1.5 rounded-xl bg-[#262B38] text-emerald-400 text-xs font-bold">
                        Ver Archivo
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center text-xs">Proveedor Registrado</label>
                <CreatableSelect
                  value={prodForm.providerName || ''}
                  onChange={(val) => {
                    const matched = (partners || []).find(
                      (p: any) => p.name === val || p.id === val
                    );
                    setProdForm({
                      ...prodForm,
                      providerId: matched?.id || '',
                      providerName: matched?.name || val || '',
                    });
                  }}
                  options={(partners || [])
                    .filter((p: any) => !p.type || String(p.type).toLowerCase().includes('prov') || String(p.type).toLowerCase().includes('ambos'))
                    .map((p: any) => ({
                      value: p.name,
                      label: p.taxId ? `${p.name} (${p.taxId})` : p.name,
                    }))}
                  placeholder="Seleccionar proveedor registrado..."
                  allowCreate={false}
                />
              </div>
              <div>
                <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center text-xs">Número de Serie / Lote Padre</label>
                <input
                  type="text"
                  placeholder="Ej: SN-2026-0041 o Lote agregado"
                  value={prodForm.serialNumber || ''}
                  onChange={(e) => setProdForm({ ...prodForm, serialNumber: e.target.value })}
                  className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] placeholder-[#64748B] text-xs focus:bg-[#1E222B] focus:outline-hidden"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-[#94A3B8] mb-1 min-h-[22px] flex items-center">Observaciones</label>
              <textarea
                rows={2}
                value={prodForm.observations}
                onChange={(e) => setProdForm({ ...prodForm, observations: e.target.value })}
                placeholder="Detalles sobre certificados de calidad, lubricantes recomendados, etc."
                className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] placeholder-[#64748B] focus:bg-[#1E222B] focus:outline-hidden"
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
