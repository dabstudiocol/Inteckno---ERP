import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { CRMContact, Opportunity, OpportunityStage } from '../../../types';
import { getStoredTRM } from '../../../core/services/trmService';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { useErp } from '../../../core/storage/erpStore';
import { syncContactToTercero } from '../utils/syncContactToTercero';
import { CRM_STAGES } from './CrmPipelineBoard';
import { OppDealScoreCard } from './OppDealScoreCard';

interface OppGeneralTabProps {
  editingOpp: Opportunity;
  setEditingOpp: React.Dispatch<React.SetStateAction<Opportunity | null>>;
  contacts: CRMContact[];
  catalogCountries: { id: string; name: string; code?: string }[];
  catalogCableTypes: { id: string; name: string; code?: string }[];
  catalogLeadSources: { id: string; name: string; code?: string }[];
  currentTrm: number;
  onOpenConfig: () => void;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const OppGeneralTab: React.FC<OppGeneralTabProps> = ({
  editingOpp,
  setEditingOpp,
  contacts,
  catalogCountries,
  catalogCableTypes,
  catalogLeadSources,
  currentTrm,
  onOpenConfig,
  notify,
}) => {
  const { employees } = useErp();
  const currencyCatalog = useModuleCatalog('crm', 'currencies');
  const { partners, createPartner, updatePartner } = useErp();
  const [contactSynced, setContactSynced] = useState(false);

  const handleSyncContact = () => {
    const resolvedId = syncContactToTercero({
      clientId: editingOpp.clientId,
      clientName: editingOpp.clientName,
      clientNit: editingOpp.clientNit,
      contactName: editingOpp.clientContactPerson,
      contactPhone: editingOpp.clientPhone,
      contactEmail: editingOpp.clientEmail,
      country: editingOpp.country,
      cableType: editingOpp.cableType,
      partners,
      createPartner,
      updatePartner,
    });
    if (resolvedId) {
      if (!editingOpp.clientId) {
        setEditingOpp((prev) => (prev ? { ...prev, clientId: resolvedId } : prev));
      }
      setContactSynced(true);
    }
  };
  const [newEditTagInput, setNewEditTagInput] = useState('');

  const handleAddTag = (tagToAdd?: string) => {
    const tag = (tagToAdd || newEditTagInput).trim();
    if (!tag) return;
    setEditingOpp((prev) => {
      if (!prev) return null;
      const current = prev.tags || [];
      if (current.includes(tag)) return prev;
      return { ...prev, tags: [...current, tag] };
    });
    if (!tagToAdd) setNewEditTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setEditingOpp((prev) => {
      if (!prev) return null;
      return { ...prev, tags: (prev.tags || []).filter((t) => t !== tagToRemove) };
    });
  };

  return (
    <div className="space-y-4">
      <OppDealScoreCard editingOpp={editingOpp} setEditingOpp={setEditingOpp} notify={notify} />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold text-gray-700 mb-1">Nombre del Proyecto / Licitación</label>
          <input
            type="text"
            required
            value={editingOpp.title}
            onChange={(e) => setEditingOpp({ ...editingOpp, title: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
          />
        </div>

        <div>
          <CreatableSelect
            label="Cliente / Operador STC"
            required
            value={editingOpp.clientName}
            onChange={(val) => {
              const match = contacts.find((c) => (c.company ?? c.name ?? '').toLowerCase() === (val ?? '').toLowerCase());
              if (match) {
                setEditingOpp({
                  ...editingOpp,
                  clientId: match.id,
                  clientName: match.company,
                  clientNit: match.nit || editingOpp.clientNit,
                  clientContactPerson: match.name || editingOpp.clientContactPerson,
                  clientEmail: match.email || editingOpp.clientEmail,
                  clientPhone: match.phone || editingOpp.clientPhone,
                  country: match.country || editingOpp.country,
                  cableType: match.stcSystem || editingOpp.cableType,
                });
              } else {
                setEditingOpp({ ...editingOpp, clientName: val });
              }
            }}
            options={contacts.map((c) => ({ id: c.id, name: c.company, code: c.country }))}
            placeholder="Seleccionar o escribir cliente..."
            allowCustomText={true}
          />
        </div>

        <div>
          <CreatableSelect
            label="País"
            required
            value={editingOpp.country}
            onChange={(val) => setEditingOpp({ ...editingOpp, country: val })}
            options={catalogCountries}
            moduleId="crm"
            catalogKey="countries"
            placeholder="Seleccionar o escribir país..."
          />
        </div>

        <div>
          <CreatableSelect
            label="Tipo de Sistema STC / Cable Teleférico"
            value={editingOpp.cableType}
            onChange={(val) => setEditingOpp({ ...editingOpp, cableType: val })}
            options={catalogCableTypes}
            moduleId="crm"
            catalogKey="cableTypes"
            placeholder="Seleccionar o escribir tecnología STC..."
            onOpenConfig={onOpenConfig}
          />
        </div>

        <div>
          <CreatableSelect
            label="Origen del Prospecto / Lead Source"
            value={editingOpp.leadSource || ''}
            onChange={(val) => setEditingOpp({ ...editingOpp, leadSource: val })}
            options={catalogLeadSources}
            moduleId="crm"
            catalogKey="leadSources"
            placeholder="Seleccionar o escribir origen (Licitación, Referido, etc)..."
            onOpenConfig={onOpenConfig}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Moneda</label>
            <CreatableSelect
              options={currencyCatalog.map((c) => ({ id: c.code || c.id, name: `${c.code || c.id} (${c.name})` }))}
              value={editingOpp.currency || 'USD'}
              onChange={(val) => {
                const newCurr = val as 'COP' | 'USD' | 'EUR';
                const trm = currentTrm > 0 ? currentTrm : getStoredTRM();
                const prevCurr = editingOpp.currency || 'USD';
                let newVal = editingOpp.estimatedValue || editingOpp.estimatedValueUSD;
                if (prevCurr === 'COP' && newCurr !== 'COP') {
                  newVal = Math.round(newVal / trm);
                } else if (prevCurr !== 'COP' && newCurr === 'COP') {
                  newVal = Math.round(newVal * trm);
                }
                const estUSD = newCurr === 'COP' ? Math.round(newVal / trm) : newVal;
                setEditingOpp({
                  ...editingOpp,
                  currency: newCurr,
                  estimatedValue: newVal,
                  estimatedValueUSD: estUSD,
                });
              }}
              placeholder="Moneda..."
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1 truncate">
              <span>Valor ({editingOpp.currency || 'USD'})</span>
            </label>
            <input
              type="number"
              required
              min={100}
              value={editingOpp.estimatedValue ?? editingOpp.estimatedValueUSD ?? ''}
              placeholder="0"
              onChange={(e) => {
                const val = Number(e.target.value);
                const trm = currentTrm > 0 ? currentTrm : getStoredTRM();
                const isCop = (editingOpp.currency || 'USD') === 'COP';
                const estUSD = isCop ? Math.round(val / trm) : val;
                setEditingOpp({
                  ...editingOpp,
                  estimatedValue: val,
                  estimatedValueUSD: estUSD,
                });
              }}
              className="w-full text-xs p-2.5 rounded-xl border border-gray-300 font-semibold focus:outline-hidden focus:border-[#00668F]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Etapa en el Pipeline</label>
          <CreatableSelect
            options={CRM_STAGES.map((stg) => ({ id: stg.id, name: stg.label, code: stg.id }))}
            value={editingOpp.stage}
            onChange={(val) => setEditingOpp({ ...editingOpp, stage: val as OpportunityStage })}
            placeholder="Seleccionar etapa..."
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Fecha Estimada de Cierre</label>
          <input
            type="date"
            value={editingOpp.expectedCloseDate}
            onChange={(e) => setEditingOpp({ ...editingOpp, expectedCloseDate: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-gray-700 mb-1">Responsable Comercial</label>
          <select
            value={editingOpp.assignedOwnerId || ''}
            onChange={(e) => {
              const emp = (employees || []).find((x) => x.id === e.target.value);
              setEditingOpp({
                ...editingOpp,
                assignedOwnerId: e.target.value,
                assignedOwnerName: emp ? emp.name : editingOpp.assignedOwnerName,
              });
            }}
            className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
          >
            <option value="">Seleccionar responsable...</option>
            {(() => {
              const activeEmps = (employees || []).filter((e) => (e as any).isActive !== false && (e as any).status !== 'Inactivo');
              const comerciales = activeEmps.filter((e) => {
                const txt = `${e.department || ''} ${(e as any).area || ''} ${e.role || ''} ${(e as any).cargo || ''}`
                  .normalize('NFD')
                  .replace(/[\u0300-\u036f]/g, '')
                  .toLowerCase();
                return txt.includes('comercial') || txt.includes('ventas');
              });
              const list = comerciales.length > 0 ? comerciales : activeEmps;
              return list.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ));
            })()}
          </select>
        </div>
      </div>

      <div className="p-3.5 bg-slate-50 rounded-xl space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[#00668F] uppercase tracking-wide block">
            Contacto Principal del Cliente
          </span>
          {contactSynced && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600">
              <Check className="w-3 h-3" /> Contacto sincronizado en ficha del cliente
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">Nombre y Cargo</label>
            <input
              type="text"
              placeholder="Ej: Ing. Jorge Restrepo"
              value={editingOpp.clientContactPerson || ''}
              onChange={(e) => { setContactSynced(false); setEditingOpp({ ...editingOpp, clientContactPerson: e.target.value }); }}
              onBlur={handleSyncContact}
              className="w-full text-xs p-2 rounded-lg border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">Teléfono / WhatsApp</label>
            <input
              type="text"
              placeholder="+57 310 123 4567"
              value={editingOpp.clientPhone || ''}
              onChange={(e) => { setContactSynced(false); setEditingOpp({ ...editingOpp, clientPhone: e.target.value }); }}
              onBlur={handleSyncContact}
              className="w-full text-xs p-2 rounded-lg border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-700 mb-0.5">Correo Electrónico</label>
            <input
              type="email"
              placeholder="contacto@operador.com"
              value={editingOpp.clientEmail || ''}
              onChange={(e) => { setContactSynced(false); setEditingOpp({ ...editingOpp, clientEmail: e.target.value }); }}
              onBlur={handleSyncContact}
              className="w-full text-xs p-2 rounded-lg border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F]"
            />
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-gray-700">Etiquetas / Tags de Clasificación</label>
        <div className="flex gap-1.5">
          <input
            type="text"
            placeholder="Escribir etiqueta (ej: Licitación, Urgente)..."
            value={newEditTagInput}
            onChange={(e) => setNewEditTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTag();
              }
            }}
            className="flex-1 text-xs p-2 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
          />
          <button
            type="button"
            onClick={() => handleAddTag()}
            className="px-3.5 py-2 bg-slate-100 hover:bg-[#00668F] hover:text-white text-gray-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Añadir
          </button>
        </div>

        {editingOpp.tags && editingOpp.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {editingOpp.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-[#00668F]"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="hover:text-red-600 cursor-pointer"
                >
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-bold text-gray-700 mb-1">Alcance Técnico & Observaciones</label>
        <textarea
          rows={3}
          value={editingOpp.technicalSpecs}
          onChange={(e) => setEditingOpp({ ...editingOpp, technicalSpecs: e.target.value })}
          placeholder="Describa el alcance de inspección, overhaul de mordazas, ensayos NDT, requisitos normativos..."
          className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
        />
      </div>
    </div>
  );
};
