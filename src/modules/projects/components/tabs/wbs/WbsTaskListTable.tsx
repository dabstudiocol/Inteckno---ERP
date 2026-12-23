import React from 'react';
import { AlertTriangle, Edit2, GitBranch, Info, Layers, Trash2 } from 'lucide-react';
import { CalculatedTask, formatDateStr } from '../../../../../core/services/wbsCpmEngine';

interface WbsTaskListTableProps {
  calculatedTasks: CalculatedTask[];
  cycleDetected: boolean;
  cycleTaskCodes: string[];
  onSelectTask: (task: CalculatedTask) => void;
  onEditTask: (task: CalculatedTask) => void;
  onDeleteTask: (task: CalculatedTask) => void;
}

export const WbsTaskListTable: React.FC<WbsTaskListTableProps> = ({
  calculatedTasks,
  cycleDetected,
  cycleTaskCodes,
  onSelectTask,
  onEditTask,
  onDeleteTask,
}) => {
  return (
    <div className="space-y-3">
      {cycleDetected && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 flex items-start gap-2.5 text-xs">
          <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">
              Ciclo de dependencias detectado en el cronograma CPM
            </span>
            <p className="text-[11px] text-rose-700 mt-0.5">
              Revisa las predecesoras de las actividades en conflicto para restablecer el cálculo exacto de la ruta crítica:{' '}
              <span className="font-mono font-bold">{cycleTaskCodes.join(', ')}</span>
            </p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {calculatedTasks.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <Layers size={36} className="mx-auto opacity-30" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Sin actividades configuradas en el plan
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(() => {
              const totalWeight = calculatedTasks.reduce((acc, t) => acc + (Number((t as any).weight) || 0), 0);
              return (
                <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-2 flex items-center justify-between border-b border-slate-200 dark:border-slate-700 text-xs">
                  <span className="font-bold text-slate-600 dark:text-slate-300">
                    Actividades WBS ({calculatedTasks.length})
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-extrabold ${
                      totalWeight === 100
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-amber-100 text-amber-800 border border-amber-300'
                    }`}
                  >
                    Suma de Pesos: {totalWeight}%
                  </span>
                </div>
              );
            })()}
            <div className="bg-[#0B1E38] text-white px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider grid grid-cols-12 gap-2">
              <span className="col-span-1">Código</span>
              <span className="col-span-4">Actividad Técnica</span>
              <span className="col-span-2 text-center">Calendario & Duración</span>
              <span className="col-span-2 text-center">Avance Físico</span>
              <span className="col-span-1">Responsable</span>
              <span className="col-span-2 text-right">Acciones</span>
            </div>

            {calculatedTasks.map((task) => (
              <div
                key={task.id}
                onClick={() => onSelectTask(task)}
                className="px-4 py-3 text-xs hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors grid grid-cols-12 gap-2 items-center cursor-pointer group"
              >
                <div className="col-span-1 flex items-center gap-1">
                  <span className="font-mono font-bold text-[#00668F]">{task.code}</span>
                  {task.autoIsCritical && (
                    <span className="w-2 h-2 rounded-full bg-rose-500" title="Ruta Crítica Automática" />
                  )}
                </div>

                <div className="col-span-4 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-bold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#00668F] transition-colors">
                      {task.name}
                    </h4>
                    {task.isMilestone && (
                      <span className="text-[9px] bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 px-1 rounded font-bold">
                        HITO
                      </span>
                    )}
                  </div>
                  {task.predecessors && task.predecessors.length > 0 && (
                    <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                      <GitBranch size={10} /> {task.dependencyType || 'FC'}: {task.predecessors.join(', ')}
                      {task.lagDays ? ` (+${task.lagDays}d)` : ''}
                    </span>
                  )}
                </div>

                <div className="col-span-2 text-center font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  <div className="font-bold">
                    {formatDateStr(task.computedStart)} → {formatDateStr(task.computedEnd)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {task.computedDurationDays} días ({task.plannedHours}h)
                  </div>
                </div>

                <div className="col-span-2 px-2">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
                    <span>{task.progressPct}%</span>
                    <span className="font-mono">
                      {task.actualHours || 0}/{task.plannedHours}h
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                    <div
                      className="bg-[#00668F] h-1.5 rounded-full transition-all"
                      style={{ width: `${task.progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="col-span-1 text-slate-600 dark:text-slate-400 truncate text-[11px]">
                  {task.assignedToName}
                </div>

                <div
                  className="col-span-2 flex items-center justify-end gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                    title="Editar actividad"
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectTask(task)}
                    className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                    title="Ficha técnica"
                  >
                    <Info size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task)}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                    title="Eliminar actividad"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
