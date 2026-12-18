import React, { useState, useEffect, useMemo } from 'react';
import { Sprint14LogisticsPanel } from './Sprint14LogisticsPanel';
import { Gauge, ArrowUpRight } from 'lucide-react';
import { InventoryHistoryTab } from './components/InventoryHistoryTab';
import { InventoryReturnTab } from './components/InventoryReturnTab';
import { InventoryDispatchTab } from './components/InventoryDispatchTab';
import { InventoryCatalogTab } from './components/InventoryCatalogTab';
import { ProcurementPendingDeliveryTab } from '../procurement/components/ProcurementPendingDeliveryTab';
import { InventoryHeaderBar } from './components/InventoryHeaderBar';
import { InventoryModalsSection } from './components/InventoryModalsSection';
import { InventoryForensicsTab } from './components/InventoryForensicsTab';
import { OpticalBarcodeScannerTab } from './components/OpticalBarcodeScannerTab';
import { InventoryWriteOffsTab } from './components/InventoryWriteOffsTab';
import { InventoryPhysicalCountModal } from './components/InventoryPhysicalCountModal';
import { InventorySettingsTab } from './components/InventorySettingsTab';
import { useInventoryCatalogFilters } from './hooks/useInventoryCatalogFilters';
import { useInventoryCatalogActions } from './useInventoryCatalogActions';
import { useInventoryDispatchAndReturns } from './useInventoryDispatchAndReturns';
import { useErp } from '../../core/storage/erpStore';
import { useModuleCatalog } from '../../core/services/moduleConfigService';
import { Product, DispatchRemission, PhysicalCableSegment, Warehouse } from '../../types';
import { subscribeGranularCollection } from '../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { getStoredTRM, fetchLiveTRM } from '../../core/services/trmService';
import { syncInventoryToCloud } from '../../core/services/firestoreSyncService';

const getPersonCedula = (user: any): string => {
  if (!user) return 'S/N';
  if (user.nationalId) return user.nationalId;
  if (user.documentId) return user.documentId;
  if (user.cedula) return user.cedula;
  if (user.taxId) return user.taxId;
  if (user.documentNumber) return user.documentNumber;
  return 'S/N';
};

interface InventoryModuleProps {
  initialTab?: 'unified' | 'dispatch' | 'return' | 'history' | 'barcode' | 'audit';
}

export const InventoryModule: React.FC<InventoryModuleProps> = ({ initialTab }) => {
  const {
    products,
    equipment,
    projects,
    users,
    employees,
    remissions,
    purchaseOrders,
    partners,
    updatePurchaseOrder,
    inventoryAuditLogs,
    createProduct,
    updateProduct,
    deleteProduct,
    setAllProducts,
    updateProductStockDirect,
    createDispatchRemission,
    processReturnRemission,
    createRequisition,
    receivePurchaseOrderPartial,
    recordInventoryAuditLog,
    clearInventory,
    notify,
    currentUser,
    activeModuleId,
    navigateWithContext,
    navigationContext,
    clearNavigationContext,
  } = useErp();

  const [isWarehouseReceiptModalOpen, setIsWarehouseReceiptModalOpen] = useState(false);
  const [preselectedPoIdForReceipt, setPreselectedPoIdForReceipt] = useState<string>('');
  const [isClearInventoryModalOpen, setIsClearInventoryModalOpen] = useState(false);
  const [isExcelUploadModalOpen, setIsExcelUploadModalOpen] = useState(false);
  const [isWriteOffModalOpen, setIsWriteOffModalOpen] = useState(false);
  const [productForWriteOff, setProductForWriteOff] = useState<Product | null>(null);
  const [tramoForWriteOff, setTramoForWriteOff] = useState<PhysicalCableSegment | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const defaultTab = initialTab || 'unified';
  const [isPhysicalCountOpen, setIsPhysicalCountOpen] = useState(false);
  const [physicalCountProduct, setPhysicalCountProduct] = useState<Product | null>(null);
  const [targetPoId, setTargetPoId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<
    'unified' | 'dispatch' | 'return' | 'logistics' | 'history' | 'barcode' | 'audit' | 'writeoffs' | 'po_receipts'
  >(defaultTab);

  useEffect(() => {
    if (navigationContext?.action === 'open_po_receipts') return;
    if (initialTab) {
      setActiveTab(initialTab as any);
    } else if (activeModuleId === 'inventario' && activeTab === 'barcode') {
      setActiveTab('unified');
    }
  }, [initialTab, activeModuleId]);

  useEffect(() => {
    if (navigationContext?.targetModule === 'inventario' && navigationContext?.action === 'open_po_receipts') {
      setActiveTab('po_receipts');
      setTargetPoId(navigationContext?.data?.poId || navigationContext?.data?.orderNumber || null);
      clearNavigationContext();
    }
  }, [navigationContext, clearNavigationContext]);

  useEffect(() => {
    if (
      navigationContext &&
      (navigationContext.targetModule === 'inventario' ||
        navigationContext.targetModule === 'almacen' ||
        navigationContext.targetModule === 'bodega')
    ) {
      if (navigationContext.action === 'settings') {
        setShowSettingsPanel(true);
        clearNavigationContext();
      } else if (navigationContext.action === 'open-po-receipt') {
        setIsWarehouseReceiptModalOpen(true);
        clearNavigationContext();
      }
    }
  }, [navigationContext, clearNavigationContext]);

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  useEffect(() => {
    const unsub = subscribeGranularCollection<Warehouse>(COLECCIONES_V3.bodegas, setWarehouses);
    return () => unsub();
  }, []);

  const collaboratorsList = useMemo(() => {
    const map = new Map<string, { id: string; name: string; role: string }>();
    users.forEach((u) => {
      map.set(u.id, { id: u.id, name: u.name, role: u.roleLabel || u.department || 'Sin cargo' });
    });
    employees.forEach((emp) => {
      if (!map.has(emp.id)) {
        map.set(emp.id, { id: emp.id, name: emp.name, role: emp.role || emp.department || 'Técnico de Campo' });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [users, employees]);

  const {
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    activeFilterCol,
    setActiveFilterCol,
    colSearchQuery,
    setColSearchQuery,
    colFilters,
    setColFilters,
    colSort,
    setColSort,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    filteredProducts,
    totalPages,
    paginatedProducts,
    categories,
    hasActiveFilters,
    clearAllFilters,
  } = useInventoryCatalogFilters(products);

  const [selectedProductForDetail, setSelectedProductForDetail] = useState<Product | null>(null);
  const [currentTRM, setCurrentTRM] = useState<number>(getStoredTRM());
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  useEffect(() => {
    setShowSettingsPanel(false);
  }, [activeTab]);

  useEffect(() => {
    fetchLiveTRM().then((rate) => {
      if (rate && rate > 1000) setCurrentTRM(rate);
    });
    const handleTrmUpdate = (e: any) => {
      if (e.detail?.rate) setCurrentTRM(e.detail.rate);
    };
    window.addEventListener('inteckno_trm_updated', handleTrmUpdate);
    return () => window.removeEventListener('inteckno_trm_updated', handleTrmUpdate);
  }, []);

  const {
    isProductModalOpen,
    setIsProductModalOpen,
    editingProduct,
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
  } = useInventoryCatalogActions({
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
  });

  const catalogCategories = useModuleCatalog('inventario', 'categories');
  const catalogUnits = useModuleCatalog('inventario', 'units');
  const catalogWarehouses = useModuleCatalog('inventario', 'warehouses');

  const combinedWarehouses = useMemo<Warehouse[]>(() => {
    const map = new Map<string, Warehouse>();
    warehouses.forEach((w) => map.set(w.id, w));
    (catalogWarehouses || []).forEach((cw: any, idx: number) => {
      const name = typeof cw === 'string' ? cw : cw?.label || cw?.name || '';
      if (!name) return;
      const alreadyExists = Array.from(map.values()).some(
        (w) => w.name.toLowerCase() === name.toLowerCase()
      );
      if (!alreadyExists) {
        const id = typeof cw === 'object' && cw?.id ? cw.id : `CAT-BOD-${idx + 1}`;
        map.set(id, { id, code: id, name } as Warehouse);
      }
    });
    return Array.from(map.values());
  }, [warehouses, catalogWarehouses]);
  const catalogShelves = useModuleCatalog('inventario', 'shelves');

  const {
    returnReason,
    setReturnReason,
    detailModalProduct,
    setDetailModalProduct,
    dispatchCategory,
    setDispatchCategory,
    dispatchProjectId,
    setDispatchProjectId,
    dispatchItemCode,
    setDispatchItemCode,
    availableDispatchProjectItems,
    dispatchTechId,
    setDispatchTechId,
    departureDate,
    setDepartureDate,
    expectedReturnDate,
    setExpectedReturnDate,
    dispatchNotes,
    setDispatchNotes,
    dispatchPendingFile,
    setDispatchPendingFile,
    dispatchItems,
    setDispatchItems,
    selectedReturnRemissionId,
    setSelectedReturnRemissionId,
    returnReceiverUserId,
    setReturnReceiverUserId,
    returnNotes,
    setReturnNotes,
    returnItemsState,
    setReturnItemsState,
    isSignatureModalOpen,
    setIsSignatureModalOpen,
    signatureData,
    setSignatureData,
    isReturnSignatureModalOpen,
    setIsReturnSignatureModalOpen,
    returnSignatureData,
    setReturnSignatureData,
    activeReturnRemission,
    addDispatchItemRow,
    updateDispatchItem,
    removeDispatchItem,
    handleCreateDispatch,
    handleProcessReturn,
  } = useInventoryDispatchAndReturns({
    projects,
    products,
    equipment,
    remissions,
    users,
    collaboratorsList,
    metrologyCalibrations,
    currentTRM,
    navigationContext,
    clearNavigationContext,
    setActiveTab,
    setSearchQuery,
    setPreselectedPoIdForReceipt,
    setIsWarehouseReceiptModalOpen,
    createDispatchRemission,
    processReturnRemission,
    notify,
  });

  const [isScannerModalOpen, setIsScannerModalOpen] = useState(false);
  const [scannerTarget, setScannerTarget] = useState<'inventory_search' | 'dispatch_item' | 'return_item'>('inventory_search');
  const [scannerActiveDispatchItemId, setScannerActiveDispatchItemId] = useState<string | null>(null);
  const [selectedRemissionForView, setSelectedRemissionForView] = useState<DispatchRemission | null>(null);
  const [selectedProductForQr, setSelectedProductForQr] = useState<Product | null>(null);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isBomModalOpen, setIsBomModalOpen] = useState(false);
  const [isNameplateModalOpen, setIsNameplateModalOpen] = useState(false);

  return (
    <div className="space-y-4 min-w-0 w-full animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#1E222B] text-xs">
        <div className="flex flex-wrap items-center gap-2 text-[#94A3B8]">
          <span className="font-bold text-[#F8FAFC]">Flujo Operativo:</span>
          <span>1. Recibir OC / Ingresar Stock</span>
          <span>→</span>
          <span>2. Despachar con Remisión</span>
          <span>→</span>
          <span>3. Reingresar Sobrante o Dar de Baja</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPhysicalCountOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#F97316]/90 text-white font-bold cursor-pointer"
          >
            + Toma Física / Ajuste
          </button>
        </div>
      </div>

      {showSettingsPanel && (
        <InventorySettingsTab
          actorName={currentUser?.name || 'Almacén'}
          notify={notify}
          onClose={() => setShowSettingsPanel(false)}
        />
      )}

      <InventoryHeaderBar
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab as any)}
        products={products}
        remissions={remissions}
        auditCount={inventoryAuditLogs.length}
        canClear={isAuthorizedToClear}
        onOpenExcelUpload={() => setIsExcelUploadModalOpen(true)}
        onOpenClear={() => setIsClearInventoryModalOpen(true)}
        onOpenReceipt={() => setIsWarehouseReceiptModalOpen(true)}
        onOpenSettings={() => setShowSettingsPanel((prev) => !prev)}
        onNewProduct={openNewProduct}
      />

      {activeTab === 'po_receipts' && (
        <ProcurementPendingDeliveryTab
          purchaseOrders={(purchaseOrders || []).filter((po) => !po.isDeleted)}
          partners={(partners || []).filter((p) => !(p as any).isDeleted)}
          projects={projects}
          onSelectPo={() => {}}
          onUpdatePo={(poId, updates) => updatePurchaseOrder(poId, updates)}
          initialPoId={targetPoId}
          onClearInitialPoId={() => setTargetPoId(null)}
        />
      )}

      {activeTab === 'unified' && (
        <InventoryCatalogTab
          products={products}
          filteredProducts={filteredProducts}
          paginatedProducts={paginatedProducts}
          currentTRM={currentTRM}
          setCurrentTRM={setCurrentTRM}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          categories={categories}
          selectedCategory={selectedCategory}
          setSelectedCategory={setSelectedCategory}
          hasActiveFilters={hasActiveFilters}
          clearAllFilters={clearAllFilters}
          activeFilterCol={activeFilterCol}
          setActiveFilterCol={setActiveFilterCol}
          colSearchQuery={colSearchQuery}
          setColSearchQuery={setColSearchQuery}
          colFilters={colFilters}
          setColFilters={setColFilters}
          colSort={colSort}
          setColSort={setColSort}
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          itemsPerPage={itemsPerPage}
          totalPages={totalPages}
          onOpenExcelUpload={() => setIsExcelUploadModalOpen(true)}
          onOpenNewProduct={openNewProduct}
          onOpenScannerSearch={() => {
            setScannerTarget('inventory_search');
            setIsScannerModalOpen(true);
          }}
          onSelectDetail={setSelectedProductForDetail}
          onOpenWriteOff={(p) => {
            setProductForWriteOff(p);
            setTramoForWriteOff(null);
            setIsWriteOffModalOpen(true);
          }}
          onOpenTraceability={setDetailModalProduct}
          onOpenQr={(p) => {
            setSelectedProductForQr(p);
            setIsQrModalOpen(true);
          }}
          onOpenEdit={handleOpenEditProduct}
          onRequestDelete={setProductToDelete}
          onRequestReplenishment={(p) => {
            const avail = p.availableStock ?? ((p.realStock ?? 0) - (p.reservedStock ?? 0));
            const maxStock = (p as any).maxStock || (p.minStock || 1) * 2;
            navigateWithContext('requisiciones', 'create', {
              productoId: p.id,
              sku: p.sku,
              nombre: p.name,
              cantidadSugerida: Math.max(1, maxStock - avail),
              bodegaId: p.locationName || 'BOD-01',
            });
          }}
          onOpenPhysicalCount={(p) => {
            setPhysicalCountProduct(p);
            setIsPhysicalCountOpen(true);
          }}
          onQuickDispatch={(p) => {
            setDispatchItems([
              {
                id: `d-item-${Date.now()}`,
                productId: p.id,
                sku: p.sku,
                name: p.name,
                unit: p.unit,
                category: p.category,
                qtyDispatched: 1,
                qtyReturned: 0,
                qtyConsumed: 0,
                condition: 'bueno',
                notes: '',
                unitCostUSD: p.costPriceUSD,
                unitCostCOP: p.costPriceCOP,
                suggestedUnitCostCOP: p.costPriceCOP,
                approvedCostCOP: p.costPriceCOP,
              },
            ]);
            setActiveTab('dispatch');
          }}
          updateProductStockDirect={updateProductStockDirect}
        />
      )}

      {activeTab === 'dispatch' && (
        <InventoryDispatchTab
          projects={projects}
          products={products}
          dispatchProjectId={dispatchProjectId}
          setDispatchProjectId={setDispatchProjectId}
          dispatchCategory={dispatchCategory}
          setDispatchCategory={setDispatchCategory}
          availableDispatchProjectItems={availableDispatchProjectItems}
          dispatchItemCode={dispatchItemCode}
          setDispatchItemCode={setDispatchItemCode}
          dispatchTechId={dispatchTechId}
          setDispatchTechId={setDispatchTechId}
          departureDate={departureDate}
          setDepartureDate={setDepartureDate}
          expectedReturnDate={expectedReturnDate}
          setExpectedReturnDate={setExpectedReturnDate}
          dispatchItems={dispatchItems}
          addDispatchItemRow={addDispatchItemRow}
          removeDispatchItem={removeDispatchItem}
          updateDispatchItem={updateDispatchItem}
          dispatchNotes={dispatchNotes}
          setDispatchNotes={setDispatchNotes}
          pendingFile={dispatchPendingFile}
          setPendingFile={setDispatchPendingFile}
          signatureData={signatureData}
          defaultSignerCaption={`Responsable asignado: ${users.find((u) => u.id === dispatchTechId)?.name || 'Seleccione'} • C.C. ${getPersonCedula(users.find((u) => u.id === dispatchTechId))}`}
          onOpenScannerForItem={(itemId) => {
            setScannerActiveDispatchItemId(itemId);
            setScannerTarget('dispatch_item');
            setIsScannerModalOpen(true);
          }}
          onOpenSignatureModal={() => setIsSignatureModalOpen(true)}
          onCancel={() => {
            setDispatchProjectId('');
            setDispatchItems([]);
            setDispatchNotes('');
          }}
          onSubmit={handleCreateDispatch}
        />
      )}

      {activeTab === 'return' && (
        <InventoryReturnTab
          remissions={remissions}
          selectedReturnRemissionId={selectedReturnRemissionId}
          setSelectedReturnRemissionId={setSelectedReturnRemissionId}
          returnReceiverUserId={returnReceiverUserId}
          setReturnReceiverUserId={setReturnReceiverUserId}
          collaboratorsList={collaboratorsList}
          activeReturnRemission={activeReturnRemission}
          returnItemsState={returnItemsState}
          setReturnItemsState={setReturnItemsState}
          returnReason={returnReason}
          setReturnReason={setReturnReason}
          returnNotes={returnNotes}
          setReturnNotes={setReturnNotes}
          returnSignatureData={returnSignatureData}
          onOpenScanner={() => {
            setScannerTarget('return_item');
            setIsScannerModalOpen(true);
          }}
          onOpenSignatureModal={() => setIsReturnSignatureModalOpen(true)}
          onSubmit={handleProcessReturn}
        />
      )}

      {activeTab === 'history' && (
        <InventoryHistoryTab
          remissions={remissions}
          onSelectRemission={setSelectedRemissionForView}
          navigateWithContext={navigateWithContext}
        />
      )}

      {activeTab === 'audit' && <InventoryForensicsTab logs={inventoryAuditLogs} products={products} />}

      {activeTab === 'barcode' && (
        <OpticalBarcodeScannerTab
          products={products}
          equipment={equipment}
          projects={projects}
          remissions={remissions}
          notify={notify}
          onDispatchItem={(product, qty, projectId) => {
            if (projectId) setDispatchProjectId(projectId);
            setDispatchItems((prev) => {
              const existing = prev.find((it) => it.productId === product.id);
              if (existing) {
                return prev.map((it) =>
                  it.productId === product.id ? { ...it, qtyDispatched: it.qtyDispatched + qty } : it
                );
              }
              return [
                ...prev,
                {
                  id: `scan-${Date.now()}`,
                  productId: product.id,
                  sku: product.sku,
                  name: product.name,
                  unit: product.unit || 'unid',
                  category: product.category || 'Equipos',
                  qtyDispatched: qty,
                  qtyReturned: 0,
                  qtyConsumed: 0,
                  condition: 'bueno',
                  notes: '',
                  unitCostUSD: product.costPriceUSD || 0,
                  unitCostCOP: product.costPriceCOP || 0,
                  suggestedUnitCostCOP: product.costPriceCOP || 0,
                  approvedCostCOP: product.costPriceCOP || 0,
                },
              ];
            });
            setActiveTab('dispatch');
          }}
          onQuickStockEntry={(product, addedQty, targetWarehouse, reason) => {
            const newStock = product.realStock + addedQty;
            updateProductStockDirect(product.id, newStock, `${reason} [${targetWarehouse}]`);
            syncInventoryToCloud(
              products.map((p) =>
                p.id === product.id
                  ? { ...p, realStock: newStock, availableStock: Math.max(0, newStock - p.reservedStock) }
                  : p
              )
            ).catch(console.warn);
          }}
          onPrintLabel={(product) => {
            setSelectedProductForQr(product);
            setIsQrModalOpen(true);
          }}
        />
      )}

      {activeTab === 'writeoffs' && (
        <InventoryWriteOffsTab
          onOpenNewWriteOff={() => {
            setProductForWriteOff(null);
            setTramoForWriteOff(null);
            setIsWriteOffModalOpen(true);
          }}
        />
      )}

      <InventoryPhysicalCountModal
        isOpen={isPhysicalCountOpen}
        onClose={() => {
          setIsPhysicalCountOpen(false);
          setPhysicalCountProduct(null);
        }}
        products={products}
        warehouses={combinedWarehouses}
        motivosAjuste={['Diferencia de conteo', 'Obsolescencia', 'Daño en obra', 'Merma operativa', 'Vencimiento']}
        responsableDefault={currentUser?.name || 'Almacén'}
        initialProduct={physicalCountProduct}
        notify={notify}
      />

      <InventoryModalsSection
        products={products}
        equipment={equipment}
        projects={projects}
        users={users}
        remissions={remissions}
        purchaseOrders={purchaseOrders}
        currentTRM={currentTRM}
        catalogCategories={catalogCategories}
        catalogUnits={catalogUnits}
        catalogWarehouses={catalogWarehouses}
        catalogShelves={catalogShelves}
        isProductModalOpen={isProductModalOpen}
        setIsProductModalOpen={setIsProductModalOpen}
        editingProduct={editingProduct}
        prodForm={prodForm}
        setProdForm={setProdForm}
        handleSaveProduct={handleSaveProduct}
        handleOpenEditProduct={handleOpenEditProduct}
        isConfigModalOpen={false}
        setIsConfigModalOpen={() => setShowSettingsPanel(true)}
        isSignatureModalOpen={isSignatureModalOpen}
        setIsSignatureModalOpen={setIsSignatureModalOpen}
        setSignatureData={setSignatureData}
        dispatchTechId={dispatchTechId}
        dispatchProjectId={dispatchProjectId}
        getPersonCedula={getPersonCedula}
        isReturnSignatureModalOpen={isReturnSignatureModalOpen}
        setIsReturnSignatureModalOpen={setIsReturnSignatureModalOpen}
        setReturnSignatureData={setReturnSignatureData}
        activeReturnRemission={activeReturnRemission}
        selectedRemissionForView={selectedRemissionForView}
        setSelectedRemissionForView={setSelectedRemissionForView}
        isQrModalOpen={isQrModalOpen}
        setIsQrModalOpen={setIsQrModalOpen}
        selectedProductForQr={selectedProductForQr}
        setSelectedProductForQr={setSelectedProductForQr}
        isBomModalOpen={isBomModalOpen}
        setIsBomModalOpen={setIsBomModalOpen}
        createRequisition={createRequisition}
        isNameplateModalOpen={isNameplateModalOpen}
        setIsNameplateModalOpen={setIsNameplateModalOpen}
        isClearInventoryModalOpen={isClearInventoryModalOpen}
        setIsClearInventoryModalOpen={setIsClearInventoryModalOpen}
        isAuthorizedToClear={isAuthorizedToClear}
        hasActiveStockBalances={hasActiveStockBalances}
        hasInTransitTransfers={hasInTransitTransfers}
        hasOpenRemissions={hasOpenRemissions}
        handleConfirmClear={handleConfirmClear}
        isExcelUploadModalOpen={isExcelUploadModalOpen}
        setIsExcelUploadModalOpen={setIsExcelUploadModalOpen}
        handleImportProducts={handleImportProducts}
        selectedProductForDetail={selectedProductForDetail}
        setSelectedProductForDetail={setSelectedProductForDetail}
        isWriteOffModalOpen={isWriteOffModalOpen}
        setIsWriteOffModalOpen={setIsWriteOffModalOpen}
        productForWriteOff={productForWriteOff}
        setProductForWriteOff={setProductForWriteOff}
        tramoForWriteOff={tramoForWriteOff}
        setTramoForWriteOff={setTramoForWriteOff}
        isWarehouseReceiptModalOpen={isWarehouseReceiptModalOpen}
        setIsWarehouseReceiptModalOpen={setIsWarehouseReceiptModalOpen}
        preselectedPoIdForReceipt={preselectedPoIdForReceipt}
        setPreselectedPoIdForReceipt={setPreselectedPoIdForReceipt}
        receivePurchaseOrderPartial={receivePurchaseOrderPartial}
        detailModalProduct={detailModalProduct}
        setDetailModalProduct={setDetailModalProduct}
        updateProduct={updateProduct}
        notify={notify}
        isScannerModalOpen={isScannerModalOpen}
        setIsScannerModalOpen={setIsScannerModalOpen}
        scannerTarget={scannerTarget}
        scannerActiveDispatchItemId={scannerActiveDispatchItemId}
        setScannerActiveDispatchItemId={setScannerActiveDispatchItemId}
        setSearchQuery={setSearchQuery}
        setActiveTab={setActiveTab}
        updateDispatchItem={updateDispatchItem}
        setDispatchItems={setDispatchItems}
        returnItemsState={returnItemsState}
        setReturnItemsState={setReturnItemsState}
        productToDelete={productToDelete}
        setProductToDelete={setProductToDelete}
        deleteProduct={deleteProduct}
      />

      <div className="mt-6 space-y-6">
        {activeTab === 'logistics' && (
        <Sprint14LogisticsPanel onOpenSettings={() => setShowSettingsPanel(true)} />
      )}
        <div className="bg-[#1E222B] rounded-2xl   p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-sky-50 text-[#00668F]  ">
              <Gauge size={18} />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[#F8FAFC]">Aseguramiento Metrológico ISO 9001 (7.1.5) & ISO/IEC 17025</h3>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Consulta certificados vigentes, bloqueos por fuera de tolerancia y trazabilidad ONAC/ILAC/NIST en el módulo unificado EAM & Metrología.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigateWithContext('eam-operaciones', 'open_metrology', {})}
            className="px-4 py-2.5 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            Ir a Metrología EAM <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};
