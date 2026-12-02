import { recordKardexAndStockAtomic } from '../../services/bloqueB2Repositories';
import { undoRedoService } from '../../services/undoRedoService';
import {
  GRANULAR_COLLECTIONS,
  deleteGranularDoc,
  getNextAtomicConsecutive,
  upsertGranularDoc,
} from '../../services/granularRepositories';
import { syncModuleToCloud, markEntityAsDeletedPermanent } from '../../services/firestoreSyncService';
import { reportSyncError } from '../../services/syncErrorReporter';
import { saveStateToIdb } from '../idbStorage';
import type { ErpSliceDeps } from '../erpStoreTypes';
import type { Partner, PurchaseOrder, InternalRequisition, InventoryWriteOffRequest } from '../../../types';

export function createProcurementSupportActions(deps: ErpSliceDeps) {
  const deleteRequisition = (id: string) => {
    markEntityAsDeletedPermanent([id]);
    const target = deps.getState().requisitions.find((r) => r.id === id);
    if (target && deps.getState().currentUser) {
      undoRedoService.recordAction({
        userId: deps.getState().currentUser.id,
        userName: deps.getState().currentUser.name,
        actionType: 'delete',
        collection: 'requisitions',
        entityName: `Requisición ${target.reqNumber || target.id}`,
        description: `Eliminación de requisición ${target.reqNumber || target.id}`,
        previousData: target,
      });
    }
    deleteGranularDoc(GRANULAR_COLLECTIONS.requisitions, id).catch((err) => reportSyncError('procurementSlice', err));
    deps.setState((prev) => ({
      ...prev,
      requisitions: prev.requisitions.filter((r) => r.id !== id),
    }));
    deps.notify('info', 'Requisición Eliminada', 'La requisición interna ha sido retirada permanentemente.');
  };

  const deletePartner = (id: string) => {
    markEntityAsDeletedPermanent([id]);
    deleteGranularDoc(GRANULAR_COLLECTIONS.partners, id).catch((err) => reportSyncError('procurementSlice', err));
    deps.setState((prev) => ({
      ...prev,
      partners: prev.partners.filter((p) => p.id !== id),
    }));
    deps.notify('info', 'Proveedor Eliminado', 'El proveedor ha sido retirado.');
  };

  const createRequisition = (
    reqData: Omit<InternalRequisition, 'id' | 'reqNumber' | 'createdAt'> & { status?: InternalRequisition['status'] }
  ) => {
    const count = deps.getState().requisitions.length + 1;
    const reqNumber = `REQ-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`;
    const newReq: InternalRequisition = {
      ...reqData,
      id: `REQ-${Date.now()}`,
      reqNumber,
      status: reqData.status || 'draft',
      createdAt: new Date().toISOString().split('T')[0],
    };

    getNextAtomicConsecutive({
      counterKey: 'SOLPED',
      prefix: 'REQ',
      minSeedValue: count - 1,
      padLength: 3,
      includeYear: true,
      actorId: deps.getState().currentUser?.id || 'system',
    })
      .then(({ formattedCode }) => {
        deps.setState((prev) => ({
          ...prev,
          requisitions: prev.requisitions.map((r) =>
            r.id === newReq.id ? { ...r, reqNumber: formattedCode } : r
          ),
        }));
        upsertGranularDoc(
          GRANULAR_COLLECTIONS.requisitions,
          { ...newReq, reqNumber: formattedCode },
          deps.getState().currentUser?.id
        ).catch((err) => reportSyncError('procurementSlice', err));
      })
      .catch((err) => reportSyncError('procurementSlice', err));

    deps.setState((prev) => {
      const nextReqs = [newReq, ...prev.requisitions];
      saveStateToIdb({ ...prev, requisitions: nextReqs }).catch((err) => reportSyncError('procurementSlice', err));
      syncModuleToCloud('procurement', {
        purchaseOrders: prev.purchaseOrders,
        requisitions: nextReqs,
        equipment: prev.equipment,
        partners: prev.partners,
        inventoryAuditLogs: prev.inventoryAuditLogs,
        inventoryWriteOffs: prev.inventoryWriteOffs,
      }, prev.currentUser?.id).catch((err) => reportSyncError('procurementSlice', err));
      return { ...prev, requisitions: nextReqs };
    });

    if (deps.getState().currentUser) {
      undoRedoService.recordAction({
        userId: deps.getState().currentUser.id,
        userName: deps.getState().currentUser.name,
        actionType: 'create',
        collection: 'requisitions',
        entityName: `Requisición ${reqNumber}`,
        description: `Creación de requisición ${reqNumber}`,
        newData: newReq,
      });
    }
    deps.notify('success', 'Requisición Creada', `${reqNumber} registrada en el embudo de compras.`);
    return { success: true, autoPoCreated: false, requisition: newReq };
  };

  const updateRequisition = (id: string, data: Partial<InternalRequisition>) => {
    deps.setState((prev) => {
      const nextReqs = prev.requisitions.map((r) => (r.id === id ? { ...r, ...data } : r));
      saveStateToIdb({ ...prev, requisitions: nextReqs }).catch((err) => reportSyncError('procurementSlice', err));
      syncModuleToCloud('procurement', {
        purchaseOrders: prev.purchaseOrders,
        requisitions: nextReqs,
        equipment: prev.equipment,
        partners: prev.partners,
        inventoryAuditLogs: prev.inventoryAuditLogs,
        inventoryWriteOffs: prev.inventoryWriteOffs,
      }, prev.currentUser?.id).catch((err) => reportSyncError('procurementSlice', err));
      return { ...prev, requisitions: nextReqs };
    });
  };

  const createPartner = (partnerData: Omit<Partner, 'id'> & { id?: string }) => {
    const resolvedId = partnerData.id && !partnerData.id.startsWith('PARTNER-') && !partnerData.id.startsWith('CNT-')
      ? partnerData.id
      : `TER-${Date.now()}`;
    const newPartner: Partner = { ...partnerData, id: resolvedId } as Partner;
    deps.setState((prev) => ({ ...prev, partners: [newPartner, ...prev.partners] }));
    deps.notify('success', 'Tercero Registrado', `${(newPartner as any).nombre || newPartner.name} registrado en terceros.`);
    return newPartner;
  };

  const updatePartner = (id: string, data: Partial<Partner>) => {
    deps.setState((prev) => ({
      ...prev,
      partners: prev.partners.map((p) => (p.id === id ? { ...p, ...data } : p)),
    }));
    deps.notify('success', 'Proveedor Actualizado', 'Estado de homologación y datos guardados.');
  };

  const upsertPurchaseOrderRecord = (po: PurchaseOrder) => {
    deps.setState((prev) => {
      const exists = prev.purchaseOrders.some((p) => p.id === po.id);
      const nextPOs = exists
        ? prev.purchaseOrders.map((p) => (p.id === po.id ? po : p))
        : [po, ...prev.purchaseOrders];
      return { ...prev, purchaseOrders: nextPOs };
    });
    upsertGranularDoc(GRANULAR_COLLECTIONS.purchaseOrders, po, deps.getState().currentUser?.id).catch((err) =>
      reportSyncError('procurementSlice', err)
    );
  };

  const createInventoryWriteOff = (
    solicitud: Omit<InventoryWriteOffRequest, 'id' | 'fechaSolicitud'>
  ): InventoryWriteOffRequest => {
    const newReq: InventoryWriteOffRequest = {
      ...solicitud,
      id: `WO-${Date.now()}`,
      fechaSolicitud: new Date().toISOString(),
    };
    deps.setState((prev) => ({
      ...prev,
      inventoryWriteOffs: [newReq, ...prev.inventoryWriteOffs],
    }));
    return newReq;
  };

  const approveInventoryWriteOff = (id: string, approverId: string, approverName: string) => {
    const state = deps.getState();
    const target = state.inventoryWriteOffs.find((w) => w.id === id);
    if (!target) return;

    const currentUser = state.currentUser;
    if (!currentUser || (currentUser.role !== 'gerente_general' && currentUser.role !== 'admin_sistemas')) {
      deps.notify('urgent', 'Acceso Denegado', 'Solo Gerencia General o Administrador de Sistemas puede aprobar bajas de inventario.');
      return;
    }

    if (target.solicitanteId && currentUser.id === target.solicitanteId) {
      deps.notify('urgent', 'Segregación de Funciones (SoD)', 'El solicitante de la baja de inventario no puede auto-aprobarla.');
      return;
    }

    const targetProd = state.products.find((p) => p.id === target.productId || p.sku === target.productSku);
    if (!targetProd || (targetProd.realStock || 0) < target.cantidad || (targetProd.availableStock || 0) < target.cantidad) {
      deps.notify(
        'urgent',
        'Stock Insuficiente para Baja',
        `No hay existencias suficientes de ${target.productSku} para dar de baja ${target.cantidad} ${target.unidad}.`
      );
      return;
    }

    recordKardexAndStockAtomic({
      warehouseId: 'wh-central',
      sku: target.productSku,
      productId: target.productId,
      productName: target.productName,
      deltaQty: -target.cantidad,
      unitCost: targetProd.costPriceCOP || 0,
      type: 'BAJA_INVENTARIO',
      referenceId: target.codigoSolicitud,
      actorName: approverName || currentUser.name,
      actorUserId: approverId || currentUser.id,
    }).catch((err) => reportSyncError('procurementSlice', err));

    deps.setState((prev) => {
      const updatedWriteOffs = prev.inventoryWriteOffs.map((w) =>
        w.id === id
          ? {
              ...w,
              estado: 'APROBADO_GERENCIA' as const,
              aprobadoPorId: approverId || currentUser.id,
              aprobadoPorNombre: approverName || currentUser.name,
              fechaAprobacion: new Date().toISOString().split('T')[0],
            }
          : w
      );
      const updatedProducts = prev.products.map((p) => {
        if (p.id === target.productId || p.sku === target.productSku) {
          return {
            ...p,
            availableStock: (p.availableStock || 0) - target.cantidad,
            realStock: (p.realStock || 0) - target.cantidad,
          };
        }
        return p;
      });
      syncModuleToCloud('procurement', {
        purchaseOrders: prev.purchaseOrders,
        requisitions: prev.requisitions,
        equipment: prev.equipment,
        partners: prev.partners,
        inventoryAuditLogs: prev.inventoryAuditLogs,
        inventoryWriteOffs: updatedWriteOffs,
      }, currentUser.id).catch((err) => reportSyncError('procurementSlice', err));
      return { ...prev, inventoryWriteOffs: updatedWriteOffs, products: updatedProducts };
    });
  };

  const rejectInventoryWriteOff = (id: string, reason: string) => {
    deps.setState((prev) => ({
      ...prev,
      inventoryWriteOffs: prev.inventoryWriteOffs.map((w) =>
        w.id === id ? { ...w, estado: 'RECHAZADO_GERENCIA' as const, motivoRechazo: reason } : w
      ),
    }));
  };

  return {
    deleteRequisition,
    deletePartner,
    createRequisition,
    updateRequisition,
    createPartner,
    updatePartner,
    upsertPurchaseOrderRecord,
    createInventoryWriteOff,
    approveInventoryWriteOff,
    rejectInventoryWriteOff,
  };
}
