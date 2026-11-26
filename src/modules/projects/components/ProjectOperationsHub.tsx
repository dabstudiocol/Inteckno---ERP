import React, { useState } from 'react';
import { ShieldAlert, Leaf, ClipboardCheck, Wrench, FileText, ArrowUpRight } from 'lucide-react';
import { Project } from '../../../types';
import { useErp } from '../../../core/storage/erpStore';
import { Sprint13ProjectControls } from './Sprint13ProjectControls';
import { Sprint26EdmsEtoPanel } from './Sprint26EdmsEtoPanel';

interface Props {
  project: Project;
}

export const ProjectOperationsHub: React.FC<Props> = ({ project }) => {
  const { navigateWithContext } = useErp();
  const [activeHubTab, setActiveHubTab] = useState<'epc' | 'ambiental' | 'hseq' | 'eam' | 'edms'>('epc');

  const tabs = [
    { id: 'epc', label: 'Control EPC & Obra', icon: ShieldAlert },
    { id: 'ambiental', label: 'Ambiental SGI / RESPEL', icon: Leaf },
    { id: 'hseq', label: 'HSEQ & Calidad ISO 9001', icon: ClipboardCheck },
    { id: 'eam', label: 'Activos STC & OTs (EAM)', icon: Wrench },
    { id: 'edms', label: 'EDMS & Manufactura ETO', icon: FileText },
  ] as const;

  return (
    <div className="space-y-3">
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeHubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveHubTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? 'bg-[#0B1E38] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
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
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-extrabold text-[#0B1E38]">Gestión Ambiental SGI — ISO 14001 & RESPEL</h4>
            <p className="text-xs text-slate-600 mt-1">
              Gestiona manifiestos RESPEL, gestores autorizados, huella de carbono y aspectos ambientales del proyecto{' '}
              <span className="font-bold text-[#00668F]">{project.code}</span> en el Centro Unificado HSEQ.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateWithContext('hseq', 'open_environmental', { projectId: project.id })}
            className="px-4 py-2.5 bg-[#0B1E38] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            Abrir Ambiental del Proyecto <ArrowUpRight size={14} />
          </button>
        </div>
      )}
      {activeHubTab === 'hseq' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-extrabold text-[#0B1E38]">HSEQ, Permisos ARO & Calidad ISO 9001 (NC/CAPA)</h4>
            <p className="text-xs text-slate-600 mt-1">
              Administra permisos de alturas, no conformidades, acciones CAPA y auditorías del proyecto{' '}
              <span className="font-bold text-[#00668F]">{project.code}</span> en el Centro Unificado HSEQ.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateWithContext('hseq', 'open_nc', { projectId: project.id })}
            className="px-4 py-2.5 bg-[#0B1E38] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            Abrir HSEQ & Calidad <ArrowUpRight size={14} />
          </button>
        </div>
      )}
      {activeHubTab === 'eam' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h4 className="text-sm font-extrabold text-[#0B1E38]">Gestión Unificada EAM / CMMS, Cables EN 12927 y Metrología</h4>
            <p className="text-xs text-slate-600 mt-1">
              Administra activos STC, planes preventivos, órdenes de trabajo e inspecciones de cable del proyecto{' '}
              <span className="font-bold text-[#00668F]">{project.code}</span> en el módulo unificado de Operaciones EAM.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateWithContext('eam-operaciones', 'filter_project', { projectId: project.id })}
            className="px-4 py-2.5 bg-[#0B1E38] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            Abrir EAM del Proyecto <ArrowUpRight size={14} />
          </button>
        </div>
      )}
      {activeHubTab === 'edms' && <Sprint26EdmsEtoPanel />}
    </div>
  );
};
