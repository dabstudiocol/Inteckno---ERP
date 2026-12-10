import React, { useState, useEffect } from 'react';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { Plus, Search, FileText } from 'lucide-react';
import { getFirebaseDb } from '../../core/services/firebaseClient';
import { COLECCIONES_V3, normalizeOpportunityStage, oportunidadFromFirestore } from '../../core/services/spanishSchemaV3';
import { ContractsAndRupSection } from './ContractsAndRupSection';
import { ComercialApuSuite } from './ComercialApuSuite';
import { useErp } from '../../core/storage/erpStore';
import {
  Opportunity,
  OpportunityStage,
  CRMContact,
  OpportunityActivity,
  Project,
} from '../../types';
import type { DueDiligenceRecord } from '../../types/compliance';
import { ContactDetailModal } from './ContactDetailModal';
import { AwardOpportunityModal } from './components/AwardOpportunityModal';
import { UniversalModuleConfigModal } from '../../components/common/UniversalModuleConfigModal';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { useModuleCatalog } from '../../core/services/moduleConfigService';
import { getStoredTRM, formatUSD } from '../../core/services/trmService';
import { openOutlookWebCompose } from '../../core/services/m365Sync';
import { CrmPipelineBoard, getOppFinancialBreakdown } from './components/CrmPipelineBoard';
import { CrmContactsDirectory } from './components/CrmContactsDirectory';
import { NewOpportunityModal, NewOppFormState } from './components/NewOpportunityModal';
import { NewContactModal, NewContactFormState } from './components/NewContactModal';
import { EditOpportunityModal, OppModalTab } from './components/EditOpportunityModal';
import { OppActivityModals, MeetingFormState } from './components/OppActivityModals';
import {
  INITIAL_OPP_FORM,
  INITIAL_CONTACT_FORM,
  buildCombinedClientOptions,
  prepareOppForEdit,
} from './components/crmHelpers';

export { getOppFinancialBreakdown };

interface CrmModuleProps {
  activeTab?: 'pipeline' | 'contactos' | 'contratos' | 'apu';
}

export const CrmModule: React.FC<CrmModuleProps> = ({ activeTab: propActiveTab }) => {
  const {
    opportunities,
    contacts,
    partners,
    createOpportunity,
    updateOpportunity,
    deleteOpportunity,
    awardOpportunity,
    createContact,
    updateContact,
    deleteContact,
    currentUser,
    users,
    projects,
    createPartner,
    updatePartner,
    activeModuleId,
    setActiveModule,
    notify,
    createCalendarEvent,
    navigateWithContext,
    navigationContext,
    clearNavigationContext,
  } = useErp();

  const [liveOpportunities, setLiveOpportunities] = useState<Opportunity[]>(opportunities);
  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) {
      setLiveOpportunities(opportunities);
      return;
    }
    const unsub = onSnapshot(collection(db, COLECCIONES_V3.oportunidades), (snap) => {
      setLiveOpportunities(
        snap.docs.map((d) => oportunidadFromFirestore(d.id, d.data() as Record<string, unknown>) as Opportunity)
      );
    });
    return () => unsub();
  }, []);

  const derivedTab = propActiveTab || (activeModuleId === 'contactos' ? 'contactos' : 'pipeline');
  const [internalTab, setInternalTab] = useState<'pipeline' | 'contactos' | 'contratos' | 'apu'>(derivedTab);

  useEffect(() => {
    if (propActiveTab) setInternalTab(propActiveTab);
    else if (activeModuleId === 'contactos' || activeModuleId === 'crm') {
      setInternalTab(activeModuleId === 'crm' ? 'pipeline' : activeModuleId);
    }
  }, [propActiveTab, activeModuleId]);

  const activeTab = internalTab;
  const [searchQuery, setSearchQuery] = useState('');
  const [currentTrm, setCurrentTrm] = useState<number>(() => getStoredTRM());

  useEffect(() => {
    const handleTrmUpdate = (e: any) => {
      if (e.detail?.rate) setCurrentTrm(e.detail.rate);
    };
    window.addEventListener('inteckno_trm_updated', handleTrmUpdate);
    return () => window.removeEventListener('inteckno_trm_updated', handleTrmUpdate);
  }, []);

  const [isNewOppModalOpen, setIsNewOppModalOpen] = useState(false);
  const [isNewContactModalOpen, setIsNewContactModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [selectedOppForAward, setSelectedOppForAward] = useState<Opportunity | null>(null);
  const [oppPreviousStage, setOppPreviousStage] = useState<OpportunityStage | null>(null);
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [editingContact, setEditingContact] = useState<CRMContact | null>(null);
  const [oppToDelete, setOppToDelete] = useState<Opportunity | null>(null);
  const [contactToDelete, setContactToDelete] = useState<CRMContact | null>(null);
  const [oppModalTab, setOppModalTab] = useState<OppModalTab>('general');

  const [isScheduleMeetingModalOpen, setIsScheduleMeetingModalOpen] = useState(false);
  const [selectedOppForMeeting, setSelectedOppForMeeting] = useState<Opportunity | null>(null);
  const [meetingForm, setMeetingForm] = useState<MeetingFormState>({
    title: '',
    date: new Date().toISOString().split('T')[0],
    time: '10:00 AM - 11:00 AM',
    meetingMethod: 'virtual',
    attendees: '',
    location: '',
    description: '',
  });

  const [isQuickCallModalOpen, setIsQuickCallModalOpen] = useState(false);
  const [selectedOppForCall, setSelectedOppForCall] = useState<Opportunity | null>(null);
  const [callNotes, setCallNotes] = useState('');

  const catalogCableTypes = useModuleCatalog('crm', 'cableTypes');
  const catalogLeadSources = useModuleCatalog('crm', 'leadSources');
  const catalogCountries = useModuleCatalog('crm', 'countries');

  const combinedClientOptions = React.useMemo(
    () => buildCombinedClientOptions(partners, contacts),
    [partners, contacts]
  );

  const [oppForm, setOppForm] = useState<NewOppFormState>(INITIAL_OPP_FORM);
  const [contactForm, setContactForm] = useState<NewContactFormState>(INITIAL_CONTACT_FORM);

  useEffect(() => {
    if (
      navigationContext &&
      (navigationContext.targetModule === 'crm' ||
        navigationContext.targetModule === 'comercial' ||
        navigationContext.targetModule === 'contactos')
    ) {
      if (navigationContext.action === 'create_opportunity') {
        const d = navigationContext.data || {};
        setOppForm((prev) => ({
          ...prev,
          title: d.title || prev.title,
          clientName: d.clientName || prev.clientName,
          clientId: d.clientId || prev.clientId,
          clientContactPerson: d.contactPerson || d.clientContactPerson || prev.clientContactPerson,
          clientEmail: d.contactEmail || d.clientEmail || prev.clientEmail,
          clientPhone: d.contactPhone || d.clientPhone || prev.clientPhone,
          cableType: d.cableType || prev.cableType,
          country: d.country || prev.country,
          estimatedValueUSD: d.estimatedValueUSD || 0,
          stage: d.stage || 'qualification',
        }));
        setInternalTab('pipeline');
        setIsNewOppModalOpen(true);
        clearNavigationContext();
      } else if (navigationContext.action === 'view_opportunity') {
        setInternalTab('pipeline');
        if (navigationContext.data?.oppId) {
          const found = opportunities.find((o) => o.id === navigationContext.data.oppId);
          if (found) {
            setEditingOpp(found);
            setOppModalTab('general');
          }
        } else if (navigationContext.data?.query) {
          setSearchQuery(navigationContext.data.query);
        }
        clearNavigationContext();
      } else if (navigationContext.action === 'view_contact') {
        setInternalTab('contactos');
        if (navigationContext.data?.contactId) {
          const found = contacts.find((c) => c.id === navigationContext.data.contactId);
          if (found) setEditingContact(found);
        } else if (navigationContext.data?.query) {
          setSearchQuery(navigationContext.data.query);
        }
        clearNavigationContext();
      } else if (navigationContext.action === 'create_contact') {
        setInternalTab('contactos');
        setIsNewContactModalOpen(true);
        clearNavigationContext();
      }
    }
  }, [navigationContext, opportunities, contacts, clearNavigationContext]);

  const handleSelectOppToEdit = (opp: Opportunity) => {
    setEditingOpp(prepareOppForEdit(opp, currentTrm));
    setOppModalTab('general');
  };

  const handleOpenMeetingModal = (opp: Opportunity) => {
    setSelectedOppForMeeting(opp);
    setMeetingForm({
      title: `Reunión de Alineación Comercial: ${opp.code} - ${opp.title}`,
      date: new Date().toISOString().split('T')[0],
      time: '10:00 AM - 11:00 AM',
      meetingMethod: 'virtual',
      attendees: `${currentUser.name}, ${opp.clientContactPerson || opp.clientName}`,
      location: 'Microsoft Teams (Reunión Virtual)',
      description: `Sesión de trabajo comercial y técnica con ${opp.clientName} sobre el sistema ${opp.cableType}.`,
    });
    setIsScheduleMeetingModalOpen(true);
  };

  const handleSaveMeeting = () => {
    if (!selectedOppForMeeting) return;
    const opp = selectedOppForMeeting;
    const nowIso = new Date().toISOString();
    const startTime = meetingForm.time.split('-')[0]?.trim() || '10:00 AM';
    const endTime = meetingForm.time.split('-')[1]?.trim() || '11:00 AM';

    createCalendarEvent({
      title: meetingForm.title,
      date: meetingForm.date,
      time: meetingForm.time,
      startTime,
      endTime,
      type: 'visita_campo',
      location: meetingForm.meetingMethod === 'virtual' ? 'Microsoft Teams' : meetingForm.location || opp.country,
      meetingMethod: meetingForm.meetingMethod,
      teamsMeetingUrl:
        meetingForm.meetingMethod === 'virtual'
          ? `https://teams.microsoft.com/l/meetup-join/inteckno-${Date.now()}`
          : undefined,
      attendees: meetingForm.attendees.split(',').map((a) => a.trim()).filter(Boolean),
      projectCode: opp.code,
      projectName: opp.title,
      description: meetingForm.description,
    });

    const newAct: OpportunityActivity = {
      id: `ACT-${Date.now()}`,
      type: 'meeting',
      description: `Reunión agendada para el ${meetingForm.date} (${meetingForm.time}): ${meetingForm.title}`,
      authorName: currentUser.name,
      timestamp: nowIso,
    };

    const updatedLog = [newAct, ...(opp.activityLog || [])];
    updateOpportunity(opp.id, { activityLog: updatedLog, lastActivityAt: nowIso });
    if (editingOpp && editingOpp.id === opp.id) {
      setEditingOpp((prev) => (prev ? { ...prev, activityLog: updatedLog, lastActivityAt: nowIso } : null));
    }

    notify?.('success', 'Reunión Agendada', `Se integró la reunión al Calendario de Inteckno para ${opp.title}.`);
    setIsScheduleMeetingModalOpen(false);
    setSelectedOppForMeeting(null);
  };

  const handleQuickCall = (opp: Opportunity) => {
    setSelectedOppForCall(opp);
    setCallNotes('');
    setIsQuickCallModalOpen(true);
  };

  const handleSaveQuickCall = () => {
    if (!selectedOppForCall) return;
    const opp = selectedOppForCall;
    const nowIso = new Date().toISOString();
    const newAct: OpportunityActivity = {
      id: `ACT-${Date.now()}`,
      type: 'call',
      description: callNotes
        ? `Llamada telefónica: ${callNotes}`
        : 'Llamada telefónica de seguimiento comercial realizada con el cliente.',
      authorName: currentUser.name,
      timestamp: nowIso,
    };
    const updatedLog = [newAct, ...(opp.activityLog || [])];
    updateOpportunity(opp.id, { activityLog: updatedLog, lastActivityAt: nowIso });
    if (editingOpp && editingOpp.id === opp.id) {
      setEditingOpp((prev) => (prev ? { ...prev, activityLog: updatedLog, lastActivityAt: nowIso } : null));
    }

    notify?.('success', 'Llamada Registrada', `Se añadió la gestión a la bitácora de ${opp.title}.`);
    setIsQuickCallModalOpen(false);
    setSelectedOppForCall(null);
  };

  const handleQuickOutlookEmail = (opp: Opportunity) => {
    const to = opp.clientEmail || '';
    const subject = `[${opp.code}] Seguimiento Comercial: ${opp.title} - Inteckno S.A.S.`;
    const body = `Estimado(a) ${opp.clientContactPerson || opp.clientName},\n\nEs un placer saludarle desde INTECKNO S.A.S. Nos ponemos en contacto para hacer seguimiento a la oportunidad "${opp.title}" relacionada con el sistema ${opp.cableType}.\n\nQuedamos a su entera disposición para cualquier aclaración técnica o reunión de avance.\n\nCordialmente,\n\n${currentUser.name}\n${currentUser.roleLabel || 'Ingeniería Comercial STC'}\nINTECKNO S.A.S.\nMedellín, Colombia`;
    openOutlookWebCompose(to, subject, body);
  };

  const handleCreateOpp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oppForm.title || !oppForm.clientName) return;

    const trm = currentTrm > 0 ? currentTrm : getStoredTRM();
    const isCop = oppForm.currency === 'COP';
    const numVal = Number(oppForm.estimatedValue) || 0;
    const estUSD =
      Number(oppForm.estimatedValueUSD) > 0
        ? Number(oppForm.estimatedValueUSD)
        : isCop
          ? Math.round(numVal / trm)
          : numVal;

    const cleanStr = (v: unknown): string =>
      typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
    const cleanNit = cleanStr(oppForm.clientNit).replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const cleanName = cleanStr(oppForm.clientName).toLowerCase();
    const matchedPartner = partners.find(
      (p) =>
        (cleanNit && p.taxId && cleanStr(p.taxId).replace(/[^a-zA-Z0-9]/g, '').toLowerCase() === cleanNit) ||
        cleanStr((p as any).nombre || (p as any).razonSocial || p.name).toLowerCase() === cleanName
    );
    const matchedContact = contacts.find(
      (c) =>
        (cleanNit && c.nit && cleanStr(c.nit).replace(/[^a-zA-Z0-9]/g, '').toLowerCase() === cleanNit) ||
        cleanStr(c.company || c.name).toLowerCase() === cleanName
    );
    const resolvedClientId = oppForm.clientId || matchedPartner?.id || matchedContact?.id || `TER-${Date.now()}`;

    createOpportunity({
      ...oppForm,
      estimatedValue: numVal,
      estimatedValueUSD: estUSD,
      clientId: resolvedClientId,
      clientTaxId: oppForm.clientNit || matchedPartner?.taxId || matchedContact?.nit || undefined,
      clientNit: oppForm.clientNit || matchedPartner?.taxId || matchedContact?.nit || undefined,
      assignedOwnerId: oppForm.responsableId || currentUser.id,
      assignedOwnerName: oppForm.responsableNombre || currentUser.name,
    });

    setIsNewOppModalOpen(false);
    setOppForm(INITIAL_OPP_FORM);
  };

  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    const tipo = (contactForm as any).tipo || 'cliente';
    const trimmedName = (contactForm.name || '').trim();
    const trimmedCompany = (contactForm.company || '').trim();

    if (tipo === 'persona' && !trimmedName) return;
    if (tipo !== 'persona' && !trimmedCompany && !trimmedName) return;

    const resolvedNombre =
      tipo === 'persona'
        ? trimmedName
        : trimmedCompany || trimmedName;

    await createPartner({
      id: `TER-${Date.now()}`,
      tipo,
      type: tipo,
      nombre: resolvedNombre,
      name: resolvedNombre,
      razonSocial: resolvedNombre,
      contactoPrincipal: trimmedName,
      contactoCargo: (contactForm.role || '').trim(),
      correo: (contactForm.email || '').trim(),
      contactoCorreo: (contactForm.email || '').trim(),
      email: (contactForm.email || '').trim(),
      telefono: (contactForm.phone || '').trim(),
      contactoTelefono: (contactForm.phone || '').trim(),
      phone: (contactForm.phone || '').trim(),
      sistemaStc: (contactForm.stcSystem || '').trim(),
      nit: (contactForm.nit || '').trim(),
      duns: (contactForm.dunsId || '').trim(),
      sitioWeb: (contactForm.website || '').trim(),
      etiquetas: contactForm.tags || [],
      empresaVinculadaId: (contactForm as any).empresaVinculadaId || '',
      empresaVinculadaNombre: (contactForm as any).empresaVinculadaNombre || trimmedCompany,
      pais: (contactForm.country || 'Colombia').trim(),
      activo: true,
    } as any);

    setIsNewContactModalOpen(false);
    setContactForm(INITIAL_CONTACT_FORM);
  };

  const handleAward = (
    oppId: string,
    customProjectData?: Partial<Project>,
    dueDiligenceRecords?: DueDiligenceRecord[]
  ) => {
    const result = awardOpportunity(oppId, customProjectData, { dueDiligenceRecords });
    if (result.success) {
      setSelectedOppForAward(null);
      setOppPreviousStage(null);
      if (result.projectId) {
        navigateWithContext('proyectos', 'view_project', { projectId: result.projectId, tab: 'dashboard' });
      } else {
        setActiveModule('proyectos');
      }
    }
  };

  const handleCancelAward = () => {
    if (selectedOppForAward && oppPreviousStage && selectedOppForAward.stage !== oppPreviousStage) {
      updateOpportunity(selectedOppForAward.id, { stage: oppPreviousStage });
      notify?.('info', 'Adjudicación Cancelada', 'La oportunidad se mantuvo en su fase anterior.');
    }
    setSelectedOppForAward(null);
    setOppPreviousStage(null);
  };

  const filteredContacts = (partners as any[]).filter((cnt) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      String(cnt.contactoPrincipal || cnt.name || '').toLowerCase().includes(q) ||
      String(cnt.nombre || cnt.razonSocial || cnt.company || '').toLowerCase().includes(q) ||
      String(cnt.sistemaStc || cnt.stcSystem || cnt.tipoSistema || '').toLowerCase().includes(q) ||
      String(cnt.nit || cnt.taxId || '').toLowerCase().includes(q) ||
      String(cnt.duns || cnt.dunsId || '').toLowerCase().includes(q) ||
      (Array.isArray(cnt.etiquetas || cnt.tags) && (cnt.etiquetas || cnt.tags).some((t: string) => String(t).toLowerCase().includes(q))) ||
      String(cnt.industria || cnt.salesPurchases?.industry || '').toLowerCase().includes(q)
    );
  });

  if (activeTab === 'contactos' && editingContact) {
    const editAny = editingContact as any;
    const editName = String(editAny.nombre || editAny.razonSocial || editAny.company || editAny.name || '').trim().toLowerCase();
    const editEmail = String(editAny.correo || editAny.contactoCorreo || editAny.email || '').trim().toLowerCase();
    const sortedPartners = [...partners].sort((a, b) => (String(a.id).startsWith('TER-') ? -1 : String(b.id).startsWith('TER-') ? 1 : 0));
    const matchedTercero = sortedPartners.find((p: any) => {
      if (p.id === editingContact.id) return true;
      const pName = String(p.nombre || p.razonSocial || p.name || '').trim().toLowerCase();
      const pEmail = String(p.correo || p.contactoCorreo || p.email || '').trim().toLowerCase();
      return (editName && pName && pName === editName) || (editEmail && pEmail && pEmail === editEmail);
    }) as any;
    const hydratedContact = matchedTercero
      ? {
          ...editingContact,
          id: matchedTercero.id,
          company: matchedTercero.nombre || matchedTercero.name || editingContact.company,
          name: matchedTercero.contactoPrincipal || matchedTercero.contact || editingContact.name || '',
          role: matchedTercero.contactoCargo || editingContact.role || '',
          email: matchedTercero.contactoCorreo || matchedTercero.correo || matchedTercero.email || editingContact.email || '',
          phone: matchedTercero.contactoTelefono || matchedTercero.telefono || matchedTercero.phone || editingContact.phone || '',
          nit: matchedTercero.nit || matchedTercero.taxId || editingContact.nit || '',
          cableType: matchedTercero.tipoSistema || matchedTercero.cableType || editAny.cableType || '',
          country: matchedTercero.pais || matchedTercero.country || editingContact.country || 'Colombia',
        }
      : editingContact;
    return (
      <div className="space-y-4">
        <ContactDetailModal
          contact={hydratedContact}
          allContacts={contacts}
          erpUsers={users}
          onClose={() => setEditingContact(null)}
          onSave={(updatedContact) => {
            const updAny = updatedContact as any;
            if (matchedTercero || updatedContact.id.startsWith('TER-')) {
              updatePartner(updatedContact.id, {
                ...updAny,
                name: updatedContact.company,
                nombre: updatedContact.company,
                razonSocial: updatedContact.company,
                nit: updatedContact.nit,
                taxId: updatedContact.nit,
                country: updatedContact.country,
                pais: updatedContact.country,
                cableType: updAny.sistemaStc || updAny.stcSystem || updAny.cableType || '',
                tipoSistema: updAny.sistemaStc || updAny.stcSystem || updAny.cableType || '',
                sistemaStc: updAny.sistemaStc || updAny.stcSystem || updAny.cableType || '',
                stcSystem: updAny.sistemaStc || updAny.stcSystem || updAny.cableType || '',
                contact: updatedContact.name,
                contactoPrincipal: updatedContact.name,
                contactoCargo: updatedContact.role,
                email: updatedContact.email,
                correo: updatedContact.email,
                contactoCorreo: updatedContact.email,
                phone: updatedContact.phone,
                telefono: updatedContact.phone,
                contactoTelefono: updatedContact.phone,
              } as any);
            } else {
              updateContact(updatedContact.id, updatedContact);
            }
            setEditingContact(null);
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search size={14} className="absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            placeholder={
              activeTab === 'contactos'
                ? 'Buscar contacto por nombre, empresa, NIT o sistema...'
                : 'Buscar oportunidad por título, cliente o sistema...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 rounded-xl focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-center sm:justify-end w-full sm:w-auto">
          {activeTab === 'pipeline' && (
            <button
              onClick={() => setIsNewOppModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white text-xs font-semibold shadow-xs transition-transform active:scale-95 cursor-pointer"
            >
              <Plus size={15} />
              <span>Nueva Oportunidad</span>
            </button>
          )}

          {activeTab === 'contactos' && (
            <button
              onClick={() => setIsNewContactModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white text-xs font-semibold shadow-xs transition-transform active:scale-95 cursor-pointer"
            >
              <Plus size={15} />
              <span>Nuevo Contacto</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setInternalTab(activeTab === 'apu' ? 'pipeline' : 'apu')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border-none ${
              activeTab === 'apu'
                ? 'bg-[#19679E] text-white'
                : 'bg-[#323640] hover:bg-[#3E4350] text-[#E5E7EB]'
            }`}
          >
            <span>{activeTab === 'apu' ? 'Volver a Pipeline' : 'APU / AIU & Stage Gates'}</span>
          </button>

          <button
            type="button"
            onClick={() => setInternalTab(activeTab === 'contratos' ? 'pipeline' : 'contratos')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border-none ${
              activeTab === 'contratos'
                ? 'bg-[#19679E] text-white'
                : 'bg-[#323640] hover:bg-[#3E4350] text-[#E5E7EB]'
            }`}
          >
            <FileText size={14} />
            <span>{activeTab === 'contratos' ? 'Volver a Pipeline' : 'Contratos, Pólizas & RUP'}</span>
          </button>
        </div>
      </div>

      {activeTab === 'contratos' && <ContractsAndRupSection />}
      {activeTab === 'apu' && <ComercialApuSuite />}

      {activeTab === 'pipeline' && (
        <CrmPipelineBoard
          opportunities={liveOpportunities}
          projects={projects}
          searchQuery={searchQuery}
          currentTrm={currentTrm}
          currentUserName={currentUser.name}
          onSelectOppToEdit={handleSelectOppToEdit}
          onRequestAward={(opp, prevStage) => {
            setOppPreviousStage(prevStage);
            setSelectedOppForAward(opp);
          }}
          onRequestDelete={setOppToDelete}
          onUpdateOpportunity={async (id, data) => {
            updateOpportunity(id, data);
            const db = getFirebaseDb();
            if (db) {
              const stageNorm = data.stage ? normalizeOpportunityStage(data.stage) : undefined;
              const patch: Record<string, any> = {
                ...data,
                actualizadoEn: new Date().toISOString(),
              };
              if (stageNorm) {
                patch.etapa = stageNorm;
                patch.stage = stageNorm;
              }
              await setDoc(doc(db, COLECCIONES_V3.oportunidades, id), patch, { merge: true }).catch((err) =>
                console.error('[CrmModule] Error actualizando oportunidad en Firestore:', err)
              );
            }
          }}
          onOpenNewOppModal={(stage) => {
            setOppForm((prev) => ({ ...prev, stage }));
            setIsNewOppModalOpen(true);
          }}
          onQuickCall={handleQuickCall}
          onOpenMeetingModal={handleOpenMeetingModal}
          onQuickOutlookEmail={handleQuickOutlookEmail}
          onFilterClientInContacts={(clientName) => {
            setSearchQuery(clientName);
            setInternalTab('contactos');
          }}
          navigateWithContext={navigateWithContext}
          notify={notify}
        />
      )}

      {activeTab === 'contactos' && (
        <CrmContactsDirectory
          contacts={filteredContacts}
          onEditContact={setEditingContact}
          onCreateOppForContact={(cnt) => {
            const c = cnt as any;
            const isPersona = c.tipo === 'persona';
            const resolvedClientName = isPersona
              ? (c.contactoPrincipal || c.name || c.nombre || '')
              : (c.nombre || c.razonSocial || c.company || c.name || '');
            const resolvedContactPerson = isPersona
              ? (c.contactoPrincipal || c.name || c.nombre || '')
              : (c.contactoPrincipal || c.name || '');
            setOppForm((prev) => ({
              ...prev,
              title: '',
              clientName: resolvedClientName,
              clientId: cnt.id,
              clientNit: c.nit || '',
              clientContactPerson: resolvedContactPerson,
              clientEmail: c.correo || c.contactoCorreo || cnt.email || '',
              clientPhone: c.telefono || c.contactoTelefono || cnt.phone || '',
              country: c.pais || cnt.country || '',
              cableType: c.sistemaStc || cnt.stcSystem || '',
              stage: 'qualification',
            }));
            setIsNewOppModalOpen(true);
            setInternalTab('pipeline');
          }}
          onDeleteContact={setContactToDelete}
        />
      )}

      <NewOpportunityModal
        isOpen={isNewOppModalOpen}
        oppForm={oppForm}
        setOppForm={setOppForm}
        combinedClientOptions={combinedClientOptions}
        catalogCountries={catalogCountries}
        catalogCableTypes={catalogCableTypes}
        catalogLeadSources={catalogLeadSources}
        currentTrm={currentTrm}
        onClose={() => setIsNewOppModalOpen(false)}
        onSubmit={handleCreateOpp}
        onOpenConfig={() => setIsConfigModalOpen(true)}
      />

      {selectedOppForAward && (
        <AwardOpportunityModal
          opportunity={selectedOppForAward}
          partners={partners}
          contacts={contacts}
          erpUsers={users}
          currentTrm={currentTrm}
          onClose={handleCancelAward}
          onConfirmAward={(oppId, customData, ddRecords) => handleAward(oppId, customData, ddRecords)}
        />
      )}

      <NewContactModal
        isOpen={isNewContactModalOpen}
        contactForm={contactForm}
        setContactForm={setContactForm}
        onClose={() => setIsNewContactModalOpen(false)}
        onSubmit={handleCreateContact}
      />

      <EditOpportunityModal
        editingOpp={editingOpp}
        setEditingOpp={setEditingOpp}
        oppModalTab={oppModalTab}
        setOppModalTab={setOppModalTab}
        contacts={contacts}
        catalogCountries={catalogCountries}
        catalogCableTypes={catalogCableTypes}
        catalogLeadSources={catalogLeadSources}
        currentTrm={currentTrm}
        currentUser={currentUser}
        onUpdateOpportunity={updateOpportunity}
        onOpenMeetingModal={handleOpenMeetingModal}
        onQuickOutlookEmail={handleQuickOutlookEmail}
        onQuickCall={handleQuickCall}
        onOpenConfig={() => setIsConfigModalOpen(true)}
        notify={notify}
      />

      <OppActivityModals
        isScheduleMeetingModalOpen={isScheduleMeetingModalOpen}
        selectedOppForMeeting={selectedOppForMeeting}
        meetingForm={meetingForm}
        setMeetingForm={setMeetingForm}
        onCloseMeeting={() => setIsScheduleMeetingModalOpen(false)}
        onSaveMeeting={handleSaveMeeting}
        isQuickCallModalOpen={isQuickCallModalOpen}
        selectedOppForCall={selectedOppForCall}
        callNotes={callNotes}
        setCallNotes={setCallNotes}
        onCloseCall={() => setIsQuickCallModalOpen(false)}
        onSaveCall={handleSaveQuickCall}
      />

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="crm"
        moduleTitle="CRM y Pipeline Comercial"
      />

      <ConfirmDeleteModal
        isOpen={Boolean(oppToDelete)}
        title="¿Eliminar Oportunidad Comercial?"
        itemName={
          oppToDelete
            ? `${oppToDelete.title} - ${oppToDelete.clientName} (${formatUSD(oppToDelete.estimatedValueUSD)})`
            : ''
        }
        description="Esta acción eliminará la oportunidad y todo su historial de actividades y cotizaciones del pipeline comercial."
        confirmText="Eliminar Oportunidad"
        onConfirm={() => {
          if (oppToDelete) {
            deleteOpportunity(oppToDelete.id);
            setOppToDelete(null);
          }
        }}
        onCancel={() => setOppToDelete(null)}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(contactToDelete)}
        title="¿Eliminar Contacto del Directorio?"
        itemName={contactToDelete ? `${contactToDelete.name} (${contactToDelete.company || 'Cliente'})` : ''}
        description="Esta acción eliminará el contacto comercial de la libreta de direcciones."
        confirmText="Eliminar Contacto"
        onConfirm={() => {
          if (contactToDelete) {
            deleteContact(contactToDelete.id);
            setContactToDelete(null);
          }
        }}
        onCancel={() => setContactToDelete(null)}
      />
    </div>
  );
};
