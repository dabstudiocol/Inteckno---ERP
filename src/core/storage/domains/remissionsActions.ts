import { applyProjectCostEntry } from '../../services/projectFinancialEngine';
import {
  checkMetrologyDispatchBlock,
  calculateRemissionReturn,
  calculateRestockedProducts,
} from '../../services/remissionOperationsService';
import {
  syncProductChangeToExcelOnline,
  appendDispatchToExcelSalidas,
  appendReturnToExcelEntradas,
} from '../../services/m365Sync';
import {
  GRANULAR_COLLECTIONS,
  getNextAtomicConsecutive,
  upsertGranularDoc,
} from '../../services/granularRepositories';
import { recordKardexAndStockAtomic } from '../../services/bloqueB2Repositories';
import { createRemissionAtomicWithConsecutive } from '../../services/atomicDomainTransactions';
import { reportSyncError } from '../../services/syncErrorReporter';
import type { MetrologicalInstrumentInput } from '../../../utils/calibrationUtils';
import type { ErpSliceDeps } from '../erpStoreTypes';
import type { DispatchRemission, RemissionItem } from '../../../types';

type DispatchInput = Omit<
  DispatchRemission,
  | 'id'
  | 'remissionNumber'
  | 'status'
  | 'totalDispatchedItems'
  | 'totalReturnedItems'
  | 'totalConsumedValueUSD'
  | 'totalConsumedValueCOP'
>;

type ReturnItemInput = {
  id: string;
  qtyReturned: number;
  condition?: RemissionItem['condition'];
  notes?: string;
};

type ReturnSignature = {
  signatureUrl?: string;
  timestamp?: string;
  signerName?: string;
  signerDoc?: string;
};

export function createRemissionsActions(deps: ErpSliceDeps) {
  const setAllRemissions = (newRemissions: DispatchRemission[]) => {
    deps.setState((prev) => ({ ...prev, remissions: newRemissions }));
  };

  const createDispatchRemission = (remData: DispatchInput) => {
    const state = deps.getState();
    const metrologyCalibrations =
      (state as unknown as { metrologyCalibrations?: MetrologicalInstrumentInput[] })
        .metrologyCalibrations || [];
    const metrologyCheck = checkMetrologyDispatchBlock(
      state.equipment,
      remData.items,
      metrologyCalibrations
    );
    if (metrologyCheck.hasExpiredTools) {
      deps.notify('urgent', 'BLOQUEO METROLÓGICO NDT', metrologyCheck.errorMessage || 'Equipo con calibración vencida.');
      return { success: false, remissionNumber: '' };
    }

    const remissionId = `REM-${crypto.randomUUID()}`;
    const remissionNumber = `REM-OUT-${new Date().getFullYear()}-${remissionId.slice(-6).toUpperCase()}`;
    const totalDispatched = remData.items.reduce((acc, it) => acc + (Number(it.qtyDispatched) || 0), 0);

    const newRemission: DispatchRemission = {
      ...remData,
      id: remissionId,
      remissionNumber,
      userId: remData.responsibleTechnicianId,
      status: 'en_campo',
      totalDispatchedItems: totalDispatched,
      totalReturnedItems: 0,
      totalConsumedValueUSD: 0,
      totalConsumedValueCOP: 0,
      items: remData.items.map((it) => {
        const prod = state.products.find((p) => p.id === it.productId || p.sku === it.sku);
        const suggested = it.suggestedUnitCostCOP || it.unitCostCOP || prod?.costPriceCOP || 0;
        const approved = it.approvedCostCOP !== undefined && it.approvedCostCOP !== null ? Number(it.approvedCostCOP) : suggested;
        return {
          ...it,
          suggestedUnitCostCOP: suggested,
          approvedCostCOP: approved,
          unitCostCOP: approved,
          imputedToProjectCost: Boolean(remData.projectId),
        };
      }),
    };

    // Transacción Atómica T8: consecutivo único counters/REM + escritura de remisión + audit_logs
    createRemissionAtomicWithConsecutive({
      remission: newRemission as unknown as Record<string, unknown> & { id: string },
      actorId: deps.getState().currentUser?.id || remData.responsibleTechnicianId || 'system',
      actorName: deps.getState().currentUser?.name || remData.responsibleTechnicianName || 'Almacén Inteckno',
    })
      .then((res) => {
        if (!res.ok) {
          reportSyncError('remissionsActions:T8', new Error(res.userMessage));
          return;
        }
        deps.setState((prev) => ({
          ...prev,
          remissions: prev.remissions.map((r) =>
            r.id === newRemission.id ? { ...r, remissionNumber: res.data.remissionNumber } : r
          ),
        }));
      })
      .catch((err) => reportSyncError('remissionsActions:T8', err));

    deps.setState((prev) => {
      const updatedProducts = prev.products.map((p) => {
        const item = remData.items.find((it) => it.productId === p.id || it.sku === p.sku);
        if (!item) return p;
        const newStock = Math.max(0, p.realStock - (Number(item.qtyDispatched) || 0));
        return {
          ...p,
          realStock: newStock,
          availableStock: Math.max(0, newStock - p.reservedStock),
          userId: remData.responsibleTechnicianId,
          custodianUserId: remData.responsibleTechnicianId,
          custodianName: remData.responsibleTechnicianName,
          projectId: remData.projectId,
          projectCodeAllocation: remData.projectCode || p.projectCodeAllocation,
          remissionId: newRemission.id,
          activeRemissionId: newRemission.id,
          loanStatus: 'DISPATCHED_TO_PROJECT',
        };
      });

      const updatedEquipment = prev.equipment.map((eq) => {
        const item = remData.items.find((it) => it.productId === eq.id || it.sku === eq.code);
        if (!item) return eq;
        return {
          ...eq,
          status: 'assigned_in_field' as const,
          assignedProjectId: remData.projectId,
          assignedProjectCode: remData.projectCode,
          assignedUserId: remData.responsibleTechnicianId,
          assignedUserName: remData.responsibleTechnicianName,
          loanDate: remData.departureDate,
          expectedReturnDate: remData.expectedReturnDate,
        };
      });

      const updatedProjects = prev.projects.map((prj) => {
        if (prj.id !== remData.projectId && prj.code !== remData.projectCode) return prj;
        let currentPrj = prj;
        remData.items.forEach((it, idx) => {
          const prod = prev.products.find((p) => p.id === it.productId || p.sku === it.sku);
          const isTool = prev.equipment.some((eq) => eq.id === it.productId || eq.code === it.sku);
          if (isTool) return;
          const qty = Number(it.qtyDispatched) || 0;
          const unitCostCOP =
            it.approvedCostCOP !== undefined && it.approvedCostCOP !== null
              ? Number(it.approvedCostCOP)
              : it.unitCostCOP || prod?.costPriceCOP || 0;
          const itemTotalCOP = qty * unitCostCOP;
          if (itemTotalCOP > 0) {
            const lineId = (it as { id?: string }).id || it.sku || `line-${idx + 1}`;
            currentPrj = applyProjectCostEntry(currentPrj, {
              originType: 'DISPATCH_REMISSION',
              originId: newRemission.id,
              originLineId: lineId,
              entryNature: 'PROVISIONAL',
              itemCode: it.itemCode || remData.itemCode,
              category: 'repuestos_fabricacion',
              concept: `Salida Almacén (${remissionNumber}) - ${it.name || it.sku}`,
              unit: 'unid',
              quantity: qty,
              unitCostCOP,
              totalCostCOP: itemTotalCOP,
              costType: 'directo',
              date: remData.departureDate || new Date().toISOString().split('T')[0],
              observations: `[Provisional] Salida a obra por Remisión ${remissionNumber}. Responsable: ${remData.responsibleTechnicianName}.`,
            }).project;
          }
        });
        return currentPrj;
      });

      return { ...prev, products: updatedProducts, equipment: updatedEquipment, projects: updatedProjects, remissions: [newRemission, ...prev.remissions] };
    });

    const currentUser = deps.getState().currentUser;
    const defaultWarehouseId = (remData as { warehouseId?: string }).warehouseId || 'wh-central';

    for (const item of remData.items) {
      const p = state.products.find((prod) => prod.id === item.productId || prod.sku === item.sku);
      const qty = Number(item.qtyDispatched) || 0;
      const itemWh = (item as { warehouseId?: string }).warehouseId || (p as { warehouseId?: string } | undefined)?.warehouseId || defaultWarehouseId;
      if (itemWh && item.sku && qty > 0) {
        recordKardexAndStockAtomic({
          warehouseId: itemWh,
          sku: item.sku,
          productId: p?.id || item.productId,
          productName: p?.name || item.name || item.sku,
          deltaQty: -qty,
          unitCost: item.approvedCostCOP || item.unitCostCOP || p?.costPriceCOP || 0,
          type: 'DESPACHO_REMISION',
          referenceId: remissionNumber,
          actorName: currentUser?.name || remData.responsibleTechnicianName || 'Almacén ITK',
          actorUserId: currentUser?.id,
        }).catch((err) => reportSyncError('remissionsActions', err));
      }
      if (p) {
        const newStock = Math.max(0, p.realStock - qty);
        deps.recordInventoryAuditLog({
          productId: p.id,
          productSku: p.sku,
          productName: p.name,
          userId: currentUser?.id || 'USR-001',
          userName: currentUser?.name || 'Almacén ITK',
          userEmail: currentUser?.email || 'almacen@inteckno.com',
          source: 'erp_web',
          previousStock: p.realStock,
          newStock,
          delta: -qty,
          reason: `Despacho por Remisión ${remissionNumber} a cargo de ${remData.responsibleTechnicianName}`,
          projectCode: remData.projectCode,
        });
        syncProductChangeToExcelOnline(p.sku, newStock).catch((err) => reportSyncError('remissionsActions', err));
      }
    }

    appendDispatchToExcelSalidas({
      remissionNumber,
      departureDate: remData.departureDate,
      projectCode: remData.projectCode,
      responsibleTechnicianName: remData.responsibleTechnicianName,
      notes: remData.notes,
      items: remData.items.map((it) => ({ sku: it.sku, name: it.name, qtyDispatched: it.qtyDispatched, unit: it.unit })),
    }).catch((err) => reportSyncError('remissionsActions', err));

    deps.notify('success', 'Remisión de Salida Generada', `${remissionNumber}: ${totalDispatched} artículos despachados a ${remData.projectCode} a cargo de ${remData.responsibleTechnicianName}.`);
    return { success: true, remissionNumber };
  };

  const processReturnRemission = (
    remissionId: string,
    returnedItems: ReturnItemInput[],
    returnNotes: string,
    returnDate: string = new Date().toISOString().split('T')[0],
    returnSignature?: ReturnSignature
  ) => {
    const state = deps.getState();
    const remission = state.remissions.find((r) => r.id === remissionId);
    if (!remission) return { success: false, consumedCostUSD: 0, consumedCostCOP: 0 };

    const { updatedItems, consumedCostUSD, consumedCostCOP, totalReturned, allReturned } =
      calculateRemissionReturn(remission.items, returnedItems);
    const returnNumber = `REM-IN-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

    deps.setState((prev) => {
      const updatedProducts = calculateRestockedProducts(prev.products, updatedItems);
      const equipmentUsageCostItems: Array<{ concept: string; actualQuantity: number; actualUnitCost: number; actualTotal: number; observations: string }> = [];

      const updatedEquipment = prev.equipment.map((eq) => {
        const retItem = updatedItems.find((it) => it.productId === eq.id || it.sku === eq.code);
        if (!retItem || retItem.qtyReturned <= 0) return eq;
        const departureMs = remission.departureDate ? new Date(remission.departureDate).getTime() : 0;
        const returnMs = returnDate ? new Date(returnDate).getTime() : 0;
        const daysUsed = departureMs > 0 && returnMs >= departureMs ? Math.max(1, Math.ceil((returnMs - departureMs) / 86400000)) : 1;
        const dailyRate = Number(eq.dailyUsageCostCOP) || 0;
        const toolUsageCOP = daysUsed * dailyRate;
        if (toolUsageCOP > 0) {
          equipmentUsageCostItems.push({
            concept: `Depreciación / Uso de Equipo: ${eq.name} (${eq.code}) - ${daysUsed} días @ ${dailyRate.toLocaleString('es-CO')}/día`,
            actualQuantity: daysUsed,
            actualUnitCost: dailyRate,
            actualTotal: toolUsageCOP,
            observations: `Liquidado al retorno de Remisión ${remission.remissionNumber} (Retorno ${returnNumber}). Eje 5 HSEQ.`,
          });
        }
        return { ...eq, status: 'available' as const, assignedProjectId: undefined, assignedProjectCode: undefined, assignedUserId: undefined, assignedUserName: undefined };
      });

      const updatedProjects = prev.projects.map((prj) => {
        if (prj.id !== remission.projectId && prj.code !== remission.projectCode) return prj;
        let currentPrj = prj;
        updatedItems.forEach((it, idx) => {
          if (it.qtyConsumed > 0) {
            const itemTotalCOP = Math.round(Number(it.qtyConsumed) * Number(it.unitCostCOP || 0));
            const lineId = (it as { id?: string }).id || it.sku || `line-${idx + 1}`;
            currentPrj = applyProjectCostEntry(currentPrj, {
              originType: 'RETURN_REMISSION',
              originId: returnNumber,
              originLineId: lineId,
              entryNature: 'ACTUAL',
              itemCode: it.itemCode || remission.itemCode,
              category: 'repuestos_fabricacion',
              concept: `Consumo Almacén (${remission.remissionNumber} / Ret: ${returnNumber}) - ${it.name}`,
              unit: 'unid',
              quantity: it.qtyConsumed,
              unitCostCOP: Number(it.unitCostCOP || 0),
              totalCostCOP: itemTotalCOP,
              costType: 'directo',
              date: returnDate || new Date().toISOString().split('T')[0],
              invoiceNumber: returnNumber,
              observations: `Liquidación final de consumo neto en obra (${returnNotes || 'Sin notas adicionales'}).`,
            }).project;
          }
        });
        equipmentUsageCostItems.forEach((tc, tIdx) => {
          currentPrj = applyProjectCostEntry(currentPrj, {
            originType: 'RETURN_REMISSION',
            originId: returnNumber,
            originLineId: `tool-usage-${tIdx + 1}`,
            entryNature: 'ACTUAL',
            category: 'consumibles_taller',
            concept: tc.concept,
            unit: 'Días',
            quantity: tc.actualQuantity,
            unitCostCOP: tc.actualUnitCost,
            totalCostCOP: tc.actualTotal,
            costType: 'directo',
            date: returnDate || new Date().toISOString().split('T')[0],
            observations: tc.observations,
          }).project;
        });
        return currentPrj;
      });

      const updatedRemissions = prev.remissions.map((r) =>
        r.id === remissionId
          ? {
              ...r,
              returnRemissionNumber: returnNumber,
              actualReturnDate: returnDate,
              status: allReturned ? ('retornado_total' as const) : ('retornado_parcial' as const),
              items: updatedItems,
              totalReturnedItems: totalReturned,
              totalConsumedValueUSD: consumedCostUSD,
              totalConsumedValueCOP: consumedCostCOP,
              returnNotes,
              returnSignatureUrl: returnSignature?.signatureUrl,
              returnSignedAt: returnSignature?.timestamp,
              returnSignerName: returnSignature?.signerName,
              returnSignerDoc: returnSignature?.signerDoc,
            }
          : r
      );

      return { ...prev, products: updatedProducts, equipment: updatedEquipment, projects: updatedProjects, remissions: updatedRemissions };
    });

    getNextAtomicConsecutive({
      counterKey: 'REM_IN',
      prefix: 'REM-IN',
      padLength: 3,
      includeYear: true,
      actorId: state.currentUser?.id || 'system',
    })
      .then(({ formattedCode }) => {
        deps.setState((prev) => ({
          ...prev,
          remissions: prev.remissions.map((r) => (r.id === remissionId ? { ...r, returnRemissionNumber: formattedCode } : r)),
        }));
        const updatedRem = deps.getState().remissions.find((r) => r.id === remissionId);
        if (updatedRem) {
          upsertGranularDoc(GRANULAR_COLLECTIONS.remissions, { ...updatedRem, returnRemissionNumber: formattedCode }, state.currentUser?.id)
            .catch((err) => reportSyncError('remissionsActions', err));
        }
      })
      .catch((err) => reportSyncError('remissionsActions', err));

    const currentUser = state.currentUser;
    const defaultWarehouseId = (remission as { warehouseId?: string }).warehouseId || 'wh-central';

    for (const item of updatedItems) {
      if (item.qtyReturned <= 0) continue;
      const p = state.products.find((prod) => prod.id === item.productId || prod.sku === item.sku);
      const itemWh = (item as { warehouseId?: string }).warehouseId || (p as { warehouseId?: string } | undefined)?.warehouseId || defaultWarehouseId;
      if (itemWh && item.sku) {
        recordKardexAndStockAtomic({
          warehouseId: itemWh,
          sku: item.sku,
          productId: p?.id || item.productId,
          productName: p?.name || item.name || item.sku,
          deltaQty: item.qtyReturned,
          unitCost: item.unitCostCOP || p?.costPriceCOP || 0,
          type: 'REINGRESO_REMISION',
          referenceId: returnNumber,
          actorName: currentUser?.name || remission.responsibleTechnicianName || 'Almacén ITK',
          actorUserId: currentUser?.id,
        }).catch((err) => reportSyncError('remissionsActions', err));
      }
      if (p) {
        const newStock = p.realStock + item.qtyReturned;
        deps.recordInventoryAuditLog({
          productId: p.id,
          productSku: p.sku,
          productName: p.name,
          userId: currentUser?.id || 'USR-001',
          userName: currentUser?.name || 'Almacén ITK',
          userEmail: currentUser?.email || 'almacen@inteckno.com',
          source: 'erp_web',
          previousStock: p.realStock,
          newStock,
          delta: item.qtyReturned,
          reason: `Reingreso a bodega por ${returnNumber} (Retorno de campo ${remission.projectCode})`,
          projectCode: remission.projectCode,
        });
        syncProductChangeToExcelOnline(p.sku, newStock).catch((err) => reportSyncError('remissionsActions', err));
      }
    }

    const returnedItemsList = updatedItems
      .filter((it) => it.qtyReturned > 0)
      .map((it) => ({ sku: it.sku, name: it.name, qty: it.qtyReturned, unit: it.unit, condition: it.condition }));
    if (returnedItemsList.length > 0) {
      appendReturnToExcelEntradas({
        referenceNumber: returnNumber,
        fecha: returnDate,
        proyecto: remission.projectCode,
        responsable: remission.responsibleTechnicianName,
        tipo: 'reingreso_campo',
        notes: returnNotes,
        items: returnedItemsList,
      }).catch((err) => reportSyncError('remissionsActions', err));
    }

    if (consumedCostUSD > 0) {
      deps.notify('urgent', 'Consumo Imputado al Proyecto', `${returnNumber}: Se liquidaron USD $${consumedCostUSD.toLocaleString()} (COP $${consumedCostCOP.toLocaleString()}) cargados al costo real de ${remission.projectCode}.`);
    } else {
      deps.notify('success', 'Reingreso Total de Herramientas', `${returnNumber}: Todos los equipos retornaron conformes a bodega central.`);
    }
    return { success: true, consumedCostUSD, consumedCostCOP };
  };

  return { setAllRemissions, createDispatchRemission, processReturnRemission };
}
