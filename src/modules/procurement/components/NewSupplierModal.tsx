import React from 'react';
import { Building2, Settings, X } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

export interface SupplierFormState {
  name: string;
  taxId: string;
  country: string;
  city: string;
  category: string;
  email: string;
  phone: string;
  paymentTerms: string;
  criticality: 'media' | 'alta' | 'baja';
  isHomologatedLegal: boolean;
  isHomologatedTechnical: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenConfig: () => void;
  supplierForm: SupplierFormState;
  setSupplierForm: React.Dispatch<React.SetStateAction<SupplierFormState>>;
  catalogSupplierCategories: { id: string; name: string }[];
  catalogPaymentTerms: { id: string; name: string; code?: string }[];
  onSubmit: (e: React.FormEvent) => void;
}

export const NewSupplierModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onOpenConfig,
  supplierForm,
  setSupplierForm,
  catalogSupplierCategories,
  catalogPaymentTerms,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#003650] text-white">
          <div className="flex items-center gap-2">
            <Building2 size={18} />
            <h3 className="font-bold text-sm text-white">Homologar Nuevo Proveedor</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenConfig}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
              title="Configurar catálogos de compras"
            >
              <Settings size={12} />
              <span>Configuración</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">Razón Social / Nombre Comercial *</label>
            <input
              type="text"
              required
              placeholder="Ej. Inversiones & Cables S.A.S."
              value={supplierForm.name}
              onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
              className="w-full h-9 px-3 rounded-xl border border-slate-300 font-medium text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">NIT / Tax ID *</label>
              <input
                type="text"
                required
                placeholder="Ej. 901.458.321-4"
                value={supplierForm.taxId}
                onChange={(e) => setSupplierForm({ ...supplierForm, taxId: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-slate-300 font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Ciudad / Sede</label>
              <input
                type="text"
                value={supplierForm.city}
                onChange={(e) => setSupplierForm({ ...supplierForm, city: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-slate-300 text-slate-900"
              />
            </div>
          </div>

          <div>
            <CreatableSelect
              label="Línea o Categoría de Suministro"
              required
              value={supplierForm.category}
              onChange={(val) => setSupplierForm({ ...supplierForm, category: val })}
              options={catalogSupplierCategories.map((c) => ({ id: c.id, name: c.name }))}
              placeholder="Seleccionar o escribir categoría..."
              moduleId="compras"
              catalogKey="supplierCategories"
              allowCustomText={true}
              inputClassName="bg-white border-slate-300"
            />
          </div>

          <div>
            <CreatableSelect
              label="Condición de Pago Acordada"
              required
              value={supplierForm.paymentTerms}
              onChange={(val) => setSupplierForm({ ...supplierForm, paymentTerms: val })}
              options={catalogPaymentTerms.map((pt) => ({ id: pt.id, name: pt.name, code: pt.code }))}
              placeholder="Seleccionar o escribir plazo de pago..."
              moduleId="compras"
              catalogKey="paymentTerms"
              allowCustomText={true}
              inputClassName="bg-white border-slate-300"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Email de Contacto</label>
              <input
                type="email"
                placeholder="comercial@proveedor.com"
                value={supplierForm.email}
                onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-slate-300 text-slate-900"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Teléfono</label>
              <input
                type="tel"
                placeholder="+57 300 000 0000"
                value={supplierForm.phone}
                onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                className="w-full h-9 px-3 rounded-xl border border-slate-300 text-slate-900"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold cursor-pointer shadow-xs"
            >
              Guardar y Homologar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
