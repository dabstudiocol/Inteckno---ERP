import React, { useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import { getFirebaseDb } from '../../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../../core/services/spanishSchemaV3';
import { sincronizarApuHaciaProyecto, type PresupuestoApu } from '../../../../core/services/apuEngine';
import {
  FileSpreadsheet,
  Folder,
  PieChart as PieChartIcon,
} from 'lucide-react';
import { Project } from '../../../../types';
import {
  CostMatrixItem,
  ProjectBillingItem,
  ProjectItemFolder,
  ProjectOfferBudget,
  ProjectOfferBudgetItem,
} from '../../../../types/ProjectSchema';
import { useErp, ensureProjectItems } from '../../../../core/storage/erpStore';
import { getProjectTaxRate } from '../../../../core/services/taxService';
import { calculateProjectFinancials } from '../../../../core/services/projectFinancialEngine';
import {
  INTECKNO_OFFICIAL_CATEGORIES,
  formatThousands,
  getCategoryMeta,
  getItemDisplayName,
  parseThousands,
  recalculateOfferBudget,
} from './costs/costsHelpers';
import { CostsDashboardView } from './costs/CostsDashboardView';
import { OfferBudgetConsolidado } from './costs/OfferBudgetConsolidado';
import { CostMatrixTables } from './costs/CostMatrixTables';
import { BillingFormState, CostEntryModals, CostItemFormState } from './costs/CostEntryModals';

export {
  INTECKNO_OFFICIAL_CATEGORIES,
  getCategoryMeta,
  getItemDisplayName,
  formatThousands,
  parseThousands,
};

export interface TabCostosPresupuestoProps {
  project: Project;
  currentTrm: number;
  onUpdateProject?: (updatedProject: Partial<Project>) => void;
}

export const TabCostosPresupuesto: React.FC<TabCostosPresupuestoProps> = ({
  project,
  currentTrm,
  onUpdateProject,
}) => {
  const {
    tasks = [],
    currentUser,
    notify,
    navigateWithContext,
    navigationContext,
    clearNavigationContext,
  } = useErp();

  const canViewFinancialProfit =
    currentUser?.role === 'gerente_general' ||
    currentUser?.role === 'gerente_administrativa' ||
    currentUser?.role === 'admin_sistemas' ||
    currentUser?.role === 'gerente_proyectos';

  const projectCountry =
    project.clientCountry || (project as any).country || 'Colombia';
  const projectTaxRate = getProjectTaxRate(projectCountry);

  const [costItems, setCostItems] = useState<CostMatrixItem[]>(() => project.costMatrix || []);
  const [projectItems, setProjectItems] = useState<ProjectItemFolder[]>(() => ensureProjectItems(project));
  const [billingItems, setBillingItems] = useState<ProjectBillingItem[]>(() => project.billingItems || []);

  useEffect(() => {
    setCostItems(project.costMatrix || []);
    setProjectItems(ensureProjectItems(project));
    setBillingItems(project.billingItems || []);
  }, [project.id, project.costMatrix, project.projectItems, project.billingItems]);

  const autoSyncedProjectRef = useRef<string | null>(null);
  useEffect(() => {
    if (!project.id || autoSyncedProjectRef.current === project.id) return;
    const oppId = (project as any).oportunidadId || (project as any).opportunityId || '';
    const presupuestoId = (project as any).presupuestoId || '';
    if (!oppId && !presupuestoId) return;
    const hasIssuedInvoices = (project.billingItems || []).some((b) => b.status === 'invoiced' || b.status === 'paid');
    const hasExecutedCosts = (project.costMatrix || []).length > 0;
    if (hasIssuedInvoices || hasExecutedCosts) return;
    autoSyncedProjectRef.current = project.id;

    void (async () => {
      try {
        const db = getFirebaseDb();
        if (!db) return;
        let apu: PresupuestoApu | null = null;
        if (presupuestoId) {
          const directSnap = await getDoc(doc(db, COLECCIONES_V3.presupuestosApu, presupuestoId));
          if (directSnap.exists()) {
            apu = { id: directSnap.id, ...(directSnap.data() as any) } as PresupuestoApu;
          }
        }
        if (!apu && oppId) {
          const apuSnap = await getDocs(query(collection(db, COLECCIONES_V3.presupuestosApu), where('oportunidadId', '==', oppId)));
          if (!apuSnap.empty) {
            apu = apuSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as any) } as PresupuestoApu))
              .sort((a, b) => String(b.actualizadoEn || '').localeCompare(String(a.actualizadoEn || '')))[0];
          }
        }
        if (!apu) return;
        const existingOffer = (project as any).offerBudget;
        const hasGenericItems = Array.isArray(existingOffer?.items) && existingOffer.items.some((i: any) => i.category === 'Partida APU');
        const needsSync =
          !existingOffer ||
          !Array.isArray(existingOffer.items) ||
          existingOffer.items.length === 0 ||
          hasGenericItems ||
          Math.round(Number(existingOffer.grandTotalOffer) || 0) !== Math.round(Number(apu.valorTotalOferta) || 0);
        if (!needsSync) return;

        let opp: any = null;
        const oppSnap = await getDocs(query(collection(db, COLECCIONES_V3.oportunidades), where('id', '==', oppId)));
        if (!oppSnap.empty) opp = { id: oppSnap.docs[0].id, ...oppSnap.docs[0].data() };
        const payload = await sincronizarApuHaciaProyecto(project.id, opp, apu);
        onUpdateProject(payload.proyectoPatch as any);
      } catch {
        // Silencioso en auto-sincronización de fondo
      }
    })();
  }, [project.id]);

  const recalculateOffer = (
    items: ProjectOfferBudgetItem[],
    profitVal: number,
    profitHasIva: boolean = true
  ): ProjectOfferBudget => recalculateOfferBudget(items, profitVal, projectTaxRate.rate, profitHasIva);

  const [offerBudget, setOfferBudget] = useState<ProjectOfferBudget>(() => {
    const existing = (project as any).offerBudget;
    if (existing && Array.isArray(existing.items)) {
      return recalculateOffer(
        existing.items,
        existing.totalBudgetedProfit || 0,
        existing.profitHasIva !== false
      );
    }
    return recalculateOffer([], 0, true);
  });

  useEffect(() => {
    const existing = (project as any).offerBudget;
    if (existing && Array.isArray(existing.items)) {
      setOfferBudget(
        recalculateOffer(
          existing.items,
          existing.totalBudgetedProfit || 0,
          existing.profitHasIva !== false
        )
      );
    }
  }, [project.id, (project as any).offerBudget]);

  const [activeMainView, setActiveMainView] = useState<'dashboard_graficos' | 'items_costos' | 'consolidado_oferta'>('dashboard_graficos');
  const [dashboardItemFilter, setDashboardItemFilter] = useState<string>('todos');
  const [selectedFolderCode, setSelectedFolderCode] = useState<string | null>(null);

  const [isCreateFolderModalOpen, setIsCreateFolderModalOpen] = useState(false);
  const [isAddBillingModalOpen, setIsAddBillingModalOpen] = useState(false);
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [isAddOfferItemModalOpen, setIsAddOfferItemModalOpen] = useState(false);
  const [editingOfferItem, setEditingOfferItem] = useState<{ index: number; item: ProjectOfferBudgetItem } | null>(null);
  const [editingCostItem, setEditingCostItem] = useState<CostMatrixItem | null>(null);

  const [itemToDelete, setItemToDelete] = useState<CostMatrixItem | null>(null);
  const [billingToDelete, setBillingToDelete] = useState<ProjectBillingItem | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<ProjectItemFolder | null>(null);
  const [offerItemToDelete, setOfferItemToDelete] = useState<ProjectOfferBudgetItem | null>(null);

  const [viewingReceiptPhotos, setViewingReceiptPhotos] = useState<{
    title: string;
    invoiceNumber?: string;
    photos: string[];
  } | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [photoZoom, setPhotoZoom] = useState(1);

  const [folderForm, setFolderForm] = useState({ code: '', name: '', budgetPlanned: 0 });
  const [offerItemForm, setOfferItemForm] = useState({
    rubroName: '',
    description: '',
    budgetPlanned: 0,
    hasIva: true,
  });

  const emptyBillingForm = (): BillingFormState => ({
    itemCode: '', invoiceDate: new Date().toISOString().split('T')[0], invoiceNumber: '',
    advanceAmount: 0, subtotal: 0, ivaAmount: 0, retentionAmount: 0, observations: '', paymentDate: '',
  });
  const [billingForm, setBillingForm] = useState<BillingFormState>(emptyBillingForm);
  const [billingHasIva, setBillingHasIva] = useState(true);

  const emptyItemForm = (): CostItemFormState => ({
    itemCode: '', itemName: '', category: 'mano_obra_itk', costType: 'directo',
    concept: '', unit: 'Horas', plannedQuantity: 0, plannedUnitCost: 0,
    actualQuantity: 0, actualUnitCost: 0, date: new Date().toISOString().split('T')[0],
    invoiceNumber: '', ivaAmount: 0, retentionAmount: 0, observations: '',
    splitPercentage: 100, splitWithProjectCode: '', receiptPhotos: [],
  });
  const [itemForm, setItemForm] = useState<CostItemFormState>(emptyItemForm);
  const [hasIva, setHasIva] = useState(true);

  useEffect(() => {
    if (navigationContext?.targetModule === 'costos' && navigationContext.action === 'open_folder') {
      const code = navigationContext.data?.itemCode;
      if (code) {
        setActiveMainView('items_costos');
        setSelectedFolderCode(code);
      }
      clearNavigationContext();
    }
  }, [navigationContext, clearNavigationContext]);

  const approvedChangeOrdersCOP = useMemo(() => {
    const cos: any[] = Array.isArray((project as any).changeOrders) ? (project as any).changeOrders : [];
    return cos.filter((c) => c?.status === 'aprobada').reduce((s, c) => s + (Number(c.amountAddedCOP) || 0), 0);
  }, [project]);

  const persistOfferBudget = (nextOffer: ProjectOfferBudget) => {
    setOfferBudget(nextOffer);
    const fin = calculateProjectFinancials(
      { ...project, offerBudget: nextOffer as any } as Project,
      tasks.filter((t) => t.projectId === project.id)
    );
    onUpdateProject?.({
      budgetPV: fin.plannedCostPV,
      contractAmount: (nextOffer.grandTotalOffer || nextOffer.subtotal) + approvedChangeOrdersCOP,
      offerBudget: nextOffer as any,
    });
  };

  const handleUpdateOfferBudgetValue = (index: number, val: number) => {
    const newItems = [...offerBudget.items];
    newItems[index] = { ...newItems[index], budgetPlanned: val };
    persistOfferBudget(recalculateOffer(newItems, offerBudget.totalBudgetedProfit, offerBudget.profitHasIva !== false));
  };

  const handleToggleOfferItemIva = (index: number) => {
    const newItems = [...offerBudget.items];
    newItems[index] = { ...newItems[index], hasIva: newItems[index].hasIva === false };
    persistOfferBudget(recalculateOffer(newItems, offerBudget.totalBudgetedProfit, offerBudget.profitHasIva !== false));
  };

  const handleUpdateOfferProfit = (profitVal: number) => {
    persistOfferBudget(recalculateOffer(offerBudget.items, profitVal, offerBudget.profitHasIva !== false));
  };

  const handleToggleOfferProfitIva = () => {
    persistOfferBudget(recalculateOffer(offerBudget.items, offerBudget.totalBudgetedProfit, offerBudget.profitHasIva === false));
  };

  const handleAddOfferItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!offerItemForm.rubroName.trim()) return;
    const newItem: ProjectOfferBudgetItem = {
      id: `OFF-${Date.now()}`,
      rubroName: offerItemForm.rubroName.trim().toUpperCase(),
      description: offerItemForm.description.trim(),
      budgetPlanned: Number(offerItemForm.budgetPlanned) || 0,
      hasIva: offerItemForm.hasIva,
    };
    persistOfferBudget(
      recalculateOffer([...offerBudget.items, newItem], offerBudget.totalBudgetedProfit, offerBudget.profitHasIva !== false)
    );
    setOfferItemForm({ rubroName: '', description: '', budgetPlanned: 0, hasIva: true });
    setIsAddOfferItemModalOpen(false);
  };

  const handleSaveEditedOfferItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOfferItem) return;
    const updatedItems = [...offerBudget.items];
    updatedItems[editingOfferItem.index] = {
      ...editingOfferItem.item,
      rubroName: editingOfferItem.item.rubroName.trim().toUpperCase(),
      description: editingOfferItem.item.description || '',
      budgetPlanned: Number(editingOfferItem.item.budgetPlanned) || 0,
      hasIva: editingOfferItem.item.hasIva !== false,
    };
    persistOfferBudget(
      recalculateOffer(updatedItems, offerBudget.totalBudgetedProfit, offerBudget.profitHasIva !== false)
    );
    setEditingOfferItem(null);
  };

  const handleConfirmDeleteOfferItem = () => {
    if (!offerItemToDelete) return;
    const remaining = offerBudget.items.filter((it) => it.id !== offerItemToDelete.id);
    persistOfferBudget(recalculateOffer(remaining, offerBudget.totalBudgetedProfit, offerBudget.profitHasIva !== false));
    setOfferItemToDelete(null);
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderForm.code.trim() || !folderForm.name.trim()) return;
    const newFolder: ProjectItemFolder = {
      id: `item-${project.id}-${Date.now()}`,
      code: folderForm.code.trim().toUpperCase(),
      name: folderForm.name.trim(),
      budgetPlanned: Number(folderForm.budgetPlanned) || 0,
      status: 'activo',
      createdAt: new Date().toISOString(),
    };
    const updated = [...projectItems, newFolder];
    setProjectItems(updated);
    onUpdateProject?.({ projectItems: updated });
    setFolderForm({ code: '', name: '', budgetPlanned: 0 });
    setIsCreateFolderModalOpen(false);
  };

  const handleAddBilling = (e: React.FormEvent) => {
    e.preventDefault();
    if (!billingForm.invoiceNumber.trim()) return;
    const sub = Number(billingForm.subtotal) || 0;
    const iva = billingHasIva ? Math.round(sub * projectTaxRate.rate) : 0;
    const ret = Number(billingForm.retentionAmount) || 0;
    const ant = Number(billingForm.advanceAmount) || 0;
    const newBill: ProjectBillingItem = {
      id: `BILL-${Date.now()}`,
      itemCode: billingForm.itemCode || selectedFolderCode || 'ITEM 01',
      invoiceDate: billingForm.invoiceDate,
      invoiceNumber: billingForm.invoiceNumber.trim(),
      advanceAmount: ant,
      subtotal: sub,
      ivaAmount: iva,
      retentionAmount: ret,
      grandTotal: sub + iva - ret - ant,
      observations: billingForm.observations.trim(),
      paymentDate: billingForm.paymentDate,
      status: 'invoiced',
    };
    const updated = [...billingItems, newBill];
    setBillingItems(updated);
    onUpdateProject?.({ billingItems: updated });
    setBillingForm(emptyBillingForm());
    setIsAddBillingModalOpen(false);
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemForm.concept.trim()) return;
    const baseActual = (Number(itemForm.actualQuantity) || 0) * (Number(itemForm.actualUnitCost) || 0);
    const iva = hasIva ? Math.round(baseActual * projectTaxRate.rate) : 0;
    const entry: CostMatrixItem = {
      id: editingCostItem?.id || `CST-${Date.now()}`,
      itemCode: itemForm.itemCode || selectedFolderCode || 'ITEM 01',
      itemName: itemForm.itemName || itemForm.itemCode || 'ITEM 01',
      category: itemForm.category,
      costType: itemForm.costType,
      concept: itemForm.concept.trim(),
      unit: itemForm.unit || 'unid',
      plannedQuantity: Number(itemForm.plannedQuantity) || 0,
      plannedUnitCost: Number(itemForm.plannedUnitCost) || 0,
      plannedTotal: (Number(itemForm.plannedQuantity) || 0) * (Number(itemForm.plannedUnitCost) || 0),
      actualQuantity: Number(itemForm.actualQuantity) || 0,
      actualUnitCost: Number(itemForm.actualUnitCost) || 0,
      actualTotal: baseActual,
      variance: -(baseActual),
      date: itemForm.date,
      invoiceNumber: itemForm.invoiceNumber.trim(),
      hasIva,
      ivaAmount: iva,
      retentionAmount: Number(itemForm.retentionAmount) || 0,
      observations: itemForm.observations.trim(),
      receiptPhotos: itemForm.receiptPhotos,
    };

    const updated = editingCostItem
      ? costItems.map((c) => (c.id === editingCostItem.id ? entry : c))
      : [...costItems, entry];
    setCostItems(updated);
    onUpdateProject?.({ costMatrix: updated });
    setEditingCostItem(null);
    setItemForm(emptyItemForm());
    setIsAddItemModalOpen(false);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setItemForm((f) => ({ ...f, receiptPhotos: [...f.receiptPhotos, reader.result as string] }));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const allAvailableItems = useMemo(() => {
    const map = new Map<string, { code: string; name: string; budgetPlanned?: number }>();
    projectItems.forEach((f) => {
      map.set(f.code.toUpperCase(), { code: f.code, name: f.name, budgetPlanned: f.budgetPlanned });
    });
    costItems.forEach((c) => {
      if (c.itemCode && !map.has(c.itemCode.toUpperCase())) {
        map.set(c.itemCode.toUpperCase(), { code: c.itemCode, name: c.itemName || c.itemCode, budgetPlanned: 0 });
      }
    });
    billingItems.forEach((b) => {
      if (b.itemCode && !b.itemCode.toUpperCase().startsWith('HITO-') && !map.has(b.itemCode.toUpperCase())) {
        map.set(b.itemCode.toUpperCase(), { code: b.itemCode, name: getItemDisplayName(b.itemCode), budgetPlanned: 0 });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [projectItems, costItems, billingItems]);

  const handleCreateSolpedFromCost = (c: CostMatrixItem) => {
    navigateWithContext('requisiciones', 'create_requisition', {
      projectId: project.id,
      projectCode: project.code,
      itemCode: c.itemCode,
      description: c.concept,
    });
  };

  const handleCreateSolpedFromFolder = (folderCode: string) => {
    navigateWithContext('requisiciones', 'create_requisition', {
      projectId: project.id,
      projectCode: project.code,
      itemCode: folderCode,
    });
  };

  const handleConfirmDeleteFolder = () => {
    if (!folderToDelete) return;
    const codeUpper = folderToDelete.code.toUpperCase();
    const updatedFolders = projectItems.filter((f) => f.id !== folderToDelete.id);
    const updatedCosts = costItems.filter((c) => (c.itemCode || '').toUpperCase() !== codeUpper);
    const updatedBills = billingItems.filter((b) => (b.itemCode || '').toUpperCase() !== codeUpper);
    setProjectItems(updatedFolders);
    setCostItems(updatedCosts);
    setBillingItems(updatedBills);
    onUpdateProject?.({ projectItems: updatedFolders, costMatrix: updatedCosts, billingItems: updatedBills });
    if (selectedFolderCode?.toUpperCase() === codeUpper) setSelectedFolderCode(null);
    setFolderToDelete(null);
    notify?.('info', 'Carpeta Eliminada', `Se eliminó la carpeta ${folderToDelete.code}.`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 border-b border-transparent pb-3">
        {[
          { id: 'dashboard_graficos', label: 'Panel Financiero & EVM', icon: PieChartIcon },
          { id: 'items_costos', label: `Carpetas ITEM & Costos (${allAvailableItems.length})`, icon: Folder },
          { id: 'consolidado_oferta', label: `Presupuesto (${offerBudget.items.length})`, icon: FileSpreadsheet },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeMainView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveMainView(tab.id as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border-none ${
                active
                  ? tab.id === 'dashboard_graficos'
                    ? 'bg-[#D9822B] text-[#181A1F] font-bold shadow-none'
                    : 'bg-[#19679E] text-white shadow-none'
                  : 'bg-[#262930] text-[#9CA3AF] hover:bg-[#31353F] hover:text-[#F3F4F6]'
              }`}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeMainView === 'dashboard_graficos' ? (
        <CostsDashboardView
          project={project}
          tasks={tasks}
          costItems={costItems}
          offerBudget={offerBudget}
          availableItemCodes={allAvailableItems}
          dashboardItemFilter={dashboardItemFilter}
          onChangeItemFilter={setDashboardItemFilter}
          canViewFinancialProfit={canViewFinancialProfit}
          currentTrm={currentTrm}
        />
      ) : activeMainView === 'consolidado_oferta' ? (
        <OfferBudgetConsolidado
          offerBudget={offerBudget}
          taxRateInfo={projectTaxRate}
          onOpenAddModal={() => setIsAddOfferItemModalOpen(true)}
          onEditItem={(index, item) => setEditingOfferItem({ index, item })}
          onDeleteItem={(item) => setOfferItemToDelete(item)}
          onUpdateDescription={(idx, desc) => {
            const newItems = [...offerBudget.items];
            newItems[idx] = { ...newItems[idx], description: desc };
            persistOfferBudget({ ...offerBudget, items: newItems });
          }}
          onToggleItemIva={handleToggleOfferItemIva}
          onUpdateItemValue={handleUpdateOfferBudgetValue}
          onToggleProfitIva={handleToggleOfferProfitIva}
          onUpdateProfit={handleUpdateOfferProfit}
        />
      ) : (
        <CostMatrixTables
          project={project}
          projectItems={projectItems}
          allAvailableItems={allAvailableItems}
          costItems={costItems}
          billingItems={billingItems}
          selectedFolderCode={selectedFolderCode}
          onSelectFolder={setSelectedFolderCode}
          onOpenCreateFolder={() => setIsCreateFolderModalOpen(true)}
          onDeleteFolder={(folder) => setFolderToDelete(folder)}
          onOpenAddCost={(costType, folderCode) => {
            setEditingCostItem(null);
            setItemForm({
              ...emptyItemForm(),
              itemCode: folderCode,
              itemName: allAvailableItems.find((it) => it.code.toUpperCase() === folderCode.toUpperCase())?.name || folderCode,
              costType,
            });
            setHasIva(true);
            setIsAddItemModalOpen(true);
          }}
          onEditCostItem={(c) => {
            setEditingCostItem(c);
            setItemForm({
              ...emptyItemForm(),
              ...c,
              itemCode: c.itemCode || selectedFolderCode || '',
              itemName: c.itemName || selectedFolderCode || '',
              date: c.date || new Date().toISOString().split('T')[0],
              invoiceNumber: c.invoiceNumber || '',
              ivaAmount: c.ivaAmount || 0,
              retentionAmount: c.retentionAmount || 0,
              observations: c.observations || '',
              splitPercentage: c.splitPercentage || 100,
              splitWithProjectCode: c.splitWithProjectCode || '',
              receiptPhotos: c.receiptPhotos || [],
            });
            setHasIva(c.hasIva !== undefined ? c.hasIva : Boolean(c.ivaAmount && c.ivaAmount > 0));
            setIsAddItemModalOpen(true);
          }}
          onDeleteCostItem={(c) => setItemToDelete(c)}
          onCreateSolpedFromCost={handleCreateSolpedFromCost}
          onCreateSolpedFromFolder={handleCreateSolpedFromFolder}
          onOpenAddBilling={(folderCode) => {
            setBillingForm({ ...emptyBillingForm(), itemCode: folderCode });
            setBillingHasIva(true);
            setIsAddBillingModalOpen(true);
          }}
          onDeleteBilling={(b) => setBillingToDelete(b)}
          onViewReceiptPhotos={(payload) => {
            setViewingReceiptPhotos(payload);
            setActivePhotoIndex(0);
            setPhotoZoom(1);
          }}
          navigateWithContext={navigateWithContext}
          taxRateLabel={projectTaxRate.label}
        />
      )}

      <CostEntryModals
        projectTaxRate={projectTaxRate}
        allAvailableItems={allAvailableItems}
        isCreateFolderModalOpen={isCreateFolderModalOpen}
        onCloseCreateFolder={() => setIsCreateFolderModalOpen(false)}
        folderForm={folderForm}
        setFolderForm={setFolderForm}
        onSubmitCreateFolder={handleCreateFolder}
        isAddBillingModalOpen={isAddBillingModalOpen}
        onCloseAddBilling={() => setIsAddBillingModalOpen(false)}
        billingForm={billingForm}
        setBillingForm={setBillingForm}
        billingHasIva={billingHasIva}
        setBillingHasIva={setBillingHasIva}
        onSubmitAddBilling={handleAddBilling}
        isAddItemModalOpen={isAddItemModalOpen}
        onCloseAddItem={() => { setIsAddItemModalOpen(false); setEditingCostItem(null); }}
        editingCostItem={editingCostItem}
        itemForm={itemForm}
        setItemForm={setItemForm}
        hasIva={hasIva}
        setHasIva={setHasIva}
        onPhotoUpload={handlePhotoUpload}
        onRemovePhoto={(idx) => setItemForm((f) => ({ ...f, receiptPhotos: f.receiptPhotos.filter((_, i) => i !== idx) }))}
        onSubmitAddItem={handleAddItem}
        isAddOfferItemModalOpen={isAddOfferItemModalOpen}
        onCloseAddOfferItem={() => setIsAddOfferItemModalOpen(false)}
        offerItemForm={offerItemForm}
        setOfferItemForm={setOfferItemForm}
        onSubmitAddOfferItem={handleAddOfferItem}
        editingOfferItem={editingOfferItem}
        setEditingOfferItem={setEditingOfferItem}
        onSubmitEditOfferItem={handleSaveEditedOfferItem}
        viewingReceiptPhotos={viewingReceiptPhotos}
        onClosePhotoViewer={() => setViewingReceiptPhotos(null)}
        activePhotoIndex={activePhotoIndex}
        setActivePhotoIndex={setActivePhotoIndex}
        photoZoom={photoZoom}
        setPhotoZoom={setPhotoZoom}
        itemToDelete={itemToDelete}
        onCancelDeleteItem={() => setItemToDelete(null)}
        onConfirmDeleteItem={() => {
          if (!itemToDelete) return;
          const updated = costItems.filter((c) => c.id !== itemToDelete.id);
          setCostItems(updated);
          onUpdateProject?.({ costMatrix: updated });
          setItemToDelete(null);
        }}
        folderToDelete={folderToDelete}
        onCancelDeleteFolder={() => setFolderToDelete(null)}
        onConfirmDeleteFolder={handleConfirmDeleteFolder}
        billingToDelete={billingToDelete}
        onCancelDeleteBilling={() => setBillingToDelete(null)}
        onConfirmDeleteBilling={() => {
          if (!billingToDelete) return;
          const updated = billingItems.filter((b) => b.id !== billingToDelete.id);
          setBillingItems(updated);
          onUpdateProject?.({ billingItems: updated });
          setBillingToDelete(null);
        }}
        offerItemToDelete={offerItemToDelete}
        onCancelDeleteOfferItem={() => setOfferItemToDelete(null)}
        onConfirmDeleteOfferItem={handleConfirmDeleteOfferItem}
      />
    </div>
  );
};
