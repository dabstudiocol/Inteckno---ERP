import React from 'react';
import { Layers } from 'lucide-react';
import { DependencyType, WBSTask } from '../../../../../types';
import { CreatableSelect } from '../../../../../components/common/CreatableSelect';
import { SmartEmployeeSelect } from '../../../../../components/common/SmartEmployeeSelect';

export interface WbsTaskFormState {
  code: string;
  name: string;
  description: string;
  itemCode: string;
  competencyId: string;
  plannedHours: number;
  actualHours: number;
  progressPct: number;
  weight: number;
  startDate: string;
  endDate: string;
  durationDays: number;
  isMilestone: boolean;
  priority: 'alta' | 'media' | 'baja';
  deliverable: string;
  assignedToName: string;
  assignedResources: string;
  costEstimate: number;
  progressMethod: 'percent' | 'hours';
  dependencyType: DependencyType;
  lagDays: number;
  predecessorsStr: string;
}

interface WbsTaskModalProps {
  isOpen: boolean;
  projectCode: string;
  editingTask: WBSTask | null;
  tasks: WBSTask[];
  taskForm: WbsTaskFormState;
  setTaskForm: React.Dispatch<React.SetStateAction<WbsTaskFormState>>;
  hoursError: string | null;
  setHoursError: (err: string | null) => void;
  itemOptions: { id: string; name: string }[];
  customPrioridades: { id: string; label: string }[];
  customEntregables: string[];
  customRecursos: string[];
  onStartDateChange: (val: string) => void;
  onEndDateChange: (val: string) => void;
  onDurationChange: (val: number) => void;
  onHoursChange: (val: number) => void;
  onPredecessorChange: (val: string) => void;
  onDependencyTypeChange: (val: DependencyType) => void;
  onLagDaysChange: (val: number) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const WbsTaskModal: React.FC<WbsTaskModalProps> = ({
  isOpen,
  projectCode,
  editingTask,
  tasks,
  taskForm,
  setTaskForm,
  hoursError,
  setHoursError,
  itemOptions,
  customPrioridades,
  customEntregables,
  customRecursos,
  onStartDateChange,
  onEndDateChange,
  onDurationChange,
  onHoursChange,
  onPredecessorChange,
  onDependencyTypeChange,
  onLagDaysChange,
  onClose,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden my-auto">
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-50 dark:bg-blue-950/40 text-[#00668F] rounded-xl">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {editingTask ? 'Editar Actividad Técnica' : 'Nueva Actividad Técnica Inteckno'}
              </h3>
              <p className="text-[11px] text-slate-500">
                Centro de Costos: <span className="font-mono font-bold text-[#00668F]">{projectCode}</span>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 text-sm font-bold p-1 rounded-lg">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 text-xs">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="font-bold text-[#00668F] uppercase tracking-wider text-[10px] block">
              1. Identificación y Actividad Técnica
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Código WBS</label>
                <input
                  type="text"
                  required
                  placeholder="ej. 1.0, 1.1"
                  value={taskForm.code}
                  onChange={(e) => setTaskForm({ ...taskForm, code: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Nombre de la Actividad</label>
                <input
                  type="text"
                  required
                  placeholder="ej. Inspección magneto-inductiva de cable tractor"
                  value={taskForm.name}
                  onChange={(e) => setTaskForm({ ...taskForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">ITEM Contractual</label>
                <CreatableSelect
                  value={taskForm.itemCode ? itemOptions.find((o) => o.id === taskForm.itemCode)?.name || taskForm.itemCode : ''}
                  onChange={(val) => {
                    const code = val ? (val.includes(' — ') ? val.split(' — ')[0].trim() : val.trim()) : '';
                    setTaskForm({ ...taskForm, itemCode: code });
                  }}
                  options={itemOptions.map((o) => o.name)}
                  placeholder="Vincular ITEM..."
                  allowCustomText={true}
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Prioridad Técnica</label>
                <CreatableSelect
                  value={customPrioridades.find((p) => p.id === taskForm.priority)?.label || taskForm.priority}
                  onChange={(val) => {
                    const found = customPrioridades.find((p) => p.label === val || p.id === val);
                    setTaskForm({ ...taskForm, priority: (found ? found.id : val) as 'alta' | 'media' | 'baja' });
                  }}
                  options={customPrioridades.map((p) => p.label)}
                  placeholder="Prioridad..."
                  allowCustomText={false}
                />
              </div>
              <div>
                <CreatableSelect
                  label="Entregable Clave"
                  value={taskForm.deliverable}
                  onChange={(val) => setTaskForm({ ...taskForm, deliverable: val })}
                  options={customEntregables.map((ent) => ({ id: ent, name: ent }))}
                  moduleId="projects"
                  catalogKey="entregables"
                  placeholder="Entregable..."
                  allowCustomText={true}
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Alcance Detallado</label>
              <textarea
                rows={2}
                value={taskForm.description}
                onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                placeholder="Normas, puntos de amarre o requerimientos..."
                className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="font-bold text-[#00668F] uppercase tracking-wider text-[10px] block">
              2. Tiempos, Calendario y Programación
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Inicio Plan</label>
                <input type="date" required value={taskForm.startDate} onChange={(e) => onStartDateChange(e.target.value)} className="w-full px-2.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Fin Plan</label>
                <input type="date" required value={taskForm.endDate} min={taskForm.startDate} onChange={(e) => onEndDateChange(e.target.value)} className="w-full px-2.5 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Duración (Días)</label>
                <input type="number" min="1" disabled={taskForm.isMilestone} value={taskForm.isMilestone ? 0 : taskForm.durationDays || ''} placeholder="0" onChange={(e) => onDurationChange(Number(e.target.value) || 0)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg font-mono font-bold text-[#00668F]" />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Horas Planificadas</label>
                <input type="number" min="0" max={taskForm.durationDays * 24} disabled={taskForm.isMilestone} value={taskForm.isMilestone ? 0 : taskForm.plannedHours || ''} placeholder="0" onChange={(e) => onHoursChange(Number(e.target.value) || 0)} className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg font-mono" />
              </div>
            </div>
            {hoursError && <div className="p-2 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-700 font-medium">{hoursError}</div>}
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={taskForm.isMilestone}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setTaskForm({ ...taskForm, isMilestone: checked, durationDays: checked ? 0 : 5, plannedHours: checked ? 0 : 40 });
                  setHoursError(null);
                }}
                className="rounded text-amber-500 w-4 h-4"
              />
              <span>Hito de Control (duración 0 días)</span>
            </label>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="font-bold text-[#00668F] uppercase tracking-wider text-[10px] block">
              3. Precedencia y Dependencias CPM
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Predecesora</label>
                <CreatableSelect
                  value={(() => {
                    const code = taskForm.predecessorsStr.split(',')[0]?.trim();
                    if (!code) return '';
                    const found = tasks.find((t) => t.code === code);
                    return found ? `${found.code} - ${found.name}` : code;
                  })()}
                  onChange={(val) => onPredecessorChange(val ? val.split(' - ')[0]?.trim() || val : '')}
                  options={tasks.filter((t) => t.id !== editingTask?.id && t.code !== taskForm.code).map((t) => `${t.code} - ${t.name}`)}
                  placeholder="Sin predecesora..."
                  allowCustomText={false}
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Relación</label>
                <select
                  value={taskForm.dependencyType}
                  onChange={(e) => onDependencyTypeChange(e.target.value as DependencyType)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg text-xs"
                >
                  <option value="FC">Fin a Comienzo (FC)</option>
                  <option value="CC">Comienzo a Comienzo (CC)</option>
                  <option value="FF">Fin a Fin (FF)</option>
                  <option value="CF">Comienzo a Fin (CF)</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Días de Desfase (Lag)</label>
                <input
                  type="number"
                  value={taskForm.lagDays || ''}
                  onChange={(e) => onLagDaysChange(Number(e.target.value) || 0)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
            <span className="font-bold text-[#00668F] uppercase tracking-wider text-[10px] block">
              4. Recursos, Competencias y Avance
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <SmartEmployeeSelect
                  label="Responsable Técnico (RRHH / HSEQ)"
                  value={taskForm.assignedToName}
                  requiredCompetencyId={taskForm.competencyId}
                  isHeightTask={/altura|pilona|polea|cable|torre|montaje|izaj/i.test(`${taskForm.name} ${taskForm.description}`)}
                  showHourlyCostBadge={true}
                  onChange={(_id, empObj) => setTaskForm({ ...taskForm, assignedToName: empObj ? empObj.name : _id })}
                  placeholder="Seleccionar técnico..."
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Presupuesto Estimado COP</label>
                <input
                  type="number"
                  min="0"
                  value={taskForm.costEstimate || ''}
                  onChange={(e) => setTaskForm({ ...taskForm, costEstimate: Number(e.target.value) || 0 })}
                  placeholder="0"
                  className="w-full font-mono px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
            {editingTask && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Método de Avance</label>
                  <select
                    value={taskForm.progressMethod}
                    onChange={(e) => setTaskForm({ ...taskForm, progressMethod: e.target.value as 'percent' | 'hours' })}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg text-xs"
                  >
                    <option value="percent">Porcentaje Físico Directo</option>
                    <option value="hours">Basado en Horas (Timesheets)</option>
                  </select>
                </div>
                {taskForm.progressMethod === 'percent' && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Avance Físico (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={taskForm.progressPct || ''}
                        onChange={(e) => setTaskForm({ ...taskForm, progressPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                        placeholder="0"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg font-mono font-bold text-[#00668F]"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Peso (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={taskForm.weight || ''}
                        onChange={(e) => setTaskForm({ ...taskForm, weight: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                        placeholder="0"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 rounded-lg font-mono font-bold text-slate-800 dark:text-slate-100"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
            <CreatableSelect
              label="Recursos Técnicos / Equipos"
              value={taskForm.assignedResources}
              onChange={(val) => setTaskForm({ ...taskForm, assignedResources: val })}
              options={customRecursos.map((rec) => ({ id: rec, name: rec }))}
              moduleId="projects"
              catalogKey="recursos"
              placeholder="Seleccionar o escribir cuadrilla..."
              allowCustomText={true}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-100">
              Cancelar
            </button>
            <button type="submit" className="px-4 py-2 bg-[#00668F] hover:bg-[#005273] text-white rounded-xl font-bold shadow-xs">
              {editingTask ? 'Guardar Cambios' : 'Registrar Actividad'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
