import React, { useState } from 'react';
import { Users, Plus, Trash2, Link2, CheckSquare, Square } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { useErp } from '../../../core/storage/erpStore';
import { CRMContact, RelatedContactPerson } from '../../../types';

interface ContactRelatedTabProps {
  formData: CRMContact;
  setFormData: React.Dispatch<React.SetStateAction<CRMContact>>;
  allContacts: CRMContact[];
}

const firstNonEmpty = (...vals: any[]): string =>
  vals.find((v) => typeof v === 'string' && v.trim().length > 0)?.trim() || '';

const sanitizeForFirestore = <T,>(obj: T): T => JSON.parse(JSON.stringify(obj));

export const ContactRelatedTab: React.FC<ContactRelatedTabProps> = ({
  formData,
  setFormData,
}) => {
  const { partners, createPartner, updatePartner } = useErp();
  const [showAddPersonForm, setShowAddPersonForm] = useState(false);
  const [selectedAllyId, setSelectedAllyId] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState('');
  const [personFormError, setPersonFormError] = useState('');
  const [newRelatedPerson, setNewRelatedPerson] = useState<Omit<RelatedContactPerson, 'id'>>({
    name: '',
    role: '',
    email: '',
    phone: '',
    isPrimary: false,
  });

  const handleAddRelatedPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    const typedName = newRelatedPerson.name.trim();
    const selected = (partners || []).find(
      (p: any) =>
        p.id !== formData.id &&
        ((selectedPersonId && p.id === selectedPersonId) ||
          p.id === typedName ||
          firstNonEmpty(p.nombre, p.contactoPrincipal, p.name).toLowerCase() === typedName.toLowerCase())
    ) as any;

    const resolvedName = selected
      ? selected.tipo === 'persona'
        ? firstNonEmpty(selected.contactoPrincipal, selected.name, selected.nombre, typedName)
        : firstNonEmpty(selected.nombre, selected.contactoPrincipal, selected.name, typedName)
      : typedName;
    if (!resolvedName) {
      setPersonFormError('Por favor ingresa o selecciona un Nombre Completo.');
      return;
    }
    setPersonFormError('');

    const resolvedId = selected ? selected.id : `TER-${Date.now()}`;
    if (!selected) {
      await createPartner({
        id: resolvedId,
        tipo: 'persona',
        type: 'persona',
        nombre: resolvedName,
        name: resolvedName,
        razonSocial: resolvedName,
        contactoPrincipal: resolvedName,
        contactoCargo: newRelatedPerson.role.trim(),
        correo: newRelatedPerson.email.trim(),
        contactoCorreo: newRelatedPerson.email.trim(),
        email: newRelatedPerson.email.trim(),
        telefono: newRelatedPerson.phone.trim(),
        contactoTelefono: newRelatedPerson.phone.trim(),
        phone: newRelatedPerson.phone.trim(),
        empresaVinculadaId: formData.id,
        empresaVinculadaNombre: (formData as any).nombre || (formData as any).razonSocial || formData.company || '',
        pais: (formData as any).pais || formData.country || 'Colombia',
        activo: true,
      } as any);
    }

    const newEntry: any = {
      id: resolvedId,
      terceroId: resolvedId,
      nombre: resolvedName,
      name: resolvedName,
      cargo: newRelatedPerson.role.trim(),
      role: newRelatedPerson.role.trim(),
      correo: newRelatedPerson.email.trim(),
      email: newRelatedPerson.email.trim(),
      telefono: newRelatedPerson.phone.trim(),
      phone: newRelatedPerson.phone.trim(),
      esPrincipal: newRelatedPerson.isPrimary,
      isPrimary: newRelatedPerson.isPrimary,
    };

    const currentList = Array.isArray((formData as any).contactos)
      ? (formData as any).contactos
      : Array.isArray(formData.relatedContacts)
        ? formData.relatedContacts
        : [];
    const updatedContacts = sanitizeForFirestore([...currentList, newEntry]);
    setFormData((prev: any) => ({
      ...prev,
      contactos: updatedContacts,
      relatedContacts: updatedContacts,
    }));
    await updatePartner(formData.id, { contactos: updatedContacts, relatedContacts: updatedContacts } as any);
    const db = getFirebaseDb();
    if (db) {
      await updateDoc(doc(db, COLECCIONES_V3.terceros, formData.id), {
        contactos: updatedContacts,
        actualizadoEn: new Date().toISOString(),
        _updatedAt: new Date().toISOString(),
      });
    }

    const existingEmpresa = selected
      ? firstNonEmpty(selected.empresaVinculadaNombre, selected.nombre, selected.company)
      : '';
    if (
      selected &&
      selected.tipo === 'persona' &&
      !selected.empresaVinculadaId &&
      (!existingEmpresa || existingEmpresa.toLowerCase() === resolvedName.toLowerCase())
    ) {
      await updatePartner(selected.id, {
        empresaVinculadaId: formData.id,
        empresaVinculadaNombre: (formData as any).nombre || (formData as any).razonSocial || formData.company || '',
      } as any);
    }

    setSelectedPersonId('');
    setNewRelatedPerson({ name: '', role: '', email: '', phone: '', isPrimary: false });
    setShowAddPersonForm(false);
  };

  const handleRemoveRelatedPerson = async (index: number, _itemId?: string) => {
    const currentList = Array.isArray((formData as any).contactos)
      ? (formData as any).contactos
      : Array.isArray(formData.relatedContacts)
        ? formData.relatedContacts
        : [];
    const updated = sanitizeForFirestore(currentList.filter((_: any, idx: number) => idx !== index));
    setFormData((prev: any) => ({
      ...prev,
      contactos: updated,
      relatedContacts: updated,
    }));
    updatePartner(formData.id, { contactos: updated, relatedContacts: updated } as any);
    const db = getFirebaseDb();
    if (db) {
      await updateDoc(doc(db, COLECCIONES_V3.terceros, formData.id), {
        contactos: updated,
        actualizadoEn: new Date().toISOString(),
        _updatedAt: new Date().toISOString(),
      });
    }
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
                    setSelectedPersonId(matched.id);
                    setNewRelatedPerson({
                      ...newRelatedPerson,
                      name: firstNonEmpty(matched.nombre, matched.contactoPrincipal, matched.name, val),
                      role: matched.contactoCargo || matched.role || newRelatedPerson.role,
                      email: matched.correo || matched.contactoCorreo || matched.email || newRelatedPerson.email,
                      phone: matched.telefono || matched.contactoTelefono || matched.phone || newRelatedPerson.phone,
                    });
                  } else {
                    setSelectedPersonId('');
                    setNewRelatedPerson({ ...newRelatedPerson, name: val });
                  }
                }}
                options={(partners || [])
                  .filter((p: any) => p.id !== formData.id)
                  .map((p: any) => ({
                    id: p.id,
                    name:
                      p.tipo === 'persona'
                        ? firstNonEmpty(p.contactoPrincipal, p.name, p.nombre, 'Sin nombre')
                        : firstNonEmpty(p.nombre, p.razonSocial, p.company, 'Sin nombre'),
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

          {personFormError && (
            <p className="text-orange-400 text-xs font-medium">{personFormError}</p>
          )}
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
        {((formData as any).contactos ?? formData.relatedContacts ?? []).map((person: any, index: number) => (
          <div
            key={person.id || index}
            className="bg-white p-4 rounded-2xl shadow-xs space-y-2 flex flex-col justify-between"
          >
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                  <span className="text-xs font-bold text-gray-900 truncate">{person.name}</span>
                  {person.isPrimary && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                      Principal
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleRemoveRelatedPerson(index, person.id);
                  }}
                  className="text-gray-400 hover:text-red-500 p-1 cursor-pointer shrink-0"
                  title="Eliminar contacto"
                >
                  <Trash2 size={13} />
                </button>
              </div>
              {person.role && <p className="text-[11px] text-[#00668F] font-semibold">{person.role}</p>}
              {person.email && <p className="text-[11px] text-gray-500">{person.email}</p>}
              {person.phone && <p className="text-[11px] text-gray-500">{person.phone}</p>}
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
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex-1">
            <CreatableSelect
              value={selectedAllyId}
              onChange={(val) => setSelectedAllyId(val)}
              options={(partners || [])
                .filter((p: any) => p.id !== formData.id && !(formData.linkedContactIds || []).includes(p.id))
                .map((p: any) => ({
                  id: p.id,
                  name: String(p.nombre || p.razonSocial || p.contactoPrincipal || p.company || p.name || p.id).trim(),
                  code: p.tipo === 'persona' ? 'Persona' : 'Empresa',
                }))}
              placeholder="Buscar empresa o persona del ERP para vincular..."
              allowCustomText={false}
              inputClassName="bg-[#323846]"
            />
          </div>
          <button
            type="button"
            disabled={!selectedAllyId}
            onClick={() => {
              if (!selectedAllyId) return;
              const current = formData.linkedContactIds || [];
              if (current.includes(selectedAllyId)) return;
              const updated = [...current, selectedAllyId];
              setFormData({ ...formData, linkedContactIds: updated });
              updatePartner(formData.id, { aliadosVinculados: updated, linkedContactIds: updated } as any);
              setSelectedAllyId('');
            }}
            className="px-4 py-2.5 bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer shrink-0"
          >
            Vincular Aliado
          </button>
        </div>

        {(formData.linkedContactIds || []).length === 0 ? (
          <p className="text-xs text-neutral-400 italic">No hay aliados vinculados a esta entidad.</p>
        ) : (
          <div className="space-y-2 pt-1">
            {(formData.linkedContactIds || []).map((linkedId) => {
              const p = (partners || []).find((item: any) => item.id === linkedId) as any;
              const displayName = p
                ? String(p.nombre || p.razonSocial || p.contactoPrincipal || p.company || p.name || p.id).trim()
                : linkedId;
              const tipoLabel = p?.tipo === 'persona' ? 'Persona' : 'Empresa';
              return (
                <div
                  key={linkedId}
                  className="flex items-center justify-between gap-3 bg-[#323846] rounded-xl px-3.5 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-white truncate">{displayName}</span>
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#0284C7]/20 text-[#38BDF8] shrink-0">
                      {tipoLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const updated = (formData.linkedContactIds || []).filter((id) => id !== linkedId);
                      setFormData({ ...formData, linkedContactIds: updated });
                      updatePartner(formData.id, { aliadosVinculados: updated, linkedContactIds: updated } as any);
                    }}
                    className="text-rose-400 hover:text-rose-300 font-medium cursor-pointer shrink-0"
                  >
                    Desvincular
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
