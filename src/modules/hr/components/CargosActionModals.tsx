import React, { useState } from 'react';
import { X, Loader2, Sparkles, Copy, Check, Upload, UserCheck } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type {
  EmployeeRecord,
  JobApplicationCandidate,
  JobPosition,
  User as ErpUser,
} from '../../../types';

interface CargosActionModalsProps {
  users: ErpUser[];
  employees: EmployeeRecord[];
  jobPositions: JobPosition[];
  selectedPosition: JobPosition | null;
  // Gap modal
  isGapModalOpen: boolean;
  onCloseGapModal: () => void;
  gapResult: { score: number; matched: string[]; missing: string[]; summary: string } | null;
  isAnalyzingGap: boolean;
  onRunGapAnalysis: (job: JobPosition, emp: ErpUser) => void;
  // Offer modal
  isOfferModalOpen: boolean;
  onCloseOfferModal: () => void;
  generatedOfferText: string;
  isGeneratingOffer: boolean;
  // CV upload modal
  isCvModalOpen: boolean;
  onCloseCvModal: () => void;
  candidateTargetPosId: string;
  onChangeCandidateTargetPosId: (id: string) => void;
  isAnalyzingCv: boolean;
  onAnalyzeCv: (payload: { name: string; email: string; phone: string; cvText: string; posId: string }) => Promise<void>;
  // Eval modal
  isNewEvalModalOpen: boolean;
  onCloseEvalModal: () => void;
  evalEmployeeId: string;
  onChangeEvalEmployeeId: (id: string) => void;
  evalType: 'periodo_prueba' | 'semestral' | 'anual';
  onChangeEvalType: (t: 'periodo_prueba' | 'semestral' | 'anual') => void;
  evalOverallScore: number;
  onChangeEvalScore: (s: number) => void;
  evalFeedback: string;
  onChangeEvalFeedback: (f: string) => void;
  evalPreDiagNotes: string;
  isGeneratingPreDiag: boolean;
  onRunEvalPreDiag: () => void;
  onSaveEvaluation: () => void;
  // Assign modal
  assignModalPosition: JobPosition | null;
  onCloseAssignModal: () => void;
  onConfirmAssignment: (job: JobPosition, personId: string) => void;
}

export const CargosActionModals: React.FC<CargosActionModalsProps> = ({
  users,
  employees,
  jobPositions,
  selectedPosition,
  isGapModalOpen,
  onCloseGapModal,
  gapResult,
  isAnalyzingGap,
  onRunGapAnalysis,
  isOfferModalOpen,
  onCloseOfferModal,
  generatedOfferText,
  isGeneratingOffer,
  isCvModalOpen,
  onCloseCvModal,
  candidateTargetPosId,
  onChangeCandidateTargetPosId,
  isAnalyzingCv,
  onAnalyzeCv,
  isNewEvalModalOpen,
  onCloseEvalModal,
  evalEmployeeId,
  onChangeEvalEmployeeId,
  evalType,
  onChangeEvalType,
  evalOverallScore,
  onChangeEvalScore,
  evalFeedback,
  onChangeEvalFeedback,
  evalPreDiagNotes,
  isGeneratingPreDiag,
  onRunEvalPreDiag,
  onSaveEvaluation,
  assignModalPosition,
  onCloseAssignModal,
  onConfirmAssignment,
}) => {
  const [gapUserId, setGapUserId] = useState('');
  const [copiedOffer, setCopiedOffer] = useState(false);
  const [candName, setCandName] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candPhone, setCandPhone] = useState('');
  const [candCvText, setCandCvText] = useState('');
  const [selectedCollab, setSelectedCollab] = useState('');

  return (
    <>
      {isGapModalOpen && selectedPosition && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Comparar Brechas — {selectedPosition.title}</h3>
              <button type="button" onClick={onCloseGapModal} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-3 text-xs overflow-y-auto">
              <CreatableSelect
                options={users.map((u) => ({ value: u.id, label: `${u.name} (${u.roleLabel || u.role})` }))}
                value={gapUserId}
                onChange={(val) => {
                  setGapUserId(val);
                  const found = users.find((u) => u.id === val);
                  if (found) onRunGapAnalysis(selectedPosition, found);
                }}
                placeholder="Seleccionar colaborador para comparar..."
              />
              {isAnalyzingGap && (
                <div className="py-6 text-center text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 size={16} className="animate-spin" /> Analizando compatibilidad...
                </div>
              )}
              {gapResult && !isAnalyzingGap && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-700">Compatibilidad</span>
                    <span className="px-3 py-1 rounded-full bg-[#00668F] text-white font-black">{gapResult.score}%</span>
                  </div>
                  <p className="text-slate-600">{gapResult.summary}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {isOfferModalOpen && selectedPosition && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Oferta Laboral — {selectedPosition.title}</h3>
              <button type="button" onClick={onCloseOfferModal} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
              {isGeneratingOffer ? (
                <div className="py-10 text-center text-slate-500 flex items-center justify-center gap-2">
                  <Loader2 size={16} className="animate-spin" /> Redactando oferta con LUC-IA-NA...
                </div>
              ) : (
                <>
                  <pre className="whitespace-pre-wrap font-sans bg-slate-50 p-4 rounded-xl border border-slate-200 text-slate-800">{generatedOfferText}</pre>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(generatedOfferText);
                      setCopiedOffer(true);
                      setTimeout(() => setCopiedOffer(false), 2000);
                    }}
                    className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedOffer ? <Check size={14} /> : <Copy size={14} />}
                    <span>{copiedOffer ? 'Copiado' : 'Copiar Oferta'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {isCvModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Analizar Hoja de Vida (ATS IA)</h3>
              <button type="button" onClick={onCloseCvModal} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              <CreatableSelect
                options={jobPositions.map((j) => ({ value: j.id || j.code, label: `${j.code} — ${j.title}` }))}
                value={candidateTargetPosId}
                onChange={(val) => onChangeCandidateTargetPosId(val)}
                placeholder="Cargo al que aplica..."
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="text" value={candName} placeholder="Nombre completo *" onChange={(e) => setCandName(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300" />
                <input type="email" value={candEmail} placeholder="Correo" onChange={(e) => setCandEmail(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300" />
                <input type="text" value={candPhone} placeholder="Teléfono" onChange={(e) => setCandPhone(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <textarea rows={4} value={candCvText} placeholder="Pega aquí el resumen o texto del CV..." onChange={(e) => setCandCvText(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onCloseCvModal} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancelar</button>
                <button
                  type="button"
                  disabled={isAnalyzingCv || !candName.trim()}
                  onClick={async () => {
                    await onAnalyzeCv({ name: candName, email: candEmail, phone: candPhone, cvText: candCvText, posId: candidateTargetPosId });
                    setCandName(''); setCandEmail(''); setCandPhone(''); setCandCvText('');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isAnalyzingCv ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
                  <span>Analizar y Guardar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isNewEvalModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Nueva Evaluación de Desempeño</h3>
              <button type="button" onClick={onCloseEvalModal} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CreatableSelect
                  options={users.map((u) => ({ value: u.id, label: u.name }))}
                  value={evalEmployeeId}
                  onChange={(val) => onChangeEvalEmployeeId(val)}
                  placeholder="Colaborador a evaluar..."
                />
                <select value={evalType} onChange={(e) => onChangeEvalType(e.target.value as 'periodo_prueba' | 'semestral' | 'anual')} className="px-3 py-2 rounded-xl border border-slate-300 font-semibold">
                  <option value="periodo_prueba">Periodo de Prueba</option>
                  <option value="semestral">Semestral</option>
                  <option value="anual">Anual</option>
                </select>
              </div>
              <div className="flex items-center gap-3">
                <input type="number" min={0} max={100} value={evalOverallScore || ''} placeholder="0" onChange={(e) => onChangeEvalScore(Number(e.target.value) || 0)} className="w-28 px-3 py-2 rounded-xl border border-slate-300" />
                <button type="button" disabled={isGeneratingPreDiag || !evalEmployeeId} onClick={onRunEvalPreDiag} className="px-3 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                  {isGeneratingPreDiag ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
                  <span>Pre-diagnóstico con Métricas Reales</span>
                </button>
              </div>
              {evalPreDiagNotes && <p className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700">{evalPreDiagNotes}</p>}
              <textarea rows={3} value={evalFeedback} placeholder="Retroalimentación oficial..." onChange={(e) => onChangeEvalFeedback(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={onCloseEvalModal} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancelar</button>
                <button type="button" disabled={!evalEmployeeId} onClick={onSaveEvaluation} className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer disabled:opacity-50">Guardar Evaluación</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {assignModalPosition && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Asignar Colaborador — {assignModalPosition.title}</h3>
              <button type="button" onClick={onCloseAssignModal} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <CreatableSelect
                options={employees.map((e) => ({ value: e.id, label: `${e.name} (${e.role || 'Sin cargo'})` }))}
                value={selectedCollab}
                onChange={(val) => setSelectedCollab(val)}
                placeholder="Seleccionar colaborador..."
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onCloseAssignModal} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancelar</button>
                <button
                  type="button"
                  disabled={!selectedCollab}
                  onClick={() => {
                    onConfirmAssignment(assignModalPosition, selectedCollab);
                    setSelectedCollab('');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <UserCheck size={14} /> Confirmar Asignación
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
