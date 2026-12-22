import React, { useState, useEffect } from 'react';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  X,
  FileText,
  Building,
  RotateCcw,
} from 'lucide-react';
import { PurchaseOrder, PurchaseOrderItem } from '../../../types';
import { useErp } from '../../../core/storage/erpStore';
import { validateThreeWayMatch } from '../../../core/services/inventoryCostEngine';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import {
  WarehouseReceiptItemsList,
  ReceiptItemState as ItemReceiptState,
  ReceiptItemStatus as ItemStatusType,
} from './WarehouseReceiptItemsList';

interface WarehouseReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  purchaseOrders?: PurchaseOrder[];
  initialPoId?: string;
  onApplyReceipt?: (orderId: string, itemReceipts: { sku: string; receivedQty: number; notes?: string }[]) => { success: boolean; error?: string };
}

export const WarehouseReceiptModal: React.FC<WarehouseReceiptModalProps> = ({
  isOpen,
  onClose,
  purchaseOrders: propPOs,
  initialPoId,
  onApplyReceipt,
}) => {
  const erpStore = useErp();

  const safePOs: PurchaseOrder[] = Array.isArray(propPOs)
    ? propPOs
    : Array.isArray(erpStore.purchaseOrders)
    ? erpStore.purchaseOrders
    : [];

  // Filtrar órdenes que tienen saldo pendiente por ingresar (o aprobadas/en camino)
  const pendingPOs = safePOs.filter(
    (po) => po && po.status !== 'rejected' && po.status !== 'draft'
  );

  const [selectedPOId, setSelectedPOId] = useState<string>(initialPoId || pendingPOs[0]?.id || '');

  useEffect(() => {
    if (initialPoId && safePOs.some((p) => p.id === initialPoId)) {
      setSelectedPOId(initialPoId);
    }
  }, [initialPoId, safePOs]);
  const selectedPO = safePOs.find((p) => p.id === selectedPOId) || pendingPOs[0] || null;

  // Estado de cada ítem en la recepción
  const [itemsState, setItemsState] = useState<Record<string, ItemReceiptState>>({});
  const [generalReceiptNotes, setGeneralReceiptNotes] = useState<string>('');
  const [remissionNumber, setRemissionNumber] = useState<string>('');
  const [targetWarehouse, setTargetWarehouse] = useState<string>('Almacén Central Medellín (Sede Poblado)');
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [invoiceTotalCOP, setInvoiceTotalCOP] = useState<number>(0);
  const [attachmentName, setAttachmentName] = useState<string>('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string>('');

  // Control de bloqueo de salida si hay cambios sin guardar
  const [showExitWarning, setShowExitWarning] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  // Blindaje Poka-Yoke: Foto obligatoria de la pieza y remisión firmada
  const [receiptPhotoAttached, setReceiptPhotoAttached] = useState<boolean>(false);
  const [signedRemissionAttached, setSignedRemissionAttached] = useState<boolean>(false);

  // Inicializar ítems al seleccionar orden
  useEffect(() => {
    if (selectedPO && selectedPO.items) {
      const initial: Record<string, ItemReceiptState> = {};
      selectedPO.items.forEach((it) => {
        const ordered = it.orderedQty !== undefined ? it.orderedQty : (it.qty || 0);
        const alreadyReceived = it.receivedQty || 0;
        const pending = Math.max(0, ordered - alreadyReceived);
        
        initial[it.sku] = {
          qtyEntering: pending, // Por defecto sugiere recibir el saldo pendiente
          status: pending === 0 ? 'complete' : 'complete',
          notes: '',
        };
      });
      setItemsState(initial);
      setHasUnsavedChanges(false);
    }
  }, [selectedPOId]);

  if (!isOpen) return null;

  const updateItemQty = (sku: string, qty: number, pendingMax: number) => {
    setHasUnsavedChanges(true);
    setItemsState((prev) => {
      const current = prev[sku] || { qtyEntering: 0, status: 'complete', notes: '' };
      const safeQty = Math.max(0, qty);
      let autoStatus: ItemStatusType = current.status;

      if (safeQty < pendingMax) {
        autoStatus = 'partial';
      } else if (safeQty === pendingMax) {
        autoStatus = 'complete';
      }

      return {
        ...prev,
        [sku]: {
          ...current,
          qtyEntering: safeQty,
          status: autoStatus,
        },
      };
    });
  };

  const updateItemStatus = (sku: string, status: ItemStatusType) => {
    setHasUnsavedChanges(true);
    setItemsState((prev) => ({
      ...prev,
      [sku]: {
        ...prev[sku],
        status,
      },
    }));
  };

  const updateItemNotes = (sku: string, notes: string) => {
    setHasUnsavedChanges(true);
    setItemsState((prev) => ({
      ...prev,
      [sku]: {
        ...prev[sku],
        notes,
      },
    }));
  };

  const handleReceiveAll = () => {
    if (!selectedPO) return;
    setHasUnsavedChanges(true);
    const updated: Record<string, ItemReceiptState> = {};
    selectedPO.items.forEach((it) => {
      const ordered = it.orderedQty !== undefined ? it.orderedQty : (it.qty || 0);
      const alreadyReceived = it.receivedQty || 0;
      const pending = Math.max(0, ordered - alreadyReceived);
      updated[it.sku] = {
        qtyEntering: pending,
        status: 'complete',
        notes: '',
      };
    });
    setItemsState(updated);
  };

  const handleAttemptClose = () => {
    if (hasUnsavedChanges) {
      setShowExitWarning(true);
    } else {
      onClose();
    }
  };

  const handleConfirmExit = () => {
    setShowExitWarning(false);
    setHasUnsavedChanges(false);
    onClose();
  };

  const handleSaveReceipt = (e: React.FormEvent, dispatchToProjectAfter = false) => {
    e.preventDefault();
    if (!selectedPO) return;

    // Validar que si hay parcial o error, exista especificación
    for (const it of selectedPO.items) {
      const state = itemsState[it.sku];
      if (!state) continue;
      if ((state.status === 'partial' || state.status === 'error') && !state.notes.trim()) {
        erpStore.notify('warning', 'Novedad requerida', `Debes especificar la novedad u observación para el ítem "${it.name}" (Referencia: ${it.sku})`);
        return;
      }
    }

    if (!remissionNumber.trim()) {
      erpStore.notify('warning', 'Remisión Requerida', 'Debes ingresar el número de remisión o guía física del proveedor.');
      return;
    }

    // Blindaje Poka-Yoke: Foto obligatoria de la pieza y remisión firmada
    const isCriticalOrMajor = selectedPO.qualityCertificateRequired || (selectedPO.totalAmountCOP || 0) > 2000000;
    if (isCriticalOrMajor && (!receiptPhotoAttached || !signedRemissionAttached) && !attachmentDataUrl) {
      erpStore.notify('urgent', 'Blindaje Poka-Yoke', 'Para repuestos críticos de teleférico o compras superiores a $2.000.000 COP, es OBLIGATORIO adjuntar o confirmar la fotografía física de la pieza y la remisión física firmada.');
      return;
    }

    const receiptsPayload = selectedPO.items.map((it) => {
      const state = itemsState[it.sku] || { qtyEntering: 0, status: 'complete', notes: '' };
      return {
        sku: it.sku,
        receivedQty: Number(state.qtyEntering) || 0,
        notes: state.notes ? `${state.notes} [Ubicación: ${targetWarehouse}]` : `Ingreso a: ${targetWarehouse}`,
      };
    });

    const threeWay = validateThreeWayMatch({
      po: selectedPO,
      itemReceipts: receiptsPayload,
      invoiceNumber,
      invoiceTotalCOP,
    });
    if (!threeWay.matched) {
      erpStore.notify('urgent', 'Bloqueo 3-Way Match (OC vs. Remisión vs. Factura)', threeWay.reason || 'Discrepancia en cruce de 3 vías.');
      return;
    }

    const hasIssue = selectedPO.items.some((it) => itemsState[it.sku]?.status === 'error');
    const receiptMetadata = {
      date: new Date().toISOString().split('T')[0],
      warehouseCode: targetWarehouse,
      guideNumber: remissionNumber.trim(),
      receivedBy: erpStore.currentUser?.name || 'Almacenista',
      qualityStatus: (hasIssue ? 'Con Novedad / Dañado' : 'Conforme') as 'Conforme' | 'Con Novedad / Dañado',
      notes: generalReceiptNotes.trim() || undefined,
      invoiceNumber: invoiceNumber.trim(),
      invoiceTotalCOP: Number(invoiceTotalCOP) || 0,
      attachmentName: attachmentName || undefined,
      attachmentDataUrl: attachmentDataUrl || undefined,
    };

    if (onApplyReceipt) {
      onApplyReceipt(selectedPO.id, receiptsPayload);
    } else if (erpStore.receivePurchaseOrderPartial) {
      erpStore.receivePurchaseOrderPartial(selectedPO.id, receiptsPayload, receiptMetadata);
    }

    setHasUnsavedChanges(false);
    onClose();

    if (dispatchToProjectAfter && selectedPO.projectId) {
      erpStore.navigateWithContext('inventario', 'create_dispatch_from_po', {
        po: selectedPO,
        receiptsPayload,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
      <div className="bg-[#1E222B] w-full max-w-4xl rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Cabecera Sólida Corporativa Inteckno */}
        <div className="p-4 bg-[#003650] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#1E222B]/10 text-white">
              <Package size={20} />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">Registro de Ingreso a Almacén / Recepción de Mercancía</h3>
              <p className="text-xs text-slate-300">
                Verifica ítem por ítem lo que el proveedor entregó físicamente. Si no llegó completo, especifica la novedad.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAttemptClose}
            className="p-1.5 rounded-xl bg-[#1E222B]/10 hover:bg-[#1E222B]/20 text-white transition-colors cursor-pointer"
            title="Cerrar modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSaveReceipt} className="flex flex-col flex-1 min-h-0 overflow-hidden text-xs">
          
          <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
            
            {/* Selección de la Orden de Compra & Datos del Proveedor */}
            <div className="p-4 rounded-xl bg-[#161920]   space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="font-bold text-[#F8FAFC] block mb-1">
                    Seleccionar Orden de Compra Pendiente de Ingreso
                  </label>
                  <CreatableSelect
                    options={pendingPOs.length === 0 ? [] : pendingPOs.map((po) => ({
                      id: po.id,
                      name: `${po.orderNumber} — Proveedor: ${po.supplierName} (${po.projectCode ? `Proyecto: ${po.projectCode}` : 'Gasto General'}) — Estado: ${po.status.toUpperCase()}`,
                      code: po.orderNumber
                    }))}
                    value={selectedPOId}
                    onChange={(val) => setSelectedPOId(val)}
                    placeholder="Buscar y seleccionar orden de compra..."
                  />
                </div>

                <div>
                  <label className="font-bold text-[#F8FAFC] block mb-1">
                    Sede / Bodega de Ingreso
                  </label>
                  <CreatableSelect
                    options={[
                      { id: 'Almacén Central Medellín (Sede Poblado)', name: 'Almacén Central Medellín (Sede Poblado)' },
                      { id: 'Taller Central Guayabal (Banco de Ensayos & Maquinado)', name: 'Taller Central Guayabal (Banco de Ensayos)' },
                      { id: 'Bodega de Campo Metro de Medellín (Patios Bello / Línea K)', name: 'Bodega Metro Medellín (Patios Bello Línea K)' },
                      { id: 'Bodega Internacional Mi Teleférico La Paz (Bolivia)', name: 'Bodega Internacional La Paz (Bolivia)' },
                      { id: 'Bodega Internacional Inteckno RD (Santo Domingo)', name: 'Bodega Internacional Rep. Dominicana' },
                      { id: 'Contenedor Móvil de Obra (Sistemas de Cable)', name: 'Contenedor Móvil de Obra' },
                    ]}
                    value={targetWarehouse}
                    onChange={(val) => {
                      setTargetWarehouse(val);
                      setHasUnsavedChanges(true);
                    }}
                    allowCustomText={true}
                    placeholder="Seleccionar o escribir bodega..."
                  />
                </div>

                <div>
                  <label className="font-bold text-[#F8FAFC] block mb-1">
                    N° Remisión / Factura
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: REM-88421"
                    value={remissionNumber}
                    onChange={(e) => {
                      setRemissionNumber(e.target.value);
                      setHasUnsavedChanges(true);
                    }}
                    className="w-full h-10 px-3 rounded-xl   bg-[#1E222B] font-medium text-[#F8FAFC] text-xs focus:outline-hidden focus:-[#003650]"
                  />
                </div>
              </div>

              {selectedPO && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 -t  text-[11px] text-[#94A3B8]">
                  <div>
                    <span>Proveedor: </span>
                    <strong className="text-[#F8FAFC]">{selectedPO.supplierName}</strong>
                    <span className="mx-2">•</span>
                    <span>Destino: </span>
                    <strong className="text-[#F8FAFC]">{selectedPO.projectCode || 'Operaciones / Administración'}</strong>
                  </div>
                  <button
                    type="button"
                    onClick={handleReceiveAll}
                    className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold hover:bg-emerald-100  -emerald-200 transition-colors cursor-pointer"
                  >
                    ✓ Marcar Todo como Recibido 100%
                  </button>
                </div>
              )}
            </div>

            {/* Listado de Ítems de la Orden de Compra */}
            <WarehouseReceiptItemsList
              selectedPO={selectedPO}
              itemsState={itemsState}
              onUpdateQty={updateItemQty}
              onUpdateStatus={updateItemStatus}
              onUpdateNotes={updateItemNotes}
            />

            {/* BLINDAJE POKA-YOKE: RECEPCIÓN CON FOTO OBLIGATORIA Y REMISIÓN FIRMADA */}
            {selectedPO && (
              <div className="p-3.5 rounded-xl  -indigo-200 bg-indigo-50/40 space-y-2 text-xs">
                <div className="font-bold text-indigo-950 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 size={15} className="text-indigo-600" /> Control Poka-Yoke de Almacén: Verificación Física
                  </span>
                  {(selectedPO.qualityCertificateRequired || (selectedPO.totalAmountCOP || 0) > 2000000) && (
                    <span className="text-[10px] font-black px-2 py-0.5 rounded bg-rose-100 text-rose-800 uppercase tracking-wide">
                      Obligatorio por Repuesto Crítico / Monto Mayor
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="font-bold text-[#F8FAFC] block mb-1">N° Factura del Proveedor (3-Way Match) *</label>
                    <input
                      type="text"
                      value={invoiceNumber}
                      onChange={(e) => {
                        setInvoiceNumber(e.target.value);
                        setHasUnsavedChanges(true);
                      }}
                      placeholder="Ej: FE-10452"
                      className="w-full h-9 px-3 rounded-lg   bg-[#1E222B] text-xs font-mono text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#F8FAFC] block mb-1">Valor Total Factura (COP) *</label>
                    <input
                      type="number"
                      min={0}
                      value={invoiceTotalCOP || ''}
                      onChange={(e) => {
                        setInvoiceTotalCOP(Number(e.target.value) || 0);
                        setHasUnsavedChanges(true);
                      }}
                      placeholder="0"
                      className="w-full h-9 px-3 rounded-lg   bg-[#1E222B] text-xs font-mono text-[#F8FAFC]"
                    />
                  </div>
                </div>

                <div className="pt-1">
                  <label className="font-bold text-[#F8FAFC] block mb-1">Adjuntar Soporte Real (Remisión Firmada / Foto / Factura)</label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      if (!selectedPO?.id) {
                        erpStore.notify('urgent', 'Orden de Compra requerida', 'Selecciona una Orden de Compra antes de adjuntar el soporte.');
                        return;
                      }
                      try {
                        const res = await uploadInventoryDocument(`recepciones/${selectedPO.id}`, file);
                        if (!res?.urlArchivo) throw new Error('No se obtuvo URL de descarga desde Storage.');
                        setAttachmentName(file.name);
                        setAttachmentDataUrl(res.urlArchivo);
                        setReceiptPhotoAttached(true);
                        setSignedRemissionAttached(true);
                        setHasUnsavedChanges(true);
                      } catch (err: any) {
                        erpStore.notify('urgent', 'Error al subir archivo', err?.message || 'No se pudo subir el soporte a Storage.');
                      }
                    }}
                    className="w-full text-xs text-[#94A3B8] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:-0 file:bg-[#003650] file:text-white file:font-bold file:cursor-pointer"
                  />
                  {attachmentName && (
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[11px] font-bold text-emerald-700">
                        Adjunto cargado: {attachmentName}
                      </span>
                      {attachmentDataUrl && (
                        <a
                          href={attachmentDataUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-bold text-sky-400 hover:underline"
                        >
                          Abrir archivo
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <label className="flex items-center gap-2 p-2.5 rounded-lg bg-[#1E222B]   cursor-pointer hover:bg-[#161920]">
                    <input
                      type="checkbox"
                      checked={receiptPhotoAttached}
                      onChange={(e) => setReceiptPhotoAttached(e.target.checked)}
                      className="rounded text-[#00668F] cursor-pointer"
                    />
                    <div>
                      <span className="font-bold text-[#F8FAFC] block text-xs">1. Foto Física de la Pieza Recibida</span>
                      <span className="text-[10px] text-[#94A3B8]">Inspección visual de estado y sin golpes</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-lg bg-[#1E222B]   cursor-pointer hover:bg-[#161920]">
                    <input
                      type="checkbox"
                      checked={signedRemissionAttached}
                      onChange={(e) => setSignedRemissionAttached(e.target.checked)}
                      className="rounded text-[#00668F] cursor-pointer"
                    />
                    <div>
                      <span className="font-bold text-[#F8FAFC] block text-xs">2. Remisión Física Firmada por Almacén</span>
                      <span className="text-[10px] text-[#94A3B8]">Soporte físico con firma del transportador</span>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* Observaciones Generales del Acta de Recepción */}
            <div>
              <label className="font-bold text-[#F8FAFC] block mb-1">
                Observaciones Generales de la Remisión / Acta de Almacén
              </label>
              <textarea
                rows={2}
                value={generalReceiptNotes}
                onChange={(e) => {
                  setGeneralReceiptNotes(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                placeholder="Indica el estado del transportador, empaques, sello de seguridad..."
                className="w-full p-2.5 rounded-xl   text-[#F8FAFC] text-xs focus:outline-hidden focus:-[#003650]"
              />
            </div>

          </div>

          {/* Pie de Acciones */}
          <div className="p-4 bg-[#161920] -t  flex items-center justify-between gap-3 shrink-0">
            <span className="text-[11px] text-[#94A3B8] hidden sm:inline">
              Al confirmar, el inventario se actualizará en tiempo real y quedará trazabilidad inmutable.
            </span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handleAttemptClose}
                className="px-4 py-2 rounded-xl text-[#94A3B8] hover:bg-slate-200 font-bold cursor-pointer text-xs"
              >
                Cancelar
              </button>
              {selectedPO?.projectId && (
                <button
                  type="button"
                  onClick={(e) => handleSaveReceipt(e, true)}
                  className="px-4 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs text-xs"
                  title="Ingresar la mercancía a bodega y abrir inmediatamente la Remisión de Despacho hacia el Proyecto"
                >
                  <Building size={15} />
                  <span>Ingresar y Remisionar a Obra ({selectedPO.projectCode || 'Proyecto'})</span>
                </button>
              )}
              <button
                type="submit"
                disabled={!selectedPO}
                className="px-5 py-2.5 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 text-xs"
              >
                <CheckCircle2 size={15} />
                <span>Registrar Ingreso a Almacén</span>
              </button>
            </div>
          </div>

        </form>

      </div>

      {/* MODAL BLOQUEANTE DE ADVERTENCIA DE SALIDA */}
      {showExitWarning && (
        <div className="fixed inset-0 z-[99999] bg-black/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-[#1E222B] rounded-2xl p-5 max-w-md w-full shadow-2xl  -rose-200 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="p-2.5 rounded-xl bg-rose-50  -rose-200">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h4 className="font-bold text-sm text-[#F8FAFC]">¿Deseas salir sin registrar el ingreso?</h4>
                <p className="text-xs text-[#94A3B8]">Hay datos de recepción de mercancía en curso.</p>
              </div>
            </div>

            <p className="text-xs text-[#94A3B8] bg-[#161920] p-3 rounded-xl  ">
              Si cierras ahora, las cantidades ingresadas físicamente no quedarán asentadas en el inventario ni en la orden de compra.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowExitWarning(false)}
                className="px-4 py-2 rounded-xl bg-[#003650] text-white font-bold text-xs cursor-pointer"
              >
                Continuar Registrando
              </button>
              <button
                type="button"
                onClick={handleConfirmExit}
                className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs  -rose-200 cursor-pointer"
              >
                Descartar y Salir
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
