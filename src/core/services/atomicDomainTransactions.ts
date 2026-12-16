import { collection, doc, Transaction } from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';
import { COLECCIONES_V3 } from './spanishSchemaV3';
import {
  FirestoreResult,
  stripUndefinedDeep,
  runFirestoreTransaction,
  getNextConsecutiveInTx,
} from './firestoreClient';

export interface ProjectAggregates {
  totalPlannedHours: number;
  totalActualHours: number;
  plannedBudgetPV: number;
  totalPlannedCostPV: number;
  committedCostPO: number;
  totalCommittedCostPO: number;
  actualCostAC: number;
  totalActualCostAC: number;
  earnedValueEV: number;
  eacCOP: number;
  billedAmount: number;
  totalBilledCOP: number;
  collectedAmount: number;
  totalCollectedCOP: number;
  approvedChangeOrdersCOP: number;
  physicalProgressPct: number;
  financialProgressPct: number;
  contractualProgressPct: number;
  pendingInvoicesCount: number;
  openChangeOrdersCount: number;
  openRisksCount: number;
  lastAggregatedAt: string;
}

export function createInitialProjectAggregates(plannedBudgetPV = 0, totalPlannedHours = 0): ProjectAggregates {
  const pv = Math.max(0, Number(plannedBudgetPV) || 0);
  return {
    totalPlannedHours: Math.max(0, Number(totalPlannedHours) || 0),
    totalActualHours: 0,
    plannedBudgetPV: pv,
    totalPlannedCostPV: pv,
    committedCostPO: 0,
    totalCommittedCostPO: 0,
    actualCostAC: 0,
    totalActualCostAC: 0,
    earnedValueEV: 0,
    eacCOP: pv,
    billedAmount: 0,
    totalBilledCOP: 0,
    collectedAmount: 0,
    totalCollectedCOP: 0,
    approvedChangeOrdersCOP: 0,
    physicalProgressPct: 0,
    financialProgressPct: 0,
    contractualProgressPct: 0,
    pendingInvoicesCount: 0,
    openChangeOrdersCount: 0,
    openRisksCount: 0,
    lastAggregatedAt: new Date().toISOString(),
  };
}

function readNextSeqFromSnap(snap: { exists: () => boolean; data: () => Record<string, unknown> | undefined }): number {
  const cur = snap.exists() ? Number(snap.data()?.currentSeq || 0) : 0;
  return Math.max(0, Math.floor(cur)) + 1;
}

function formatConsecutive(prefix: string, seq: number, padLength = 4, includeYear = true): string {
  const padded = String(seq).padStart(padLength, '0');
  return includeYear ? `${prefix}-${new Date().getFullYear()}-${padded}` : `${prefix}-${padded}`;
}

function recalcAggregates(
  prev: Partial<ProjectAggregates> | undefined,
  patch: Partial<ProjectAggregates>,
  contractAmount?: number
): ProjectAggregates {
  const base = createInitialProjectAggregates(prev?.totalPlannedCostPV ?? prev?.plannedBudgetPV ?? 0, prev?.totalPlannedHours ?? 0);
  const merged: ProjectAggregates = {
    ...base,
    ...prev,
    ...patch,
    lastAggregatedAt: new Date().toISOString(),
  };

  const pv = Math.max(0, Number(merged.totalPlannedCostPV ?? merged.plannedBudgetPV ?? 0));
  const committed = Math.max(0, Number(merged.totalCommittedCostPO ?? merged.committedCostPO ?? 0));
  const ac = Math.max(0, Number(merged.totalActualCostAC ?? merged.actualCostAC ?? 0));
  const billed = Math.max(0, Number(merged.totalBilledCOP ?? merged.billedAmount ?? 0));
  const collected = Math.max(0, Number(merged.totalCollectedCOP ?? merged.collectedAmount ?? 0));
  const eac = Math.max(ac, pv) + committed;
  const effectiveContract = Math.max(0, Number(contractAmount ?? pv) || 0);

  return {
    ...merged,
    plannedBudgetPV: pv,
    totalPlannedCostPV: pv,
    committedCostPO: committed,
    totalCommittedCostPO: committed,
    actualCostAC: ac,
    totalActualCostAC: ac,
    billedAmount: billed,
    totalBilledCOP: billed,
    collectedAmount: collected,
    totalCollectedCOP: collected,
    eacCOP: eac,
    financialProgressPct: eac > 0 ? Math.min(100, Math.round(((ac + committed) / eac) * 1000) / 10) : 0,
    contractualProgressPct: effectiveContract > 0 ? Math.min(100, Math.round((billed / effectiveContract) * 1000) / 10) : 0,
  };
}

// ============================================================================
// T1 — CONVERSIÓN OPORTUNIDAD / COTIZACIÓN -> CONTRATO + PROYECTO + SUBCOLECCIONES
// ============================================================================

export interface AwardOpportunityAtomicParams {
  opportunityId: string;
  project: Record<string, unknown> & { id: string; code?: string; name: string; budgetPV?: number; contractAmount?: number };
  contract?: Record<string, unknown> & { id?: string };
  wbsTasks?: Array<Record<string, unknown> & { id: string; plannedHours?: number }>;
  costItems?: Array<Record<string, unknown> & { id: string; itemCode?: string; costType?: string; plannedTotal?: number }>;
  milestones?: Array<Record<string, unknown> & { id: string }>;
  dueDiligenceDocId?: string;
  actorId: string;
  actorName: string;
}

export async function awardOpportunityAtomic(
  params: AwardOpportunityAtomicParams
): Promise<FirestoreResult<{ projectId: string; projectCode: string; contractId: string; contractCode: string }>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión con Cloud Firestore.',
      retryable: true,
      context: 'awardOpportunityAtomic',
    };
  }

  return runFirestoreTransaction('T1:awardOpportunityAtomic', async (tx) => {
    const oppRef = doc(db, 'opportunities', params.opportunityId);
    const prjCounterRef = doc(db, 'counters', 'PRJ');
    const ctrCounterRef = doc(db, 'counters', 'CTR');
    const ddRef = params.dueDiligenceDocId
      ? doc(db, 'compliance_due_diligence', params.dueDiligenceDocId)
      : null;

    // 1. TODAS LAS LECTURAS PRIMERO
    const oppSnap = await tx.get(oppRef);
    const ddSnap = ddRef ? await tx.get(ddRef) : null;
    const prjCounterSnap = await tx.get(prjCounterRef);
    const ctrCounterSnap = await tx.get(ctrCounterRef);

    if (ddSnap && ddSnap.exists()) {
      const ddStatus = String(ddSnap.data()?.status || '').toLowerCase();
      if (ddStatus && ddStatus !== 'aprobado' && ddStatus !== 'approved') {
        throw new Error('Bloqueo SAGRILAFT/PTEE: la debida diligencia del cliente no está aprobada.');
      }
    }

    if (oppSnap.exists()) {
      const currentStage = String(oppSnap.data()?.stage || '');
      if (currentStage === 'awarded' || currentStage === 'won') {
        throw new Error('Esta oportunidad ya fue adjudicada previamente.');
      }
    }

    const nextPrjSeq = readNextSeqFromSnap(prjCounterSnap);
    const nextCtrSeq = readNextSeqFromSnap(ctrCounterSnap);
    const generatedPrjCode = formatConsecutive('PRJ', nextPrjSeq, 4, true);
    const generatedCtrCode = formatConsecutive('CTR', nextCtrSeq, 4, true);

    const finalProjectCode =
      params.project.code && !String(params.project.code).startsWith('PRJ-AUTO')
        ? String(params.project.code)
        : generatedPrjCode;
    const projectId = params.project.id;
    const contractId = params.contract?.id || `CTR-${Date.now()}`;
    const now = new Date().toISOString();

    const totalPlannedHours = (params.wbsTasks || []).reduce(
      (sum, t) => sum + Math.max(0, Number(t.plannedHours || 0)),
      0
    );
    const plannedBudgetPV = Number(params.project.budgetPV ?? params.project.contractAmount ?? 0);
    const aggregates = createInitialProjectAggregates(plannedBudgetPV, totalPlannedHours);

    // 2. TODAS LAS ESCRITURAS ATÓMICAS
    tx.set(
      prjCounterRef,
      { id: 'PRJ', prefix: 'PRJ', currentSeq: nextPrjSeq, updatedAt: now },
      { merge: true }
    );
    tx.set(
      ctrCounterRef,
      { id: 'CTR', prefix: 'CTR', currentSeq: nextCtrSeq, updatedAt: now },
      { merge: true }
    );

    tx.set(
      oppRef,
      stripUndefinedDeep({
        id: params.opportunityId,
        stage: 'won',
        awardedProjectId: projectId,
        awardedProjectCode: finalProjectCode,
        contractId,
        awardedAt: now,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
      }),
      { merge: true }
    );

    const contractRef = doc(db, 'contracts', contractId);
    tx.set(
      contractRef,
      stripUndefinedDeep({
        ...(params.contract || {}),
        id: contractId,
        code: generatedCtrCode,
        opportunityId: params.opportunityId,
        projectId,
        projectCode: finalProjectCode,
        title: params.project.name,
        clientId: params.project.clientId || '',
        clientName: params.project.clientName || '',
        contractAmountCOP: Number(params.project.contractAmount ?? plannedBudgetPV),
        status: 'activo',
        createdAt: now,
        updatedAt: now,
        _version: 1,
        _updatedAt: now,
        _updatedBy: params.actorId,
      }),
      { merge: true }
    );

    const projectRef = doc(db, 'projects', projectId);
    tx.set(
      projectRef,
      stripUndefinedDeep({
        ...params.project,
        id: projectId,
        code: finalProjectCode,
        costCenter: finalProjectCode,
        contractId,
        contractCode: generatedCtrCode,
        aggregates,
        createdAt: (params.project.createdAt as string) || now,
        updatedAt: now,
        _version: 1,
        _updatedAt: now,
        _updatedBy: params.actorId,
      }),
      { merge: true }
    );

    for (const task of params.wbsTasks || []) {
      const taskRef = doc(db, 'projects', projectId, 'wbs_tasks', task.id);
      tx.set(
        taskRef,
        stripUndefinedDeep({
          ...task,
          id: task.id,
          projectId,
          plannedHours: Math.max(0, Number(task.plannedHours || 0)),
          actualHours: Math.max(0, Number(task.actualHours || 0)),
          progressPct: Math.max(0, Math.min(100, Number(task.progressPct || 0))),
          createdAt: now,
          updatedAt: now,
          _version: 1,
          _updatedBy: params.actorId,
        }),
        { merge: true }
      );
    }

    for (const item of params.costItems || []) {
      const itemRef = doc(db, 'projects', projectId, 'cost_items', item.id);
      tx.set(
        itemRef,
        stripUndefinedDeep({
          ...item,
          id: item.id,
          projectId,
          itemCode: item.itemCode || item.id,
          costType: item.costType === 'indirecto' ? 'indirecto' : 'directo',
          plannedTotal: Math.max(0, Number(item.plannedTotal || 0)),
          committedTotal: 0,
          actualTotal: 0,
          createdAt: now,
          updatedAt: now,
          _version: 1,
          _updatedBy: params.actorId,
        }),
        { merge: true }
      );
    }

    for (const ms of params.milestones || []) {
      const msRef = doc(db, 'milestones', ms.id);
      tx.set(
        msRef,
        stripUndefinedDeep({
          ...ms,
          id: ms.id,
          projectId,
          projectCode: finalProjectCode,
          updatedAt: now,
          _version: 1,
          _updatedBy: params.actorId,
        }),
        { merge: true }
      );
    }

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'comercial',
        action: 'OPPORTUNITY_AWARDED_ATOMIC',
        performedByUserId: params.actorId,
        performedByName: params.actorName,
        targetEntityId: projectId,
        details: `Adjudicación atómica de oportunidad ${params.opportunityId} -> Proyecto ${finalProjectCode} y Contrato ${generatedCtrCode}.`,
      })
    );

    return {
      projectId,
      projectCode: finalProjectCode,
      contractId,
      contractCode: generatedCtrCode,
    };
  });
}

// ============================================================================
// T2 — APROBACIÓN GM DE ORDEN DE COMPRA + COMPROMISO PRESUPUESTAL
// ============================================================================

export interface ApprovePurchaseOrderAtomicParams {
  poId: string;
  actorId: string;
  actorName: string;
  costItemId?: string;
}

export async function approvePurchaseOrderAtomic(
  params: ApprovePurchaseOrderAtomicParams
): Promise<FirestoreResult<{ poId: string; approvedAt: string; committedCOP: number }>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión con Cloud Firestore.',
      retryable: true,
      context: 'approvePurchaseOrderAtomic',
    };
  }

  return runFirestoreTransaction('T2:approvePurchaseOrderAtomic', async (tx) => {
    const poRef = doc(db, COLECCIONES_V3.ordenesCompra, params.poId);
    const poSnap = await tx.get(poRef);
    if (!poSnap.exists()) {
      throw new Error(`Orden de compra ${params.poId} no encontrada en Firestore.`);
    }

    const poData = poSnap.data();
    if (poData.gmApproved === true) {
      throw new Error('Esta Orden de Compra ya cuenta con Visto Bueno de Gerencia General.');
    }
    if (poData.createdByUserId && poData.createdByUserId === params.actorId) {
      throw new Error('Segregación de Funciones (SoD): el creador de la OC no puede auto-aprobarla.');
    }

    const totalAmountCOP = Number(poData.totalAmountCOP || 0);
    const totalAmountUSD = Number(poData.totalAmountUSD || 0);
    if (totalAmountCOP <= 0 && totalAmountUSD <= 0) {
      throw new Error('No se puede aprobar una Orden de Compra con monto total igual a $0.');
    }

    const projectId = poData.projectId ? String(poData.projectId) : '';
    const projectRef = projectId ? doc(db, 'projects', projectId) : null;
    const costItemId = params.costItemId || (poData.costMatrixItemId ? String(poData.costMatrixItemId) : `po-commit-${params.poId}`);
    const costItemRef = projectId ? doc(db, 'projects', projectId, 'cost_items', costItemId) : null;

    const projectSnap = projectRef ? await tx.get(projectRef) : null;
    const costItemSnap = costItemRef ? await tx.get(costItemRef) : null;

    const approvedAt = new Date().toISOString();

    tx.set(
      poRef,
      stripUndefinedDeep({
        status: 'approved',
        gmApproved: true,
        gmApprovedBy: params.actorName,
        gmApprovedByUserId: params.actorId,
        gmApprovedAt: approvedAt,
        updatedAt: approvedAt,
        _updatedAt: approvedAt,
        _updatedBy: params.actorId,
        _version: Number(poData._version || 0) + 1,
      }),
      { merge: true }
    );

    if (projectRef && projectSnap && projectSnap.exists() && totalAmountCOP > 0) {
      const pData = projectSnap.data();
      const prevCommitted = Number(pData.aggregates?.totalCommittedCostPO ?? pData.aggregates?.committedCostPO ?? 0);
      const nextAggregates = recalcAggregates(
        pData.aggregates,
        {
          totalCommittedCostPO: prevCommitted + totalAmountCOP,
          committedCostPO: prevCommitted + totalAmountCOP,
        },
        Number(pData.contractAmount ?? pData.budgetPV ?? 0)
      );

      tx.set(
        projectRef,
        stripUndefinedDeep({
          aggregates: nextAggregates,
          updatedAt: approvedAt,
          _updatedAt: approvedAt,
          _updatedBy: params.actorId,
        }),
        { merge: true }
      );

      if (costItemRef) {
        const prevItemData = costItemSnap?.exists() ? costItemSnap.data() : {};
        const prevItemCommit = Number(prevItemData.committedTotal || 0);
        tx.set(
          costItemRef,
          stripUndefinedDeep({
            id: costItemId,
            projectId,
            itemCode: String(prevItemData.itemCode || poData.itemCode || poData.orderNumber || params.poId),
            concept: String(prevItemData.concept || `Compromiso OC ${poData.orderNumber || params.poId}`),
            costType: poData.costType === 'indirecto' ? 'indirecto' : 'directo',
            plannedTotal: Number(prevItemData.plannedTotal || 0),
            committedTotal: prevItemCommit + totalAmountCOP,
            actualTotal: Number(prevItemData.actualTotal || 0),
            originType: 'PURCHASE_ORDER',
            originId: params.poId,
            updatedAt: approvedAt,
            _version: Number(prevItemData._version || 0) + 1,
            _updatedBy: params.actorId,
          }),
          { merge: true }
        );
      }
    }

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: approvedAt,
        module: 'compras',
        action: 'po_approved',
        performedByUserId: params.actorId,
        performedByName: params.actorName,
        targetEntityId: String(poData.orderNumber || params.poId),
        details: `Aprobación atómica GM de OC ${poData.orderNumber || params.poId} por COP $${totalAmountCOP.toLocaleString('es-CO')}.`,
        previousValue: String(poData.status || 'pending_gm_approval'),
        newValue: 'approved',
      })
    );

    return { poId: params.poId, approvedAt, committedCOP: totalAmountCOP };
  });
}

// ============================================================================
// T3 — RECEPCIÓN PARCIAL/TOTAL DE OC + STOCK + KARDEX + QC + COSTO REAL
// ============================================================================

export interface ReceivePurchaseOrderLine {
  productId?: string;
  sku: string;
  name: string;
  receivedQty: number;
  unitCostCOP: number;
  itemCode?: string;
  costMatrixItemId?: string;
}

export interface ReceivePurchaseOrderAtomicParams {
  poId: string;
  warehouseId: string;
  lines: ReceivePurchaseOrderLine[];
  qualityStatus?: 'Conforme' | 'Con Novedad / Dañado';
  requiresMtrInspection?: boolean;
  guideNumber?: string;
  invoiceNumber?: string;
  notes?: string;
  actorId: string;
  actorName: string;
}

export async function receivePurchaseOrderAtomic(
  params: ReceivePurchaseOrderAtomicParams
): Promise<FirestoreResult<{ poId: string; status: 'received' | 'partial'; totalReceivedCOP: number }>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión con Cloud Firestore.',
      retryable: true,
      context: 'receivePurchaseOrderAtomic',
    };
  }

  const validLines = params.lines.filter((l) => Number(l.receivedQty) > 0);
  if (validLines.length === 0) {
    return {
      ok: false,
      code: 'invalid-argument',
      userMessage: 'Debe especificar al menos una línea con cantidad recibida mayor a 0.',
      retryable: false,
      context: 'receivePurchaseOrderAtomic',
    };
  }

  return runFirestoreTransaction('T3:receivePurchaseOrderAtomic', async (tx) => {
    const poRef = doc(db, COLECCIONES_V3.ordenesCompra, params.poId);
    const poSnap = await tx.get(poRef);
    if (!poSnap.exists()) {
      throw new Error(`Orden de compra ${params.poId} no encontrada.`);
    }

    const poData = poSnap.data();
    if (poData.status === 'received') {
      throw new Error('La Orden de Compra ya fue recibida totalmente.');
    }

    const projectId = poData.projectId ? String(poData.projectId) : '';
    const reqId = poData.originRequisitionId ? String(poData.originRequisitionId) : '';
    const projectRef = projectId ? doc(db, COLECCIONES_V3.proyectos, projectId) : null;
    const reqRef = reqId ? doc(db, COLECCIONES_V3.requisiciones, reqId) : null;

    // 1. TODAS LAS LECTURAS ANTES DE CUALQUIER ESCRITURA
    const projectSnap = projectRef ? await tx.get(projectRef) : null;
    const reqSnap = reqRef ? await tx.get(reqRef) : null;

    const lineStates = await Promise.all(
      validLines.map(async (line) => {
        const prodId = line.productId || `PRD-${line.sku}`;
        const prodRef = doc(db, COLECCIONES_V3.productos, prodId);
        const balRef = doc(db, COLECCIONES_V3.saldosInventario, `${params.warehouseId}_${line.sku}`);
        const [prodSnap, balSnap] = await Promise.all([tx.get(prodRef), tx.get(balRef)]);
        return { line, prodId, prodRef, balRef, prodSnap, balSnap };
      })
    );

    const now = new Date().toISOString();
    const receiptMap = new Map<string, number>();
    validLines.forEach((l) => receiptMap.set(l.sku, (receiptMap.get(l.sku) || 0) + Number(l.receivedQty)));

    const existingItems = Array.isArray(poData.items) ? poData.items : [];
    const updatedPoItems = existingItems.map((it: Record<string, unknown>) => {
      const sku = String(it.sku || '');
      const delta = receiptMap.get(sku) || 0;
      const ordered = Number(it.orderedQty ?? it.qty ?? 0);
      const prevRec = Number(it.receivedQty ?? 0);
      const nextRec = prevRec + delta;
      return {
        ...it,
        orderedQty: ordered,
        receivedQty: nextRec,
        pendingQty: Math.max(0, ordered - nextRec),
      };
    });

    const allCompleted =
      updatedPoItems.length === 0 ||
      updatedPoItems.every((it: { receivedQty: number; orderedQty: number }) => it.receivedQty >= it.orderedQty);
    const nextStatus: 'received' | 'partial' = allCompleted ? 'received' : 'partial';

    let totalReceivedCOP = 0;
    const sendToQuarantine = params.qualityStatus === 'Con Novedad / Dañado' || Boolean(params.requiresMtrInspection);

    // 2. TODAS LAS ESCRITURAS ATÓMICAS
    for (const { line, prodId, prodRef, balRef, prodSnap, balSnap } of lineStates) {
      const qty = Number(line.receivedQty);
      const unitCost = Math.max(0, Number(line.unitCostCOP || 0));
      totalReceivedCOP += qty * unitCost;

      const prevReal = prodSnap.exists() ? Number(prodSnap.data().realStock ?? prodSnap.data().stock ?? 0) : 0;
      const prevRes = prodSnap.exists() ? Number(prodSnap.data().reservedStock ?? 0) : 0;
      const prevAvg = prodSnap.exists() ? Number(prodSnap.data().avgUnitCostCOP ?? prodSnap.data().unitPriceCOP ?? 0) : 0;
      const nextReal = sendToQuarantine ? prevReal : prevReal + qty;
      const nextAvail = Math.max(0, nextReal - prevRes);
      const nextAvg =
        !sendToQuarantine && unitCost > 0 && nextReal > 0
          ? Math.round((prevReal * prevAvg + qty * unitCost) / nextReal)
          : prevAvg || unitCost;

      if (!sendToQuarantine) {
        tx.set(
          prodRef,
          stripUndefinedDeep({
            id: prodId,
            sku: line.sku,
            name: line.name,
            realStock: nextReal,
            reservedStock: prevRes,
            availableStock: nextAvail,
            avgUnitCostCOP: nextAvg,
            costPriceCOP: nextAvg,
            updatedAt: now,
            _updatedAt: now,
            _updatedBy: params.actorId,
            _version: (prodSnap.exists() ? Number(prodSnap.data()._version || 0) : 0) + 1,
          }),
          { merge: true }
        );

        const prevBalQty = balSnap.exists() ? Number(balSnap.data().quantity || 0) : 0;
        const prevBalRes = balSnap.exists() ? Number(balSnap.data().reservedQty || 0) : 0;
        const nextBalQty = prevBalQty + qty;
        tx.set(
          balRef,
          stripUndefinedDeep({
            id: `${params.warehouseId}_${line.sku}`,
            warehouseId: params.warehouseId,
            sku: line.sku,
            productId: prodId,
            quantity: nextBalQty,
            reservedQty: prevBalRes,
            availableQty: Math.max(0, nextBalQty - prevBalRes),
            unitCost: nextAvg,
            updatedAt: now,
            _updatedAt: now,
            _updatedBy: params.actorId,
            _version: (balSnap.exists() ? Number(balSnap.data()._version || 0) : 0) + 1,
          }),
          { merge: true }
        );
      } else {
        const qcRef = doc(collection(db, COLECCIONES_V3.cuarentenaCalidad));
        tx.set(
          qcRef,
          stripUndefinedDeep({
            id: qcRef.id,
            poId: params.poId,
            poNumber: poData.orderNumber || params.poId,
            productId: prodId,
            sku: line.sku,
            productName: line.name,
            warehouseId: params.warehouseId,
            quarantineQty: qty,
            unitCostCOP: unitCost,
            reason:
              params.qualityStatus === 'Con Novedad / Dañado'
                ? 'Recepción con novedad / daño físico'
                : 'Pendiente verificación certificado MTR / QC',
            status: 'en_cuarentena',
            createdAt: now,
            updatedAt: now,
            _version: 1,
            _updatedBy: params.actorId,
          })
        );
      }

      const kardexRef = doc(collection(db, COLECCIONES_V3.movimientosKardex));
      tx.set(
        kardexRef,
        stripUndefinedDeep({
          id: kardexRef.id,
          productId: prodId,
          productSku: line.sku,
          productName: line.name,
          warehouseId: params.warehouseId,
          projectCode: poData.projectCode || '',
          userId: params.actorId,
          userName: params.actorName,
          type: sendToQuarantine ? 'CUARENTENA_QC' : 'RECEPCION_OC',
          previousStock: prevReal,
          newStock: nextReal,
          delta: sendToQuarantine ? 0 : qty,
          unitCost,
          reason: `Recepción OC ${poData.orderNumber || params.poId}${params.guideNumber ? ` (Guía ${params.guideNumber})` : ''}`,
          timestamp: now,
        })
      );
    }

    // Actualizar OC respetando únicamente llaves permitidas post-aprobación GM
    tx.set(
      poRef,
      stripUndefinedDeep({
        status: nextStatus,
        deliveryStatus: allCompleted ? 'entregado' : 'parcial',
        physicalReceiptDone: true,
        technicalQualityInspectionDone: !sendToQuarantine,
        receivedItems: updatedPoItems,
        ...(params.invoiceNumber ? { invoiceNumber: params.invoiceNumber } : {}),
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
        _version: Number(poData._version || 0) + 1,
      }),
      { merge: true }
    );

    if (reqRef && reqSnap && reqSnap.exists() && allCompleted) {
      tx.set(
        reqRef,
        stripUndefinedDeep({
          status: 'fulfilled',
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: params.actorId,
        }),
        { merge: true }
      );
    }

    if (projectRef && projectSnap && projectSnap.exists() && totalReceivedCOP > 0 && !sendToQuarantine) {
      const pData = projectSnap.data();
      const prevCommitted = Number(pData.aggregates?.totalCommittedCostPO ?? pData.aggregates?.committedCostPO ?? 0);
      const prevActual = Number(pData.aggregates?.totalActualCostAC ?? pData.aggregates?.actualCostAC ?? 0);
      const nextAggregates = recalcAggregates(
        pData.aggregates,
        {
          totalCommittedCostPO: Math.max(0, prevCommitted - totalReceivedCOP),
          committedCostPO: Math.max(0, prevCommitted - totalReceivedCOP),
          totalActualCostAC: prevActual + totalReceivedCOP,
          actualCostAC: prevActual + totalReceivedCOP,
        },
        Number(pData.contractAmount ?? pData.budgetPV ?? 0)
      );

      tx.set(
        projectRef,
        stripUndefinedDeep({
          aggregates: nextAggregates,
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: params.actorId,
        }),
        { merge: true }
      );

      const costItemId = `cost-po-rec-${params.poId}-${Date.now()}`;
      const costItemRef = doc(db, 'projects', projectId, 'cost_items', costItemId);
      tx.set(
        costItemRef,
        stripUndefinedDeep({
          id: costItemId,
          projectId,
          itemCode: String(poData.itemCode || poData.orderNumber || params.poId),
          concept: `Recepción OC ${poData.orderNumber || params.poId} - ${poData.supplierName || 'Proveedor'}`,
          costType: poData.costType === 'indirecto' ? 'indirecto' : 'directo',
          plannedTotal: 0,
          committedTotal: 0,
          actualTotal: totalReceivedCOP,
          originType: 'PURCHASE_ORDER_RECEIPT',
          originId: params.poId,
          createdAt: now,
          updatedAt: now,
          _version: 1,
          _updatedBy: params.actorId,
        })
      );
    }

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'compras',
        action: allCompleted ? 'PO_RECEIVED_TOTAL' : 'PO_RECEIVED_PARTIAL',
        performedByUserId: params.actorId,
        performedByName: params.actorName,
        targetEntityId: String(poData.orderNumber || params.poId),
        details: `Recepción atómica (${nextStatus}) de OC ${poData.orderNumber || params.poId} en bodega ${params.warehouseId} por COP $${totalReceivedCOP.toLocaleString('es-CO')}.`,
      })
    );

    return { poId: params.poId, status: nextStatus, totalReceivedCOP };
  });
}

// ============================================================================
// T4 — RESERVA Y LIBERACIÓN DE INVENTARIO POR PROYECTO / OT (KITTING)
// ============================================================================

export async function reserveInventoryForProjectAtomic(params: {
  productId: string;
  sku: string;
  productName: string;
  warehouseId: string;
  projectId: string;
  projectCode?: string;
  workOrderId?: string;
  kitCode?: string;
  quantity: number;
  actorId: string;
  actorName: string;
}): Promise<FirestoreResult<{ reservationId: string; remainingAvailable: number }>> {
  const db = getFirebaseDb();
  if (!db) {
    return { ok: false, code: 'unavailable', userMessage: 'Sin conexión a Cloud Firestore.', retryable: true };
  }
  if (!Number.isFinite(params.quantity) || params.quantity <= 0) {
    return { ok: false, code: 'invalid-argument', userMessage: 'La cantidad a reservar debe ser mayor a 0.', retryable: false };
  }

  return runFirestoreTransaction('T4:reserveInventoryForProjectAtomic', async (tx) => {
    const prodRef = doc(db, COLECCIONES_V3.productos, params.productId);
    const balRef = doc(db, 'stock_balances', `${params.warehouseId}_${params.sku}`);
    const [prodSnap, balSnap] = await Promise.all([tx.get(prodRef), tx.get(balRef)]);

    if (!prodSnap.exists()) {
      throw new Error(`Producto ${params.sku} no encontrado en erp_products.`);
    }

    const pData = prodSnap.data();
    const realStock = Number(pData.realStock ?? pData.stock ?? 0);
    const reservedStock = Number(pData.reservedStock ?? 0);
    const availStock = realStock - reservedStock;
    if (availStock < params.quantity) {
      throw new Error(`Stock disponible insuficiente para reservar SKU ${params.sku}: disponible ${availStock}, solicitado ${params.quantity}.`);
    }

    const balQty = balSnap.exists() ? Number(balSnap.data().quantity || 0) : realStock;
    const balReserved = balSnap.exists() ? Number(balSnap.data().reservedQty || 0) : 0;
    if (balSnap.exists() && balQty - balReserved < params.quantity) {
      throw new Error(`Stock disponible insuficiente en bodega ${params.warehouseId} para SKU ${params.sku}.`);
    }

    const now = new Date().toISOString();
    const nextReserved = reservedStock + params.quantity;
    const nextAvailable = Math.max(0, realStock - nextReserved);
    const resRef = doc(collection(db, 'reservas_inventario'));

    tx.set(
      prodRef,
      stripUndefinedDeep({
        realStock,
        reservedStock: nextReserved,
        availableStock: nextAvailable,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
        _version: Number(pData._version || 0) + 1,
      }),
      { merge: true }
    );

    tx.set(
      balRef,
      stripUndefinedDeep({
        id: `${params.warehouseId}_${params.sku}`,
        warehouseId: params.warehouseId,
        sku: params.sku,
        productId: params.productId,
        quantity: balQty,
        reservedQty: balReserved + params.quantity,
        availableQty: Math.max(0, balQty - (balReserved + params.quantity)),
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
        _version: (balSnap.exists() ? Number(balSnap.data()._version || 0) : 0) + 1,
      }),
      { merge: true }
    );

    tx.set(
      resRef,
      stripUndefinedDeep({
        id: resRef.id,
        productId: params.productId,
        sku: params.sku,
        productName: params.productName,
        warehouseId: params.warehouseId,
        projectId: params.projectId,
        projectCode: params.projectCode || '',
        workOrderId: params.workOrderId || '',
        kitCode: params.kitCode || '',
        quantity: params.quantity,
        status: params.kitCode ? 'kitted' : 'reserved',
        reservedByUserId: params.actorId,
        reservedByName: params.actorName,
        createdAt: now,
        updatedAt: now,
        _version: 1,
        _updatedBy: params.actorId,
      })
    );

    const kardexRef = doc(collection(db, 'movimientos_kardex'));
    tx.set(
      kardexRef,
      stripUndefinedDeep({
        id: kardexRef.id,
        productId: params.productId,
        productSku: params.sku,
        productName: params.productName,
        warehouseId: params.warehouseId,
        projectCode: params.projectCode || params.projectId,
        userId: params.actorId,
        userName: params.actorName,
        type: 'RESERVA_PROYECTO',
        previousStock: availStock,
        newStock: nextAvailable,
        delta: -params.quantity,
        reason: `Reserva ${resRef.id} para proyecto ${params.projectCode || params.projectId}`,
        timestamp: now,
      })
    );

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'inventario',
        action: 'INVENTORY_RESERVED',
        performedByUserId: params.actorId,
        performedByName: params.actorName,
        targetEntityId: resRef.id,
        details: `Reservadas ${params.quantity} uds de ${params.sku} para proyecto ${params.projectCode || params.projectId}.`,
      })
    );

    return { reservationId: resRef.id, remainingAvailable: nextAvailable };
  });
}

export async function releaseInventoryReservationAtomic(params: {
  reservationId: string;
  actorId: string;
  actorName: string;
  reason?: string;
}): Promise<FirestoreResult<{ reservationId: string }>> {
  const db = getFirebaseDb();
  if (!db) {
    return { ok: false, code: 'unavailable', userMessage: 'Sin conexión a Cloud Firestore.', retryable: true };
  }

  return runFirestoreTransaction('T4:releaseInventoryReservationAtomic', async (tx) => {
    const resRef = doc(db, 'reservas_inventario', params.reservationId);
    const resSnap = await tx.get(resRef);
    if (!resSnap.exists()) {
      throw new Error(`Reserva ${params.reservationId} no encontrada.`);
    }
    const rData = resSnap.data();
    if (rData.status === 'released' || rData.status === 'dispatched') {
      throw new Error(`La reserva ${params.reservationId} ya está en estado ${rData.status}.`);
    }

    const qty = Number(rData.quantity || 0);
    const prodRef = doc(db, COLECCIONES_V3.productos, String(rData.productId));
    const balRef = doc(db, 'stock_balances', `${rData.warehouseId}_${rData.sku}`);
    const [prodSnap, balSnap] = await Promise.all([tx.get(prodRef), tx.get(balRef)]);
    const now = new Date().toISOString();

    if (prodSnap.exists()) {
      const pData = prodSnap.data();
      const realStock = Number(pData.realStock ?? pData.stock ?? 0);
      const nextRes = Math.max(0, Number(pData.reservedStock ?? 0) - qty);
      tx.set(
        prodRef,
        stripUndefinedDeep({
          reservedStock: nextRes,
          availableStock: Math.max(0, realStock - nextRes),
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: params.actorId,
          _version: Number(pData._version || 0) + 1,
        }),
        { merge: true }
      );
    }

    if (balSnap.exists()) {
      const bData = balSnap.data();
      const balQty = Number(bData.quantity || 0);
      const nextBalRes = Math.max(0, Number(bData.reservedQty || 0) - qty);
      tx.set(
        balRef,
        stripUndefinedDeep({
          reservedQty: nextBalRes,
          availableQty: Math.max(0, balQty - nextBalRes),
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: params.actorId,
          _version: Number(bData._version || 0) + 1,
        }),
        { merge: true }
      );
    }

    tx.set(
      resRef,
      stripUndefinedDeep({
        status: 'released',
        releasedAt: now,
        releasedBy: params.actorName,
        releaseReason: params.reason || 'Liberación manual de reserva',
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
        _version: Number(rData._version || 0) + 1,
      }),
      { merge: true }
    );

    const kardexRef = doc(collection(db, 'movimientos_kardex'));
    tx.set(
      kardexRef,
      stripUndefinedDeep({
        id: kardexRef.id,
        productId: String(rData.productId),
        productSku: String(rData.sku),
        productName: String(rData.productName || rData.sku),
        warehouseId: String(rData.warehouseId),
        projectCode: String(rData.projectCode || rData.projectId || ''),
        userId: params.actorId,
        userName: params.actorName,
        type: 'LIBERACION_RESERVA',
        previousStock: 0,
        newStock: qty,
        delta: qty,
        reason: params.reason || `Liberación de reserva ${params.reservationId}`,
        timestamp: now,
      })
    );

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'inventario',
        action: 'INVENTORY_RESERVATION_RELEASED',
        performedByUserId: params.actorId,
        performedByName: params.actorName,
        targetEntityId: params.reservationId,
        details: `Liberada reserva ${params.reservationId} de ${qty} uds SKU ${rData.sku}.`,
      })
    );

    return { reservationId: params.reservationId };
  });
}

// ============================================================================
// T5 — APROBACIÓN MAKER-CHECKER DE TIMESHEETS Y EXPENSES
// ============================================================================

export async function approveTimesheetAtomic(params: {
  timesheetId: string;
  projectId?: string;
  taskId?: string;
  hours: number;
  hourlyRateCOP: number;
  totalCostCOP: number;
  workerUserId?: string;
  workerName?: string;
  date?: string;
  approverId: string;
  approverName: string;
}): Promise<FirestoreResult<{ timesheetId: string; totalCostCOP: number }>> {
  const db = getFirebaseDb();
  if (!db) {
    return { ok: false, code: 'unavailable', userMessage: 'Sin conexión a Cloud Firestore.', retryable: true };
  }
  if (params.workerUserId && params.workerUserId === params.approverId) {
    return {
      ok: false,
      code: 'permission-denied',
      userMessage: 'Segregación de Funciones (Maker-Checker): no puedes aprobar tu propio registro de horas.',
      retryable: false,
    };
  }

  return runFirestoreTransaction('T5:approveTimesheetAtomic', async (tx) => {
    const tsRef = doc(db, 'timesheets', params.timesheetId);
    const periodKey = (params.date || new Date().toISOString().slice(0, 10)).slice(0, 7);
    const periodRef = doc(db, 'accounting_periods', periodKey);
    const projectRef = params.projectId ? doc(db, 'projects', params.projectId) : null;
    const wbsTaskRef =
      params.projectId && params.taskId
        ? doc(db, 'projects', params.projectId, 'wbs_tasks', params.taskId)
        : null;

    const [tsSnap, periodSnap, projectSnap, wbsSnap] = await Promise.all([
      tx.get(tsRef),
      tx.get(periodRef),
      projectRef ? tx.get(projectRef) : Promise.resolve(null),
      wbsTaskRef ? tx.get(wbsTaskRef) : Promise.resolve(null),
    ]);

    if (periodSnap.exists() && String(periodSnap.data()?.status || '').toLowerCase() === 'cerrado') {
      throw new Error(`El período contable ${periodKey} se encuentra cerrado.`);
    }

    if (tsSnap.exists()) {
      const tsData = tsSnap.data();
      if (tsData.status === 'approved') {
        throw new Error('Este registro de horas ya fue aprobado.');
      }
      if (tsData.userId && tsData.userId === params.approverId) {
        throw new Error('Maker-Checker: no puedes aprobar tus propias horas.');
      }
    }

    const now = new Date().toISOString();
    const laborCost = Math.max(0, Number(params.totalCostCOP || params.hours * params.hourlyRateCOP || 0));

    tx.set(
      tsRef,
      stripUndefinedDeep({
        id: params.timesheetId,
        status: 'approved',
        hourlyRateCOP: params.hourlyRateCOP,
        totalCostCOP: laborCost,
        approvedBy: params.approverId,
        approvedByName: params.approverName,
        approvedAt: now,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.approverId,
        _version: (tsSnap.exists() ? Number(tsSnap.data()._version || 0) : 0) + 1,
      }),
      { merge: true }
    );

    if (wbsTaskRef && wbsSnap && wbsSnap.exists()) {
      const tData = wbsSnap.data();
      const nextActual = Number(tData.actualHours || 0) + Number(params.hours || 0);
      const planned = Number(tData.plannedHours || 0);
      tx.set(
        wbsTaskRef,
        stripUndefinedDeep({
          actualHours: nextActual,
          progressPct: planned > 0 ? Math.min(100, Math.round((nextActual / planned) * 100)) : Number(tData.progressPct || 0),
          updatedAt: now,
          _updatedBy: params.approverId,
        }),
        { merge: true }
      );
    }

    if (projectRef && projectSnap && projectSnap.exists()) {
      const pData = projectSnap.data();
      const prevHours = Number(pData.aggregates?.totalActualHours || 0);
      const prevAc = Number(pData.aggregates?.totalActualCostAC ?? pData.aggregates?.actualCostAC ?? 0);
      const nextAgg = recalcAggregates(
        pData.aggregates,
        {
          totalActualHours: prevHours + Number(params.hours || 0),
          totalActualCostAC: prevAc + laborCost,
          actualCostAC: prevAc + laborCost,
        },
        Number(pData.contractAmount ?? pData.budgetPV ?? 0)
      );

      tx.set(
        projectRef,
        stripUndefinedDeep({
          aggregates: nextAgg,
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: params.approverId,
        }),
        { merge: true }
      );

      const costItemRef = doc(db, 'projects', params.projectId!, 'cost_items', `cost-ts-${params.timesheetId}`);
      tx.set(
        costItemRef,
        stripUndefinedDeep({
          id: `cost-ts-${params.timesheetId}`,
          projectId: params.projectId,
          itemCode: 'MO-ITK',
          concept: `Mano de Obra ITK - ${params.workerName || 'Técnico'} (${params.hours}h)`,
          costType: 'directo',
          plannedTotal: 0,
          committedTotal: 0,
          actualTotal: laborCost,
          originType: 'TIMESHEET',
          originId: params.timesheetId,
          updatedAt: now,
          _version: 1,
          _updatedBy: params.approverId,
        }),
        { merge: true }
      );
    }

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'operaciones',
        action: 'timesheet_approved',
        performedByUserId: params.approverId,
        performedByName: params.approverName,
        targetEntityId: params.timesheetId,
        details: `Aprobación atómica de ${params.hours}h (${params.workerName || params.workerUserId || 'Colaborador'}) por COP $${laborCost.toLocaleString('es-CO')}.`,
      })
    );

    return { timesheetId: params.timesheetId, totalCostCOP: laborCost };
  });
}

export async function approveExpenseAtomic(params: {
  expenseId: string;
  projectId?: string;
  amountCOP: number;
  submitterUserId?: string;
  submitterName?: string;
  description?: string;
  date?: string;
  approverId: string;
  approverName: string;
}): Promise<FirestoreResult<{ expenseId: string; amountCOP: number }>> {
  const db = getFirebaseDb();
  if (!db) {
    return { ok: false, code: 'unavailable', userMessage: 'Sin conexión a Cloud Firestore.', retryable: true };
  }
  if (params.submitterUserId && params.submitterUserId === params.approverId) {
    return {
      ok: false,
      code: 'permission-denied',
      userMessage: 'Segregación de Funciones (Maker-Checker): no puedes aprobar un gasto radicado por ti mismo.',
      retryable: false,
    };
  }

  return runFirestoreTransaction('T5:approveExpenseAtomic', async (tx) => {
    const expRef = doc(db, 'expenses', params.expenseId);
    const periodKey = (params.date || new Date().toISOString().slice(0, 10)).slice(0, 7);
    const periodRef = doc(db, 'accounting_periods', periodKey);
    const projectRef = params.projectId ? doc(db, 'projects', params.projectId) : null;

    const [expSnap, periodSnap, projectSnap] = await Promise.all([
      tx.get(expRef),
      tx.get(periodRef),
      projectRef ? tx.get(projectRef) : Promise.resolve(null),
    ]);

    if (periodSnap.exists() && String(periodSnap.data()?.status || '').toLowerCase() === 'cerrado') {
      throw new Error(`El período contable ${periodKey} está cerrado; no se pueden aprobar gastos en él.`);
    }

    if (expSnap.exists()) {
      const eData = expSnap.data();
      if (eData.status === 'approved') {
        throw new Error('Este gasto ya fue aprobado previamente.');
      }
      if (eData.userId && eData.userId === params.approverId) {
        throw new Error('Maker-Checker: no puedes aprobar tu propio gasto.');
      }
    }

    const now = new Date().toISOString();
    const costCOP = Math.max(0, Number(params.amountCOP || 0));

    tx.set(
      expRef,
      stripUndefinedDeep({
        id: params.expenseId,
        status: 'approved',
        approvedBy: params.approverId,
        approvedByName: params.approverName,
        approvedAt: now,
        costMatrixInjected: Boolean(params.projectId),
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.approverId,
        _version: (expSnap.exists() ? Number(expSnap.data()._version || 0) : 0) + 1,
      }),
      { merge: true }
    );

    if (projectRef && projectSnap && projectSnap.exists() && costCOP > 0) {
      const pData = projectSnap.data();
      const prevAc = Number(pData.aggregates?.totalActualCostAC ?? pData.aggregates?.actualCostAC ?? 0);
      const nextAgg = recalcAggregates(
        pData.aggregates,
        {
          totalActualCostAC: prevAc + costCOP,
          actualCostAC: prevAc + costCOP,
        },
        Number(pData.contractAmount ?? pData.budgetPV ?? 0)
      );

      tx.set(
        projectRef,
        stripUndefinedDeep({
          aggregates: nextAgg,
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: params.approverId,
        }),
        { merge: true }
      );

      const costItemRef = doc(db, 'projects', params.projectId!, 'cost_items', `cost-exp-${params.expenseId}`);
      tx.set(
        costItemRef,
        stripUndefinedDeep({
          id: `cost-exp-${params.expenseId}`,
          projectId: params.projectId,
          itemCode: 'GASTO-CAMPO',
          concept: params.description || `Gasto Legalizado ${params.expenseId}`,
          costType: 'directo',
          plannedTotal: 0,
          committedTotal: 0,
          actualTotal: costCOP,
          originType: 'EXPENSE',
          originId: params.expenseId,
          updatedAt: now,
          _version: 1,
          _updatedBy: params.approverId,
        }),
        { merge: true }
      );
    }

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'gastos',
        action: 'expense_approved',
        performedByUserId: params.approverId,
        performedByName: params.approverName,
        targetEntityId: params.expenseId,
        details: `Aprobación contable atómica de gasto ${params.expenseId} por COP $${costCOP.toLocaleString('es-CO')} (${params.approverName}).`,
        previousValue: 'pending',
        newValue: 'approved',
      })
    );

    return { expenseId: params.expenseId, amountCOP: costCOP };
  });
}

// ============================================================================
// T6 — APROBACIÓN ATÓMICA DE ORDEN DE CAMBIO (OTROSÍ / ECO)
// ============================================================================

export async function approveChangeOrderAtomic(params: {
  projectId: string;
  changeOrderId: string;
  code: string;
  title: string;
  amountDeltaCOP: number;
  daysAdded?: number;
  approvedByClientActNo: string;
  approvalDate: string;
  contractId?: string;
  createMilestone?: boolean;
  actorId: string;
  actorName: string;
}): Promise<FirestoreResult<{ changeOrderId: string; newContractAmount: number; newEndDate?: string }>> {
  const db = getFirebaseDb();
  if (!db) {
    return { ok: false, code: 'unavailable', userMessage: 'Sin conexión a Cloud Firestore.', retryable: true };
  }

  return runFirestoreTransaction('T6:approveChangeOrderAtomic', async (tx) => {
    const projectRef = doc(db, 'projects', params.projectId);
    const coRef = doc(db, 'projects', params.projectId, 'change_orders', params.changeOrderId);

    const [projectSnap, coSnap] = await Promise.all([tx.get(projectRef), tx.get(coRef)]);
    if (!projectSnap.exists()) {
      throw new Error(`Proyecto ${params.projectId} no encontrado.`);
    }
    if (coSnap.exists() && coSnap.data()?.status === 'approved') {
      throw new Error('Esta Orden de Cambio ya fue aprobada y es inmutable.');
    }

    const pData = projectSnap.data();
    const resolvedContractId = params.contractId || (pData.contractId ? String(pData.contractId) : '');
    const contractRef = resolvedContractId ? doc(db, 'contracts', resolvedContractId) : null;
    const contractSnap = contractRef ? await tx.get(contractRef) : null;

    const now = new Date().toISOString();
    const deltaCOP = Number(params.amountDeltaCOP || 0);
    const prevPV = Number(pData.budgetPV || 0);
    const prevContract = Number(pData.contractAmount ?? prevPV);
    const newContractAmount = prevContract + deltaCOP;
    const newPV = prevPV + deltaCOP;

    let newEndDate = pData.endDate ? String(pData.endDate) : undefined;
    if ((params.daysAdded || 0) > 0 && newEndDate) {
      const d = new Date(newEndDate);
      if (!Number.isNaN(d.getTime())) {
        d.setDate(d.getDate() + Number(params.daysAdded));
        newEndDate = d.toISOString().split('T')[0];
      }
    }

    const prevApprovedCO = Number(pData.aggregates?.approvedChangeOrdersCOP || 0);
    const prevOpenCO = Number(pData.aggregates?.openChangeOrdersCount || 0);
    const nextAgg = recalcAggregates(
      pData.aggregates,
      {
        plannedBudgetPV: newPV,
        totalPlannedCostPV: newPV,
        approvedChangeOrdersCOP: prevApprovedCO + deltaCOP,
        openChangeOrdersCount: Math.max(0, prevOpenCO - 1),
      },
      newContractAmount
    );

    tx.set(
      coRef,
      stripUndefinedDeep({
        id: params.changeOrderId,
        projectId: params.projectId,
        code: params.code,
        title: params.title,
        amountDeltaCOP: deltaCOP,
        daysAdded: params.daysAdded || 0,
        status: 'approved',
        approvedByClient: params.approvedByClientActNo,
        approvalDate: params.approvalDate,
        approvedBy: params.actorId,
        approvedByName: params.actorName,
        approvedAt: now,
        updatedAt: now,
        _version: (coSnap.exists() ? Number(coSnap.data()._version || 0) : 0) + 1,
        _updatedBy: params.actorId,
      }),
      { merge: true }
    );

    tx.set(
      projectRef,
      stripUndefinedDeep({
        budgetPV: newPV,
        contractAmount: newContractAmount,
        ...(newEndDate ? { endDate: newEndDate } : {}),
        aggregates: nextAgg,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
        _version: Number(pData._version || 0) + 1,
      }),
      { merge: true }
    );

    if (contractRef && contractSnap && contractSnap.exists()) {
      const cData = contractSnap.data();
      tx.set(
        contractRef,
        stripUndefinedDeep({
          amendedAmountCOP: Number(cData.amendedAmountCOP ?? cData.contractAmountCOP ?? prevContract) + deltaCOP,
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: params.actorId,
        }),
        { merge: true }
      );
    }

    if (deltaCOP > 0) {
      const costItemRef = doc(db, 'projects', params.projectId, 'cost_items', `co-${params.changeOrderId}`);
      tx.set(
        costItemRef,
        stripUndefinedDeep({
          id: `co-${params.changeOrderId}`,
          projectId: params.projectId,
          itemCode: params.code,
          concept: `Otrosí ${params.code}: ${params.title}`,
          costType: 'directo',
          plannedTotal: deltaCOP,
          committedTotal: 0,
          actualTotal: 0,
          originType: 'CHANGE_ORDER',
          originId: params.changeOrderId,
          updatedAt: now,
          _version: 1,
          _updatedBy: params.actorId,
        }),
        { merge: true }
      );

      if (params.createMilestone) {
        const msId = `M-CO-${params.changeOrderId}`;
        const msRef = doc(db, 'milestones', msId);
        tx.set(
          msRef,
          stripUndefinedDeep({
            id: msId,
            projectId: params.projectId,
            projectCode: String(pData.code || ''),
            projectName: String(pData.name || ''),
            clientId: String(pData.clientId || ''),
            clientName: String(pData.clientName || ''),
            milestoneIndex: 99,
            title: `Otrosí ${params.code}: ${params.title}`,
            percentage: 0,
            amountCOP: deltaCOP,
            dueDate: newEndDate || params.approvalDate,
            acceptanceActSigned: false,
            invoiceIssued: false,
            isPaid: false,
            updatedAt: now,
            _version: 1,
            _updatedBy: params.actorId,
          })
        );
      }
    }

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'proyectos',
        action: 'CHANGE_ORDER_APPROVED',
        performedByUserId: params.actorId,
        performedByName: params.actorName,
        targetEntityId: params.changeOrderId,
        details: `Otrosí ${params.code} aprobado atómicamente en proyecto ${params.projectId} por COP $${deltaCOP.toLocaleString('es-CO')} (Acta ${params.approvedByClientActNo}).`,
      })
    );

    return { changeOrderId: params.changeOrderId, newContractAmount, newEndDate };
  });
}

// ============================================================================
// T7 — ENTREGA ATÓMICA DE EPP (ppe_deliveries + erp_products + stock_balances + erp_kardex + audit_logs)
// ============================================================================

export async function deliverPpeAtomic(params: {
  actId: string;
  warehouseId: string;
  productId: string;
  sku: string;
  productName: string;
  quantity: number;
  employeeId: string;
  employeeName: string;
  category: string;
  serial?: string;
  lifeMonths: number;
  deliveredAt: string;
  actorId: string;
  actorName: string;
}): Promise<FirestoreResult<{ actId: string; remainingStock: number }>> {
  const db = getFirebaseDb();
  if (!db) {
    return { ok: false, code: 'unavailable', userMessage: 'Sin conexión a Cloud Firestore.', retryable: true };
  }
  if (!Number.isFinite(params.quantity) || params.quantity <= 0) {
    return { ok: false, code: 'invalid-argument', userMessage: 'La cantidad de EPP debe ser mayor a 0.', retryable: false };
  }

  return runFirestoreTransaction('T7:deliverPpeAtomic', async (tx) => {
    const prodRef = doc(db, COLECCIONES_V3.productos, params.productId);
    const balRef = doc(db, 'stock_balances', `${params.warehouseId}_${params.sku}`);
    const [prodSnap, balSnap] = await Promise.all([tx.get(prodRef), tx.get(balRef)]);

    const balQty = balSnap.exists() ? Number(balSnap.data().quantity || 0) : 0;
    const balRes = balSnap.exists() ? Number(balSnap.data().reservedQty || 0) : 0;
    if (balSnap.exists() && balQty - balRes < params.quantity) {
      throw new Error(
        `Stock insuficiente en bodega (${params.warehouseId}) para EPP ${params.sku}: disponible ${balQty - balRes}, solicitado ${params.quantity}.`
      );
    }

    const prevReal = prodSnap.exists() ? Number(prodSnap.data().realStock ?? prodSnap.data().stock ?? 0) : balQty;
    const prevRes = prodSnap.exists() ? Number(prodSnap.data().reservedStock ?? 0) : 0;
    if (prodSnap.exists() && prevReal - prevRes < params.quantity) {
      throw new Error(
        `Stock global insuficiente para EPP ${params.sku}: disponible ${prevReal - prevRes}, solicitado ${params.quantity}.`
      );
    }

    const now = new Date().toISOString();
    const nextReal = Math.max(0, prevReal - params.quantity);
    const nextBalQty = Math.max(0, (balSnap.exists() ? balQty : prevReal) - params.quantity);

    if (prodSnap.exists()) {
      tx.set(
        prodRef,
        stripUndefinedDeep({
          realStock: nextReal,
          availableStock: Math.max(0, nextReal - prevRes),
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: params.actorId,
          _version: Number(prodSnap.data()._version || 0) + 1,
        }),
        { merge: true }
      );
    }

    tx.set(
      balRef,
      stripUndefinedDeep({
        id: `${params.warehouseId}_${params.sku}`,
        warehouseId: params.warehouseId,
        sku: params.sku,
        productId: params.productId,
        quantity: nextBalQty,
        reservedQty: balRes,
        availableQty: Math.max(0, nextBalQty - balRes),
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
        _version: (balSnap.exists() ? Number(balSnap.data()._version || 0) : 0) + 1,
      }),
      { merge: true }
    );

    const ppeRef = doc(db, 'ppe_deliveries', params.actId);
    tx.set(
      ppeRef,
      stripUndefinedDeep({
        id: params.actId,
        employeeId: params.employeeId,
        employeeName: params.employeeName,
        category: params.category,
        itemName: `${params.sku} - ${params.productName} (x${params.quantity})`,
        productId: params.productId,
        sku: params.sku,
        warehouseId: params.warehouseId,
        quantity: params.quantity,
        ...(params.serial ? { serial: params.serial } : {}),
        lifeMonths: params.lifeMonths || 12,
        deliveredAt: params.deliveredAt,
        signatureConfirmed: true,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
        _version: 1,
      })
    );

    const kardexRef = doc(collection(db, 'movimientos_kardex'));
    tx.set(
      kardexRef,
      stripUndefinedDeep({
        id: kardexRef.id,
        productId: params.productId,
        productSku: params.sku,
        productName: params.productName,
        warehouseId: params.warehouseId,
        userId: params.actorId,
        userName: params.actorName,
        type: 'ENTREGA_DOTACION_EPP',
        previousStock: prevReal,
        newStock: nextReal,
        delta: -params.quantity,
        reason: `Entrega EPP ${params.actId} a ${params.employeeName}`,
        timestamp: now,
      })
    );

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'ppe_deliveries',
        action: 'ENTREGA_DOTACION_EPP',
        performedByUserId: params.actorId,
        performedByName: params.actorName,
        targetEntityId: params.actId,
        details: `Entrega atómica de ${params.quantity}x ${params.sku} a ${params.employeeName} desde bodega ${params.warehouseId}.`,
      })
    );

    return { actId: params.actId, remainingStock: nextReal };
  });
}

// ============================================================================
// T8 — CREACIÓN DE REMISIÓN CON CONSECUTIVO TRANSACCIONAL ÚNICO (counters/REM)
// ============================================================================

export async function createRemissionAtomicWithConsecutive(params: {
  remission: Record<string, unknown> & { id: string };
  actorId: string;
  actorName: string;
}): Promise<FirestoreResult<{ remissionId: string; remissionNumber: string }>> {
  const db = getFirebaseDb();
  if (!db) {
    return { ok: false, code: 'unavailable', userMessage: 'Sin conexión a Cloud Firestore.', retryable: true };
  }

  return runFirestoreTransaction('T8:createRemissionAtomicWithConsecutive', async (tx: Transaction) => {
    const remissionNumber = await getNextConsecutiveInTx(tx, 'REM', 'REM', 4, true);
    const now = new Date().toISOString();
    const remRef = doc(db, 'remissions', params.remission.id);

    tx.set(
      remRef,
      stripUndefinedDeep({
        ...params.remission,
        remissionNumber,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: params.actorId,
        _version: 1,
      }),
      { merge: true }
    );

    const auditRef = doc(collection(db, 'audit_logs'));
    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'remissions',
        action: 'REMISSION_CREATED',
        performedByUserId: params.actorId,
        performedByName: params.actorName,
        targetEntityId: params.remission.id,
        details: `Remisión ${remissionNumber} creada con consecutivo atómico counters/REM.`,
      })
    );

    return { remissionId: params.remission.id, remissionNumber };
  });
}
