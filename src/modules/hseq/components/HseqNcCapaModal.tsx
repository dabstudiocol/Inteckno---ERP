import React, { useState } from 'react';
import { X, ShieldCheck, CheckCircle2, Plus } from 'lucide-react';
import { CapaAction, NonConformity } from '../../../types/hseq';
import { SmartEmployeeSelect } from '../../../components/common/SmartEmployeeSelect';

interface HseqNcCapaModalProps {
  nc: NonConformity | null;
  capas: CapaAction[];
  onClose: () => void;
  onSaveRootCause: (ncId: string, method: '5_porques' | 'ishikawa', analysis: string, evidenceRef: string) => Promise<void>;
  onAddCapa: (ncId: string, payload: { actionType: 'correctiva' | 'preventiva' | 'mejora'; description: string; responsibleId: string; responsibleName: string; dueDate: string }) => Promise<void>;
  onMarkCapaEffective: (capa: CapaAction) => Promise<void>;
  onAttemptCloseNc: (nc: NonConformity) => Promise<void>;
}

export const HseqNcCapaModal: React.FC<HseqNcCapaModalProps> = ({
  nc,
  capas,
  onClose,
  onSaveRootCause,
  onAddCapa,
  onMarkCapaEffective,
  onAttemptCloseNc,
}) => {
  const [method, setMethod] = useState<'5_porques' | 'ishikawa'>('5_porques');
  const [analysis, setAnalysis] = useState(nc?.rootCauseAnalysis || '');
  const [evidenceRef, setEvidenceRef] = useState('');

  const [actionType, setActionType] = useState<'correctiva' | 'preventiva' | 'mejora'>('correctiva');
  const [capaDesc, setCapaDesc] = useState('');
  const [respId, setRespId] = useState('');
  const [respName, setRespName] = useState('');
  const [dueDate, setDueDate] = useState('');

  if (!nc) return null;
  const linkedCapas = capas.filter((c) => c.nonConformityId === nc.id);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-[#0B1E38] text-white">
          <div>
            <h4 className="text-sm font-bold">Gestión NC / CAPA — {nc.id}</h4>
            <p className="text-[11px] text-slate-300">
              {nc.title} · Abierta por: {nc.openedBy || 'SISTEMA_METROLOGIA'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-300 hover:text-white cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* Análisis de Causa Raíz */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#0B1E38]">1. Análisis de Causa Raíz</span>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as '5_porques' | 'ishikawa')}
                className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white text-xs"
              >
                <option value="5_porques">Metodología 5 Porqués</option>
                <option value="ishikawa">Diagrama Ishikawa (6M)</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={analysis}
              onChange={(e) => setAnalysis(e.target.value)}
              placeholder="Documentar causa raíz identificada..."
              className="w-full p-2.5 border border-slate-300 rounded-lg bg-white"
            />
            <div className="flex flex-wrap gap-2 items-center">
              <input
                value={evidenceRef}
                onChange={(e) => setEvidenceRef(e.target.value)}
                placeholder="Código evidencia EDMS (ej. EDMS-HSEQ-012)"
                className="flex-1 min-w-[200px] px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
              />
              <button
                type="button"
                onClick={() => onSaveRootCause(nc.id, method, analysis, evidenceRef)}
                className="px-3.5 py-1.5 bg-[#00668F] text-white rounded-lg font-bold cursor-pointer"
              >
                Guardar Causa Raíz
              </button>
            </div>
          </div>

          {/* Acciones CAPA */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <span className="font-bold text-[#0B1E38] block">2. Plan de Acción CAPA ({linkedCapas.length})</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={actionType}
                onChange={(e) => setActionType(e.target.value as 'correctiva' | 'preventiva' | 'mejora')}
                className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="correctiva">Acción Correctiva</option>
                <option value="preventiva">Acción Preventiva</option>
                <option value="mejora">Oportunidad de Mejora</option>
              </select>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="px-2.5 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <div className="sm:col-span-2">
                <SmartEmployeeSelect
                  label="Responsable de Ejecución *"
                  value={respName}
                  onChange={(id, emp) => {
                    setRespId(emp?.employeeId || id);
                    setRespName(emp?.name || '');
                  }}
                  placeholder="Seleccionar responsable (RRHH)..."
                />
              </div>
              <input
                value={capaDesc}
                onChange={(e) => setCapaDesc(e.target.value)}
                placeholder="Descripción de la acción CAPA..."
                className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!capaDesc.trim() || !respId || !dueDate) return;
                await onAddCapa(nc.id, {
                  actionType,
                  description: capaDesc.trim(),
                  responsibleId: respId,
                  responsibleName: respName,
                  dueDate,
                });
                setCapaDesc('');
                setRespId('');
                setRespName('');
                setDueDate('');
              }}
              className="px-3.5 py-1.5 bg-[#0B1E38] text-white rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} /> Agregar Acción CAPA
            </button>

            <div className="space-y-1.5 pt-1">
              {linkedCapas.map((c) => (
                <div key={c.id} className="p-2.5 rounded-lg bg-white border border-slate-200 flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <span className="font-bold text-slate-800 uppercase text-[10px] mr-1.5">[{c.actionType}]</span>
                    <span>{c.description}</span>
                    <span className="text-slate-400 ml-2">({c.responsibleName || c.responsibleId} · Límite {c.dueDate})</span>
                  </div>
                  {c.status === 'eficaz' || c.verifiedEffective ? (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      Eficaz / Verificada
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onMarkCapaEffective(c)}
                      className="px-2.5 py-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[10px] font-bold cursor-pointer"
                    >
                      Verificar Eficacia
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 flex justify-between items-center bg-slate-50">
          <span className="text-[11px] text-slate-500">
            Cierre protegido por SoD (`verifiedBy !== openedBy`)
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer">
              Cerrar Ventana
            </button>
            {!nc.closed && nc.status !== 'cerrada' && (
              <button
                type="button"
                onClick={() => onAttemptCloseNc(nc)}
                className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck size={14} /> Verificar y Cerrar NC
              </button>
            )}
            {(nc.closed || nc.status === 'cerrada') && (
              <span className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold text-emerald-700 bg-emerald-100 rounded-lg">
                <CheckCircle2 size={14} /> NC Cerrada
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
