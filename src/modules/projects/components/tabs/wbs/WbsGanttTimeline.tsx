import React from 'react';
import { AlertTriangle, Edit2, GitBranch, Layers, ShoppingCart, Trash2 } from 'lucide-react';
import { Project, WBSTask } from '../../../../../types';
import { CalculatedTask, formatDateStr } from '../../../../../core/services/wbsCpmEngine';
import { formatCOP } from '../../../../../core/services/trmService';

interface TimelineWeek {
  weekNum: number;
  days: { dateStr: string; dayLabel: string; dayIndex: number }[];
}

interface WbsGanttTimelineProps {
  project: Project;
  calculatedTasks: CalculatedTask[];
  timelineWeeks: TimelineWeek[];
  cycleDetected: boolean;
  cycleTaskCodes: string[];
  defaultDeliverable: string;
  onSelectTask: (task: CalculatedTask) => void;
  onUpdateTaskStatus: (taskId: string, status: WBSTask['status']) => void;
  onEditTask: (task: CalculatedTask) => void;
  onDeleteTask: (task: CalculatedTask) => void;
  onCreateSolpedFromTask: (task: CalculatedTask) => void;
}

const getStatusLabel = (st: string) => {
  switch (st) {
    case 'completed':
      return { text: 'Finalizada', bg: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' };
    case 'in_progress':
      return { text: 'En Ejecución', bg: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300' };
    case 'blocked':
      return { text: 'Detenida', bg: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' };
    default:
      return { text: 'Programada', bg: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300' };
  }
};

const getPriorityLabel = (pr?: string) => {
  switch (pr) {
    case 'alta':
      return { text: 'Alta', bg: 'bg-rose-500 text-white' };
    case 'media':
      return { text: 'Media', bg: 'bg-amber-500 text-white' };
    default:
      return { text: 'Baja', bg: 'bg-slate-400 text-white' };
  }
};

export const WbsGanttTimeline: React.FC<WbsGanttTimelineProps> = ({
  project,
  calculatedTasks,
  timelineWeeks,
  cycleDetected,
  cycleTaskCodes,
  defaultDeliverable,
  onSelectTask,
  onUpdateTaskStatus,
  onEditTask,
  onDeleteTask,
  onCreateSolpedFromTask,
}) => {
  return (
    <div className="space-y-3">
      {cycleDetected && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-900 flex items-start gap-2.5 text-xs">
          <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">Ciclo de dependencias detectado en el cronograma CPM</span>
            <p className="text-[11px] text-rose-700 mt-0.5">
              Actividades en conflicto: <span className="font-mono font-bold">{cycleTaskCodes.join(', ')}</span>
            </p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/40">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#00668F] bg-blue-50 dark:bg-blue-950 px-2 py-0.5 rounded">
                {project.code}
              </span>
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Cronograma Maestro y Control de Actividades Técnicas
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Desliza horizontalmente la tabla para visualizar todas las columnas y el avance en el tiempo.
            </p>
          </div>

          <div className="flex items-center gap-3 text-[11px] font-medium flex-wrap">
            <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <span className="w-3 h-3 rounded-xs bg-emerald-500" /> En Tiempo
            </span>
            <span className="flex items-center gap-1 text-rose-700 dark:text-rose-400">
              <span className="w-3 h-3 rounded-xs bg-rose-500" /> Ruta Crítica (Holgura = 0)
            </span>
            <span className="flex items-center gap-1 text-slate-500">
              <span className="w-2.5 h-2.5 rotate-45 bg-amber-500" /> Hito
            </span>
          </div>
        </div>

        {calculatedTasks.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <Layers size={36} className="mx-auto opacity-30" />
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              No hay actividades registradas en el cronograma
            </p>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
              Haz clic en <strong>"Nueva Actividad"</strong> o usa <strong>"Plantillas Oficiales Inteckno"</strong>.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs border-collapse min-w-[1300px]">
              <thead>
                <tr className="bg-[#0B1E38] text-white border-b border-slate-700 text-[10px] uppercase font-bold tracking-wider">
                  <th className="py-2.5 px-3 border-r border-slate-700 text-center w-24">Estado</th>
                  <th className="py-2.5 px-2.5 border-r border-slate-700 text-center w-16">Prioridad</th>
                  <th className="py-2.5 px-3 border-r border-slate-700 w-64">Código / Actividad Técnica</th>
                  <th className="py-2.5 px-3 border-r border-slate-700 w-44">Entregable Inteckno</th>
                  <th className="py-2.5 px-2.5 border-r border-slate-700 text-center w-24">Inicio Plan</th>
                  <th className="py-2.5 px-2.5 border-r border-slate-700 text-center w-24">Fin Plan</th>
                  <th className="py-2.5 px-2 border-r border-slate-700 text-center w-14">Días</th>
                  <th className="py-2.5 px-3 border-r border-slate-700 text-center w-24">% Avance</th>
                  <th className="py-2.5 px-3 border-r border-slate-700 text-right w-28">Costo COP</th>
                  <th className="py-2.5 px-2 border-r border-slate-700 text-center w-20">Horas (P/R)</th>
                  <th className="py-2.5 px-2 border-r border-slate-700 text-center w-16">Acciones</th>
                  {timelineWeeks.map((week) => (
                    <th
                      key={week.weekNum}
                      colSpan={7}
                      className="py-1 px-1 border-r border-slate-700 text-center bg-[#0B1E38] text-white text-[9px]"
                    >
                      Semana {week.weekNum}
                    </th>
                  ))}
                </tr>
                <tr className="bg-[#0B1E38] text-white border-b border-slate-700 text-[9px] font-mono">
                  <th colSpan={11} className="border-r border-slate-700 py-1 px-3 text-right font-sans font-semibold text-slate-300">
                    Escala Diaria:
                  </th>
                  {timelineWeeks.map((week) =>
                    week.days.map((day) => (
                      <th
                        key={day.dayIndex}
                        className="py-1 px-0.5 text-center border-r border-slate-700/60 w-7 min-w-[28px]"
                      >
                        {day.dayLabel}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {calculatedTasks.map((task) => {
                  const st = getStatusLabel(task.status);
                  const pr = getPriorityLabel(task.priority);

                  return (
                    <tr
                      key={task.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
                      onClick={() => onSelectTask(task)}
                    >
                      <td className="py-2 px-2 border-r border-slate-100 dark:border-slate-800 text-center" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={task.status}
                          onChange={(e) => onUpdateTaskStatus(task.id, e.target.value as WBSTask['status'])}
                          className={`w-28 text-[10px] font-bold px-2 py-1 rounded-lg cursor-pointer border-0 focus:outline-none ${st.bg}`}
                        >
                          <option value="pending">Programada</option>
                          <option value="in_progress">En Ejecución</option>
                          <option value="completed">Finalizada</option>
                          <option value="blocked">Detenida</option>
                        </select>
                      </td>
                      <td className="py-2 px-2 border-r border-slate-100 dark:border-slate-800 text-center">
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${pr.bg}`}>{pr.text}</span>
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 max-w-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#00668F] shrink-0 text-xs">{task.code}</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100 truncate group-hover:text-[#00668F]">
                            {task.name}
                          </span>
                          {task.autoIsCritical && (
                            <span className="text-[8px] font-bold px-1 bg-rose-100 text-rose-700 rounded shrink-0">
                              CRÍTICA
                            </span>
                          )}
                        </div>
                        {task.predecessors && task.predecessors.length > 0 && (
                          <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1 mt-0.5">
                            <GitBranch size={10} /> {task.dependencyType || 'FC'}: {task.predecessors.join(', ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-400 text-[11px] truncate max-w-[180px]">
                        {task.deliverable || defaultDeliverable}
                      </td>
                      <td className="py-2 px-2 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-[11px] text-slate-600">
                        {formatDateStr(task.computedStart)}
                      </td>
                      <td className="py-2 px-2 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-[11px] text-slate-600">
                        {formatDateStr(task.computedEnd)}
                      </td>
                      <td className="py-2 px-2 border-r border-slate-100 dark:border-slate-800 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                        {task.isMilestone ? '0 (Hito)' : task.computedDurationDays}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 text-center">
                        <div className="text-[10px] font-mono text-slate-600 mb-0.5">{task.progressPct}%</div>
                        <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 overflow-hidden">
                          <div className="bg-[#00668F] h-1.5 rounded-full" style={{ width: `${task.progressPct}%` }} />
                        </div>
                      </td>
                      <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 text-right font-mono text-[11px] text-slate-700">
                        {formatCOP(task.costEstimate || 0)}
                      </td>
                      <td className="py-2 px-2 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-[10px] text-slate-600">
                        <span className="font-bold text-slate-800 dark:text-slate-200">{task.plannedHours}h</span>
                        <span className="text-slate-400"> / {task.actualHours || 0}h</span>
                      </td>
                      <td className="py-2 px-1 border-r border-slate-100 dark:border-slate-800 text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onCreateSolpedFromTask(task)}
                            className="p-1 text-slate-400 hover:text-amber-600 rounded"
                            title="Solicitar Materiales (SOLPED)"
                          >
                            <ShoppingCart size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            className="p-1 text-slate-400 hover:text-[#00668F] rounded"
                            title="Editar actividad"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTask(task)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                            title="Eliminar actividad"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                      {timelineWeeks.map((week) =>
                        week.days.map((day) => {
                          const isWithin = day.dayIndex >= task.earlyStartDays && day.dayIndex < task.earlyFinishDays;
                          const isStartDay = day.dayIndex === task.earlyStartDays;
                          const isEndDay = day.dayIndex === task.earlyFinishDays - 1;
                          return (
                            <td
                              key={day.dayIndex}
                              className={`h-10 text-center relative p-0 border-0 ${
                                isWithin
                                  ? task.autoIsCritical
                                    ? 'bg-rose-500'
                                    : 'bg-emerald-500'
                                  : 'border-r border-slate-100 dark:border-slate-800'
                              } ${isStartDay ? 'rounded-l-lg' : ''} ${isEndDay ? 'rounded-r-lg' : ''}`}
                            >
                              {task.isMilestone && isStartDay ? (
                                <div className="w-3.5 h-3.5 rotate-45 bg-amber-500 border border-amber-600 mx-auto shadow-sm" />
                              ) : isWithin && isStartDay ? (
                                <span className="text-[9px] font-bold text-white font-mono">{task.progressPct}%</span>
                              ) : null}
                            </td>
                          );
                        })
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
