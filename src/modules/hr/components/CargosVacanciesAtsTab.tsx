import React from 'react';
import {
  Sparkles,
  Upload,
  Users,
  Trash2,
  ClipboardCheck,
  Plus,
} from 'lucide-react';
import type { JobApplicationCandidate, JobPosition, User as ErpUser } from '../../../types';

const LinkedInIcon: React.FC<{ size?: number; className?: string }> = ({ size = 16, className = '' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.46 10.9v8.37H9.2V10.9H6.46M7.83 6.45a1.64 1.64 0 1 0 0 3.28 1.64 1.64 0 0 0 0-3.28Z" />
  </svg>
);

interface CargosVacanciesAtsTabProps {
  mode: 'vacantes' | 'postulantes' | 'evaluaciones';
  jobPositions: JobPosition[];
  candidates: JobApplicationCandidate[];
  users: ErpUser[];
  canManage: boolean;
  onOpenOfferModal: (job: JobPosition) => void;
  onOpenCvModal: (posId?: string) => void;
  onDeleteCandidate: (cand: JobApplicationCandidate) => void;
  onOpenNewEvalModal: () => void;
}

export const CargosVacanciesAtsTab: React.FC<CargosVacanciesAtsTabProps> = ({
  mode,
  jobPositions,
  candidates,
  users,
  canManage,
  onOpenOfferModal,
  onOpenCvModal,
  onDeleteCandidate,
  onOpenNewEvalModal,
}) => {
  if (mode === 'vacantes') {
    const openVacancies = jobPositions.filter((p) => p.status === 'vacante_abierta');
    return (
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <Sparkles size={16} className="text-[#00668F]" />
          <span>Convocatorias Activas de Inteckno S.A.S.</span>
        </h3>
        <p className="text-xs text-gray-500">
          Cargos con procesos de contratación vigentes listos para difusión en portales oficiales.
        </p>
        {openVacancies.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-500 text-xs">
            No hay vacantes abiertas en este momento.
          </div>
        ) : (
          <div className="space-y-3 pt-2">
            {openVacancies.map((job) => (
              <div key={job.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#00668F] text-white font-mono">
                      {job.code}
                    </span>
                    <h4 className="text-xs font-bold text-gray-900">{job.title}</h4>
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1">{job.department} • {job.experienceRequired}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenOfferModal(job)}
                    className="px-3 py-1.5 bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <LinkedInIcon size={14} /> <span>Ver Oferta Redactada</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenCvModal(job.id || '')}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-gray-800 text-xs font-bold rounded-xl border border-slate-300 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload size={14} /> <span>Evaluar CV Candidato</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (mode === 'postulantes') {
    return (
      <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Users size={16} className="text-[#00668F]" />
              <span>Bandeja de Postulantes & Hojas de Vida Recibidas</span>
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Calificación automática de compatibilidad contra los 8 pilares del cargo mediante IA.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCvModal()}
            className="px-3.5 py-2 bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Upload size={14} /> <span>Analizar Nueva Hoja de Vida</span>
          </button>
        </div>

        <div className="space-y-3">
          {candidates.map((cand) => {
            const targetJob = jobPositions.find((j) => j.id === cand.jobPositionId);
            const score = cand.aiAnalysis?.compatibilityScore || 0;
            const rec = cand.aiAnalysis?.recommendation || 'reserva';

            return (
              <div key={cand.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-gray-900">{cand.candidateName}</h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-800">
                        {cand.source === 'linkedin' ? 'LinkedIn' : 'Subida Directa'}
                      </span>
                    </div>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Postulado a: <strong>{targetJob?.title || 'Cargo Técnico'}</strong> ({cand.createdAt})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-500">Compatibilidad:</span>
                    <span className={`px-3 py-1 rounded-full text-xs font-black ${score >= 80 ? 'bg-emerald-100 text-emerald-800' : score >= 60 ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-800'}`}>
                      {score}%
                    </span>
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${rec === 'entrevistar' ? 'bg-emerald-600 text-white' : rec === 'reserva' ? 'bg-amber-600 text-white' : 'bg-rose-600 text-white'}`}>
                      {rec === 'entrevistar' ? 'Apto Entrevista' : rec === 'reserva' ? 'En Reserva' : 'Descartar'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteCandidate(cand)}
                      title="Eliminar candidato"
                      className="p-1 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {candidates.length === 0 && (
            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-500 text-xs">
              <p className="font-bold text-slate-700">No hay candidatos registrados en el ATS</p>
              <p className="text-[11px] text-slate-400 mt-1">Utiliza el botón "Analizar Nueva Hoja de Vida" para cargar postulantes.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  const evaluatedUsers = users.filter((u) => u.performanceEvaluations && u.performanceEvaluations.length > 0);
  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-slate-100">
        <div>
          <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <ClipboardCheck size={16} className="text-[#00668F]" />
            <span>Módulo Oficial de Evaluaciones de Desempeño Laboral</span>
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Calificaciones de periodo de prueba, semestrales y anuales basadas en métricas reales del ERP.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={onOpenNewEvalModal}
            className="px-3.5 py-2 bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Plus size={14} /> <span>Realizar Nueva Evaluación</span>
          </button>
        )}
      </div>

      {evaluatedUsers.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-500 text-xs">
          No hay evaluaciones de desempeño registradas aún.
        </div>
      ) : (
        <div className="space-y-3">
          {evaluatedUsers.map((emp) => (
            <div key={emp.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-gray-900">{emp.name}</h4>
                  <span className="text-[11px] text-gray-500">{emp.roleLabel} • {emp.department}</span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#00668F] text-white">
                  {emp.performanceEvaluations?.length} Evaluaciones
                </span>
              </div>
              <div className="space-y-2 pt-1">
                {emp.performanceEvaluations?.map((ev, eIdx) => (
                  <div key={ev.id || eIdx} className="p-3 bg-white rounded-lg border border-slate-200 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-gray-800">{ev.type} - {ev.date}</span>
                      <span className="px-2.5 py-0.5 rounded-full font-black bg-emerald-100 text-emerald-800">
                        {ev.score || ev.overallScore} / 100
                      </span>
                    </div>
                    <p className="text-gray-600 text-[11px]">{ev.feedback}</p>
                    <div className="text-[10px] text-gray-400">Evaluado por: {ev.evaluatorName}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
