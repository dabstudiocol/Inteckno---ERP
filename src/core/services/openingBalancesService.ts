/**
 * SERVICIO DEL ASISTENTE DE ARRANQUE Y SALDOS INICIALES (SPRINT 0.5)
 * Permite migrar la operación real de Inteckno S.A.S. desde Excel/papel hacia Firestore
 * sin sembrar registros ficticios ni romper la numeración histórica:
 *  1. Consecutivos iniciales por tipo de documento (`counters/{key}`)
 *  2. Stock físico inicial y costo promedio por SKU/bodega (`erp_products` + `erp_kardex`)
 *  3. Costos históricos acumulados de proyectos en curso (con fecha de corte)
 *  4. Saldos de vacaciones a fecha de corte + últimas entregas de dotación/EPP (`employees`)
 *  5. Cartera abierta (CxC -> `milestones`) y Cuentas por Pagar abiertas (CxP -> `purchase_orders`)
 *  6. Fechas reales de última calibración metrológica (`equipment`)
 */

import { doc, getDoc, getDocs, collection, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';
import {
  GRANULAR_COLLECTIONS,
  upsertGranularDoc,
} from './granularRepositories';
import { atomicStockTransaction } from './firestoreSyncService';
import { recordAuditEvent } from './auditService';
import { createSystemBackup } from './backupService';
import { getStoredTRM } from './trmService';
import {
  BillingMilestone,
  EmployeeRecord,
  EquipmentTool,
  Partner,
  Product,
  Project,
  PurchaseOrder,
} from '../../types';

export interface CounterDefinition {
  counterKey: string;
  label: string;
  prefix: string;
  description: string;
  currentSeq: number;
  updatedAt?: string;
}

export const OFFICIAL_COUNTER_DEFINITIONS: Omit<CounterDefinition, 'currentSeq'>[] = [
  { counterKey: 'OC', label: 'Órdenes de Compra', prefix: 'PO', description: 'Último consecutivo histórico emitido en compras (ej. PO-2026-412 → ingresar 412)' },
  { counterKey: 'SOLPED', label: 'Requisiciones / SOLPED', prefix: 'REQ', description: 'Última solicitud interna de materiales' },
  { counterKey: 'REM', label: 'Remisiones de Almacén', prefix: 'REM-OUT', description: 'Última remisión de despacho a campo/obra' },
  { counterKey: 'FACT', label: 'Facturación de Hitos / CxC', prefix: 'FAC', description: 'Último número de factura comercial/proyecto' },
  { counterKey: 'DDR', label: 'Bitácora / Reporte Diario (DDR)', prefix: 'DDR', description: 'Último reporte diario de obra registrado' },
  { counterKey: 'OT', label: 'Órdenes de Trabajo (Mantenimiento)', prefix: 'OT', description: 'Última orden de trabajo de taller o campo' },
  { counterKey: 'DSE', label: 'Documento Soporte DIAN', prefix: 'DSE', description: 'Último consecutivo autorizado de Documento Soporte' },
  { counterKey: 'NIE', label: 'Nómina Electrónica DIAN', prefix: 'NIE', description: 'Último comprobante de nómina transmitido' },
];

export async function loadInitialCounters(): Promise<CounterDefinition[]> {
  const db = getFirebaseDb();
  const existingMap = new Map<string, { currentSeq?: number; value?: number; prefix?: string; updatedAt?: string }>();

  if (db) {
    try {
      const snap = await getDocs(collection(db, GRANULAR_COLLECTIONS.counters));
      snap.forEach((d) => {
        existingMap.set(d.id, d.data() as any);
      });
    } catch (err) {
      console.warn('[OpeningBalances] Error leyendo contadores:', err);
    }
  }

  return OFFICIAL_COUNTER_DEFINITIONS.map((def) => {
    const found = existingMap.get(def.counterKey);
    const seq = Number(found?.currentSeq ?? found?.value ?? 0);
    return {
      ...def,
      prefix: found?.prefix || def.prefix,
      currentSeq: Number.isFinite(seq) && seq >= 0 ? Math.trunc(seq) : 0,
      updatedAt: found?.updatedAt,
    };
  });
}

export async function saveInitialCountersBatch(params: {
  counters: { counterKey: string; prefix: string; currentSeq: number }[];
  actorId: string;
  actorName: string;
}): Promise<{ success: boolean; error?: string }> {
  const db = getFirebaseDb();
  if (!db) return { success: false, error: 'Firestore no inicializado.' };

  try {
    const now = new Date().toISOString();
    await Promise.all(
      params.counters.map((c) => {
        const cleanSeq = Math.max(0, Math.trunc(Number(c.currentSeq) || 0));
        return setDoc(
          doc(db, GRANULAR_COLLECTIONS.counters, c.counterKey),
          {
            id: c.counterKey,
            prefix: c.prefix.trim(),
            currentSeq: cleanSeq,
            updatedAt: now,
            updatedBy: params.actorId || 'system',
          },
          { merge: true }
        );
      })
    );

    await setDoc(
      doc(db, GRANULAR_COLLECTIONS.erpConfig, 'opening_balances_consecutives'),
      {
        id: 'opening_balances_consecutives',
        counters: params.counters.map((c) => ({
          counterKey: c.counterKey,
          prefix: c.prefix,
          currentSeq: Math.max(0, Math.trunc(Number(c.currentSeq) || 0)),
        })),
        updatedAt: now,
        updatedBy: params.actorId,
      },
      { merge: true }
    );

    recordAuditEvent({
      action: 'consecutives_opening_balance',
      module: 'saldos-iniciales',
      performedByUserId: params.actorId,
      performedByName: params.actorName,
      details: `Actualización de consecutivos iniciales: ${params.counters.map((c) => `${c.counterKey}=${c.currentSeq}`).join(', ')}`,
    }).catch(() => {});

    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error guardando consecutivos iniciales.' };
  }
}

export async function loadOpeningBalancesCutoffMetadata(): Promise<{
  cutoffDate?: string;
  lastUpdatedAt?: string;
  updatedByName?: string;
} | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, GRANULAR_COLLECTIONS.erpConfig, 'opening_balances_status'));
    if (snap.exists()) {
      return snap.data() as any;
    }
  } catch {}
  return null;
}

export async function markOpeningBalanceActivity(params: {
  cutoffDate: string;
  actorId: string;
  actorName: string;
  section: string;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    await setDoc(
      doc(db, GRANULAR_COLLECTIONS.erpConfig, 'opening_balances_status'),
      {
        id: 'opening_balances_status',
        cutoffDate: params.cutoffDate,
        lastSection: params.section,
        lastUpdatedAt: new Date().toISOString(),
        updatedBy: params.actorId,
        updatedByName: params.actorName,
      },
      { merge: true }
    );
  } catch {}
}

export async function applyInitialStockOpening(params: {
  product: Product;
  newStock: number;
  newAvgCostCOP: number;
  warehouseName: string;
  shelf: string;
  cutoffDate: string;
  actorId: string;
  actorName: string;
}): Promise<{ success: boolean; updatedProduct?: Product; error?: string }> {
  const db = getFirebaseDb();
  if (!db) return { success: false, error: 'Base de datos no disponible.' };

  const cleanStock = Math.max(0, Number(params.newStock) || 0);
  const cleanCostCOP = Math.max(0, Number(params.newAvgCostCOP) || 0);
  const currentTrm = getStoredTRM();
  const costUSD = currentTrm > 0 ? Number((cleanCostCOP / currentTrm).toFixed(2)) : (params.product.costPriceUSD || 0);
  const previousStock = Number(params.product.realStock) || 0;
  const delta = cleanStock - previousStock;

  try {
    const updatedProduct: Product = {
      ...params.product,
      realStock: cleanStock,
      reservedStock: Number(params.product.reservedStock) || 0,
      availableStock: Math.max(0, cleanStock - (Number(params.product.reservedStock) || 0)),
      costPriceCOP: cleanCostCOP,
      costPriceUSD: costUSD,
      locationName: params.warehouseName.trim() || params.product.locationName || 'Bodega Principal',
      shelf: params.shelf.trim() || params.product.shelf || 'N/A',
    };

    const okUpsert = await upsertGranularDoc(
      GRANULAR_COLLECTIONS.products,
      updatedProduct as Product & { id: string },
      params.actorId
    );
    if (!okUpsert) {
      return { success: false, error: 'No se pudo persistir el producto en Firestore.' };
    }

    const txRes = await atomicStockTransaction(params.product.id, delta, {
      productId: params.product.id,
      productSku: params.product.sku,
      productName: params.product.name,
      previousStock,
      newStock: cleanStock,
      delta,
      source: 'erp_web',
      movementType: 'AJUSTE',
      unitCostCOP: cleanCostCOP,
      totalCostCOP: cleanStock * cleanCostCOP,
      reason: `Saldo inicial de migración (Corte ${params.cutoffDate}) • Costo Prom. $${cleanCostCOP.toLocaleString('es-CO')} COP`,
      userId: params.actorId,
      userName: params.actorName,
      userEmail: '',
    });

    if (!txRes.success) {
      return { success: false, error: txRes.error || 'Fallo al registrar asiento de apertura en Kardex.' };
    }

    await markOpeningBalanceActivity({
      cutoffDate: params.cutoffDate,
      actorId: params.actorId,
      actorName: params.actorName,
      section: 'inventario_inicial',
    });

    recordAuditEvent({
      action: 'inventory_opening_balance',
      module: 'saldos-iniciales',
      performedByUserId: params.actorId,
      performedByName: params.actorName,
      targetEntityId: params.product.sku,
      details: `Saldo inicial SKU ${params.product.sku}: stock ${previousStock} -> ${cleanStock}, costo prom. $${cleanCostCOP.toLocaleString('es-CO')} COP (corte ${params.cutoffDate})`,
    }).catch(() => {});

    return { success: true, updatedProduct };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Error aplicando saldo inicial de inventario.' };
  }
}

export async function buildHistoricalProjectUpdate(params: {
  project: Project;
  cutoffDate: string;
  historicalCostCOP: number;
  historicalCommittedCOP: number;
  itemCode?: string;
  notes?: string;
  actorId: string;
  actorName: string;
}): Promise<Partial<Project>> {
  const cleanActual = Math.max(0, Number(params.historicalCostCOP) || 0);
  const cleanCommitted = Math.max(0, Number(params.historicalCommittedCOP) || 0);
  const openingRowId = `cost-opening-${params.project.id}`;
  const existingMatrix: any[] = Array.isArray(params.project.costMatrix) ? params.project.costMatrix : [];
  const filteredMatrix = existingMatrix.filter((row) => row.id !== openingRowId);

  const openingRow = {
    id: openingRowId,
    itemCode: params.itemCode?.trim() || 'APERTURA-HIST',
    category: 'Saldo Histórico Pre-ERP',
    costType: 'directo',
    concept: `Costo acumulado histórico previo al ERP (Corte ${params.cutoffDate})${params.notes ? ` — ${params.notes.trim()}` : ''}`,
    plannedAmount: cleanActual,
    plannedTotal: cleanActual,
    actualAmount: cleanActual,
    actualTotal: cleanActual,
    committedAmount: cleanCommitted,
    committedTotal: cleanCommitted,
    variance: 0,
    date: params.cutoffDate,
    originType: 'OPENING_BALANCE',
    createdBy: params.actorName,
  };

  await createSystemBackup(
    'projects',
    `Carga de costo histórico acumulado en proyecto ${params.project.code} (corte ${params.cutoffDate})`,
    params.project,
    params.actorId,
    params.actorName
  ).catch(() => {});

  await markOpeningBalanceActivity({
    cutoffDate: params.cutoffDate,
    actorId: params.actorId,
    actorName: params.actorName,
    section: 'proyectos_historicos',
  });

  recordAuditEvent({
    action: 'project_historical_cost_opening',
    module: 'saldos-iniciales',
    performedByUserId: params.actorId,
    performedByName: params.actorName,
    targetEntityId: params.project.id,
    details: `Costo histórico migrado en ${params.project.code} a corte ${params.cutoffDate}: Ejecutado $${cleanActual.toLocaleString('es-CO')} | Comprometido $${cleanCommitted.toLocaleString('es-CO')}`,
  }).catch(() => {});

  return {
    costMatrix: [openingRow, ...filteredMatrix],
    historicalCostCutoffDate: params.cutoffDate,
    updatedAt: new Date().toISOString(),
  };
}

export async function applyEmployeeOpeningBalances(params: {
  employee: EmployeeRecord;
  cutoffDate: string;
  vacationDaysAvailable: number;
  vacationDaysTaken: number;
  lastDotationDeliveryDate?: string;
  lastEppDeliveryDate?: string;
  actorId: string;
  actorName: string;
}): Promise<{ success: boolean; updatedEmployee?: EmployeeRecord; error?: string }> {
  const prevDays = Number(params.employee.vacationDaysAvailable) || 0;
  const nextDays = Number(params.vacationDaysAvailable) || 0;
  const nextTaken = Math.max(0, Number(params.vacationDaysTaken) || 0);

  const historyEntry = {
    id: `VAC-OPEN-${Date.now()}`,
    date: new Date().toISOString().split('T')[0],
    previousDays: prevDays,
    newDays: nextDays,
    daysTaken: nextTaken,
    cutoffDate: params.cutoffDate,
    reason: `Migración inicial de empresa (corte ${params.cutoffDate}) por ${params.actorName}`,
  };

  const updatedEmployee: EmployeeRecord = {
    ...params.employee,
    vacationDaysAvailable: nextDays,
    vacationDaysTaken: nextTaken,
    vacationCutoffDate: params.cutoffDate,
    lastDotationDeliveryDate: params.lastDotationDeliveryDate?.trim() || params.employee.lastDotationDeliveryDate,
    lastEppDeliveryDate: params.lastEppDeliveryDate?.trim() || params.employee.lastEppDeliveryDate,
    vacationAdjustmentHistory: [
      historyEntry,
      ...(params.employee.vacationAdjustmentHistory || []),
    ].slice(0, 50),
  };

  const ok = await upsertGranularDoc(GRANULAR_COLLECTIONS.employees, updatedEmployee, params.actorId);
  if (!ok) {
    return { success: false, error: 'No se pudo guardar en Cloud Firestore (employees).' };
  }

  await markOpeningBalanceActivity({
    cutoffDate: params.cutoffDate,
    actorId: params.actorId,
    actorName: params.actorName,
    section: 'rrhh_vacaciones_dotacion',
  });

  recordAuditEvent({
    action: 'employee_opening_balance',
    module: 'saldos-iniciales',
    performedByUserId: params.actorId,
    performedByName: params.actorName,
    targetEntityId: params.employee.id,
    details: `Saldo RRHH migrado para ${params.employee.name} (corte ${params.cutoffDate}): ${nextDays} días disponibles, dotación ${updatedEmployee.lastDotationDeliveryDate || 'N/R'}, EPP ${updatedEmployee.lastEppDeliveryDate || 'N/R'}`,
  }).catch(() => {});

  return { success: true, updatedEmployee };
}

export async function createOpeningAccountReceivableCxC(params: {
  project?: Project;
  clientName: string;
  clientNit: string;
  invoiceNumber: string;
  concept: string;
  amountCOP: number;
  dueDate: string;
  cutoffDate: string;
  actorId: string;
  actorName: string;
}): Promise<{ success: boolean; milestone?: BillingMilestone; error?: string }> {
  const cleanAmount = Math.max(0, Number(params.amountCOP) || 0);
  if (!params.invoiceNumber.trim() || !params.clientName.trim() || cleanAmount <= 0) {
    return { success: false, error: 'Número de factura, cliente y valor > 0 son obligatorios.' };
  }
  const currentTrm = getStoredTRM();
  const amountUSD = currentTrm > 0 ? Number((cleanAmount / currentTrm).toFixed(2)) : 0;

  const milestone: BillingMilestone = {
    id: `MS-OPEN-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
    projectId: params.project?.id || 'CARTERA-INICIAL',
    projectCode: params.project?.code || 'CARTERA-INICIAL',
    projectName: params.project?.name || 'Cartera Inicial Migrada',
    clientId: params.project?.clientId || '',
    clientNit: params.clientNit.trim(),
    clientName: params.clientName.trim(),
    milestoneIndex: 0,
    title: `${params.concept.trim() || 'Saldo CxC Inicial'} (Corte ${params.cutoffDate})`,
    percentage: 100,
    amountCOP: cleanAmount,
    amountUSD,
    dueDate: params.dueDate,
    acceptanceActSigned: true,
    acceptanceActSignedAt: params.cutoffDate,
    acceptanceActSignerName: params.actorName,
    acceptanceActSignerId: params.actorId,
    invoiceIssued: true,
    invoiceNumber: params.invoiceNumber.trim(),
    invoiceIssuedAt: params.cutoffDate,
    isPaid: false,
    paymentNotes: `Saldo inicial de cartera migrado con fecha de corte ${params.cutoffDate}`,
  };

  const ok = await upsertGranularDoc(GRANULAR_COLLECTIONS.milestones, milestone, params.actorId);
  if (!ok) return { success: false, error: 'Error persistiendo factura CxC en Firestore.' };

  await markOpeningBalanceActivity({
    cutoffDate: params.cutoffDate,
    actorId: params.actorId,
    actorName: params.actorName,
    section: 'cartera_cxc',
  });

  recordAuditEvent({
    action: 'opening_cxc_created',
    module: 'saldos-iniciales',
    performedByUserId: params.actorId,
    performedByName: params.actorName,
    targetEntityId: milestone.invoiceNumber,
    details: `CxC inicial ${milestone.invoiceNumber} por $${cleanAmount.toLocaleString('es-CO')} COP (${milestone.clientName})`,
  }).catch(() => {});

  return { success: true, milestone };
}

export async function createOpeningAccountPayableCxP(params: {
  partner?: Partner;
  supplierName: string;
  invoiceNumber: string;
  orderNumber: string;
  currency: 'COP' | 'USD';
  amountOriginal: number;
  dueDate: string;
  cutoffDate: string;
  project?: Project;
  notes?: string;
  actorId: string;
  actorName: string;
}): Promise<{ success: boolean; purchaseOrder?: PurchaseOrder; error?: string }> {
  const cleanOriginal = Math.max(0, Number(params.amountOriginal) || 0);
  if (!params.invoiceNumber.trim() || !params.supplierName.trim() || cleanOriginal <= 0) {
    return { success: false, error: 'Factura, proveedor y valor > 0 son obligatorios.' };
  }
  const trm = getStoredTRM();
  if (params.currency === 'USD' && (!trm || trm <= 0)) {
    return { success: false, error: 'No hay TRM vigente configurada para convertir obligación en USD a COP.' };
  }

  const totalAmountCOP = params.currency === 'USD' ? Math.round(cleanOriginal * trm) : Math.round(cleanOriginal);
  const totalAmountUSD = params.currency === 'USD' ? cleanOriginal : (trm > 0 ? Number((cleanOriginal / trm).toFixed(2)) : 0);

  const poId = `PO-OPEN-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
  const orderNumber = params.orderNumber.trim() || `CXP-${params.invoiceNumber.trim()}`;

  const po: PurchaseOrder = {
    id: poId,
    orderNumber,
    supplierId: params.partner?.id || `SUP-OPEN-${Date.now()}`,
    supplierName: params.supplierName.trim(),
    supplierHomologated: Boolean(params.partner),
    projectId: params.project?.id,
    projectCode: params.project?.code,
    date: params.cutoffDate,
    estimatedArrivalDate: params.dueDate,
    currency: params.currency,
    totalAmountUSD,
    totalAmountCOP,
    status: 'received',
    spendingNature: 'PRESUPUESTO',
    gmApproved: true,
    gmApprovedBy: params.actorName,
    gmApprovedAt: params.cutoffDate,
    qualityCertificateRequired: false,
    qualityCertificateAttached: true,
    physicalReceiptDone: true,
    technicalQualityInspectionDone: true,
    paymentStatus: 'authorized_for_payment',
    threeWayMatchStatus: 'matched',
    fiscalInvoiceNumber: params.invoiceNumber.trim(),
    fiscalInvoiceNit: params.partner?.nit || '',
    items: [
      {
        id: 'line-opening-1',
        originLineId: 'line-opening-1',
        productId: 'CXP-INICIAL',
        sku: 'CXP-INICIAL',
        name: params.notes?.trim() || `Obligación CxP abierta Factura ${params.invoiceNumber.trim()} (Corte ${params.cutoffDate})`,
        qty: 1,
        orderedQty: 1,
        receivedQty: 1,
        pendingQty: 0,
        unitPriceUSD: totalAmountUSD,
        unitPriceCOP: totalAmountCOP,
        subtotalUSD: totalAmountUSD,
        subtotalCOP: totalAmountCOP,
      },
    ],
    notes: `Cuenta por pagar inicial migrada (corte ${params.cutoffDate}). Vence: ${params.dueDate}. ${params.notes?.trim() || ''}`.trim(),
  };

  const ok = await upsertGranularDoc(GRANULAR_COLLECTIONS.purchaseOrders, po, params.actorId);
  if (!ok) return { success: false, error: 'Error persistiendo obligación CxP en Firestore.' };

  await markOpeningBalanceActivity({
    cutoffDate: params.cutoffDate,
    actorId: params.actorId,
    actorName: params.actorName,
    section: 'cuentas_por_pagar_cxp',
  });

  recordAuditEvent({
    action: 'opening_cxp_created',
    module: 'saldos-iniciales',
    performedByUserId: params.actorId,
    performedByName: params.actorName,
    targetEntityId: po.fiscalInvoiceNumber,
    details: `CxP inicial ${po.fiscalInvoiceNumber} (${po.supplierName}) por $${totalAmountCOP.toLocaleString('es-CO')} COP`,
  }).catch(() => {});

  return { success: true, purchaseOrder: po };
}

export async function applyEquipmentCalibrationOpening(params: {
  equipment: EquipmentTool;
  lastCalibrationDate: string;
  calibrationExpiry: string;
  calibrationCertNumber: string;
  actorId: string;
  actorName: string;
}): Promise<{ success: boolean; updatedEquipment?: EquipmentTool; error?: string }> {
  if (!params.lastCalibrationDate || !params.calibrationExpiry || !params.calibrationCertNumber.trim()) {
    return {
      success: false,
      error: 'Debe ingresar fecha de última calibración, fecha de vencimiento y número de certificado real.',
    };
  }

  const today = new Date().toISOString().split('T')[0];
  const isCurrentlyValid = params.calibrationExpiry >= today;

  const updatedEquipment: EquipmentTool = {
    ...params.equipment,
    calibrationDate: params.lastCalibrationDate,
    calibrationExpiry: params.calibrationExpiry,
    nextDueDate: params.calibrationExpiry,
    calibrationCertNumber: params.calibrationCertNumber.trim(),
    isCalibrated: isCurrentlyValid,
    status: isCurrentlyValid ? 'available' : 'pendiente_verificacion_metrologica',
  };

  const ok = await upsertGranularDoc(GRANULAR_COLLECTIONS.equipment, updatedEquipment, params.actorId);
  if (!ok) {
    return { success: false, error: 'Error guardando historial metrológico en Firestore.' };
  }

  recordAuditEvent({
    action: 'equipment_calibration_opening',
    module: 'saldos-iniciales',
    performedByUserId: params.actorId,
    performedByName: params.actorName,
    targetEntityId: params.equipment.code,
    details: `Calibración histórica cargada en ${params.equipment.code} (${params.equipment.serialNumber}): Cert. ${updatedEquipment.calibrationCertNumber}, vence ${params.calibrationExpiry} (${isCurrentlyValid ? 'Vigente' : 'Vencida/Cuarentena'})`,
  }).catch(() => {});

  return { success: true, updatedEquipment };
}
