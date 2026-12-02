import React, { useState } from 'react';
import { Users, Plus, X } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { useErp } from '../../../core/storage/erpStore';

export interface NewContactFormState {
  name: string;
  company: string;
  role: string;
  stcSystem: string;
  email: string;
  phone: string;
  country: string;
  notes: string;
  nit: string;
  dunsId: string;
  website: string;
  tags: string[];
}

const SUGGESTED_CONTACT_TAGS = [
  'Operador STC',
  'Licitación Pública',
  'Mantenimiento',
  'Repuestos OEM',
  'VIP / Estratégico',
  'Aliado / Consorcio',
  'Proveedor',
];

interface NewContactModalProps {
  isOpen: boolean;
  contactForm: NewContactFormState;
  setContactForm: React.Dispatch<React.SetStateAction<NewContactFormState>>;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const NewContactModal: React.FC<NewContactModalProps> = ({
  isOpen,
  contactForm,
  setContactForm,
  onClose,
  onSubmit,
}) => {
  const [newContactTagInput, setNewContactTagInput] = useState('');
  const [formError, setFormError] = useState('');

  const { partners } = useErp();

  if (!isOpen) return null;

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tipo = (contactForm as any).tipo || 'cliente';
    const trimmedName = (contactForm.name || '').trim();
    const trimmedCompany = (contactForm.company || '').trim();

    if (tipo === 'persona') {
      if (!trimmedName) {
        setFormError('Por favor ingresa el Nombre Completo.');
        return;
      }
    } else if (!trimmedCompany && !trimmedName) {
      setFormError('Por favor ingresa la Empresa / Operador o el Nombre Completo.');
      return;
    }

    setFormError('');
    onSubmit(e);
  };

  const handleAddTag = (tagToAdd?: string) => {
    const tag = (tagToAdd || newContactTagInput).trim();
    if (!tag) return;
    setContactForm((prev) => {
      const current = prev.tags || [];
      if (current.includes(tag)) return prev;
      return { ...prev, tags: [...current, tag] };
    });
    if (!tagToAdd) setNewContactTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setContactForm((prev) => ({
      ...prev,
      tags: (prev.tags || []).filter((t) => t !== tagToRemove),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-md w-full max-h-[88vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 bg-slate-50/60 shrink-0">
          <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <Users size={18} className="text-[#00668F]" />
            Nuevo Contacto Operativo STC
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-200/60 text-sm font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
            <div>
              <CreatableSelect
                label="Tipo de Tercero"
                value={(contactForm as any).tipo || 'cliente'}
                onChange={(val) => setContactForm({ ...contactForm, tipo: val } as any)}
                options={[
                  { id: 'cliente', name: 'Cliente' },
                  { id: 'proveedor', name: 'Proveedor' },
                  { id: 'ambos', name: 'Cliente y Proveedor' },
                  { id: 'aliado', name: 'Aliado / Contratista' },
                  { id: 'persona', name: 'Persona' },
                ]}
                placeholder="Seleccionar tipo..."
                allowCustomText={false}
                inputClassName="bg-[#323846]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Nombre Completo</label>
              <input
                type="text"
                required
                placeholder="Ej: Ing. Jorge Restrepo"
                value={contactForm.name}
                onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
              />
            </div>

            <div>
              <CreatableSelect
                label="Empresa / Operador"
                value={contactForm.company}
                onChange={(val) => {
                  const matched = (partners || []).find(
                    (p: any) =>
                      p.tipo !== 'persona' &&
                      (p.id === val || String(p.nombre || p.razonSocial || p.name || '').toLowerCase() === (val || '').toLowerCase())
                  ) as any;
                  if (matched) {
                    const companyName = matched.nombre || matched.razonSocial || matched.name || val;
                    setContactForm({
                      ...contactForm,
                      company: companyName,
                      empresaVinculadaId: matched.id,
                      empresaVinculadaNombre: companyName,
                    } as any);
                  } else {
                    setContactForm({
                      ...contactForm,
                      company: val,
                      empresaVinculadaId: '',
                      empresaVinculadaNombre: '',
                    } as any);
                  }
                }}
                options={(partners || [])
                  .filter((p: any) => p.tipo !== 'persona')
                  .map((p: any) => ({
                    id: p.id,
                    name: String(p.nombre || p.razonSocial || p.name || p.id).trim(),
                    code: p.nit || p.taxId || undefined,
                  }))}
                placeholder="Seleccionar o escribir empresa..."
                allowCustomText={true}
                inputClassName="bg-[#323846]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Cargo</label>
                <input
                  type="text"
                  placeholder="Ej: Jefe de Mantenimiento"
                  value={contactForm.role}
                  onChange={(e) => setContactForm({ ...contactForm, role: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Sistema STC</label>
                <input
                  type="text"
                  placeholder="Ej: Línea K / L1"
                  value={contactForm.stcSystem}
                  onChange={(e) => setContactForm({ ...contactForm, stcSystem: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  placeholder="correo@operador.com"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Teléfono</label>
                <input
                  type="text"
                  placeholder="+57 300 000 0000"
                  value={contactForm.phone}
                  onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">NIT / Tax ID</label>
                <input
                  type="text"
                  placeholder="Ej: 900.123.456-7"
                  value={contactForm.nit}
                  onChange={(e) => setContactForm({ ...contactForm, nit: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F] font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">DUNS / ID Empresa</label>
                <input
                  type="text"
                  placeholder="Ej: 85-123-4567"
                  value={contactForm.dunsId}
                  onChange={(e) => setContactForm({ ...contactForm, dunsId: e.target.value })}
                  className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F] font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Sitio Web Oficial</label>
              <input
                type="text"
                placeholder="https://www.empresa.com"
                value={contactForm.website}
                onChange={(e) => setContactForm({ ...contactForm, website: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-neutral-200">Etiquetas del Contacto</label>
                {contactForm.tags.length > 0 && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1]">
                    {contactForm.tags.length} asignada(s)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Escribir etiqueta y pulsar Enter o Añadir..."
                  value={newContactTagInput}
                  onChange={(e) => setNewContactTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  className="flex-1 text-xs p-2.5 rounded-2xl bg-[#E3EDF8] text-[#050C1A] font-bold"
                />
                <button
                  type="button"
                  onClick={() => handleAddTag()}
                  className="px-3.5 py-2.5 bg-[#0284C7] hover:bg-[#0369A1] text-white font-black text-xs rounded-2xl transition-all cursor-pointer flex items-center gap-1 shrink-0"
                >
                  <Plus size={14} />
                  <span>Añadir</span>
                </button>
              </div>

              {contactForm.tags && contactForm.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {contactForm.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-[#0284C7] text-white"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="w-4 h-4 rounded-full bg-white/20 hover:bg-rose-500 text-white flex items-center justify-center transition-colors cursor-pointer"
                        title="Quitar etiqueta"
                      >
                        <X size={10} />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-xs text-neutral-300 font-medium">Añadir rápido:</span>
                {SUGGESTED_CONTACT_TAGS.map((sug) => {
                  const isSelected = (contactForm.tags || []).includes(sug);
                  return (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => (isSelected ? handleRemoveTag(sug) : handleAddTag(sug))}
                      className={`text-xs px-3 py-1.5 rounded-xl font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#0284C7] text-white'
                          : 'bg-[#262B38] hover:bg-[#323846] text-neutral-200'
                      }`}
                    >
                      {isSelected ? `✓ ${sug}` : `+ ${sug}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {formError && (
            <p className="text-orange-400 text-xs font-medium px-5 pt-2 bg-[#161920]">
              {formError}
            </p>
          )}
          <div className="flex items-center justify-end gap-3 px-5 py-4 bg-[#161920] shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-xs font-medium text-neutral-200 bg-[#262B38] hover:bg-[#323846] rounded-xl transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl transition-colors cursor-pointer"
            >
              Guardar Contacto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
