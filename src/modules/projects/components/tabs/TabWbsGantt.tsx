import React, { useMemo, useState } from 'react';
import { Calendar, FolderKanban, Layers, Plus, Sparkles } from 'lucide-react';
import { DependencyType, Project, User, WBSTask } from '../../../../types';
import { useErp } from '../../../../core/storage/erpStore';
import { useModuleCatalog } from '../../../../core/services/moduleConfigService';
import { formatCOP } from '../../../../core/services/trmService';
import {
  CalculatedTask,
  addDays,
  calculateDaysDiff,
  calculateWbsCpm,
  formatDateStr,
  parseISODateSafe,
} from '../../../../core/services/wbsCpmEngine';
import { UniversalModuleConfigModal } from '../../../../components/common/UniversalModuleConfigModal';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import { DetailModal } from '../../../../components/common/DetailModal';
import { TemplateManagerModal } from '../../../../components/common/TemplateManagerModal';
import { INTECKNO_WBS_TEMPLATES_5_FAMILIAS } from '../../../../core/config/intecknoDomainCatalog';
import { WbsTaskListTable } from './wbs/WbsTaskListTable';
import { WbsGanttTimeline } from './wbs/WbsGanttTimeline';
import { WbsTaskFormState, WbsTaskModal } from './wbs/WbsTaskModal';

export type { CalculatedTask };

interface TabWbsGanttProps {
  project: Project;
  tasks: WBSTask[];
  erpUsers?: User[];
  onAddTask: (task: Omit<WBSTask, 'id' | 'actualHours'> & { actualHours?: number }) => void;
  onUpdateTask: (taskId: string, updates: Partial<WBSTask>) => void;
  onDeleteTask: (taskId: string) => void;
}

const DEFAULT_ENTREGABLES = ['Informe Técnico de Inspección END', 'Acta de Recibo de Obra', 'Certificado MRT'];
const DEFAULT_RECURSOS = ['Cuadrilla Especializada STC', 'Equipo MRT Intron', 'Grúa Telescópica'];
const DEFAULT_PRIORIDADES = [
  { id: 'alta', label: 'Alta' },
  { id: 'media', label: 'Media' },
  { id: 'baja', label: 'Baja' },
];

export const TabWbsGantt: React.FC<TabWbsGanttProps> = ({
  project,
  tasks,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
}) => {
  const { timesheets = [], navigateWithContext } = useErp();
  const [viewMode, setViewMode] = useState<'gantt' | 'arbol'>('gantt');
  const [isTemplateDropdownOpen, setIsTemplateDropdownOpen] = useState(false);
  const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState(false);
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<WBSTask | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<WBSTask | null>(null);
  const [selectedTaskDetail, setSelectedTaskDetail] = useState<CalculatedTask | null>(null);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [hoursError, setHoursError] = useState<string | null>(null);

  const rawEntregables = useModuleCatalog('projects', 'entregables');
  const rawRecursos = useModuleCatalog('projects', 'recursos');
  const rawPrioridades = useModuleCatalog('projects', 'prioridades');

  const customEntregables = useMemo(
    () => (rawEntregables.length > 0 ? rawEntregables.map((i) => i.name) : DEFAULT_ENTREGABLES),
    [rawEntregables]
  );
  const customRecursos = useMemo(
    () => (rawRecursos.length > 0 ? rawRecursos.map((i) => i.name) : DEFAULT_RECURSOS),
    [rawRecursos]
  );
  const customPrioridades = useMemo(
    () => (rawPrioridades.length > 0 ? rawPrioridades.map((i) => ({ id: i.id, label: i.name })) : DEFAULT_PRIORIDADES),
    [rawPrioridades]
  );

  const projStartDate = useMemo(() => parseISODateSafe(project.startDate), [project.startDate]);

  const cpmResult = useMemo(
    () => calculateWbsCpm(tasks, projStartDate, timesheets),
    [tasks, projStartDate, timesheets]
  );
  const { tasksWithCpm: calculatedTasks, cycleDetected, cycleTaskCodes } = cpmResult;

  const timelineWeeks = useMemo(() => {
    let maxDays = 21;
    calculatedTasks.forEach((t) => {
      maxDays = Math.max(maxDays, t.earlyFinishDays + 2);
    });
    const totalWeeks = Math.max(3, Math.ceil(maxDays / 7));
    const weeks: { weekNum: number; days: { dateStr: string; dayLabel: string; dayIndex: number }[] }[] = [];
    for (let w = 0; w < totalWeeks; w++) {
      const days = [];
      for (let d = 0; d < 7; d++) {
        const dayIdx = w * 7 + d;
        const currentD = addDays(projStartDate, dayIdx);
        days.push({
          dateStr: formatDateStr(currentD),
          dayLabel: `${currentD.getDate()}/${currentD.getMonth() + 1}`,
          dayIndex: dayIdx,
        });
      }
      weeks.push({ weekNum: w + 1, days });
    }
    return { weeks, totalDays: totalWeeks * 7 };
  }, [calculatedTasks, projStartDate]);

  const itemOptions = useMemo(() => {
    const list: { id: string; name: string }[] = [];
    const added = new Set<string>();
    (project.projectItems || []).forEach((it) => {
      if (it.code && !added.has(it.code)) {
        added.add(it.code);
        list.push({ id: it.code, name: `${it.code} — ${it.name}` });
      }
    });
    return list;
  }, [project.projectItems]);

  const emptyTaskForm = (): WbsTaskFormState => {
    const start = project.startDate || formatDateStr(new Date());
    const end = formatDateStr(addDays(parseISODateSafe(start), 5));
    return {
      code: `${tasks.length + 1}.0`,
      name: '',
      description: '',
      itemCode: '',
      competencyId: '',
      plannedHours: 0,
      actualHours: 0,
      progressPct: 0,
      weight: 0,
      startDate: start,
      endDate: end,
      durationDays: 5,
      isMilestone: false,
      priority: 'alta',
      deliverable: '',
      assignedToName: '',
      assignedResources: '',
      costEstimate: 0,
      progressMethod: 'percent',
      dependencyType: 'FC',
      lagDays: 0,
      predecessorsStr: '',
    };
  };

  const [taskForm, setTaskForm] = useState<WbsTaskFormState>(emptyTaskForm);

  const openNewTaskModal = () => {
    setEditingTask(null);
    setTaskForm(emptyTaskForm());
    setHoursError(null);
    setIsNewTaskModalOpen(true);
  };

  const openEditTaskModal = (task: WBSTask) => {
    setEditingTask(task);
    setTaskForm({
      code: task.code,
      name: task.name,
      description: task.description || '',
      itemCode: task.itemCode || '',
      competencyId: task.competencyId || '',
      plannedHours: task.plannedHours || 0,
      actualHours: task.actualHours || 0,
      progressPct: task.progressPct || 0,
      weight: Number((task as any).weight) || 0,
      startDate: task.startDate || project.startDate || formatDateStr(new Date()),
      endDate: task.endDate || formatDateStr(addDays(parseISODateSafe(task.startDate), task.durationDays || 1)),
      durationDays: task.durationDays || 1,
      isMilestone: Boolean(task.isMilestone),
      priority: task.priority || 'alta',
      deliverable: task.deliverable || '',
      assignedToName: task.assignedToName || '',
      assignedResources: task.assignedResources?.join(', ') || '',
      costEstimate: task.costEstimate || 0,
      progressMethod: task.progressMethod || 'percent',
      dependencyType: task.dependencyType || 'FC',
      lagDays: task.lagDays || 0,
      predecessorsStr: task.predecessors?.join(', ') || '',
    });
    setHoursError(null);
    setIsNewTaskModalOpen(true);
  };

  const addDaysSafe = (dateStr: string, days: number) => formatDateStr(addDays(parseISODateSafe(dateStr), days));

  const syncDatesFromPred = (predCode: string, relType: DependencyType, lag: number, dur: number) => {
    const predTask = tasks.find((t) => t.code === predCode.trim());
    if (!predTask) return null;
    const pStart = predTask.startDate || project.startDate || formatDateStr(new Date());
    const pEnd = predTask.endDate || addDaysSafe(pStart, predTask.durationDays || 1);
    const validDur = dur > 0 ? dur : 1;
    if (relType === 'FC') {
      const s = addDaysSafe(pEnd, lag);
      return { newStart: s, newEnd: addDaysSafe(s, validDur) };
    }
    if (relType === 'CC') {
      const s = addDaysSafe(pStart, lag);
      return { newStart: s, newEnd: addDaysSafe(s, validDur) };
    }
    const e = addDaysSafe(relType === 'FF' ? pEnd : pStart, lag);
    return { newStart: addDaysSafe(e, -validDur), newEnd: e };
  };

  const handleSaveTaskForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskForm.name.trim()) return;
    if (taskForm.durationDays > 0 && taskForm.plannedHours > taskForm.durationDays * 24) {
      setHoursError(`En ${taskForm.durationDays} días no pueden programarse más de ${taskForm.durationDays * 24} horas.`);
      return;
    }

    const preds = taskForm.predecessorsStr
      ? taskForm.predecessorsStr.split(',').map((p) => p.trim()).filter(Boolean)
      : [];
    const predecessorLinks = preds.map((taskCode) => ({
      taskCode,
      type: taskForm.dependencyType,
      lagDays: Number(taskForm.lagDays) || 0,
    }));

    const actualHours = editingTask ? editingTask.actualHours || 0 : taskForm.actualHours || 0;
    const progressPct =
      taskForm.progressMethod === 'hours'
        ? Math.min(100, Math.round((actualHours / (Number(taskForm.plannedHours) || 1)) * 100))
        : Number(taskForm.progressPct) || 0;

    let status: WBSTask['status'] = editingTask ? editingTask.status : 'pending';
    if (progressPct >= 100) status = 'completed';
    else if (progressPct > 0 && status === 'pending') status = 'in_progress';

    const payload: Omit<WBSTask, 'id'> = {
      projectId: project.id,
      code: taskForm.code.trim(),
      name: taskForm.name.trim(),
      description: taskForm.description.trim(),
      itemCode: taskForm.itemCode ? taskForm.itemCode.trim().toUpperCase() : undefined,
      competencyId: taskForm.competencyId || undefined,
      plannedHours: Number(taskForm.plannedHours) || 8,
      durationDays: taskForm.isMilestone ? 0 : Number(taskForm.durationDays) || 1,
      isMilestone: taskForm.isMilestone,
      priority: taskForm.priority,
      deliverable: taskForm.deliverable,
      startDate: taskForm.startDate,
      endDate: taskForm.endDate,
      assignedToName: taskForm.assignedToName.trim() || 'Equipo de Ingeniería STC',
      assignedResources: taskForm.assignedResources
        ? taskForm.assignedResources.split(',').map((r) => r.trim()).filter(Boolean)
        : [customRecursos[0] || DEFAULT_RECURSOS[0]],
      costEstimate: Number(taskForm.costEstimate) || 0,
      costCenter: project.code,
      progressMethod: taskForm.progressMethod,
      dependencyType: taskForm.dependencyType,
      lagDays: Number(taskForm.lagDays) || 0,
      predecessors: preds,
      predecessorLinks,
      actualHours,
      progressPct,
      weight: Number(taskForm.weight) || 0,
      isCriticalPath: editingTask ? editingTask.isCriticalPath : false,
      status,
    };

    if (editingTask) onUpdateTask(editingTask.id, payload);
    else onAddTask(payload);

    setIsNewTaskModalOpen(false);
    setEditingTask(null);
  };

  const handleApplyOfficialTemplate = (templateId: string) => {
    const tpl = INTECKNO_WBS_TEMPLATES_5_FAMILIAS.find((t) => t.id === templateId);
    if (!tpl) return;
    tpl.tasks.forEach((item) => {
      onAddTask({
        projectId: project.id,
        code: item.code,
        name: item.name,
        plannedHours: item.plannedHours,
        actualHours: 0,
        progressPct: 0,
        isCriticalPath: item.isCriticalPath,
        predecessors: item.predecessors,
        status: 'pending',
        priority: item.isCriticalPath ? 'alta' : 'media',
        deliverable: item.deliverable,
        assignedToName: item.assignedRole || 'Equipo de Ingeniería STC',
        durationDays: Math.max(1, Math.round(item.plannedHours / 8)),
        dependencyType: 'FC',
        lagDays: 0,
      });
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode('gantt')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'gantt' ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Calendar size={14} />
            <span>Matriz Gantt ({tasks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('arbol')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              viewMode === 'arbol' ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-slate-700'
            }`}
          >
            <Layers size={14} />
            <span>Estructura de Actividades</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsTemplateDropdownOpen(!isTemplateDropdownOpen)}
              className="px-3 py-1.5 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[#00668F] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles size={14} />
              <span>Plantillas Oficiales Inteckno</span>
            </button>
            {isTemplateDropdownOpen && (
              <div className="absolute right-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-2xl z-50 p-2 space-y-1">
                {INTECKNO_WBS_TEMPLATES_5_FAMILIAS.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      handleApplyOfficialTemplate(tpl.id);
                      setIsTemplateDropdownOpen(false);
                    }}
                    className="w-full text-left p-2 rounded-xl hover:bg-sky-50 text-xs"
                  >
                    <div className="font-bold text-slate-800">{tpl.title}</div>
                    <div className="text-[10px] text-slate-500">{tpl.tasks.length} Actividades</div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsTemplateManagerOpen(true)}
            className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FolderKanban size={14} className="text-[#00668F]" />
            <span>Gestionar Plantillas</span>
          </button>

          <button
            type="button"
            onClick={openNewTaskModal}
            className="px-3.5 py-1.5 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Nueva Actividad</span>
          </button>
        </div>
      </div>

      {viewMode === 'gantt' ? (
        <WbsGanttTimeline
          project={project}
          calculatedTasks={calculatedTasks}
          timelineWeeks={timelineWeeks.weeks}
          cycleDetected={cycleDetected}
          cycleTaskCodes={cycleTaskCodes}
          defaultDeliverable={customEntregables[0]}
          onSelectTask={setSelectedTaskDetail}
          onUpdateTaskStatus={(id, status) => onUpdateTask(id, { status })}
          onEditTask={openEditTaskModal}
          onDeleteTask={setTaskToDelete}
          onCreateSolpedFromTask={(task) =>
            navigateWithContext('requisiciones', 'create_requisition', {
              projectId: project.id,
              projectCode: project.code,
              itemCode: task.itemCode,
              description: `Materiales para actividad WBS ${task.code}: ${task.name}`,
            })
          }
        />
      ) : (
        <WbsTaskListTable
          calculatedTasks={calculatedTasks}
          cycleDetected={cycleDetected}
          cycleTaskCodes={cycleTaskCodes}
          onSelectTask={setSelectedTaskDetail}
          onEditTask={openEditTaskModal}
          onDeleteTask={setTaskToDelete}
        />
      )}

      <WbsTaskModal
        isOpen={isNewTaskModalOpen}
        projectCode={project.code}
        editingTask={editingTask}
        tasks={tasks}
        taskForm={taskForm}
        setTaskForm={setTaskForm}
        hoursError={hoursError}
        setHoursError={setHoursError}
        itemOptions={itemOptions}
        customPrioridades={customPrioridades}
        customEntregables={customEntregables}
        customRecursos={customRecursos}
        onStartDateChange={(val) => {
          const days = calculateDaysDiff(val, taskForm.endDate);
          setTaskForm({ ...taskForm, startDate: val, durationDays: days });
        }}
        onEndDateChange={(val) => {
          const days = calculateDaysDiff(taskForm.startDate, val);
          setTaskForm({ ...taskForm, endDate: val, durationDays: days });
        }}
        onDurationChange={(days) => {
          const valid = Math.max(1, days);
          setTaskForm({ ...taskForm, durationDays: valid, endDate: addDaysSafe(taskForm.startDate, valid) });
        }}
        onHoursChange={(hours) => {
          setTaskForm({ ...taskForm, plannedHours: hours });
          if (taskForm.durationDays > 0 && hours > taskForm.durationDays * 24) {
            setHoursError(`Máximo ${taskForm.durationDays * 24}h en ${taskForm.durationDays} días.`);
          } else {
            setHoursError(null);
          }
        }}
        onPredecessorChange={(code) => {
          const synced = code ? syncDatesFromPred(code, taskForm.dependencyType, taskForm.lagDays, taskForm.durationDays) : null;
          setTaskForm({
            ...taskForm,
            predecessorsStr: code,
            ...(synced ? { startDate: synced.newStart, endDate: synced.newEnd } : {}),
          });
        }}
        onDependencyTypeChange={(rel) => {
          const code = taskForm.predecessorsStr.split(',')[0]?.trim();
          const synced = code ? syncDatesFromPred(code, rel, taskForm.lagDays, taskForm.durationDays) : null;
          setTaskForm({
            ...taskForm,
            dependencyType: rel,
            ...(synced ? { startDate: synced.newStart, endDate: synced.newEnd } : {}),
          });
        }}
        onLagDaysChange={(lag) => {
          const code = taskForm.predecessorsStr.split(',')[0]?.trim();
          const synced = code ? syncDatesFromPred(code, taskForm.dependencyType, lag, taskForm.durationDays) : null;
          setTaskForm({
            ...taskForm,
            lagDays: lag,
            ...(synced ? { startDate: synced.newStart, endDate: synced.newEnd } : {}),
          });
        }}
        onClose={() => setIsNewTaskModalOpen(false)}
        onSubmit={handleSaveTaskForm}
      />

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="proyectos"
        moduleTitle="Configuración del Módulo de Proyectos"
      />

      <ConfirmDeleteModal
        isOpen={Boolean(taskToDelete)}
        title="¿Eliminar Actividad del Plan?"
        itemName={taskToDelete ? `${taskToDelete.code} - ${taskToDelete.name}` : ''}
        description="Esta acción eliminará el paquete de trabajo del cronograma técnico. Escribe BORRAR para confirmar:"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Actividad"
        onConfirm={() => {
          if (taskToDelete) {
            onDeleteTask(taskToDelete.id);
            setTaskToDelete(null);
          }
        }}
        onCancel={() => setTaskToDelete(null)}
      />

      <DetailModal
        isOpen={Boolean(selectedTaskDetail)}
        title={selectedTaskDetail?.name || 'Ficha de Actividad Técnica'}
        subtitle={selectedTaskDetail ? `Código: ${selectedTaskDetail.code} | Proyecto: ${project.name}` : ''}
        badge={
          selectedTaskDetail
            ? {
                label: selectedTaskDetail.autoIsCritical ? 'Ruta Crítica' : 'En Ejecución',
                color: selectedTaskDetail.autoIsCritical ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-blue-50 text-blue-700 border-blue-200',
              }
            : undefined
        }
        onClose={() => setSelectedTaskDetail(null)}
        fields={
          selectedTaskDetail
            ? [
                { label: 'Código', value: selectedTaskDetail.code, isMono: true },
                { label: 'Ruta Crítica', value: selectedTaskDetail.autoIsCritical ? 'SÍ (Holgura = 0d)' : `Holgura: ${selectedTaskDetail.totalFloatDays}d` },
                { label: 'Inicio Calculado', value: formatDateStr(selectedTaskDetail.computedStart), isMono: true },
                { label: 'Fin Calculado', value: formatDateStr(selectedTaskDetail.computedEnd), isMono: true },
                { label: 'Horas (Plan / Real)', value: `${selectedTaskDetail.plannedHours}h / ${selectedTaskDetail.actualHours || 0}h`, isMono: true },
                { label: 'Presupuesto Estimado', value: formatCOP(selectedTaskDetail.costEstimate || 0), isMono: true },
              ]
            : []
        }
      />

      <TemplateManagerModal
        isOpen={isTemplateManagerOpen}
        onClose={() => setIsTemplateManagerOpen(false)}
        activeProjectName={`${project.code} - ${project.name}`}
        onApplyTemplate={(tpl) => {
          tpl.tasks.forEach((item) => {
            onAddTask({
              projectId: project.id,
              code: item.code,
              name: item.name,
              plannedHours: item.plannedHours,
              actualHours: 0,
              progressPct: 0,
              isCriticalPath: item.isCriticalPath,
              predecessors: item.predecessors,
              status: 'pending',
              priority: item.isCriticalPath ? 'alta' : 'media',
              deliverable: item.deliverable,
              assignedToName: item.assignedRole || 'Equipo de Ingeniería STC',
              durationDays: Math.max(1, Math.round(item.plannedHours / 8)),
              dependencyType: 'FC',
              lagDays: 0,
            });
          });
        }}
      />
    </div>
  );
};
