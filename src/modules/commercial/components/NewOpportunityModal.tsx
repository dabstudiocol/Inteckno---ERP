import React, { useState, useMemo, useEffect } from 'react';
import { Briefcase, X, Check } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { getStoredTRM } from '../../../core/services/trmService';
import {
  buildFallbackSnapshot,
  convertAmountWithRates,
  fetchLiveRatesToCop,
  FxRatesSnapshot,
} from '../../../core/services/fxRatesService';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { useErp } from '../../../core/storage/erpStore';
import { syncContactToTercero } from '../utils/syncContactToTercero';
import { OpportunityStage } from '../../../types';

export interface NewOppFormState {
  title: string;
  clientId: string;
  clientName: string;
  clientNit: string;
  clientContactPerson: string;
  clientEmail: string;
  clientPhone: string;
  country: string;
  cableType: string;
  estimatedValue: number;
  estimatedValueUSD: number;
  currency: 'COP' | 'USD' | 'EUR';
  stage: OpportunityStage;
  expectedCloseDate: string;
  technicalSpecs: string;
  leadSource: string;
  tags: string[];
  responsableId?: string;
  responsableNombre?: string;
}

const SUGGESTED_TAGS = [
  'Licitación Pública',
  'Mantenimiento Preventivo',
  'Suministro OEM',
  'Inspección END/MRT',
  'Overhaul',
  'Urgente / Parada',
  'Exportación',
];

interface NewOpportunityModalProps {
  isOpen: boolean;
  oppForm: NewOppFormState;
  setOppForm: React.Dispatch<React.SetStateAction<NewOppFormState>>;
  combinedClientOptions: {
    id: string;
    name: string;
    code?: string;
    taxId?: string;
    contact?: string;
    email?: string;
    phone?: string;
    country?: string;
    cableType?: string;
  }[];
  catalogCountries: { id: string; name: string; code?: string }[];
  catalogCableTypes: { id: string; name: string; code?: string }[];
  catalogLeadSources: { id: string; name: string; code?: string }[];
  currentTrm: number;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onOpenConfig: () => void;
}

const firstNonEmpty = (...vals: any[]): string =>
  vals.find((v) => typeof v === 'string' && v.trim().length > 0)?.trim() || '';

const cleanStr = (v: unknown): string =>
  typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();

const safeLower = (v: unknown): string =>
  typeof v === 'string' ? v.toLowerCase() : v == null ? '' : String(v).toLowerCase();

export const NewOpportunityModal: React.FC<NewOpportunityModalProps> = ({
  isOpen,
  oppForm,
  setOppForm,
  combinedClientOptions,
  catalogCountries,
  catalogCableTypes,
  catalogLeadSources,
  currentTrm,
  onClose,
  onSubmit,
  onOpenConfig,
}) => {
  const [newOppTagInput, setNewOppTagInput] = useState('');
  const [contactSynced, setContactSynced] = useState(false);
  const currencyCatalog = useModuleCatalog('crm', 'currencies');
  const { employees, partners, createPartner, updatePartner } = useErp();
  const [oppError, setOppError] = useState('');
  const [fxRates, setFxRates] = useState<FxRatesSnapshot>(() =>
    buildFallbackSnapshot(currentTrm > 0 ? currentTrm : getStoredTRM())
  );

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetchLiveRatesToCop(currentTrm > 0 ? currentTrm : getStoredTRM()).then((snap) => {
      if (active) setFxRates(snap);
    });
    return () => {
      active = false;
    };
  }, [isOpen, currentTrm]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cleanStr(oppForm.title) || !cleanStr(oppForm.clientName)) {
      setOppError('Por favor ingresa el Título de la Oportunidad y selecciona o escribe un Cliente / Operador STC.');
      return;
    }
    setOppError('');
    try {
      await onSubmit(e);
    } catch (err: any) {
      setOppError(err?.message || 'Error al guardar la oportunidad en Firestore.');
    }
  };

  const commercialEmployees = useMemo(() => {
    const active = (employees || []).filter((e: any) => e.activo !== false && e.status !== 'inactive');
    const commercial = active.filter((e: any) => {
      const area = String(e.area || e.department || '').toLowerCase();
      const cargo = String(e.cargo || e.role || e.position || '').toLowerCase();
      return area.includes('comercial') || area.includes('ventas') || cargo.includes('comercial') || cargo.includes('ventas');
    });
    return commercial.length > 0 ? commercial : active;
  }, [employees]);

  const handleSyncContact = () => {
    const resolvedId = syncContactToTercero({
      clientId: oppForm.clientId,
      clientName: oppForm.clientName,
      clientNit: oppForm.clientNit,
      contactName: oppForm.clientContactPerson,
      contactPhone: oppForm.clientPhone,
      contactEmail: oppForm.clientEmail,
      country: oppForm.country,
      cableType: oppForm.cableType,
      partners,
      createPartner,
      updatePartner,
    });
    if (resolvedId) {
      if (!oppForm.clientId) {
        setOppForm((prev) => ({ ...prev, clientId: resolvedId }));
      }
      setContactSynced(true);
    }
  };

  if (!isOpen) return null;

  const handleAddTag = (tagToAdd?: string) => {
    const tag = (tagToAdd || newOppTagInput).trim();
    if (!tag) return;
    setOppForm((prev) => {
      const current = prev.tags || [];
      if (current.includes(tag)) return prev;
      return { ...prev, tags: [...current, tag] };
    });
    if (!tagToAdd) setNewOppTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setOppForm((prev) => ({
      ...prev,
      tags: (prev.tags || []).filter((t) => t !== tagToRemove),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        <div className="shrink-0 px-5 py-3.5 border-b border-gray-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2 text-sm font-bold text-gray-900">
            <Briefcase size={18} className="text-[#00668F]" />
            Registrar Nueva Oportunidad STC
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-lg font-bold p-1 rounded-lg hover:bg-gray-100 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
            <div>
              <label className="text-xs font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">
                Título de la Oportunidad / Licitación
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Inspección Anual y Overhaul - Teleférico Monserrate"
                value={oppForm.title}
                onChange={(e) => setOppForm({ ...oppForm, title: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl bg-slate-100 text-gray-800 focus:bg-white focus:outline-hidden"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <CreatableSelect
                  label="Cliente / Operador STC"
                  required
                  value={oppForm.clientName}
                  onChange={(val) => {
                    const match = combinedClientOptions.find(
                      (c) => safeLower(c.name) === safeLower(val) || c.id === val
                    );
                    if (match) {
                      const matchedPartner = (partners || []).find((p: any) => p.id === match.id) as any;
                      const isPersona = matchedPartner?.tipo === 'persona';
                      const resolvedContactPerson = matchedPartner
                        ? isPersona
                          ? firstNonEmpty(matchedPartner.contactoPrincipal, matchedPartner.name, matchedPartner.nombre)
                          : firstNonEmpty(matchedPartner.contactoPrincipal, matchedPartner.name)
                        : match.contact || '';
                      setOppForm({
                        ...oppForm,
                        clientId: match.id,
                        clientName: match.name,
                        clientNit: match.taxId || oppForm.clientNit,
                        clientContactPerson: resolvedContactPerson || oppForm.clientContactPerson,
                        clientEmail: match.email || oppForm.clientEmail,
                        clientPhone: match.phone || oppForm.clientPhone,
                        country: match.country || oppForm.country,
                        cableType: match.cableType || oppForm.cableType,
                      });
                    } else {
                      setOppForm({ ...oppForm, clientName: val, clientId: '' });
                    }
                  }}
                  options={combinedClientOptions.map((c) => ({
                    id: c.id,
                    name: c.name,
                    code: c.code,
                  }))}
                  placeholder="Seleccionar o escribir cliente..."
                  allowCustomText={true}
                  isClearable={true}
                />
              </div>
              <div>
                <CreatableSelect
                  label="País"
                  value={oppForm.country}
                  onChange={(val) => setOppForm({ ...oppForm, country: val })}
                  options={catalogCountries}
                  moduleId="crm"
                  catalogKey="countries"
                  placeholder="Seleccionar o escribir país..."
                  isClearable={true}
                />
              </div>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl space-y-2">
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-start">
                <div>
                  <label className="text-[11px] font-semibold text-gray-700 mb-0.5 min-h-[20px] flex items-center">
                    NIT / Identificación Tributaria
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: 900.123.456-7"
                    value={oppForm.clientNit}
                    onChange={(e) => setOppForm({ ...oppForm, clientNit: e.target.value })}
                    className="w-full text-xs p-2 rounded-lg bg-white text-gray-800 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-700 mb-0.5 min-h-[20px] flex items-center">
                    Persona de Contacto / Encargado
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Ing. Jorge Restrepo (Gerente de Mantenimiento)"
                    value={oppForm.clientContactPerson}
                    onChange={(e) => { setContactSynced(false); setOppForm({ ...oppForm, clientContactPerson: e.target.value }); }}
                    onBlur={handleSyncContact}
                    className="w-full text-xs p-2 rounded-lg bg-white text-gray-800 focus:outline-hidden"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-start">
                <div>
                  <label className="text-[11px] font-semibold text-gray-700 mb-0.5 min-h-[20px] flex items-center">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="text"
                    placeholder="+57 310 123 4567"
                    value={oppForm.clientPhone}
                    onChange={(e) => { setContactSynced(false); setOppForm({ ...oppForm, clientPhone: e.target.value }); }}
                    onBlur={handleSyncContact}
                    className="w-full text-xs p-2 rounded-lg bg-white text-gray-800 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-gray-700 mb-0.5 min-h-[20px] flex items-center">
                    Correo Electrónico
                  </label>
                  <input
                    type="email"
                    placeholder="jorge.restrepo@metro.gov.co"
                    value={oppForm.clientEmail}
                    onChange={(e) => { setContactSynced(false); setOppForm({ ...oppForm, clientEmail: e.target.value }); }}
                    onBlur={handleSyncContact}
                    className="w-full text-xs p-2 rounded-lg bg-white text-gray-800 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5 whitespace-nowrap">
                  Moneda
                </label>
                <CreatableSelect
                  options={currencyCatalog.map((c) => {
                    const code = String(c.code || c.id).toUpperCase();
                    const CURRENCY_LABELS: Record<string, string> = {
                      COP: 'COP ($) — Peso Colombiano',
                      USD: 'USD ($) — Dólar Estadounidense',
                      EUR: 'EUR (€) — Euro',
                      BOB: 'BOB (Bs) — Boliviano',
                      BRL: 'BRL (R$) — Real Brasileño',
                      PEN: 'PEN (S/) — Sol Peruano',
                      CLP: 'CLP ($) — Peso Chileno',
                      MXN: 'MXN ($) — Peso Mexicano',
                    };
                    return {
                      id: code,
                      name: CURRENCY_LABELS[code] || `${code} — ${String(c.name || code).trim()}`,
                    };
                  })}
                  value={oppForm.currency || 'COP'}
                  onChange={(val) => {
                    const newCurr = (val || 'COP').toUpperCase() as 'COP' | 'USD' | 'EUR';
                    const newVal = Number(oppForm.estimatedValue) || 0;
                    const { usdEquivalent } = convertAmountWithRates(newVal, newCurr, fxRates);
                    setOppForm({
                      ...oppForm,
                      currency: newCurr,
                      estimatedValue: newVal,
                      estimatedValueUSD: usdEquivalent,
                    });
                  }}
                  placeholder="Moneda..."
                  inputClassName="bg-[#323846] h-11"
                />
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5 whitespace-nowrap">
                  Valor ({oppForm.currency || 'COP'})
                </label>
                <input
                  type="number"
                  min="100"
                  required
                  value={oppForm.estimatedValue || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    const { usdEquivalent } = convertAmountWithRates(
                      val,
                      oppForm.currency || 'COP',
                      fxRates
                    );
                    setOppForm({
                      ...oppForm,
                      estimatedValue: val,
                      estimatedValueUSD: usdEquivalent,
                    });
                  }}
                  className="w-full h-11 text-xs px-3 rounded-xl bg-[#323846] hover:bg-[#3A4152] text-white placeholder-neutral-400 font-semibold focus:outline-hidden"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-neutral-300 mb-1.5 whitespace-nowrap">
                  Fecha Estimada de Cierre
                </label>
                <input
                  type="date"
                  required
                  value={oppForm.expectedCloseDate}
                  onChange={(e) => setOppForm({ ...oppForm, expectedCloseDate: e.target.value })}
                  className="w-full h-11 text-xs px-3 rounded-xl bg-[#323846] hover:bg-[#3A4152] text-white placeholder-neutral-400 focus:outline-hidden"
                />
              </div>

              <div className="md:col-span-12 text-xs text-sky-400 flex flex-wrap items-center justify-between gap-2 bg-[#1E222B] rounded-xl px-3.5 py-2">
                {(() => {
                  const curr = (oppForm.currency || 'COP').toUpperCase();
                  if (curr === 'COP') {
                    return <span>Moneda base del ERP: Peso Colombiano (COP)</span>;
                  }
                  const { copEquivalent, rateToCop } = convertAmountWithRates(
                    oppForm.estimatedValue || 0,
                    curr,
                    fxRates
                  );
                  return (
                    <>
                      <span>
                        Equivalente estimado: ${' '}
                        {copEquivalent.toLocaleString('es-CO', { maximumFractionDigits: 0 })} COP
                      </span>
                      <span>
                        Tasa vigente: 1 {curr} = ${' '}
                        {rateToCop.toLocaleString('es-CO', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}{' '}
                        COP
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
              <div>
                <CreatableSelect
                  label="Tipo de Sistema STC"
                  value={oppForm.cableType}
                  onChange={(val) => setOppForm({ ...oppForm, cableType: val })}
                  options={catalogCableTypes}
                  moduleId="crm"
                  catalogKey="cableTypes"
                  placeholder="Seleccionar o escribir tecnología STC..."
                  onOpenConfig={onOpenConfig}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">
                  Responsable Comercial
                </label>
                <select
                  value={oppForm.responsableId || commercialEmployees[0]?.id || 'COL-1034986228'}
                  onChange={(e) => {
                    const emp = commercialEmployees.find((em: any) => em.id === e.target.value);
                    setOppForm({
                      ...oppForm,
                      responsableId: e.target.value,
                      responsableNombre: emp ? emp.name : oppForm.responsableNombre,
                    });
                  }}
                  className="w-full text-xs p-2.5 rounded-xl bg-slate-100 text-gray-800 font-medium focus:bg-white focus:outline-hidden"
                >
                  {commercialEmployees.map((emp: any) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} {emp.cargo || emp.role ? `— ${emp.cargo || emp.role}` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <CreatableSelect
                label="Origen de la Oportunidad / Prospecto"
                value={oppForm.leadSource || ''}
                onChange={(val) => setOppForm({ ...oppForm, leadSource: val })}
                options={catalogLeadSources}
                moduleId="crm"
                catalogKey="leadSources"
                placeholder="Seleccionar o escribir origen (Licitación, Referido, etc)..."
                onOpenConfig={onOpenConfig}
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-gray-700">Etiquetas / Tags</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Escribir etiqueta (ej: Licitación, Urgente)..."
                  value={newOppTagInput}
                  onChange={(e) => setNewOppTagInput(e.target.value)}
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
                  className="px-3 py-2 bg-slate-100 hover:bg-[#00668F] hover:text-white text-gray-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Añadir
                </button>
              </div>

              {oppForm.tags && oppForm.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {oppForm.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-[#00668F]"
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

              <div className="flex flex-wrap items-center gap-1 pt-1">
                <span className="text-[10px] text-gray-400 font-medium">Sugeridas:</span>
                {SUGGESTED_TAGS.map((sug) => {
                  const isSelected = (oppForm.tags || []).includes(sug);
                  return (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => (isSelected ? handleRemoveTag(sug) : handleAddTag(sug))}
                      className={`text-[10px] px-2 py-0.5 rounded-md font-medium transition-colors cursor-pointer ${
                        isSelected ? 'bg-[#00668F] text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
                      }`}
                    >
                      {isSelected ? `✓ ${sug}` : `+ ${sug}`}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Alcance Técnico Inicial</label>
              <textarea
                rows={2}
                placeholder="Resumen del requerimiento de ingeniería, repuestos o paradas programadas..."
                value={oppForm.technicalSpecs}
                onChange={(e) => setOppForm({ ...oppForm, technicalSpecs: e.target.value })}
                className="w-full text-xs p-2.5 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
              />
            </div>
          </div>

          {oppError && (
            <p className="text-orange-400 text-xs font-medium px-5 pt-2">{oppError}</p>
          )}
          <div className="shrink-0 px-5 py-3 border-t border-gray-100 bg-gray-50/90 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-200/70 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-bold bg-[#00668F] hover:bg-[#005273] text-white rounded-xl shadow-xs cursor-pointer active:scale-95 transition-transform"
            >
              Guardar Oportunidad
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
