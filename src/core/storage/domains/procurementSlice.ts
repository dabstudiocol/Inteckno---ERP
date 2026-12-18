import { getStoredTRM } from '../../services/trmService';
import { applyProjectCostEntry } from '../../services/projectFinancialEngine';
import { createSystemBackup } from '../../services/backupService';
import { undoRedoService } from '../../services/undoRedoService';
import {
  GRANULAR_COLLECTIONS,
  deleteGranularDoc,
  getNextAtomicConsecutive,
  upsertGranularDoc,
} from '../../services/granularRepositories';
import {
  syncModuleToCloud,
  markEntityAsDeletedPermanent,
} from '../../services/firestoreSyncService';
import { reportSyncError } from '../../services/syncErrorReporter';
import { recordAuditEvent } from '../../services/auditService';
import { saveStateToIdb } from '../idbStorage';
import { checkThirdPartyCompliance } from '../../services/complianceGateService';
import { approvePurchaseOrderAtomic } from '../../services/atomicDomainTransactions';
import { createProcurementStockActions } from './procurementStockActions';
import { createProcurementSupportActions } from './procurementSupportActions';
import type { DueDiligenceRecord } from '../../../types/compliance';
import type { ErpSliceDeps } from '../erpStoreTypes';
import type { PurchaseOrder } from '../../../types';

export function createProcurementActions(deps: ErpSliceDeps) {
  const deletePurchaseOrder = (id: string) => {
    markEntityAsDeletedPermanent([id]);
    deleteGranularDoc(GRANULAR_COLLECTIONS.purchaseOrders, id).catch((err) => reportSyncError('procurementSlice', err));
    const target = deps.getState().purchaseOrders.find((po) => po.id === id);
    if (target && deps.getState().currentUser) {
      undoRedoService.recordAction({
        userId: deps.getState().currentUser.id,
        userName: deps.getState().currentUser.name,
        actionType: 'delete',
        collection: 'purchaseOrders',
        entityName: `Orden de Compra ${target.orderNumber || target.id}`,
        description: `Eliminación de la orden ${target.orderNumber || target.id}`,
        previousData: target,
      });

      createSystemBackup(
        'procurement',
        `Eliminación de Orden de Compra ${target.orderNumber || target.id} (Respaldo de recuperación)`,
        target,
        deps.getState().currentUser.id,
        deps.getState().currentUser.name
      ).catch((err) => reportSyncError('procurementSlice', err));
    }
    deps.setState((prev) => {
      let updatedProjects = prev.projects;
      if (target && (target.projectId || target.projectCode)) {
        const costCOP = target.totalAmountCOP || 0;
        const wasReceived = target.status === 'received';
        updatedProjects = prev.projects.map((prj) => {
          if (prj.id === target.projectId || prj.code === target.projectCode) {
            const newAC = wasReceived ? Math.max(0, (prj.actualCostAC || 0) - costCOP) : (prj.actualCostAC || 0);
            const newCommitted = !wasReceived ? Math.max(0, (prj.committedCostPO || 0) - costCOP) : (prj.committedCostPO || 0);
            const newCV = (prj.earnedValueEV || 0) - newAC;
            const newCPI = newAC > 0 ? Number(((prj.earnedValueEV || 0) / newAC).toFixed(2)) : prj.cpi;

            const existingMatrix: any[] = (prj as any).costMatrix || [];
            const updatedMatrix = existingMatrix
              .map((item) => {
                if (target.costMatrixItemId && item.id === target.costMatrixItemId) {
                  const newQty = Math.max(0, (item.actualQuantity || 1) - 1);
                  const newTotal = Math.max(0, (item.actualTotal || 0) - costCOP);
                  return {
                    ...item,
                    actualQuantity: newQty,
                    actualTotal: newTotal,
                    actualUnitCost: newQty > 0 ? Math.round(newTotal / newQty) : item.actualUnitCost,
                    variance: (item.plannedTotal || 0) - newTotal,
                  };
                }
                return item;
              })
              .filter((item) => {
                const isCreatedByPo =
                  item.id === `cost-po-${target.id}` ||
                  (item.concept && target.orderNumber && item.concept.includes(`OC ${target.orderNumber}`));
                return !isCreatedByPo;
              });

            return {
              ...prj,
              actualCostAC: newAC,
              committedCostPO: newCommitted,
              cv: newCV,
              cpi: newCPI,
              costMatrix: updatedMatrix,
            };
          }
          return prj;
        });
      }

      return {
        ...prev,
        purchaseOrders: prev.purchaseOrders.filter((po) => po.id !== id),
        projects: updatedProjects,
      };
    });
    deps.notify('info', 'Orden de Compra Eliminada', 'La orden de compra ha sido retirada y sus costos reversados.');
  };

  const updatePurchaseOrder = (id: string, data: Partial<PurchaseOrder>) => {
    const prevPo = deps.getState().purchaseOrders.find((p) => p.id === id);
    deps.setState((prev) => {
      let updatedProjects = prev.projects;
      if (prevPo && data.status === 'received' && prevPo.status !== 'received' && (prevPo.projectId || prevPo.projectCode)) {
        const costCOP = (data.totalAmountCOP !== undefined ? data.totalAmountCOP : prevPo.totalAmountCOP) || 0;
        updatedProjects = prev.projects.map((prj) => {
          if (prj.id === prevPo.projectId || prj.code === prevPo.projectCode) {
            const newCommitted = Math.max(0, (prj.committedCostPO || 0) - costCOP);
            const newAC = (prj.actualCostAC || 0) + costCOP;
            const newCV = (prj.earnedValueEV || 0) - newAC;
            const newCPI = newAC > 0 ? Number(((prj.earnedValueEV || 0) / newAC).toFixed(2)) : prj.cpi;

            const existingMatrix: any[] = (prj as any).costMatrix || [];
            let updatedMatrix: any[];
            if (prevPo.costMatrixItemId && existingMatrix.some((m) => m.id === prevPo.costMatrixItemId)) {
              updatedMatrix = existingMatrix.map((item) => {
                if (item.id === prevPo.costMatrixItemId) {
                  const newQty = (item.actualQuantity || 0) + 1;
                  const newTotal = (item.actualTotal || 0) + costCOP;
                  return {
                    ...item,
                    actualQuantity: newQty,
                    actualTotal: newTotal,
                    actualUnitCost: newQty > 0 ? Math.round(newTotal / newQty) : item.actualUnitCost,
                    variance: (item.plannedTotal || 0) - newTotal,
                  };
                }
                return item;
              });
            } else {
              updatedMatrix = existingMatrix.map((item) => {
                if (item.id === `cost-po-${prevPo.id}` || (item.concept && prevPo.orderNumber && item.concept.includes(`OC ${prevPo.orderNumber}`))) {
                  return {
                    ...item,
                    actualTotal: costCOP,
                    actualQuantity: 1,
                    actualUnitCost: costCOP,
                    observations: `Imputado por OC ${prevPo.orderNumber} (Cumplida y Recibida).`,
                  };
                }
                return item;
              });
            }

            return {
              ...prj,
              actualCostAC: newAC,
              committedCostPO: newCommitted,
              cv: newCV,
              cpi: newCPI,
              costMatrix: updatedMatrix,
            };
          }
          return prj;
        });
      }

      const nextPOs = prev.purchaseOrders.map((po) =>
        po.id === id ? JSON.parse(JSON.stringify({ ...po, ...data })) : po
      );
      const updatedPoDoc = nextPOs.find((po) => po.id === id);
      if (updatedPoDoc) {
        upsertGranularDoc(GRANULAR_COLLECTIONS.purchaseOrders, updatedPoDoc, prev.currentUser?.id).catch((err) =>
          reportSyncError('procurementSlice', err)
        );
      }
      saveStateToIdb({ ...prev, purchaseOrders: nextPOs, projects: updatedProjects }).catch((err) =>
        reportSyncError('procurementSlice', err)
      );
      syncModuleToCloud('procurement', {
        purchaseOrders: nextPOs,
        requisitions: prev.requisitions,
        equipment: prev.equipment,
        partners: prev.partners,
        inventoryAuditLogs: prev.inventoryAuditLogs,
        inventoryWriteOffs: prev.inventoryWriteOffs,
      }, prev.currentUser?.id).catch((err) => reportSyncError('procurementSlice', err));

      return { ...prev, purchaseOrders: nextPOs, projects: updatedProjects };
    });
    deps.notify('success', 'Orden de Compra Actualizada', 'Los datos de la orden han sido sincronizados.');
  };

  const createPurchaseOrder = (
    poData: Omit<PurchaseOrder, 'id' | 'orderNumber' | 'status' | 'gmApproved'>,
    options?: { dueDiligenceRecords?: DueDiligenceRecord[] }
  ) => {
    const cleanSupplierId = (poData.supplierId || '').trim();
    if (!cleanSupplierId || cleanSupplierId.startsWith('PROV-TEMP-') || cleanSupplierId.startsWith('SUP-CUSTOM-') || cleanSupplierId.startsWith('PROV-ADJ-')) {
      const msg = 'No se puede emitir una Orden de Compra a un proveedor sin registro homologado y Debida Diligencia SAGRILAFT/PTEE.';
      deps.notify('urgent', 'Proveedor No Registrado', msg);
      return { success: false, error: msg };
    }

    if (options?.dueDiligenceRecords) {
      let gate = checkThirdPartyCompliance(cleanSupplierId, options.dueDiligenceRecords);
      if (!gate.allowed && poData.supplierTaxId) {
        const taxGate = checkThirdPartyCompliance(poData.supplierTaxId, options.dueDiligenceRecords);
        if (taxGate.allowed) gate = taxGate;
      }
      if (!gate.allowed && poData.supplierName) {
        const todayIso = new Date().toISOString().split('T')[0];
        const cleanName = poData.supplierName.trim().toLowerCase();
        const byName = options.dueDiligenceRecords.find(
          (d) => {
            const exp = (d as any).fechaVigencia || (d as any).validUntil || '';
            return (
              !(d as any).isDeleted &&
              (d.entityName || '').trim().toLowerCase() === cleanName &&
              d.status === 'APROBADO' &&
              (!exp || exp >= todayIso)
            );
          }
        );
        if (byName) gate = { allowed: true };
      }
      if (!gate.allowed) {
        const msg = gate.reason || 'Proveedor sin Debida Diligencia SAGRILAFT/PTEE aprobada y vigente.';
        deps.notify('urgent', 'Bloqueo SAGRILAFT/PTEE', msg);
        return { success: false, error: msg };
      }
    }

    const count = deps.getState().purchaseOrders.length + 1;
    const orderNumber = `PO-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`;
    const currentTrm = getStoredTRM();
    const totalUSD =
      poData.currency === 'USD'
        ? (poData.totalAmountUSD || 0)
        : Math.round((poData.totalAmountCOP || 0) / (currentTrm || 1));
    const requiresGM = totalUSD > 2000;
    const creatorId = deps.getState().currentUser?.id || 'system';

    const newPo: PurchaseOrder = JSON.parse(JSON.stringify({
      ...poData,
      id: `PO-${Date.now()}`,
      orderNumber,
      status: requiresGM ? 'pending_gm_approval' : 'ordered',
      gmApproved: !requiresGM,
      createdByUserId: poData.createdByUserId || creatorId,
    }));

    getNextAtomicConsecutive({
      counterKey: 'OC',
      prefix: 'PO',
      minSeedValue: count - 1,
      padLength: 3,
      includeYear: true,
      actorId: deps.getState().currentUser?.id || 'system',
    })
      .then(({ formattedCode }) => {
        deps.setState((prev) => {
          const targetPo = prev.purchaseOrders.find((p) => p.id === newPo.id);
          const nextPOs = prev.purchaseOrders.map((p) =>
            p.id === newPo.id ? { ...p, orderNumber: formattedCode } : p
          );
          const nextReqs = poData.originRequisitionId
            ? prev.requisitions.map((r) =>
                r.id === poData.originRequisitionId ? { ...r, generatedPoNumber: formattedCode } : r
              )
            : prev.requisitions;
          if (targetPo) {
            upsertGranularDoc(
              GRANULAR_COLLECTIONS.purchaseOrders,
              { ...targetPo, orderNumber: formattedCode },
              prev.currentUser?.id
            ).catch((err) => reportSyncError('procurementSlice', err));
          }
          return { ...prev, purchaseOrders: nextPOs, requisitions: nextReqs };
        });
      })
      .catch((err) => reportSyncError('procurementSlice', err));

    deps.setState((prev) => {
      const updatedReqs = poData.originRequisitionId
        ? prev.requisitions.map((req) =>
            req.id === poData.originRequisitionId
              ? {
                  ...req,
                  status: 'auto_po_generated' as const,
                  generatedPoId: newPo.id,
                  generatedPoNumber: orderNumber,
                }
              : req
          )
        : prev.requisitions;

      const trmNow = getStoredTRM();
      const costCOP = poData.totalAmountCOP || (poData.currency === 'USD' ? Math.round((poData.totalAmountUSD || 0) * trmNow) : (poData.totalAmountUSD || 0));
      const poCategory = (poData.costCategory as any) || 'repuestos_fabricacion';
      const effectiveCostType = poData.costType || (['subcontratos_gruas', 'viaticos_transporte'].includes(poCategory) ? 'indirecto' : 'directo');
      const poLines = (poData.items && poData.items.length > 0) ? poData.items : [{
        id: 'line-1',
        originLineId: 'line-1',
        productId: 'gen',
        sku: 'GEN',
        name: poData.notes || 'Ítems de OC',
        qty: 1,
        orderedQty: 1,
        receivedQty: 0,
        unitPriceUSD: 0,
        unitPriceCOP: costCOP,
        subtotalUSD: 0,
        subtotalCOP: costCOP,
      }];

      const updatedProjects = prev.projects.map((prj) => {
        if (prj.id === poData.projectId || prj.code === poData.projectCode) {
          let currentProject = prj;
          poLines.forEach((it, idx) => {
            const lineId = it.originLineId || it.id || it.sku || `line-${idx + 1}`;
            const lineAmount = it.subtotalCOP || (Number(it.qty || 1) * Number(it.unitPriceCOP || 0)) || Math.round(costCOP / poLines.length);

            const result = applyProjectCostEntry(currentProject, {
              originType: 'PURCHASE_ORDER',
              originId: newPo.id,
              originLineId: lineId,
              entryNature: 'COMMITTED',
              itemCode: it.itemCode || poData.itemCode,
              projectItemId: it.costMatrixItemId || poData.costMatrixItemId,
              category: poCategory,
              concept: `OC ${orderNumber} - ${it.name || poData.supplierName || 'Proveedor'} [Comprometido]`,
              unit: 'unid',
              quantity: Number(it.orderedQty || it.qty || 1),
              unitCostCOP: Number(it.unitPriceCOP) || lineAmount,
              totalCostCOP: lineAmount,
              costType: effectiveCostType,
              date: poData.date || new Date().toISOString().split('T')[0],
              observations: `[Comprometido] Orden de compra emitida a ${poData.supplierName || 'Proveedor'}.`,
            });

            currentProject = result.project;
          });
          return currentProject;
        }
        return prj;
      });

      const nextPOs = [newPo, ...prev.purchaseOrders];
      saveStateToIdb({ ...prev, purchaseOrders: nextPOs, requisitions: updatedReqs, projects: updatedProjects }).catch((err) =>
        reportSyncError('procurementSlice', err)
      );
      syncModuleToCloud('procurement', {
        purchaseOrders: nextPOs,
        requisitions: updatedReqs,
        equipment: prev.equipment,
        partners: prev.partners,
        inventoryAuditLogs: prev.inventoryAuditLogs,
        inventoryWriteOffs: prev.inventoryWriteOffs,
      }, prev.currentUser?.id).catch((err) => reportSyncError('procurementSlice', err));

      return { ...prev, purchaseOrders: nextPOs, requisitions: updatedReqs, projects: updatedProjects };
    });

    recordAuditEvent({
      action: 'po_created',
      module: 'compras',
      performedByUserId: deps.getState().currentUser?.id || 'USR-001',
      performedByName: deps.getState().currentUser?.name || 'Usuario ITK',
      targetEntityId: orderNumber,
      details: `Creación de orden de compra ${orderNumber} para proveedor ${poData.supplierName || 'General'} por COP $${(poData.totalAmountCOP || 0).toLocaleString()}.`,
      newValue: `${orderNumber} | Total COP: $${(poData.totalAmountCOP || 0).toLocaleString()} | Estado: ${newPo.status}`,
    }).catch((err) => reportSyncError('procurementSlice', err));

    if (deps.getState().currentUser) {
      undoRedoService.recordAction({
        userId: deps.getState().currentUser.id,
        userName: deps.getState().currentUser.name,
        actionType: 'create',
        collection: 'purchaseOrders',
        entityName: `Orden de Compra ${orderNumber}`,
        description: `Creación de orden de compra ${orderNumber}`,
        newData: newPo,
      });
    }

    deps.notify('success', 'Orden de Compra Registrada', `${orderNumber} registrada y lista para seguimiento de entrega.`);
    return { success: true, requiresGMApproval: requiresGM };
  };

  const approvePurchaseOrderGM = (poId: string, options?: { dueDiligenceRecords?: DueDiligenceRecord[] }) => {
    const targetPo = deps.getState().purchaseOrders.find((p) => p.id === poId);
    if (!targetPo) return;

    const currentUser = deps.getState().currentUser;
    if (!currentUser || (currentUser.role !== 'gerente_general' && currentUser.role !== 'admin_sistemas')) {
      deps.notify('urgent', 'Acceso Denegado', 'Solo Gerencia General o Administrador de Sistemas puede otorgar el Visto Bueno GM.');
      return;
    }

    const isAdminOrGerencia = currentUser.role === 'gerente_general' || currentUser.role === 'admin_sistemas';
    if (!isAdminOrGerencia && targetPo.createdByUserId && currentUser.id === targetPo.createdByUserId) {
      deps.notify('urgent', 'Segregación de Funciones (SoD)', 'El usuario que creó la Orden de Compra no puede auto-aprobarla.');
      return;
    }

    if (options?.dueDiligenceRecords) {
      const partner = deps.getState().partners.find((p) => p.id === targetPo.supplierId);
      const supplierNit = targetPo.supplierTaxId || partner?.taxId || partner?.nit;
      let gate = checkThirdPartyCompliance(targetPo.supplierId, options.dueDiligenceRecords);
      if (!gate.allowed && supplierNit) {
        const taxGate = checkThirdPartyCompliance(supplierNit, options.dueDiligenceRecords);
        if (taxGate.allowed) gate = taxGate;
      }
      if (!gate.allowed) {
        deps.notify('urgent', 'Bloqueo SAGRILAFT/PTEE', gate.reason || 'El proveedor no cuenta con Debida Diligencia aprobada y vigente.');
        return;
      }
    }

    if ((targetPo.totalAmountCOP || 0) <= 0 && (targetPo.totalAmountUSD || 0) <= 0) {
      deps.notify('urgent', 'Monto Inválido ($0)', 'No se puede aprobar ni emitir una Orden de Compra con valor total en $0.');
      return;
    }

    const approvedAt = new Date().toISOString();
    const updatedPo: PurchaseOrder = {
      ...targetPo,
      status: 'approved',
      gmApproved: true,
      gmApprovedBy: currentUser.name,
      gmApprovedAt: approvedAt,
    };

    deps.setState((prev) => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.map((po) => (po.id === poId ? updatedPo : po)),
    }));

    // Transacción Atómica T2: Aprobación GM + Compromiso en Proyecto + Cost Item + Audit Log (sin doble escritura)
    approvePurchaseOrderAtomic({
      poId,
      actorId: currentUser.id,
      actorName: currentUser.name,
      costItemId: targetPo.costMatrixItemId,
    })
      .then((res) => {
        if (!res.ok) {
          reportSyncError('procurementSlice:T2', new Error(res.userMessage));
          // Reversión optimista en caso de rechazo de reglas/SoD en servidor
          if (!res.retryable) {
            deps.setState((prev) => ({
              ...prev,
              purchaseOrders: prev.purchaseOrders.map((po) => (po.id === poId ? targetPo : po)),
            }));
            deps.notify('urgent', 'Error al Aprobar OC', res.userMessage);
          }
        }
      })
      .catch((err) => reportSyncError('procurementSlice:T2', err));

    deps.notify('success', 'Visto Bueno Concedido', `La orden de compra fue autorizada por ${currentUser.name}.`);
  };

  const stockActions = createProcurementStockActions(deps);
  const supportActions = createProcurementSupportActions(deps);

  return {
    deletePurchaseOrder,
    updatePurchaseOrder,
    createPurchaseOrder,
    approvePurchaseOrderGM,
    ...stockActions,
    ...supportActions,
  };
}
