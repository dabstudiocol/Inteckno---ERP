import React, { useState, useEffect } from 'react';
import { ShieldAlert, Leaf, ClipboardCheck, Wrench, FileText, ArrowUpRight } from 'lucide-react';
import { Project } from '../../../types';
import { useErp } from '../../../core/storage/erpStore';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { saveGranularRecord, subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { Sprint13ProjectControls } from './Sprint13ProjectControls';
import { Sprint26EdmsEtoPanel } from './Sprint26EdmsEtoPanel';

interface Props {
  project: Project;
}

export const ProjectOperationsHub: React.FC<Props> = ({ project }) => {
  const { navigateWithContext } = useErp();
  const [activeHubTab, setActiveHubTab] = useState<'epc' | 'ambiental' | 'hseq' | 'eam' | 'edms'>('epc');
  const [respelDocs, setRespelDocs] = useState<any[]>([]);

  useEffect(() => {
    const unsub = subscribeGranularCollection('documents', (rows: any[]) => {
      setRespelDocs(rows.filter((d) => d.projectId === project.id && d.docScope === 'respel'));
    });
    return () => unsub();
  }, [project.id]);

  const tabs = [
    { id: 'epc', label: 'Control EPC & Obra', icon: ShieldAlert },
    { id: 'ambiental', label: 'Ambiental SGI / RESPEL', icon: Leaf },
    { id: 'hseq', label: 'HSEQ & Calidad ISO 9001', icon: ClipboardCheck },
    { id: 'eam', label: 'Activos STC & OTs (EAM)', icon: Wrench },
    { id: 'edms', label: 'EDMS & Manufactura ETO', icon: FileText },
  ] as const;

  return (
    <div className="space-y-4">
      <div className="bg-[#1E222B] rounded-2xl p-2 flex items-center gap-2 overflow-x-auto pb-1 whitespace-nowrap">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeHubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveHubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#0284C7] text-white'
                  : 'bg-[#323846] hover:bg-[#3A4152] text-neutral-300'
              }`}
            >
              <Icon size={14} />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeHubTab === 'epc' && <Sprint13ProjectControls project={project} />}
      {activeHubTab === 'ambiental' && (
        <div className="bg-[#1E222B] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-extrabold text-white">Gestión Ambiental SGI — ISO 14001 & RESPEL</h4>
              <p className="text-xs text-neutral-400 mt-1">
                Gestiona manifiestos RESPEL, gestores autorizados, huella de carbono y aspectos ambientales del proyecto{' '}
                <span className="font-bold text-[#38BDF8]">{project.code}</span> en el Centro Unificado HSEQ.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <label className="px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer">
                + Cargar Manifiesto RESPEL
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const storageRef = ref(getStorage(), `ordenes_compra/${project.id}/respel_${Date.now()}_${file.name}`);
                      await uploadBytes(storageRef, file);
                      const urlArchivo = await getDownloadURL(storageRef);
                      if (urlArchivo) {
                        await saveGranularRecord('documents', {
                          id: `respel-${Date.now()}`,
                          code: `RESPEL-${project.code}`,
                          title: file.name,
                          docScope: 'respel',
                          projectId: project.id,
                          attachmentUrl: urlArchivo,
                        }, undefined, 'CARGAR_MANIFIESTO_RESPEL');
                      }
                    } catch (err) {
                      console.error('[Ambiental] Error subiendo manifiesto RESPEL:', err);
                    }
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => navigateWithContext('hseq', 'open_environmental', { projectId: project.id })}
                className="px-4 py-2.5 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                Abrir Ambiental del Proyecto <ArrowUpRight size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-700/50">
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
              <p className="text-[10px] font-bold uppercase text-slate-400">Manifiestos RESPEL</p>
              <p className="text-lg font-black text-white mt-0.5">{respelDocs.length}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
              <p className="text-[10px] font-bold uppercase text-slate-400">Permisos / Licencias Ambientales</p>
              <p className="text-sm font-bold text-emerald-400 mt-1">{(project as any).environmentalPermitStatus || 'Sin novedades'}</p>
            </div>
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
              <p className="text-[10px] font-bold uppercase text-slate-400">Incidentes / Derrames</p>
              <p className="text-lg font-black text-emerald-400 mt-0.5">{Number((project as any).environmentalIncidentsCount || 0)}</p>
            </div>
          </div>
          {respelDocs.length > 0 && (
            <div className="pt-2 border-t border-slate-700/50 space-y-1">
              <p className="text-[10px] font-bold uppercase text-slate-400">Manifiestos Cargados</p>
              <div className="flex flex-wrap gap-2">
                {respelDocs.map((d) => (
                  <a
                    key={d.id}
                    href={d.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400 text-[11px] font-semibold underline"
                  >
                    {d.title || d.code}
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {activeHubTab === 'hseq' && (
        <div className="bg-[#1E222B] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-extrabold text-white">HSEQ, Permisos ARO & Calidad ISO 9001 (NC/CAPA)</h4>
              <p className="text-xs text-neutral-400 mt-1">
                Administra permisos de alturas, no conformidades, acciones CAPA y ensayos END/MRT del proyecto{' '}
                <span className="font-bold text-[#38BDF8]">{project.code}</span> en el Centro Unificado HSEQ.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigateWithContext('hseq', 'open_permits', { projectId: project.id, projectCode: project.code })}
                className="px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Emitir Permiso ARO
              </button>
              <button
                type="button"
                onClick={() => navigateWithContext('hseq', 'open_nc', { projectId: project.id, projectCode: project.code })}
                className="px-3 py-2 bg-amber-700 hover:bg-amber-600 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Registrar No Conformidad
              </button>
              <button
                type="button"
                onClick={() => navigateWithContext('hseq', 'open_nc', { projectId: project.id, projectCode: project.code })}
                className="px-4 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                Abrir HSEQ & Calidad <ArrowUpRight size={14} />
              </button>
            </div>
          </div>

          {(() => {
            const activePermits = Number((project as any).activeAroPermitsCount || 0);
            const openNcs = Number((project as any).openNcCount || 0);
            const endStatus = (project as any).endDossierStatus || 'Al día';
            const hseqPct = Number((project as any).hseqCertifiedPct ?? 100);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-700/50">
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Permisos ARO / Alturas Activos</p>
                  <p className="text-lg font-black text-white mt-0.5">{activePermits}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">NC / CAPA Abiertas</p>
                  <p className={`text-lg font-black mt-0.5 ${openNcs > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{openNcs}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Dossiers Calidad / END (MRT)</p>
                  <p className="text-sm font-bold text-sky-400 mt-1">{endStatus}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Personal Habilitado (HSEQ)</p>
                  <p className="text-lg font-black text-emerald-400 mt-0.5">{hseqPct}%</p>
                </div>
              </div>
            );
          })()}
        </div>
      )}
      {activeHubTab === 'eam' && (
        <div className="bg-[#1E222B] rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h4 className="text-sm font-extrabold text-white">Gestión Unificada EAM / CMMS, Cables EN 12927 y Metrología</h4>
              <p className="text-xs text-neutral-400 mt-1">
                Administra activos STC, planes preventivos, órdenes de trabajo e inspecciones de cable del proyecto{' '}
                <span className="font-bold text-[#38BDF8]">{project.code}</span> en el módulo unificado de Operaciones EAM.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => navigateWithContext('eam', 'open_ots', { projectId: project.id, projectCode: project.code })}
                className="px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Nueva OT de Proyecto
              </button>
              <button
                type="button"
                onClick={() => navigateWithContext('eam', 'open_cables', { projectId: project.id, projectCode: project.code })}
                className="px-3 py-2 bg-indigo-700 hover:bg-indigo-600 text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Registrar Inspección / MRT
              </button>
              <button
                type="button"
                onClick={() => navigateWithContext('eam-operaciones', 'filter_project', { projectId: project.id })}
                className="px-4 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                Abrir EAM del Proyecto <ArrowUpRight size={14} />
              </button>
            </div>
          </div>

          {(() => {
            const otOpen = Number((project as any).eamOpenOts || 0);
            const otExec = Number((project as any).eamInProgressOts || 0);
            const otClosed = Number((project as any).eamClosedOts || 0);
            const mrtStatus = (project as any).mrtInspectionStatus || 'Al día';
            const metrologyExpired = Number((project as any).metrologyExpiredCount || 0);
            const assetsCount = Number((project as any).assignedAssetsCount || 0);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-700/50">
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Órdenes de Trabajo (OT)</p>
                  <p className="text-xs font-bold text-white mt-1">
                    {otOpen} abiertas · {otExec} en curso · {otClosed} cerradas
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Inspecciones EN 12927 / MRT</p>
                  <p className={`text-sm font-bold mt-1 ${mrtStatus === 'Al día' ? 'text-emerald-400' : 'text-amber-400'}`}>{mrtStatus}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Metrología Calibrada</p>
                  <p className={`text-sm font-bold mt-1 ${metrologyExpired > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {metrologyExpired > 0 ? `${metrologyExpired} vencido(s)` : 'Vigentes'}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/50">
                  <p className="text-[10px] font-bold uppercase text-slate-400">Activos y Herramienta</p>
                  <p className="text-lg font-black text-white mt-0.5">{assetsCount}</p>
                </div>
              </div>
            );
          })()}
        </div>
      )}
      {activeHubTab === 'edms' && <Sprint26EdmsEtoPanel />}
    </div>
  );
};
