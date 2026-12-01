import { getStoredTRM } from '../../services/trmService';
import { applyProjectCostEntry } from '../../services/projectFinancialEngine';
import { calculateStockReceipt, detectPrecisionEquipmentForCalib } from '../../services/procurementOperationsService';
import { reconcileStockReceipt, resolveUnitCostCOP } from '../../services/inventoryCostEngine';
import { receivePurchaseOrderAtomic } from '../../services/atomicDomainTransactions';
import { domainEventBus } from '../../events/eventBus';
import { syncProductChangeToExcelOnline, appendReturnToExcelEntradas } from '../../services/m365Sync';
import { createSystemBackup } from '../../services/backupService';
import { GRANULAR_COLLECTIONS, upsertGranularDoc } from '../../services/granularRepositories';
import { reportSyncError } from '../../services/syncErrorReporter';
import { recordAuditEvent } from '../../services/auditService';
import type { ErpSliceDeps } from '../erpStoreTypes';
import type { Product, EquipmentTool, PurchaseOrder } from '../../../types';

export function createProcurementStockActions(deps: ErpSliceDeps) {
  const receivePurchaseOrder = (poId: string) => {
    const po = deps.getState().purchaseOrders.find((p) => p.id === poId);
    if (!po) return { success: false, error: 'Orden no encontrada' };
    if (po.status === 'received') return { success: false, error: 'La orden ya ha sido recibida previamente' };

    deps.setState((prev) => {
      const { updatedProducts, newProductsToAdd } = calculateStockReceipt(prev.products, po.items);

      let updatedProjects = prev.projects;
      if (po.projectId || po.projectCode) {
        const poCategory = (po.costCategory as any) || 'repuestos_fabricacion';
        const effectiveCostType = po.costType || (['subcontratos_gruas', 'viaticos_transporte'].includes(poCategory) ? 'indirecto' : 'directo');
        const poLines = (po.items && po.items.length > 0) ? po.items : [{
          id: 'line-1',
          originLineId: 'line-1',
          productId: 'gen',
          sku: 'GEN',
          name: po.notes || 'Ítems de OC',
          qty: 1,
          orderedQty: 1,
          receivedQty: 1,
          unitPriceUSD: 0,
          unitPriceCOP: po.totalAmountCOP || 0,
          subtotalUSD: 0,
          subtotalCOP: po.totalAmountCOP || 0,
        }];

        updatedProjects = prev.projects.map((prj) => {
          if (prj.id === po.projectId || prj.code === po.projectCode) {
            let currentProject = prj;
            poLines.forEach((it, idx) => {
              const lineId = it.originLineId || it.id || it.sku || `line-${idx + 1}`;
              const lineAmount = it.subtotalCOP || (Number(it.qty || 1) * Number(it.unitPriceCOP || 0)) || (po.totalAmountCOP ? Math.round(po.totalAmountCOP / poLines.length) : 0);

              const result = applyProjectCostEntry(currentProject, {
                originType: 'PURCHASE_ORDER',
                originId: po.id,
                originLineId: lineId,
                entryNature: 'ACTUAL',
                itemCode: it.itemCode || po.itemCode,
                projectItemId: it.costMatrixItemId || po.costMatrixItemId,
                category: poCategory,
                concept: `OC ${po.orderNumber} - ${it.name || po.supplierName || 'Proveedor'}`,
                unit: 'unid',
                quantity: Number(it.receivedQty || it.qty || 1),
                unitCostCOP: Number(it.unitPriceCOP) || lineAmount,
                totalCostCOP: lineAmount,
                costType: effectiveCostType,
                date: po.date || new Date().toISOString().split('T')[0],
                invoiceNumber: (po as any).invoiceNumber || po.orderNumber,
                observations: `Imputado por recepción de OC ${po.orderNumber} (${po.supplierName || 'Proveedor'}).`,
              });

              currentProject = result.project;
            });
            return currentProject;
          }
          return prj;
        });
      }

      const { newEquipmentTools, newNotifications } = detectPrecisionEquipmentForCalib(po, po.items);

      return {
        ...prev,
        products: [...updatedProducts, ...newProductsToAdd],
        equipment: [...prev.equipment, ...newEquipmentTools],
        notifications: [...prev.notifications, ...newNotifications],
        purchaseOrders: prev.purchaseOrders.map((p) =>
          p.id === poId ? { ...p, status: 'received', deliveryStatus: 'entregado', physicalReceiptDone: true, technicalQualityInspectionDone: true } : p
        ),
        requisitions: prev.requisitions.map((r) =>
          r.id === po.originRequisitionId ? { ...r, status: 'fulfilled' as const } : r
        ),
        projects: updatedProjects,
      };
    });

    // Transacción Atómica T3: Recepción OC + erp_products + stock_balances + erp_kardex + requisitions + proyectos
    const activeTrmFull = getStoredTRM();
    const actorFull = deps.getState().currentUser;
    const atomicLinesFull = (po.items || [])
      .filter((it) => Number(it.qty || 0) > 0)
      .map((it) => {
        const prod = deps.getState().products.find((p) => p.id === it.productId || p.sku === it.sku);
        return {
          productId: prod?.id || it.productId || `PRD-${it.sku}`,
          sku: it.sku,
          name: prod?.name || it.name || it.sku,
          receivedQty: Number(it.qty) || 0,
          unitCostCOP: resolveUnitCostCOP({
            currency: po.currency,
            unitPriceCOP: it.unitPriceCOP,
            unitPriceUSD: it.unitPriceUSD,
            trm: activeTrmFull,
          }),
          itemCode: it.itemCode || po.itemCode,
          costMatrixItemId: it.costMatrixItemId || po.costMatrixItemId,
        };
      });

    if (atomicLinesFull.length > 0) {
      receivePurchaseOrderAtomic({
        poId: po.id,
        warehouseId: 'wh-central',
        lines: atomicLinesFull,
        qualityStatus: 'Conforme',
        invoiceNumber: (po as any).invoiceNumber,
        actorId: actorFull?.id || 'system',
        actorName: actorFull?.name || 'Recepción Bodega ITK',
      })
        .then((res) => {
          if (!res.ok) reportSyncError('procurementStockActions:T3', new Error(res.userMessage));
        })
        .catch((err) => reportSyncError('procurementStockActions:T3', err));
    }

    for (const poItem of po.items) {
      const prod = deps.getState().products.find((p) => p.id === poItem.productId || p.sku === poItem.sku);
      const qty = Number(poItem.qty) || 0;
      const prevStock = prod?.realStock || 0;
      const newStock = prevStock + qty;
      syncProductChangeToExcelOnline(poItem.sku, newStock).catch((err) => reportSyncError('procurementSlice', err));
    }

    const poItemsToEntrada = po.items.map((it) => ({
      sku: it.sku,
      name: it.name,
      qty: it.qty,
      unit: 'unid',
      condition: 'bueno',
    }));

    if (poItemsToEntrada.length > 0) {
      appendReturnToExcelEntradas({
        referenceNumber: po.orderNumber,
        fecha: new Date().toISOString().split('T')[0],
        proyecto: po.projectCode,
        responsable: po.supplierName,
        tipo: 'recepcion_compra',
        notes: `Recepción de Orden de Compra ${po.orderNumber}`,
        items: poItemsToEntrada,
      }).catch((err) => reportSyncError('procurementSlice', err));
    }

    createSystemBackup(
      'procurement',
      `Recepción total en bodega de Orden de Compra ${po.orderNumber} (Proveedor: ${po.supplierName})`,
      po,
      deps.getState().currentUser?.id || 'USR-001',
      deps.getState().currentUser?.name || 'Recepción Bodega ITK'
    ).catch((err) => reportSyncError('procurementSlice', err));

    domainEventBus.publish({
      type: 'PURCHASE_ORDER_RECEIVED',
      payload: {
        poId: po.id,
        projectCode: po.projectCode || po.projectId,
        totalAmount: po.totalAmountCOP || 0,
        lines: (po.items || []).map((it, idx) => ({
          originLineId: it.originLineId || it.id || it.sku || `line-${idx + 1}`,
          amountCOP: it.subtotalCOP || (Number(it.qty || 1) * Number(it.unitPriceCOP || 0)),
          sku: it.sku,
        })),
      },
    }, {
      actorId: deps.getState().currentUser?.id || 'USR-SYSTEM',
      correlationId: `CORR-PO-${po.id}`,
      eventId: `evt-po-recv-${po.id}`,
    }).catch((err) => reportSyncError('procurementSlice', err));

    deps.notify('success', 'Mercancía Recibida en Bodega', `${po.orderNumber}: Repuestos ingresados a bodega e inventario.`);
    return { success: true };
  };

  const receivePurchaseOrderPartial = (
    poId: string,
    itemReceipts: { sku: string; receivedQty: number }[],
    metadata?: {
      date: string;
      warehouseCode: string;
      guideNumber: string;
      carrierName?: string;
      receivedBy: string;
      qualityStatus: 'Conforme' | 'Con Novedad / Dañado';
      notes?: string;
      invoiceNumber?: string;
      invoiceTotalCOP?: number;
      attachmentName?: string;
      attachmentDataUrl?: string;
    }
  ) => {
    const po = deps.getState().purchaseOrders.find((p) => p.id === poId);
    if (!po) return { success: false, error: 'Orden no encontrada' };

    const receiptMap = new Map<string, number>();
    itemReceipts.forEach((r) => receiptMap.set(r.sku, r.receivedQty));
    const activeTrm = getStoredTRM();
    const warehouseId = metadata?.warehouseCode || 'Almacén Central Medellín (Sede Poblado)';

    const itemsForEngine = itemReceipts
      .filter((r) => r.receivedQty > 0)
      .map((r) => {
        const it = po.items.find((pItem) => pItem.sku === r.sku);
        return {
          productId: it?.productId,
          sku: r.sku,
          name: it?.name || r.sku,
          qty: r.receivedQty,
          unitPriceCOP: it?.unitPriceCOP,
          unitPriceUSD: it?.unitPriceUSD,
          unit: (it as any)?.unit || 'unid',
        };
      });

    const { updatedProducts, newProductsToAdd } = reconcileStockReceipt({
      currentProducts: deps.getState().products,
      itemsReceived: itemsForEngine,
      currency: po.currency,
      trm: activeTrm,
      warehouseName: warehouseId,
    });

    const currentUser = deps.getState().currentUser;
    const allNextProducts = [...updatedProducts, ...newProductsToAdd];
    const atomicPartialLines = itemsForEngine.map((it) => {
      const prodAfter = allNextProducts.find((p) => p.sku === it.sku);
      const unitCost = prodAfter?.costPriceCOP || resolveUnitCostCOP({
        currency: po.currency,
        unitPriceCOP: it.unitPriceCOP,
        unitPriceUSD: it.unitPriceUSD,
        trm: activeTrm,
      });
      return {
        productId: prodAfter?.id || it.productId || `PRD-${it.sku}`,
        sku: it.sku,
        name: it.name || it.sku,
        receivedQty: it.qty,
        unitCostCOP: unitCost,
      };
    });

    if (atomicPartialLines.length > 0) {
      receivePurchaseOrderAtomic({
        poId: po.id,
        warehouseId,
        lines: atomicPartialLines,
        qualityStatus: metadata?.qualityStatus || 'Conforme',
        guideNumber: metadata?.guideNumber,
        invoiceNumber: metadata?.invoiceNumber,
        notes: metadata?.notes,
        actorId: currentUser?.id || 'system',
        actorName: metadata?.receivedBy || currentUser?.name || 'Almacenista',
      })
        .then((res) => {
          if (!res.ok) reportSyncError('procurementStockActions:T3Partial', new Error(res.userMessage));
        })
        .catch((err) => reportSyncError('procurementStockActions:T3Partial', err));
    }

    deps.setState((prev) => {
      const updatedPoItems = po.items.map((it) => {
        const delta = receiptMap.get(it.sku) || 0;
        const currentReceived = it.receivedQty !== undefined ? it.receivedQty : (po.status === 'received' ? it.qty : 0);
        const newReceived = currentReceived + delta;
        const ordered = it.orderedQty !== undefined ? it.orderedQty : it.qty;
        const pending = ordered - newReceived;
        return { ...it, orderedQty: ordered, receivedQty: newReceived, pendingQty: pending };
      });

      const allCompleted = updatedPoItems.every((it) => (it.receivedQty || 0) >= (it.orderedQty || it.qty));
      const hasAnyReceived = updatedPoItems.some((it) => (it.receivedQty || 0) > 0);
      const newStatus: PurchaseOrder['status'] = allCompleted ? 'received' : hasAnyReceived ? 'partial' : po.status;

      let deltaCostCOP = 0;
      itemReceipts.forEach((r) => {
        if (r.receivedQty <= 0) return;
        const it = po.items.find((pItem) => pItem.sku === r.sku);
        const unitCOP = it?.unitPriceCOP || (po.totalAmountCOP && po.items.length > 0 ? Math.round(po.totalAmountCOP / po.items.length) : 0);
        deltaCostCOP += r.receivedQty * unitCOP;
      });

      let updatedProjects = prev.projects;
      if ((po.projectId || po.projectCode) && (deltaCostCOP > 0 || allCompleted)) {
        updatedProjects = prev.projects.map((prj) => {
          if (prj.id === po.projectId || prj.code === po.projectCode) {
            const poCategory = (po as any).category || (po.isEquipmentPurchase ? 'herramientas_equipos' : 'repuestos_fabricacion');
            const effectiveCostType = po.costType || (po.isEquipmentPurchase ? 'indirecto' : 'directo');

            let currentProject = prj;
            itemReceipts.forEach((r, idx) => {
              if (r.receivedQty <= 0) return;
              const it = po.items.find((pItem) => pItem.sku === r.sku);
              const unitCOP = it?.unitPriceCOP || (po.totalAmountCOP && po.items.length > 0 ? Math.round(po.totalAmountCOP / po.items.length) : 0);
              const lineAmount = Math.round(r.receivedQty * unitCOP);

              const result = applyProjectCostEntry(currentProject, {
                originType: 'PURCHASE_ORDER',
                originId: po.id,
                originLineId: `receipt-${po.id}-${it?.sku || idx + 1}`,
                entryNature: 'ACTUAL',
                itemCode: it?.itemCode || po.itemCode,
                projectItemId: it?.costMatrixItemId || po.costMatrixItemId,
                category: poCategory,
                concept: `OC ${po.orderNumber} - ${it?.name || r.sku} (${po.supplierName || 'Proveedor'})`,
                unit: (it as any)?.unit || 'unid',
                quantity: Number(r.receivedQty || 1),
                unitCostCOP: Number(unitCOP) || lineAmount,
                totalCostCOP: lineAmount,
                costType: effectiveCostType,
                date: po.date || new Date().toISOString().split('T')[0],
                invoiceNumber: (po as any).invoiceNumber || po.orderNumber,
                observations: `Recepción parcial de OC ${po.orderNumber} (${po.supplierName || 'Proveedor'}).`,
              });

              currentProject = result.project;
            });

            return currentProject;
          }
          return prj;
        });
      }

      return {
        ...prev,
        products: [...updatedProducts, ...newProductsToAdd],
        purchaseOrders: prev.purchaseOrders.map((p) =>
          p.id === poId
            ? {
                ...p,
                status: newStatus,
                deliveryStatus: allCompleted ? 'entregado' : 'parcial',
                deliveryDate: metadata?.date || p.deliveryDate,
                carrierName: metadata?.carrierName || p.carrierName,
                trackingNumber: metadata?.guideNumber || p.trackingNumber,
                items: updatedPoItems,
                physicalReceiptDone: allCompleted,
                technicalQualityInspectionDone: allCompleted && metadata?.qualityStatus !== 'Con Novedad / Dañado',
                deliveryBatchesCount: (p.deliveryBatchesCount || 0) + 1,
                ...(metadata?.invoiceNumber
                  ? { threeWayMatchStatus: 'matched' as const, fiscalInvoiceNumber: metadata.invoiceNumber }
                  : {}),
                receiptHistory: metadata
                  ? [
                      ...(p.receiptHistory || []),
                      {
                        id: `REC-${Date.now()}`,
                        ...metadata,
                        items: itemReceipts
                          .filter((r) => r.receivedQty > 0)
                          .map((r) => {
                            const matched = p.items.find((it) => it.sku === r.sku);
                            return { sku: r.sku, name: matched?.name || r.sku, qtyReceivedNow: r.receivedQty };
                          }),
                        recordedAt: new Date().toISOString(),
                      },
                    ]
                  : p.receiptHistory,
                notes: metadata
                  ? `${p.notes || ''} [Recepción ${allCompleted ? 'Total' : 'Parcial'} en ${metadata.warehouseCode} el ${metadata.date} • Guía: ${metadata.guideNumber} • Recibe: ${metadata.receivedBy} • Calidad: ${metadata.qualityStatus}]`.trim()
                  : p.notes,
              }
            : p
        ),
        requisitions: prev.requisitions.map((r) =>
          r.id === po.originRequisitionId && allCompleted ? { ...r, status: 'fulfilled' as const } : r
        ),
        projects: updatedProjects,
      };
    });

    for (const receipt of itemReceipts) {
      if (receipt.receivedQty <= 0) continue;
      const prod = deps.getState().products.find((p) => p.sku === receipt.sku);
      const newStock = prod?.realStock || receipt.receivedQty;
      const prevStock = newStock - receipt.receivedQty;
      const prodId = prod?.id || `PRD-${receipt.sku}`;
      const prodName = prod?.name || receipt.sku;

      deps.recordInventoryAuditLog({
        productId: prodId,
        productSku: receipt.sku,
        productName: prodName,
        userId: deps.getState().currentUser?.id || 'USR-001',
        userName: deps.getState().currentUser?.name || 'Recepción Bodega ITK',
        userEmail: deps.getState().currentUser?.email || 'almacen@inteckno.com',
        source: 'erp_web',
        previousStock: prevStock,
        newStock,
        delta: receipt.receivedQty,
        reason: `Recepción Parcial (${receipt.receivedQty}) OC ${po.orderNumber}`,
        projectCode: po.projectCode,
      });
      syncProductChangeToExcelOnline(receipt.sku, newStock).catch((err) => reportSyncError('procurementSlice', err));
    }

    deps.notify('success', 'Despacho Parcial Registrado', `${po.orderNumber}: Stock actualizado con éxito.`);
    return { success: true };
  };

  const loanEquipment = (toolId: string, projectId: string, userId: string) => {
    const tool = deps.getState().equipment.find((t) => t.id === toolId);
    const prj = deps.getState().projects.find((p) => p.id === projectId);
    const targetUsr = deps.getState().users.find((u) => u.id === userId);

    if (
      tool &&
      (tool.status === 'pendiente_verificacion_metrologica' ||
        !tool.isCalibrated ||
        (tool.calibrationExpiry && new Date(tool.calibrationExpiry).getTime() < Date.now()))
    ) {
      deps.notify(
        'urgent',
        'Bloqueo Metrológico (ISO/IEC 17025)',
        `El equipo ${tool.name} (${tool.code}) está en cuarentena metrológica o con certificado vencido. No puede asignarse hasta registrar calibración vigente.`
      );
      return { success: false };
    }

    deps.setState((prev) => ({
      ...prev,
      equipment: prev.equipment.map((t) =>
        t.id === toolId ? { ...t, status: 'assigned_in_field', assignedProjectId: projectId, assignedUserId: userId } : t
      ),
    }));

    recordAuditEvent({
      action: 'equipment_loaned',
      module: 'inventario',
      performedByUserId: deps.getState().currentUser?.id || 'USR-001',
      performedByName: deps.getState().currentUser?.name || 'Almacén ITK',
      targetEntityId: tool?.code || toolId,
      details: `Préstamo de herramienta/equipo ${tool?.name} (${tool?.code}) a proyecto ${prj?.code || projectId} bajo custodia de ${targetUsr?.name || userId}.`,
      previousValue: 'available',
      newValue: `assigned_in_field | Proyecto: ${prj?.code || projectId}`,
    }).catch((err) => reportSyncError('procurementSlice', err));

    deps.notify('success', 'Equipo Prestado', 'Herramienta asignada al proyecto.');
    return { success: true };
  };

  const returnEquipment = (toolId: string) => {
    const tool = deps.getState().equipment.find((t) => t.id === toolId);
    deps.setState((prev) => ({
      ...prev,
      equipment: prev.equipment.map((t) =>
        t.id === toolId ? { ...t, status: 'available', assignedProjectId: undefined, assignedUserId: undefined } : t
      ),
    }));

    recordAuditEvent({
      action: 'equipment_returned',
      module: 'inventario',
      performedByUserId: deps.getState().currentUser?.id || 'USR-001',
      performedByName: deps.getState().currentUser?.name || 'Almacén ITK',
      targetEntityId: tool?.code || toolId,
      details: `Reingreso e inspección técnica de equipo ${tool?.name} (${tool?.code}) a bodega central.`,
      previousValue: 'assigned_in_field',
      newValue: 'available',
    }).catch((err) => reportSyncError('procurementSlice', err));

    deps.notify('success', 'Equipo Devuelto', 'Equipo retornado a bodega principal.');
  };

  const upsertEquipment = (eq: EquipmentTool) => {
    deps.setState((prev) => {
      const exists = prev.equipment.some((item) => item.id === eq.id);
      const nextEq = exists
        ? prev.equipment.map((item) => (item.id === eq.id ? eq : item))
        : [eq, ...prev.equipment];
      return { ...prev, equipment: nextEq };
    });
    upsertGranularDoc(GRANULAR_COLLECTIONS.equipment, eq, deps.getState().currentUser?.id).catch((err) =>
      reportSyncError('procurementSlice', err)
    );
  };

  return {
    receivePurchaseOrder,
    receivePurchaseOrderPartial,
    loanEquipment,
    returnEquipment,
    upsertEquipment,
  };
}
