import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Users,
  Sparkles,
  ClipboardCheck,
  ShieldCheck,
  Eye,
  Settings,
  Plus,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { hasSubPermission } from '../../core/auth/rbac';
import { UniversalModuleConfigModal } from '../../components/common/UniversalModuleConfigModal';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { getStoredJobPositions } from '../../core/config/jobPositionsCatalog';
import {
  generateJobOfferWithLuciana,
  analyzeCandidateCvWithLuciana,
  generatePerformanceEvaluationPreDiagnosticWithLuciana,
} from '../../core/services/lucianaService';
import { syncUserToCloud, markEntityAsDeletedPermanent } from '../../core/services/firestoreSyncService';
import { CargosPositionsTab } from './components/CargosPositionsTab';
import { CargosVacanciesAtsTab } from './components/CargosVacanciesAtsTab';
import { CargosPositionFormModal } from './components/CargosPositionFormModal';
import { CargosActionModals } from './components/CargosActionModals';
import type {
  User as ErpUser,
  UserRole,
  JobPosition,
  JobApplicationCandidate,
  PerformanceEvaluation,
} from '../../types';

export const AUTHORIZED_MANAGEMENT_ROLES: UserRole[] = [
  'gerente_general',
  'gerente_administrativa',
  'admin_sistemas',
  'coord_talento_humano',
  'auxiliar_administrativo',
];

export const CargosModule: React.FC = () => {
  const {
    currentUser,
    users = [],
    employees = [],
    tasks = [],
    ddrs = [],
    jobPositions: storeJobPositions = [],
    candidates: storeCandidates = [],
    notify,
    updateUserProfile,
    saveJobPosition,
    deleteJobPosition,
    assignJobPosition,
    unassignJobPosition,
    saveCandidate,
    deleteCandidate,
  } = useErp();

  const canManage = AUTHORIZED_MANAGEMENT_ROLES.includes(currentUser?.role);
  const canViewSalaries = [
    'admin_sistemas',
    'gerente_general',
    'gerente_administrativa',
    'coord_talento_humano',
  ].includes(currentUser?.role);

  const [activeTab, setActiveTab] = useState<'cargos' | 'vacantes' | 'postulantes' | 'evaluaciones'>('cargos');
  const [jobPositions, setJobPositions] = useState<JobPosition[]>(() => storeJobPositions || []);
  const [candidates, setCandidates] = useState<JobApplicationCandidate[]>(() => storeCandidates);

  useEffect(() => { setJobPositions(storeJobPositions || []); }, [storeJobPositions]);
  useEffect(() => { setCandidates(storeCandidates); }, [storeCandidates]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('all');
  const [selectedPosition, setSelectedPosition] = useState<JobPosition | null>(null);
  const [editingPosition, setEditingPosition] = useState<JobPosition | null>(null);
  const [isPosModalOpen, setIsPosModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [positionToDelete, setPositionToDelete] = useState<JobPosition | null>(null);
  const [candidateToDelete, setCandidateToDelete] = useState<JobApplicationCandidate | null>(null);
  const [assignModalPosition, setAssignModalPosition] = useState<JobPosition | null>(null);

  const [isGapModalOpen, setIsGapModalOpen] = useState(false);
  const [isAnalyzingGap, setIsAnalyzingGap] = useState(false);
  const [gapResult, setGapResult] = useState<{ score: number; matched: string[]; missing: string[]; summary: string } | null>(null);

  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [isGeneratingOffer, setIsGeneratingOffer] = useState(false);
  const [generatedOfferText, setGeneratedOfferText] = useState('');

  const [isCvModalOpen, setIsCvModalOpen] = useState(false);
  const [candidateTargetPosId, setCandidateTargetPosId] = useState('');
  const [isAnalyzingCv, setIsAnalyzingCv] = useState(false);

  const [isNewEvalModalOpen, setIsNewEvalModalOpen] = useState(false);
  const [evalEmployeeId, setEvalEmployeeId] = useState('');
  const [evalType, setEvalType] = useState<'periodo_prueba' | 'semestral' | 'anual'>('semestral');
  const [evalOverallScore, setEvalOverallScore] = useState(0);
  const [evalFeedback, setEvalFeedback] = useState('');
  const [evalCommitments, setEvalCommitments] = useState<string[]>([]);
  const [evalPreDiagNotes, setEvalPreDiagNotes] = useState('');
  const [isGeneratingPreDiag, setIsGeneratingPreDiag] = useState(false);

  const departmentsList = Array.from(new Set(jobPositions.map((p) => p.department).filter(Boolean)));
  const filteredPositions = jobPositions.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch = !q || p.title.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || (p.department || '').toLowerCase().includes(q);
    const matchesDept = !selectedDeptFilter || selectedDeptFilter === 'all' || p.department?.toLowerCase() === selectedDeptFilter.toLowerCase();
    return matchesSearch && matchesDept;
  });

  const handleOpenOfferModal = async (job: JobPosition) => {
    setSelectedPosition(job);
    setIsOfferModalOpen(true);
    setIsGeneratingOffer(true);
    try {
      const text = await generateJobOfferWithLuciana(job);
      setGeneratedOfferText(text);
    } finally {
      setIsGeneratingOffer(false);
    }
  };

  const handleRunGapAnalysis = (job: JobPosition, emp: ErpUser) => {
    setIsAnalyzingGap(true);
    const reqSkills = job.technicalSkills || job.technicalSkillsRequired || [];
    const empSkills = emp.competencies || [];
    const matched = reqSkills.filter((s) => empSkills.some((es) => s.toLowerCase().includes(es.toLowerCase())));
    const score = Math.min(98, Math.max(40, Math.round((matched.length / Math.max(1, reqSkills.length)) * 75) + (emp.canWorkHeights ? 15 : 5)));
    setGapResult({
      score,
      matched,
      missing: reqSkills.filter((s) => !matched.includes(s)),
      summary: `Compatibilidad técnica calculada para ${emp.name} frente al perfil ${job.title}.`,
    });
    setIsAnalyzingGap(false);
  };

  const handleAnalyzeCv = async (payload: { name: string; email: string; phone: string; cvText: string; posId: string }) => {
    const targetJob = jobPositions.find((j) => j.id === payload.posId || j.code === payload.posId) || jobPositions[0];
    if (!targetJob) return;
    setIsAnalyzingCv(true);
    try {
      const analysis = await analyzeCandidateCvWithLuciana(targetJob, payload.cvText, payload.name.trim());
      const newCand: JobApplicationCandidate = {
        id: `CAND-${Date.now()}`,
        jobPositionId: targetJob.id || targetJob.code,
        candidateName: payload.name.trim(),
        candidateEmail: payload.email.trim(),
        candidatePhone: payload.phone.trim(),
        source: 'manual_upload',
        stage: 'nuevo',
        aiAnalysis: analysis,
        createdAt: new Date().toISOString().slice(0, 10),
      };
      saveCandidate(newCand);
      setIsCvModalOpen(false);
      notify('success', 'CV Analizado', `Candidato ${newCand.candidateName} evaluado (${analysis.compatibilityScore}%).`);
    } finally {
      setIsAnalyzingCv(false);
    }
  };

  const handleRunEvalPreDiag = async () => {
    const emp = users.find((u) => u.id === evalEmployeeId);
    if (!emp) return;
    const job = jobPositions.find((j) => j.id === emp.jobPositionId) || jobPositions[0];
    const empTasks = tasks.filter((t) => t.assignedToUserId === emp.id);
    const completedTasks = empTasks.filter((t) => t.status === 'completed').length;
    const totalTasks = empTasks.length;
    const fieldReports = ddrs.filter((d) => d.reporterId === emp.id).length;

    setIsGeneratingPreDiag(true);
    try {
      const diag = await generatePerformanceEvaluationPreDiagnosticWithLuciana(emp, job, {
        completedTasks,
        totalTasks,
        fieldReports,
        hseqValid: emp.hseqStatus === 'valid',
      });
      setEvalOverallScore(diag.scoreSuggestion);
      setEvalPreDiagNotes(diag.summaryNotes);
      setEvalCommitments(diag.suggestedCommitments);
      notify('success', 'Pre-diagnóstico Generado', `Puntuación sugerida: ${diag.scoreSuggestion}/100 (${completedTasks}/${totalTasks} tareas, ${fieldReports} reportes).`);
    } finally {
      setIsGeneratingPreDiag(false);
    }
  };

  const handleSaveEvaluation = async () => {
    const emp = users.find((u) => u.id === evalEmployeeId);
    if (!emp) return;
    const newEval: PerformanceEvaluation = {
      id: `EVAL-${Date.now()}`,
      userId: emp.id,
      evaluatorId: currentUser.id,
      evaluatorName: `${currentUser.name} (${currentUser.roleLabel})`,
      type: evalType,
      date: new Date().toISOString().split('T')[0],
      overallScore: evalOverallScore,
      score: evalOverallScore,
      feedback: evalFeedback || evalPreDiagNotes || 'Evaluación registrada.',
      lucianaSummaryNotes: evalPreDiagNotes,
      commitments: evalCommitments,
      status: evalOverallScore >= 90 ? 'destacado' : evalOverallScore >= 75 ? 'aprobado' : 'en_seguimiento',
    };
    const updatedEvals = [...(emp.performanceEvaluations || []), newEval];
    updateUserProfile(emp.id, { performanceEvaluations: updatedEvals });
    await syncUserToCloud({ ...emp, performanceEvaluations: updatedEvals }).catch(() => {});
    setIsNewEvalModalOpen(false);
    notify('success', 'Evaluación Registrada', `Evaluación guardada en el perfil de ${emp.name}.`);
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-12 font-sans">
      <div className="bg-[rgba(15,23,42,0.035)] rounded-2xl p-4 sm:p-5 border-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-[rgba(37,99,235,0.12)] text-[#1D4ED8]"><Briefcase size={18} /></span>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] tracking-tight">Gestión de Cargos, Vacantes & Reclutamiento IA</h1>
            </div>
            <p className="text-xs text-[#64748B]">Estructuración organizacional oficial de Inteckno S.A.S. (8 Pilares), ATS y evaluaciones.</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border-none ${canManage ? 'bg-[rgba(5,150,105,0.11)] text-[#047857]' : 'bg-[rgba(15,23,42,0.06)] text-[#475569]'}`}>
              {canManage ? <ShieldCheck size={14} /> : <Eye size={14} />}
              <span>{canManage ? 'Gestor Autorizado (RBAC)' : 'Modo Consulta'}</span>
            </span>
            {canManage && (
              <>
                <button type="button" onClick={() => setIsConfigModalOpen(true)} className="p-2 bg-[rgba(15,23,42,0.06)] hover:bg-[rgba(15,23,42,0.10)] text-[#475569] rounded-xl cursor-pointer border-none"><Settings size={15} /></button>
                <button type="button" onClick={() => { setEditingPosition(null); setIsPosModalOpen(true); }} className="px-4 py-2 bg-[rgba(37,99,235,0.90)] hover:bg-[rgba(29,78,216,0.96)] text-white text-xs font-semibold rounded-full flex items-center gap-1.5 cursor-pointer border-none">
                  <Plus size={15} /> <span>Crear Ficha de Cargo</span>
                </button>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 bg-[rgba(15,23,42,0.05)] p-1.5 rounded-2xl mt-5 gap-1.5 w-full border-none">
          {[
            { id: 'cargos', label: `Cargos ITK (${jobPositions.length})`, icon: Briefcase },
            { id: 'vacantes', label: `Vacantes (${jobPositions.filter((p) => p.status === 'vacante_abierta').length})`, icon: Sparkles },
            { id: 'postulantes', label: `Postulantes (${candidates.length})`, icon: Users },
            { id: 'evaluaciones', label: 'Evaluaciones', icon: ClipboardCheck },
          ].filter((t) => hasSubPermission(currentUser?.role || '', 'cargos', t.id)).map((t) => {
            const Icon = t.icon;
            const isSelected = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`px-3 py-2.5 text-xs font-semibold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all border-none ${
                  isSelected ? 'bg-[rgba(37,99,235,0.90)] text-white' : 'text-[#475569] hover:bg-white/60'
                }`}
              >
                <Icon size={15} /> <span className="truncate">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'cargos' ? (
        <CargosPositionsTab
          positions={filteredPositions}
          employees={employees}
          departmentsList={departmentsList}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedDeptFilter={selectedDeptFilter}
          onDeptFilterChange={setSelectedDeptFilter}
          canManage={canManage}
          canViewSalaries={canViewSalaries}
          onOpenGapModal={(job) => { setSelectedPosition(job); setGapResult(null); setIsGapModalOpen(true); }}
          onOpenOfferModal={handleOpenOfferModal}
          onOpenAssignModal={(job) => setAssignModalPosition(job)}
          onUnassignOccupant={(personId) => unassignJobPosition(personId)}
          onOpenEditModal={(job) => { setEditingPosition(job); setIsPosModalOpen(true); }}
          onToggleVacancy={(posId) => {
            const target = jobPositions.find((p) => p.id === posId);
            if (!target) return;
            saveJobPosition({ ...target, status: target.status === 'vacante_abierta' ? 'activo' : 'vacante_abierta' });
          }}
          onDeletePosition={(job) => setPositionToDelete(job)}
        />
      ) : (
        <CargosVacanciesAtsTab
          mode={activeTab}
          jobPositions={jobPositions}
          candidates={candidates}
          users={users}
          canManage={canManage}
          onOpenOfferModal={handleOpenOfferModal}
          onOpenCvModal={(posId) => { if (posId) setCandidateTargetPosId(posId); setIsCvModalOpen(true); }}
          onDeleteCandidate={(cand) => setCandidateToDelete(cand)}
          onOpenNewEvalModal={() => setIsNewEvalModalOpen(true)}
        />
      )}

      <CargosPositionFormModal
        isOpen={isPosModalOpen}
        editingPosition={editingPosition}
        departmentsList={departmentsList}
        onClose={() => setIsPosModalOpen(false)}
        onSave={(pos, isEdit) => {
          saveJobPosition(pos);
          notify('success', isEdit ? 'Ficha Actualizada' : 'Cargo Creado', `${pos.code} — ${pos.title}`);
        }}
        onNotify={notify}
      />

      <CargosActionModals
        users={users}
        employees={employees}
        jobPositions={jobPositions}
        selectedPosition={selectedPosition}
        isGapModalOpen={isGapModalOpen}
        onCloseGapModal={() => setIsGapModalOpen(false)}
        gapResult={gapResult}
        isAnalyzingGap={isAnalyzingGap}
        onRunGapAnalysis={handleRunGapAnalysis}
        isOfferModalOpen={isOfferModalOpen}
        onCloseOfferModal={() => setIsOfferModalOpen(false)}
        generatedOfferText={generatedOfferText}
        isGeneratingOffer={isGeneratingOffer}
        isCvModalOpen={isCvModalOpen}
        onCloseCvModal={() => setIsCvModalOpen(false)}
        candidateTargetPosId={candidateTargetPosId}
        onChangeCandidateTargetPosId={setCandidateTargetPosId}
        isAnalyzingCv={isAnalyzingCv}
        onAnalyzeCv={handleAnalyzeCv}
        isNewEvalModalOpen={isNewEvalModalOpen}
        onCloseEvalModal={() => setIsNewEvalModalOpen(false)}
        evalEmployeeId={evalEmployeeId}
        onChangeEvalEmployeeId={setEvalEmployeeId}
        evalType={evalType}
        onChangeEvalType={setEvalType}
        evalOverallScore={evalOverallScore}
        onChangeEvalScore={setEvalOverallScore}
        evalFeedback={evalFeedback}
        onChangeEvalFeedback={setEvalFeedback}
        evalPreDiagNotes={evalPreDiagNotes}
        isGeneratingPreDiag={isGeneratingPreDiag}
        onRunEvalPreDiag={handleRunEvalPreDiag}
        onSaveEvaluation={handleSaveEvaluation}
        assignModalPosition={assignModalPosition}
        onCloseAssignModal={() => setAssignModalPosition(null)}
        onConfirmAssignment={(job, personId) => {
          assignJobPosition(job.id || job.code, personId);
          setAssignModalPosition(null);
        }}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(positionToDelete)}
        onClose={() => setPositionToDelete(null)}
        onConfirm={() => {
          if (positionToDelete) {
            markEntityAsDeletedPermanent([positionToDelete.id || '', positionToDelete.code || '']);
            deleteJobPosition(positionToDelete.id || '');
            setPositionToDelete(null);
          }
        }}
        title="Eliminar Cargo"
        itemName={positionToDelete?.title || ''}
        requireConfirmWord={true}
        message={`¿Confirmas eliminar el cargo "${positionToDelete?.title || ''}"?`}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(candidateToDelete)}
        onClose={() => setCandidateToDelete(null)}
        onConfirm={() => {
          if (candidateToDelete) {
            deleteCandidate(candidateToDelete.id);
            setCandidateToDelete(null);
          }
        }}
        title="Eliminar Candidato"
        itemName={candidateToDelete?.candidateName || ''}
        requireConfirmWord={true}
        message={`¿Confirmas eliminar a "${candidateToDelete?.candidateName || ''}" del ATS?`}
      />

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="cargos"
        moduleTitle="Cargos y Talento"
      />
    </div>
  );
};
