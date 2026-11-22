import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  runTransaction,
  addDoc,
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
    () => {
      // Silenciar error transitorio de red/permisos en snapshot
    }
  );
}

export async function saveGranularRecord<T extends { id: string; _version?: number }>(
  collectionName: string,
  record: T,
  actorName?: string,
  auditAction?: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const ref = doc(db, collectionName, record.id);
  const nextVersion = (record._version || 0) + 1;
  await setDoc(
    ref,
    {
      ...record,
      _version: nextVersion,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );

  if (auditAction) {
    await addDoc(collection(db, 'audit_logs'), {
      action: auditAction,
      collection: collectionName,
      recordId: record.id,
      actor: actorName || 'Sistema',
      timestamp: new Date().toISOString(),
    }).catch(() => {});
  }
}

export async function confirmWarehouseTransferAtomic(params: {
  transferId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  sku: string;
  quantity: number;
  actorName: string;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const { transferId, fromWarehouseId, toWarehouseId, sku, quantity, actorName } = params;
  const transferRef = doc(db, 'warehouse_transfers', transferId);
  const fromBalRef = doc(db, 'stock_balances', `${fromWarehouseId}_${sku}`);
  const toBalRef = doc(db, 'stock_balances', `${toWarehouseId}_${sku}`);

  await runTransaction(db, async (tx) => {
    const fromSnap = await tx.get(fromBalRef);
    const toSnap = await tx.get(toBalRef);
    const fromQty = fromSnap.exists() ? Number(fromSnap.data().quantity || 0) : 0;
    const toQty = toSnap.exists() ? Number(toSnap.data().quantity || 0) : 0;

    tx.set(
      fromBalRef,
      {
        id: `${fromWarehouseId}_${sku}`,
        warehouseId: fromWarehouseId,
        sku,
        quantity: Math.max(0, fromQty - quantity),
        _version: (fromSnap.exists() ? Number(fromSnap.data()._version || 0) : 0) + 1,
        updatedAt: new Date().toISOString(),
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
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );

    tx.set(
      transferRef,
      {
        status: 'recibido',
        receivedAt: new Date().toISOString(),
        receivedBy: actorName,
      },
      { merge: true }
    );
  });

  await addDoc(collection(db, 'erp_kardex'), {
    type: 'TRANSFERENCIA_BODEGA',
    sku,
    quantity,
    fromWarehouseId,
    toWarehouseId,
    transferId,
    actor: actorName,
    createdAt: new Date().toISOString(),
  }).catch(() => {});
}

export async function recordKardexAndStockAtomic(params: {
  warehouseId: string;
  sku: string;
  deltaQty: number;
  unitCost?: number;
  type: 'ENTRADA_LANDED_COST' | 'LIBERACION_QC' | 'ENTREGA_DOTACION_EPP';
  referenceId: string;
  actorName: string;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const { warehouseId, sku, deltaQty, unitCost, type, referenceId, actorName } = params;
  const balRef = doc(db, 'stock_balances', `${warehouseId}_${sku}`);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(balRef);
    const prevQty = snap.exists() ? Number(snap.data().quantity || 0) : 0;
    const nextQty = Math.max(0, prevQty + deltaQty);
    tx.set(
      balRef,
      {
        id: `${warehouseId}_${sku}`,
        warehouseId,
        sku,
        quantity: nextQty,
        ...(unitCost !== undefined ? { unitCost } : {}),
        _version: (snap.exists() ? Number(snap.data()._version || 0) : 0) + 1,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  });

  await addDoc(collection(db, 'erp_kardex'), {
    type,
    sku,
    quantity: deltaQty,
    unitCost: unitCost || 0,
    warehouseId,
    referenceId,
    actor: actorName,
    createdAt: new Date().toISOString(),
  }).catch(() => {});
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
  reason: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const ref = doc(db, collectionName, id);
  await setDoc(
    ref,
    {
      isDeleted: true,
      status: 'archivado',
      deletedAt: new Date().toISOString(),
      deletedBy: actorName,
      deleteReason: reason,
    },
    { merge: true }
  );
  await addDoc(collection(db, 'audit_logs'), {
    action: 'SOFT_DELETE_ARCHIVADO',
    collection: collectionName,
    recordId: id,
    actor: actorName,
    reason,
    timestamp: new Date().toISOString(),
  }).catch(() => {});
}

export async function voidImmutableDoc(
  collectionName: string,
  id: string,
  actorName: string,
  voidReason: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const ref = doc(db, collectionName, id);
  await setDoc(
    ref,
    {
      status: 'anulado',
      voidedAt: new Date().toISOString(),
      voidedBy: actorName,
      voidReason,
    },
    { merge: true }
  );
  await addDoc(collection(db, 'audit_logs'), {
    action: 'ANULACION_INMUTABLE',
    collection: collectionName,
    recordId: id,
    actor: actorName,
    reason: voidReason,
    timestamp: new Date().toISOString(),
  }).catch(() => {});
}
