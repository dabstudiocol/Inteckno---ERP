import React, { useState } from 'react';
import { ShieldAlert, Leaf, ClipboardCheck, Wrench, FileText } from 'lucide-react';
import { Project } from '../../../types';
import { Sprint13ProjectControls } from './Sprint13ProjectControls';
import { Sprint22EnvironmentalPanel } from './Sprint22EnvironmentalPanel';
import { Sprint23HseqQualityPanel } from './Sprint23HseqQualityPanel';
import { Sprint24EamCmmsPanel } from './Sprint24EamCmmsPanel';
import { Sprint26EdmsEtoPanel } from './Sprint26EdmsEtoPanel';

interface Props {
  project: Project;
}

export const ProjectOperationsHub: React.FC<Props> = ({ project }) => {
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
      {activeHubTab === 'ambiental' && <Sprint22EnvironmentalPanel />}
      {activeHubTab === 'hseq' && <Sprint23HseqQualityPanel />}
      {activeHubTab === 'eam' && <Sprint24EamCmmsPanel />}
      {activeHubTab === 'edms' && <Sprint26EdmsEtoPanel />}
    </div>
  );
};
