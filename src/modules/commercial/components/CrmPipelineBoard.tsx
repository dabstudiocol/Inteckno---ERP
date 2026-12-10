import React, { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { normalizeOpportunityStage } from '../../../core/services/spanishSchemaV3';
import {
  Plus,
  Building2,
  ArrowRight,
  Sparkles,
  Pencil,
  GripVertical,
  Phone,
  Mail,
  Clock,
  Calendar,
  Trash2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { Opportunity, OpportunityStage, OpportunityActivity, Project } from '../../../types';
import { getStoredTRM, convertUSDToCOP, formatCOP, formatUSD } from '../../../core/services/trmService';
import { calculateDealScore } from '../../../core/services/lucianaService';

export const CRM_STAGES: { id: OpportunityStage; label: string; color: string; badge: string }[] = [
  { id: 'prospecting', label: 'Prospección', color: 'border-none', badge: 'bg-[rgba(37,99,235,0.28)] text-[#93C5FD]' },
  { id: 'qualification', label: 'Calificación', color: 'border-none', badge: 'bg-[rgba(6,182,212,0.24)] text-[#67E8F9]' },
  { id: 'technical_proposal', label: 'Oferta Técnica', color: 'border-none', badge: 'bg-[rgba(139,92,246,0.28)] text-[#DDD6FE]' },
  { id: 'economic_proposal', label: 'Oferta Económica', color: 'border-none', badge: 'bg-[rgba(245,158,11,0.26)] text-[#FCD34D]' },
  { id: 'under_review', label: 'Revisión Cliente', color: 'border-none', badge: 'bg-[rgba(217,130,43,0.26)] text-[#FBBF24]' },
  { id: 'awarded', label: 'Adjudicada', color: 'border-none', badge: 'bg-[rgba(16,185,129,0.26)] text-[#6EE7B7]' },
];

export function getOppFinancialBreakdown(opp: Opportunity, currentTrm: number) {
  const trm = currentTrm > 0 ? currentTrm : getStoredTRM();
  const rawCurr = String((opp as any).moneda || opp.currency || 'COP').trim().toUpperCase();
  const isCop =
    rawCurr === 'COP' ||
    (!rawCurr && (opp.estimatedValueUSD > 2000000 || (opp.estimatedValue && opp.estimatedValue > 2000000)));

  if (isCop) {
    const copVal = Number((opp as any).valorEstimadoCOP ?? (opp as any).valorEstimado ?? opp.estimatedValue ?? opp.estimatedValueUSD ?? 0);
    const usdVal = Math.round(copVal / trm);
    return {
      primary: formatCOP(copVal),
      secondary: formatUSD(usdVal),
      copVal,
      usdVal,
      currency: 'COP',
      isCop: true,
    };
  }
  const usdVal = opp.estimatedValueUSD || opp.estimatedValue || 0;
  const copVal = convertUSDToCOP(usdVal, trm);
  return {
    primary: formatCOP(copVal),
    secondary: formatUSD(usdVal),
    copVal,
    usdVal,
    currency: rawCurr || 'USD',
    isCop: false,
  };
}

interface CrmPipelineBoardProps {
  opportunities: Opportunity[];
  projects: Project[];
  searchQuery: string;
  currentTrm: number;
  currentUserName: string;
  onSelectOppToEdit: (opp: Opportunity) => void;
  onRequestAward: (opp: Opportunity, prevStage: OpportunityStage) => void;
  onRequestDelete: (opp: Opportunity) => void;
  onUpdateOpportunity: (id: string, data: Partial<Opportunity>) => void;
  onOpenNewOppModal: (stage: OpportunityStage) => void;
  onQuickCall: (opp: Opportunity) => void;
  onOpenMeetingModal: (opp: Opportunity) => void;
  onQuickOutlookEmail: (opp: Opportunity) => void;
  onFilterClientInContacts: (clientName: string) => void;
  navigateWithContext: (targetModule: string, action: string, data?: any) => void;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const CrmPipelineBoard: React.FC<CrmPipelineBoardProps> = ({
  opportunities,
  projects,
  searchQuery,
  currentTrm,
  currentUserName,
  onSelectOppToEdit,
  onRequestAward,
  onRequestDelete,
  onUpdateOpportunity,
  onOpenNewOppModal,
  onQuickCall,
  onOpenMeetingModal,
  onQuickOutlookEmail,
  onFilterClientInContacts,
  navigateWithContext,
  notify,
}) => {
  const [draggedOppId, setDraggedOppId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<OpportunityStage | null>(null);
  const [tenderLogsByOpp, setTenderLogsByOpp] = useState<Record<string, { count: number; lastTitle: string }>>({});

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;
    return onSnapshot(doc(db, COLECCIONES_V3.configuracionErp, 'tender_addendums_log'), (snap) => {
      if (!snap.exists() || !Array.isArray(snap.data()?.items)) {
        setTenderLogsByOpp({});
        return;
      }
      const map: Record<string, { count: number; lastTitle: string }> = {};
      for (const item of snap.data()!.items as any[]) {
        const oid = item.opportunityId;
        if (!oid) continue;
        if (!map[oid]) map[oid] = { count: 0, lastTitle: item.title || item.code || '' };
        map[oid].count += 1;
      }
      setTenderLogsByOpp(map);
    });
  }, []);

  const activeOpportunities = opportunities.filter((o) => {
    const norm = normalizeOpportunityStage(o.stage || (o as any).etapa);
    return norm !== 'lost' && norm !== 'awarded' && !o.awardedProjectId;
  });
  const totalPipelineValueCOP = activeOpportunities.reduce(
    (sum, o) => sum + getOppFinancialBreakdown(o, currentTrm).copVal,
    0
  );
  const totalPipelineValue = Math.round(totalPipelineValueCOP / (currentTrm > 0 ? currentTrm : getStoredTRM()));

  const awardedCount = opportunities.filter((o) => normalizeOpportunityStage(o.stage || (o as any).etapa) === 'awarded' || o.awardedProjectId).length;
  const lostCount = opportunities.filter((o) => normalizeOpportunityStage(o.stage || (o as any).etapa) === 'lost').length;
  const closedTotal = awardedCount + lostCount;
  const winRate = closedTotal > 0 ? Math.round((awardedCount / closedTotal) * 100) : 0;

  const dealsAtRisk = activeOpportunities.filter((opp) => {
    const score = opp.aiDealScore ?? calculateDealScore(opp).score;
    const lastAct = opp.lastActivityAt || opp.createdAt;
    const days = lastAct
      ? Math.max(0, Math.floor((Date.now() - new Date(lastAct).getTime()) / (1000 * 60 * 60 * 24)))
      : 0;
    return score < 40 || days > 15;
  });

  const handleDragStart = (e: React.DragEvent, oppId: string) => {
    e.dataTransfer.setData('text/plain', oppId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedOppId(oppId);
  };

  const handleDragEnd = () => {
    setDraggedOppId(null);
    setDragOverStage(null);
  };

  const handleDragOver = (e: React.DragEvent, stageId: OpportunityStage) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStage !== stageId) {
      setDragOverStage(stageId);
    }
  };

  const handleDragLeave = (e: React.DragEvent, stageId: OpportunityStage) => {
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    if (dragOverStage === stageId) {
      setDragOverStage(null);
    }
  };

  const handleDrop = (e: React.DragEvent, targetStage: OpportunityStage) => {
    e.preventDefault();
    const oppId = e.dataTransfer.getData('text/plain') || draggedOppId;
    setDragOverStage(null);
    setDraggedOppId(null);

    if (!oppId) return;
    const opp = opportunities.find((o) => o.id === oppId);
    if (!opp || opp.stage === targetStage) return;

    const stageObj = CRM_STAGES.find((s) => s.id === targetStage);
    const stageLabel = stageObj?.label || targetStage;
    const nowIso = new Date().toISOString();
    const stageActivity: OpportunityActivity = {
      id: `ACT-${Date.now()}`,
      type: 'stage_change',
      description: `Etapa actualizada a: ${stageLabel}`,
      authorName: currentUserName,
      timestamp: nowIso,
    };

    if (targetStage === 'awarded' && !opp.awardedProjectId) {
      if (opp.goNoGo && opp.goNoGo.decision !== 'GO') {
        notify?.(
          'urgent',
          'Bloqueo Go / No-Go',
          `La oportunidad "${opp.title}" tiene evaluación Go/No-Go en estado NO_GO (${opp.goNoGo.totalScore}/100). Debe estar en GO para adjudicar.`
        );
        return;
      }
      onRequestAward({ ...opp, stage: 'awarded' }, opp.stage);
      notify?.(
        'info',
        'Registro de Proyecto Requerido',
        `Para adjudicar "${opp.title}", complete los datos obligatorios del proyecto.`
      );
    } else {
      onUpdateOpportunity(oppId, {
        stage: targetStage,
        lastActivityAt: nowIso,
        activityLog: [stageActivity, ...(opp.activityLog || [])],
      });
      notify?.(
        'info',
        'Etapa Actualizada',
        `"${opp.title}" se movió a la etapa ${stageLabel}.`
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-2xl shadow-xs">
        <div className="bg-slate-50 px-3 py-1.5 rounded-xl text-center flex flex-col items-center justify-center min-w-[115px]">
          <span className="text-[10px] text-slate-500 block font-medium">Embudo Activo</span>
          <span className="text-xs font-black text-slate-900">{formatCOP(totalPipelineValueCOP)}</span>
          <span className="text-[9px] text-slate-500 font-semibold">{formatUSD(totalPipelineValue)}</span>
        </div>
        <div className="bg-slate-50 px-3 py-1.5 rounded-xl text-center flex flex-col items-center justify-center min-w-[75px]">
          <span className="text-[10px] text-slate-500 block font-medium">En Gestión</span>
          <span className="text-xs font-bold text-[#00668F]">{activeOpportunities.length}</span>
        </div>
        <div className="bg-slate-50 px-3 py-1.5 rounded-xl text-center flex flex-col items-center justify-center min-w-[75px]">
          <span className="text-[10px] text-slate-500 block font-medium">Tasa de Éxito</span>
          <span className="text-xs font-bold text-emerald-600">{winRate}%</span>
        </div>
        <div className="bg-slate-50 px-3 py-1.5 rounded-xl text-center flex flex-col items-center justify-center min-w-[75px]">
          <span className="text-[10px] text-slate-500 block font-medium">Cerradas</span>
          <span className="text-xs font-bold text-slate-700">{closedTotal}</span>
        </div>
        <div
          className={`px-3 py-1.5 rounded-xl text-center flex flex-col items-center justify-center min-w-[85px] ${
            dealsAtRisk.length > 0 ? 'bg-amber-50 border border-amber-200' : 'bg-slate-50'
          }`}
          title="Oportunidades con Calificación de Cierre < 40 o más de 15 días sin bitácora registrada"
        >
          <span className={`text-[10px] block font-medium ${dealsAtRisk.length > 0 ? 'text-amber-800' : 'text-slate-500'}`}>
            En Riesgo
          </span>
          <span className={`text-xs font-bold ${dealsAtRisk.length > 0 ? 'text-amber-700' : 'text-slate-700'}`}>
            {dealsAtRisk.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 items-start w-full">
        {CRM_STAGES.map((stg) => {
          const oppsInStage = opportunities.filter((o) => {
            const rawSt = String(o.stage || (o as any).etapa || (o as any).status || (o as any).estado || '').toLowerCase().trim();
            const isAwardedAlias = ['adjudicada', 'ganada', 'won', 'awarded', 'cerrada ganada', 'cerrada_ganada'].includes(rawSt);
            const normalizedStage = isAwardedAlias ? 'awarded' : normalizeOpportunityStage(o.stage || (o as any).etapa);
            const matchStage = normalizedStage === stg.id;
            const matchSearch =
              (o.title ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
              (o.clientName ?? '').toLowerCase().includes(searchQuery.toLowerCase()) ||
              (o.clientContactPerson ?? '').toLowerCase().includes(searchQuery.toLowerCase());
            return matchStage && matchSearch;
          });

          const stageBreakdowns = oppsInStage.map((o) => getOppFinancialBreakdown(o, currentTrm));
          const stageTotalCOP = stageBreakdowns.reduce((sum, f) => sum + f.copVal, 0);
          const stageTotalUSD = stageBreakdowns.reduce((sum, f) => sum + f.usdVal, 0);

          return (
            <div
              key={stg.id}
              onDragOver={(e) => handleDragOver(e, stg.id)}
              onDragLeave={(e) => handleDragLeave(e, stg.id)}
              onDrop={(e) => handleDrop(e, stg.id)}
              className={`w-full min-w-0 rounded-2xl p-2.5 flex flex-col justify-between transition-all duration-150 border-none ${
                dragOverStage === stg.id && draggedOppId
                  ? 'bg-[#3E4350]'
                  : 'bg-[#262930]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between pb-1.5 mb-1.5 border-none">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full truncate border-none ${stg.badge}`}>
                      {stg.label}
                    </span>
                    <span className="text-[10px] font-bold text-[#B0B7C3] shrink-0">({oppsInStage.length})</span>
                  </div>
                  <button
                    onClick={() => onOpenNewOppModal(stg.id)}
                    title={`Agregar oportunidad en ${stg.label}`}
                    className="w-5 h-5 rounded-md bg-[#323640] hover:bg-[#19679E] text-[#FFFFFF] flex items-center justify-center transition-colors cursor-pointer shrink-0 border-none"
                  >
                    <Plus size={11} />
                  </button>
                </div>
                <div className="mb-2">
                  <div className="text-[10px] text-gray-900 font-extrabold truncate">
                    {formatCOP(stageTotalCOP)}
                  </div>
                  <div className="text-[8.5px] text-gray-400 font-semibold truncate">
                    {formatUSD(stageTotalUSD)}
                  </div>
                </div>

                <div className="space-y-2">
                  {dragOverStage === stg.id && draggedOppId && (
                    <div className="p-2.5 text-center text-[10.5px] font-bold text-[#00668F] bg-sky-100/90 border-2 border-dashed border-[#00668F] rounded-xl animate-pulse flex items-center justify-center gap-1.5 shadow-2xs">
                      <span>⬇️</span>
                      <span>Soltar en {stg.label}</span>
                    </div>
                  )}

                  {oppsInStage.map((opp) => {
                    const ds = calculateDealScore(opp);
                    const score = opp.aiDealScore ?? ds.score;
                    const colorClass =
                      score >= 70
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : score >= 40
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200';
                    const fin = getOppFinancialBreakdown(opp, currentTrm);
                    const lastAct = opp.lastActivityAt || opp.createdAt;
                    const daysWithoutAct = lastAct
                      ? Math.max(0, Math.floor((Date.now() - new Date(lastAct).getTime()) / (1000 * 60 * 60 * 24)))
                      : 0;
                    const closeDateMs = new Date(opp.expectedCloseDate).getTime();
                    const isOverdue = !isNaN(closeDateMs) && closeDateMs < Date.now();
                    const isDueSoon =
                      !isNaN(closeDateMs) && closeDateMs - Date.now() < 7 * 24 * 60 * 60 * 1000 && !isOverdue;
                    const linkedProject =
                      opp.stage === 'awarded'
                        ? projects.find(
                            (p) =>
                              p.opportunityId === opp.id ||
                              (p as any).oportunidadId === opp.id ||
                              p.id === opp.awardedProjectId ||
                              (opp.awardedProjectId && p.code === opp.awardedProjectId)
                          )
                        : undefined;

                    return (
                      <div
                        key={opp.id}
                        draggable={true}
                        onDragStart={(e) => handleDragStart(e, opp.id)}
                        onDragEnd={handleDragEnd}
                        className={`bg-[#323640] p-2.5 rounded-xl transition-all relative group cursor-grab active:cursor-grabbing select-none border-none ${
                          draggedOppId === opp.id ? 'opacity-40 scale-95 ring-2 ring-[#19679E]' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1.5 w-full">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                            <span title="Arrastrar para mover de etapa" className="text-[#A1A7B3] group-hover:text-[#93C5FD] transition-colors shrink-0 cursor-grab">
                              <GripVertical size={13} />
                            </span>
                            <span className="font-bold text-[#93C5FD] text-[11px] whitespace-nowrap tracking-tight shrink-0">
                              {opp.code}
                            </span>
                            <span
                              className="bg-[#262930] px-1.5 py-0.5 rounded text-[8.5px] font-semibold text-[#E5E7EB] truncate max-w-[55px] shrink-0 border-none"
                              title={opp.country}
                            >
                              {opp.country}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 ml-auto">
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-bold bg-[rgba(245,158,11,0.26)] text-[#FCD34D] shrink-0 border-none"
                              title={`Deal Score IA: ${score}%\n${opp.aiDealScoreDetails || ds.details}`}
                            >
                              <Sparkles size={8.5} />
                              <span>{score}%</span>
                            </span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectOppToEdit(opp);
                              }}
                              title="Gestionar Oportunidad (Consola Integral)"
                              className="p-1 rounded-md text-[#A1A7B3] hover:text-[#93C5FD] hover:bg-[#3E4350] transition-colors cursor-pointer shrink-0 border-none"
                            >
                              <Pencil size={11} />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRequestDelete(opp);
                              }}
                              title="Eliminar Oportunidad"
                              className="p-1 rounded-md text-[#A1A7B3] hover:text-[#FCA5A5] hover:bg-[rgba(239,68,68,0.26)] transition-colors cursor-pointer shrink-0 border-none"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>

                        <div onClick={() => onSelectOppToEdit(opp)} className="cursor-pointer space-y-1.5">
                          <h4 className="text-[11px] font-bold text-gray-900 leading-snug line-clamp-2 hover:text-[#00668F] transition-colors">
                            {opp.title}
                          </h4>
                          {tenderLogsByOpp[opp.id] && (
                            <span
                              title={tenderLogsByOpp[opp.id].lastTitle}
                              className="inline-block px-2 py-0.5 rounded-full bg-[#0284C7] text-white text-[9px] font-bold"
                            >
                              {tenderLogsByOpp[opp.id].count} {tenderLogsByOpp[opp.id].count === 1 ? 'Adenda / Q&A' : 'Adendas / Q&A'}
                            </span>
                          )}

                          <div className="text-[10px] text-gray-700 font-medium flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1 truncate min-w-0">
                              <Building2 size={11} className="text-gray-400 shrink-0" />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onFilterClientInContacts(opp.clientName);
                                }}
                                title={`Ver Ficha del Cliente ${opp.clientName} en Directorio`}
                                className="truncate hover:text-[#00668F] hover:underline cursor-pointer text-left font-semibold"
                              >
                                {opp.clientName}
                              </button>
                            </div>
                          </div>

                          <div className="text-[10px] text-gray-500 truncate">
                            ⚙️ {opp.cableType}
                          </div>

                          {(daysWithoutAct > 15 || isOverdue || isDueSoon) && (
                            <div className="flex flex-wrap gap-1 items-center pt-0.5">
                              {daysWithoutAct > 15 && (
                                <span
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold border ${
                                    daysWithoutAct > 45
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-amber-50 text-amber-700 border-amber-200'
                                  }`}
                                  title={`Sin gestión registrada hace ${daysWithoutAct} días`}
                                >
                                  <Clock size={8} />
                                  <span>{daysWithoutAct}d sin gestión</span>
                                </span>
                              )}
                              {isOverdue && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold bg-rose-50 text-rose-700 border border-rose-200"
                                  title="Fecha estimada de cierre superada"
                                >
                                  <AlertTriangle size={8} />
                                  <span>Cierre Vencido</span>
                                </span>
                              )}
                              {isDueSoon && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-50 text-amber-700 border border-amber-200"
                                  title="Fecha de cierre en menos de 7 días"
                                >
                                  <Clock size={8} />
                                  <span>Vence pronto</span>
                                </span>
                              )}
                            </div>
                          )}

                          {opp.leadSource && (
                            <div className="flex items-center gap-1">
                              <span
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-semibold bg-emerald-50 text-emerald-700 leading-tight break-words max-w-full"
                                title={`Origen: ${opp.leadSource}`}
                              >
                                <span className="shrink-0">🎯</span>
                                <span className="break-words line-clamp-1">{opp.leadSource}</span>
                              </span>
                            </div>
                          )}

                          {opp.tags && opp.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {opp.tags.map((tg, idx) => (
                                <span key={idx} className="text-[8px] font-semibold bg-sky-50 text-[#00668F] px-1.5 py-0.5 rounded-md">
                                  #{tg}
                                </span>
                              ))}
                            </div>
                          )}

                          {(opp.clientContactPerson || opp.clientPhone || opp.clientEmail) && (
                            <div className="pt-1 border-t border-gray-100 text-[9px] text-gray-600 space-y-0.5 bg-slate-50/70 p-1.5 rounded-lg">
                              {opp.clientContactPerson && (
                                <div className="flex items-center gap-1 font-semibold text-gray-800 truncate">
                                  <span>👤</span>
                                  <span className="truncate">{opp.clientContactPerson}</span>
                                </div>
                              )}
                              {opp.clientPhone && (
                                <div className="flex items-center gap-1 truncate text-gray-600">
                                  <span>📞</span>
                                  <span className="truncate">{opp.clientPhone}</span>
                                </div>
                              )}
                              {opp.clientEmail && (
                                <div className="flex items-center gap-1 truncate text-gray-500">
                                  <span>✉️</span>
                                  <span className="truncate">{opp.clientEmail}</span>
                                </div>
                              )}
                            </div>
                          )}

                          <div className="pt-1 border-t border-gray-100 flex items-center justify-between text-[11px]">
                            <div className="flex flex-col min-w-0">
                              <span className="font-extrabold text-slate-900 text-xs truncate">{fin.primary}</span>
                              <span className="text-[9.5px] text-slate-500 font-medium">{fin.secondary}</span>
                            </div>
                            <span className="text-[9px] text-gray-400 truncate ml-1 shrink-0">{opp.expectedCloseDate}</span>
                          </div>
                        </div>

                        <div className="mt-2 pt-1.5 border-t border-gray-100 grid grid-cols-3 gap-1 text-[9px]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuickCall(opp);
                            }}
                            title="Registrar llamada rápida o contactar cliente"
                            className="py-1 px-1 rounded-lg bg-slate-100 hover:bg-[#00668F] hover:text-white text-gray-700 font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer min-w-0"
                          >
                            <Phone size={10} className="shrink-0" />
                            <span className="truncate">Llamar</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenMeetingModal(opp);
                            }}
                            title="Agendar reunión de cliente en Calendario & Teams"
                            className="py-1 px-1 rounded-lg bg-slate-100 hover:bg-[#00668F] hover:text-white text-gray-700 font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer min-w-0"
                          >
                            <Calendar size={10} className="shrink-0" />
                            <span className="truncate">Reunión</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onQuickOutlookEmail(opp);
                            }}
                            title="Redactar correo oficial en Outlook Web"
                            className="py-1 px-1 rounded-lg bg-slate-100 hover:bg-sky-600 hover:text-white text-gray-700 font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer min-w-0"
                          >
                            <Mail size={10} className="shrink-0" />
                            <span className="truncate">Outlook</span>
                          </button>
                        </div>

                        {opp.stage !== 'awarded' && (
                          <div className="mt-1.5 pt-1.5 border-t border-dashed border-gray-200">
                            <button
                              onClick={() => onRequestAward(opp, opp.stage)}
                              className="w-full flex items-center justify-center gap-1 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-lg text-[10px] font-bold shadow-2xs transition-all cursor-pointer leading-none min-w-0"
                            >
                              <Sparkles size={11} className="shrink-0" />
                              <span className="truncate">Adjudicar a Proyecto STC</span>
                            </button>
                          </div>
                        )}

                        {opp.stage === 'awarded' && linkedProject && (
                          <div className="mt-1.5 pt-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigateWithContext('proyectos', 'view_project', {
                                  projectId: linkedProject.id,
                                  tab: 'dashboard',
                                });
                              }}
                              className="w-full flex items-center justify-between text-[9px] text-emerald-800 hover:text-emerald-950 font-bold bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-lg transition-colors cursor-pointer"
                              title={`Abrir Proyecto ${linkedProject.code}`}
                            >
                              <span className="truncate">Ver Proyecto ({linkedProject.code})</span>
                              <ArrowRight size={10} className="shrink-0" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {oppsInStage.length === 0 && (
                    <div className="p-3 text-center text-[10px] text-gray-400 border border-dashed border-gray-200 rounded-xl">
                      Sin oportunidades
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
