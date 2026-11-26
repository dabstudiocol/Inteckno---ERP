import React from 'react';
import { GanttChartSquare } from 'lucide-react';
import { Project } from '../../../../types';

interface ProjectsGanttViewProps {
  filteredProjects: Project[];
  onOpenProjectWbs: (projectId: string) => void;
}

export const ProjectsGanttView: React.FC<ProjectsGanttViewProps> = ({
  filteredProjects,
  onOpenProjectWbs,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
      <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
        <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-2">
          <GanttChartSquare className="w-4 h-4 text-[#00668F]" />
          Cronograma Global de Portafolio
        </h3>
        <span className="text-xs text-slate-500">
          {filteredProjects.length} Proyectos en Línea de Tiempo
        </span>
      </div>

      <div className="space-y-3">
        {filteredProjects.map((proj) => (
          <div
            key={proj.id}
            onClick={() => onOpenProjectWbs(proj.id)}
            className="p-3.5 border border-slate-200 dark:border-slate-800 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-all shadow-xs group"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs mb-2 gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-[#00668F] bg-sky-50 dark:bg-sky-950/60 px-2 py-0.5 rounded-md">
                  {proj.code}
                </span>
                <span className="font-bold text-slate-800 dark:text-slate-100">{proj.name}</span>
                <span className="text-slate-400">({proj.clientName})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-500">
                  {proj.startDate || 'Sin fecha'} → {proj.endDate || 'Sin fecha'}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenProjectWbs(proj.id);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#00668F] hover:bg-[#005073] text-white text-[11px] font-bold transition-all shadow-2xs"
                >
                  Abrir WBS / Gantt →
                </button>
              </div>
            </div>

            <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-[#00668F] h-2.5 rounded-full transition-all"
                style={{
                  width: `${Math.min(
                    proj.budgetPV > 0 ? Math.round(((proj.earnedValueEV || 0) / proj.budgetPV) * 100) : 15,
                    100
                  )}%`,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
