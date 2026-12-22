import React, { useState, useEffect } from 'react';
import { subscribeGranularCollection, saveGranularRecord } from '../../../core/services/bloqueB2Repositories';
import { isSupplierTechHomologated } from '../../../core/services/complianceGateService';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { useActiveCurrencies, useModuleCatalog } from '../../../core/services/moduleConfigService';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { PurchaseOrder, Partner, Product, Project, InternalRequisition } from '../../../types';
import type { DueDiligenceRecord } from '../../../types/compliance';
import { subscribeComplianceDueDiligenceShared } from '../../../core/storage/slices/cloudGranularSync';
import { checkThirdPartyCompliance } from '../../../core/services/complianceGateService';
import { formatCOP } from '../../../core/services/trmService';
import { useErp } from '../../../core/storage/erpStore';
import { PoModalSupplierProjectSection } from './PoModalSupplierProjectSection';
import { PoModalCorporateParamsSection } from './PoModalCorporateParamsSection';
import { PoModalItemsAndTaxesSection, PoModalItemRow } from './PoModalItemsAndTaxesSection';
import { PoModalHeader } from './PoModalHeader';
import { PoModalFooter } from './PoModalFooter';
import {
  buildAvailableProjectItemOptions,
  buildFormattedPoItems,
  buildPoItemsFromRequisition,
  getIsoWeekOfYear,
  getPoSignatureRequirement,
  resolvePaymentTermType,
  resolvePoItemCode,
} from './poModalHelpers';

type PoItemRow = PoModalItemRow;

interface Props {
  isOpen: boolean;
  onClose: () => void;
  partners: Partner[];
  projects: Project[];
  products: Product[];
  requisitions: InternalRequisition[];
  existingPurchaseOrders: PurchaseOrder[];
  currentTrm: number;
  initialRequisitionId?: string;
  editingPo?: any;
  onCreatePo: (
    poData: Omit<PurchaseOrder, 'id' | 'orderNumber' | 'status' | 'gmApproved'>,
    options?: { dueDiligenceRecords?: DueDiligenceRecord[] }
  ) => { success: boolean; error?: string; requiresGMApproval?: boolean } | void;
}

export const RegisterPurchaseOrderModal: React.FC<Props> = ({
  isOpen,
  onClose,
  partners,
  projects,
  products,
  requisitions,
  existingPurchaseOrders,
  currentTrm,
  initialRequisitionId,
  editingPo,
  onCreatePo,
}) => {
  const { currentUser, users, employees, purchaseOrders, updatePurchaseOrder, notify, navigateWithContext } = useErp();
  const [dueDiligenceRecords, setDueDiligenceRecords] = useState<DueDiligenceRecord[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeComplianceDueDiligenceShared(setDueDiligenceRecords);
    return () => unsub();
  }, [isOpen]);
  const staffNames = React.useMemo(() => {
    const names = new Set<string>();
    (users || []).forEach((u) => { if (u.name) names.add(u.name); });
    (employees || []).forEach((e) => { if (e.fullName) names.add(e.fullName); });
    return Array.from(names);
  }, [users, employees]);
  const activeCurrencies = useActiveCurrencies();
  const [currency, setCurrency] = useState<string>('COP');
  const [hasIva, setHasIva] = useState<boolean>(true);
  const [ivaRate, setIvaRate] = useState<number>(19);
  const [quoteNumber, setQuoteNumber] = useState('');
  const [incoterm, setIncoterm] = useState('Puesto en obra (DDP)');
  const [supplierContact, setSupplierContact] = useState('');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [retentionAmount, setRetentionAmount] = useState<number>(0);
  const [itemToDeleteId, setItemToDeleteId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('');
  
  // Amarre obligatorio a Proyecto / Centro de Costos
  // Catálogos dinámicos configurables por el usuario
  const paymentTermsOptions = useModuleCatalog('compras', 'paymentTerms');
  const supplierCategoriesOptions = useModuleCatalog('compras', 'supplierCategories');

  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [originReqId, setOriginReqId] = useState<string>('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [estimatedArrivalDate, setEstimatedArrivalDate] = useState('');
  const [discountMode, setDiscountMode] = useState<'amount' | 'percent'>('amount');
  const [retentionMode, setRetentionMode] = useState<'amount' | 'percent'>('amount');
  const [carrierName, setCarrierName] = useState('');
  const [notes, setNotes] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('Calle 31 # 65F - 71 - Belén Malibu');
  // Campos Oficiales de la Matriz Corporativa de Compras (BD COMPRAS)
  const [solpedNumber, setSolpedNumber] = useState('');
  const [requesterName, setRequesterName] = useState(currentUser?.name || '');
  const [paymentTermType, setPaymentTermType] = useState<string>('');
  const [paymentDueDate, setPaymentDueDate] = useState('');
  const [costCategory, setCostCategory] = useState<string>('');
  const [selectedCostItemId, setSelectedCostItemId] = useState<string>('');
  const [selectedItemCode, setSelectedItemCode] = useState<string>('');
  const [costType, setCostType] = useState<'directo' | 'indirecto'>('directo');
  const [isFastTrackEmergency, setIsFastTrackEmergency] = useState(false);

  // Auto-completar desde SOLPED / Requisición
  const handleOriginReqChange = (reqId: string) => {
    setOriginReqId(reqId);
    if (!reqId) return;
    const req = requisitions.find((r) => r.id === reqId);
    if (req) {
      setSolpedNumber(req.reqNumber);
      if (req.requesterName) setRequesterName(req.requesterName);
      if (req.projectId) {
        setSelectedProjectId(req.projectId);
        setIsOfficeExpense(false);
      } else {
        setSelectedProjectId('');
        setIsOfficeExpense(true);
        setOfficeCostCenter((req as any).costCenter || (req as any).department || 'OFICINA-ADMIN');
      }
      if (req.costMatrixItemId) setSelectedCostItemId(req.costMatrixItemId);
      if (req.itemCode) setSelectedItemCode(req.itemCode);
      if (req.category) setCostCategory(req.category);

      // Proveedor sugerido (solo proveedores registrados)
      if (req.suggestedSupplierId && partners.some((p) => p.id === req.suggestedSupplierId)) {
        setSelectedSupplierId(req.suggestedSupplierId);
      } else if (req.suggestedSupplierName) {
        const matched = partners.find(
          (p) => p.name.toLowerCase().includes(req.suggestedSupplierName!.toLowerCase())
        );
        if (matched) {
          setSelectedSupplierId(matched.id);
        } else {
          notify('info', 'Proveedor No Registrado', `El proveedor sugerido "${req.suggestedSupplierName}" debe registrarse y aprobar SAGRILAFT/PTEE antes de emitir la OC.`);
        }
      }

      if ((req as any).requiredDate) {
        setEstimatedArrivalDate((req as any).requiredDate);
      }

      if (req.items && req.items.length > 0) {
        setItems(buildPoItemsFromRequisition(req, products, purchaseOrders, currentTrm));
      }
    }
  };

  // Filas de insumos (inicia limpio; el usuario selecciona el producto o carga una SOLPED)
  const [items, setItems] = useState<PoItemRow[]>([
    {
      id: 'row-1',
      productId: '',
      sku: '',
      name: '',
      unit: 'unid',
      qty: 1,
      unitPriceCOP: 0,
      unitPriceUSD: 0,
      historicalPriceCOP: 0,
    },
  ]);

  useEffect(() => {
    if (isOpen && initialRequisitionId) {
      handleOriginReqChange(initialRequisitionId);
    }
    if (isOpen && editingPo) {
      setSelectedSupplierId(editingPo.supplierId || '');
      setSelectedProjectId(editingPo.projectId || '');
      if (!editingPo.projectId) {
        setIsOfficeExpense(true);
        setOfficeCostCenter(editingPo.projectCode === 'dep-1' ? 'CC-ADM-01' : (editingPo.projectCode || ''));
      } else {
        setIsOfficeExpense(false);
      }
      setCurrency(editingPo.currency || 'COP');
      setPaymentTermType(editingPo.paymentTerms || 'Contado');
      setDeliveryAddress(editingPo.deliveryAddress || 'Calle 31 # 65F - 71 - Belén Malibu');
      setNotes(editingPo.notes || '');
      setHasIva(editingPo.hasIva !== false);
      setIvaRate(editingPo.ivaRate ?? 19);
      setDiscountAmount(editingPo.discountAmount ?? 0);
      setRetentionAmount(editingPo.retentionAmount ?? 0);
      if (Array.isArray(editingPo.items) && editingPo.items.length > 0) {
        setItems(
          editingPo.items.map((it: any, idx: number) => ({
            id: it.id || `edit-row-${idx}-${Date.now()}`,
            productId: it.productId,
            sku: it.sku,
            name: it.name || '',
            unit: it.unit || 'unid',
            qty: Number(it.qty) || 1,
            unitPriceCOP: Number(it.unitPriceCOP) || 0,
            unitPriceUSD: Number(it.unitPriceUSD) || 0,
            projectItemId: it.projectItemId || '',
            projectItemName: it.projectItemName || '',
          }))
        );
      }
    }
  }, [isOpen, initialRequisitionId]);

  const selectedProject = projects.find((p) => p.id === selectedProjectId);
  const selectedSupplier = partners.find((p) => p.id === selectedSupplierId);
  useEffect(() => {
    if (!editingPo && selectedSupplier) {
      if (selectedSupplier.paymentTerms) setPaymentTermType(selectedSupplier.paymentTerms);
      if ((selectedSupplier as any).incoterm) setIncoterm((selectedSupplier as any).incoterm);
      const defaultRetRate = Number((selectedSupplier as any).reteFuentePercent ?? (selectedSupplier as any).retentionRate ?? 2.5);
      setRetentionMode('percent');
      setRetentionAmount(defaultRetRate);
      const contactStr = [selectedSupplier.email, selectedSupplier.phone].filter(Boolean).join(' · ');
      if (contactStr) setSupplierContact(contactStr);
    }
  }, [selectedSupplierId, editingPo, selectedSupplier]);

  const [ddRows, setDdRows] = useState<DueDiligenceRecord[]>([]);
  const [techExceptionModalOpen, setTechExceptionModalOpen] = useState(false);
  const [techExceptionApproved, setTechExceptionApproved] = useState(false);
  const [isOfficeExpense, setIsOfficeExpense] = useState(false);
  const [officeCostCenter, setOfficeCostCenter] = useState('OFICINA-ADMIN');
  const [costCenters, setCostCenters] = useState<any[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const unsubDd = subscribeGranularCollection<DueDiligenceRecord>(
      COLECCIONES_V3.debidaDiligencia,
      (rows) => setDdRows(rows.filter((r: any) => !r.isDeleted))
    );
    const unsubCc = subscribeGranularCollection<any>(
      COLECCIONES_V3.centrosCostos,
      (rows) => setCostCenters(rows.filter((r: any) => !r.isDeleted))
    );
    return () => {
      unsubDd();
      unsubCc();
    };
  }, [isOpen]);

  const supplierComplianceGate = React.useMemo(() => {
    if (!selectedSupplierId) return null;
    const activeDd = ddRows.length > 0 ? ddRows : dueDiligenceRecords;
    let gate = checkThirdPartyCompliance(selectedSupplier?.taxId || selectedSupplierId, activeDd);
    if (!gate.allowed && selectedSupplier?.taxId) {
      const taxGate = checkThirdPartyCompliance(selectedSupplier.taxId, activeDd);
      if (taxGate.allowed) gate = taxGate;
    }
    if (!gate.allowed && selectedSupplier?.name) {
      const byName = activeDd.find(
        (r) => r.status === 'APROBADO' && (r.entityName || '').trim().toLowerCase() === selectedSupplier.name.trim().toLowerCase()
      );
      if (byName) gate = { allowed: true, reason: 'Expediente SAGRILAFT aprobado' };
    }
    return gate;
  }, [selectedSupplierId, selectedSupplier?.taxId, selectedSupplier?.name, ddRows, dueDiligenceRecords]);

  const isProspectSupplier = (selectedSupplier as any)?.homologationStatus === 'PROSPECTO';
  const expiredSupportLabel = React.useMemo(() => {
    const supports = (selectedSupplier as any)?.supports;
    if (!supports) return null;
    const today = new Date().toISOString().slice(0, 10);
    const labels: Record<string, string> = {
      rut: 'RUT',
      camaraComercio: 'Cámara de Comercio',
      certBancaria: 'Certificación Bancaria',
      sgsstIso: 'SG-SST / ISO',
    };
    for (const [k, label] of Object.entries(labels)) {
      const exp = supports[k]?.expiryDate;
      if (exp && exp < today) return `${label} (vencido ${exp})`;
    }
    return null;
  }, [selectedSupplier]);

  const isComplianceBlocked =
    !selectedSupplierId ||
    isProspectSupplier ||
    Boolean(expiredSupportLabel) ||
    (supplierComplianceGate !== null && !supplierComplianceGate.allowed);

  const availableProjectItemOptions = React.useMemo(
    () => buildAvailableProjectItemOptions(selectedProject, supplierCategoriesOptions),
    [selectedProject, supplierCategoriesOptions]
  );

  if (!isOpen) return null;

  const subtotalCOP = items.reduce(
    (acc, it) => acc + (currency === 'COP' ? it.unitPriceCOP * it.qty : it.unitPriceUSD * currentTrm * it.qty),
    0
  );
  const discountCOP =
    discountMode === 'percent'
      ? Math.round(subtotalCOP * (discountAmount / 100))
      : currency === 'COP'
      ? discountAmount
      : discountAmount * currentTrm;
  const subtotalAfterDiscountCOP = Math.max(0, subtotalCOP - discountCOP);
  const retentionCOP =
    retentionMode === 'percent'
      ? Math.round(subtotalAfterDiscountCOP * (retentionAmount / 100))
      : currency === 'COP'
      ? retentionAmount
      : retentionAmount * currentTrm;
  const discountFactor = subtotalCOP > 0 ? subtotalAfterDiscountCOP / subtotalCOP : 1;
  const ivaCOP = hasIva
    ? items.reduce(
        (acc, it) => acc + Math.round(it.unitPriceCOP * it.qty * discountFactor * ((it.ivaRate ?? ivaRate) / 100)),
        0
      )
    : 0;
  const totalAmountCOP = Math.max(0, subtotalAfterDiscountCOP + ivaCOP - retentionCOP);
  const totalAmountUSD = currentTrm > 0 ? totalAmountCOP / currentTrm : 0;

  const projectTotalBudget = selectedProject?.budgetPV || (selectedProject as any)?.budget || 0;
  const projectCurrentExpenses = selectedProject?.actualCostAC || (selectedProject as any)?.expenses || 0;
  const availableBudget = projectTotalBudget - projectCurrentExpenses;
  const newProjectExpenseRatio = projectTotalBudget > 0 ? ((projectCurrentExpenses + totalAmountCOP) / projectTotalBudget) * 100 : 0;
  const isBudgetOverdrawn = projectTotalBudget > 0 && newProjectExpenseRatio > 100;

  const signatureLevel = getPoSignatureRequirement(totalAmountCOP, currency, selectedProject, currentUser?.name);

  // Blindaje Poka-Yoke: Solo proveedor homologado
  const isEffectiveSupplierHomologated = isSupplierTechHomologated(selectedSupplier);

  // Blindaje Poka-Yoke: Canal rápido en obra (hasta $1.500.000 COP)
  const isAboveFastTrackLimit = totalAmountCOP > 1500000;

  // Alerta Cambiaria TRM
  const projectBudgetTrm = 4000;
  const trmDiffPercent = Number((((currentTrm - projectBudgetTrm) / projectBudgetTrm) * 100).toFixed(1));
  const hasExchangeAlert = currency === 'USD' && trmDiffPercent > 5;

  const handleAddItem = () => {
    setItems([
      ...items,
      {
        id: `row-${Date.now()}`,
        productId: '',
        sku: '',
        name: '',
        unit: 'unid',
        qty: 1,
        unitPriceCOP: 0,
        unitPriceUSD: 0,
        historicalPriceCOP: 0,
      },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems(items.filter((it) => it.id !== id));
  };

  const handleUpdateItem = (id: string, field: keyof PoItemRow, value: any) => {
    setItems(
      items.map((it) => {
        if (it.id === id) {
          const updated = { ...it, [field]: value };
          if (field === 'unitPriceCOP') {
            updated.unitPriceUSD = Number((Number(value) / currentTrm).toFixed(2));
          } else if (field === 'unitPriceUSD') {
            updated.unitPriceCOP = Math.round(Number(value) * currentTrm);
          }
          return updated;
        }
        return it;
      })
    );
  };

  const handleSelectProduct = (rowId: string, productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;

    setItems(
      items.map((it) => {
        if (it.id === rowId) {
          return {
            ...it,
            productId: prod.id,
            sku: prod.sku,
            name: prod.name,
            unit: prod.unit || 'unid',
            unitPriceCOP: prod.costPriceCOP || 0,
            unitPriceUSD: Number(((prod.costPriceCOP || 0) / currentTrm).toFixed(2)),
            historicalPriceCOP: prod.costPriceCOP || 0,
          };
        }
        return it;
      })
    );
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();

    // Blindaje 1: Amarre Obligatorio a Centro de Costos (o Gasto General / Oficina)
    if (!isOfficeExpense && (!selectedProjectId || !selectedProject)) {
      notify('urgent', 'Contención Presupuestal', 'Es obligatorio seleccionar el Proyecto / Centro de Costos.');
      return;
    }
    if (isOfficeExpense) {
      const matchedCc = costCenters.find((c) => c.code === officeCostCenter || c.name === officeCostCenter);
      const poCharge = matchedCc?.budgetBase === 'total_iva' ? totalAmountCOP : subtotalAfterDiscountCOP;
      if (matchedCc && matchedCc.monthlyBudget > 0 && (matchedCc.executedAmount || 0) + poCharge > matchedCc.monthlyBudget) {
        if (matchedCc.controlRule === 'bloqueo_estricto') {
          notify('urgent', 'Bloqueo Presupuestal', `La OC (${formatCOP(poCharge)}) supera el saldo disponible del Centro de Costos ${matchedCc.code}.`);
          return;
        }
        if (matchedCc.controlRule === 'bloqueo_excepcion') {
          const canOverride = currentUser?.role === 'gerente_general' || currentUser?.role === 'admin_sistemas';
          if (!canOverride) {
            notify('urgent', 'Bloqueo Presupuestal', 'Requiere autorización extraordinaria de Gerencia General.');
            return;
          }
          notify('warning', 'Excepción de Gerencia', `La OC supera el presupuesto de ${matchedCc.code}, autorizada por rol gerencial.`);
        } else {
          notify('warning', 'Alerta Presupuestal', `La OC supera el presupuesto del Centro de Costos ${matchedCc.code}.`);
        }
      }
    }

    // Blindaje 1B: Proveedor registrado y Compuerta SAGRILAFT/PTEE
    if (!selectedSupplierId || !selectedSupplier) {
      notify('urgent', 'Proveedor Requerido', 'Debes seleccionar un proveedor registrado y homologado.');
      return;
    }
    if (!supplierComplianceGate?.allowed) {
      notify('urgent', 'Bloqueo SAGRILAFT/PTEE', supplierComplianceGate?.reason || 'El proveedor no tiene Debida Diligencia aprobada y vigente.');
      return;
    }

    if (items.length === 0 || items.some((it) => !it.name.trim() || it.qty <= 0 || (currency === 'COP' ? it.unitPriceCOP <= 0 : it.unitPriceUSD <= 0))) {
      notify('urgent', 'Faltan datos en la OC', 'Verifica que cada línea tenga descripción, cantidad > 0 y precio unitario > 0.');
      return;
    }
    if (totalAmountCOP <= 0) {
      notify('urgent', 'Total inválido', 'El Total Oficial de la Orden de Compra debe ser mayor a $ 0.');
      return;
    }

    // Blindaje 2: Bloqueo de Requisición Duplicada
    if (originReqId) {
      const existingPoForReq = existingPurchaseOrders.find(
        (po) => po.originRequisitionId === originReqId
      );
      if (existingPoForReq) {
        notify('urgent', 'Orden Duplicada Bloqueada', `Ya existe la orden ${existingPoForReq.orderNumber} vinculada a la requisición seleccionada.`);
        return;
      }
    }

    // Blindaje 3: Tope Presupuestal en Vivo (>100% exige Orden de Cambio)
    if (isBudgetOverdrawn) {
      notify('urgent', 'Tope Presupuestal', `La compra de ${formatCOP(totalAmountCOP)} supera el presupuesto del proyecto (${selectedProject?.code}). Se requiere Orden de Cambio aprobada.`);
      return;
    }

    // Blindaje 4: Detector de Error de Dedo (>25% de desviación de precio)
    for (const it of items) {
      if (it.historicalPriceCOP && it.historicalPriceCOP > 0) {
        const deviation = Math.abs(it.unitPriceCOP - it.historicalPriceCOP) / it.historicalPriceCOP;
        if (deviation > 0.25 && !it.priceConfirmedByPrompt) {
          const percentText = Math.round(deviation * 100);
          const confirmPrice = window.confirm(
            `Detector de Anomalía de Precio:\nEl precio de "${it.name}" (${formatCOP(it.unitPriceCOP)}) difiere un ${percentText}% del promedio histórico (${formatCOP(it.historicalPriceCOP)}).\n\n¿Confirmas que el valor ingresado es correcto y no tiene un error de digitación?`
          );
          if (!confirmPrice) return;
        }
      }
    }

    // Blindaje 5: Homologación estricta para compras no rápidas o repuestos críticos
    const hasCriticalSpare = items.some((it) => it.sku.toLowerCase().includes('rop') || it.sku.toLowerCase().includes('fatzer'));
    if ((isAboveFastTrackLimit || hasCriticalSpare) && !isEffectiveSupplierHomologated && !isFastTrackEmergency && !techExceptionApproved) {
      setTechExceptionModalOpen(true);
      return;
    }

    const supplierName = selectedSupplier.name;
    const supplierId = selectedSupplier.id;

    const req = requisitions.find((r) => r.id === originReqId);
    const formattedItems = buildFormattedPoItems(items, req, selectedItemCode, selectedCostItemId);

    if (totalAmountCOP <= 0 && totalAmountUSD <= 0) {
      notify('urgent', 'Precio Unitario Requerido', 'Debes ingresar un precio unitario mayor a 0 antes de emitir o guardar la Orden de Compra.');
      return;
    }

    if (editingPo) {
      try {
        const roundedTotalCOP = Math.round(totalAmountCOP);
        const prevTotalCOP = Math.round(editingPo.totalAmountCOP || 0);
        const selectedCostCenter = isOfficeExpense
          ? costCenters.find((c) => c.code === officeCostCenter || c.name === officeCostCenter || c.id === officeCostCenter)
          : undefined;
        const cleanEditPayload = JSON.parse(
          JSON.stringify({
            supplierId: selectedSupplier?.id || editingPo.supplierId,
            supplierName: selectedSupplier?.name || editingPo.supplierName,
            projectId: isOfficeExpense ? '' : (selectedProject?.id || editingPo.projectId || ''),
            projectCode: isOfficeExpense
              ? (selectedCostCenter?.code || officeCostCenter || editingPo.projectCode || 'OFICINA-ADMIN')
              : (selectedProject?.code || editingPo.projectCode || ''),
            projectName: isOfficeExpense
              ? (selectedCostCenter?.name || officeCostCenter || '')
              : (selectedProject?.name || editingPo.projectName || ''),
            ...(isOfficeExpense && selectedCostCenter ? { costCenterId: selectedCostCenter.id } : {}),
            currency: currency as any,
            paymentTerms: paymentTermType,
            notes,
            ...(deliveryAddress.trim() ? { deliveryAddress: deliveryAddress.trim() } : {}),
            hasIva,
            ivaRate: hasIva ? ivaRate : 0,
            discountAmount: Math.round(discountCOP),
            retentionAmount: Math.round(retentionCOP),
            items: items.map((it) => ({
              ...it,
              subtotalCOP: Math.round(it.unitPriceCOP * it.qty),
              subtotalUSD: Number((it.unitPriceUSD * it.qty).toFixed(2)),
            })),
            totalAmountCOP: roundedTotalCOP,
            totalAmountUSD: Math.round(totalAmountUSD),
            ...(roundedTotalCOP > prevTotalCOP ? { status: 'pending_gm_approval', gmApproved: false } : {}),
          })
        );
        updatePurchaseOrder(editingPo.id, cleanEditPayload);
        notify('success', 'Orden de Compra Actualizada', `La orden ${editingPo.orderNumber || editingPo.id} ha sido actualizada.`);
        onClose();
      } catch (err: any) {
        console.error('[OC-EDIT-ERROR]', err);
        notify('urgent', 'Error al actualizar OC', err?.message || 'No se pudieron guardar los cambios de la orden.');
      }
      return;
    }

    try {
      const selectedCostCenter = isOfficeExpense
        ? costCenters.find((c) => c.code === officeCostCenter || c.name === officeCostCenter || c.id === officeCostCenter)
        : undefined;
      const createResult = onCreatePo({
      supplierId,
      supplierName,
      supplierHomologated: isEffectiveSupplierHomologated,
      projectId: isOfficeExpense ? '' : (selectedProject?.id || ''),
      projectCode: isOfficeExpense ? (selectedCostCenter?.code || officeCostCenter || 'OFICINA-ADMIN') : (selectedProject?.code || ''),
      ...(isOfficeExpense && selectedCostCenter ? { costCenterId: selectedCostCenter.id } : {}) as any,
      date,
      currency: currency as any,
      totalAmountUSD: Math.round(totalAmountUSD),
      totalAmountCOP: Math.round(totalAmountCOP),
      originRequisitionId: originReqId || '',
      qualityCertificateRequired: hasCriticalSpare,
      qualityCertificateAttached: false,
      physicalReceiptDone: false,
      technicalQualityInspectionDone: false,
      carrierName,
      estimatedArrivalDate: estimatedArrivalDate || '',
      notes,
      ...(deliveryAddress.trim() ? { deliveryAddress: deliveryAddress.trim() } : {}),
      ...({
        hasIva,
        ivaRate: hasIva ? ivaRate : 0,
        discountAmount: Math.round(discountCOP),
        retentionAmount: Math.round(retentionCOP),
      } as any),
      isFastTrackEmergency: false,
      budgetProjectTrm: projectBudgetTrm,
      currentTrmAtOrder: currentTrm,
      exchangeRateAlert: hasExchangeAlert,
      exchangeRateOvercostPercent: hasExchangeAlert ? trmDiffPercent : 0,
      paymentStatus: 'pending',
      threeWayMatchStatus: 'pending',
      items: formattedItems,
      // Matriz Corporativa BD COMPRAS e Imputación Contable
      solpedNumber: solpedNumber.trim() || '',
      requesterName: requesterName.trim() || '',
      supplierTaxId: selectedSupplier.taxId || '',
      paymentTerms: selectedSupplier.paymentTerms || '',
      paymentTermType: resolvePaymentTermType(paymentTermType),
      paymentDueDate: paymentDueDate || '',
      costCategory,
      costMatrixItemId: selectedCostItemId || '',
      costType,
      itemCode: resolvePoItemCode(selectedItemCode, selectedCostItemId, selectedProject, req),
        deliveryStatus: 'pendiente',
        weekOfYear: getIsoWeekOfYear(date),
      }, { dueDiligenceRecords: ddRows.length > 0 ? ddRows : dueDiligenceRecords }) as any;

      if (createResult && createResult.success === false) {
        return;
      }

      if (isOfficeExpense) {
        const matchedCc = costCenters.find((c) => c.code === officeCostCenter || c.name === officeCostCenter);
        if (matchedCc) {
          const poCharge = matchedCc.budgetBase === 'total_iva' ? totalAmountCOP : subtotalAfterDiscountCOP;
          void saveGranularRecord(
            COLECCIONES_V3.centrosCostos,
            JSON.parse(JSON.stringify({ ...matchedCc, executedAmount: (matchedCc.executedAmount || 0) + poCharge })),
            'Sistema',
            'cost_center_po_executed'
          );
        }
      }
      notify('success', 'Orden de Compra Emitida', `La Orden de Compra para ${supplierName} ha sido registrada.`);
      onClose();
    } catch (err: any) {
      console.error('[OC-SUBMIT-ERROR]', err);
      notify('urgent', 'Error al emitir OC', err?.message || 'Ocurrió un error inesperado al guardar la Orden de Compra.');
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="w-[98vw] max-w-[1600px] max-h-[96vh] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        
        <PoModalHeader
          editingPo={editingPo}
          signatureLevel={signatureLevel}
          hasExchangeAlert={hasExchangeAlert}
          trmDiffPercent={trmDiffPercent}
          currentTrm={currentTrm}
          onClose={onClose}
        />

        {/* FORMULARIO BLINDADO CON SCROLL */}
        <form data-po-form="true" noValidate onSubmit={handleSubmit} onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'TEXTAREA') e.preventDefault(); }} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs">
          
          {/* SECCIÓN 1: PROVEEDOR Y CENTRO DE COSTOS */}
          <PoModalSupplierProjectSection
            partners={partners}
            projects={projects}
            selectedSupplierId={selectedSupplierId}
            setSelectedSupplierId={setSelectedSupplierId}
            selectedSupplier={selectedSupplier}
            supplierComplianceGate={supplierComplianceGate}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            selectedProject={selectedProject}
            availableBudget={availableBudget}
            totalAmountCOP={totalAmountCOP}
            newProjectExpenseRatio={newProjectExpenseRatio}
            isBudgetOverdrawn={isBudgetOverdrawn}
            onNavigateToCompliance={() => {
              navigateWithContext('cumplimiento', 'open_due_diligence', {
                counterpartyType: 'supplier',
                entityId: selectedSupplier?.id,
                entityName: selectedSupplier?.name,
                entityDocument: selectedSupplier?.taxId,
              });
              onClose();
            }}
            isOfficeExpense={isOfficeExpense}
            setIsOfficeExpense={setIsOfficeExpense}
            officeCostCenter={officeCostCenter}
            setOfficeCostCenter={setOfficeCostCenter}
          />

          {/* SECCIÓN 2: PARÁMETROS GENERALES Y CORPORATIVOS */}
          <PoModalCorporateParamsSection
            currency={currency}
            setCurrency={setCurrency}
            activeCurrencies={activeCurrencies}
            date={date}
            setDate={setDate}
            estimatedArrivalDate={estimatedArrivalDate}
            setEstimatedArrivalDate={setEstimatedArrivalDate}
            originReqId={originReqId}
            onOriginReqChange={handleOriginReqChange}
            requisitions={requisitions}
            solpedNumber={solpedNumber}
            setSolpedNumber={setSolpedNumber}
            requesterName={requesterName}
            setRequesterName={setRequesterName}
            staffNames={staffNames}
            selectedProject={selectedProject}
            availableProjectItemOptions={availableProjectItemOptions}
            selectedItemCode={selectedItemCode}
            setSelectedItemCode={setSelectedItemCode}
            selectedCostItemId={selectedCostItemId}
            setSelectedCostItemId={setSelectedCostItemId}
            costCategory={costCategory}
            setCostCategory={setCostCategory}
            costType={costType}
            setCostType={setCostType}
            paymentTermType={paymentTermType}
            setPaymentTermType={setPaymentTermType}
            paymentTermsOptions={paymentTermsOptions}
            deliveryAddress={deliveryAddress}
            setDeliveryAddress={setDeliveryAddress}
            quoteNumber={quoteNumber}
            setQuoteNumber={setQuoteNumber}
            incoterm={incoterm}
            setIncoterm={setIncoterm}
            supplierContact={supplierContact}
            setSupplierContact={setSupplierContact}
            isOfficeExpense={isOfficeExpense}
          />

          {/* SECCIÓN 3: ÍTEMS, IVA Y OBSERVACIONES */}
          <PoModalItemsAndTaxesSection
            items={items}
            products={products}
            currency={currency}
            onAddItem={handleAddItem}
            onUpdateItem={handleUpdateItem}
            onSelectProduct={handleSelectProduct}
            onRequestDeleteItem={(id) => setItemToDeleteId(id)}
            hasIva={hasIva}
            setHasIva={setHasIva}
            ivaRate={ivaRate}
            setIvaRate={setIvaRate}
            discountAmount={discountAmount}
            setDiscountAmount={setDiscountAmount}
            discountMode={discountMode}
            setDiscountMode={setDiscountMode}
            discountCOP={discountCOP}
            retentionAmount={retentionAmount}
            setRetentionAmount={setRetentionAmount}
            retentionMode={retentionMode}
            setRetentionMode={setRetentionMode}
            retentionCOP={retentionCOP}
            notes={notes}
            setNotes={setNotes}
          />

          <PoModalFooter
            subtotalCOP={subtotalCOP}
            ivaCOP={ivaCOP}
            ivaRate={ivaRate}
            hasIva={hasIva}
            discountCOP={discountCOP}
            retentionCOP={retentionCOP}
            totalAmountCOP={totalAmountCOP}
            totalAmountUSD={totalAmountUSD}
            signatureLevel={(() => {
              const cc = isOfficeExpense
                ? costCenters.find((c) => c.code === officeCostCenter || c.name === officeCostCenter)
                : null;
              return cc && cc.maxApprovalAmount > 0 && totalAmountCOP > cc.maxApprovalAmount
                ? { ...signatureLevel, level: 'Gerencia General (Supera Tope de Área)' }
                : signatureLevel;
            })()}
            editingPo={editingPo}
            isComplianceBlocked={isComplianceBlocked}
            trmRate={currentTrm}
            currency={currency}
            isOverBudget={availableBudget > 0 && totalAmountCOP > availableBudget}
            onClose={onClose}
            onConfirmSubmit={() => handleSubmit()}
          />

        </form>

      </div>
      <ConfirmDeleteModal
        isOpen={!!itemToDeleteId}
        onClose={() => setItemToDeleteId(null)}
        onConfirm={() => {
          if (itemToDeleteId) {
            handleRemoveItem(itemToDeleteId);
            setItemToDeleteId(null);
          }
        }}
        title="¿Eliminar ítem de la Orden de Compra?"
        description="Esta acción retirará el ítem seleccionado de la Orden de Compra actual."
        confirmText="Eliminar Ítem"
        requireConfirmWord={true}
      />

      {techExceptionModalOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#161920] text-[#F8FAFC] rounded-2xl p-6 shadow-2xl space-y-4">
            <h4 className="text-sm font-bold text-amber-300">Advertencia de Homologación Técnica</h4>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              Este proveedor no está homologado técnicamente para repuestos críticos o compras mayores a $1.500.000 COP.
              ¿Deseas tramitar la orden bajo excepción de Gerencia Técnica?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTechExceptionModalOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#94A3B8] hover:text-white text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  setTechExceptionApproved(true);
                  setTechExceptionModalOpen(false);
                  setTimeout(() => {
                    const formEl = document.querySelector('form[data-po-form="true"]') as HTMLFormElement | null;
                    formEl?.requestSubmit();
                  }, 0);
                }}
                className="px-4 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 text-white text-xs font-bold cursor-pointer"
              >
                Autorizar Excepción Técnica
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
