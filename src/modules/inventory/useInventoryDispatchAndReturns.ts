import React, { useState, useMemo, useEffect } from 'react';
import { Product, EquipmentTool, DispatchRemission, RemissionItem, Project } from '../../types';
import { getStoredTRM } from '../../core/services/trmService';
import { uploadInventoryDocument } from '../../core/services/bloqueB2Repositories';

interface UseInventoryDispatchAndReturnsParams {
  projects: Project[];
  products: Product[];
  equipment: EquipmentTool[];
  remissions: DispatchRemission[];
  users: any[];
  collaboratorsList: Array<{ id: string; name: string; role: string }>;
  metrologyCalibrations: Array<{
    id: string;
    name?: string;
    serial?: string;
    validUntil?: string;
    asFoundStatus?: string;
  }>;
  currentTRM: number;
  navigationContext: any;
  clearNavigationContext: () => void;
  setActiveTab: (tab: any) => void;
  setSearchQuery: (q: string) => void;
  setPreselectedPoIdForReceipt: (id: string) => void;
  setIsWarehouseReceiptModalOpen: (v: boolean) => void;
  createDispatchRemission: (rem: any) => void;
  processReturnRemission: (id: string, items: any[], notes: string, date: string, sig: any) => void;
  notify: (type: 'urgent' | 'warning' | 'info' | 'success', title: string, message: string) => void;
}

export function useInventoryDispatchAndReturns({
  projects,
  products,
  equipment,
  remissions,
  users,
  collaboratorsList,
  metrologyCalibrations,
  currentTRM,
  navigationContext,
  clearNavigationContext,
  setActiveTab,
  setSearchQuery,
  setPreselectedPoIdForReceipt,
  setIsWarehouseReceiptModalOpen,
  createDispatchRemission,
  processReturnRemission,
  notify,
}: UseInventoryDispatchAndReturnsParams) {
  const [returnReason, setReturnReason] = useState<string>('');
  const [detailModalProduct, setDetailModalProduct] = useState<any | null>(null);
  const [dispatchCategory, setDispatchCategory] = useState<'herramienta' | 'consumible' | 'mixta'>('mixta');
  const [dispatchProjectId, setDispatchProjectId] = useState('');
  const [dispatchItemCode, setDispatchItemCode] = useState<string>('');

  const availableDispatchProjectItems = useMemo(() => {
    const proj = projects.find((p) => p.id === dispatchProjectId);
    if (!proj) return [];
    const items = (((proj as any)?.projectItems || (proj as any)?.items || []) as any[]);
    const formatted = items.map((it: any) => ({
      id: it.code,
      name: `${it.code} — ${it.name}`,
      code: it.code,
    }));
    return [
      ...formatted,
      { id: 'INDIRECTO', name: '[ Costo Indirecto / Soporte General ]', code: 'INDIRECTO' },
    ];
  }, [projects, dispatchProjectId]);

  useEffect(() => {
    if (availableDispatchProjectItems.length > 0) {
      if (!availableDispatchProjectItems.some((i) => i.id === dispatchItemCode)) {
        setDispatchItemCode(availableDispatchProjectItems[0]?.id || '');
      }
    } else {
      setDispatchItemCode('');
    }
  }, [dispatchProjectId, availableDispatchProjectItems]);

  const [dispatchTechId, setDispatchTechId] = useState('');
  const [departureDate, setDepartureDate] = useState(new Date().toISOString().split('T')[0]);
  const [expectedReturnDate, setExpectedReturnDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
  );
  const [dispatchNotes, setDispatchNotes] = useState('');
  const [dispatchItems, setDispatchItems] = useState<RemissionItem[]>([]);
  const [dispatchPendingFile, setDispatchPendingFile] = useState<File | null>(null);

  useEffect(() => {
    if (
      navigationContext &&
      (navigationContext.targetModule === 'inventario' ||
        navigationContext.targetModule === 'almacen' ||
        navigationContext.targetModule === 'bodega')
    ) {
      if (navigationContext.action === 'open_po_receipt') {
        setActiveTab('unified');
        if (navigationContext.data?.poId) {
          setPreselectedPoIdForReceipt(navigationContext.data.poId);
        }
        setIsWarehouseReceiptModalOpen(true);
        clearNavigationContext();
      } else if (navigationContext.action === 'create_dispatch') {
        setActiveTab('dispatch');
        clearNavigationContext();
      } else if (navigationContext.action === 'create_dispatch_from_req') {
        setActiveTab('dispatch');
        const req = navigationContext.data?.requisition;
        if (req) {
          if (req.projectId) setDispatchProjectId(req.projectId);
          if (req.itemCode) setDispatchItemCode(req.itemCode);
          if (req.requesterId) setDispatchTechId(req.requesterId);
          setDispatchNotes(`Despacho originado desde Requisición ${req.requisitionNumber}${req.notes ? ` — ${req.notes}` : ''}`);
          const prefilled = (req.items || [])
            .map((it: any, idx: number) => {
              const prod = products.find(
                (p) =>
                  (it.productId && p.id === it.productId) ||
                  (it.productSku && p.sku.toLowerCase() === it.productSku.trim().toLowerCase()) ||
                  (it.productName && p.name.toLowerCase() === it.productName.trim().toLowerCase())
              );
              const qtyToDispatch = Number(it.qtyFromStock) || Number(it.qtyRequested) || 0;
              if (!prod || qtyToDispatch <= 0) return null;
              const cop = prod.costPriceCOP || Math.round((prod.costPriceUSD || 0) * (currentTRM || getStoredTRM()));
              const usd = prod.costPriceUSD || Number((cop / (currentTRM || getStoredTRM())).toFixed(2));
              return {
                id: `disp-req-${idx}-${Date.now()}`,
                productId: prod.id,
                sku: prod.sku,
                name: prod.name,
                unit: prod.unit || it.unit || 'unid',
                category: prod.category || 'Repuestos y Componentes',
                qtyDispatched: Math.min(qtyToDispatch, Math.max(1, prod.availableStock || qtyToDispatch)),
                qtyReturned: 0,
                qtyConsumed: 0,
                condition: 'bueno',
                notes: '',
                unitCostUSD: usd,
                unitCostCOP: cop,
                suggestedUnitCostCOP: cop,
                approvedCostCOP: cop,
              };
            })
            .filter(Boolean) as RemissionItem[];
          if (prefilled.length > 0) {
            setDispatchItems(prefilled);
            notify('info', 'Remisión Prellenada desde SOLPED', `Se cargaron ${prefilled.length} ítems disponibles en stock para despachar a obra.`);
          }
        }
        clearNavigationContext();
      } else if (navigationContext.action === 'create_dispatch_from_po') {
        setActiveTab('dispatch');
        const po = navigationContext.data?.po;
        const receiptsPayload = navigationContext.data?.receiptsPayload || [];
        if (po) {
          if (po.projectId) setDispatchProjectId(po.projectId);
          if (po.itemCode) setDispatchItemCode(po.itemCode);
          setDispatchNotes(`Despacho directo tras recepción de Orden de Compra ${po.orderNumber}`);
          const prefilled = (po.items || [])
            .map((it: any, idx: number) => {
              const prod = products.find(
                (p) =>
                  (it.productId && p.id === it.productId) ||
                  (it.sku && p.sku.toLowerCase() === it.sku.trim().toLowerCase())
              );
              const receiptMatch = receiptsPayload.find((r: any) => r.sku === it.sku);
              const qtyEntered = receiptMatch ? Number(receiptMatch.receivedQty) : (Number(it.orderedQty) || Number(it.qty) || 0);
              if (qtyEntered <= 0) return null;
              const cop = it.unitPriceCOP || prod?.costPriceCOP || 0;
              const usd = it.unitPriceUSD || prod?.costPriceUSD || Number((cop / (currentTRM || getStoredTRM())).toFixed(2));
              return {
                id: `disp-po-${idx}-${Date.now()}`,
                productId: prod?.id || it.productId || `PROD-${it.sku}`,
                sku: prod?.sku || it.sku,
                name: prod?.name || it.name,
                unit: prod?.unit || it.unit || 'unid',
                category: prod?.category || 'Repuestos y Componentes',
                qtyDispatched: qtyEntered,
                qtyReturned: 0,
                qtyConsumed: 0,
                condition: 'bueno',
                notes: '',
                unitCostUSD: usd,
                unitCostCOP: cop,
                suggestedUnitCostCOP: cop,
                approvedCostCOP: cop,
              };
            })
            .filter(Boolean) as RemissionItem[];
          if (prefilled.length > 0) {
            setDispatchItems(prefilled);
            notify('info', 'Remisión Prellenada desde OC Recibida', `Verifica las cantidades y firma la salida hacia el proyecto ${po.projectCode || ''}.`);
          }
        }
        clearNavigationContext();
      } else if (navigationContext.action === 'create_return') {
        setActiveTab('return');
        clearNavigationContext();
      } else if (navigationContext.action === 'barcode') {
        setActiveTab('barcode');
        clearNavigationContext();
      } else if (navigationContext.action === 'view_product') {
        setActiveTab('unified');
        if (navigationContext.data?.sku || navigationContext.data?.query) {
          setSearchQuery(navigationContext.data.sku || navigationContext.data.query);
        }
        clearNavigationContext();
      }
    }
  }, [navigationContext, clearNavigationContext, products, currentTRM]);

  const [selectedReturnRemissionId, setSelectedReturnRemissionId] = useState<string>(
    remissions.find((r) => r.status === 'en_campo' || r.status === 'retornado_parcial')?.id || ''
  );
  const [returnReceiverUserId, setReturnReceiverUserId] = useState<string>(
    users.find((u) => u.role === 'almacenista')?.id || users[0]?.id || ''
  );
  const [returnNotes, setReturnNotes] = useState('');
  const [returnItemsState, setReturnItemsState] = useState<{
    [itemId: string]: { qtyReturned: number; condition: RemissionItem['condition']; notes: string };
  }>({});

  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [signatureData, setSignatureData] = useState<{
    signatureUrl: string;
    signerName: string;
    signerDoc: string;
    timestamp: string;
  } | null>(null);

  const [isReturnSignatureModalOpen, setIsReturnSignatureModalOpen] = useState(false);
  const [returnSignatureData, setReturnSignatureData] = useState<{
    signatureUrl: string;
    signerName: string;
    signerDoc: string;
    timestamp: string;
  } | null>(null);

  const addDispatchItemRow = () => {
    setDispatchItems([
      ...dispatchItems,
      {
        id: `d-item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        productId: '',
        sku: '',
        name: '',
        unit: 'unid',
        category: 'General',
        qtyDispatched: 1,
        qtyReturned: 0,
        qtyConsumed: 0,
        condition: 'bueno',
        notes: '',
        unitCostUSD: 0,
        unitCostCOP: 0,
        suggestedUnitCostCOP: 0,
        approvedCostCOP: 0,
      },
    ]);
  };

  const updateDispatchItem = (id: string, field: string, value: any) => {
    setDispatchItems(
      dispatchItems.map((item) => {
        if (item.id === id) {
          if (field === 'productId') {
            const p = products.find((pr) => pr.id === value);
            if (p) {
              return {
                ...item,
                productId: p.id,
                sku: p.sku,
                name: p.name,
                unit: p.unit,
                category: p.category,
                unitCostUSD: p.costPriceUSD,
                unitCostCOP: p.costPriceCOP,
                suggestedUnitCostCOP: p.costPriceCOP,
                approvedCostCOP: p.costPriceCOP,
              };
            }
          }
          return { ...item, [field]: value };
        }
        return item;
      })
    );
  };

  const removeDispatchItem = (id: string) => {
    if (dispatchItems.length <= 1) return;
    setDispatchItems(dispatchItems.filter((i) => i.id !== id));
  };

  const handleCreateDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const project = projects.find((p) => p.id === dispatchProjectId);
    const tech = collaboratorsList.find((c) => c.id === dispatchTechId);

    if (!dispatchTechId || !tech) {
      notify('urgent', 'Responsable Obligatorio', 'Debes seleccionar el técnico que solicita y retira los artículos.');
      return;
    }

    if (!signatureData?.signatureUrl) {
      notify('urgent', 'Firma Obligatoria', 'Es obligatorio estampar la firma biométrica en pantalla antes de emitir la remisión de salida.');
      setIsSignatureModalOpen(true);
      return;
    }

    if (!project || dispatchItems.length === 0) {
      notify('warning', 'Datos Incompletos', 'Verifica el proyecto seleccionado y los artículos de la remisión.');
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    for (const it of dispatchItems) {
      const prod = products.find((p) => p.id === it.productId);
      if (!it.productId || !prod) {
        notify('urgent', 'Producto Inválido', 'Todas las filas de la remisión deben tener un producto válido seleccionado.');
        return;
      }
      if (!(Number(it.qtyDispatched) > 0)) {
        notify('urgent', 'Cantidad Inválida', `La cantidad a despachar para ${prod.name} debe ser mayor a 0.`);
        return;
      }
      const available = Number(prod.availableStock ?? prod.realStock ?? 0);
      if (Number(it.qtyDispatched) > available) {
        notify('urgent', 'Stock Insuficiente', `No hay existencias suficientes para ${prod.name} (disponible: ${available}, solicitado: ${it.qtyDispatched}).`);
        return;
      }
      const itemLabel = (prod?.name || it.name || '').trim().toLowerCase();
      const itemSku = (prod?.sku || it.sku || '').trim().toLowerCase();

      const blockedCalib = metrologyCalibrations.find((m) => {
        const mName = (m.name || '').trim().toLowerCase();
        const mSerial = (m.serial || '').trim().toLowerCase();
        const matches = (itemSku && mSerial === itemSku) || (itemLabel && mName === itemLabel);
        if (!matches) return false;
        return (m.validUntil && m.validUntil < todayIso) || m.asFoundStatus === 'fuera_tolerancia';
      });
      if (blockedCalib) {
        notify(
          'urgent',
          'Bloqueo Metrológico (ISO/IEC 17025)',
          `Despacho bloqueado para "${blockedCalib.name}" (S/N: ${blockedCalib.serial}): ${
            blockedCalib.asFoundStatus === 'fuera_tolerancia'
              ? 'instrumento FUERA DE TOLERANCIA.'
              : `calibración vencida el ${blockedCalib.validUntil}.`
          }`
        );
        return;
      }

      const blockedEquip = (equipment || []).find((eq) => {
        const eqCode = (eq.code || '').trim().toLowerCase();
        const eqSerial = (eq.serialNumber || '').trim().toLowerCase();
        const eqName = (eq.name || '').trim().toLowerCase();
        const matches = (itemSku && (eqCode === itemSku || eqSerial === itemSku)) || (itemLabel && eqName === itemLabel);
        if (!matches) return false;
        const expiry = eq.calibrationExpiry || eq.nextDueDate || '';
        return (expiry && expiry < todayIso) || (eq.status as string) === 'fuera_tolerancia';
      });
      if (blockedEquip) {
        notify(
          'urgent',
          'Bloqueo Metrológico de Equipo',
          `Despacho bloqueado para "${blockedEquip.name}": calibración vencida o fuera de tolerancia.`
        );
        return;
      }
    }

    let soporteInfo: { urlArchivo?: string; storagePath?: string; nombreArchivo?: string } = {};
    if (dispatchPendingFile) {
      try {
        const remKey = `REM-${Date.now()}`;
        soporteInfo = await uploadInventoryDocument(`remisiones/${remKey}`, dispatchPendingFile);
      } catch (err: any) {
        notify('urgent', 'Error al Subir Soporte', err?.message || 'No se pudo subir el acta de remisión.');
        return;
      }
    }

    createDispatchRemission({
      type: 'salida',
      dispatchCategory,
      departureDate,
      expectedReturnDate,
      responsibleTechnicianId: tech.id,
      responsibleTechnicianName: tech.name,
      projectId: project.id,
      projectCode: project.code,
      projectName: project.name,
      itemCode: dispatchItemCode || undefined,
      notes: dispatchNotes || 'Despacho de materiales e instrumentación para labores en campo.',
      ...soporteInfo,
      items: dispatchItems.map((it) => {
        const prod = products.find((p) => p.id === it.productId);
        const suggested = it.suggestedUnitCostCOP || it.unitCostCOP || prod?.costPriceCOP || 0;
        const approved =
          it.approvedCostCOP !== undefined && it.approvedCostCOP !== null
            ? Number(it.approvedCostCOP)
            : suggested;

        return {
          id: `RIT-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          productId: it.productId,
          sku: it.sku,
          name: it.name,
          unit: it.unit,
          category: it.category,
          qtyDispatched: Math.max(1, Number(it.qtyDispatched) || 1),
          qtyReturned: 0,
          qtyConsumed: 0,
          unitCostUSD: it.unitCostUSD,
          unitCostCOP: approved,
          suggestedUnitCostCOP: suggested,
          approvedCostCOP: approved,
          costApprovedBy: tech.name,
          costApprovedAt: new Date().toISOString(),
          imputedToProjectCost: Boolean(project.id),
          itemCode: dispatchItemCode || undefined,
          condition: 'bueno',
          notes: '',
        };
      }),
      recipientSignatureUrl: signatureData?.signatureUrl,
      recipientSignedAt: signatureData?.timestamp,
      recipientSignerName: signatureData?.signerName || tech.name,
      recipientSignerDoc: signatureData?.signerDoc,
      barcodeScanned: true,
    });

    setSignatureData(null);
    setDispatchPendingFile(null);
    setActiveTab('history');
  };

  const activeReturnRemission = remissions.find((r) => r.id === selectedReturnRemissionId);

  const handleProcessReturn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeReturnRemission) return;

    const receiverUser = collaboratorsList.find((u) => u.id === returnReceiverUserId);
    if (!returnReceiverUserId || !receiverUser) {
      notify('urgent', 'Responsable de Recepción Obligatorio', 'Debes indicar el almacenista o encargado responsable de recibir los artículos.');
      return;
    }

    if (!returnSignatureData?.signatureUrl) {
      notify('urgent', 'Firma de Recepción Obligatoria', 'Es obligatorio que el encargado de recepción estampe su firma biométrica antes de procesar el reingreso.');
      setIsReturnSignatureModalOpen(true);
      return;
    }

    const returnedItemsPayload = activeReturnRemission.items.map((it) => {
      const state = returnItemsState[it.id] || {
        qtyReturned: it.qtyDispatched,
        condition: 'bueno' as const,
        notes: '',
      };
      return {
        id: it.id,
        qtyReturned: Number(state.qtyReturned) || 0,
        condition: state.condition || 'bueno',
        notes: state.notes || '',
      };
    });

    processReturnRemission(
      activeReturnRemission.id,
      returnedItemsPayload,
      returnReason
        ? (returnNotes ? `[${returnReason}] ${returnNotes}` : returnReason)
        : (returnNotes || `Reingreso verificado por ${receiverUser.name} (${receiverUser.role}).`),
      new Date().toISOString().split('T')[0],
      {
        signatureUrl: returnSignatureData.signatureUrl,
        timestamp: returnSignatureData.timestamp,
        signerName: returnSignatureData.signerName || receiverUser.name,
        signerDoc: returnSignatureData.signerDoc,
      }
    );

    setReturnSignatureData(null);
    setActiveTab('history');
  };

  return {
    returnReason,
    setReturnReason,
    detailModalProduct,
    setDetailModalProduct,
    dispatchCategory,
    setDispatchCategory,
    dispatchProjectId,
    setDispatchProjectId,
    dispatchItemCode,
    setDispatchItemCode,
    availableDispatchProjectItems,
    dispatchTechId,
    setDispatchTechId,
    departureDate,
    setDepartureDate,
    expectedReturnDate,
    setExpectedReturnDate,
    dispatchNotes,
    setDispatchNotes,
    dispatchItems,
    setDispatchItems,
    dispatchPendingFile,
    setDispatchPendingFile,
    selectedReturnRemissionId,
    setSelectedReturnRemissionId,
    returnReceiverUserId,
    setReturnReceiverUserId,
    returnNotes,
    setReturnNotes,
    returnItemsState,
    setReturnItemsState,
    isSignatureModalOpen,
    setIsSignatureModalOpen,
    signatureData,
    setSignatureData,
    isReturnSignatureModalOpen,
    setIsReturnSignatureModalOpen,
    returnSignatureData,
    setReturnSignatureData,
    activeReturnRemission,
    addDispatchItemRow,
    updateDispatchItem,
    removeDispatchItem,
    handleCreateDispatch,
    handleProcessReturn,
  };
}
