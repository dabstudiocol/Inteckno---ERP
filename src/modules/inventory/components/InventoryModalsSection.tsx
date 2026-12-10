import React from 'react';
import { UniversalModuleConfigModal } from '../../../components/common/UniversalModuleConfigModal';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { deleteInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { QuickBarcodeScannerModal } from '../../../components/common/QuickBarcodeScannerModal';
import { Product, EquipmentTool, DispatchRemission, RemissionItem, PhysicalCableSegment, Project, PurchaseOrder } from '../../../types';
import { InventoryProductFormModal, ProductFormState } from './InventoryProductFormModal';
import { InventoryRemissionDetailModal } from './InventoryRemissionDetailModal';
import { InventoryItemTraceabilityModal } from './InventoryItemTraceabilityModal';
import { BiometricSignatureModal } from './BiometricSignatureModal';
import { AllocationQrModal } from './AllocationQrModal';
import { BomExtractorModal } from './BomExtractorModal';
import { NameplateVisionModal } from './NameplateVisionModal';
import { ClearInventoryModal } from './ClearInventoryModal';
import { InventoryExcelUploadModal } from './InventoryExcelUploadModal';
import { ProductDetailModal } from './ProductDetailModal';
import { InventoryWriteOffModal } from './InventoryWriteOffModal';
import { WarehouseReceiptModal } from '../../procurement/components/WarehouseReceiptModal';

interface InventoryModalsSectionProps {
  products: Product[];
  equipment: EquipmentTool[];
  projects: Project[];
  users: any[];
  remissions: DispatchRemission[];
  purchaseOrders: PurchaseOrder[];
  currentTRM: number;
  catalogCategories: any[];
  catalogUnits: any[];
  catalogWarehouses: any[];
  catalogShelves: any[];
  isProductModalOpen: boolean;
  setIsProductModalOpen: (v: boolean) => void;
  editingProduct: Product | null;
  prodForm: ProductFormState;
  setProdForm: React.Dispatch<React.SetStateAction<ProductFormState>>;
  handleSaveProduct: (e: React.FormEvent) => void;
  handleOpenEditProduct: (p: Product) => void;
  isConfigModalOpen: boolean;
  setIsConfigModalOpen: (v: boolean) => void;
  isSignatureModalOpen: boolean;
  setIsSignatureModalOpen: (v: boolean) => void;
  setSignatureData: (sig: any) => void;
  dispatchTechId: string;
  dispatchProjectId: string;
  getPersonCedula: (user: any) => string;
  isReturnSignatureModalOpen: boolean;
  setIsReturnSignatureModalOpen: (v: boolean) => void;
  setReturnSignatureData: (sig: any) => void;
  activeReturnRemission: DispatchRemission | undefined;
  selectedRemissionForView: DispatchRemission | null;
  setSelectedRemissionForView: (r: DispatchRemission | null) => void;
  isQrModalOpen: boolean;
  setIsQrModalOpen: (v: boolean) => void;
  selectedProductForQr: Product | null;
  setSelectedProductForQr: (p: Product | null) => void;
  isBomModalOpen: boolean;
  setIsBomModalOpen: (v: boolean) => void;
  createRequisition: (req: any) => void;
  isNameplateModalOpen: boolean;
  setIsNameplateModalOpen: (v: boolean) => void;
  isClearInventoryModalOpen: boolean;
  setIsClearInventoryModalOpen: (v: boolean) => void;
  isAuthorizedToClear: boolean;
  hasActiveStockBalances: boolean;
  hasInTransitTransfers: boolean;
  hasOpenRemissions: boolean;
  handleConfirmClear: () => Promise<void>;
  isExcelUploadModalOpen: boolean;
  setIsExcelUploadModalOpen: (v: boolean) => void;
  handleImportProducts: (newProducts: Product[], isReplace: boolean, fileName: string) => Promise<void>;
  selectedProductForDetail: Product | null;
  setSelectedProductForDetail: (p: Product | null) => void;
  isWriteOffModalOpen: boolean;
  setIsWriteOffModalOpen: (v: boolean) => void;
  productForWriteOff: Product | null;
  setProductForWriteOff: (p: Product | null) => void;
  tramoForWriteOff: PhysicalCableSegment | null;
  setTramoForWriteOff: (t: PhysicalCableSegment | null) => void;
  isWarehouseReceiptModalOpen: boolean;
  setIsWarehouseReceiptModalOpen: (v: boolean) => void;
  preselectedPoIdForReceipt: string;
  setPreselectedPoIdForReceipt: (id: string) => void;
  receivePurchaseOrderPartial: (orderId: string, itemReceipts: any) => any;
  detailModalProduct: any | null;
  setDetailModalProduct: React.Dispatch<React.SetStateAction<any | null>>;
  updateProduct: (id: string, updates: any) => void;
  notify: (type: 'urgent' | 'warning' | 'info' | 'success', title: string, message: string) => void;
  isScannerModalOpen: boolean;
  setIsScannerModalOpen: (v: boolean) => void;
  scannerTarget: 'inventory_search' | 'dispatch_item' | 'return_item';
  scannerActiveDispatchItemId: string | null;
  setScannerActiveDispatchItemId: (id: string | null) => void;
  setSearchQuery: (q: string) => void;
  setActiveTab: (tab: any) => void;
  updateDispatchItem: (id: string, field: keyof RemissionItem, value: any) => void;
  setDispatchItems: React.Dispatch<React.SetStateAction<RemissionItem[]>>;
  returnItemsState: { [itemId: string]: { qtyReturned: number; condition: RemissionItem['condition']; notes: string } };
  setReturnItemsState: React.Dispatch<React.SetStateAction<{ [itemId: string]: { qtyReturned: number; condition: RemissionItem['condition']; notes: string } }>>;
  productToDelete: Product | null;
  setProductToDelete: (p: Product | null) => void;
  deleteProduct: (id: string) => void;
}

export const InventoryModalsSection: React.FC<InventoryModalsSectionProps> = ({
  products,
  equipment,
  projects,
  users,
  remissions,
  purchaseOrders,
  currentTRM,
  catalogCategories,
  catalogUnits,
  catalogWarehouses,
  catalogShelves,
  isProductModalOpen,
  setIsProductModalOpen,
  editingProduct,
  prodForm,
  setProdForm,
  handleSaveProduct,
  handleOpenEditProduct,
  isConfigModalOpen,
  setIsConfigModalOpen,
  isSignatureModalOpen,
  setIsSignatureModalOpen,
  setSignatureData,
  dispatchTechId,
  dispatchProjectId,
  getPersonCedula,
  isReturnSignatureModalOpen,
  setIsReturnSignatureModalOpen,
  setReturnSignatureData,
  activeReturnRemission,
  selectedRemissionForView,
  setSelectedRemissionForView,
  isQrModalOpen,
  setIsQrModalOpen,
  selectedProductForQr,
  setSelectedProductForQr,
  isBomModalOpen,
  setIsBomModalOpen,
  createRequisition,
  isNameplateModalOpen,
  setIsNameplateModalOpen,
  isClearInventoryModalOpen,
  setIsClearInventoryModalOpen,
  isAuthorizedToClear,
  hasActiveStockBalances,
  hasInTransitTransfers,
  hasOpenRemissions,
  handleConfirmClear,
  isExcelUploadModalOpen,
  setIsExcelUploadModalOpen,
  handleImportProducts,
  selectedProductForDetail,
  setSelectedProductForDetail,
  isWriteOffModalOpen,
  setIsWriteOffModalOpen,
  productForWriteOff,
  setProductForWriteOff,
  tramoForWriteOff,
  setTramoForWriteOff,
  isWarehouseReceiptModalOpen,
  setIsWarehouseReceiptModalOpen,
  preselectedPoIdForReceipt,
  setPreselectedPoIdForReceipt,
  receivePurchaseOrderPartial,
  detailModalProduct,
  setDetailModalProduct,
  updateProduct,
  notify,
  isScannerModalOpen,
  setIsScannerModalOpen,
  scannerTarget,
  scannerActiveDispatchItemId,
  setScannerActiveDispatchItemId,
  setSearchQuery,
  setActiveTab,
  updateDispatchItem,
  setDispatchItems,
  returnItemsState,
  setReturnItemsState,
  productToDelete,
  setProductToDelete,
  deleteProduct,
}) => (
  <>
    <InventoryProductFormModal
      isOpen={isProductModalOpen}
      editingProduct={editingProduct}
      prodForm={prodForm}
      setProdForm={setProdForm}
      currentTRM={currentTRM}
      catalogCategories={catalogCategories}
      catalogUnits={catalogUnits}
      catalogWarehouses={catalogWarehouses}
      catalogShelves={catalogShelves}
      onClose={() => setIsProductModalOpen(false)}
      onOpenConfig={() => setIsConfigModalOpen(true)}
      onSubmit={handleSaveProduct}
    />

    <UniversalModuleConfigModal
      isOpen={isConfigModalOpen}
      onClose={() => setIsConfigModalOpen(false)}
      moduleId="inventario"
      moduleTitle="Inventario & Almacén STC"
    />

    <BiometricSignatureModal
      isOpen={isSignatureModalOpen}
      onClose={() => setIsSignatureModalOpen(false)}
      onSave={(sig) => setSignatureData(sig)}
      title="Firma del Responsable de lo que sale"
      subtitle="Estampe de firma biométrica para custodia oficial de materiales y equipos despachados."
      defaultSignerName={users.find((u) => u.id === dispatchTechId)?.name || 'Responsable de lo que sale'}
      defaultSignerDoc={getPersonCedula(users.find((u) => u.id === dispatchTechId))}
    />

    <BiometricSignatureModal
      isOpen={isReturnSignatureModalOpen}
      onClose={() => setIsReturnSignatureModalOpen(false)}
      onSave={(sig) => setReturnSignatureData(sig)}
      defaultSignerName={
        activeReturnRemission?.responsibleTechnicianName ||
        users.find((u) => u.id === activeReturnRemission?.responsibleTechnicianId)?.name ||
        'Receptor / Bodeguero ITK'
      }
    />

    <InventoryRemissionDetailModal
      remission={selectedRemissionForView}
      onClose={() => setSelectedRemissionForView(null)}
    />

    <AllocationQrModal
      isOpen={isQrModalOpen}
      onClose={() => setIsQrModalOpen(false)}
      product={selectedProductForQr!}
      projectCode={projects.find((p) => p.id === dispatchProjectId)?.code || 'ITK-STC-MED'}
    />

    <BomExtractorModal
      isOpen={isBomModalOpen}
      onClose={() => setIsBomModalOpen(false)}
      products={products}
      onCreateRequisition={(req) => {
        createRequisition({
          projectId: dispatchProjectId || projects[0]?.id || 'PRJ-01',
          projectCode: projects.find((p) => p.id === dispatchProjectId)?.code || 'ITK-STC-MED',
          projectName: projects.find((p) => p.id === dispatchProjectId)?.name || 'Mantenimiento General STC',
          requesterId: users[0]?.id || 'USR-01',
          requesterName: users[0]?.name || 'LUC-IA-NA AI Auto-Procurement',
          department: 'Ingeniero de Confiabilidad y Almacén',
          priority: 'urgente',
          neededDate: new Date().toISOString().split('T')[0],
          notes: req.reason,
          items: req.items.map((it: any) => ({
            productId: it.sku || 'ITK-GEN',
            productSku: it.sku || 'ITK-GEN',
            productName: it.description,
            description: it.description,
            qtyRequested: it.quantity || 1,
            inStock: false,
            availableStock: 0,
            qtyToPurchase: it.quantity || 1,
            unit: it.unit || 'unid',
            unitCostUSD: it.estimatedUnitCostUSD || 50,
          })),
        });
      }}
    />

    <NameplateVisionModal
      isOpen={isNameplateModalOpen}
      onClose={() => setIsNameplateModalOpen(false)}
      products={products}
      equipment={equipment}
    />

    <ClearInventoryModal
      isOpen={isClearInventoryModalOpen}
      onClose={() => setIsClearInventoryModalOpen(false)}
      productsCount={products.length}
      isAuthorizedRole={isAuthorizedToClear}
      hasActiveStockBalances={hasActiveStockBalances}
      hasInTransitTransfers={hasInTransitTransfers}
      hasOpenRemissions={hasOpenRemissions}
      onConfirmClear={handleConfirmClear}
    />

    <InventoryExcelUploadModal
      isOpen={isExcelUploadModalOpen}
      onClose={() => setIsExcelUploadModalOpen(false)}
      onImportProducts={handleImportProducts}
    />

    <ProductDetailModal
      product={selectedProductForDetail}
      isOpen={!!selectedProductForDetail}
      onClose={() => setSelectedProductForDetail(null)}
      onEdit={(prod) => {
        setSelectedProductForDetail(null);
        handleOpenEditProduct(prod);
      }}
      onGenerateQr={(prod) => {
        setSelectedProductForDetail(null);
        setSelectedProductForQr(prod);
        setIsQrModalOpen(true);
      }}
      onRequestWriteOff={(prod, tramo) => {
        setSelectedProductForDetail(null);
        setProductForWriteOff(prod);
        setTramoForWriteOff(tramo || null);
        setIsWriteOffModalOpen(true);
      }}
    />

    <InventoryWriteOffModal
      isOpen={isWriteOffModalOpen}
      onClose={() => {
        setIsWriteOffModalOpen(false);
        setProductForWriteOff(null);
        setTramoForWriteOff(null);
      }}
      product={productForWriteOff}
      tramo={tramoForWriteOff}
    />

    <WarehouseReceiptModal
      isOpen={isWarehouseReceiptModalOpen}
      onClose={() => {
        setIsWarehouseReceiptModalOpen(false);
        setPreselectedPoIdForReceipt('');
      }}
      initialPoId={preselectedPoIdForReceipt}
      purchaseOrders={purchaseOrders}
      onApplyReceipt={(orderId, itemReceipts) => receivePurchaseOrderPartial(orderId, itemReceipts)}
    />

    <InventoryItemTraceabilityModal
      detailModalProduct={detailModalProduct}
      setDetailModalProduct={setDetailModalProduct}
      remissions={remissions}
      updateProduct={updateProduct}
      notify={notify}
    />

    <QuickBarcodeScannerModal
      isOpen={isScannerModalOpen}
      onClose={() => {
        setIsScannerModalOpen(false);
        setScannerActiveDispatchItemId(null);
      }}
      onScan={(detectedCode) => {
        const clean = detectedCode.trim().toLowerCase();
        const matchedProd = products.find(
          (p) =>
            p.sku.toLowerCase() === clean ||
            p.id.toLowerCase() === clean ||
            ((p as any).barcode && (p as any).barcode.toLowerCase() === clean) ||
            (p.serialNumber && p.serialNumber.toLowerCase() === clean) ||
            p.name.toLowerCase().includes(clean)
        );

        if (scannerTarget === 'inventory_search') {
          setSearchQuery(detectedCode);
          setActiveTab('unified');
        } else if (scannerTarget === 'dispatch_item') {
          if (matchedProd) {
            if (scannerActiveDispatchItemId) {
              updateDispatchItem(scannerActiveDispatchItemId, 'productId', matchedProd.id);
            } else {
              setDispatchItems((prev) => {
                const existingIndex = prev.findIndex((it) => it.productId === matchedProd.id);
                if (existingIndex >= 0) {
                  const updated = [...prev];
                  const existing = updated[existingIndex];
                  updated[existingIndex] = {
                    ...existing,
                    qtyDispatched: (Number(existing.qtyDispatched) || 0) + 1,
                  };
                  return updated;
                }

                return [
                  ...prev,
                  {
                    id: `d-item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                    productId: matchedProd.id,
                    sku: matchedProd.sku,
                    name: matchedProd.name,
                    unit: matchedProd.unit || 'unid',
                    category: matchedProd.category || 'General',
                    qtyDispatched: 1,
                    qtyReturned: 0,
                    qtyConsumed: 0,
                    condition: 'bueno',
                    notes: '',
                    unitCostUSD: matchedProd.costPriceUSD || 0,
                    unitCostCOP: matchedProd.costPriceCOP || 0,
                    suggestedUnitCostCOP: matchedProd.costPriceCOP || 0,
                    approvedCostCOP: matchedProd.costPriceCOP || 0,
                  },
                ];
              });
            }
          } else {
            notify('warning', 'Artículo no encontrado', `El código "${detectedCode}" no coincide con el inventario.`);
          }
        } else if (scannerTarget === 'return_item') {
          if (activeReturnRemission) {
            const itemInRemission = activeReturnRemission.items.find(
              (it) =>
                it.sku?.toLowerCase() === clean ||
                it.productId?.toLowerCase() === clean ||
                it.name?.toLowerCase().includes(clean)
            );

            if (itemInRemission) {
              const current = returnItemsState[itemInRemission.id] || {
                qtyReturned: itemInRemission.qtyReturned > 0 ? itemInRemission.qtyReturned : itemInRemission.qtyDispatched,
                condition: itemInRemission.condition || 'bueno',
                notes: itemInRemission.notes || '',
              };
              setReturnItemsState({
                ...returnItemsState,
                [itemInRemission.id]: {
                  ...current,
                  qtyReturned: Math.min(itemInRemission.qtyDispatched, (current.qtyReturned || 0) + 1),
                },
              });
            } else {
              notify('warning', 'Artículo ajeno a la remisión', `El código "${detectedCode}" no hace parte de los ítems despachados en esta remisión.`);
            }
          }
        }
      }}
    />

    <ConfirmDeleteModal
      isOpen={Boolean(productToDelete)}
      title="¿Eliminar Artículo del Inventario?"
      itemName={productToDelete ? `${productToDelete.sku} - ${productToDelete.name}` : ''}
      description={
        productToDelete && productToDelete.realStock > 0
          ? `¡Atención! Este artículo cuenta actualmente con ${productToDelete.realStock} ${productToDelete.unit} en stock. Si lo eliminas, se retirará del catálogo y de los balances del almacén.`
          : 'Esta acción eliminará el artículo del catálogo de repuestos e inventario de forma permanente.'
      }
      confirmText="Eliminar Artículo"
      requireConfirmWord={true}
      onConfirm={() => {
        if (productToDelete) {
          const pathOrUrl = (productToDelete as any).storagePath || (productToDelete as any).urlArchivo;
          if (pathOrUrl) {
            void deleteInventoryDocument(pathOrUrl);
          }
          deleteProduct(productToDelete.id);
          setProductToDelete(null);
        }
      }}
      onCancel={() => setProductToDelete(null)}
    />
  </>
);
