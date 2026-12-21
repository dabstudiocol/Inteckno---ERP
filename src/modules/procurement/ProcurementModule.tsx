import React, { useState, useEffect } from 'react';
import { subscribeComplianceDueDiligenceShared } from '../../core/storage/slices/cloudGranularSync';
import { saveGranularRecord } from '../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { checkThirdPartyCompliance } from '../../core/services/complianceGateService';
import type { DueDiligenceRecord } from '../../types/compliance';
import {
  ShoppingCart,
  FileText,
  Plus,
  Building2,
  Settings,
  Truck,
  BarChart3,
  Scale,
  CreditCard,
  FileSpreadsheet,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { PurchaseOrder, Partner, InternalRequisition } from '../../types';
import { UniversalModuleConfigModal } from '../../components/common/UniversalModuleConfigModal';
import { useModuleCatalog } from '../../core/services/moduleConfigService';

// Componentes del Módulo
import { CreateRequisitionModal } from './components/CreateRequisitionModal';
import { RequisitionDetailModal } from './components/RequisitionDetailModal';
import { ProcurementReportsDashboard } from './components/ProcurementReportsDashboard';
import { PurchaseOrderDetailDrawer } from './components/PurchaseOrderDetailDrawer';
import { QuoteComparisonModal, VendorQuoteCandidate } from './components/QuoteComparisonModal';
import { RegisterPurchaseOrderModal } from './components/RegisterPurchaseOrderModal';
import { ProcurementPayablesTab } from './components/ProcurementPayablesTab';
import { ProcurementPendingDeliveryTab } from './components/ProcurementPendingDeliveryTab';
import { ProcurementCorporateMatrixTab } from './components/ProcurementCorporateMatrixTab';
import { ProcurementOrdersTab } from './components/ProcurementOrdersTab';
import { ProcurementRequisitionsTab } from './components/ProcurementRequisitionsTab';
import { ProcurementSuppliersTab } from './components/ProcurementSuppliersTab';
import { ProcurementQuotesTab } from './components/ProcurementQuotesTab';
import { ProcurementDeleteModals } from './components/ProcurementDeleteModals';
import { NewSupplierModal, SupplierFormState } from './components/NewSupplierModal';
import { Fcpr01SupplierModal } from './components/Fcpr01SupplierModal';
import { CostCentersTab } from './components/CostCentersTab';
import { getStoredTRM, formatCOP, formatTRM } from '../../core/services/trmService';

export const ProcurementModule: React.FC = () => {
  const [editingPo, setEditingPo] = useState<any | null>(null);
  const {
    navigationContext,
    clearNavigationContext,
    navigateWithContext,
    notify,
    partners,
    purchaseOrders,
    products,
    projects,
    requisitions,
    currentUser,
    createPurchaseOrder,
    updatePurchaseOrder,
    deletePurchaseOrder,
    approvePurchaseOrderGM,
    receivePurchaseOrderPartial,
    updateRequisition,
    deleteRequisition,
    createPartner,
    updatePartner,
    deletePartner,
  } = useErp();

  const [supplierToDelete, setSupplierToDelete] = useState<Partner | null>(null);

  const currentTrm = getStoredTRM();

  // Pestañas Matriz Corporativa Inteckno
  const [activeTab, setActiveTab] = useState<
    'orders' | 'requisitions' | 'payables' | 'pending_delivery' | 'matriz_compras' | 'quotes' | 'suppliers' | 'cost_centers' | 'reports'
  >('orders');

  // Modales y Paneles
  const [isRegisterPoModalOpen, setIsRegisterPoModalOpen] = useState(false);
  const [preselectedReqIdForPo, setPreselectedReqIdForPo] = useState<string>('');
  const [selectedPoForDetail, setSelectedPoForDetail] = useState<PurchaseOrder | null>(null);

  useEffect(() => {
    if (navigationContext && (navigationContext.targetModule === 'compras' || navigationContext.targetModule === 'procurement')) {
      if (navigationContext.action === 'create_po_from_req') {
        const req = navigationContext.data?.requisition;
        if (req?.id) {
          setActiveTab('orders');
          setPreselectedReqIdForPo(req.id);
          setIsRegisterPoModalOpen(true);
          clearNavigationContext();
        }
      } else if (navigationContext.action === 'open_po_receipt' || navigationContext.action === 'view_po') {
        const po = navigationContext.data?.po || purchaseOrders.find((p) => p.id === navigationContext.data?.poId);
        if (po) {
          setActiveTab('orders');
          setSelectedPoForDetail(po);
          clearNavigationContext();
        }
      } else if (navigationContext.action === 'create_requisition_from_ot') {
        setActiveTab('requisitions');
        setOtContextForReq(navigationContext.data || null);
        setIsCreateReqModalOpen(true);
        clearNavigationContext();
      }
    }
  }, [navigationContext, clearNavigationContext]);
  const [isQuoteComparisonOpen, setIsQuoteComparisonOpen] = useState(false);
  const [activeTender, setActiveTender] = useState<any | null>(null);
  const [isCreateReqModalOpen, setIsCreateReqModalOpen] = useState(false);
  const [otContextForReq, setOtContextForReq] = useState<any | null>(null);
  const [selectedReqForDetail, setSelectedReqForDetail] = useState<InternalRequisition | null>(null);
  const [isReqDetailModalOpen, setIsReqDetailModalOpen] = useState(false);
  const [isNewSupplierModalOpen, setIsNewSupplierModalOpen] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [poToDelete, setPoToDelete] = useState<PurchaseOrder | null>(null);
  const [reqToDelete, setReqToDelete] = useState<InternalRequisition | null>(null);
  const [selectedSupplierForFcpr01, setSelectedSupplierForFcpr01] = useState<Partner | null>(null);

  // Catálogos dinámicos
  const catalogPaymentTerms = useModuleCatalog('compras', 'paymentTerms');
  const catalogSupplierCategories = useModuleCatalog('compras', 'supplierCategories');

  // Formulario nuevo proveedor
  const [supplierForm, setSupplierForm] = useState({
    name: '',
    taxId: '',
    country: 'Colombia',
    city: 'Medellín',
    category: 'Repuestos & Cables STC',
    email: '',
    phone: '',
    paymentTerms: '30 días F/F',
    criticality: 'media' as const,
    isHomologatedLegal: true,
    isHomologatedTechnical: true,
  });

  const [dueDiligenceRecords, setDueDiligenceRecords] = useState<DueDiligenceRecord[]>([]);

  useEffect(() => {
    const unsub = subscribeComplianceDueDiligenceShared(setDueDiligenceRecords);
    return () => unsub();
  }, []);

  // Escuchar evento para abrir detalle de requisición desde notificaciones del usuario
  useEffect(() => {
    const handleOpenFromNotification = (e: any) => {
      if (e.detail) {
        setActiveTab('requisitions');
        setSelectedReqForDetail(e.detail);
        setIsReqDetailModalOpen(true);
      }
    };
    window.addEventListener('inteckno:open-requisition-detail', handleOpenFromNotification);
    return () => {
      window.removeEventListener('inteckno:open-requisition-detail', handleOpenFromNotification);
    };
  }, []);

  // Arreglos seguros
  const safePartners = Array.isArray(partners) ? partners : [];
  const safePOs = (Array.isArray(purchaseOrders) ? purchaseOrders : []).filter((po) => !po.isDeleted);
  const safeReqs = (Array.isArray(requisitions) ? requisitions : []).filter((r) => !r.isDeleted);
  const suppliers = safePartners.filter(
    (p) => p && ['supplier', 'both', 'proveedor', 'ambos'].includes(String(p.type || '').toLowerCase()) && !(p as any).isDeleted
  );

  const pendingReceiptPOs = safePOs.filter(
    (po) => po && po.status !== 'rejected' && po.status !== 'received'
  );
  const payablesCount = safePOs.filter((po) => po && po.status !== 'rejected' && po.paymentStatus !== 'paid').length;
  const pendingDeliveryCount = safePOs.filter((po) => {
    if (!po || po.status === 'rejected' || po.status === 'received') return false;
    if (po.deliveryStatus === 'entregado') return false;
    return true;
  }).length;

  const handleOpenRequisitionDetail = (req: InternalRequisition) => {
    setSelectedReqForDetail(req);
    setIsReqDetailModalOpen(true);
  };

  const handleSaveNewSupplier = async (homologationStatus: 'PROSPECTO' | 'HOMOLOGADO') => {
    if (!supplierForm.name.trim()) return;

    const rawTax = supplierForm.taxId.trim();
    const normTax = rawTax.replace(/\D/g, '') || rawTax.toLowerCase();
    if (normTax) {
      const duplicate = safePartners.find((p) => {
        if (!p || (p as any).isDeleted || p.id === editingSupplierId) return false;
        const pNorm = (p.taxId || '').trim().replace(/\D/g, '') || (p.taxId || '').trim().toLowerCase();
        return pNorm === normTax;
      });
      if (duplicate) {
        notify('urgent', 'NIT duplicado', 'Ya existe un tercero registrado con ese NIT/Documento. Edita el registro existente.');
        return;
      }
    }

    const sf = supplierForm as SupplierFormState;
    const payload: any = {
      ...sf,
      name: sf.name.trim(),
      taxId: sf.taxId.trim() || `NIT-${Date.now().toString().slice(-6)}`,
      nit: sf.taxId.trim() || `NIT-${Date.now().toString().slice(-6)}`,
      type: 'supplier',
      country: sf.country || 'Colombia',
      city: sf.city || 'Medellín',
      category: sf.category,
      email: sf.email,
      phone: sf.phone,
      paymentTerms: sf.paymentTerms,
      criticality: sf.criticality,
      isHomologatedLegal: homologationStatus === 'HOMOLOGADO' ? true : sf.isHomologatedLegal,
      isHomologatedTechnical: homologationStatus === 'HOMOLOGADO' ? true : sf.isHomologatedTechnical,
      legalApproved: homologationStatus === 'HOMOLOGADO' ? true : Boolean(sf.legalApproved),
      technicalApproved: homologationStatus === 'HOMOLOGADO' ? true : Boolean(sf.technicalApproved),
      legalApprovedBy: homologationStatus === 'HOMOLOGADO' ? (sf.legalApprovedBy || currentUser?.name || 'Administración') : sf.legalApprovedBy,
      legalApprovedAt: homologationStatus === 'HOMOLOGADO' ? (sf.legalApprovedAt || new Date().toISOString()) : sf.legalApprovedAt,
      technicalApprovedBy: homologationStatus === 'HOMOLOGADO' ? (sf.technicalApprovedBy || currentUser?.name || 'Ingeniería') : sf.technicalApprovedBy,
      technicalApprovedAt: homologationStatus === 'HOMOLOGADO' ? (sf.technicalApprovedAt || new Date().toISOString()) : sf.technicalApprovedAt,
      ratingScore: 5.0,
      isDeleted: false,
      homologationStatus,
    };

    try {
      const cleanPayload = JSON.parse(JSON.stringify(payload));
      const targetId = editingSupplierId || `TER-${Date.now()}`;
      const res = await saveGranularRecord(
        COLECCIONES_V3.terceros,
        { id: targetId, ...cleanPayload },
        currentUser?.name || 'Sistema',
        editingSupplierId ? 'supplier_updated' : 'supplier_created',
        currentUser?.id
      );
      if (res && res.ok === false) {
        console.error('[PROVEEDOR-SAVE-ERROR]', res);
        notify('urgent', 'Error al guardar proveedor', res.userMessage || 'No se pudo guardar en Firestore.');
        return;
      }
      if (editingSupplierId) {
        const prevSupplier = safePartners.find((p) => p.id === editingSupplierId);
        updatePartner(targetId, cleanPayload);
        const matchingDd = dueDiligenceRecords.filter(
          (r) =>
            !(r as any).isDeleted &&
            ((r as any).entityId === targetId ||
              (prevSupplier?.taxId && (r.entityDocument || '').trim() === prevSupplier.taxId.trim()) ||
              (prevSupplier?.name && (r.entityName || '').trim() === prevSupplier.name.trim()))
        );
        for (const dd of matchingDd) {
          void saveGranularRecord(
            COLECCIONES_V3.debidaDiligencia,
            JSON.parse(JSON.stringify({ ...dd, entityName: cleanPayload.name, entityDocument: cleanPayload.taxId })),
            currentUser?.name || 'Sistema',
            'supplier_sync_to_sagrilaft',
            currentUser?.id
          );
        }
      } else {
        createPartner({ id: targetId, ...cleanPayload });
      }
      notify('success', 'Proveedor guardado', `${cleanPayload.name} actualizado correctamente.`);
    } catch (err: any) {
      console.error('[PROVEEDOR-SAVE-EXCEPTION]', err);
      notify('urgent', 'Error al guardar proveedor', err?.message || 'Error inesperado.');
      return;
    }

    setIsNewSupplierModalOpen(false);
    setEditingSupplierId(null);
    setSupplierForm({
      name: '',
      taxId: '',
      country: 'Colombia',
      city: 'Medellín',
      category: catalogSupplierCategories[0]?.name || 'Repuestos & Cables STC',
      email: '',
      phone: '',
      paymentTerms: catalogPaymentTerms[0]?.name || '30 días F/F',
      criticality: 'media',
      isHomologatedLegal: true,
      isHomologatedTechnical: true,
    });
  };

  const handleAwardQuote = (awardedQuote: VendorQuoteCandidate, projectId: string, needDescription?: string) => {
    const proj = projects.find((p) => p.id === projectId);
    const matchedPartner = partners.find(
      (p) => p.name.toLowerCase() === awardedQuote.supplierName.toLowerCase() || (awardedQuote.supplierTaxId && (p.nit === awardedQuote.supplierTaxId || p.taxId === awardedQuote.supplierTaxId))
    );
    if (!matchedPartner) {
      notify(
        'urgent',
        'Proveedor Sin Registro Homologado',
        `El proveedor "${awardedQuote.supplierName}" debe estar registrado y aprobado en SAGRILAFT/PTEE antes de adjudicar una OC.`
      );
      return;
    }

    let gate = checkThirdPartyCompliance(matchedPartner.id, dueDiligenceRecords);
    if (!gate.allowed && (matchedPartner.taxId || matchedPartner.nit || awardedQuote.supplierTaxId)) {
      const taxGate = checkThirdPartyCompliance(
        matchedPartner.taxId || matchedPartner.nit || awardedQuote.supplierTaxId || '',
        dueDiligenceRecords
      );
      if (taxGate.allowed) gate = taxGate;
    }
    if (!gate.allowed) {
      notify('urgent', 'Bloqueo SAGRILAFT/PTEE', gate.reason || 'El proveedor no tiene Debida Diligencia aprobada y vigente.');
      return;
    }

    const comparativeCode = `CC-${new Date().getFullYear()}-${String((purchaseOrders || []).length + 1).padStart(3, '0')}`;
    const logisticsCOP = Math.round(Number(awardedQuote.logisticsCOP) || 0);
    const awardedMaterialCOP = awardedQuote.totalCOP > 0 ? awardedQuote.totalCOP : Math.round((awardedQuote.totalUSD || 0) * currentTrm);
    const awardedTotalCOP = Math.round(awardedMaterialCOP + logisticsCOP);
    const poItems: any[] = [
      {
        productId: 'PRD-AWARDED',
        sku: 'MAT-STC-AWARD',
        name: needDescription?.trim() || `Suministro Adjudicado a ${awardedQuote.supplierName}`,
        qty: 1,
        orderedQty: 1,
        receivedQty: 0,
        unitPriceCOP: awardedMaterialCOP,
        unitPriceUSD: awardedQuote.totalUSD,
        subtotalCOP: awardedMaterialCOP,
        subtotalUSD: awardedQuote.totalUSD,
      },
    ];
    if (logisticsCOP > 0) {
      poItems.push({
        productId: 'SRV-LOGISTICA',
        sku: 'LOG-FLETE-SEG',
        name: 'Fletes, Embalaje y Seguro — según comparativo',
        qty: 1,
        orderedQty: 1,
        receivedQty: 0,
        unitPriceCOP: logisticsCOP,
        unitPriceUSD: currentTrm > 0 ? Math.round(logisticsCOP / currentTrm) : 0,
        subtotalCOP: logisticsCOP,
        subtotalUSD: currentTrm > 0 ? Math.round(logisticsCOP / currentTrm) : 0,
      });
    }
    createPurchaseOrder({
      supplierId: matchedPartner.id,
      supplierName: matchedPartner.name,
      supplierTaxId: matchedPartner.taxId || matchedPartner.nit || awardedQuote.supplierTaxId,
      supplierHomologated: awardedQuote.isHomologated,
      ...({
        comparativeId: awardedQuote.id,
        comparativeCode,
        winningTotalCOP: awardedTotalCOP,
        ...(awardedQuote.quotePdfUrl ? { quotePdfUrl: awardedQuote.quotePdfUrl } : {}),
        ...(awardedQuote.nonOptimalReason ? { nonOptimalReason: awardedQuote.nonOptimalReason } : {}),
      } as any),
      projectId: proj?.id,
      projectCode: proj?.code,
      date: new Date().toISOString().split('T')[0],
      currency: 'COP',
      totalAmountCOP: awardedTotalCOP,
      totalAmountUSD: awardedQuote.totalUSD,
      qualityCertificateRequired: awardedQuote.technicalCompliance,
      qualityCertificateAttached: false,
      physicalReceiptDone: false,
      technicalQualityInspectionDone: false,
      estimatedArrivalDate: new Date(Date.now() + awardedQuote.deliveryDays * 24 * 3600 * 1000).toISOString().split('T')[0],
      paymentTermType: awardedQuote.paymentTerms as any,
      notes: `Adjudicado desde Cuadro Comparativo de Ofertas${needDescription ? ` (${needDescription})` : ''}. Plazo: ${awardedQuote.paymentTerms}. Notas: ${awardedQuote.notes}${awardedQuote.quotePdfUrl ? ` | Cotización PDF: ${awardedQuote.quotePdfUrl}` : ''}`,
      paymentStatus: 'pending',
      threeWayMatchStatus: 'pending',
      items: poItems,
    }, { dueDiligenceRecords });
  };


  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      
      {/* Encabezado y Pestañas Principales (Limpio, Armonioso & Sin Saturación) */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 pb-2 w-full min-w-0">
        <div className="flex items-center gap-1.5 bg-[#262B38] p-1.5 rounded-2xl overflow-x-auto max-w-full min-w-0">
          {(
            [
              { id: 'orders', label: `Órdenes de Compra (${safePOs.length})`, icon: <ShoppingCart size={14} /> },
              { id: 'requisitions', label: `# SOLPED (${safeReqs.length})`, icon: <FileText size={14} /> },
              { id: 'quotes', label: 'Cuadro Comparativo', icon: <Scale size={14} /> },
              { id: 'suppliers', label: `Proveedores (${suppliers.length})`, icon: <Building2 size={14} /> },
              { id: 'matriz_compras', label: 'Matriz BD Compras', icon: <FileSpreadsheet size={14} /> },
              { id: 'reports', label: 'Reportes', icon: <BarChart3 size={14} /> },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all text-center flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0 ${
                activeTab === t.id ? 'bg-[#003650] text-white shadow-xs' : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-slate-200/50'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Acciones Elásticas Universales (Cero Botones Cortados) */}
        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsRegisterPoModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 active:scale-95 cursor-pointer"
          >
            <Plus size={14} />
            <span>Nueva Orden de Compra</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreateReqModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#262B38] hover:bg-slate-200 text-[#F8FAFC] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Nueva SOLPED</span>
          </button>

          <button
            type="button"
            onClick={() => setIsConfigModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            title="Configurar catálogos de Compras y Proveedores"
          >
            <Settings size={14} />
            <span>Configuración</span>
          </button>

          {activeTab !== 'quotes' && (
            <button
              type="button"
              onClick={() => setIsQuoteComparisonOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#262B38] hover:bg-slate-200 text-[#00668F] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Scale size={14} />
              <span>Comparar Ofertas</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsConfigModalOpen(true)}
            className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-slate-200 text-[#94A3B8] hover:text-[#F8FAFC] text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
            title="Configurar Parámetros del Módulo de Compras"
          >
            <Settings size={14} />
          </button>
        </div>
      </div>

      {/* PESTAÑA 1: ÓRDENES DE COMPRA (REGISTRO Y TRAZABILIDAD) */}
      {activeTab === 'orders' && (
        <ProcurementOrdersTab
          purchaseOrders={safePOs}
          suppliers={suppliers}
          currentTrm={currentTrm}
          onSelectPo={(po) => setSelectedPoForDetail(po)}
          onEditPo={(po) => {
            setEditingPo(po);
            setIsRegisterPoModalOpen(true);
          }}
          onDeletePo={(po) => setPoToDelete(po)}
          onNavigateToProject={(projectId, itemCode) => {
            if (projectId === '__COST_CENTERS__') {
              return navigateWithContext('facturacion', 'open_cost_centers', { costCenterCode: itemCode });
            }
            return navigateWithContext('proyectos', 'view_project', {
              projectId,
              tab: 'costs',
              itemCode,
            });
          }}
        />
      )}

      {/* PESTAÑA 2: PETICIONES DE COMPRA (REQUISICIONES INTERNAS) */}
      {activeTab === 'requisitions' && (
        <ProcurementRequisitionsTab
          requisitions={safeReqs}
          onOpenDetail={handleOpenRequisitionDetail}
          onDeleteReq={(req) => setReqToDelete(req)}
        />
      )}

      {/* PESTAÑA: CUENTAS POR PAGAR (MATRIZ CORPORATIVA) */}
      {activeTab === 'payables' && (
        <ProcurementPayablesTab
          purchaseOrders={safePOs}
          partners={safePartners}
          projects={projects}
          currentTrm={currentTrm}
          onSelectPo={(po) => setSelectedPoForDetail(po)}
          onUpdatePo={(poId, updates) => {
            updatePurchaseOrder(poId, updates);
            if (selectedPoForDetail && selectedPoForDetail.id === poId) {
              setSelectedPoForDetail((prev) => (prev ? { ...prev, ...updates } : null));
            }
          }}
        />
      )}

      {/* PESTAÑA: PENDIENTES POR ENTREGA (SEGUIMIENTO LOGÍSTICO) */}
      {activeTab === 'pending_delivery' && (
        <ProcurementPendingDeliveryTab
          purchaseOrders={safePOs}
          partners={safePartners}
          projects={projects}
          onSelectPo={(po) => setSelectedPoForDetail(po)}
          onUpdatePo={(poId, updates) => {
            updatePurchaseOrder(poId, updates);
            if (selectedPoForDetail && selectedPoForDetail.id === poId) {
              setSelectedPoForDetail((prev) => (prev ? { ...prev, ...updates } : null));
            }
          }}
        />
      )}

      {/* PESTAÑA: MATRIZ CONSOLIDADA BD COMPRAS (25 COLUMNAS CORPORATIVAS) */}
      {activeTab === 'matriz_compras' && (
        <ProcurementCorporateMatrixTab
          purchaseOrders={safePOs}
          partners={safePartners}
          projects={projects}
          currentTrm={currentTrm}
          onSelectPo={(po) => setSelectedPoForDetail(po)}
        />
      )}

      {/* PESTAÑA 3: CUADRO COMPARATIVO DE OFERTAS */}
      {activeTab === 'quotes' && (
        <ProcurementQuotesTab
          onOpenComparator={(tender) => {
            setActiveTender(tender || null);
            setIsQuoteComparisonOpen(true);
          }}
        />
      )}

      {/* PESTAÑA 4: PROVEEDORES HOMOLOGADOS */}
      {activeTab === 'suppliers' && (
        <ProcurementSuppliersTab
          suppliers={suppliers}
          onOpenNewSupplier={() => {
            setEditingSupplierId(null);
            setIsNewSupplierModalOpen(true);
          }}
          onToggleHomologation={(s) => {
            const isFullyHomologated = s.isHomologatedLegal && s.isHomologatedTechnical;
            updatePartner(s.id, {
              isHomologatedLegal: !isFullyHomologated,
              isHomologatedTechnical: !isFullyHomologated,
            });
          }}
          onSelectFcpr01={(s) => {
            setEditingSupplierId(s.id);
            setSupplierForm({
              ...supplierForm,
              ...(s as any),
              name: s.name || '',
              taxId: s.taxId || '',
              country: s.country || 'Colombia',
              city: s.city || 'Medellín',
              category: s.category || catalogSupplierCategories[0]?.name || 'Repuestos & Cables STC',
              email: s.email || '',
              phone: s.phone || '',
              paymentTerms: s.paymentTerms || catalogPaymentTerms[0]?.name || '30 días F/F',
              criticality: (s.criticality as any) || 'media',
              isHomologatedLegal: Boolean(s.isHomologatedLegal),
              isHomologatedTechnical: Boolean(s.isHomologatedTechnical),
            });
            setIsNewSupplierModalOpen(true);
          }}
          onDeleteSupplier={(s) => setSupplierToDelete(s)}
        />
      )}

      {activeTab === 'cost_centers' && <CostCentersTab />}

      {/* PESTAÑA 4: REPORTES Y ANALÍTICA DE COMPRAS (PROYECTOS VS OFICINA) */}
      {activeTab === 'reports' && (
        <ProcurementReportsDashboard
          purchaseOrders={safePOs}
          projects={projects}
          partners={safePartners}
          trm={currentTrm}
          onSelectPo={(po) => setSelectedPoForDetail(po)}
        />
      )}

      {/* MODAL BLINDADO POKA-YOKE: REGISTRAR ORDEN DE COMPRA */}
      <RegisterPurchaseOrderModal
        editingPo={editingPo}
        isOpen={isRegisterPoModalOpen}
        onClose={() => {
          setIsRegisterPoModalOpen(false);
          setPreselectedReqIdForPo('');
        }}
        partners={partners}
        projects={projects}
        products={products}
        requisitions={requisitions}
        existingPurchaseOrders={safePOs}
        currentTrm={currentTrm}
        initialRequisitionId={preselectedReqIdForPo}
        onCreatePo={createPurchaseOrder}
      />

      {/* MODAL BLINDADO POKA-YOKE: CUADRO COMPARATIVO MULTICRITERIO */}
      <QuoteComparisonModal
        isOpen={isQuoteComparisonOpen}
        onClose={() => {
          setIsQuoteComparisonOpen(false);
          setActiveTender(null);
        }}
        initialTender={activeTender}
        projects={projects}
        partners={partners}
        currentTrm={currentTrm}
        onAwardQuote={handleAwardQuote}
      />

      {/* PANEL LATERAL DE DETALLE MAESTRO-DETALLE (4 PESTAÑAS) */}
      {selectedPoForDetail && (
        <PurchaseOrderDetailDrawer
          po={selectedPoForDetail}
          project={projects.find((p) => p.id === selectedPoForDetail.projectId)}
          supplier={partners.find((p) => p.id === selectedPoForDetail.supplierId)}
          currentTrm={currentTrm}
          onClose={() => setSelectedPoForDetail(null)}
          onUpdatePo={(updatedFields) => {
            updatePurchaseOrder(selectedPoForDetail.id, updatedFields);
            setSelectedPoForDetail((prev) => (prev ? { ...prev, ...updatedFields } : null));
          }}
        />
      )}

      {/* MODAL: CREAR SOLICITUD DE COMPRA */}
      <CreateRequisitionModal
        isOpen={isCreateReqModalOpen}
        onClose={() => {
          setIsCreateReqModalOpen(false);
          setOtContextForReq(null);
        }}
        initialProjectId={otContextForReq?.projectId}
        initialJustification={
          otContextForReq?.otCode
            ? `Requisición de materiales generada desde Orden de Trabajo ${otContextForReq.otCode}`
            : undefined
        }
        initialBomItems={otContextForReq?.missingItems}
      />

      {/* MODAL: VER / MODIFICAR PETICIÓN DE COMPRA & NOTIFICAR A WILSON ALZATE */}
      <RequisitionDetailModal
        isOpen={isReqDetailModalOpen}
        onClose={() => {
          setIsReqDetailModalOpen(false);
          setSelectedReqForDetail(null);
        }}
        requisition={selectedReqForDetail}
      />

      {/* MODAL: HOMOLOGAR NUEVO PROVEEDOR CON CATÁLOGOS DINÁMICOS */}
      <NewSupplierModal
        isOpen={isNewSupplierModalOpen}
        onClose={() => {
          setIsNewSupplierModalOpen(false);
          setEditingSupplierId(null);
        }}
        isEditing={Boolean(editingSupplierId)}
        onOpenConfig={() => setIsConfigModalOpen(true)}
        supplierForm={supplierForm}
        setSupplierForm={setSupplierForm}
        catalogSupplierCategories={catalogSupplierCategories}
        catalogPaymentTerms={catalogPaymentTerms}
        onSubmit={handleSaveNewSupplier}
      />

      {/* MODAL UNIVERSAL DE CONFIGURACIÓN */}
      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="compras"
        moduleTitle="Compras y Proveedores"
      />

      <ProcurementDeleteModals
        poToDelete={poToDelete}
        reqToDelete={reqToDelete}
        supplierToDelete={supplierToDelete}
        onConfirmDeletePo={deletePurchaseOrder}
        onConfirmDeleteReq={deleteRequisition}
        onConfirmDeleteSupplier={deletePartner}
        onCancelPo={() => setPoToDelete(null)}
        onCancelReq={() => setReqToDelete(null)}
        onCancelSupplier={() => setSupplierToDelete(null)}
      />

      {/* MODAL OFICIAL FORMATO DE CALIDAD FCPR01 PROVEEDORES ITK */}
      <Fcpr01SupplierModal
        isOpen={Boolean(selectedSupplierForFcpr01)}
        supplier={selectedSupplierForFcpr01}
        onClose={() => setSelectedSupplierForFcpr01(null)}
        onUpdateSupplier={(id, updates) => updatePartner(id, updates)}
      />
    </div>
  );
};
