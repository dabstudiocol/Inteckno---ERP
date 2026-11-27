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
            className="p-4 bg-[rgba(15,23,42,0.08)] rounded-2xl hover:bg-[rgba(15,23,42,0.12)] cursor-pointer transition-all border-none space-y-3 group"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-[#1E3A8A] bg-[rgba(37,99,235,0.14)] px-2.5 py-0.5 rounded-full text-xs">
                  {proj.code}
                </span>
                <span className="font-bold text-[#0F172A] text-sm">{proj.name}</span>
                <span className="text-[#475569] font-medium">({proj.clientName})</span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span className="text-[11.5px] text-[#475569] font-semibold tabular-nums">
                  {proj.startDate || 'Sin fecha'} → {proj.endDate || 'Sin fecha'}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenProjectWbs(proj.id);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[rgba(37,99,235,0.92)] hover:bg-[rgba(29,78,216,0.98)] text-white text-[11px] font-bold transition-all border-none cursor-pointer"
                >
                  Abrir WBS / Gantt →
                </button>
              </div>
            </div>

            <div className="w-full bg-[rgba(15,23,42,0.14)] h-2 rounded-full overflow-hidden">
              <div
                className="bg-[rgba(37,99,235,0.88)] h-2 rounded-full transition-all"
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
