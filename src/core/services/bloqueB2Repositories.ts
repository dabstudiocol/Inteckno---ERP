import {
  collection,
  doc,
  onSnapshot,
  query,
  limit,
  orderBy,
  QueryConstraint,
  DocumentReference,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { COLECCIONES_V3 } from './spanishSchemaV3';
import {
  getFirebaseDb,
  getFirebaseStorage,
  reportSnapshotSyncMeta,
  clearSnapshotSyncMeta,
} from './firebaseClient';

export async function uploadInventoryDocument(
  folderPath: string,
  file: File
): Promise<{ urlArchivo: string; storagePath: string; nombreArchivo: string }> {
  const allowedExt = /\.(pdf|png|jpe?g|webp|docx?|xlsx?)$/i;
  if (!allowedExt.test(file.name)) {
    throw new Error('Formato no permitido. Solo se aceptan PDF, imágenes, Word o Excel.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('El archivo supera el tamaño máximo de 15 MB.');
  }
  const storage = getFirebaseStorage();
  if (!storage) {
    throw new Error('Firebase Storage no está inicializado.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_');
  const cleanFolder = folderPath.replace(/^\/+|\/+$/g, '');
  const storagePath = `${cleanFolder}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, file, {
    contentType: file.type || 'application/octet-stream',
  });
  const urlArchivo = await getDownloadURL(storageRef);
  return { urlArchivo, storagePath, nombreArchivo: file.name };
}

export async function deleteInventoryDocument(storagePathOrUrl?: string): Promise<void> {
  if (!storagePathOrUrl) return;
  try {
    const storage = getFirebaseStorage();
    if (!storage) return;
    const fileRef = ref(storage, storagePathOrUrl);
    await deleteObject(fileRef);
  } catch (err: any) {
    if (err?.code !== 'storage/object-not-found') {
      console.warn('[InventoryStorage] No se pudo eliminar archivo de Storage:', err);
    }
  }
}
import {
  FirestoreResult,
  stripUndefinedDeep,
  runFirestoreBatch,
  runFirestoreTransaction,
} from './firestoreClient';

export interface SubscribeGranularOptions {
  filters?: QueryConstraint[];
  orderByField?: string;
  orderDirection?: 'asc' | 'desc';
  maxDocs?: number;
  onSyncMeta?: (meta: { hasPendingWrites: boolean; fromCache: boolean }) => void;
}

let listenerSeq = 0;

/**
 * Suscripción acotada a colección granular con `limit(maxDocs)` obligatorio (default 250),
 * filtros opcionales, ordenamiento y reporte automático de metadatos de caché/escrituras pendientes.
 */
export function subscribeGranularCollection<T>(
  collectionName: string,
  onData: (items: T[]) => void,
  options?: SubscribeGranularOptions
): () => void {
  const db = getFirebaseDb();
  if (!db) return () => {};

  const maxDocs = Math.max(1, Math.min(options?.maxDocs ?? 250, 1000));
  const constraints: QueryConstraint[] = [...(options?.filters || [])];
  if (options?.orderByField) {
    constraints.push(orderBy(options.orderByField, options.orderDirection || 'desc'));
  }
  constraints.push(limit(maxDocs));

  const q = query(collection(db, collectionName), ...constraints);
  const sourceKey = `granular:${collectionName}:${++listenerSeq}`;

  const unsub = onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      const meta = {
        hasPendingWrites: snap.metadata.hasPendingWrites,
        fromCache: snap.metadata.fromCache,
      };
      reportSnapshotSyncMeta(sourceKey, meta);
      options?.onSyncMeta?.(meta);

      const list = snap.docs.map(
        (d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T
      );
      onData(list);
    },
    (err) => {
      console.warn(`[GranularRepo] Snapshot error en ${collectionName}:`, err?.code || err);
    }
  );

  return () => {
    unsub();
    clearSnapshotSyncMeta(sourceKey);
  };
}

/**
 * Guarda un registro granular de forma atómica (WriteBatch):
 * sanitiza con `stripUndefinedDeep`, incrementa `_version`, sella `_updatedAt`/`_updatedBy`,
 * y escribe el asiento inmutable en `audit_logs` dentro del mismo lote.
 */
export async function saveGranularRecord<T extends { id: string; _version?: number }>(
  collectionName: string,
  record: T,
  actorName?: string,
  auditAction?: string,
  actorUserId?: string
): Promise<FirestoreResult<T>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión inicializada con Cloud Firestore.',
      retryable: true,
      context: `saveGranularRecord:${collectionName}`,
    };
  }

  const now = new Date().toISOString();
  const nextVersion = Number(record._version || 0) + 1;
  const resolvedActorId = actorUserId || actorName || 'system';
  const payload = stripUndefinedDeep({
    ...record,
    _version: nextVersion,
    updatedAt: now,
    _updatedAt: now,
    _updatedBy: resolvedActorId,
  }) as T;

  const res = await runFirestoreBatch(`saveGranularRecord:${collectionName}`, (batch) => {
    const ref = doc(db, collectionName, record.id);
    batch.set(ref, payload, { merge: true });

    if (auditAction) {
      const logRef = doc(collection(db, 'audit_logs'));
      batch.set(
        logRef,
        stripUndefinedDeep({
          id: logRef.id,
          timestamp: now,
          module: collectionName,
          action: auditAction,
          performedByUserId: resolvedActorId,
          performedByName: actorName || 'Sistema',
          targetEntityId: record.id,
          details: `${auditAction} en ${collectionName}/${record.id}`,
        })
      );
    }
  });

  if (!res.ok) {
    return {
      ok: false,
      code: res.code || 'unknown',
      userMessage: res.userMessage || 'Error guardando registro granular.',
      retryable: Boolean(res.retryable),
      context: res.context,
    };
  }
  return { ok: true, data: payload };
}

/**
 * Traslado atómico entre bodegas reconciliando `stock_balances`, `erp_products`,
 * `warehouse_transfers` y asiento inmutable `erp_kardex` en una sola `runTransaction`.
 */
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
}): Promise<FirestoreResult<{ transferId: string; fromQty: number; toQty: number }>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión inicializada con Cloud Firestore.',
      retryable: true,
      context: 'confirmWarehouseTransferAtomic',
    };
  }

  const {
    transferId,
    fromWarehouseId,
    toWarehouseId,
    sku,
    productId,
    productName,
    quantity,
    actorName,
    actorUserId,
  } = params;

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return {
      ok: false,
      code: 'invalid-argument',
      userMessage: `Cantidad inválida para traslado (${quantity}).`,
      retryable: false,
      context: 'confirmWarehouseTransferAtomic',
    };
  }
  if (fromWarehouseId === toWarehouseId) {
    return {
      ok: false,
      code: 'invalid-argument',
      userMessage: 'La bodega origen y destino no pueden ser la misma.',
      retryable: false,
      context: 'confirmWarehouseTransferAtomic',
    };
  }

  const now = new Date().toISOString();
  const transferRef = doc(db, 'warehouse_transfers', transferId);
  const fromBalRef = doc(db, 'stock_balances', `${fromWarehouseId}_${sku}`);
  const toBalRef = doc(db, 'stock_balances', `${toWarehouseId}_${sku}`);
  const prodRef: DocumentReference | null = productId ? doc(db, COLECCIONES_V3.productos, productId) : null;
  const kardexRef = doc(collection(db, 'movimientos_kardex'));
  const auditRef = doc(collection(db, 'audit_logs'));
  const resolvedActorId = actorUserId || actorName || 'system';

  const res = await runFirestoreTransaction('confirmWarehouseTransferAtomic', async (tx) => {
    const fromSnap = await tx.get(fromBalRef);
    const toSnap = await tx.get(toBalRef);
    const prodSnap = prodRef ? await tx.get(prodRef) : null;

    const fromQty = fromSnap.exists() ? Number(fromSnap.data().quantity || 0) : 0;
    const fromReserved = fromSnap.exists() ? Number(fromSnap.data().reservedQty || 0) : 0;
    const toQty = toSnap.exists() ? Number(toSnap.data().quantity || 0) : 0;

    if (fromQty - fromReserved < quantity) {
      throw new Error(
        `Stock insuficiente en bodega origen (${fromWarehouseId}) para SKU ${sku}: disponible ${fromQty - fromReserved}, solicitado ${quantity}.`
      );
    }

    const nextFromQty = fromQty - quantity;
    const nextToQty = toQty + quantity;

    tx.set(
      fromBalRef,
      stripUndefinedDeep({
        id: `${fromWarehouseId}_${sku}`,
        warehouseId: fromWarehouseId,
        sku,
        productId: productId || fromSnap.data()?.productId,
        quantity: nextFromQty,
        reservedQty: fromReserved,
        availableQty: Math.max(0, nextFromQty - fromReserved),
        _version: (fromSnap.exists() ? Number(fromSnap.data()._version || 0) : 0) + 1,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: resolvedActorId,
      }),
      { merge: true }
    );

    const toReserved = toSnap.exists() ? Number(toSnap.data().reservedQty || 0) : 0;
    tx.set(
      toBalRef,
      stripUndefinedDeep({
        id: `${toWarehouseId}_${sku}`,
        warehouseId: toWarehouseId,
        sku,
        productId: productId || toSnap.data()?.productId,
        quantity: nextToQty,
        reservedQty: toReserved,
        availableQty: Math.max(0, nextToQty - toReserved),
        _version: (toSnap.exists() ? Number(toSnap.data()._version || 0) : 0) + 1,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: resolvedActorId,
      }),
      { merge: true }
    );

    // Reconciliación explícita de sello y consistencia en erp_products
    if (prodRef && prodSnap && prodSnap.exists()) {
      const pData = prodSnap.data();
      const realStock = Number(pData.realStock ?? pData.stock ?? 0);
      const reservedStock = Number(pData.reservedStock ?? 0);
      const availableStock = Math.max(0, realStock - reservedStock);
      tx.set(
        prodRef,
        stripUndefinedDeep({
          realStock,
          reservedStock,
          availableStock,
          lastTransferAt: now,
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: resolvedActorId,
          _version: Number(pData._version || 0) + 1,
        }),
        { merge: true }
      );
    }

    tx.set(
      transferRef,
      stripUndefinedDeep({
        status: 'recibido',
        receivedAt: now,
        receivedBy: actorName,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: resolvedActorId,
      }),
      { merge: true }
    );

    tx.set(
      kardexRef,
      stripUndefinedDeep({
        id: kardexRef.id,
        productId: productId || sku,
        productSku: sku,
        productName: productName || sku,
        warehouseId: fromWarehouseId,
        userId: resolvedActorId,
        userName: actorName,
        type: 'TRANSFERENCIA_BODEGA',
        previousStock: fromQty,
        newStock: nextFromQty,
        delta: -quantity,
        reason: `Traslado ${transferId}: ${fromWarehouseId} -> ${toWarehouseId}`,
        timestamp: now,
      })
    );

    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'warehouse_transfers',
        action: 'CONFIRM_WAREHOUSE_TRANSFER',
        performedByUserId: resolvedActorId,
        performedByName: actorName,
        targetEntityId: transferId,
        details: `Traslado confirmado de ${quantity} uds SKU ${sku} (${fromWarehouseId} -> ${toWarehouseId})`,
      })
    );

    return { transferId, fromQty: nextFromQty, toQty: nextToQty };
  });

  if (!res.ok) {
    throw new Error(res.userMessage);
  }
  return res;
}

/**
 * Movimiento atómico de stock: actualiza simultáneamente `stock_balances` Y `erp_products`
 * (`realStock`, `reservedStock`, `availableStock`) + asiento inmutable en `erp_kardex` y `audit_logs`.
 */
export async function recordKardexAndStockAtomic(params: {
  warehouseId: string;
  sku: string;
  productId?: string;
  productName?: string;
  deltaQty: number;
  unitCost?: number;
  type:
    | 'ENTRADA_LANDED_COST'
    | 'LIBERACION_QC'
    | 'ENTREGA_DOTACION_EPP'
    | 'RECEPCION_OC'
    | 'BAJA_INVENTARIO'
    | 'DESPACHO_REMISION'
    | 'REINGRESO_REMISION'
    | 'CONSUMO_OT_EAM';
  referenceId: string;
  actorName: string;
  actorUserId?: string;
}): Promise<FirestoreResult<{ balanceQty: number; productRealStock?: number }>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión inicializada con Cloud Firestore.',
      retryable: true,
      context: 'recordKardexAndStockAtomic',
    };
  }

  const {
    warehouseId,
    sku,
    productId,
    productName,
    deltaQty,
    unitCost,
    type,
    referenceId,
    actorName,
    actorUserId,
  } = params;

  const now = new Date().toISOString();
  const balRef = doc(db, 'stock_balances', `${warehouseId}_${sku}`);
  const prodRef: DocumentReference | null = productId ? doc(db, COLECCIONES_V3.productos, productId) : null;
  const kardexRef = doc(collection(db, 'movimientos_kardex'));
  const auditRef = doc(collection(db, 'audit_logs'));
  const resolvedActorId = actorUserId || actorName || 'system';

  const res = await runFirestoreTransaction('recordKardexAndStockAtomic', async (tx) => {
    const snap = await tx.get(balRef);
    const prodSnap = prodRef ? await tx.get(prodRef) : null;

    const prevQty = snap.exists() ? Number(snap.data().quantity || 0) : 0;
    const prevReserved = snap.exists() ? Number(snap.data().reservedQty || 0) : 0;
    const nextQty = prevQty + deltaQty;
    if (nextQty < 0) {
      throw new Error(
        `Stock insuficiente en bodega (${warehouseId}) para SKU ${sku}: disponible ${prevQty}, delta ${deltaQty}.`
      );
    }

    let nextProductRealStock: number | undefined;
    if (prodRef && prodSnap && prodSnap.exists()) {
      const pData = prodSnap.data();
      const prevReal = Number(pData.realStock ?? pData.stock ?? 0);
      const prevRes = Number(pData.reservedStock ?? 0);
      nextProductRealStock = prevReal + deltaQty;
      if (nextProductRealStock < 0) {
        throw new Error(
          `Stock global insuficiente en erp_products (${productId}) para SKU ${sku}: actual ${prevReal}, delta ${deltaQty}.`
        );
      }
      const nextAvail = Math.max(0, nextProductRealStock - prevRes);
      const prevAvgCost = Number(pData.avgUnitCostCOP ?? pData.unitPriceCOP ?? 0);
      let nextAvgCost = prevAvgCost;
      if (deltaQty > 0 && unitCost && unitCost > 0 && nextProductRealStock > 0) {
        nextAvgCost = Math.round(
          (prevReal * prevAvgCost + deltaQty * unitCost) / nextProductRealStock
        );
      }

      tx.set(
        prodRef,
        stripUndefinedDeep({
          realStock: nextProductRealStock,
          reservedStock: prevRes,
          availableStock: nextAvail,
          ...(nextAvgCost > 0 ? { avgUnitCostCOP: nextAvgCost } : {}),
          _version: Number(pData._version || 0) + 1,
          updatedAt: now,
          _updatedAt: now,
          _updatedBy: resolvedActorId,
        }),
        { merge: true }
      );
    }

    tx.set(
      balRef,
      stripUndefinedDeep({
        id: `${warehouseId}_${sku}`,
        warehouseId,
        sku,
        productId: productId || snap.data()?.productId,
        quantity: nextQty,
        reservedQty: prevReserved,
        availableQty: Math.max(0, nextQty - prevReserved),
        ...(unitCost !== undefined ? { unitCost } : {}),
        _version: (snap.exists() ? Number(snap.data()._version || 0) : 0) + 1,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: resolvedActorId,
      }),
      { merge: true }
    );

    tx.set(
      kardexRef,
      stripUndefinedDeep({
        id: kardexRef.id,
        productId: productId || sku,
        productSku: sku,
        productName: productName || sku,
        warehouseId,
        userId: resolvedActorId,
        userName: actorName,
        type,
        previousStock: prevQty,
        newStock: nextQty,
        delta: deltaQty,
        unitCost: unitCost || 0,
        reason: `${type} (${referenceId}) en bodega ${warehouseId}`,
        timestamp: now,
      })
    );

    tx.set(
      auditRef,
      stripUndefinedDeep({
        id: auditRef.id,
        timestamp: now,
        module: 'movimientos_kardex',
        action: type,
        performedByUserId: resolvedActorId,
        performedByName: actorName,
        targetEntityId: referenceId,
        details: `${type} (${deltaQty > 0 ? `+${deltaQty}` : deltaQty}) SKU ${sku} en bodega ${warehouseId}`,
      })
    );

    return { balanceQty: nextQty, productRealStock: nextProductRealStock };
  });

  if (!res.ok) {
    throw new Error(res.userMessage);
  }
  return res;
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
): Promise<FirestoreResult<void>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión inicializada con Cloud Firestore.',
      retryable: true,
    };
  }
  const now = new Date().toISOString();
  const resolvedActorId = actorUserId || actorName || 'system';
  return runFirestoreBatch(`softDelete:${collectionName}`, (batch) => {
    const ref = doc(db, collectionName, id);
    batch.set(
      ref,
      stripUndefinedDeep({
        isDeleted: true,
        status: 'archivado',
        deletedAt: now,
        deletedBy: actorName,
        deleteReason: reason,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: resolvedActorId,
      }),
      { merge: true }
    );
    const logRef = doc(collection(db, 'audit_logs'));
    batch.set(
      logRef,
      stripUndefinedDeep({
        id: logRef.id,
        timestamp: now,
        module: collectionName,
        action: 'SOFT_DELETE_ARCHIVADO',
        performedByUserId: resolvedActorId,
        performedByName: actorName || 'Sistema',
        targetEntityId: id,
        details: reason || `Archivo lógico en ${collectionName}/${id}`,
      })
    );
  });
}

export async function voidImmutableDoc(
  collectionName: string,
  id: string,
  actorName: string,
  voidReason: string,
  actorUserId?: string
): Promise<FirestoreResult<void>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión inicializada con Cloud Firestore.',
      retryable: true,
    };
  }
  const now = new Date().toISOString();
  const resolvedActorId = actorUserId || actorName || 'system';
  return runFirestoreBatch(`voidImmutable:${collectionName}`, (batch) => {
    const ref = doc(db, collectionName, id);
    batch.set(
      ref,
      stripUndefinedDeep({
        status: 'anulado',
        voidedAt: now,
        voidedBy: actorName,
        voidReason,
        updatedAt: now,
        _updatedAt: now,
        _updatedBy: resolvedActorId,
      }),
      { merge: true }
    );
    const logRef = doc(collection(db, 'audit_logs'));
    batch.set(
      logRef,
      stripUndefinedDeep({
        id: logRef.id,
        timestamp: now,
        module: collectionName,
        action: 'ANULACION_INMUTABLE',
        performedByUserId: resolvedActorId,
        performedByName: actorName || 'Sistema',
        targetEntityId: id,
        details: voidReason || `Anulación en ${collectionName}/${id}`,
      })
    );
  });
}

export async function registerPhysicalCountAdjustmentAtomic(params: {
  productoId: string;
  sku?: string;
  productoNombre?: string;
  bodegaId: string;
  stockSistema: number;
  conteoFisico: number;
  motivo: string;
  responsable: string;
  observaciones?: string;
}): Promise<FirestoreResult<{ diferencia: number; documentoOrigen: string }>> {
  const db = getFirebaseDb();
  if (!db) {
    return {
      ok: false,
      code: 'unavailable',
      userMessage: 'No hay conexión inicializada con Cloud Firestore.',
      retryable: true,
    };
  }
  const now = new Date().toISOString();
  const diferencia = Number(params.conteoFisico) - Number(params.stockSistema);
  const documentoOrigen = `AJU-FIS-${Date.now().toString().slice(-6)}`;
  const saldoId = `${params.bodegaId}__${params.productoId}`;

  return runFirestoreTransaction('registerPhysicalCountAdjustmentAtomic', async (tx) => {
    const saldoRef = doc(db, 'saldos_inventario', saldoId);
    const saldoSnap = await tx.get(saldoRef);
    const currentData = saldoSnap.exists() ? (saldoSnap.data() as any) : {};
    let costoPromedioCOP = Number(currentData.costoPromedioCOP ?? 0);
    if (costoPromedioCOP === 0) {
      const prodRef = doc(db, 'productos', params.productoId);
      const prodSnap = await tx.get(prodRef);
      if (prodSnap.exists()) {
        const pd = prodSnap.data() as any;
        costoPromedioCOP = Number(
          pd.costoUnitarioCOP ?? pd.costoPromedioCOP ?? pd.costPriceCOP ?? pd.precioUnitario ?? 0
        );
      }
    }
    const valorTotalCOP = Number(params.conteoFisico) * costoPromedioCOP;

    if (diferencia !== 0) {
      tx.set(
        saldoRef,
        stripUndefinedDeep({
          id: saldoId,
          bodegaId: params.bodegaId,
          productoId: params.productoId,
          sku: params.sku || currentData.sku || params.productoId,
          cantidadDisponible: Number(params.conteoFisico),
          cantidadReservada: Number(currentData.cantidadReservada ?? 0),
          costoPromedioCOP,
          valorTotalCOP,
          updatedAt: now,
        }),
        { merge: true }
      );
    }

    const kardexRef = doc(collection(db, 'movimientos_kardex'));
    const tipoMovimiento =
      diferencia === 0
        ? 'conteo_verificado'
        : diferencia > 0
        ? 'ajuste_positivo'
        : 'ajuste_negativo';

    tx.set(
      kardexRef,
      stripUndefinedDeep({
        id: kardexRef.id,
        fecha: now,
        documentoOrigen,
        bodegaId: params.bodegaId,
        productoId: params.productoId,
        sku: params.sku || currentData.sku || params.productoId,
        productoNombre: params.productoNombre || '',
        tipoMovimiento,
        cantidad: diferencia,
        costoUnitarioCOP: costoPromedioCOP,
        costoTotalCOP: Math.abs(diferencia) * costoPromedioCOP,
        saldoCantidad: Number(params.conteoFisico),
        saldoCostoPromedioCOP: costoPromedioCOP,
        saldoValorTotalCOP: valorTotalCOP,
        motivo: params.motivo,
        responsable: params.responsable,
        observaciones: params.observaciones || '',
        createdAt: now,
      })
    );

    return { diferencia, documentoOrigen };
  });
}
