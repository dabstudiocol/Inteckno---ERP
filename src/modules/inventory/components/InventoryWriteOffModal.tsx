import React, { useState } from 'react';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import {
  X,
  AlertTriangle,
  FileText,
  DollarSign,
  Scissors,
  CheckCircle2,
  Building2,
  Package,
  Settings,
} from 'lucide-react';
import {
  Product,
  PhysicalCableSegment,
  InventoryWriteOffRequest,
  InventoryWriteOffReason,
} from '../../../types';
import { useErp, ensureProjectItems } from '../../../core/storage/erpStore';
import { formatCOP } from '../../../core/services/trmService';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { UniversalModuleConfigModal } from '../../../components/common/UniversalModuleConfigModal';

interface InventoryWriteOffModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  tramo?: PhysicalCableSegment | null;
  onSuccess?: () => void;
}

export const InventoryWriteOffModal: React.FC<InventoryWriteOffModalProps> = ({
  isOpen,
  onClose,
  product: initialProduct,
  tramo,
  onSuccess,
}) => {
  const { projects, products, currentUser, notify, createInventoryWriteOff } = useErp();

  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [motivo, setMotivo] = useState<InventoryWriteOffReason>('RETAZO_INUTILIZABLE');
  const catalogScrapReasons = useModuleCatalog('inventario', 'scrapReasons');
  const [destinacion, setDestinacion] = useState<'BAJA_DEFINITIVA' | 'REASIGNAR_ESLINGAS_IZAJE'>('BAJA_DEFINITIVA');
  const [cantidad, setCantidad] = useState<number>(tramo?.longitudMetros || 1);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [selectedItemCode, setSelectedItemCode] = useState<string>('');
  const [descripcion, setDescripcion] = useState<string>('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState<boolean>(false);

  // Sincronizar producto seleccionado con el prop inicial o permitir selección libre
  React.useEffect(() => {
    if (initialProduct) {
      setSelectedProductId(initialProduct.id);
    } else {
      setSelectedProductId('');
    }
  }, [initialProduct, isOpen]);

  const activeProduct = React.useMemo(() => {
    if (selectedProductId) {
      return products.find((p) => p.id === selectedProductId) || initialProduct || null;
    }
    return initialProduct || null;
  }, [selectedProductId, products, initialProduct]);

  // Encontrar proyecto seleccionado (sin preselección automática)
  const selectedProj = projects.find((p) => p.id === selectedProjectId);
  const projectCode = selectedProj?.code || selectedProj?.id || 'CENTRO_COSTOS_GENERAL';

  const availableProjectItems = React.useMemo(() => {
    if (!selectedProj) return [];
    return ensureProjectItems(selectedProj).map((it) => ({
      id: it.code,
      name: `${it.code} — ${it.name}`,
      code: it.code,
    }));
  }, [selectedProj]);

  React.useEffect(() => {
    if (availableProjectItems.length > 0 && !selectedItemCode) {
      setSelectedItemCode(availableProjectItems[0].code);
    }
  }, [availableProjectItems, selectedItemCode]);

  if (!isOpen) return null;

  const unitCost = activeProduct?.costPriceCOP || 0;
  const valorTotalCOP = cantidad * unitCost;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!activeProduct) {
      notify?.('warning', 'Producto Requerido', 'Debes seleccionar el producto o material a dar de baja');
      return;
    }

    if (cantidad <= 0) {
      notify?.('warning', 'Cantidad Inválida', 'La cantidad a dar de baja debe ser mayor a 0');
      return;
    }

    const currentProd = products.find((p) => p.id === selectedProductId);
    if (currentProd && cantidad > (currentProd.availableStock ?? 0)) {
      notify?.('urgent', 'Stock Insuficiente', `La cantidad a dar de baja (${cantidad}) supera el stock disponible (${currentProd.availableStock ?? 0} ${currentProd.unit}).`);
      return;
    }

    if (!descripcion.trim()) {
      notify?.('warning', 'Justificación Requerida', 'Debes ingresar una justificación técnica detallada para la baja');
      return;
    }

    setIsSubmitting(true);
    try {
      const bajaId = `BAJA-${Date.now()}`;
      let soporteInfo: { urlArchivo?: string; storagePath?: string; nombreArchivo?: string } = {};
      if (pendingFile) {
        soporteInfo = await uploadInventoryDocument(`bajas/${bajaId}`, pendingFile);
      }
      const nuevaSolicitud: InventoryWriteOffRequest & {
        urlArchivo?: string;
        storagePath?: string;
        nombreArchivo?: string;
      } = {
        id: bajaId,
        codigoSolicitud: `BAJA-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        fechaSolicitud: new Date().toISOString().split('T')[0],
        solicitanteId: currentUser?.id || 'usr_solicitante',
        solicitanteNombre: currentUser?.name || 'Responsable de Almacén',
        solicitanteCargo: currentUser?.roleLabel || 'Ingeniero de Operaciones',
        productId: activeProduct.id,
        productSku: activeProduct.sku,
        productName: activeProduct.name,
        idTramo: tramo?.idTramo,
        longitudMetros: tramo?.longitudMetros,
        cantidad,
        unidad: tramo ? 'metros' : activeProduct.unit,
        valorEstimadoCOP: valorTotalCOP,
        motivo,
        descripcionDetallada: `[DESTINO: ${destinacion === 'REASIGNAR_ESLINGAS_IZAJE' ? 'REASIGNACIÓN PARA ESLINGAS / ESTROBOS DE IZAJE EN MONTAJE DE TELEFÉRICOS' : 'BAJA DEFINITIVA / CHATARRA'}] ${selectedItemCode ? `[ÍTEM: ${selectedItemCode}] ` : ''}${descripcion.trim()}${soporteInfo.urlArchivo ? ` | Soporte: ${soporteInfo.urlArchivo}` : ''}`,
        centroCostosProyectoId: selectedProj?.id,
        centroCostosProyectoCodigo: projectCode,
        estado: 'PENDIENTE_APROBACION_GERENCIA',
        ...soporteInfo,
      };

      // Sincronización automática y persistencia Cloud-First en Google Cloud Firestore
      createInventoryWriteOff(nuevaSolicitud);

      notify?.(
        'success',
        'Solicitud Enviada',
        `Solicitud ${nuevaSolicitud.codigoSolicitud} enviada. Queda en estado PENDIENTE DE APROBACIÓN POR GERENCIA y no afectará el stock hasta su visto bueno.`
      );

      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error('Error registrando baja de inventario:', err);
      notify?.('urgent', 'Error en Solicitud', 'Error al registrar la solicitud de baja de inventario');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-[#1E222B] w-full max-w-xl rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* ENCABEZADO */}
        <div className="p-4 sm:p-5 bg-rose-900 text-white flex items-start justify-between relative shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-black px-2 py-0.5 rounded-md bg-[#1E222B]/20 text-white tracking-wider">
                BAJA DE INVENTARIO
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-rose-500/40 text-rose-100 font-bold">
                Kardex Transaccional
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold mt-1.5 text-white leading-tight flex items-center gap-2">
              <Scissors size={20} className="text-rose-300" />
              Solicitud de Baja por Merma / Daño
            </h2>
            <p className="text-xs text-rose-200 mt-1">
              {activeProduct ? `${activeProduct.name} (${activeProduct.sku})` : 'Seleccione el material de inventario a afectar'}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsConfigModalOpen(true)}
              title="Configurar Opciones y Catálogos de Almacén"
              className="p-1.5 rounded-xl bg-[#1E222B]/10 hover:bg-[#1E222B]/20 text-rose-200 hover:text-white transition-colors cursor-pointer"
            >
              <Settings size={18} />
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-[#1E222B]/10 hover:bg-[#1E222B]/20 text-white transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* ALERTA DE GOBERNANZA */}
        <div className="bg-amber-50   p-3 flex items-start gap-2.5 text-xs text-amber-900 shrink-0">
          <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold">Regla de Aprobación de Gerencia:</strong>
            <p className="text-[11px] mt-0.5 text-amber-800">
              Esta solicitud se registrará en estado <strong>PENDIENTE DE APROBACIÓN POR GERENCIA</strong> y afectará contablemente al Centro de Costos seleccionado. Las existencias físicas no serán descontadas hasta la aprobación formal de la Dirección.
            </p>
          </div>
        </div>

        {/* FORMULARIO */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs text-[#F8FAFC]">

          {/* Selector de Producto de Inventario */}
          <div>
            <label className="block text-xs font-bold text-[#94A3B8] mb-1">
              Producto o Material de Inventario: <span className="text-rose-500">*</span>
            </label>
            <CreatableSelect
              options={products.map((p) => ({
                id: p.id,
                name: `${p.name} (${p.sku}) — Stock: ${p.realStock || 0} ${p.unit || 'UND'}`,
                code: p.sku,
              }))}
              value={activeProduct ? `${activeProduct.name} (${activeProduct.sku}) — Stock: ${activeProduct.realStock || 0} ${activeProduct.unit || 'UND'}` : ''}
              onChange={(val) => {
                const found = products.find((p) => p.id === val || p.sku === val || `${p.name} (${p.sku}) — Stock: ${p.realStock || 0} ${p.unit || 'UND'}` === val);
                if (found) {
                  setSelectedProductId(found.id);
                } else {
                  setSelectedProductId(val);
                }
              }}
              placeholder="Buscar por nombre, código o SKU..."
              disabled={Boolean(initialProduct && tramo)}
            />
          </div>
          
          {/* Tramo Físico si aplica */}
          {tramo && (
            <div className="p-3 bg-[#161920]   rounded-xl">
              <span className="text-[11px] font-bold text-gray-500 uppercase block">Tramo Físico Identificado:</span>
              <div className="flex items-center justify-between mt-1">
                <span className="font-mono font-bold text-[#F8FAFC] text-sm">{tramo.idTramo}</span>
                <span className="font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded  ">
                  {tramo.longitudMetros} metros (Carrete: {tramo.carreteNumero || 'S/N'})
                </span>
              </div>
            </div>
          )}

          {/* Motivo de la baja */}
          <div>
            <label className="block text-xs font-bold text-[#94A3B8] mb-1">
              Motivo Técnico de la Baja:
            </label>
            <CreatableSelect
              options={[
                { id: 'RETAZO_INUTILIZABLE', name: 'Retazo Inutilizable (Cables STC cortados no empalmables)' },
                { id: 'DAÑO_MONTAÑA', name: 'Daño en Operación de Montaña / Tracción Mecánica' },
                { id: 'CADUCIDAD_QUIMICO', name: 'Caducidad de Químico END / Lubricante (Vencimiento FEFO)' },
                { id: 'OBSOLESCENCIA', name: 'Obsolescencia Técnica / Cambio de Norma' },
                { id: 'DESGASTE_NORMAL', name: 'Desgaste Excesivo Fuera de Tolerancia Técnica' },
                ...catalogScrapReasons.map((r) => ({ id: r.code || r.id, name: r.name })),
              ]}
              value={motivo}
              onChange={(val) => setMotivo(val as InventoryWriteOffReason)}
              placeholder="Seleccionar o buscar motivo técnico..."
            />
          </div>

          {/* Destino Final del Material */}
          <div>
            <label className="block text-xs font-bold text-[#94A3B8] mb-1">
              Destino / Tratamiento del Material:
            </label>
            <CreatableSelect
              options={[
                { id: 'BAJA_DEFINITIVA', name: 'Baja Definitiva (Disposición Final / Merma / Chatarra)' },
                { id: 'REASIGNAR_ESLINGAS_IZAJE', name: 'Reasignar como Eslingas / Estrobos de Izaje (Reutilización en Obra de Teleféricos)' },
              ]}
              value={destinacion}
              onChange={(val) => setDestinacion(val as any)}
              placeholder="Seleccionar destino del material..."
            />
            {destinacion === 'REASIGNAR_ESLINGAS_IZAJE' && (
              <p className="text-[10px] text-emerald-700 mt-1 font-semibold">
                ✓ Aprovechamiento técnico: El cable será reclasificado para confección de estrobos de izaje bajo norma ASME B30.9 para montajes electromecánicos.
              </p>
            )}
          </div>

          {/* Cantidad y Unidad */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#94A3B8] mb-1">
                Cantidad a Dar de Baja:
              </label>
                <input
                type="number"
                min="0.01"
                max={products.find((p) => p.id === selectedProductId)?.availableStock ?? undefined}
                step="any"
                value={cantidad || ''}
                placeholder="0"
                onChange={(e) => {
                  const val = parseFloat(e.target.value) || 0;
                  const maxStock = products.find((p) => p.id === selectedProductId)?.availableStock ?? Infinity;
                  setCantidad(val > maxStock ? maxStock : val);
                }}
                className="w-full p-2.5   rounded-xl font-bold bg-[#1E222B] focus:outline-hidden focus:ring-2 focus:ring-[#00668F]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#94A3B8] mb-1">
                Unidad de Medida:
              </label>
              <input
                type="text"
                value={tramo ? 'metros' : (activeProduct?.unit || 'UND')}
                readOnly
                className="w-full p-2.5   bg-gray-100 rounded-xl font-mono font-bold text-gray-600 cursor-not-allowed"
              />
            </div>
          </div>

          {/* Centro de Costos / Proyecto (Regla 1 Proyecto = 1 Centro de Costos) */}
          <div>
            <CreatableSelect
              label="Centro de Costos Afectado (Proyecto Inteckno)"
              required
              value={projects.find((p) => p.id === selectedProjectId)?.name ? `${projects.find((p) => p.id === selectedProjectId)?.code} — ${projects.find((p) => p.id === selectedProjectId)?.name}` : selectedProjectId}
              onChange={(val) => {
                const match = projects.find((p) => `${p.code} — ${p.name}`.toLowerCase() === val.toLowerCase() || p.id === val);
                if (match) setSelectedProjectId(match.id);
              }}
              options={projects.map((proj) => ({
                id: proj.id,
                name: `${proj.code} — ${proj.name}`,
                code: proj.costCenter,
              }))}
              placeholder="Buscar o seleccionar proyecto..."
              inputClassName="bg-[#1E222B] "
            />
            <span className="text-[10px] text-gray-500 mt-1 block">
              Código de imputación contable: <strong>{projectCode}</strong>
            </span>
          </div>

          {/* Ítem Contractual / Carpeta del Proyecto */}
          {selectedProj && availableProjectItems.length > 0 && (
            <div>
              <label className="block text-xs font-bold text-[#94A3B8] mb-1">
                Ítem Contractual / Carpeta de Imputación *
              </label>
              <CreatableSelect
                value={selectedItemCode ? (availableProjectItems.find((i) => i.code === selectedItemCode)?.name || selectedItemCode) : ''}
                onChange={(val) => {
                  const match = availableProjectItems.find((i) => i.id === val || i.name === val || i.code === val);
                  setSelectedItemCode(match ? match.code : val);
                }}
                options={availableProjectItems}
                placeholder="Seleccionar Ítem del proyecto (ej: ITEM 01)..."
                inputClassName="bg-[#1E222B] "
              />
            </div>
          )}

          {/* Impacto Económico */}
          <div className="p-3 bg-emerald-50/60   rounded-xl flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold text-emerald-800 uppercase block">Impacto en Pérdida / Merma:</span>
              <span className="text-[10px] text-emerald-700">Calculado a costo unitario promedio ponderado</span>
            </div>
            <div className="text-right">
              <span className="text-base font-black text-emerald-900 block font-mono">
                {formatCOP(valorTotalCOP)}
              </span>
            </div>
          </div>

          {/* Justificación Detallada */}
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Justificación Técnica Detallada:
            </label>
            <textarea
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              rows={3}
              placeholder="Explica la causa técnica (ej. tramo final de carrete no empalmable según norma UNE EN 12927, producto con fecha vencida en inspección mensual HSEQ, etc.)..."
              className="w-full p-2.5 rounded-xl text-xs bg-[#262B38] text-white outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">
              Evidencia Fotográfica o Acta PDF (Opcional)
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-xs font-bold cursor-pointer">
                <span>{pendingFile ? `Listo para subir: ${pendingFile.name}` : 'Seleccionar PDF / Foto'}</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setPendingFile(f);
                  }}
                />
              </label>
              {pendingFile && (
                <button
                  type="button"
                  onClick={() => setPendingFile(null)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-xs font-bold cursor-pointer"
                >
                  Quitar
                </button>
              )}
            </div>
          </div>

          {/* PIE DE FORMULARIO */}
          <div className="pt-3   flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-[#94A3B8] text-xs font-bold transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm disabled:opacity-50"
            >
              <Scissors size={14} />
              {isSubmitting ? 'Registrando...' : 'Enviar a Aprobación de Gerencia'}
            </button>
          </div>

        </form>

      </div>

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="almacen"
        moduleTitle="Catálogos y Opciones de Almacén"
      />
    </div>
  );
};
