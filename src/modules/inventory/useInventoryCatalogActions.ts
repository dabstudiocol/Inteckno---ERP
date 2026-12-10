import React, { useState, useEffect, useRef } from 'react';
import { collection, doc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { Product, DispatchRemission, StockBalance, WarehouseTransfer } from '../../types';
import { subscribeGranularCollection } from '../../core/services/bloqueB2Repositories';
import { getFirebaseDb } from '../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { createSystemBackup } from '../../core/services/backupService';
import { syncInventoryToCloud } from '../../core/services/firestoreSyncService';
import { ProductFormState } from './components/InventoryProductFormModal';

interface UseInventoryCatalogActionsParams {
  products: Product[];
  remissions: DispatchRemission[];
  currentUser: any;
  isClearInventoryModalOpen: boolean;
  clearInventory: () => void;
  setAllProducts: (products: Product[]) => void;
  createProduct: (p: any) => void;
  updateProduct: (id: string, updates: any) => void;
  recordInventoryAuditLog: (log: any) => Promise<any>;
  notify: (type: 'urgent' | 'warning' | 'info' | 'success', title: string, message: string) => void;
}

const INITIAL_PROD_FORM: ProductFormState = {
  sku: '',
  name: '',
  category: 'Repuestos y Componentes',
  unit: 'unid',
  costPriceUSD: 0,
  costPriceCOP: 0,
  realStock: 0,
  reservedStock: 0,
  availableStock: 0,
  minStock: 0,
  isCriticalSpare: false,
  isHomologatedITK: true,
  locationName: 'Bodega Principal - Guarne',
  shelf: '',
  observations: '',
  physicalState: 'solido',
  safetyDataSheetUrl: '',
  technicalDataSheetUrl: '',
  calibrationInfo: '',
  purchaseDate: '',
  providerId: '',
  providerName: '',
  serialNumber: '',
};

export function useInventoryCatalogActions({
  products,
  remissions,
  currentUser,
  isClearInventoryModalOpen,
  clearInventory,
  setAllProducts,
  createProduct,
  updateProduct,
  recordInventoryAuditLog,
  notify,
}: UseInventoryCatalogActionsParams) {
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState<ProductFormState>(INITIAL_PROD_FORM);

  const baselineProductsRef = useRef<Map<string, number>>(new Map());
  useEffect(() => {
    if (baselineProductsRef.current.size === 0 && products.length > 0) {
      const map = new Map<string, number>();
      products.forEach((p) => map.set(p.id, p.availableStock));
      baselineProductsRef.current = map;
    }
  }, [products]);

  const [stockBalances, setStockBalances] = useState<StockBalance[]>([]);
  const [warehouseTransfers, setWarehouseTransfers] = useState<WarehouseTransfer[]>([]);
  const [metrologyCalibrations, setMetrologyCalibrations] = useState<
    Array<{
      id: string;
      name: string;
      serial: string;
      validUntil: string;
      asFoundStatus: 'en_tolerancia' | 'fuera_tolerancia';
    }>
  >([]);

  useEffect(() => {
    const unsubMetrology = subscribeGranularCollection<{
      id: string;
      name: string;
      serial: string;
      validUntil: string;
      asFoundStatus: 'en_tolerancia' | 'fuera_tolerancia';
    }>('metrology_calibrations', setMetrologyCalibrations);
    return () => unsubMetrology();
  }, []);

  useEffect(() => {
    if (!isClearInventoryModalOpen) return;
    const unsubBalances = subscribeGranularCollection<StockBalance>('stock_balances', setStockBalances);
    const unsubTransfers = subscribeGranularCollection<WarehouseTransfer>('traslados_bodega', setWarehouseTransfers);
    return () => {
      unsubBalances();
      unsubTransfers();
    };
  }, [isClearInventoryModalOpen]);

  const isAuthorizedToClear = currentUser?.role === 'admin_sistemas' || currentUser?.role === 'gerente_general';
  const hasActiveStockBalances = stockBalances.some((sb) => (sb.quantity || 0) > 0 || (sb.reservedQty || 0) > 0);
  const hasInTransitTransfers = warehouseTransfers.some((wt) => wt.status === 'en_transito');
  const hasOpenRemissions = (remissions || []).some((r) => r.status === 'en_campo' || r.status === 'retornado_parcial');

  const handleConfirmClear = async () => {
    if (!isAuthorizedToClear) {
      notify('urgent', 'Acceso Denegado', 'Solo Administrador de Sistemas o Gerencia General puede vaciar el inventario.');
      return;
    }
    if (hasInTransitTransfers || hasOpenRemissions) {
      notify('urgent', 'Vaciado Bloqueado', 'Existen traslados en tránsito o remisiones abiertas en campo.');
      return;
    }

    const previousCount = products.length;
    await createSystemBackup(
      'inventory',
      `Respaldo previo al vaciado total de catálogo (${previousCount} artículos)`,
      products,
      currentUser?.id || 'system',
      currentUser?.name || 'Administrador'
    ).catch((err) => console.warn('Error generando respaldo previo:', err));

    const db = getFirebaseDb();
    if (db) {
      const [saldosSnap, productosSnap] = await Promise.all([
        getDocs(collection(db, COLECCIONES_V3.saldosInventario)),
        getDocs(collection(db, COLECCIONES_V3.productos)),
      ]);
      const allRefs = [
        ...saldosSnap.docs.map((d) => d.ref),
        ...productosSnap.docs.map((d) => d.ref),
      ];
      const CHUNK_SIZE = 450;
      for (let i = 0; i < allRefs.length; i += CHUNK_SIZE) {
        const chunk = allRefs.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach((docRef) => batch.delete(docRef));
        await batch.commit();
      }
    }

    setStockBalances([]);
    clearInventory();
    baselineProductsRef.current.clear();
    syncInventoryToCloud([], currentUser?.id).catch(console.warn);

    await recordInventoryAuditLog({
      productId: 'CATALOG-ALL',
      productSku: 'CLEAR-ALL',
      productName: `Vaciado Total de Catálogo (${previousCount} artículos eliminados)`,
      userId: currentUser?.id || 'USR-001',
      userName: currentUser?.name || 'Administrador',
      userEmail: currentUser?.email || 'almacen@inteckno.com',
      source: 'erp_web',
      previousStock: previousCount,
      newStock: 0,
      delta: -previousCount,
      reason: 'Vaciado total del inventario autorizado mediante verificación de seguridad Poka-Yoke.',
    });

    notify('success', 'Inventario Vaciado', 'Catálogo y saldos vaciados correctamente (0 artículos en inventario)');
  };

  const handleImportProducts = async (newProducts: Product[], isReplace: boolean, fileName: string) => {
    let finalProducts: Product[];
    if (isReplace) {
      finalProducts = newProducts;
    } else {
      const existingSkuMap = new Map(products.map((p) => [p.sku.toUpperCase(), p]));
      newProducts.forEach((np) => {
        existingSkuMap.set(np.sku.toUpperCase(), np);
      });
      finalProducts = Array.from(existingSkuMap.values());
    }

    setAllProducts(finalProducts);
    const newMap = new Map<string, number>();
    finalProducts.forEach((p) => newMap.set(p.id, p.availableStock));
    baselineProductsRef.current = newMap;

    await syncInventoryToCloud(finalProducts, currentUser?.id).catch((err) => {
      console.warn('[Inventario] Error persistiendo catálogo particionado:', err);
    });

    await recordInventoryAuditLog({
      productId: 'CATALOG-ALL',
      productSku: 'IMPORT-EXCEL',
      productName: `Carga de Excel (${finalProducts.length} artículos totales)`,
      userId: currentUser?.id || 'USR-001',
      userName: currentUser?.name || 'Administrador',
      userEmail: currentUser?.email || 'almacen@inteckno.com',
      source: 'erp_web',
      previousStock: products.length,
      newStock: finalProducts.length,
      delta: finalProducts.length - products.length,
      reason: `Importación directa de archivo Excel "${fileName}" (${newProducts.length} filas procesadas)`,
    });

    notify(
      'success',
      'Catálogo Actualizado',
      `Se incorporaron exitosamente ${newProducts.length} artículos al inventario del ERP.`
    );
  };

  const syncWarehouseBalanceForProduct = async (productId: string, form: Record<string, any>) => {
    const loc = String(form.locationName || '').trim();
    if (!loc) return;
    const bodegaId = loc.includes('—') ? loc.split('—')[0].trim() : loc;
    if (!bodegaId) return;
    try {
      const db = getFirebaseDb();
      const saldoId = `${bodegaId}__${productId}`;
      const realStock = Number(form.realStock || 0);
      const reservedStock = Number(form.reservedStock || 0);
      await setDoc(
        doc(db, COLECCIONES_V3.saldosInventario, saldoId),
        {
          id: saldoId,
          bodegaId,
          bodegaNombre: loc,
          productoId: productId,
          sku: String(form.sku || ''),
          nombre: String(form.name || ''),
          stockFisico: realStock,
          stockReservado: reservedStock,
          stockDisponible: Math.max(0, realStock - reservedStock),
          costoPromedioCOP: Number(form.costPriceCOP || 0),
          actualizadoEn: new Date().toISOString(),
        },
        { merge: true }
      );
    } catch (err) {
      console.warn('[Inventory] No se pudo sincronizar saldo_inventario:', err);
    }
  };

  const handleSaveProduct = (e: React.FormEvent, overrideForm?: ProductFormState) => {
    e.preventDefault();
    const sourceForm = overrideForm || prodForm;
    if (!sourceForm.sku || !sourceForm.name) return;

    const cleanForm: Record<string, any> = {};
    Object.entries(sourceForm as Record<string, any>).forEach(([k, v]) => {
      if (!k.startsWith('_pending') && !(typeof File !== 'undefined' && v instanceof File) && v !== undefined) {
        cleanForm[k] = v;
      }
    });

    if (editingProduct) {
      updateProduct(editingProduct.id, {
        ...cleanForm,
        availableStock: Math.max(0, sourceForm.realStock - sourceForm.reservedStock),
      });
      void syncWarehouseBalanceForProduct(editingProduct.id, cleanForm);
      setEditingProduct(null);
    } else {
      const newId = `PROD-${Date.now()}`;
      createProduct({
        ...cleanForm,
        id: newId,
        availableStock: Math.max(0, sourceForm.realStock - sourceForm.reservedStock),
      });
      void syncWarehouseBalanceForProduct(newId, cleanForm);
    }

    setIsProductModalOpen(false);
  };

  const handleOpenEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setProdForm({
      sku: prod.sku,
      name: prod.name,
      category: prod.category,
      unit: prod.unit,
      costPriceUSD: prod.costPriceUSD,
      costPriceCOP: prod.costPriceCOP,
      realStock: prod.realStock,
      reservedStock: prod.reservedStock,
      availableStock: prod.availableStock,
      minStock: prod.minStock,
      isCriticalSpare: prod.isCriticalSpare,
      isHomologatedITK: prod.isHomologatedITK,
      locationName: prod.locationName,
      shelf: prod.shelf,
      observations: prod.observations || '',
      physicalState: prod.physicalState || 'solido',
      safetyDataSheetUrl: prod.safetyDataSheetUrl || (prod as any).msdsUrl || '',
      safetyDataSheetStoragePath: (prod as any).safetyDataSheetStoragePath || (prod as any).msdsStoragePath || '',
      technicalDataSheetUrl: prod.technicalDataSheetUrl || (prod as any).fichaTecnicaUrl || '',
      technicalDataSheetStoragePath: (prod as any).technicalDataSheetStoragePath || (prod as any).fichaTecnicaStoragePath || '',
      photoUrl: (prod as any).photoUrl || (prod as any).fotoUrl || '',
      fotoUrl: (prod as any).fotoUrl || (prod as any).photoUrl || '',
      photoStoragePath: (prod as any).photoStoragePath || (prod as any).fotoStoragePath || '',
      calibrationCertUrl: (prod as any).calibrationCertUrl || prod.calibracionCertificadoUrl || '',
      calibracionCertificadoUrl: prod.calibracionCertificadoUrl || (prod as any).calibrationCertUrl || '',
      calibrationCertStoragePath: (prod as any).calibrationCertStoragePath || '',
      calibrationInfo: prod.calibrationInfo || '',
      purchaseDate: prod.purchaseDate || '',
      providerId: (prod as any).providerId || '',
      providerName: prod.providerName || (prod as any).proveedorNombre || '',
      serialNumber: prod.serialNumber || '',
    });
    setIsProductModalOpen(true);
  };

  const openNewProduct = () => {
    setEditingProduct(null);
    setProdForm({ ...INITIAL_PROD_FORM, locationName: '' });
    setIsProductModalOpen(true);
  };

  return {
    isProductModalOpen,
    setIsProductModalOpen,
    editingProduct,
    setEditingProduct,
    prodForm,
    setProdForm,
    metrologyCalibrations,
    isAuthorizedToClear,
    hasActiveStockBalances,
    hasInTransitTransfers,
    hasOpenRemissions,
    handleConfirmClear,
    handleImportProducts,
    handleSaveProduct,
    handleOpenEditProduct,
    openNewProduct,
  };
}
