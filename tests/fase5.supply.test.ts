import { describe, it, expect, vi } from 'vitest';

vi.mock('../src/core/services/granularRepositories', () => ({
  GRANULAR_COLLECTIONS: {
    purchaseOrders: 'purchase_orders',
    requisitions: 'requisitions',
    equipment: 'equipment',
  },
  deleteGranularDoc: vi.fn().mockResolvedValue(undefined),
  getNextAtomicConsecutive: vi.fn().mockResolvedValue({ formattedCode: 'PO-2026-001' }),
  upsertGranularDoc: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/core/services/bloqueB2Repositories', () => ({
  recordKardexAndStockAtomic: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/core/services/firestoreSyncService', () => ({
  syncModuleToCloud: vi.fn().mockResolvedValue(undefined),
  syncInventoryToCloud: vi.fn().mockResolvedValue(undefined),
  syncUserToCloud: vi.fn().mockResolvedValue(undefined),
  deleteUserFromCloud: vi.fn().mockResolvedValue(undefined),
  markEntityAsDeletedPermanent: vi.fn(),
  unmarkEntityAsDeletedPermanent: vi.fn(),
  isEntityDeletedPermanent: vi.fn().mockReturnValue(false),
}));

vi.mock('../src/core/services/auditService', () => ({
  recordAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/core/services/backupService', () => ({
  createSystemBackup: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('../src/core/storage/idbStorage', () => ({
  saveStateToIdb: vi.fn().mockResolvedValue(undefined),
  loadStateFromIdb: vi.fn().mockResolvedValue(null),
}));

vi.mock('../src/core/services/undoRedoService', () => ({
  undoRedoService: {
    recordAction: vi.fn(),
  },
}));

vi.mock('../src/core/services/trmService', () => ({
  getStoredTRM: vi.fn().mockReturnValue(4000),
}));

import { createProcurementActions } from '../src/core/storage/domains/procurementSlice';
import {
  calculateWeightedAverageCostCOP,
  calculateOemLandedCost,
  validateThreeWayMatch,
  reconcileStockReceipt,
} from '../src/core/services/inventoryCostEngine';
import type { DueDiligenceRecord } from '../src/types/compliance';

function createMockDeps(initialUser = { id: 'USR-COMP', name: 'Comprador', role: 'compras' as const }) {
  let state: any = {
    currentUser: initialUser,
    purchaseOrders: [],
    requisitions: [],
    projects: [],
    products: [],
    equipment: [],
    partners: [{ id: 'SUP-01', name: 'Proveedor Homologado S.A.S.', taxId: '900123456-1', type: 'supplier' }],
    inventoryAuditLogs: [],
    inventoryWriteOffs: [],
  };
  const notify = vi.fn();
  const deps: any = {
    getState: () => state,
    setState: (updater: any) => {
      state = typeof updater === 'function' ? updater(state) : { ...state, ...updater };
    },
    notify,
  };
  return { deps, getState: () => state, notify };
}

const validDueDiligence: DueDiligenceRecord = {
  id: 'DD-01',
  entityId: 'SUP-01',
  entityName: 'Proveedor Homologado S.A.S.',
  entityDocument: '900123456-1',
  counterpartyType: 'supplier',
  status: 'APROBADO',
  beneficialOwners: [],
  originOfFundsDeclared: true,
  screeningChecks: [],
  riskLevel: 'bajo',
  expiresAt: '2099-12-31',
  createdBy: 'USR-COMPLIANCE',
  createdAt: '2026-01-01T00:00:00Z',
};

describe('Fase 5 Supply Chain — SAGRILAFT, GM SoD, Cost Engine, 3-Way Match & WriteOffs', () => {
  it('blocks createPurchaseOrder when supplier lacks approved SAGRILAFT/PTEE due diligence', () => {
    const { deps, getState } = createMockDeps();
    const actions = createProcurementActions(deps);

    const res = actions.createPurchaseOrder(
      {
        supplierId: 'SUP-01',
        supplierName: 'Proveedor Homologado S.A.S.',
        supplierHomologated: true,
        date: '2026-11-25',
        currency: 'USD',
        totalAmountUSD: 500,
        totalAmountCOP: 2000000,
        qualityCertificateRequired: false,
        qualityCertificateAttached: false,
        physicalReceiptDone: false,
        technicalQualityInspectionDone: false,
        items: [],
      },
      { dueDiligenceRecords: [] }
    );

    expect(res.success).toBe(false);
    expect(getState().purchaseOrders).toHaveLength(0);
  });

  it('creates PO > USD $2,000 in pending_gm_approval with gmApproved=false and enforces SoD on approval', () => {
    const { deps, getState, notify } = createMockDeps({ id: 'USR-MGR', name: 'Gerente Creador', role: 'gerente_general' as any });
    const actions = createProcurementActions(deps);

    const res = actions.createPurchaseOrder(
      {
        supplierId: 'SUP-01',
        supplierName: 'Proveedor Homologado S.A.S.',
        supplierTaxId: '900123456-1',
        supplierHomologated: true,
        date: '2026-11-25',
        currency: 'USD',
        totalAmountUSD: 2500,
        totalAmountCOP: 10000000,
        qualityCertificateRequired: false,
        qualityCertificateAttached: false,
        physicalReceiptDone: false,
        technicalQualityInspectionDone: false,
        items: [],
      },
      { dueDiligenceRecords: [validDueDiligence] }
    );

    expect(res.success).toBe(true);
    expect(res.requiresGMApproval).toBe(true);
    const po = getState().purchaseOrders[0];
    expect(po.status).toBe('pending_gm_approval');
    expect(po.gmApproved).toBe(false);
    expect(po.createdByUserId).toBe('USR-MGR');

    // SoD: creator cannot self-approve even if role is gerente_general
    actions.approvePurchaseOrderGM(po.id, { dueDiligenceRecords: [validDueDiligence] });
    expect(getState().purchaseOrders[0].gmApproved).toBe(false);
    expect(notify).toHaveBeenCalledWith('urgent', 'Segregación de Funciones (SoD)', expect.any(String));

    // Distinct GM approves successfully
    deps.setState({ currentUser: { id: 'USR-GM-2', name: 'Gerente General Dos', role: 'gerente_general' } });
    actions.approvePurchaseOrderGM(po.id, { dueDiligenceRecords: [validDueDiligence] });
    expect(getState().purchaseOrders[0].gmApproved).toBe(true);
    expect(getState().purchaseOrders[0].status).toBe('approved');
    expect(getState().purchaseOrders[0].gmApprovedBy).toBe('Gerente General Dos');
  });

  it('computes weighted average cost COP accurately', () => {
    const avg = calculateWeightedAverageCostCOP({
      prevQty: 10,
      prevUnitCostCOP: 100000,
      incomingQty: 10,
      incomingUnitCostCOP: 200000,
    });
    expect(avg).toBe(150000);
  });

  it('computes full OEM Landed Cost including insurance, VAT, and customs broker', () => {
    const { totalLandedCostCOP, unitLandedCostCOP } = calculateOemLandedCost({
      fobUsd: 1000,
      freightUsd: 200,
      insuranceUsd: 50,
      trm: 4000,
      tariffCop: 500000,
      importVatCop: 950000,
      customsBrokerCop: 300000,
      localFreightCop: 250000,
      unitsReceived: 10,
    });
    expect(totalLandedCostCOP).toBe(7000000);
    expect(unitLandedCostCOP).toBe(700000);
  });

  it('validates 3-Way Match (PO vs Receipt vs Invoice) within tolerance and blocks discrepancies', () => {
    const po: any = {
      orderNumber: 'PO-2026-010',
      currency: 'COP',
      items: [{ sku: 'CAB-52', qty: 2, orderedQty: 2, receivedQty: 0, unitPriceCOP: 500000, unitPriceUSD: 125 }],
    };

    const fail = validateThreeWayMatch({
      po,
      itemReceipts: [{ sku: 'CAB-52', receivedQty: 2 }],
      invoiceNumber: 'FE-100',
      invoiceTotalCOP: 1500000,
    });
    expect(fail.matched).toBe(false);

    const ok = validateThreeWayMatch({
      po,
      itemReceipts: [{ sku: 'CAB-52', receivedQty: 2 }],
      invoiceNumber: 'FE-100',
      invoiceTotalCOP: 1020000,
    });
    expect(ok.matched).toBe(true);
  });

  it('reconciles stock and updates costPriceCOP without hiding negative availableStock', () => {
    const { updatedProducts } = reconcileStockReceipt({
      currentProducts: [
        {
          id: 'P1',
          sku: 'CAB-52',
          name: 'Cable 52mm',
          category: 'Cables',
          unit: 'm',
          costPriceCOP: 100000,
          costPriceUSD: 25,
          realStock: 10,
          reservedStock: 2,
          availableStock: 8,
          minStock: 1,
          isCriticalSpare: true,
          isHomologatedITK: true,
          locationName: 'Almacén Central',
          shelf: 'A-01',
        },
      ],
      itemsReceived: [{ sku: 'CAB-52', qty: 10, unitPriceCOP: 200000 }],
      currency: 'COP',
    });

    expect(updatedProducts[0].realStock).toBe(20);
    expect(updatedProducts[0].availableStock).toBe(18);
    expect(updatedProducts[0].costPriceCOP).toBe(150000);
  });

  it('enforces SoD and prevents negative inventory on inventory_writeoffs approval', () => {
    const { deps, getState, notify } = createMockDeps({ id: 'USR-ALM', name: 'Almacenista', role: 'gerente_general' as any });
    deps.setState({
      products: [
        {
          id: 'P1',
          sku: 'CAB-52',
          name: 'Cable 52mm',
          unit: 'm',
          realStock: 3,
          reservedStock: 0,
          availableStock: 3,
          costPriceCOP: 100000,
          costPriceUSD: 25,
        },
      ],
    });
    const actions = createProcurementActions(deps);

    const wo = actions.createInventoryWriteOff({
      codigoSolicitud: 'BAJA-2026-001',
      productId: 'P1',
      productSku: 'CAB-52',
      productName: 'Cable 52mm',
      cantidad: 5,
      unidad: 'm',
      motivo: 'RETAZO_INUTILIZABLE',
      descripcionDetallada: 'Retazo no reutilizable',
      centroCostosProyectoCodigo: 'ITK-STC-01',
      solicitanteId: 'USR-ALM',
      solicitanteNombre: 'Almacenista',
      solicitanteCargo: 'Almacenista General',
      estado: 'PENDIENTE_APROBACION_GERENCIA',
      valorEstimadoCOP: 500000,
    });

    // Self-approval blocked by SoD
    actions.approveInventoryWriteOff(wo.id, 'USR-ALM', 'Almacenista');
    expect(getState().inventoryWriteOffs[0].estado).toBe('PENDIENTE_APROBACION_GERENCIA');
    expect(notify).toHaveBeenCalledWith('urgent', 'Segregación de Funciones (SoD)', expect.any(String));

    // Distinct GM blocked because requested write-off (5) exceeds availableStock (3)
    deps.setState({ currentUser: { id: 'USR-GM-2', name: 'Gerente Dos', role: 'gerente_general' } });
    actions.approveInventoryWriteOff(wo.id, 'USR-GM-2', 'Gerente Dos');
    expect(getState().inventoryWriteOffs[0].estado).toBe('PENDIENTE_APROBACION_GERENCIA');
    expect(notify).toHaveBeenCalledWith('urgent', 'Stock Insuficiente para Baja', expect.any(String));
  });
});
