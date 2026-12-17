import React, { useState } from 'react';
import { Building2, FileCheck2, Landmark, Receipt, Settings, ShieldCheck, Upload, X } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { useErp } from '../../../core/storage/erpStore';

export interface SupplierSupportDoc {
  url?: string;
  storagePath?: string;
  expiryDate?: string;
  fileName?: string;
}

export interface SupplierFormState {
  name: string;
  taxId: string;
  dv?: string;
  supplierOrigin?: 'Nacional' | 'Extranjero';
  country: string;
  city: string;
  category: string;
  incoterm?: string;
  leadTimeDays?: number;
  contactName?: string;
  email: string;
  phone: string;
  personType?: 'Jurídica' | 'Natural';
  taxRegime?: string;
  ciiuCode?: string;
  dianEmail?: string;
  paymentTerms: string;
  bankName?: string;
  accountType?: 'Ahorros' | 'Corriente';
  accountNumber?: string;
  creditLimit?: number;
  baseCurrency?: 'COP' | 'USD' | 'EUR';
  criticality: 'media' | 'alta' | 'baja';
  isHomologatedLegal: boolean;
  isHomologatedTechnical: boolean;
  legalApproved?: boolean;
  legalApprovedBy?: string;
  legalApprovedAt?: string;
  technicalApproved?: boolean;
  technicalApprovedBy?: string;
  technicalApprovedAt?: string;
  supports?: {
    rut?: SupplierSupportDoc;
    camaraComercio?: SupplierSupportDoc;
    certBancaria?: SupplierSupportDoc;
    sgsstIso?: SupplierSupportDoc;
  };
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenConfig: () => void;
  supplierForm: SupplierFormState;
  setSupplierForm: React.Dispatch<React.SetStateAction<SupplierFormState>>;
  catalogSupplierCategories: { id: string; name: string }[];
  catalogPaymentTerms: { id: string; name: string; code?: string }[];
  onSubmit: (homologationStatus: 'PROSPECTO' | 'HOMOLOGADO') => void;
  isEditing?: boolean;
}

function computeDianDv(nit: string): string {
  const digits = nit.replace(/\D/g, '');
  if (!digits) return '';
  const weights = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];
  let sum = 0;
  for (let i = 0; i < digits.length && i < weights.length; i++) {
    sum += Number(digits[digits.length - 1 - i]) * weights[i];
  }
  const rem = sum % 11;
  return String(rem > 1 ? 11 - rem : rem);
}

type TabKey = 'general' | 'tributario' | 'financiero' | 'hseq';

export const NewSupplierModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onOpenConfig,
  supplierForm,
  setSupplierForm,
  catalogSupplierCategories,
  catalogPaymentTerms,
  onSubmit,
  isEditing = false,
}) => {
  const { notify, currentUser } = useErp();
  const role = String(currentUser?.role || '').toLowerCase();
  const canApproveLegal = ['admin_sistemas', 'gerente_general', 'oficial_cumplimiento', 'compras', 'administrativo'].includes(role);
  const canApproveTech = ['admin_sistemas', 'gerente_general', 'director_proyecto', 'ingenieria'].includes(role);
  const [activeTab, setActiveTab] = useState<TabKey>('general');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUploadSupport = async (
    key: 'rut' | 'camaraComercio' | 'certBancaria' | 'sgsstIso',
    file?: File
  ) => {
    if (!file) return;
    setUploadingKey(key);
    try {
      const safeTax = (supplierForm.taxId || supplierForm.name || 'nuevo').replace(/[^a-zA-Z0-9_-]/g, '_');
      const res = await uploadInventoryDocument(`terceros/${safeTax}/${key}`, file);
      setSupplierForm((prev) => ({
        ...prev,
        supports: {
          ...(prev.supports || {}),
          [key]: {
            ...(prev.supports?.[key] || {}),
            url: res.urlArchivo,
            storagePath: res.storagePath,
            fileName: file.name,
          },
        },
      }));
      notify('success', 'Soporte cargado', `${file.name} subido a Firebase Storage.`);
    } catch (err: any) {
      notify('urgent', 'Error al subir soporte', err?.message || 'No se pudo subir el archivo.');
    } finally {
      setUploadingKey(null);
    }
  };

  const updateSupportExpiry = (
    key: 'rut' | 'camaraComercio' | 'certBancaria' | 'sgsstIso',
    expiryDate: string
  ) => {
    setSupplierForm((prev) => ({
      ...prev,
      supports: {
        ...(prev.supports || {}),
        [key]: {
          ...(prev.supports?.[key] || {}),
          expiryDate,
        },
      },
    }));
  };

  const tabs: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'general', label: '1. General & Operación', icon: <Building2 size={14} /> },
    { key: 'tributario', label: '2. Tributario & Facturación', icon: <Receipt size={14} /> },
    { key: 'financiero', label: '3. Financiero & Bancario', icon: <Landmark size={14} /> },
    { key: 'hseq', label: '4. HSEQ & Soportes', icon: <ShieldCheck size={14} /> },
  ];

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-[95vw] max-w-4xl max-h-[92vh] bg-[#1E222B] text-[#F8FAFC] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#161920]">
          <div className="flex items-center gap-2.5">
            <Building2 size={18} className="text-[#38BDF8]" />
            <div>
              <h3 className="font-bold text-sm text-[#F8FAFC]">
                {isEditing ? 'Editar / Homologar Proveedor' : 'Homologar Nuevo Proveedor'}
              </h3>
              <p className="text-[11px] text-[#94A3B8]">Registro maestro en Terceros, Compras y SAGRILAFT</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenConfig}
              className="px-2.5 py-1.5 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Settings size={12} />
              <span>Configuración</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 bg-[#161920] overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                activeTab === t.key
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846] hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {activeTab === 'general' && (
            <div className="bg-[#161920] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="font-bold text-[#94A3B8] block mb-1">Razón Social / Nombre Comercial *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Inversiones & Cables S.A.S."
                  value={supplierForm.name}
                  onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-medium focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <div className="col-span-3">
                  <label className="font-bold text-[#94A3B8] block mb-1">NIT / Tax ID *</label>
                  <input
                    type="text"
                    placeholder="Ej. 900123456"
                    value={supplierForm.taxId}
                    onChange={(e) => {
                      const nextTaxId = e.target.value;
                      const isNal = (supplierForm.supplierOrigin || 'Nacional') === 'Nacional';
                      setSupplierForm({
                        ...supplierForm,
                        taxId: nextTaxId,
                        dv: isNal ? computeDianDv(nextTaxId) : supplierForm.dv,
                      });
                    }}
                    className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#94A3B8] block mb-1">DV</label>
                  <input
                    type="text"
                    maxLength={2}
                    placeholder="0"
                    value={supplierForm.dv || ''}
                    onChange={(e) => setSupplierForm({ ...supplierForm, dv: e.target.value })}
                    className="w-full h-9 px-2 text-center rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Tipo de Proveedor</label>
                <CreatableSelect
                  options={[
                    { value: 'Nacional', label: 'Nacional (Colombia)' },
                    { value: 'Extranjero', label: 'Extranjero (Importación)' },
                  ]}
                  value={supplierForm.supplierOrigin || 'Nacional'}
                  onChange={(val) =>
                    setSupplierForm({
                      ...supplierForm,
                      supplierOrigin: (val as 'Nacional' | 'Extranjero') || 'Nacional',
                      country: val === 'Extranjero' ? '' : 'Colombia',
                    })
                  }
                  placeholder="Seleccionar tipo..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Criticidad</label>
                <CreatableSelect
                  options={[
                    { value: 'alta', label: 'Crítico (Operación STC)' },
                    { value: 'media', label: 'Estándar' },
                    { value: 'baja', label: 'Esporádico' },
                  ]}
                  value={supplierForm.criticality}
                  onChange={(val) =>
                    setSupplierForm({
                      ...supplierForm,
                      criticality: (val as 'alta' | 'media' | 'baja') || 'media',
                    })
                  }
                  placeholder="Seleccionar criticidad..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Ciudad / Sede</label>
                <input
                  type="text"
                  placeholder="Ej. Medellín"
                  value={supplierForm.city}
                  onChange={(e) => setSupplierForm({ ...supplierForm, city: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Línea de Suministro *</label>
                <CreatableSelect
                  options={catalogSupplierCategories.map((c) => ({ value: c.name, label: c.name }))}
                  value={supplierForm.category}
                  onChange={(val) => setSupplierForm({ ...supplierForm, category: val || '' })}
                  placeholder="Seleccionar especialidad..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Incoterm por Defecto</label>
                <CreatableSelect
                  options={[
                    { value: 'Puesto en obra (DDP)', label: 'Puesto en obra (DDP)' },
                    { value: 'Recoge en bodega (EXW)', label: 'Recoge en bodega (EXW)' },
                    { value: 'CIF', label: 'CIF' },
                    { value: 'FOB', label: 'FOB' },
                  ]}
                  value={supplierForm.incoterm || 'Puesto en obra (DDP)'}
                  onChange={(val) => setSupplierForm({ ...supplierForm, incoterm: val || 'Puesto en obra (DDP)' })}
                  placeholder="Seleccionar Incoterm..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Lead Time Promedio (días)</label>
                <input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={supplierForm.leadTimeDays || ''}
                  onChange={(e) => setSupplierForm({ ...supplierForm, leadTimeDays: Number(e.target.value) || 0 })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Nombre Contacto Comercial</label>
                <input
                  type="text"
                  placeholder="Ej. Carlos Gómez"
                  value={supplierForm.contactName || ''}
                  onChange={(e) => setSupplierForm({ ...supplierForm, contactName: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Email de Contacto</label>
                <input
                  type="email"
                  placeholder="ventas@proveedor.com"
                  value={supplierForm.email}
                  onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Teléfono</label>
                <input
                  type="text"
                  placeholder="+57 300 000 0000"
                  value={supplierForm.phone}
                  onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                />
              </div>
            </div>
          )}

          {activeTab === 'tributario' && (
            <div className="bg-[#161920] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Tipo de Persona</label>
                <CreatableSelect
                  options={[
                    { value: 'Jurídica', label: 'Persona Jurídica' },
                    { value: 'Natural', label: 'Persona Natural' },
                  ]}
                  value={supplierForm.personType || 'Jurídica'}
                  onChange={(val) =>
                    setSupplierForm({ ...supplierForm, personType: (val as 'Jurídica' | 'Natural') || 'Jurídica' })
                  }
                  placeholder="Seleccionar..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Régimen Fiscal</label>
                <CreatableSelect
                  options={[
                    { value: 'Responsable de IVA', label: 'Responsable de IVA' },
                    { value: 'Régimen Simple', label: 'Régimen Simple de Tributación' },
                    { value: 'Gran Contribuyente', label: 'Gran Contribuyente' },
                    { value: 'Autorretenedor', label: 'Autorretenedor' },
                    { value: 'No Responsable de IVA', label: 'No Responsable de IVA' },
                  ]}
                  value={supplierForm.taxRegime || 'Responsable de IVA'}
                  onChange={(val) => setSupplierForm({ ...supplierForm, taxRegime: val || '' })}
                  placeholder="Seleccionar régimen..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Código CIIU Principal</label>
                <input
                  type="text"
                  placeholder="Ej. 4659"
                  value={supplierForm.ciiuCode || ''}
                  onChange={(e) => setSupplierForm({ ...supplierForm, ciiuCode: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Correo Facturación Electrónica (DIAN)</label>
                <input
                  type="email"
                  placeholder="facturacion@proveedor.com"
                  value={supplierForm.dianEmail || ''}
                  onChange={(e) => setSupplierForm({ ...supplierForm, dianEmail: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                />
              </div>
            </div>
          )}

          {activeTab === 'financiero' && (
            <div className="bg-[#161920] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Condición de Pago Acordada *</label>
                <CreatableSelect
                  options={catalogPaymentTerms.map((t) => ({ value: t.name, label: t.name }))}
                  value={supplierForm.paymentTerms}
                  onChange={(val) => setSupplierForm({ ...supplierForm, paymentTerms: val || '' })}
                  placeholder="Seleccionar plazo..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Moneda Base</label>
                <CreatableSelect
                  options={[
                    { value: 'COP', label: 'COP (Peso Colombiano)' },
                    { value: 'USD', label: 'USD (Dólar)' },
                    { value: 'EUR', label: 'EUR (Euro)' },
                  ]}
                  value={supplierForm.baseCurrency || 'COP'}
                  onChange={(val) =>
                    setSupplierForm({ ...supplierForm, baseCurrency: (val as 'COP' | 'USD' | 'EUR') || 'COP' })
                  }
                  placeholder="Moneda..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Banco</label>
                <input
                  type="text"
                  placeholder="Ej. Bancolombia"
                  value={supplierForm.bankName || ''}
                  onChange={(e) => setSupplierForm({ ...supplierForm, bankName: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Tipo de Cuenta</label>
                <CreatableSelect
                  options={[
                    { value: 'Corriente', label: 'Cuenta Corriente' },
                    { value: 'Ahorros', label: 'Cuenta de Ahorros' },
                  ]}
                  value={supplierForm.accountType || 'Corriente'}
                  onChange={(val) =>
                    setSupplierForm({ ...supplierForm, accountType: (val as 'Ahorros' | 'Corriente') || 'Corriente' })
                  }
                  placeholder="Tipo..."
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Número de Cuenta</label>
                <input
                  type="text"
                  placeholder="000-000000-00"
                  value={supplierForm.accountNumber || ''}
                  onChange={(e) => setSupplierForm({ ...supplierForm, accountNumber: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                />
              </div>

              <div>
                <label className="font-bold text-[#94A3B8] block mb-1">Cupo de Crédito ($)</label>
                <input
                  type="number"
                  min={0}
                  placeholder="0"
                  value={supplierForm.creditLimit || ''}
                  onChange={(e) => setSupplierForm({ ...supplierForm, creditLimit: Number(e.target.value) || 0 })}
                  className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                />
              </div>
            </div>
          )}

          {activeTab === 'hseq' && (
            <div className="bg-[#161920] rounded-xl p-4 space-y-3">
              <div className="bg-[#1E222B] rounded-xl p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className={`flex items-center gap-2.5 select-none ${canApproveLegal ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'}`}>
                  <input
                    type="checkbox"
                    disabled={!canApproveLegal}
                    checked={Boolean(supplierForm.legalApproved ?? supplierForm.isHomologatedLegal)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSupplierForm({
                        ...supplierForm,
                        legalApproved: checked,
                        isHomologatedLegal: checked,
                        legalApprovedBy: checked ? (currentUser?.name || 'Administración') : undefined,
                        legalApprovedAt: checked ? new Date().toISOString() : undefined,
                      });
                    }}
                    className="w-4 h-4 rounded accent-[#0284C7]"
                  />
                  <div>
                    <div className="text-xs font-bold text-[#F8FAFC]">Aprobación Legal / Administración</div>
                    <div className="text-[10px] text-[#94A3B8]">
                      {supplierForm.legalApprovedBy ? `Por: ${supplierForm.legalApprovedBy}` : 'Pendiente de verificación legal'}
                    </div>
                  </div>
                </label>

                <label className={`flex items-center gap-2.5 select-none ${canApproveTech ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'}`}>
                  <input
                    type="checkbox"
                    disabled={!canApproveTech}
                    checked={Boolean(supplierForm.technicalApproved ?? supplierForm.isHomologatedTechnical)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSupplierForm({
                        ...supplierForm,
                        technicalApproved: checked,
                        isHomologatedTechnical: checked,
                        technicalApprovedBy: checked ? (currentUser?.name || 'Ingeniería') : undefined,
                        technicalApprovedAt: checked ? new Date().toISOString() : undefined,
                      });
                    }}
                    className="w-4 h-4 rounded accent-[#0284C7]"
                  />
                  <div>
                    <div className="text-xs font-bold text-[#F8FAFC]">Aprobación Técnica / Ingeniería</div>
                    <div className="text-[10px] text-[#94A3B8]">
                      {supplierForm.technicalApprovedBy ? `Por: ${supplierForm.technicalApprovedBy}` : 'Pendiente de verificación técnica'}
                    </div>
                  </div>
                </label>
              </div>
              {(
                [
                  { key: 'rut', label: 'RUT Actualizado (DIAN)' },
                  { key: 'camaraComercio', label: 'Cámara de Comercio' },
                  { key: 'certBancaria', label: 'Certificación Bancaria' },
                  { key: 'sgsstIso', label: 'SG-SST / Certificación ISO' },
                ] as const
              ).map((doc) => {
                const current = supplierForm.supports?.[doc.key];
                return (
                  <div key={doc.key} className="bg-[#1E222B] rounded-xl p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-6">
                      <label className="font-bold text-[#94A3B8] block mb-1">{doc.label}</label>
                      <div className="flex items-center gap-2 rounded-xl bg-[#262B38] p-1.5">
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          onChange={(e) => void handleUploadSupport(doc.key, e.target.files?.[0])}
                          className="w-full text-[11px] text-[#94A3B8] file:mr-3 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
                        />
                        {uploadingKey === doc.key && <Upload size={14} className="animate-pulse text-[#38BDF8]" />}
                        {current?.url && (
                          <a
                            href={current.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold whitespace-nowrap"
                          >
                            Ver
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="sm:col-span-4">
                      <label className="font-bold text-[#94A3B8] block mb-1">Fecha de Vencimiento</label>
                      <input
                        type="date"
                        value={current?.expiryDate || ''}
                        onChange={(e) => updateSupportExpiry(doc.key, e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                      />
                    </div>

                    <div className="sm:col-span-2 text-right">
                      {current?.url ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                          <FileCheck2 size={12} /> Adjunto
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#94A3B8]">Pendiente</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#161920] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#94A3B8] hover:text-white font-bold text-xs cursor-pointer"
          >
            Cancelar
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSubmit('PROSPECTO')}
              className="px-4 py-2 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] font-bold text-xs cursor-pointer"
            >
              Guardar Prospecto
            </button>
            <button
              type="button"
              onClick={() => onSubmit('HOMOLOGADO')}
              className="px-5 py-2 rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 text-white font-bold text-xs cursor-pointer shadow-md"
            >
              Guardar y Homologar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
