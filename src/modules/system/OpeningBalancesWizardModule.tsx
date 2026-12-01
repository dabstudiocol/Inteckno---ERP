import React, { useEffect, useMemo, useState } from 'react';
import {
  Database,
  Hash,
  Package,
  FolderKanban,
  Users,
  Wallet,
  Scale,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  Save,
  Plus,
  ShieldCheck,
  Calendar,
  Trash2,
  RefreshCw,
  HardDriveDownload,
  Play,
} from 'lucide-react';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import {
  createCloudAdminBackup,
  runSchemaMigrationV2,
  type SchemaMigrationV2Result,
} from '../../core/services/backupService';
import { getFirebaseDb } from '../../core/services/firebaseClient';
import { doc, deleteDoc, collection, getDoc, getDocs } from 'firebase/firestore';
import { markEntityAsDeletedPermanent } from '../../core/services/firestoreSyncService';
import { useErp } from '../../core/storage/erpStore';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { formatCOP, getStoredTRM, isUsingFallbackTRM } from '../../core/services/trmService';
import {
  CounterDefinition,
  loadInitialCounters,
  saveInitialCountersBatch,
  loadOpeningBalancesCutoffMetadata,
  applyInitialStockOpening,
  buildHistoricalProjectUpdate,
  applyEmployeeOpeningBalances,
  createOpeningAccountReceivableCxC,
  createOpeningAccountPayableCxP,
  applyEquipmentCalibrationOpening,
} from '../../core/services/openingBalancesService';

type WizardTab =
  | 'consecutivos'
  | 'inventario'
  | 'proyectos'
  | 'rrhh'
  | 'cartera'
  | 'calibracion'
  | 'purga-legacy';

export const OpeningBalancesWizardModule: React.FC = () => {
  const {
    currentUser,
    products,
    projects,
    employees,
    partners,
    milestones,
    purchaseOrders,
    equipment,
    updateProduct,
    createProduct,
    updateProject,
    updateEmployee,
    upsertEquipment,
    upsertPurchaseOrderRecord,
    upsertMilestoneRecord,
    navigateWithContext,
    notify,
  } = useErp();

  const [activeTab, setActiveTab] = useState<WizardTab>('consecutivos');
  const [globalCutoffDate, setGlobalCutoffDate] = useState<string>(
    () => new Date().toISOString().split('T')[0]
  );
  const [lastMeta, setLastMeta] = useState<{
    cutoffDate?: string;
    lastUpdatedAt?: string;
    updatedByName?: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // 1. Estado Consecutivos
  const [counters, setCounters] = useState<CounterDefinition[]>([]);
  const [loadingCounters, setLoadingCounters] = useState(true);

  // 2. Estado Inventario Inicial
  const [selectedProductId, setSelectedProductId] = useState('');
  const [invMode, setInvMode] = useState<'existing' | 'new'>('existing');
  const [invNewSku, setInvNewSku] = useState('');
  const [invNewName, setInvNewName] = useState('');
  const [invNewCategory, setInvNewCategory] = useState('');
  const [invNewUnit, setInvNewUnit] = useState('unid');
  const [invStockQty, setInvStockQty] = useState<number>(0);
  const [invAvgCostCOP, setInvAvgCostCOP] = useState<number>(0);
  const [invWarehouse, setInvWarehouse] = useState('');
  const [invShelf, setInvShelf] = useState('');

  // 3. Estado Proyectos Históricos
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [projCostCOP, setProjCostCOP] = useState<number>(0);
  const [projCommittedCOP, setProjCommittedCOP] = useState<number>(0);
  const [projItemCode, setProjItemCode] = useState('');
  const [projNotes, setProjNotes] = useState('');

  // 4. Estado RRHH Vacaciones & Dotación/EPP
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [vacDaysAvailable, setVacDaysAvailable] = useState<number>(0);
  const [vacDaysTaken, setVacDaysTaken] = useState<number>(0);
  const [lastDotationDate, setLastDotationDate] = useState('');
  const [lastEppDate, setLastEppDate] = useState('');

  // 5. Estado Cartera (CxC y CxP)
  const [carteraSubMode, setCarteraSubMode] = useState<'cxc' | 'cxp'>('cxc');
  const [cxcProjectId, setCxcProjectId] = useState('');
  const [cxcClientName, setCxcClientName] = useState('');
  const [cxcClientNit, setCxcClientNit] = useState('');
  const [cxcInvoiceNumber, setCxcInvoiceNumber] = useState('');
  const [cxcConcept, setCxcConcept] = useState('');
  const [cxcAmountCOP, setCxcAmountCOP] = useState<number>(0);
  const [cxcDueDate, setCxcDueDate] = useState('');

  const [cxpPartnerId, setCxpPartnerId] = useState('');
  const [cxpSupplierName, setCxpSupplierName] = useState('');
  const [cxpInvoiceNumber, setCxpInvoiceNumber] = useState('');
  const [cxpOrderNumber, setCxpOrderNumber] = useState('');
  const [cxpCurrency, setCxpCurrency] = useState<'COP' | 'USD'>('COP');
  const [cxpAmountOriginal, setCxpAmountOriginal] = useState<number>(0);
  const [cxpDueDate, setCxpDueDate] = useState('');
  const [cxpProjectId, setCxpProjectId] = useState('');
  const [cxpNotes, setCxpNotes] = useState('');

  // 6. Estado Calibraciones Metrológicas
  const [eqMode, setEqMode] = useState<'existing' | 'new'>('existing');
  const [selectedEqId, setSelectedEqId] = useState('');
  const [newEqCode, setNewEqCode] = useState('');
  const [newEqName, setNewEqName] = useState('');
  const [newEqSerial, setNewEqSerial] = useState('');
  const [newEqType, setNewEqType] = useState<'magnetografo' | 'ultrasonido' | 'dinamometro' | 'estacion_total' | 'herramienta_especial'>('dinamometro');
  const [eqLastCalibDate, setEqLastCalibDate] = useState('');
  const [eqNextDueDate, setEqNextDueDate] = useState('');
  const [eqCertNumber, setEqCertNumber] = useState('');

  useEffect(() => {
    setLoadingCounters(true);
    Promise.all([loadInitialCounters(), loadOpeningBalancesCutoffMetadata()])
      .then(([cnts, meta]) => {
        setCounters(cnts);
        if (meta) {
          setLastMeta(meta);
          if (meta.cutoffDate) setGlobalCutoffDate(meta.cutoffDate);
        }
      })
      .finally(() => setLoadingCounters(false));
  }, []);

  const currentTrm = getStoredTRM();
  const usingFallbackTrm = isUsingFallbackTRM();

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId || p.sku === selectedProductId) || null,
    [products, selectedProductId]
  );

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId || p.code === selectedProjectId) || null,
    [projects, selectedProjectId]
  );

  const selectedEmployee = useMemo(
    () => employees.find((e) => e.id === selectedEmployeeId) || null,
    [employees, selectedEmployeeId]
  );

  const selectedEquipment = useMemo(
    () => equipment.find((e) => e.id === selectedEqId) || null,
    [equipment, selectedEqId]
  );

  // Arrastre relacional al seleccionar SKU existente
  const handleSelectProduct = (val: string) => {
    setSelectedProductId(val);
    const match = products.find((p) => p.id === val || p.sku === val);
    if (match) {
      setInvStockQty(match.realStock || 0);
      setInvAvgCostCOP(match.costPriceCOP || 0);
      setInvWarehouse(match.locationName || '');
      setInvShelf(match.shelf || '');
    }
  };

  // Arrastre relacional al seleccionar Proyecto existente
  const handleSelectProject = (val: string) => {
    setSelectedProjectId(val);
    const prj = projects.find((p) => p.id === val || p.code === val);
    if (prj) {
      const opening = ((prj.costMatrix || []) as any[]).find((r) => r.id === `cost-opening-${prj.id}`);
      if (opening) {
        setProjCostCOP(Number(opening.actualTotal) || 0);
        setProjCommittedCOP(Number(opening.committedTotal) || 0);
        setProjItemCode(opening.itemCode || '');
      }
    }
  };

  // Arrastre relacional al seleccionar Empleado existente
  const handleSelectEmployee = (val: string) => {
    setSelectedEmployeeId(val);
    const emp = employees.find((e) => e.id === val);
    if (emp) {
      setVacDaysAvailable(emp.vacationDaysAvailable || 0);
      setVacDaysTaken(emp.vacationDaysTaken || 0);
      setLastDotationDate(emp.lastDotationDeliveryDate || '');
      setLastEppDate(emp.lastEppDeliveryDate || '');
    }
  };

  // Arrastre relacional al seleccionar Instrumento existente
  const handleSelectEquipment = (val: string) => {
    setSelectedEqId(val);
    const eq = equipment.find((e) => e.id === val);
    if (eq) {
      setEqLastCalibDate(eq.calibrationDate || '');
      setEqNextDueDate(eq.calibrationExpiry || eq.nextDueDate || '');
      setEqCertNumber(eq.calibrationCertNumber || '');
    }
  };

  const handleSaveCounters = async () => {
    setIsSaving(true);
    try {
      const res = await saveInitialCountersBatch({
        counters,
        actorId: currentUser.id,
        actorName: currentUser.name,
      });
      if (res.success) {
        notify('success', 'Consecutivos Guardados', 'La numeración base quedó sincronizada en `counters/` de Firestore.');
      } else {
        notify('urgent', 'Error', res.error || 'No se pudieron guardar los consecutivos.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveInventoryOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      let targetProduct = selectedProduct;
      if (invMode === 'new') {
        if (!invNewSku.trim() || !invNewName.trim()) {
          notify('warning', 'Datos Incompletos', 'SKU y descripción del artículo son obligatorios.');
          return;
        }
        const newProd = {
          id: `PROD-${Date.now()}`,
          sku: invNewSku.trim().toUpperCase(),
          name: invNewName.trim(),
          category: invNewCategory.trim() || 'Repuestos y Suministros',
          unit: invNewUnit.trim() || 'unid',
          costPriceCOP: Math.max(0, invAvgCostCOP),
          costPriceUSD: currentTrm > 0 ? Number((invAvgCostCOP / currentTrm).toFixed(2)) : 0,
          realStock: 0,
          reservedStock: 0,
          availableStock: 0,
          minStock: 1,
          isCriticalSpare: false,
          isHomologatedITK: true,
          locationName: invWarehouse.trim() || 'Bodega Principal',
          shelf: invShelf.trim() || 'N/A',
        };
        createProduct(newProd);
        targetProduct = newProd;
      }

      if (!targetProduct) {
        notify('warning', 'Selecciona un Artículo', 'Debes seleccionar un SKU existente o crear uno nuevo.');
        return;
      }

      const res = await applyInitialStockOpening({
        product: targetProduct,
        newStock: invStockQty,
        newAvgCostCOP: invAvgCostCOP,
        warehouseName: invWarehouse,
        shelf: invShelf,
        cutoffDate: globalCutoffDate,
        actorId: currentUser.id,
        actorName: currentUser.name,
      });

      if (res.success && res.updatedProduct) {
        updateProduct(res.updatedProduct.id, res.updatedProduct);
        notify('success', 'Saldo Inicial de Stock Registrado', `${res.updatedProduct.sku}: ${res.updatedProduct.realStock} ${res.updatedProduct.unit} a ${formatCOP(res.updatedProduct.costPriceCOP)} con asiento Kardex.`);
        setSelectedProductId('');
        setInvNewSku('');
        setInvNewName('');
        setInvNewCategory('');
        setInvStockQty(0);
        setInvAvgCostCOP(0);
        setInvWarehouse('');
        setInvShelf('');
      } else {
        notify('urgent', 'Error de Inventario', res.error || 'No se pudo registrar el saldo inicial.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProjectHistorical = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) {
      notify('warning', 'Proyecto Requerido', 'Selecciona un proyecto real en ejecución.');
      return;
    }
    setIsSaving(true);
    try {
      const updates = await buildHistoricalProjectUpdate({
        project: selectedProject,
        cutoffDate: globalCutoffDate,
        historicalCostCOP: projCostCOP,
        historicalCommittedCOP: projCommittedCOP,
        itemCode: projItemCode,
        notes: projNotes,
        actorId: currentUser.id,
        actorName: currentUser.name,
      });
      updateProject(selectedProject.id, updates);
      notify('success', 'Costo Histórico Cargado', `${selectedProject.code} actualizado con respaldo previo en Firestore.`);
      setSelectedProjectId('');
      setProjCostCOP(0);
      setProjCommittedCOP(0);
      setProjItemCode('');
      setProjNotes('');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveEmployeeOpening = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) {
      notify('warning', 'Colaborador Requerido', 'Selecciona un colaborador registrado en Talento Humano.');
      return;
    }
    setIsSaving(true);
    try {
      const res = await applyEmployeeOpeningBalances({
        employee: selectedEmployee,
        cutoffDate: globalCutoffDate,
        vacationDaysAvailable: vacDaysAvailable,
        vacationDaysTaken: vacDaysTaken,
        lastDotationDeliveryDate: lastDotationDate,
        lastEppDeliveryDate: lastEppDate,
        actorId: currentUser.id,
        actorName: currentUser.name,
      });
      if (res.success && res.updatedEmployee) {
        updateEmployee(selectedEmployee.id, res.updatedEmployee);
        notify('success', 'Saldo RRHH Guardado', `${selectedEmployee.name}: ${vacDaysAvailable} días disponibles al ${globalCutoffDate}.`);
        setSelectedEmployeeId('');
        setVacDaysAvailable(0);
        setVacDaysTaken(0);
        setLastDotationDate('');
        setLastEppDate('');
      } else {
        notify('urgent', 'Error', res.error || 'No se pudo actualizar el colaborador.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCxC = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const prj = projects.find((p) => p.id === cxcProjectId);
      const res = await createOpeningAccountReceivableCxC({
        project: prj,
        clientName: cxcClientName,
        clientNit: cxcClientNit,
        invoiceNumber: cxcInvoiceNumber,
        concept: cxcConcept,
        amountCOP: cxcAmountCOP,
        dueDate: cxcDueDate || globalCutoffDate,
        cutoffDate: globalCutoffDate,
        actorId: currentUser.id,
        actorName: currentUser.name,
      });
      if (res.success && res.milestone) {
        upsertMilestoneRecord(res.milestone);
        notify('success', 'Factura CxC Inicial Registrada', `${res.milestone.invoiceNumber} por ${formatCOP(res.milestone.amountCOP)} reflejada en Facturación.`);
        setCxcProjectId('');
        setCxcClientName('');
        setCxcClientNit('');
        setCxcInvoiceNumber('');
        setCxcConcept('');
        setCxcAmountCOP(0);
        setCxcDueDate('');
      } else {
        notify('urgent', 'Validación CxC', res.error || 'Verifica los datos obligatorios.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCxP = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const partner = partners.find((p) => p.id === cxpPartnerId);
      const prj = projects.find((p) => p.id === cxpProjectId);
      const res = await createOpeningAccountPayableCxP({
        partner,
        supplierName: partner?.name || cxpSupplierName,
        invoiceNumber: cxpInvoiceNumber,
        orderNumber: cxpOrderNumber,
        currency: cxpCurrency,
        amountOriginal: cxpAmountOriginal,
        dueDate: cxpDueDate || globalCutoffDate,
        cutoffDate: globalCutoffDate,
        project: prj,
        notes: cxpNotes,
        actorId: currentUser.id,
        actorName: currentUser.name,
      });
      if (res.success && res.purchaseOrder) {
        upsertPurchaseOrderRecord(res.purchaseOrder);
        notify('success', 'Obligación CxP Inicial Registrada', `${res.purchaseOrder.fiscalInvoiceNumber} (${formatCOP(res.purchaseOrder.totalAmountCOP)}) reflejada en Compras/CxP.`);
        setCxpPartnerId('');
        setCxpSupplierName('');
        setCxpInvoiceNumber('');
        setCxpOrderNumber('');
        setCxpAmountOriginal(0);
        setCxpDueDate('');
        setCxpProjectId('');
        setCxpNotes('');
      } else {
        notify('urgent', 'Validación CxP', res.error || 'Verifica los datos obligatorios.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveCalibration = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      let targetEq = selectedEquipment;
      if (eqMode === 'new') {
        if (!newEqCode.trim() || !newEqName.trim() || !newEqSerial.trim()) {
          notify('warning', 'Instrumento Incompleto', 'Código, nombre y número de serie son obligatorios.');
          return;
        }
        targetEq = {
          id: `EQ-${Date.now()}`,
          code: newEqCode.trim().toUpperCase(),
          name: newEqName.trim(),
          serialNumber: newEqSerial.trim(),
          type: newEqType,
          calibrationDate: eqLastCalibDate,
          calibrationExpiry: eqNextDueDate,
          isCalibrated: false,
          calibrationCertNumber: eqCertNumber.trim(),
          status: 'pendiente_verificacion_metrologica',
        };
      }

      if (!targetEq) {
        notify('warning', 'Instrumento Requerido', 'Selecciona un equipo o registra uno nuevo.');
        return;
      }

      const res = await applyEquipmentCalibrationOpening({
        equipment: targetEq,
        lastCalibrationDate: eqLastCalibDate,
        calibrationExpiry: eqNextDueDate,
        calibrationCertNumber: eqCertNumber,
        actorId: currentUser.id,
        actorName: currentUser.name,
      });
      if (res.success && res.updatedEquipment) {
        upsertEquipment(res.updatedEquipment);
        notify(
          res.updatedEquipment.isCalibrated ? 'success' : 'warning',
          'Historial Metrológico Guardado',
          `${res.updatedEquipment.code} (${res.updatedEquipment.calibrationCertNumber}): ${res.updatedEquipment.isCalibrated ? 'Vigente' : 'Vencido → Cuarentena'}.`
        );
        setSelectedEqId('');
        setNewEqCode('');
        setNewEqName('');
        setNewEqSerial('');
        setEqLastCalibDate('');
        setEqNextDueDate('');
        setEqCertNumber('');
      } else {
        notify('urgent', 'Validación Metrológica', res.error || 'No se pudo guardar.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  // 7. Purga de Colecciones Legacy
  const [purgeTarget, setPurgeTarget] = useState<'usr99' | 'legacy_post_migration' | null>(null);
  const [isPurging, setIsPurging] = useState(false);
  const [usr99Clean, setUsr99Clean] = useState<boolean | null>(null);
  const [legacyClean, setLegacyClean] = useState<boolean | null>(null);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;
    let active = true;
    (async () => {
      try {
        const usrSnap = await getDoc(doc(db, 'users', 'USR-99')).catch(() => null);
        if (active) setUsr99Clean(!usrSnap || !usrSnap.exists());

        const sampleLegacy = ['stc_projects', 'clients', 'inventory', 'erp_inventory', 'erp_sync', 'costMatrices'];
        const checks = await Promise.all(sampleLegacy.map((col) => getDocs(collection(db, col)).catch(() => null)));
        const hasPending = checks.some((s) => s && !s.empty);
        if (active) setLegacyClean(!hasPending);
      } catch {
        // ignore status check error
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleExecutePurge = async () => {
    if (!purgeTarget) return;
    setIsPurging(true);
    const db = getFirebaseDb();
    if (!db) {
      notify('urgent', 'Error de Conexión', 'No hay conexión inicializada con Cloud Firestore.');
      setIsPurging(false);
      setPurgeTarget(null);
      return;
    }

    try {
      if (purgeTarget === 'usr99') {
        await deleteDoc(doc(db, 'users', 'USR-99')).catch(() => null);
        markEntityAsDeletedPermanent(['USR-99', 'usr-99']);
        setUsr99Clean(true);
        notify('success', 'Documento USR-99 Purgado', 'El usuario placeholder USR-99 fue eliminado y bloqueado permanentemente.');
      } else if (purgeTarget === 'legacy_post_migration') {
        const [migV1, migV2, migV3, backupsSnap] = await Promise.all([
          getDoc(doc(db, 'erp_config', 'granular_migration_v1')).catch(() => null),
          getDoc(doc(db, 'erp_config', 'schema_migration_v2')).catch(() => null),
          getDoc(doc(db, 'configuracion_erp', 'migracion_espanol_v3')).catch(() => null),
          getDocs(collection(db, 'erp_backups')).catch(() => null),
        ]);
        const hasPreMigrationBackup = Boolean(
          backupsSnap?.docs.some((d) => d.id.startsWith('pre_migration_v2_') || (d.data() as any)?.trigger === 'pre_migration_v2')
        );
        const hasMigration = Boolean(
          migrationReport !== null ||
          migrationV3Counts !== null ||
          (migV1 && migV1.exists()) ||
          (migV2 && migV2.exists()) ||
          (migV3 && migV3.exists()) ||
          hasPreMigrationBackup
        );
        if (!hasMigration) {
          notify('urgent', 'Migración Requerida', 'Ejecuta primero la migración y respaldo en erp_backups antes de purgar colecciones legacy.');
          setIsPurging(false);
          setPurgeTarget(null);
          return;
        }

        const legacyToCanonical: Array<{ legacy: string; canonical?: string }> = [
          { legacy: 'stc_projects', canonical: 'projects' },
          { legacy: 'clients', canonical: 'partners' },
          { legacy: 'inventory', canonical: 'products' },
          { legacy: 'erp_inventory', canonical: 'products' },
          { legacy: 'erp_sync' },
          { legacy: 'erp_modules' },
          { legacy: 'erp_system' },
          { legacy: 'costMatrices', canonical: 'project_cost_items' },
          { legacy: 'bodegas', canonical: 'warehouses' },
          { legacy: 'requisiciones', canonical: 'requisitions' },
          { legacy: 'ordenes_compra', canonical: 'purchase_orders' },
          { legacy: 'remisiones', canonical: 'dispatches' },
          { legacy: 'gastos', canonical: 'expenses' },
          { legacy: 'facturacion', canonical: 'billing_items' },
          { legacy: 'oportunidades', canonical: 'crm_opportunities' },
          { legacy: 'licitaciones', canonical: 'tenders' },
          { legacy: 'empleados', canonical: 'employees' },
          { legacy: 'cargos', canonical: 'job_positions' },
          { legacy: 'hojas_horas', canonical: 'timesheets' },
          { legacy: 'reportes_diarios', canonical: 'ddrs' },
          { legacy: 'documentos', canonical: 'edms_documents' },
          { legacy: 'entregables', canonical: 'deliverables' },
          { legacy: 'hitos', canonical: 'milestones' },
          { legacy: 'activos_eam', canonical: 'eam_assets' },
          { legacy: 'inspecciones_hseq', canonical: 'sst_inspections' },
          { legacy: 'ordenes_manufactura_eto', canonical: 'eto_orders' },
        ];

        let deletedDocs = 0;
        for (const entry of legacyToCanonical) {
          const snap = await getDocs(collection(db, entry.legacy)).catch(() => null);
          if (!snap || snap.empty) continue;
          if (entry.canonical) {
            const targetSnap = await getDocs(collection(db, entry.canonical)).catch(() => null);
            const targetIds = new Set((targetSnap?.docs || []).map((d) => d.id));
            const allPresent = snap.docs.every((d) => targetIds.has(d.id));
            if (!allPresent) continue;
          }
          await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
          deletedDocs += snap.size;
        }
        setLegacyClean(true);
        notify('success', 'Purga Post-Migración Completada', `Se purgaron ${deletedDocs} documentos de colecciones legacy verificadas.`);
      }
    } catch (err: any) {
      notify('urgent', 'Error en Purga', err?.message || 'No se pudo completar la purga.');
    } finally {
      setIsPurging(false);
      setPurgeTarget(null);
    }
  };

  const [isRunningMigration, setIsRunningMigration] = useState(false);
  const [isCreatingCloudBackup, setIsCreatingCloudBackup] = useState(false);
  const [migrationReport, setMigrationReport] = useState<SchemaMigrationV2Result | null>(null);

  const handleCreateCloudBackup = async () => {
    setIsCreatingCloudBackup(true);
    try {
      const res = await createCloudAdminBackup(
        'full_erp',
        'Respaldo integral manual desde Gobierno TI (Admin SDK)'
      );
      if (res.ok) {
        notify(
          'success',
          'Respaldo Cloud Completado',
          `Snapshot ${res.backupId} guardado en erp_backups (${res.totalDocs || 0} documentos respaldados).`
        );
      } else {
        notify('urgent', 'Error en Respaldo Cloud', res.error || 'No se pudo generar el respaldo.');
      }
    } finally {
      setIsCreatingCloudBackup(false);
    }
  };

  const [isRunningMigrationV3, setIsRunningMigrationV3] = useState(false);
  const [migrationV3Counts, setMigrationV3Counts] = useState<Record<string, number> | null>(null);

  const handleRunMigrationV3 = async (dryRun: boolean) => {
    setIsRunningMigrationV3(true);
    try {
      const { getFirebaseAuth } = await import('../../core/services/firebaseClient');
      const token = await getFirebaseAuth()?.currentUser?.getIdToken().catch(() => null);
      const resp = await fetch('/api/v1/admin/migrate-to-spanish-v3', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ dryRun }),
      });
      const data = await resp.json().catch(() => ({ ok: false, error: 'Respuesta inválida' }));
      if (resp.ok && data.ok) {
        setMigrationV3Counts(data.counts || null);
        notify(
          'success',
          dryRun ? 'Simulación Español V3 Completada' : 'Migración a Español V3 Completada',
          dryRun
            ? `Dry Run V3 listo (${Object.keys(data.counts || {}).length} colecciones auditadas).`
            : `Base de datos migrada a Español V3 con respaldo ${data.backupId}.`
        );
      } else {
        notify('urgent', 'Error en Migración Español V3', data.error || 'No se pudo completar la migración V3.');
      }
    } catch (err: any) {
      notify('urgent', 'Error en Migración Español V3', err?.message || 'Error de red.');
    } finally {
      setIsRunningMigrationV3(false);
    }
  };

  const handleRunMigrationV2 = async (dryRun: boolean) => {
    setIsRunningMigration(true);
    try {
      const res = await runSchemaMigrationV2(dryRun);
      setMigrationReport(res);
      if (res.ok) {
        notify(
          'success',
          dryRun ? 'Simulación Dry Run Completada' : 'Migración Esquema v2 Completada',
          dryRun
            ? `Se detectaron ${res.summary?.totalConsolidated || 0} documentos a consolidar y ${res.summary?.projectsScanned || 0} proyectos auditados.`
            : `Migración segura finalizada con respaldo previo ${res.backupId}.`
        );
      } else {
        notify('urgent', 'Error en Migración v2', res.error || 'No se pudo completar la operación.');
      }
    } finally {
      setIsRunningMigration(false);
    }
  };

  const openCxCList = useMemo(
    () => milestones.filter((m) => m.invoiceIssued && !m.isPaid),
    [milestones]
  );

  const openCxPList = useMemo(
    () => purchaseOrders.filter((po) => po.status === 'received' && po.paymentStatus !== 'paid'),
    [purchaseOrders]
  );

  const tabs: { id: WizardTab; label: string; icon: any }[] = [
    { id: 'consecutivos', label: '1. Consecutivos', icon: Hash },
    { id: 'inventario', label: '2. Inventario & Costos', icon: Package },
    { id: 'proyectos', label: '3. Proyectos en Curso', icon: FolderKanban },
    { id: 'rrhh', label: '4. Vacaciones & Dotación/EPP', icon: Users },
    { id: 'cartera', label: '5. Cartera CxC / CxP', icon: Wallet },
    { id: 'calibracion', label: '6. Calibraciones', icon: Scale },
    { id: 'purga-legacy', label: '7. Purga de Colecciones Legacy', icon: ShieldCheck },
  ];

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Encabezado Ejecutivo y Fecha de Corte Global */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-[#EBF2FA] text-[#00668F] shrink-0">
            <Database size={22} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-[#0B1E38]">
                Asistente de Arranque y Saldos Iniciales de Empresa Real
              </h2>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                Producción Limpia • Cero Mock Data
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              Traslada la operación histórica de Inteckno desde Excel/papel hacia Firestore con trazabilidad contable, Kardex y fecha de corte auditada.
            </p>
            {lastMeta?.lastUpdatedAt && (
              <p className="text-[11px] text-slate-500 mt-1">
                Último registro de migración: <strong className="text-[#0B1E38]">{lastMeta.updatedByName || 'Admin'}</strong> • Corte <strong className="text-[#0B1E38]">{lastMeta.cutoffDate}</strong>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-col">
            <label className="text-[11px] font-bold text-[#0B1E38] mb-1 flex items-center gap-1">
              <Calendar size={12} className="text-[#00668F]" />
              Fecha de Corte Contable
            </label>
            <input
              type="date"
              value={globalCutoffDate}
              onChange={(e) => setGlobalCutoffDate(e.target.value)}
              className="px-3 py-2 text-xs font-bold text-[#0B1E38] bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#00668F]"
            />
          </div>
        </div>
      </div>

      {usingFallbackTrm && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
          <AlertTriangle size={16} className="text-amber-700 shrink-0" />
          <span>
            No se ha sincronizado una TRM oficial del día; usando TRM de referencia ({formatCOP(currentTrm)}). Verifica antes de migrar CxP en USD.
          </span>
        </div>
      )}

      {/* Navegación por Fases */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#0B1E38] text-white shadow-xs'
                  : 'text-[#0B1E38] hover:bg-[#EBF2FA]'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: CONSECUTIVOS INICIALES */}
      {activeTab === 'consecutivos' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1E38]">
                Consecutivos Iniciales por Tipo de Documento
              </h3>
              <p className="text-xs text-slate-600">
                Ingresa el último número consecutivo emitido en tu contabilidad actual. El ERP continuará en el siguiente número mediante transacciones atómicas en Firestore (`counters/*`).
              </p>
            </div>
            <button
              type="button"
              disabled={isSaving || loadingCounters}
              onClick={handleSaveCounters}
              className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Save size={14} />
              <span>{isSaving ? 'Guardando...' : 'Guardar Consecutivos'}</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full table-fixed text-xs">
              <colgroup>
                <col className="w-[14%]" />
                <col className="w-[24%]" />
                <col className="w-[14%]" />
                <col className="w-[20%]" />
                <col className="w-[28%]" />
              </colgroup>
              <thead>
                <tr className="bg-[#0B1E38] text-white">
                  <th className="py-2.5 px-3 text-left font-bold">Clave</th>
                  <th className="py-2.5 px-3 text-left font-bold">Documento</th>
                  <th className="py-2.5 px-3 text-left font-bold">Prefijo</th>
                  <th className="py-2.5 px-3 text-right font-bold">Último Emitido</th>
                  <th className="py-2.5 px-3 text-left font-bold">Descripción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {counters.map((cnt, idx) => (
                  <tr key={cnt.counterKey} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono font-bold text-[#00668F]">{cnt.counterKey}</td>
                    <td className="py-2.5 px-3 font-bold text-[#0B1E38]">{cnt.label}</td>
                    <td className="py-2.5 px-3">
                      <input
                        type="text"
                        value={cnt.prefix}
                        onChange={(e) => {
                          const next = [...counters];
                          next[idx] = { ...cnt, prefix: e.target.value };
                          setCounters(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0B1E38]"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-col items-end">
                        <input
                          type="number"
                          min={0}
                          value={cnt.currentSeq || ''}
                          placeholder="0"
                          onChange={(e) => {
                            const next = [...counters];
                            next[idx] = { ...cnt, currentSeq: Math.max(0, Number(e.target.value) || 0) };
                            setCounters(next);
                          }}
                          className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 text-right font-bold text-[#0B1E38]"
                        />
                        <span className="text-[10px] text-slate-500 mt-0.5">
                          Próximo: {cnt.prefix}-{new Date().getFullYear()}-{String((cnt.currentSeq || 0) + 1).padStart(3, '0')}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-600">{cnt.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STOCK FÍSICO INICIAL Y COSTO PROMEDIO */}
      {activeTab === 'inventario' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1E38]">
                Carga de Stock Físico Inicial y Costo Promedio Ponderado
              </h3>
              <p className="text-xs text-slate-600">
                Cada registro actualiza `erp_products` y crea un asiento inmutable de apertura en `erp_kardex`.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateWithContext('inventario', 'view', {})}
              className="px-3 py-1.5 rounded-xl bg-[#EBF2FA] hover:bg-sky-100 text-[#0B1E38] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>Ver Inventario Completo ({products.length})</span>
              <ArrowUpRight size={13} />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInvMode('existing')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                invMode === 'existing' ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-[#0B1E38]'
              }`}
            >
              Artículo Existente en Catálogo
            </button>
            <button
              type="button"
              onClick={() => {
                setInvMode('new');
                setSelectedProductId('');
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                invMode === 'new' ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-[#0B1E38]'
              }`}
            >
              <Plus size={13} />
              <span>Crear Nuevo SKU Inicial</span>
            </button>
          </div>

          <form onSubmit={handleSaveInventoryOpening} className="space-y-4">
            {invMode === 'existing' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CreatableSelect
                  label="Artículo / Repuesto (SKU)"
                  value={selectedProductId}
                  onChange={handleSelectProduct}
                  options={products.map((p) => ({
                    id: p.id,
                    name: `${p.sku} — ${p.name} (Stock actual: ${p.realStock})`,
                  }))}
                  placeholder="Buscar por SKU o nombre..."
                  isClearable={true}
                />
                <div className="flex flex-col justify-end text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {selectedProduct ? (
                    <>
                      <span>Stock actual registrado: <strong className="text-[#0B1E38]">{selectedProduct.realStock} {selectedProduct.unit}</strong></span>
                      <span>Costo unitario actual: <strong className="text-[#0B1E38]">{formatCOP(selectedProduct.costPriceCOP)}</strong></span>
                    </>
                  ) : (
                    <span>Selecciona un artículo o cambia a “Crear Nuevo SKU Inicial”.</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Código SKU</label>
                  <input
                    type="text"
                    value={invNewSku}
                    onChange={(e) => setInvNewSku(e.target.value)}
                    placeholder="Ej. CAB-40-6X36"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Descripción Técnica</label>
                  <input
                    type="text"
                    value={invNewName}
                    onChange={(e) => setInvNewName(e.target.value)}
                    placeholder="Nombre completo del repuesto o herramienta"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Categoría</label>
                  <input
                    type="text"
                    value={invNewCategory}
                    onChange={(e) => setInvNewCategory(e.target.value)}
                    placeholder="Ej. Cables y Pinzas / END / EPP"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Unidad de Medida</label>
                  <input
                    type="text"
                    value={invNewUnit}
                    onChange={(e) => setInvNewUnit(e.target.value)}
                    placeholder="unid, m, kg, gal..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Cantidad Física Inicial al Corte</label>
                <input
                  type="number"
                  step="any"
                  min={0}
                  value={invStockQty || ''}
                  placeholder="0"
                  onChange={(e) => setInvStockQty(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Costo Unitario Promedio (COP)</label>
                <input
                  type="number"
                  min={0}
                  value={invAvgCostCOP || ''}
                  placeholder="0"
                  onChange={(e) => setInvAvgCostCOP(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                />
                <div className="text-[11px] font-semibold text-[#00668F] text-right mt-1">
                  Valorización total SKU: {formatCOP((invStockQty || 0) * (invAvgCostCOP || 0))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Bodega / Sede Física</label>
                <input
                  type="text"
                  value={invWarehouse}
                  onChange={(e) => setInvWarehouse(e.target.value)}
                  placeholder="Ej. Bodega Central Medellín"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Estantería / Coordenada</label>
                <input
                  type="text"
                  value={invShelf}
                  onChange={(e) => setInvShelf(e.target.value)}
                  placeholder="Ej. A-03 / Patio"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={14} />
                <span>Registrar Saldo Inicial y Asiento Kardex</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: COSTOS HISTÓRICOS EN PROYECTOS EN CURSO */}
      {activeTab === 'proyectos' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1E38]">
                Costos Históricos Acumulados de Proyectos en Curso
              </h3>
              <p className="text-xs text-slate-600">
                Carga el costo ejecutado y comprometido acumulado antes de entrar al ERP para recalcular margen proyectado (EAC) sin duplicar transacciones.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateWithContext('proyectos', 'view', {})}
              className="px-3 py-1.5 rounded-xl bg-[#EBF2FA] hover:bg-sky-100 text-[#0B1E38] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>Ir a Proyectos ({projects.length})</span>
              <ArrowUpRight size={13} />
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-600">
              Aún no hay proyectos creados. Crea primero tus proyectos activos en el módulo <strong>Proyectos</strong> y regresa aquí para cargar su costo acumulado al corte {globalCutoffDate}.
            </div>
          ) : (
            <form onSubmit={handleSaveProjectHistorical} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CreatableSelect
                  label="Proyecto STC en Curso"
                  value={selectedProjectId}
                  onChange={handleSelectProject}
                  options={projects.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}` }))}
                  placeholder="Seleccionar proyecto..."
                  isClearable={true}
                />
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Ítem / Carpeta Destino (Opcional)</label>
                  <input
                    type="text"
                    value={projItemCode}
                    onChange={(e) => setProjItemCode(e.target.value)}
                    placeholder="Ej. APERTURA-HIST o ITEM 01"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Costo Real Acumulado Pre-ERP (COP)</label>
                  <input
                    type="number"
                    min={0}
                    value={projCostCOP || ''}
                    placeholder="0"
                    onChange={(e) => setProjCostCOP(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                  />
                  <div className="text-[11px] font-semibold text-[#00668F] text-right mt-1">
                    {formatCOP(projCostCOP || 0)}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Costo Comprometido Abierto Pre-ERP (COP)</label>
                  <input
                    type="number"
                    min={0}
                    value={projCommittedCOP || ''}
                    placeholder="0"
                    onChange={(e) => setProjCommittedCOP(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                  />
                  <div className="text-[11px] font-semibold text-slate-600 text-right mt-1">
                    {formatCOP(projCommittedCOP || 0)}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Soporte / Observaciones de Contabilidad</label>
                <input
                  type="text"
                  value={projNotes}
                  onChange={(e) => setProjNotes(e.target.value)}
                  placeholder="Ej. Conciliado contra balance de prueba a fecha de corte"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving || !selectedProject}
                  className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save size={14} />
                  <span>Imputar Costo Histórico al Proyecto</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 4: VACACIONES A FECHA DE CORTE & ÚLTIMA DOTACIÓN/EPP */}
      {activeTab === 'rrhh' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1E38]">
                Saldos Iniciales de Vacaciones y Últimas Entregas de Dotación/EPP
              </h3>
              <p className="text-xs text-slate-600">
                Registra los días reales disponibles por trabajador a fecha de corte {globalCutoffDate} y sus fechas previas de dotación (CST Art. 230) y EPP.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateWithContext('vacaciones', 'view', {})}
              className="px-3 py-1.5 rounded-xl bg-[#EBF2FA] hover:bg-sky-100 text-[#0B1E38] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <span>Ir a Talento Humano ({employees.length})</span>
              <ArrowUpRight size={13} />
            </button>
          </div>

          {employees.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 text-xs text-slate-600">
              No hay colaboradores registrados en Talento Humano aún. Da de alta tus colaboradores reales en <strong>Empleados</strong> o <strong>Gestión Usuarios TI</strong>.
            </div>
          ) : (
            <form onSubmit={handleSaveEmployeeOpening} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CreatableSelect
                  label="Colaborador Real"
                  value={selectedEmployeeId}
                  onChange={handleSelectEmployee}
                  options={employees.map((e) => ({
                    id: e.id,
                    name: `${e.name} (${e.documentId || 'Sin Doc.'}) — ${e.vacationDaysAvailable || 0} días`,
                  }))}
                  placeholder="Seleccionar colaborador..."
                  isClearable={true}
                />
                <div className="flex flex-col justify-end text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {selectedEmployee ? (
                    <span>
                      Cargo: <strong className="text-[#0B1E38]">{selectedEmployee.position || selectedEmployee.role}</strong> • Ingreso: <strong>{selectedEmployee.hireDate || 'N/R'}</strong>
                    </span>
                  ) : (
                    <span>Selecciona un colaborador para precargar sus saldos actuales.</span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Días de Vacaciones Disponibles (a fecha de corte)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={vacDaysAvailable || ''}
                    placeholder="0"
                    onChange={(e) => setVacDaysAvailable(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Días ya Disfrutados / Tomados Históricos</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={vacDaysTaken || ''}
                    placeholder="0"
                    onChange={(e) => setVacDaysTaken(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Fecha Última Entrega Dotación Legal (CST Art. 230)</label>
                  <input
                    type="date"
                    value={lastDotationDate}
                    onChange={(e) => setLastDotationDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Fecha Última Entrega de EPP / Arnés</label>
                  <input
                    type="date"
                    value={lastEppDate}
                    onChange={(e) => setLastEppDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving || !selectedEmployee}
                  className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save size={14} />
                  <span>Guardar Saldos RRHH al Corte</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 5: CARTERA ABIERTA (CXC Y CXP INICIAL) */}
      {activeTab === 'cartera' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1E38]">
                Cartera Abierta (CxC Clientes) y Cuentas por Pagar (CxP Proveedores)
              </h3>
              <p className="text-xs text-slate-600">
                Registra facturas emitidas pendientes de cobro y cuentas por pagar pendientes a fecha de corte {globalCutoffDate}.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCarteraSubMode('cxc')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  carteraSubMode === 'cxc' ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-[#0B1E38]'
                }`}
              >
                CxC Clientes ({openCxCList.length})
              </button>
              <button
                type="button"
                onClick={() => setCarteraSubMode('cxp')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  carteraSubMode === 'cxp' ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-[#0B1E38]'
                }`}
              >
                CxP Proveedores ({openCxPList.length})
              </button>
            </div>
          </div>

          {carteraSubMode === 'cxc' ? (
            <form onSubmit={handleSaveCxC} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CreatableSelect
                  label="Proyecto Asociado (Opcional)"
                  value={cxcProjectId}
                  onChange={(val) => {
                    setCxcProjectId(val);
                    const p = projects.find((x) => x.id === val);
                    if (p) {
                      setCxcClientName(p.clientName || '');
                      setCxcClientNit(p.clientNit || '');
                    }
                  }}
                  options={projects.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}` }))}
                  placeholder="Opcional: vincular a proyecto..."
                  isClearable={true}
                />
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Número de Factura Abierta</label>
                  <input
                    type="text"
                    value={cxcInvoiceNumber}
                    onChange={(e) => setCxcInvoiceNumber(e.target.value)}
                    placeholder="Ej. FAC-512"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Razón Social Cliente</label>
                  <input
                    type="text"
                    value={cxcClientName}
                    onChange={(e) => setCxcClientName(e.target.value)}
                    placeholder="Nombre completo del cliente"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">NIT Cliente</label>
                  <input
                    type="text"
                    value={cxcClientNit}
                    onChange={(e) => setCxcClientNit(e.target.value)}
                    placeholder="NIT o ID tributario"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Valor Saldo Pendiente de Cobro (COP)</label>
                  <input
                    type="number"
                    min={0}
                    value={cxcAmountCOP || ''}
                    placeholder="0"
                    onChange={(e) => setCxcAmountCOP(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                    required
                  />
                  <div className="text-[11px] font-semibold text-[#00668F] text-right mt-1">
                    {formatCOP(cxcAmountCOP || 0)}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Fecha de Vencimiento Cartera</label>
                  <input
                    type="date"
                    value={cxcDueDate}
                    onChange={(e) => setCxcDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Concepto Facturado</label>
                <input
                  type="text"
                  value={cxcConcept}
                  onChange={(e) => setCxcConcept(e.target.value)}
                  placeholder="Ej. Acta de avance #2 por cobrar"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => navigateWithContext('contabilidad', 'view', {})}
                  className="text-xs font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Ir a Facturación y Cartera</span>
                  <ArrowUpRight size={13} />
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save size={14} />
                  <span>Cargar Factura CxC Abierta</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveCxP} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CreatableSelect
                  label="Proveedor Registrado (Opcional)"
                  value={cxpPartnerId}
                  onChange={(val) => {
                    setCxpPartnerId(val);
                    const pt = partners.find((x) => x.id === val);
                    if (pt) setCxpSupplierName(pt.name);
                  }}
                  options={partners.map((p) => ({ id: p.id, name: `${p.name} (${p.nit || 'Sin NIT'})` }))}
                  placeholder="Seleccionar o dejar vacío y escribir proveedor..."
                  isClearable={true}
                />
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Nombre Proveedor / Acreedor</label>
                  <input
                    type="text"
                    value={cxpSupplierName}
                    onChange={(e) => setCxpSupplierName(e.target.value)}
                    placeholder="Razón social del proveedor"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                    required={!cxpPartnerId}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Factura de Proveedor Abierta</label>
                  <input
                    type="text"
                    value={cxpInvoiceNumber}
                    onChange={(e) => setCxpInvoiceNumber(e.target.value)}
                    placeholder="Ej. FE-9842"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">OC Histórica Asociada (Opcional)</label>
                  <input
                    type="text"
                    value={cxpOrderNumber}
                    onChange={(e) => setCxpOrderNumber(e.target.value)}
                    placeholder="Ej. PO-2026-409"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Moneda de la Obligación</label>
                  <select
                    value={cxpCurrency}
                    onChange={(e) => setCxpCurrency(e.target.value as 'COP' | 'USD')}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-[#0B1E38]"
                  >
                    <option value="COP">COP (Pesos Colombianos)</option>
                    <option value="USD">USD (Dólares)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Saldo por Pagar ({cxpCurrency})</label>
                  <input
                    type="number"
                    min={0}
                    value={cxpAmountOriginal || ''}
                    placeholder="0"
                    onChange={(e) => setCxpAmountOriginal(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                    required
                  />
                  <div className="text-[11px] font-semibold text-[#00668F] text-right mt-1">
                    Equivalente COP: {formatCOP(cxpCurrency === 'USD' ? Math.round((cxpAmountOriginal || 0) * currentTrm) : (cxpAmountOriginal || 0))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Fecha de Vencimiento CxP</label>
                  <input
                    type="date"
                    value={cxpDueDate}
                    onChange={(e) => setCxpDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  />
                </div>
                <CreatableSelect
                  label="Proyecto Vinculado (Opcional)"
                  value={cxpProjectId}
                  onChange={setCxpProjectId}
                  options={projects.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}` }))}
                  placeholder="Opcional..."
                  isClearable={true}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Notas Contables</label>
                <input
                  type="text"
                  value={cxpNotes}
                  onChange={(e) => setCxpNotes(e.target.value)}
                  placeholder="Detalle del saldo por pagar"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => navigateWithContext('compras', 'view', {})}
                  className="text-xs font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Ir a Compras / Cuentas por Pagar</span>
                  <ArrowUpRight size={13} />
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save size={14} />
                  <span>Cargar Obligación CxP Abierta</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 6: ÚLTIMAS CALIBRACIONES METROLÓGICAS */}
      {activeTab === 'calibracion' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#0B1E38]">
                Fechas Previas de Última Calibración de Instrumentos
              </h3>
              <p className="text-xs text-slate-600">
                Exige certificado real y fecha de vencimiento. Si está vencido a hoy, el instrumento queda automáticamente bloqueado en cuarentena (`pendiente_verificacion_metrologica`).
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEqMode('existing')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  eqMode === 'existing' ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-[#0B1E38]'
                }`}
              >
                Equipo Existente ({equipment.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setEqMode('new');
                  setSelectedEqId('');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer ${
                  eqMode === 'new' ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-[#0B1E38]'
                }`}
              >
                <Plus size={13} />
                <span>Nuevo Instrumento</span>
              </button>
            </div>
          </div>

          <form onSubmit={handleSaveCalibration} className="space-y-4">
            {eqMode === 'existing' ? (
              <CreatableSelect
                label="Instrumento / Equipo Especial"
                value={selectedEqId}
                onChange={handleSelectEquipment}
                options={equipment.map((eq) => ({
                  id: eq.id,
                  name: `${eq.code} — ${eq.name} (S/N: ${eq.serialNumber})`,
                }))}
                placeholder="Seleccionar instrumento..."
                isClearable={true}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Código Interno</label>
                  <input
                    type="text"
                    value={newEqCode}
                    onChange={(e) => setNewEqCode(e.target.value)}
                    placeholder="Ej. DIN-001"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Nombre del Instrumento</label>
                  <input
                    type="text"
                    value={newEqName}
                    onChange={(e) => setNewEqName(e.target.value)}
                    placeholder="Ej. Dinamómetro Digital 20 Ton"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Número de Serie (S/N)</label>
                  <input
                    type="text"
                    value={newEqSerial}
                    onChange={(e) => setNewEqSerial(e.target.value)}
                    placeholder="Serial del fabricante"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Tipo Metrológico</label>
                  <select
                    value={newEqType}
                    onChange={(e) => setNewEqType(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-[#0B1E38]"
                  >
                    <option value="dinamometro">Dinamómetro / Celda de Carga</option>
                    <option value="magnetografo">Magnetógrafo MRT</option>
                    <option value="ultrasonido">Ultrasonido UT</option>
                    <option value="estacion_total">Estación Total / Alineación</option>
                    <option value="herramienta_especial">Torquímetro / Herramienta Especial</option>
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Número de Certificado ONAC / Laboratorio</label>
                <input
                  type="text"
                  value={eqCertNumber}
                  onChange={(e) => setEqCertNumber(e.target.value)}
                  placeholder="Ej. ONAC-2026-4418"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Última Calibración</label>
                  <input
                    type="date"
                    value={eqLastCalibDate}
                    onChange={(e) => setEqLastCalibDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">Fecha Vencimiento</label>
                  <input
                    type="date"
                    value={eqNextDueDate}
                    onChange={(e) => setEqNextDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <ShieldCheck size={15} className="text-[#00668F]" />
                <span>Cero auto-certificaciones falsas: vigencia evaluada contra la fecha real de vencimiento.</span>
              </div>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 size={14} />
                <span>Guardar Historial de Calibración</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 7: MIGRACIÓN ESQUEMA V2, RESPALDO CLOUD Y PURGA LEGACY */}
      {activeTab === 'purga-legacy' && (
        <div className="space-y-5">
          {/* TARJETA DARK CHARCOAL: MIGRACIÓN & CONSOLIDACIÓN DE ESQUEMA FIRESTORE V2 */}
          <div className="bg-[#21252B] rounded-2xl p-5 sm:p-6 space-y-5 text-[#E5E7EB] border-none shadow-none font-sans">
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[rgba(25,103,158,0.24)] text-[#93C5FD] flex items-center justify-center shrink-0">
                  <Database size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-bold text-[#FFFFFF]">
                      Migración & Consolidación de Esquema Español V3
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[rgba(16,185,129,0.22)] text-[#6EE7B7] whitespace-nowrap">
                      Idempotente • Zero-Loss
                    </span>
                  </div>
                  <p className="text-xs text-[#D1D5DB] mt-1.5 leading-relaxed max-w-4xl">
                    Respalda automáticamente en <code className="text-[#FFFFFF]">respaldos_erp</code> / <code className="text-[#FFFFFF]">erp_backups</code>, consolida y deduplica <code className="text-[#FFFFFF]">usuarios</code> + <code className="text-[#FFFFFF]">colaboradores</code> con IDs legibles, traslada todas las colecciones al Esquema Español V3 y reconcilia inventario + Custom Claims.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCreateCloudBackup}
                  disabled={isCreatingCloudBackup || isRunningMigration}
                  className="px-3.5 py-2 rounded-full bg-[#323640] hover:bg-[#3E4350] text-[#FCD34D] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border-none shadow-none"
                >
                  <HardDriveDownload size={14} className={isCreatingCloudBackup ? 'animate-pulse' : ''} />
                  <span>{isCreatingCloudBackup ? 'Respaldando...' : 'Respaldo Cloud'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRunMigrationV2(true)}
                  disabled={isRunningMigration}
                  className="px-3.5 py-2 rounded-full bg-[#323640] hover:bg-[#3E4350] text-[#93C5FD] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border-none shadow-none"
                >
                  <RefreshCw size={14} className={isRunningMigration ? 'animate-spin' : ''} />
                  <span>Simular Conteo (Dry Run)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRunMigrationV2(false)}
                  disabled={isRunningMigration}
                  className="px-4 py-2 rounded-full bg-[#19679E] hover:bg-[#1E78B8] text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border-none shadow-none"
                >
                  <Play size={14} />
                  <span>{isRunningMigration ? 'Ejecutando...' : 'Ejecutar Migración Segura'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRunMigrationV3(true)}
                  disabled={isRunningMigrationV3}
                  className="px-3.5 py-2 rounded-full bg-[#323640] hover:bg-[#3E4350] text-[#6EE7B7] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border-none shadow-none"
                >
                  <RefreshCw size={14} className={isRunningMigrationV3 ? 'animate-spin' : ''} />
                  <span>Simular Migración Español V3 (Dry Run)</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleRunMigrationV3(false)}
                  disabled={isRunningMigrationV3}
                  className="px-4 py-2 rounded-full bg-[#059669] hover:bg-[#10B981] text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 border-none shadow-none"
                >
                  <Play size={14} />
                  <span>{isRunningMigrationV3 ? 'Migrando V3...' : 'Migrar Base de Datos a Español V3'}</span>
                </button>
              </div>
            </div>

            {migrationV3Counts && (
              <div className="p-3 rounded-xl bg-[#23262C] border border-[rgba(16,185,129,0.25)]">
                <div className="text-[11px] font-bold text-[#6EE7B7] mb-2">
                  Conteo Esquema Español V3 ({Object.keys(migrationV3Counts).length} colecciones)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {Object.entries(migrationV3Counts).map(([col, count]) => (
                    <div key={col} className="flex items-center justify-between px-2 py-1 rounded-lg bg-[#1B1E24]">
                      <span className="font-mono text-[#D1D5DB] truncate">{col}</span>
                      <span className="font-bold text-[#FFFFFF]">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {migrationReport?.ok && migrationReport.summary && (
              <div className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-semibold text-[#FFFFFF]">
                    {migrationReport.dryRun
                      ? 'Resultado de Simulación (Dry Run — sin escrituras)'
                      : `Migración v2 Verificada · Respaldo: ${migrationReport.backupId || 'N/D'}`}
                  </span>
                  <span className="text-[11px] text-[#A1A7B3] tabular-nums">
                    {migrationReport.executedAt ? new Date(migrationReport.executedAt).toLocaleString('es-CO') : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[#323640]">
                    <div className="text-[10.5px] font-semibold text-[#A1A7B3] uppercase">Consolidados</div>
                    <div className="text-xl font-bold text-[#FFFFFF] tabular-nums mt-1">
                      {migrationReport.summary.totalConsolidated}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#323640]">
                    <div className="text-[10.5px] font-semibold text-[#A1A7B3] uppercase">Proyectos</div>
                    <div className="text-xl font-bold text-[#FFFFFF] tabular-nums mt-1">
                      {migrationReport.summary.projectsScanned}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#323640]">
                    <div className="text-[10.5px] font-semibold text-[#A1A7B3] uppercase">Cost Items</div>
                    <div className="text-xl font-bold text-[#6EE7B7] tabular-nums mt-1">
                      {migrationReport.summary.extractedCostItems}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#323640]">
                    <div className="text-[10.5px] font-semibold text-[#A1A7B3] uppercase">Otrosíes</div>
                    <div className="text-xl font-bold text-[#93C5FD] tabular-nums mt-1">
                      {migrationReport.summary.extractedChangeOrders}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#323640]">
                    <div className="text-[10.5px] font-semibold text-[#A1A7B3] uppercase">Stock Reconcil.</div>
                    <div className="text-xl font-bold text-[#FCD34D] tabular-nums mt-1">
                      {migrationReport.summary.stockReconciledCount}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#323640]">
                    <div className="text-[10.5px] font-semibold text-[#A1A7B3] uppercase">Claims Auth</div>
                    <div className="text-xl font-bold text-[#6EE7B7] tabular-nums mt-1">
                      {migrationReport.summary.claimsSynced}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-[#262930] rounded-2xl p-5 space-y-4 text-white border-none shadow-none">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Trash2 size={16} className="text-[#DDFF55]" />
                Purga de Colecciones Legacy en Cloud Firestore
              </h3>
              <p className="text-xs text-[#D1D5DB] mt-0.5">
                Elimina permanentemente de la base de datos en la nube los documentos semilla o colecciones obsoletas para mantener Firestore 100% limpio y atómico.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#F59B00] text-[#23262C]">
              Protegido con BORRAR
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            {/* Card 1: users/USR-99 */}
            <div className="p-4 rounded-xl bg-[#23262C] border border-[rgba(209,213,219,0.14)] flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-white">Documento users/USR-99</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold">Documento</span>
                </div>
                <p className="text-[11px] text-[#D1D5DB] leading-relaxed">
                  Elimina el usuario placeholder quemado USR-99 de Cloud Firestore y marca su tombstone para que no se recree jamás.
                </p>
              </div>
              {usr99Clean ? (
                <div className="w-full py-2 px-3 rounded-xl bg-[rgba(16,185,129,0.18)] text-[#6EE7B7] text-xs font-bold flex items-center justify-center gap-1.5">
                  <CheckCircle2 size={13} />
                  <span>Limpieza Verificada • 0 pendientes</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setPurgeTarget('usr99')}
                  className="w-full py-2 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-200 border border-rose-500/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 size={13} />
                  <span>Purgar USR-99</span>
                </button>
              )}
            </div>

            {/* Card 2: Purga Post-Migración de Colecciones Legacy/Duplicadas */}
            <div className="md:col-span-2 p-4 rounded-xl bg-[#23262C] border border-[rgba(209,213,219,0.14)] flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-white">Purga Post-Migración de Colecciones Legacy / Duplicadas</span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold">Esquema V2</span>
                </div>
                <p className="text-[11px] text-[#D1D5DB] leading-relaxed">
                  Limpia únicamente colecciones obsoletas o espejo (<span className="font-mono text-white">stc_projects, clients, inventory, erp_sync, costMatrices</span> y espejos en español) solo si la migración V2 y su respaldo en <span className="font-mono text-white">erp_backups</span> están confirmados y cada documento existe en su colección canónica destino.
                </p>
              </div>
              {legacyClean ? (
                <div className="w-full py-2 px-3 rounded-xl bg-[rgba(16,185,129,0.18)] text-[#6EE7B7] text-xs font-bold flex items-center justify-center gap-1.5">
                  <CheckCircle2 size={13} />
                  <span>Limpieza Verificada • 0 pendientes</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setPurgeTarget('legacy_post_migration')}
                  className="w-full py-2 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-200 border border-rose-500/30 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Trash2 size={13} />
                  <span>Ejecutar Purga Post-Migración Segura</span>
                </button>
              )}
            </div>
          </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación Estricto con 'BORRAR' */}
      <ConfirmDeleteModal
        isOpen={Boolean(purgeTarget)}
        title={
          purgeTarget === 'usr99'
            ? '¿Purgar permanentemente users/USR-99?'
            : '¿Ejecutar Purga Post-Migración de Colecciones Legacy?'
        }
        description={
          purgeTarget === 'usr99'
            ? 'Esta acción eliminará el documento USR-99 de Firestore y bloqueará permanentemente su recreación. Para confirmar, escribe BORRAR a continuación.'
            : 'Esta acción verificará la migración V2 en erp_config y la existencia en colecciones canónicas antes de purgar documentos legacy. Para confirmar, escribe BORRAR a continuación.'
        }
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Purgar en Firestore"
        isLoading={isPurging}
        onConfirm={handleExecutePurge}
        onCancel={() => setPurgeTarget(null)}
      />
    </div>
  );
};
