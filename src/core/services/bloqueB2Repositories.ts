import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  runTransaction,
} from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';

export function subscribeGranularCollection<T>(
  collectionName: string,
  onData: (items: T[]) => void
): () => void {
  const db = getFirebaseDb();
  if (!db) return () => {};
  const colRef = collection(db, collectionName);
  return onSnapshot(
    colRef,
    (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      onData(list);
    },
    (err) => {
      console.warn(`[GranularRepo] Snapshot error en ${collectionName}:`, err?.code || err);
    }
  );
}

export async function saveGranularRecord<T extends { id: string; _version?: number }>(
  collectionName: string,
  record: T,
  actorName?: string,
  auditAction?: string,
  actorUserId?: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const now = new Date().toISOString();
  const ref = doc(db, collectionName, record.id);
  const nextVersion = (record._version || 0) + 1;
  await setDoc(
    ref,
    {
      ...record,
      _version: nextVersion,
      updatedAt: now,
    },
    { merge: true }
  );

  if (auditAction) {
    const logRef = doc(collection(db, 'audit_logs'));
    await setDoc(logRef, {
      id: logRef.id,
      timestamp: now,
      module: collectionName,
      action: auditAction,
      performedByUserId: actorUserId || actorName || 'system',
      performedByName: actorName || 'Sistema',
      targetEntityId: record.id,
      details: `${auditAction} en ${collectionName}/${record.id}`,
    });
  }
}

export async function confirmWarehouseTransferAtomic(params: {
  transferId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  sku: string;
  productId?: string;
  productName?: string;
  quantity: number;
  actorName: string;
  actorUserId?: string;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const { transferId, fromWarehouseId, toWarehouseId, sku, productId, productName, quantity, actorName, actorUserId } = params;
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error(`Cantidad inválida para traslado (${quantity}).`);
  }
  const now = new Date().toISOString();
  const transferRef = doc(db, 'warehouse_transfers', transferId);
  const fromBalRef = doc(db, 'stock_balances', `${fromWarehouseId}_${sku}`);
  const toBalRef = doc(db, 'stock_balances', `${toWarehouseId}_${sku}`);
  const kardexRef = doc(collection(db, 'erp_kardex'));

  await runTransaction(db, async (tx) => {
    const fromSnap = await tx.get(fromBalRef);
    const toSnap = await tx.get(toBalRef);
    const fromQty = fromSnap.exists() ? Number(fromSnap.data().quantity || 0) : 0;
    const toQty = toSnap.exists() ? Number(toSnap.data().quantity || 0) : 0;

    if (fromQty < quantity) {
      throw new Error(
        `Stock insuficiente en bodega origen (${fromWarehouseId}) para SKU ${sku}: disponible ${fromQty}, solicitado ${quantity}.`
      );
    }

    const nextFromQty = fromQty - quantity;

    tx.set(
      fromBalRef,
      {
        id: `${fromWarehouseId}_${sku}`,
        warehouseId: fromWarehouseId,
        sku,
        quantity: nextFromQty,
        _version: (fromSnap.exists() ? Number(fromSnap.data()._version || 0) : 0) + 1,
        updatedAt: now,
      },
      { merge: true }
    );

    tx.set(
      toBalRef,
      {
        id: `${toWarehouseId}_${sku}`,
        warehouseId: toWarehouseId,
        sku,
        quantity: toQty + quantity,
        _version: (toSnap.exists() ? Number(toSnap.data()._version || 0) : 0) + 1,
        updatedAt: now,
      },
      { merge: true }
    );

    tx.set(
      transferRef,
      {
        status: 'recibido',
        receivedAt: now,
        receivedBy: actorName,
      },
      { merge: true }
    );

    tx.set(kardexRef, {
      id: kardexRef.id,
      productId: productId || sku,
      productSku: sku,
      productName: productName || sku,
      userId: actorUserId || actorName,
      userName: actorName,
      type: 'TRANSFERENCIA_BODEGA',
      previousStock: fromQty,
      newStock: nextFromQty,
      delta: -quantity,
      reason: `Traslado ${transferId}: ${fromWarehouseId} -> ${toWarehouseId}`,
      timestamp: now,
    });
  });
}

export async function recordKardexAndStockAtomic(params: {
  warehouseId: string;
  sku: string;
  productId?: string;
  productName?: string;
  deltaQty: number;
  unitCost?: number;
  type: 'ENTRADA_LANDED_COST' | 'LIBERACION_QC' | 'ENTREGA_DOTACION_EPP' | 'RECEPCION_OC' | 'BAJA_INVENTARIO' | 'DESPACHO_REMISION' | 'REINGRESO_REMISION' | 'CONSUMO_OT_EAM';
  referenceId: string;
  actorName: string;
  actorUserId?: string;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const { warehouseId, sku, productId, productName, deltaQty, unitCost, type, referenceId, actorName, actorUserId } = params;
  const now = new Date().toISOString();
  const balRef = doc(db, 'stock_balances', `${warehouseId}_${sku}`);
  const kardexRef = doc(collection(db, 'erp_kardex'));

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(balRef);
    const prevQty = snap.exists() ? Number(snap.data().quantity || 0) : 0;
    const nextQty = prevQty + deltaQty;
    if (nextQty < 0) {
      throw new Error(
        `Stock insuficiente en bodega (${warehouseId}) para SKU ${sku}: disponible ${prevQty}, delta ${deltaQty}.`
      );
    }

    tx.set(
      balRef,
      {
        id: `${warehouseId}_${sku}`,
        warehouseId,
        sku,
        quantity: nextQty,
        ...(unitCost !== undefined ? { unitCost } : {}),
        _version: (snap.exists() ? Number(snap.data()._version || 0) : 0) + 1,
        updatedAt: now,
      },
      { merge: true }
    );

    tx.set(kardexRef, {
      id: kardexRef.id,
      productId: productId || sku,
      productSku: sku,
      productName: productName || sku,
      userId: actorUserId || actorName,
      userName: actorName,
      type,
      previousStock: prevQty,
      newStock: nextQty,
      delta: deltaQty,
      unitCost: unitCost || 0,
      reason: `${type} (${referenceId}) en bodega ${warehouseId}`,
      timestamp: now,
    });
  });
}

export function checkThreeWayBudgetAvailability(params: {
  projectBudgeted: number;
  committedInPOs: number;
  executedInMatrix: number;
  newPoAmount: number;
}): { available: number; exceeds: boolean } {
  const { projectBudgeted, committedInPOs, executedInMatrix, newPoAmount } = params;
  const available = projectBudgeted - Math.max(committedInPOs, executedInMatrix);
  return {
    available,
    exceeds: projectBudgeted > 0 && newPoAmount > available,
  };
}

export async function softDeleteGranularDoc(
  collectionName: string,
  id: string,
  actorName: string,
  reason: string,
  actorUserId?: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const now = new Date().toISOString();
  const ref = doc(db, collectionName, id);
  await setDoc(
    ref,
    {
      isDeleted: true,
      status: 'archivado',
      deletedAt: now,
      deletedBy: actorName,
      deleteReason: reason,
    },
    { merge: true }
  );
  const logRef = doc(collection(db, 'audit_logs'));
  await setDoc(logRef, {
    id: logRef.id,
    timestamp: now,
    module: collectionName,
    action: 'SOFT_DELETE_ARCHIVADO',
    performedByUserId: actorUserId || actorName || 'system',
    performedByName: actorName || 'Sistema',
    targetEntityId: id,
    details: reason || `Archivo lógico en ${collectionName}/${id}`,
  });
}

export async function voidImmutableDoc(
  collectionName: string,
  id: string,
  actorName: string,
  voidReason: string,
  actorUserId?: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const now = new Date().toISOString();
  const ref = doc(db, collectionName, id);
  await setDoc(
    ref,
    {
      status: 'anulado',
      voidedAt: now,
      voidedBy: actorName,
      voidReason,
    },
    { merge: true }
  );
  const logRef = doc(collection(db, 'audit_logs'));
  await setDoc(logRef, {
    id: logRef.id,
    timestamp: now,
    module: collectionName,
    action: 'ANULACION_INMUTABLE',
    performedByUserId: actorUserId || actorName || 'system',
    performedByName: actorName || 'Sistema',
    targetEntityId: id,
    details: voidReason || `Anulación en ${collectionName}/${id}`,
  });
}
