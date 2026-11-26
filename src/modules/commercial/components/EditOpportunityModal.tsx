import React, { useState } from 'react';
import {
  Briefcase,
  Sparkles,
  Check,
  Layers,
  History,
  HandCoins,
  FileCheck,
  Users,
  Calendar,
  Mail,
} from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { EntityCommentsPanel } from '../../../components/common/EntityCommentsPanel';
import {
  CRMContact,
  Opportunity,
  OpportunityActivity,
  User,
} from '../../../types';
import { getStoredTRM } from '../../../core/services/trmService';
import { calculateDealScore } from '../../../core/services/lucianaService';
import { OppGeneralTab } from './OppGeneralTab';
import { OppQuotationTab } from './OppQuotationTab';
import { OppTenderPliegosTab } from './OppTenderPliegosTab';
import { OppBuyingCenterTab } from './OppBuyingCenterTab';
import { OppProposalTab } from './OppProposalTab';

export type OppModalTab = 'general' | 'bitacora' | 'cotizador' | 'pliegos' | 'stakeholders' | 'propuesta';

interface EditOpportunityModalProps {
  editingOpp: Opportunity | null;
  setEditingOpp: React.Dispatch<React.SetStateAction<Opportunity | null>>;
  oppModalTab: OppModalTab;
  setOppModalTab: React.Dispatch<React.SetStateAction<OppModalTab>>;
  contacts: CRMContact[];
  catalogCountries: { id: string; name: string; code?: string }[];
  catalogCableTypes: { id: string; name: string; code?: string }[];
  catalogLeadSources: { id: string; name: string; code?: string }[];
  currentTrm: number;
  currentUser: User;
  onUpdateOpportunity: (id: string, data: Partial<Opportunity>) => void;
  onOpenMeetingModal: (opp: Opportunity) => void;
  onQuickOutlookEmail: (opp: Opportunity) => void;
  onQuickCall: (opp: Opportunity) => void;
  onOpenConfig: () => void;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const EditOpportunityModal: React.FC<EditOpportunityModalProps> = ({
  editingOpp,
  setEditingOpp,
  oppModalTab,
  setOppModalTab,
  contacts,
  catalogCountries,
  catalogCableTypes,
  catalogLeadSources,
  currentTrm,
  currentUser,
  onUpdateOpportunity,
  onOpenMeetingModal,
  onQuickOutlookEmail,
  onQuickCall,
  onOpenConfig,
  notify,
}) => {
  const [activeQuotationIndex, setActiveQuotationIndex] = useState(0);
  const [newActivityForm, setNewActivityForm] = useState<{
    type: OpportunityActivity['type'];
    description: string;
  }>({ type: 'call', description: '' });

  if (!editingOpp) return null;

  const ds = calculateDealScore(editingOpp);
  const score = editingOpp.aiDealScore ?? ds.score;

  const handleSaveAndClose = () => {
    const activeQuote = (editingOpp.quotations || [])[activeQuotationIndex] || editingOpp.quotations?.[0];
    const finalOpp = { ...editingOpp };
    if (activeQuote && (activeQuote.items?.length ?? 0) > 0 && (activeQuote.total || 0) > 0) {
      const qTotal = Math.round(activeQuote.total);
      const qCurr = activeQuote.currency || finalOpp.currency || 'COP';
      finalOpp.currency = qCurr;
      finalOpp.estimatedValue = qTotal;
      const trm = currentTrm || getStoredTRM();
      finalOpp.estimatedValueUSD = qCurr === 'COP' ? Math.round(qTotal / trm) : qTotal;
    }
    onUpdateOpportunity(finalOpp.id, finalOpp);
    notify?.('success', 'Oportunidad Guardada', `Cambios en ${finalOpp.code} aplicados con éxito.`);
    setEditingOpp(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border border-gray-200">
        <div className="bg-[#00668F] text-white px-5 py-3.5 shrink-0 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center text-white shrink-0">
              <Briefcase size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full text-white">
                  {editingOpp.code}
                </span>
                <span className="text-[10px] text-sky-200 truncate">
                  {editingOpp.country} • {editingOpp.clientName}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-bold text-white truncate">{editingOpp.title}</h3>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 text-white text-xs font-bold"
              title={editingOpp.aiDealScoreDetails || ds.details}
            >
              <Sparkles size={14} className="text-amber-300" />
              <span>{score}% Deal Score</span>
            </div>

            <button
              type="button"
              onClick={handleSaveAndClose}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors cursor-pointer"
            >
              <Check size={14} />
              <span>Guardar</span>
            </button>

            <button
              type="button"
              onClick={() => setEditingOpp(null)}
              className="text-white/80 hover:text-white p-1.5 rounded-lg hover:bg-white/10 text-sm font-bold cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 px-4 py-2.5 border-b border-gray-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={() => setOppModalTab('general')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              oppModalTab === 'general' ? 'bg-[#00668F] text-white shadow-2xs' : 'text-gray-600 hover:bg-slate-200/70'
            }`}
          >
            <Layers size={13} />
            <span>General & Score</span>
          </button>

          <button
            type="button"
            onClick={() => setOppModalTab('bitacora')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              oppModalTab === 'bitacora' ? 'bg-[#00668F] text-white shadow-2xs' : 'text-gray-600 hover:bg-slate-200/70'
            }`}
          >
            <History size={13} />
            <span>Bitácora</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">
              {editingOpp.activityLog?.length || 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setOppModalTab('cotizador')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              oppModalTab === 'cotizador' ? 'bg-[#00668F] text-white shadow-2xs' : 'text-gray-600 hover:bg-slate-200/70'
            }`}
          >
            <HandCoins size={13} />
            <span>Cotizador & Precios</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">
              {editingOpp.quotations?.length || 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setOppModalTab('pliegos')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              oppModalTab === 'pliegos' ? 'bg-[#00668F] text-white shadow-2xs' : 'text-gray-600 hover:bg-slate-200/70'
            }`}
          >
            <FileCheck size={13} />
            <span>Pliegos Licitación</span>
            {editingOpp.pliegoAnalysis && (
              <span
                className={`text-[9px] px-1.5 py-0.2 rounded-full font-bold ${
                  editingOpp.pliegoAnalysis.intecknoFitVerdict === 'cumple'
                    ? 'bg-emerald-500 text-white'
                    : 'bg-amber-500 text-white'
                }`}
              >
                {editingOpp.pliegoAnalysis.intecknoFitVerdict}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setOppModalTab('stakeholders')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              oppModalTab === 'stakeholders'
                ? 'bg-[#00668F] text-white shadow-2xs'
                : 'text-gray-600 hover:bg-slate-200/70'
            }`}
          >
            <Users size={13} />
            <span>Comité del Cliente (Buying Center)</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-white/20">
              {editingOpp.stakeholders?.length || 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setOppModalTab('propuesta')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer shrink-0 ${
              oppModalTab === 'propuesta' ? 'bg-[#00668F] text-white shadow-2xs' : 'text-gray-600 hover:bg-slate-200/70'
            }`}
          >
            <Sparkles size={13} className="text-amber-500" />
            <span>Propuesta Comercial</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {oppModalTab === 'general' && (
            <OppGeneralTab
              editingOpp={editingOpp}
              setEditingOpp={setEditingOpp}
              contacts={contacts}
              catalogCountries={catalogCountries}
              catalogCableTypes={catalogCableTypes}
              catalogLeadSources={catalogLeadSources}
              currentTrm={currentTrm}
              onOpenConfig={onOpenConfig}
              notify={notify}
            />
          )}

          {oppModalTab === 'bitacora' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-gray-200">
                <span className="text-xs font-bold text-gray-700">Acciones de Gestión Directa:</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenMeetingModal(editingOpp)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#00668F] text-white text-xs font-bold hover:bg-[#005273] transition-colors cursor-pointer"
                  >
                    <Calendar size={13} />
                    <span>Agendar Reunión (Teams)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickOutlookEmail(editingOpp)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-bold hover:bg-sky-700 transition-colors cursor-pointer"
                  >
                    <Mail size={13} />
                    <span>Redactar en Outlook Web</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-gray-200 bg-white space-y-3">
                <h4 className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                  Registrar Nueva Interacción con el Cliente
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">Tipo de Actividad</label>
                    <CreatableSelect
                      options={[
                        { id: 'call', name: '📞 Llamada Telefónica' },
                        { id: 'email', name: '✉️ Correo Electrónico' },
                        { id: 'meeting', name: '🤝 Reunión / Mesa Técnica' },
                        { id: 'document_sent', name: '📄 Envío de Documento' },
                        { id: 'note', name: '📝 Nota Interna' },
                      ]}
                      value={newActivityForm.type}
                      onChange={(val) => setNewActivityForm({ ...newActivityForm, type: val as any })}
                      placeholder="Tipo de actividad..."
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-gray-600 mb-1">
                      Descripción / Conclusiones del Seguimiento
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Ej: Se acordó envío de cotización preliminar para el próximo viernes..."
                        value={newActivityForm.description}
                        onChange={(e) => setNewActivityForm({ ...newActivityForm, description: e.target.value })}
                        className="flex-1 text-xs p-2 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newActivityForm.description.trim()) return;
                          const nowIso = new Date().toISOString();
                          const newAct: OpportunityActivity = {
                            id: `ACT-${Date.now()}`,
                            type: newActivityForm.type,
                            description: newActivityForm.description.trim(),
                            authorName: currentUser.name,
                            timestamp: nowIso,
                          };
                          const updatedLog = [newAct, ...(editingOpp.activityLog || [])];
                          setEditingOpp({ ...editingOpp, activityLog: updatedLog, lastActivityAt: nowIso });
                          onUpdateOpportunity(editingOpp.id, { activityLog: updatedLog, lastActivityAt: nowIso });
                          setNewActivityForm({ type: 'call', description: '' });
                          notify?.('success', 'Actividad Registrada', 'Se actualizó la bitácora comercial.');
                        }}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
                      >
                        Registrar
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">
                  Historial Cronológico de Bitácora ({editingOpp.activityLog?.length || 0})
                </span>

                {(!editingOpp.activityLog || editingOpp.activityLog.length === 0) && (
                  <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-gray-200">
                    <History size={24} className="mx-auto text-gray-400 mb-2" />
                    <p className="text-xs font-bold text-gray-700">Sin actividades registradas</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Registra llamadas, correos o reuniones para eliminar la alerta de estancamiento.
                    </p>
                  </div>
                )}

                {editingOpp.activityLog &&
                  editingOpp.activityLog.map((act) => {
                    const iconMap = {
                      call: '📞',
                      email: '✉️',
                      meeting: '🤝',
                      document_sent: '📄',
                      stage_change: '🔄',
                      note: '📝',
                    };
                    const badgeMap = {
                      call: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      email: 'bg-sky-50 text-sky-700 border-sky-200',
                      meeting: 'bg-purple-50 text-purple-700 border-purple-200',
                      document_sent: 'bg-amber-50 text-amber-700 border-amber-200',
                      stage_change: 'bg-slate-100 text-slate-700 border-slate-200',
                      note: 'bg-gray-50 text-gray-700 border-gray-200',
                    };
                    return (
                      <div
                        key={act.id}
                        className="p-3 rounded-xl bg-white border border-gray-200 shadow-2xs flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="flex items-start gap-2.5">
                          <span className="text-base shrink-0">{iconMap[act.type] || '📌'}</span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wide border ${
                                  badgeMap[act.type] || 'bg-slate-50 text-gray-600'
                                }`}
                              >
                                {act.type}
                              </span>
                              <span className="text-[10px] text-gray-400">Por {act.authorName}</span>
                            </div>
                            <p className="text-gray-800 font-medium mt-1 leading-relaxed">{act.description}</p>
                          </div>
                        </div>
                        <span className="text-[10px] text-gray-400 whitespace-nowrap shrink-0">
                          {new Date(act.timestamp).toLocaleDateString()}{' '}
                          {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    );
                  })}
              </div>

              <EntityCommentsPanel
                entityType="opportunity"
                entityId={editingOpp.id}
                title={`Comentarios y Bitácora Contextual (${editingOpp.code})`}
              />
            </div>
          )}

          {oppModalTab === 'cotizador' && (
            <OppQuotationTab
              editingOpp={editingOpp}
              setEditingOpp={setEditingOpp}
              activeQuotationIndex={activeQuotationIndex}
              setActiveQuotationIndex={setActiveQuotationIndex}
              currentTrm={currentTrm}
              notify={notify}
            />
          )}

          {oppModalTab === 'pliegos' && (
            <OppTenderPliegosTab editingOpp={editingOpp} setEditingOpp={setEditingOpp} notify={notify} />
          )}

          {oppModalTab === 'stakeholders' && (
            <OppBuyingCenterTab
              editingOpp={editingOpp}
              setEditingOpp={setEditingOpp}
              contacts={contacts}
              currentUserName={currentUser.name}
              currentUserRoleLabel={currentUser.roleLabel}
              onQuickCall={onQuickCall}
              notify={notify}
            />
          )}

          {oppModalTab === 'propuesta' && (
            <OppProposalTab editingOpp={editingOpp} currentUser={currentUser} notify={notify} />
          )}
        </div>

        <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-t border-gray-200 shrink-0">
          <span className="text-[11px] text-gray-500 font-medium">
            Última gestión:{' '}
            {editingOpp.lastActivityAt ? new Date(editingOpp.lastActivityAt).toLocaleDateString() : 'Sin bitácora'}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditingOpp(null)}
              className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-200/70 rounded-xl cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleSaveAndClose}
              className="px-5 py-2 text-xs font-bold bg-[#00668F] text-white rounded-xl shadow-xs hover:bg-[#005273] cursor-pointer"
            >
              Guardar Todos los Cambios
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
