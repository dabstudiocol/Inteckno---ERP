import React, { useState, useRef } from 'react';
import { Camera, Sparkles, FileText, Wallet } from 'lucide-react';
import { useErp, ensureProjectItems } from '../../core/storage/erpStore';
import { hasSubPermission } from '../../core/auth/rbac';
import { ExpenseEntry, ExpenseCategory, InvoiceLineItem } from '../../types';
import {
  analyzeInvoiceReceiptImage,
  getGeminiApiKey,
  ExtractedExpenseData,
} from '../../core/services/aiVisionExpenseService';
import { getExpensesModuleConfig, ExpensesModuleConfig } from '../../core/services/moduleConfigService';
import { ExpensesConfigModal } from './ExpensesConfigModal';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { ExpenseCreateModal } from './components/ExpenseCreateModal';
import { ExpenseDetailModal } from './components/ExpenseDetailModal';
import { ExpensesTableSection } from './components/ExpensesTableSection';
import { SmartProjectItemSelect } from '../../components/common/SmartProjectItemSelect';
import { TabPettyCash } from './components/TabPettyCash';
import { DataOriginTooltip } from '../../components/common/DataOriginTooltip';

export const ExpensesModule: React.FC = () => {
  const { expenses, projects, users, employees, partners, currentUser, submitExpense, approveExpense, deleteExpense, notify, navigationContext, clearNavigationContext, navigateWithContext } = useErp();

  // Pestaña Activa: Comprobantes Generales vs Caja Menor
  const [activeTab, setActiveTab] = useState<'comprobantes' | 'caja_menor'>('comprobantes');

  // Configuración dinámica del módulo (Sedes, Métodos de Pago, Rubros)
  const [moduleConfig, setModuleConfig] = useState<ExpensesModuleConfig>(getExpensesModuleConfig());
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<ExpenseEntry | null>(null);

  // Modales
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewingExpense, setViewingExpense] = useState<ExpenseEntry | null>(null);

  // Responsable / Técnico del Gasto (Interconexión RRHH)
  const [selectedUserId, setSelectedUserId] = useState<string>(currentUser.id);

  // Lista unificada de colaboradores (Usuarios de sistema + Personal registrado en Talento Humano)
  const collaboratorsList = React.useMemo(() => {
    const map = new Map<string, { id: string; name: string; role: string }>();
    users.forEach((u) => {
      map.set(u.id, {
        id: u.id,
        name: u.name,
        role: u.roleLabel || u.department || 'Colaborador ITK',
      });
    });
    employees.forEach((emp) => {
      if (!map.has(emp.id)) {
        map.set(emp.id, {
          id: emp.id,
          name: emp.name,
          role: emp.role || emp.department || 'Técnico de Campo',
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [users, employees]);

  // Estado del Formulario
  const [imputationType, setImputationType] = useState<'proyecto' | 'oficina'>('proyecto');
  const [selectedProjectId, setSelectedProjectId] = useState('');

  React.useEffect(() => {
    if (navigationContext && (navigationContext.targetModule === 'gastos' || navigationContext.targetModule === 'expenses')) {
      if (navigationContext.action === 'create_expense') {
        const pid = navigationContext.data?.projectId;
        if (pid) {
          setImputationType('proyecto');
          setSelectedProjectId(pid);
          setIsModalOpen(true);
          clearNavigationContext();
        }
      }
    }
  }, [navigationContext, clearNavigationContext]);
  const [selectedOfficeId, setSelectedOfficeId] = useState(
    moduleConfig.offices[0]?.id || ''
  );
  const [category, setCategory] = useState<string>(
    moduleConfig.categories[0]?.key || 'viaticos_alimentacion'
  );

  // Datos Contables de la Factura
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>('');
  const [selectedItemCode, setSelectedItemCode] = useState<string>('');
  const [selectedCostMatrixItemId, setSelectedCostMatrixItemId] = useState<string>('');
  const [supplierName, setSupplierName] = useState<string>('');
  const [supplierTaxId, setSupplierTaxId] = useState<string>('');
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [expenseDate, setExpenseDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<string>(
    moduleConfig.paymentMethods[0]?.name || 'Caja Menor'
  );
  const [receiptNumber, setReceiptNumber] = useState<string>('');
  const [expenseAttachmentName, setExpenseAttachmentName] = useState<string>('');

  // Líneas de detalle de la factura (Productos / Servicios)
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>([]);

  // Desglose de totales
  const [subtotal, setSubtotal] = useState<number>(0);
  const [discount, setDiscount] = useState<number>(0);
  const [hasIva, setHasIva] = useState<boolean>(true);
  const [taxAmount, setTaxAmount] = useState<number>(0);
  const [amount, setAmount] = useState<number>(0);
  const [currency, setCurrency] = useState<'COP' | 'USD' | 'EUR'>('COP');
  const [description, setDescription] = useState<string>('');

  // Estado de Imagen y Análisis IA
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isScanningAi, setIsScanningAi] = useState<boolean>(false);
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [aiEngineUsed, setAiEngineUsed] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [formUnlocked, setFormUnlocked] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedProject = projects.find((p) => p.id === selectedProjectId) || projects[0];
  const selectedOffice =
    moduleConfig.offices.find((o) => o.id === selectedOfficeId) || moduleConfig.offices[0];

  // Opciones de ITEM contractual / Rubros de obra del proyecto seleccionado
  const projectItemOptions = React.useMemo(() => {
    if (!selectedProject) return [];
    const itemsMap = new Map<string, { id: string; name: string; code: string; costMatrixItemId?: string }>();
    
    // De los items contractuales del proyecto (projectItems / costMatrix)
    const contractItems = ensureProjectItems(selectedProject);
    contractItems.forEach((it: any) => {
      if (it.code) {
        itemsMap.set(it.code, {
          id: it.code,
          name: `${it.code} — ${it.name}`,
          code: it.code,
        });
      }
    });

    itemsMap.set('INDIRECTO', {
      id: 'INDIRECTO',
      name: '[ Costo Indirecto / Soporte General ]',
      code: 'INDIRECTO',
    });

    // De los rubros en matriz de costos
    ((selectedProject as any).costMatrix || []).forEach((c: any) => {
      if (c.itemCode && !itemsMap.has(c.itemCode)) {
        itemsMap.set(c.itemCode, {
          id: c.itemCode,
          name: `${c.itemCode} — ${c.concept}`,
          code: c.itemCode,
          costMatrixItemId: c.id,
        });
      }
    });

    return Array.from(itemsMap.values());
  }, [selectedProject]);

  // Limpiar y resetear el modal al abrir
  const handleOpenNewExpenseModal = () => {
    setReceiptImage(null);
    setUploadedFile(null);
    setSelectedPartnerId('');
    setSelectedItemCode('');
    setSelectedCostMatrixItemId('');
    setSupplierName('');
    setSupplierTaxId('');
    setInvoiceNumber('');
    setExpenseDate(new Date().toISOString().split('T')[0]);
    setPaymentMethod(moduleConfig.paymentMethods.find((p) => p.isActive)?.name || 'Efectivo');
    setLineItems([]);
    setSubtotal(0);
    setDiscount(0);
    setHasIva(true);
    setTaxAmount(0);
    setAmount(0);
    setCurrency('COP');
    setDescription('');
    setAiConfidence(null);
    setAiEngineUsed(null);
    setAiError(null);
    setFormUnlocked(false);
    setIsModalOpen(true);
  };

  // Aplicar datos extraídos por IA o de un ejemplo
  const applyExtractedData = (data: ExtractedExpenseData, previewUrl: string, modelName?: string) => {
    setReceiptImage(previewUrl);
    setSupplierName(data.supplierName || '');
    setSupplierTaxId(data.supplierTaxId || '');
    setInvoiceNumber(data.invoiceNumber || '');
    setExpenseDate(data.date || new Date().toISOString().split('T')[0]);
    if (data.paymentMethod) setPaymentMethod(data.paymentMethod);
    setLineItems(data.items && data.items.length > 0 ? data.items : []);
    setSubtotal(data.subtotal || 0);
    setDiscount(data.discount || 0);
    setTaxAmount(data.taxAmount || 0);
    setAmount(data.amount || 0);
    setCurrency(data.currency || 'COP');
    if (data.category) setCategory(data.category);
    setDescription(data.suggestedDescription || '');
    if (data.imputationType) {
      setImputationType(data.imputationType);
    }
    setAiConfidence(data.confidence);
    setAiEngineUsed(modelName || 'Google Gemini 3.5 Flash Lite (Google AI Pro)');
    setAiError(null);
    setFormUnlocked(true);
  };

  // Manejador cuando el usuario selecciona un archivo
  const handleFileSelected = (file: File) => {
    const isImage = file && file.type.startsWith('image/');
    const isPdf = file && (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));

    if (!file || (!isImage && !isPdf)) {
      notify('warning', 'Formato no válido', 'Por favor selecciona una factura electrónica en PDF o una foto legible (JPG, PNG).');
      return;
    }

    setUploadedFile(file);
    setAiError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setReceiptImage(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  // Ejecutar el análisis con IA (Google Gemini Vision)
  const handleRunAiAnalysis = async () => {
    if (!uploadedFile && !receiptImage) {
      notify('warning', 'Comprobante requerido', 'Primero debes subir o tomar una foto de la factura.');
      return;
    }

    if (!getGeminiApiKey()) {
      setAiError('Inicia sesión con tu cuenta corporativa para analizar la factura mediante el Proxy Seguro de IA.');
      return;
    }

    setIsScanningAi(true);
    setAiError(null);

    try {
      const dummyFile = uploadedFile || new File(['sample'], 'factura.jpg', { type: 'image/jpeg' });
      const result = await analyzeInvoiceReceiptImage(dummyFile, receiptImage!);
      applyExtractedData(result, receiptImage!, result.modelUsed || 'Google Gemini 3.5 Flash Lite (Google AI Pro)');
    } catch (err: any) {
      console.error('Error al analizar factura con Gemini:', err);
      if (err.message === 'MISSING_API_KEY') {
        setAiError('El secreto GEMINI_API_KEY debe estar configurado en Cloud Secret Manager por el administrador TI.');
      } else {
        setAiError(`Error al conectar con Proxy IA: ${err.message || 'Verifica tu sesión y conexión.'}`);
      }
    } finally {
      setIsScanningAi(false);
    }
  };

  // Activar modo manual (el usuario escribe todo a mano)
  const handleUnlockManualForm = () => {
    setFormUnlocked(true);
    if (lineItems.length === 0) {
      setLineItems([
        {
          id: `item-${Date.now()}-1`,
          description: '',
          quantity: 1,
          unitPrice: 0,
          total: 0,
        },
      ]);
    }
  };

  // Control de líneas de la factura
  const handleAddLineItem = () => {
    const newItem: InvoiceLineItem = {
      id: `item-${Date.now()}-${lineItems.length + 1}`,
      description: '',
      quantity: 1,
      unitPrice: 0,
      total: 0,
    };
    setLineItems([...lineItems, newItem]);
  };

  const handleUpdateLineItem = (id: string, field: keyof InvoiceLineItem, value: any) => {
    const updated = lineItems.map((item) => {
      if (item.id === id) {
        const next = { ...item, [field]: value };
        if (field === 'quantity' || field === 'unitPrice') {
          const qty = field === 'quantity' ? Number(value) || 0 : item.quantity;
          const price = field === 'unitPrice' ? Number(value) || 0 : item.unitPrice;
          next.total = qty * price;
        }
        return next;
      }
      return item;
    });

    setLineItems(updated);
    const newSubtotal = updated.reduce((acc, it) => acc + (it.total || 0), 0);
    setSubtotal(newSubtotal);
    setAmount(newSubtotal - discount + taxAmount);
  };

  const handleRemoveLineItem = (id: string) => {
    const updated = lineItems.filter((it) => it.id !== id);
    setLineItems(updated);
    const newSubtotal = updated.reduce((acc, it) => acc + (it.total || 0), 0);
    setSubtotal(newSubtotal);
    setAmount(newSubtotal - discount + taxAmount);
  };

  const handleSubtotalChange = (val: number) => { setSubtotal(val); setAmount(Math.max(0, val - discount + (hasIva ? taxAmount : 0))); };
  const handleDiscountChange = (val: number) => { setDiscount(val); setAmount(Math.max(0, subtotal - val + (hasIva ? taxAmount : 0))); };
  const handleTaxChange = (val: number) => { setTaxAmount(val); setAmount(Math.max(0, subtotal - discount + (hasIva ? val : 0))); };

  const handleToggleIva = (withIva: boolean) => {
    setHasIva(withIva);
    if (!withIva) {
      setTaxAmount(0);
      setAmount(Math.max(0, subtotal - discount));
    } else {
      const calcIva = Math.round(Math.max(0, subtotal - discount) * 0.19);
      setTaxAmount(calcIva);
      setAmount(Math.max(0, subtotal - discount + calcIva));
    }
  };

  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) handleFileSelected(e.dataTransfer.files[0]);
  };
  const getCategoryLabel = (catKey: string): string =>
    moduleConfig.categories.find((c) => c.key === catKey)?.label || 'Gasto Operativo';

  // Radicar el gasto en el store del ERP
  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();

    if (!supplierName) {
      notify('warning', 'Proveedor requerido', 'Por favor ingresa el nombre del establecimiento comercial.');
      return;
    }

    if (amount <= 0) {
      notify('warning', 'Importe inválido', 'El monto total de la factura debe ser mayor a cero.');
      return;
    }

    const isProject = imputationType === 'proyecto';
    const costCenter = isProject ? selectedProject?.costCenter || 'CC-PROY' : selectedOffice?.code || 'ADM-MED-01';

    const respCollab = collaboratorsList.find((c) => c.id === selectedUserId) || {
      id: currentUser.id,
      name: currentUser.name,
    };

    submitExpense({
      userId: respCollab.id,
      userName: respCollab.name,
      imputationType,
      projectId: isProject ? selectedProject?.id : undefined,
      projectCode: isProject ? selectedProject?.code : undefined,
      itemCode: isProject && selectedItemCode ? selectedItemCode : undefined,
      costMatrixItemId: isProject && selectedCostMatrixItemId ? selectedCostMatrixItemId : undefined,
      partnerId: selectedPartnerId || undefined,
      costCenter,
      date: expenseDate || new Date().toISOString().split('T')[0],
      category: category as ExpenseCategory,
      categoryLabel: getCategoryLabel(category),
      amount: Number(amount),
      currency,
      receiptPhotoUrl: receiptImage || undefined,
      supplierName: supplierName || undefined,
      supplierTaxId: supplierTaxId || undefined,
      invoiceNumber: invoiceNumber || undefined,
      subtotal,
      discount,
      taxAmount,
      paymentMethod,
      items: lineItems,
      aiExtracted: Boolean(aiConfidence),
      description: description || `Gasto en ${supplierName} imputado a ${isProject ? selectedProject?.code : selectedOffice?.name}.`,
    });

    setIsModalOpen(false);
  };

  const isFinanceOrLeader =
    currentUser.role === 'gerente_administrativa' ||
    currentUser.role === 'gerente_general' ||
    currentUser.role === 'lider_proyectos';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Encabezado y Acciones */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900 tracking-tight">Control de Gastos y Viáticos con IA</h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#00668F] text-white text-[10px] font-extrabold shadow-2xs">
              <Sparkles size={11} /> Google Gemini 3.5
            </span>
          </div>
          <p className="text-xs text-gray-500 font-medium mt-0.5">
            Escanea cualquier factura, extrae el detalle de productos, impuestos y asigna a Proyecto STC o Gasto de Oficina.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleOpenNewExpenseModal}
            className="px-4 py-2 rounded-full bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 active:scale-95"
          >
            <Camera size={16} />
            <span>Subir Factura / Gasto</span>
          </button>
        </div>
      </div>

      {/* Selector de Pestañas: Comprobantes Generales vs Caja Menor & Gastos Menores */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        {hasSubPermission(currentUser?.role || '', 'gastos', 'comprobantes') && (
          <button
            onClick={() => setActiveTab('comprobantes')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'comprobantes'
                ? 'border-[#00668F] text-[#00668F] bg-sky-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <FileText size={15} />
            <span>Comprobantes & Facturas ({expenses.length})</span>
          </button>
        )}

        {hasSubPermission(currentUser?.role || '', 'gastos', 'caja_menor') && (
          <button
            onClick={() => setActiveTab('caja_menor')}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'caja_menor'
                ? 'border-[#00668F] text-[#00668F] bg-sky-50/50'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <Wallet size={15} />
            <span>Caja Menor & Gastos Menores</span>
          </button>
        )}
      </div>

      {activeTab === 'caja_menor' ? (
        <TabPettyCash
          expenses={expenses}
          projects={projects}
          currentUser={currentUser}
          onSubmitExpense={submitExpense}
          onApproveExpense={approveExpense}
          onDeleteExpense={(id) => {
            const exp = expenses.find((e) => e.id === id);
            if (exp) setExpenseToDelete(exp);
          }}
        />
      ) : (
        <ExpensesTableSection
          expenses={expenses}
          currentUser={currentUser}
          isFinanceOrLeader={isFinanceOrLeader}
          onOpenNewExpenseModal={handleOpenNewExpenseModal}
          onViewExpense={(exp) => setViewingExpense(exp)}
          onApproveExpense={approveExpense}
          onDeleteExpense={(exp) => setExpenseToDelete(exp)}
          onNavigateProjectCosts={(projectId) => navigateWithContext('proyectos', 'view_project', { projectId, tab: 'costs' })}
        />
      )}

      <ExpenseCreateModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onOpenConfig={() => setIsConfigModalOpen(true)}
        fileInputRef={fileInputRef}
        isDragging={isDragging}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onFileSelected={handleFileSelected}
        receiptImage={receiptImage}
        uploadedFile={uploadedFile}
        aiConfidence={aiConfidence}
        aiEngineUsed={aiEngineUsed}
        isScanningAi={isScanningAi}
        aiError={aiError}
        onRunAiAnalysis={handleRunAiAnalysis}
        formUnlocked={formUnlocked}
        onUnlockManualForm={handleUnlockManualForm}
        onSubmit={handleCreateExpense}
        imputationType={imputationType}
        setImputationType={setImputationType}
        category={category}
        setCategory={setCategory}
        moduleConfig={moduleConfig}
        projects={projects}
        selectedProject={selectedProject}
        selectedProjectId={selectedProjectId}
        setSelectedProjectId={setSelectedProjectId}
        selectedUserId={selectedUserId}
        setSelectedUserId={setSelectedUserId}
        selectedItemCode={selectedItemCode}
        setSelectedItemCode={setSelectedItemCode}
        projectItemOptions={projectItemOptions}
        setSelectedCostMatrixItemId={setSelectedCostMatrixItemId}
        selectedOffice={selectedOffice}
        selectedOfficeId={selectedOfficeId}
        setSelectedOfficeId={setSelectedOfficeId}
        collaboratorsList={collaboratorsList}
        partners={partners}
        supplierName={supplierName}
        setSupplierName={setSupplierName}
        setSelectedPartnerId={setSelectedPartnerId}
        supplierTaxId={supplierTaxId}
        setSupplierTaxId={setSupplierTaxId}
        invoiceNumber={invoiceNumber}
        setInvoiceNumber={setInvoiceNumber}
        expenseDate={expenseDate}
        setExpenseDate={setExpenseDate}
        paymentMethod={paymentMethod}
        setPaymentMethod={setPaymentMethod}
        receiptNumber={receiptNumber}
        setReceiptNumber={setReceiptNumber}
        expenseAttachmentName={expenseAttachmentName}
        setExpenseAttachmentName={setExpenseAttachmentName}
        lineItems={lineItems}
        onAddLineItem={handleAddLineItem}
        onUpdateLineItem={handleUpdateLineItem}
        onRemoveLineItem={handleRemoveLineItem}
        subtotal={subtotal}
        onSubtotalChange={handleSubtotalChange}
        discount={discount}
        onDiscountChange={handleDiscountChange}
        hasIva={hasIva}
        onToggleIva={handleToggleIva}
        taxAmount={taxAmount}
        onTaxChange={handleTaxChange}
        currency={currency}
        setCurrency={setCurrency}
        amount={amount}
        description={description}
        setDescription={setDescription}
      />

      <ExpenseDetailModal
        expense={viewingExpense}
        onClose={() => setViewingExpense(null)}
      />

      {/* ============================================================== */}
      {/* MODAL DE CONFIGURACIÓN DEL MÓDULO (SEDES, PAGOS, CATEGORÍAS, IA)*/}
      {/* ============================================================== */}
      <ExpensesConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        config={moduleConfig}
        onConfigUpdated={(newCfg) => setModuleConfig(newCfg)}
      />

      {/* ============================================================== */}
      {/* MODAL BLINDADO POKA-YOKE: CONFIRMACIÓN DE ELIMINACIÓN DE GASTO */}
      {/* ============================================================== */}
      <ConfirmDeleteModal
        isOpen={Boolean(expenseToDelete)}
        title="¿Eliminar Registro de Gasto / Factura?"
        itemName={expenseToDelete ? `${expenseToDelete.categoryLabel || expenseToDelete.description} ($${Number(expenseToDelete.amount).toLocaleString()} COP)` : ''}
        description="Esta acción eliminará el gasto registrado de los libros y de la imputación financiera. Se recomienda verificar si ya fue legalizado o pagado."
        confirmText="Eliminar Gasto"
        onConfirm={() => {
          if (expenseToDelete) {
            deleteExpense(expenseToDelete.id);
            setExpenseToDelete(null);
          }
        }}
        onCancel={() => setExpenseToDelete(null)}
      />
    </div>
  );
};
