import React from 'react';
import { Info, Trash2 } from 'lucide-react';
import { Project } from '../../../../types';

interface ProjectsKanbanViewProps {
  filteredProjects: Project[];
  onSelectProject: (projectId: string) => void;
  onDeleteProject: (project: Project) => void;
}

const KANBAN_COLS = [
  { key: 'active', label: 'En ejecución', desc: 'El plan está en marcha y se ejecutan las actividades.' },
  { key: 'in_adjustments', label: 'En ajustes', desc: 'Se modifica tras observaciones una vez iniciado.' },
  { key: 'on_hold', label: 'En espera (En pausa)', desc: 'Las actividades se detuvieron temporalmente.' },
  { key: 'cancelled', label: 'Cancelado', desc: 'El proyecto se terminó antes de completarse.' },
  { key: 'completed', label: 'Cerrado / Finalizado', desc: 'Objetivos completados y entregables aprobados.' },
  { key: 'archived', label: 'Archivado', desc: 'Registros históricos en consulta.' },
] as const;

export const ProjectsKanbanView: React.FC<ProjectsKanbanViewProps> = ({
  filteredProjects,
  onSelectProject,
  onDeleteProject,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
      {KANBAN_COLS.map((col) => {
        const statusProjects = filteredProjects.filter((p) => {
          if (col.key === 'active') return p.status === 'active' || p.status === 'in_progress';
          if (col.key === 'completed') return p.status === 'completed' || p.status === 'closed' || p.status === 'in_closing';
          if (col.key === 'in_adjustments') return p.status === 'in_adjustments' || p.status === 'kickoff' || p.status === 'prospecting';
          return p.status === col.key;
        });

        return (
          <div key={col.key} className="bg-slate-50 dark:bg-slate-900/40 rounded-xl p-3 border border-slate-200 dark:border-slate-800 flex flex-col min-h-[460px]">
            <div className="pb-2.5 mb-2.5 border-b border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200 truncate" title={col.label}>
                  {col.label}
                </span>
                <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                  {statusProjects.length}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 line-clamp-2 leading-tight" title={col.desc}>
                {col.desc}
              </p>
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto">
              {statusProjects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => onSelectProject(proj.id)}
                  className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow transition-all cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-bold text-[#00668F]">{proj.code}</span>
                    <span className="capitalize text-[10px] text-slate-400">{proj.lineOfBusiness || 'STC'}</span>
                  </div>
                  <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100 line-clamp-2">{proj.name}</h4>
                  <p className="text-[11px] text-slate-500">{proj.clientName}</p>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400">
                    <span>PM: {proj.supervisorName || 'N/A'}</span>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => onSelectProject(proj.id)} className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-[#00668F]" title="Ficha completa">
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => onDeleteProject(proj)} className="p-1 hover:bg-rose-100 rounded text-slate-400 hover:text-rose-600" title="Eliminar">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              {statusProjects.length === 0 && (
                <div className="p-6 text-center text-xs text-slate-400">Sin proyectos</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
