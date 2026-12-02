import React, { useState } from 'react';
import { Users, Plus, Trash2, Link2, CheckSquare, Square } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { useErp } from '../../../core/storage/erpStore';
import { CRMContact, RelatedContactPerson } from '../../../types';

interface ContactRelatedTabProps {
  formData: CRMContact;
  setFormData: React.Dispatch<React.SetStateAction<CRMContact>>;
  allContacts: CRMContact[];
}

export const ContactRelatedTab: React.FC<ContactRelatedTabProps> = ({
  formData,
  setFormData,
}) => {
  const { partners, createPartner, updatePartner } = useErp();
  const [showAddPersonForm, setShowAddPersonForm] = useState(false);
  const [newRelatedPerson, setNewRelatedPerson] = useState<Omit<RelatedContactPerson, 'id'>>({
    name: '',
    role: '',
    email: '',
    phone: '',
    isPrimary: false,
  });

  const handleAddRelatedPerson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRelatedPerson.name.trim()) return;
    const trimmedName = newRelatedPerson.name.trim();
    const existingPartner = (partners || []).find(
      (p: any) =>
        p.id !== formData.id &&
        String(p.contactoPrincipal || p.nombre || p.name || '').trim().toLowerCase() === trimmedName.toLowerCase()
    ) as any;

    const personTerceroId = existingPartner ? existingPartner.id : `TER-${Date.now()}`;
    if (!existingPartner) {
      createPartner({
        id: personTerceroId,
        tipo: 'persona',
        type: 'persona',
        nombre: trimmedName,
        name: trimmedName,
        razonSocial: trimmedName,
        contactoPrincipal: trimmedName,
        contactoCargo: newRelatedPerson.role.trim(),
        correo: newRelatedPerson.email.trim(),
        contactoCorreo: newRelatedPerson.email.trim(),
        email: newRelatedPerson.email.trim(),
        telefono: newRelatedPerson.phone.trim(),
        contactoTelefono: newRelatedPerson.phone.trim(),
        phone: newRelatedPerson.phone.trim(),
        empresaVinculadaId: formData.id,
        empresaVinculadaNombre: (formData as any).nombre || formData.company || '',
        pais: (formData as any).pais || formData.country || 'Colombia',
        activo: true,
      } as any);
    }

    const newEntry: RelatedContactPerson = {
      id: personTerceroId,
      ...newRelatedPerson,
      name: trimmedName,
    };
    const updatedContacts = [...(formData.relatedContacts || []), newEntry];
    setFormData({ ...formData, relatedContacts: updatedContacts });
    updatePartner(formData.id, { contactos: updatedContacts } as any);
    setNewRelatedPerson({ name: '', role: '', email: '', phone: '', isPrimary: false });
    setShowAddPersonForm(false);
  };

  const handleRemoveRelatedPerson = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      relatedContacts: prev.relatedContacts?.filter((p) => p.id !== id) || [],
    }));
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <Users size={16} className="text-[#00668F]" />
            Directorio de Personas y Enlaces de la Entidad
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Contactos directos, supervisores, directores de compras o técnicos vinculados a {formData.company}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddPersonForm(!showAddPersonForm)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00668F] text-white text-xs font-semibold rounded-xl hover:bg-[#005273] transition-colors cursor-pointer shadow-xs"
        >
          <Plus size={14} />
          <span>{showAddPersonForm ? 'Cerrar Formulario' : 'Agregar Contacto Relacionado'}</span>
        </button>
      </div>

      {showAddPersonForm && (
        <form
          onSubmit={handleAddRelatedPerson}
          className="bg-white p-5 rounded-2xl shadow-sm space-y-4"
        >
          <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
            Nuevo Contacto Relacionado
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div>
              <CreatableSelect
                label="Nombre Completo *"
                value={newRelatedPerson.name}
                onChange={(val) => {
                  const matched = (partners || []).find(
                    (p: any) => p.id !== formData.id && (p.id === val || String(p.nombre || p.name || '').toLowerCase() === (val || '').toLowerCase())
                  ) as any;
                  if (matched) {
                    setNewRelatedPerson({
                      ...newRelatedPerson,
                      name: matched.contactoPrincipal || matched.nombre || matched.name || val,
                      role: matched.contactoCargo || matched.role || newRelatedPerson.role,
                      email: matched.correo || matched.contactoCorreo || matched.email || newRelatedPerson.email,
                      phone: matched.telefono || matched.contactoTelefono || matched.phone || newRelatedPerson.phone,
                    });
                  } else {
                    setNewRelatedPerson({ ...newRelatedPerson, name: val });
                  }
                }}
                options={(partners || [])
                  .filter((p: any) => p.id !== formData.id)
                  .map((p: any) => ({
                    id: p.id,
                    name: p.contactoPrincipal || p.nombre || p.name || 'Sin nombre',
                    code: p.tipo === 'persona' ? 'Persona' : 'Empresa',
                  }))}
                placeholder="Seleccionar o escribir nombre..."
                allowCustomText={true}
                inputClassName="bg-[#323846]"
              />
            </div>
            <div>
              <label className="block text-gray-700 font-semibold mb-1">Cargo / Especialidad</label>
              <input
                type="text"
                placeholder="Ej: Supervisor Electromecánico"
                value={newRelatedPerson.role}
                onChange={(e) => setNewRelatedPerson({ ...newRelatedPerson, role: e.target.value })}
                className="w-full p-2 bg-slate-50 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
              />
            </div>
            <div>
              <label className="block text-gray-700 font-semibold mb-1">Email</label>
              <input
                type="email"
                placeholder="jrestrepo@entidad.com"
                value={newRelatedPerson.email}
                onChange={(e) => setNewRelatedPerson({ ...newRelatedPerson, email: e.target.value })}
                className="w-full p-2 bg-slate-50 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
              />
            </div>
            <div>
              <label className="block text-gray-700 font-semibold mb-1">Teléfono</label>
              <input
                type="text"
                placeholder="+57 300 123 4567"
                value={newRelatedPerson.phone}
                onChange={(e) => setNewRelatedPerson({ ...newRelatedPerson, phone: e.target.value })}
                className="w-full p-2 bg-slate-50 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newRelatedPerson.isPrimary}
                onChange={(e) =>
                  setNewRelatedPerson({ ...newRelatedPerson, isPrimary: e.target.checked })
                }
                className="rounded text-[#00668F]"
              />
              <span>Es el contacto principal para contrataciones y licitaciones</span>
            </label>
            <button
              type="submit"
              className="px-4 py-2 bg-[#00668F] hover:bg-[#005273] text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Guardar Contacto
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {(formData.relatedContacts || []).map((person) => (
          <div
            key={person.id}
            className="bg-white p-4 rounded-2xl shadow-xs space-y-2 flex flex-col justify-between"
          >
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-1">
                <span className="text-xs font-bold text-gray-900">{person.name}</span>
                {person.isPrimary && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    Principal
                  </span>
                )}
              </div>
              {person.role && <p className="text-[11px] text-[#00668F] font-semibold">{person.role}</p>}
              {person.email && <p className="text-[11px] text-gray-500">✉️ {person.email}</p>}
              {person.phone && <p className="text-[11px] text-gray-500">📞 {person.phone}</p>}
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => handleRemoveRelatedPerson(person.id)}
                className="text-gray-400 hover:text-red-500 p-1 cursor-pointer"
                title="Eliminar contacto"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white p-5 rounded-2xl shadow-xs space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-gray-900">
          <Link2 size={16} className="text-[#00668F]" />
          <span>Vincular Otros Contactos / Aliados del ERP</span>
        </div>
        <p className="text-xs text-gray-500">
          Asocia entidades que participan en compras conjuntas, convenios interadministrativos o licitaciones compartidas.
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          {(partners || [])
            .filter((c: any) => c.id !== formData.id)
            .map((other: any) => {
              const isLinked = formData.linkedContactIds?.includes(other.id);
              const label = other.nombre || other.razonSocial || other.company || other.name || other.id;
              return (
                <button
                  key={other.id}
                  type="button"
                  onClick={() => {
                    const current = formData.linkedContactIds || [];
                    const updated = isLinked
                      ? current.filter((id) => id !== other.id)
                      : [...current, other.id];
                    setFormData({ ...formData, linkedContactIds: updated });
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    isLinked
                      ? 'bg-sky-100 text-[#00668F]'
                      : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
                  }`}
                >
                  {isLinked ? <CheckSquare size={13} /> : <Square size={13} />}
                  <span>{other.company}</span>
                  <span className="text-[10px] text-gray-400">({other.country})</span>
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
};
