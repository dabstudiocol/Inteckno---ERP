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
