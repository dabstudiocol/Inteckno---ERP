import React from 'react';
import {
  Sparkles,
  Settings,
  X,
  FileText,
  Camera,
  CheckCircle2,
  Upload,
  RefreshCw,
  AlertCircle,
  Edit3,
  Briefcase,
  Building,
  Check,
} from 'lucide-react';
import type { InvoiceLineItem, Partner, Project } from '../../../types';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { SmartEmployeeSelect } from '../../../components/common/SmartEmployeeSelect';
import { SmartProjectItemSelect } from '../../../components/common/SmartProjectItemSelect';
import { AttachmentPicker } from '../../../components/common/AttachmentPicker';
import { ExpenseLineItemsSection } from './ExpenseLineItemsSection';

interface ExpenseCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenConfig: () => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  isDragging: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  onFileSelected: (file: File) => void;
  receiptImage: string | null;
  uploadedFile: File | null;
  aiConfidence: number | null;
  aiEngineUsed: string;
  isScanningAi: boolean;
  aiError: string | null;
  onRunAiAnalysis: () => void;
  formUnlocked: boolean;
  onUnlockManualForm: () => void;
  onSubmit: (e: React.FormEvent) => void;
  imputationType: 'proyecto' | 'oficina';
  setImputationType: (v: 'proyecto' | 'oficina') => void;
  category: string;
  setCategory: (v: any) => void;
  moduleConfig: any;
  projects: Project[];
  selectedProject: Project | undefined;
  selectedProjectId: string;
  setSelectedProjectId: (v: string) => void;
  selectedUserId: string;
  setSelectedUserId: (v: string) => void;
  selectedItemCode: string;
  setSelectedItemCode: (v: string) => void;
  projectItemOptions: any[];
  setSelectedCostMatrixItemId: (v: string) => void;
  selectedOffice: any;
  selectedOfficeId: string;
  setSelectedOfficeId: (v: string) => void;
  collaboratorsList: any[];
  partners: Partner[];
  supplierName: string;
  setSupplierName: (v: string) => void;
  setSelectedPartnerId: (v: string) => void;
  supplierTaxId: string;
  setSupplierTaxId: (v: string) => void;
  invoiceNumber: string;
  setInvoiceNumber: (v: string) => void;
  expenseDate: string;
  setExpenseDate: (v: string) => void;
  paymentMethod: string;
  setPaymentMethod: (v: string) => void;
  receiptNumber: string;
  setReceiptNumber: (v: string) => void;
  expenseAttachmentName: string;
  setExpenseAttachmentName: (v: string) => void;
  lineItems: InvoiceLineItem[];
  onAddLineItem: () => void;
  onUpdateLineItem: (id: string, field: keyof InvoiceLineItem, value: any) => void;
  onRemoveLineItem: (id: string) => void;
  subtotal: number;
  onSubtotalChange: (val: number) => void;
  discount: number;
  onDiscountChange: (val: number) => void;
  hasIva: boolean;
  onToggleIva: (withIva: boolean) => void;
  taxAmount: number;
  onTaxChange: (val: number) => void;
  currency: string;
  setCurrency: (v: any) => void;
  amount: number;
  description: string;
  setDescription: (v: string) => void;
}

export const ExpenseCreateModal: React.FC<ExpenseCreateModalProps> = (p) => {
  if (!p.isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-3xl bg-white rounded-[28px] p-6 shadow-2xl space-y-5 my-8 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#00668F] text-white flex items-center justify-center shadow-xs">
              <Sparkles size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Registro de Factura y Comprobante</h3>
              <p className="text-xs text-gray-500 font-medium">
                Sube la foto para que la IA extraiga los datos o añade la información manualmente
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={p.onOpenConfig}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Settings size={13} className="text-[#00668F]" />
              <span>Configuración</span>
            </button>
            <button
              type="button"
              onClick={p.onClose}
              className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 hover:text-gray-800 flex items-center justify-center cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <div
            onDragOver={p.onDragOver}
            onDragLeave={p.onDragLeave}
            onDrop={p.onDrop}
            onClick={() => p.fileInputRef.current?.click()}
            className={`relative p-5 rounded-2xl cursor-pointer transition-all border-2 border-dashed ${
              p.isDragging ? 'border-[#00668F] bg-sky-50' : p.receiptImage ? 'border-emerald-300 bg-slate-50' : 'border-gray-200 bg-slate-50 hover:bg-slate-100'
            }`}
          >
            <input
              ref={p.fileInputRef}
              type="file"
              accept="image/*,application/pdf,.pdf"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) p.onFileSelected(e.target.files[0]);
              }}
            />
            <div className="flex flex-col sm:flex-row items-center gap-4">
              {p.receiptImage ? (
                <div className="w-20 h-20 rounded-xl overflow-hidden shadow-2xs bg-white shrink-0 flex items-center justify-center border border-gray-200">
                  {p.uploadedFile?.type === 'application/pdf' || p.uploadedFile?.name.toLowerCase().endsWith('.pdf') ? (
                    <div className="flex flex-col items-center justify-center text-rose-600 p-1 text-center">
                      <FileText size={26} />
                      <span className="text-[9px] font-bold text-gray-700 mt-0.5 truncate max-w-[70px]">PDF Factura</span>
                    </div>
                  ) : (
                    <img src={p.receiptImage} alt="Comprobante" className="w-full h-full object-cover" />
                  )}
                </div>
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-white shadow-2xs flex items-center justify-center text-[#00668F] shrink-0">
                  <Camera size={30} />
                </div>
              )}
              <div className="text-center sm:text-left flex-1">
                <span className="font-bold text-gray-900 block text-sm">
                  {p.receiptImage ? 'Foto de factura cargada con éxito' : 'Tomar foto o arrastrar factura'}
                </span>
                <p className="text-xs text-gray-500 font-medium mt-0.5">
                  {p.receiptImage ? 'Haz clic para cambiar la imagen o procesarla.' : 'Soporta fotos en campo, JPG, PNG o PDF.'}
                </p>
                {p.aiConfidence && (
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                    <CheckCircle2 size={14} /> Factura leída por {p.aiEngineUsed} (Confianza: {p.aiConfidence}%)
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  p.fileInputRef.current?.click();
                }}
                className="px-4 py-2 rounded-full bg-white hover:bg-slate-200 text-slate-700 text-xs font-bold shadow-2xs flex items-center gap-1.5 cursor-pointer"
              >
                <Upload size={14} className="text-[#00668F]" />
                <span>{p.receiptImage ? 'Cambiar Foto' : 'Examinar Foto'}</span>
              </button>
            </div>
            {p.isScanningAi && (
              <div className="absolute inset-0 bg-[#00668F]/95 backdrop-blur-xs rounded-2xl flex flex-col items-center justify-center text-white p-4">
                <div className="flex items-center gap-2.5 font-bold text-sm">
                  <RefreshCw size={18} className="animate-spin" />
                  <span>Google Gemini Vision leyendo factura...</span>
                </div>
              </div>
            )}
          </div>

          {p.aiError && (
            <div className="p-3 rounded-2xl bg-amber-50 text-amber-900 text-xs font-medium flex items-start justify-between gap-3">
              <div className="flex items-start gap-2">
                <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <span>{p.aiError}</span>
              </div>
              <button type="button" onClick={p.onOpenConfig} className="shrink-0 px-3 py-1 rounded-xl bg-amber-600 text-white font-bold text-[11px]">
                Configurar Clave
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={p.onRunAiAnalysis}
              disabled={!p.receiptImage || p.isScanningAi}
              className={`py-3 px-4 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-xs ${
                !p.receiptImage ? 'bg-slate-100 text-gray-400 cursor-not-allowed' : 'bg-[#00668F] hover:bg-[#005073] text-white cursor-pointer'
              }`}
            >
              <Sparkles size={16} />
              <span>Leer Factura con IA (Google Gemini)</span>
            </button>
            <button
              type="button"
              onClick={p.onUnlockManualForm}
              className={`py-3 px-4 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 shadow-2xs cursor-pointer ${
                p.formUnlocked ? 'bg-slate-200 text-gray-800' : 'bg-white hover:bg-slate-100 text-gray-700'
              }`}
            >
              <Edit3 size={15} />
              <span>Añadir información a mano</span>
            </button>
          </div>
        </div>

        {p.formUnlocked && (
          <form onSubmit={p.onSubmit} className="space-y-4 text-xs pt-3 border-t border-gray-100">
            <div className="bg-slate-50 p-3.5 rounded-2xl space-y-2.5">
              <label className="block font-bold text-gray-800 text-[11px] uppercase tracking-wide">Destino del Gasto</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    p.setImputationType('proyecto');
                    if (p.category === 'gastos_oficina') p.setCategory(p.moduleConfig.categories[0]?.key || 'viaticos_alimentacion');
                  }}
                  className={`py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer ${
                    p.imputationType === 'proyecto' ? 'bg-[#00668F] text-white' : 'bg-white text-gray-600'
                  }`}
                >
                  <Briefcase size={14} /> <span>Proyecto STC (Obra/Campo)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    p.setImputationType('oficina');
                    const ofCat = p.moduleConfig.categories.find((c: any) => c.key === 'gastos_oficina');
                    if (ofCat) p.setCategory('gastos_oficina');
                  }}
                  className={`py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer ${
                    p.imputationType === 'oficina' ? 'bg-[#00668F] text-white' : 'bg-white text-gray-600'
                  }`}
                >
                  <Building size={14} /> <span>Gasto General de Oficina / Sede</span>
                </button>
              </div>

              {p.imputationType === 'proyecto' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <CreatableSelect
                      label="Asignar al Proyecto STC"
                      required
                      value={p.selectedProject ? `${p.selectedProject.code} — ${p.selectedProject.name}` : ''}
                      onChange={(val) => {
                        const match = p.projects.find((pr) => `${pr.code} — ${pr.name}`.toLowerCase() === val.toLowerCase() || pr.id === val);
                        p.setSelectedProjectId(match ? match.id : '');
                      }}
                      options={p.projects.map((pr) => ({ id: pr.id, name: `${pr.code} — ${pr.name}`, code: pr.costCenter }))}
                      placeholder="Buscar o seleccionar proyecto..."
                      inputClassName="bg-white"
                    />
                    <SmartEmployeeSelect
                      label="Empleado Responsable del Gasto"
                      value={p.selectedUserId}
                      onChange={(empId, empObj) => p.setSelectedUserId(empObj ? `${empObj.name} (${empObj.jobTitle})` : empId)}
                      placeholder="Seleccionar empleado..."
                    />
                  </div>
                  <SmartProjectItemSelect
                    label="Carpeta Contractual / Ítem Presupuestal"
                    projectId={p.selectedProject?.id || p.selectedProjectId}
                    value={p.selectedItemCode}
                    onChange={(code) => {
                      p.setSelectedItemCode(code);
                      const match = p.projectItemOptions.find((o) => o.code.toUpperCase() === code.toUpperCase() || o.id === code);
                      if (match?.costMatrixItemId) p.setSelectedCostMatrixItemId(match.costMatrixItemId);
                      else {
                        const matrixMatch = ((p.selectedProject as any)?.costMatrix || []).find((c: any) => c.itemCode?.toUpperCase() === code.toUpperCase());
                        p.setSelectedCostMatrixItemId(matrixMatch?.id || '');
                      }
                    }}
                    placeholder="Vincular a ITEM de obra..."
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <CreatableSelect
                    label="Sede / Oficina Administrativa"
                    required
                    value={p.selectedOffice ? `${p.selectedOffice.name} — Código: ${p.selectedOffice.code}` : ''}
                    onChange={(val) => {
                      const match = p.moduleConfig.offices.find(
                        (o: any) => `${o.name} — Código: ${o.code}`.toLowerCase() === val.toLowerCase() || o.id === val || o.name.toLowerCase() === val.toLowerCase()
                      );
                      if (match) p.setSelectedOfficeId(match.id);
                    }}
                    options={p.moduleConfig.offices.filter((o: any) => o.isActive).map((o: any) => ({ id: o.id, name: `${o.name} — Código: ${o.code}`, code: o.code }))}
                    placeholder="Seleccionar sede..."
                    inputClassName="bg-white"
                  />
                  <CreatableSelect
                    label="Empleado Responsable del Gasto"
                    required
                    value={p.selectedUserId}
                    onChange={p.setSelectedUserId}
                    options={p.collaboratorsList.map((c) => ({ id: c.id, name: `${c.name} (${c.role})`, code: c.role }))}
                    placeholder="Seleccionar empleado..."
                    inputClassName="bg-white"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-bold text-gray-700 mb-1">Empresa o Establecimiento *</label>
                <CreatableSelect
                  value={p.supplierName}
                  onChange={(val) => {
                    p.setSupplierName(val);
                    const matched = (p.partners || []).find((pt) => pt.name.toLowerCase() === val.toLowerCase() || pt.id === val);
                    if (matched) {
                      p.setSelectedPartnerId(matched.id);
                      p.setSupplierName(matched.name);
                      if (matched.nit || matched.taxId) p.setSupplierTaxId(matched.nit || matched.taxId || '');
                    } else p.setSelectedPartnerId('');
                  }}
                  options={(p.partners || []).map((pt) => ({ id: pt.id, name: `${pt.name}${pt.nit || pt.taxId ? ` (${pt.nit || pt.taxId})` : ''}`, code: pt.nit || pt.taxId }))}
                  allowCustomText={true}
                  placeholder="Seleccionar proveedor o escribir..."
                  inputClassName="w-full p-2.5 rounded-xl bg-slate-50 font-medium text-gray-900"
                />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">NIT / Identificación</label>
                <input type="text" value={p.supplierTaxId} onChange={(e) => p.setSupplierTaxId(e.target.value)} placeholder="Ej. 900.567.891-3" className="w-full p-2.5 rounded-xl bg-slate-50 font-medium text-gray-900" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-gray-700 mb-1">N° Factura / Ticket</label>
                <input type="text" value={p.invoiceNumber} onChange={(e) => p.setInvoiceNumber(e.target.value)} placeholder="Ej. FE-84920" className="w-full p-2.5 rounded-xl bg-slate-50 font-medium" />
              </div>
              <div>
                <label className="block font-bold text-gray-700 mb-1">Fecha Factura *</label>
                <input type="date" required value={p.expenseDate} onChange={(e) => p.setExpenseDate(e.target.value)} className="w-full p-2.5 rounded-xl bg-slate-50 font-medium" />
              </div>
              <CreatableSelect
                label="Método de Pago"
                required
                value={p.paymentMethod}
                onChange={p.setPaymentMethod}
                options={p.moduleConfig.paymentMethods.filter((pm: any) => pm.isActive).map((pm: any) => ({ id: pm.id, name: pm.name }))}
                placeholder="Método de pago..."
                allowCustomText={true}
                inputClassName="bg-slate-50"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">N° de Factura / Soporte *</label>
                <input type="text" required value={p.receiptNumber} onChange={(e) => p.setReceiptNumber(e.target.value)} placeholder="Ej. FE-9012" className="w-full p-2.5 rounded-xl bg-slate-50 font-mono text-xs font-semibold" />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Adjuntar Soporte</label>
                <AttachmentPicker fileName={p.expenseAttachmentName} onSelect={(name) => p.setExpenseAttachmentName(name)} />
              </div>
            </div>

            <ExpenseLineItemsSection
              lineItems={p.lineItems}
              onAdd={p.onAddLineItem}
              onUpdate={p.onUpdateLineItem}
              onRemove={p.onRemoveLineItem}
            />

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-2xl">
              <div>
                <label className="block font-bold text-gray-600 mb-1 text-[11px]">Subtotal</label>
                <input type="number" min="0" value={p.subtotal || ''} placeholder="0" onChange={(e) => p.onSubtotalChange(parseFloat(e.target.value) || 0)} className="w-full p-2.5 rounded-xl bg-white font-bold text-right" />
              </div>
              <div>
                <label className="block font-bold text-gray-600 mb-1 text-[11px]">Descuento (-)</label>
                <input type="number" min="0" value={p.discount || ''} placeholder="0" onChange={(e) => p.onDiscountChange(parseFloat(e.target.value) || 0)} className="w-full p-2.5 rounded-xl bg-white font-bold text-rose-700 text-right" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-gray-600 text-[11px]">IVA (+)</label>
                  <button type="button" onClick={() => p.onToggleIva(!p.hasIva)} className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${p.hasIva ? 'bg-sky-100 text-[#00668F]' : 'bg-slate-200 text-slate-600'}`}>
                    {p.hasIva ? 'Con IVA' : 'Sin IVA'}
                  </button>
                </div>
                <input type="number" min="0" disabled={!p.hasIva} value={p.hasIva ? (p.taxAmount || '') : ''} placeholder="0" onChange={(e) => p.onTaxChange(parseFloat(e.target.value) || 0)} className="w-full p-2.5 rounded-xl bg-white font-bold text-sky-800 text-right disabled:opacity-50" />
              </div>
              <div>
                <label className="block font-bold text-gray-900 mb-1 text-[11px]">Gran Total (Solo Lectura)</label>
                <div className="flex gap-1.5 items-center">
                  <div className="w-24 shrink-0">
                    <CreatableSelect
                      value={p.currency}
                      onChange={(val) => { if (val) p.setCurrency(val as any); }}
                      options={[{ id: 'COP', name: 'COP' }, { id: 'USD', name: 'USD' }, { id: 'EUR', name: 'EUR' }, { id: 'MXN', name: 'MXN' }]}
                      placeholder="Divisa"
                      allowCustomText={false}
                      inputClassName="p-2.5 rounded-xl bg-white font-bold"
                    />
                  </div>
                  <div className="w-full p-2.5 rounded-xl bg-slate-100 border border-slate-200 font-black text-gray-900 text-right select-none">
                    ${(p.amount || 0).toLocaleString('es-CO')}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <CreatableSelect
                label="Rubro / Categoría"
                required
                value={p.moduleConfig.categories.find((c: any) => c.key === p.category)?.label || p.category}
                onChange={(val) => {
                  const match = p.moduleConfig.categories.find((c: any) => c.label.toLowerCase() === val.toLowerCase() || c.key.toLowerCase() === val.toLowerCase());
                  p.setCategory((match?.key || val) as any);
                }}
                options={p.moduleConfig.categories.filter((c: any) => c.isActive).map((c: any) => ({ id: c.key, name: c.label }))}
                placeholder="Categoría..."
                allowCustomText={true}
                inputClassName="bg-slate-50"
              />
              <div className="sm:col-span-2">
                <label className="block font-bold text-gray-700 mb-1">Concepto o Justificación del Gasto *</label>
                <input type="text" required value={p.description} onChange={(e) => p.setDescription(e.target.value)} placeholder="Concepto del gasto..." className="w-full p-2.5 rounded-xl bg-slate-50 font-medium" />
              </div>
            </div>

            <div className="pt-3 flex items-center justify-between border-t border-gray-100">
              <span className="text-[11px] text-gray-400">
                {p.imputationType === 'proyecto' ? `Destino: ${p.selectedProject?.code || 'Sin proyecto'}` : `Destino: ${p.selectedOffice?.name || 'Oficina'}`}
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={p.onClose} className="px-4 py-2 rounded-full bg-slate-100 text-gray-600 font-semibold cursor-pointer">Cancelar</button>
                <button type="submit" className="px-5 py-2 rounded-full bg-[#00668F] hover:bg-[#005073] text-white font-bold flex items-center gap-1.5 cursor-pointer">
                  <Check size={14} /> <span>Radicar Factura</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
