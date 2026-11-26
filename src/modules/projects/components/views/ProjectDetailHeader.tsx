import React from 'react';
import {
  ArrowLeft,
  DollarSign,
  Edit,
  FolderKanban,
  Info,
  Settings,
  Trash2,
} from 'lucide-react';
import { Project, WBSTask } from '../../../../types';
import { formatCOP } from '../../../../core/services/trmService';
import { calculateProjectFinancials } from '../../../../core/services/projectFinancialEngine';
import { CreatableSelect } from '../../../../components/common/CreatableSelect';
import { EntityCommentsPanel } from '../../../../components/common/EntityCommentsPanel';

interface ProjectDetailHeaderProps {
  selectedProject: Project;
  projectCategory: string;
  projectTasks: WBSTask[];
  getStatusBadge: (status: string) => { color: string; label?: string };
  onBack: () => void;
  onUpdateProject: (updates: Partial<Project>) => void;
  onEditProject: () => void;
  onOpenDetail: () => void;
  onOpenTemplates: () => void;
  onOpenConfig: () => void;
  onOpenHistoricalCost: () => void;
  onDeleteProject: () => void;
}

export const ProjectDetailHeader: React.FC<ProjectDetailHeaderProps> = ({
  selectedProject,
  projectCategory,
  projectTasks,
  getStatusBadge,
  onBack,
  onUpdateProject,
  onEditProject,
  onOpenDetail,
  onOpenTemplates,
  onOpenConfig,
  onOpenHistoricalCost,
  onDeleteProject,
}) => {
  const statusLabel =
    selectedProject.status === 'active'
      ? 'En ejecución'
      : selectedProject.status === 'in_adjustments'
      ? 'En ajustes'
      : selectedProject.status === 'on_hold'
      ? 'En espera (En pausa)'
      : selectedProject.status === 'cancelled'
      ? 'Cancelado'
      : selectedProject.status === 'completed'
      ? 'Cerrado / Finalizado'
      : selectedProject.status === 'archived'
      ? 'Archivado'
      : selectedProject.status;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer shrink-0"
            title="Volver al listado de proyectos"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-bold text-[#00668F] bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 rounded">
                {selectedProject.code}
              </span>
              {(!(selectedProject as any).items || (selectedProject as any).items.length === 0) && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Matriz ID: MC-{selectedProject.code}
                </span>
              )}
              {selectedProject.currency && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  {selectedProject.currency}
                </span>
              )}
              {selectedProject.contractCode && (
                <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                  Contrato: {selectedProject.contractCode}
                </span>
              )}
              {selectedProject.quoteCode && (
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-50 text-amber-800">
                  Cotización: {selectedProject.quoteCode}
                </span>
              )}
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                {selectedProject.name}
              </h1>
              <div className="w-44">
                <CreatableSelect
                  value={statusLabel}
                  onChange={(val) => {
                    if (val === 'En ejecución') onUpdateProject({ status: 'active' });
                    else if (val === 'En ajustes') onUpdateProject({ status: 'in_adjustments' });
                    else if (val === 'En espera (En pausa)') onUpdateProject({ status: 'on_hold' });
                    else if (val === 'Cancelado') onUpdateProject({ status: 'cancelled' });
                    else if (val === 'Cerrado / Finalizado') onUpdateProject({ status: 'completed' });
                    else if (val === 'Archivado') onUpdateProject({ status: 'archived' });
                  }}
                  options={[
                    'En ejecución',
                    'En ajustes',
                    'En espera (En pausa)',
                    'Cancelado',
                    'Cerrado / Finalizado',
                    'Archivado',
                  ]}
                  placeholder="Estado..."
                  allowCustomText={false}
                  inputClassName={`text-[11px] font-semibold py-1 px-2.5 rounded-full border ${getStatusBadge(selectedProject.status).color}`}
                />
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>Cliente: <strong className="text-slate-700 dark:text-slate-300">{selectedProject.clientName}</strong></span>
              {selectedProject.location && <span>• Ubicación: <strong className="text-slate-700 dark:text-slate-300">{selectedProject.location}</strong></span>}
              <span>• Categoría: <strong className="text-slate-700 dark:text-slate-300">{projectCategory}</strong></span>
              <span>• Servicio: <strong className="text-slate-700 dark:text-slate-300">{selectedProject.serviceId || selectedProject.serviceType}</strong></span>
              <span>• Líder: <strong className="text-slate-700 dark:text-slate-300">{selectedProject.supervisorName || 'Sin asignar'}</strong></span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="text-right hidden sm:block mr-1">
            <span className="text-[10px] text-slate-400 block uppercase font-medium">Presupuesto Planificado</span>
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {formatCOP(
                calculateProjectFinancials(selectedProject, projectTasks).plannedCostPV ||
                  selectedProject.budgetPV ||
                  0
              )}
            </span>
          </div>

          <button type="button" onClick={onEditProject} className="p-2 rounded-lg border border-[#00668F]/30 bg-blue-50/50 hover:bg-blue-100/60 text-[#00668F] flex items-center gap-1.5 text-xs font-semibold">
            <Edit className="w-4 h-4" />
            <span className="hidden md:inline">Editar Proyecto</span>
          </button>
          <button type="button" onClick={onOpenDetail} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center gap-1.5 text-xs font-semibold">
            <Info className="w-4 h-4 text-[#00668F]" />
            <span className="hidden md:inline">Ficha Detalle</span>
          </button>
          <button type="button" onClick={onOpenTemplates} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
            <FolderKanban className="w-4 h-4 text-[#00668F]" />
            <span className="hidden lg:inline">Plantillas WBS</span>
          </button>
          <button type="button" onClick={onOpenConfig} className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 flex items-center gap-1.5 text-xs font-semibold">
            <Settings className="w-4 h-4 text-slate-500" />
            <span className="hidden lg:inline">Configuración</span>
          </button>
          <button type="button" onClick={onOpenHistoricalCost} className="p-2 rounded-lg border border-amber-200 hover:bg-amber-50 text-amber-700 flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
            <DollarSign className="w-4 h-4" />
            <span className="hidden md:inline">Saldo Histórico</span>
          </button>
          <button type="button" onClick={onDeleteProject} className="p-2 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 flex items-center gap-1.5 text-xs font-semibold">
            <Trash2 className="w-4 h-4" />
            <span className="hidden md:inline">Archivar</span>
          </button>
        </div>
      </div>

      <EntityCommentsPanel
        entityType="project"
        entityId={selectedProject.id}
        title="Bitácora y Comentarios del Proyecto"
      />
    </div>
  );
};
