import React, { useState, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { FileText, Factory, Plus } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { EtoManufacturingOrder } from '../../../types/ProjectSchema';
import { EtoManufacturingPanel } from './EtoManufacturingPanel';

interface EngineeringDoc {
  id: string;
  code: string;
  title: string;
  revision: 'Rev A' | 'AFC' | 'As-Built' | 'Obsoleto';
  docScope?: 'corporate_edms' | 'engineering_eto';
  projectId?: string;
}

export const Sprint26EdmsEtoPanel: React.FC<{ projectId?: string }> = ({ projectId }) => {
  const { notify, projects } = useErp();
  const [tab, setTab] = useState<'edms' | 'eto'>('edms');

  const [docs, setDocs] = useState<EngineeringDoc[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const [dCode, setDCode] = useState('');
  const [dTitle, setDTitle] = useState('');
  const [dRev, setDRev] = useState<EngineeringDoc['revision']>('AFC');

  const [etos, setEtos] = useState<EtoManufacturingOrder[]>([]);

  useEffect(() => {
    const u1 = subscribeGranularCollection<EngineeringDoc>('documents', (items) => {
      setDocs(
        items.filter(
          (d) => d.docScope === 'engineering_eto' && (!projectId || d.projectId === projectId)
        )
      );
    });
    const u2 = subscribeGranularCollection<EtoManufacturingOrder>('manufacturing_orders', setEtos);
    return () => { u1(); u2(); };
  }, [projectId]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          EDMS de Ingeniería, Dossier de Calidad & Manufactura ETO
        </h3>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setTab('edms')} className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === 'edms' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'}`}>
            <FileText size={13} /> EDMS & Revisiones AFC
          </button>
          <button type="button" onClick={() => setTab('eto')} className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === 'eto' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'}`}>
            <Factory size={13} /> Manufactura ETO & FAT
          </button>
        </div>
      </div>

      {tab === 'edms' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
            {!projectId && (
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
              >
                <option value="">Proyecto STC...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            )}
            <input value={dCode} placeholder="Código Plano (ej. PL-001)" onChange={(e) => setDCode(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={dTitle} placeholder="Título Plano / Documento" onChange={(e) => setDTitle(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <select value={dRev} onChange={(e) => setDRev(e.target.value as EngineeringDoc['revision'])} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option value="Rev A">Rev A</option>
              <option value="AFC">AFC (Aprobado Construcción)</option>
              <option value="As-Built">As-Built</option>
              <option value="Obsoleto">Obsoleto</option>
            </select>
            <button type="button" onClick={async () => {
              const effectiveProjectId = (projectId || selectedProjectId).trim();
              if (!dCode.trim() || !effectiveProjectId) {
                notify('warning', 'Campos Requeridos', 'Seleccione un proyecto e ingrese el código del plano.');
                return;
              }
              await saveGranularRecord('documents', {
                id: `doc-${Date.now()}`,
                code: dCode.trim(),
                title: dTitle.trim() || dCode.trim(),
                revision: dRev,
                docScope: 'engineering_eto',
                projectId: effectiveProjectId,
              }, undefined, 'REGISTRAR_PLANO_EDMS');
              setDCode(''); setDTitle('');
              notify('success', 'EDMS', 'Documento guardado en la nube.');
            }} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Registrar Plano
            </button>
          </div>
          {docs
            .filter((d) => (d as any).docScope !== 'rfi')
            .map((d) => {
              const isApproved = String(d.revision) === 'Rev. 0 (Aprobado para Construcción)' || String(d.revision) === 'AFC';
              const isObsolete = d.revision === 'Obsoleto';
              return (
                <div key={d.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between items-center gap-2">
                  <span className="font-bold text-slate-800">{d.code} — {d.title}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      isObsolete
                        ? 'bg-rose-100 text-rose-800'
                        : isApproved
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {isObsolete
                      ? 'OBSOLETO — BLOQUEADO EN CAMPO'
                      : isApproved
                      ? d.revision
                      : `${d.revision} · NO APTO CONSTRUCCIÓN`}
                  </span>
                </div>
              );
            })}

          {/* Registro de RFIs (Solicitudes de Información Técnica) */}
          <div className="pt-4 mt-4 border-t border-slate-200 space-y-2.5">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
              Registro de RFIs (Solicitudes de Información Técnica)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
              <input
                id="rfi-num"
                type="text"
                placeholder="N° RFI (ej. RFI-001)"
                className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200"
              />
              <input
                id="rfi-subj"
                type="text"
                placeholder="Asunto / Consulta técnica..."
                className="md:col-span-2 px-2.5 py-1.5 text-xs rounded-xl border border-slate-200"
              />
              <input
                id="rfi-due"
                type="date"
                className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200"
              />
              <button
                type="button"
                onClick={async () => {
                  const numEl = document.getElementById('rfi-num') as HTMLInputElement | null;
                  const subjEl = document.getElementById('rfi-subj') as HTMLInputElement | null;
                  const dueEl = document.getElementById('rfi-due') as HTMLInputElement | null;
                  const rfiNum = numEl?.value?.trim() || '';
                  const subj = subjEl?.value?.trim() || '';
                  if (!rfiNum || !subj) return;
                  await saveGranularRecord(
                    'documents',
                    {
                      id: `rfi-${Date.now()}`,
                      code: rfiNum,
                      title: subj,
                      sentDate: new Date().toISOString().slice(0, 10),
                      dueDate: dueEl?.value || '',
                      rfiStatus: 'Abierto',
                      docScope: 'rfi',
                      projectId: selectedProjectId || projectId,
                    },
                    undefined,
                    'REGISTRAR_RFI_EDMS'
                  );
                  if (numEl) numEl.value = '';
                  if (subjEl) subjEl.value = '';
                  notify('success', 'RFI', 'Solicitud de Información registrada.');
                }}
                className="px-3 py-1.5 bg-[#0B1E38] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Registrar RFI
              </button>
            </div>
            <div className="space-y-1.5">
              {docs
                .filter((d) => (d as any).docScope === 'rfi')
                .map((rfi: any) => {
                  const daysElapsed = rfi.sentDate
                    ? Math.max(0, Math.floor((Date.now() - new Date(rfi.sentDate).getTime()) / (1000 * 60 * 60 * 24)))
                    : 0;
                  return (
                    <div key={rfi.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#00668F] mr-2">{rfi.code}</span>
                        <span className="font-semibold text-slate-800">{rfi.title}</span>
                        <span className="text-[10px] text-slate-500 ml-2">
                          Envío: {rfi.sentDate || '—'} · Límite: {rfi.dueDate || '—'} · {daysElapsed}d transcurridos
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          rfi.rfiStatus === 'Respondido' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {rfi.rfiStatus || 'Abierto'}
                      </span>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {tab === 'eto' && <EtoManufacturingPanel projectId={projectId} etos={etos} />}
    </div>
  );
};
