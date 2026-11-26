import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  ClipboardCheck,
  Leaf,
  HardHat,
  HeartPulse,
  AlertTriangle,
  Grid3X3,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { Project } from '../../types';
import { TabHseqOffline } from '../projects/components/tabs/TabHseqOffline';
import { HseqQualityCapaTab } from './components/HseqQualityCapaTab';
import { HseqEnvironmentalTab } from './components/HseqEnvironmentalTab';
import { HseqPpeTab } from './components/HseqPpeTab';
import { HseqAptitudeTab } from './components/HseqAptitudeTab';
import { HseqIncidentsTab } from './components/HseqIncidentsTab';
import { HseqIpervrTab } from './components/HseqIpervrTab';

type HseqTabId =
  | 'permisos'
  | 'calidad'
  | 'ambiental'
  | 'epp'
  | 'aptitud'
  | 'incidentes'
  | 'ipervr';

const GLOBAL_STC_PROJECT: Project = {
  id: 'GLOBAL-SGI',
  code: 'SGI-GLOBAL',
  name: 'Operación General / Sede Central',
  clientName: 'Inteckno S.A.S.',
  location: 'Sede Central / Campo',
  status: 'en_ejecucion',
  phase: 'ejecucion',
  progress: 0,
  contractValueCOP: 0,
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  projectManager: 'Coordinación HSEQ',
  costMatrix: [],
  wbsTasks: [],
  deliverables: [],
  billingMilestones: [],
  changeOrders: [],
} as unknown as Project;

export const HseqModule: React.FC = () => {
  const { projects = [], navigationContext, clearNavigationContext } = useErp();
  const [activeTab, setActiveTab] = useState<HseqTabId>('permisos');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  useEffect(() => {
    if (!navigationContext || navigationContext.targetModule !== 'hseq') return;
    const action = navigationContext.action;
    if (action === 'open_permits') setActiveTab('permisos');
    else if (action === 'open_nc') setActiveTab('calidad');
    else if (action === 'open_environmental') setActiveTab('ambiental');
    else if (action === 'open_epp') setActiveTab('epp');
    else if (action === 'open_aptitude') setActiveTab('aptitud');
    else if (action === 'open_incidents') setActiveTab('incidentes');
    else if (action === 'open_ipervr') setActiveTab('ipervr');

    const ctxProjectId = (navigationContext.data as { projectId?: string } | undefined)?.projectId;
    if (ctxProjectId) setSelectedProjectId(ctxProjectId);
    clearNavigationContext();
  }, [navigationContext, clearNavigationContext]);

  const activeProject = useMemo<Project>(() => {
    if (selectedProjectId) {
      const found = projects.find((p) => p.id === selectedProjectId);
      if (found) return found;
    }
    return projects[0] || GLOBAL_STC_PROJECT;
  }, [projects, selectedProjectId]);

  const tabs: Array<{ id: HseqTabId; label: string; icon: React.FC<{ size?: number }> }> = [
    { id: 'permisos', label: 'Permisos ARO / Alturas', icon: ShieldCheck },
    { id: 'calidad', label: 'Calidad NC & CAPA', icon: ClipboardCheck },
    { id: 'ambiental', label: 'Ambiental ISO 14001', icon: Leaf },
    { id: 'epp', label: 'Dotación & EPP', icon: HardHat },
    { id: 'aptitud', label: 'Aptitud Médica', icon: HeartPulse },
    { id: 'incidentes', label: 'Incidentes Res. 0312', icon: AlertTriangle },
    { id: 'ipervr', label: 'Matriz IPEVR GTC 45', icon: Grid3X3 },
  ];

  return (
    <div className="space-y-4 min-w-0">
      {/* Cabecera del Módulo HSEQ */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#0B1E38] text-white flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-[#0B1E38] truncate">
              Centro Unificado HSEQ, Calidad ISO 9001 & Gestión Ambiental
            </h2>
            <p className="text-xs text-slate-500">
              Resolución 4272/2021 · Resolución 0312/2019 · ISO 9001 / 14001 / 45001 · Ley 1581
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="text-xs font-semibold text-slate-600">Proyecto:</label>
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white min-w-[200px]"
          >
            <option value="">Vista Global / Todos ({projects.length})</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Barra de pestañas */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 flex items-center gap-1.5 overflow-x-auto min-w-0">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                active ? 'bg-[#0B1E38] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon size={14} />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Contenido de pestaña */}
      {activeTab === 'permisos' && <TabHseqOffline project={activeProject} />}
      {activeTab === 'calidad' && <HseqQualityCapaTab projectIdFilter={selectedProjectId || undefined} />}
      {activeTab === 'ambiental' && <HseqEnvironmentalTab projectIdFilter={selectedProjectId || undefined} />}
      {activeTab === 'epp' && <HseqPpeTab />}
      {activeTab === 'aptitud' && <HseqAptitudeTab />}
      {activeTab === 'incidentes' && <HseqIncidentsTab projectId={selectedProjectId || undefined} />}
      {activeTab === 'ipervr' && <HseqIpervrTab projectId={selectedProjectId || undefined} />}
    </div>
  );
};
