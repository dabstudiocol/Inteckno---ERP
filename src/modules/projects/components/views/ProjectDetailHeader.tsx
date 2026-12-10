import React from 'react';
import {
  ArrowLeft,
  Edit,
  Info,
  FolderKanban,
  Settings,
  DollarSign,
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
  const rawStatus = String(selectedProject.status || (selectedProject as any).estado || '').toLowerCase();
  const statusLabel =
    rawStatus === 'active' || rawStatus === 'en_ejecucion' || rawStatus === 'ejecucion'
      ? 'En ejecución'
      : rawStatus === 'planificacion' || rawStatus === 'kickoff'
      ? 'Inicio (Kickoff)'
      : rawStatus === 'in_adjustments'
      ? 'En ajustes'
      : rawStatus === 'on_hold' || rawStatus === 'pausado'
      ? 'En pausa'
      : rawStatus === 'cancelled' || rawStatus === 'cancelado'
      ? 'Cancelado'
      : rawStatus === 'completed' || rawStatus === 'cerrado'
      ? 'Cerrado'
      : rawStatus === 'archived' || rawStatus === 'archivado'
      ? 'Archivado'
      : selectedProject.status || 'En ejecución';

  const plannedBudget =
    (selectedProject as any).presupuestoPlanificado ??
    (selectedProject as any).presupuesto ??
    (calculateProjectFinancials(selectedProject, projectTasks).plannedCostPV ||
      selectedProject.budgetPV ||
      0);

  return (
    <div className="space-y-4 w-full">
      {/* Tarjeta Cabecera del Proyecto Full-Width Flat-Translucent */}
      <div className="w-full bg-[#262930] p-5 rounded-2xl border-none space-y-4">
        
        {/* Fila Superior: Identificación + Acciones Principales y Presupuesto */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 w-full">
          
          {/* Identificación y Título */}
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack}
              className="p-2.5 rounded-xl bg-[#31353F] hover:bg-[#3B404C] text-[#F3F4F6] transition-colors cursor-pointer shrink-0 border-none"
              title="Volver al listado de proyectos"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#93C5FD] bg-[#31353F] px-2.5 py-0.5 rounded-full border-none">
                  {selectedProject.code}
                </span>

                {(!(selectedProject as any).items || (selectedProject as any).items.length === 0) && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#31353F] text-[#C4B5FD] border-none">
                    Matriz ID: MC-{selectedProject.code}
                  </span>
                )}

                {selectedProject.currency && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[rgba(16,185,129,0.16)] text-[#34D399] border-none">
                    {selectedProject.currency}
                  </span>
                )}

                {selectedProject.contractCode && (
                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[#31353F] text-[#9CA3AF] border-none">
                    Contrato: {selectedProject.contractCode}
                  </span>
                )}

                {selectedProject.quoteCode && (
                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[rgba(217,130,43,0.18)] text-[#E59838] border-none">
                    Cotización: {selectedProject.quoteCode}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-0.5">
                <h1 className="text-xl sm:text-2xl font-bold text-[#F3F4F6] whitespace-normal break-words leading-snug">
                  {selectedProject.name}
                </h1>

                <div className="w-48 shrink-0">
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
                    inputClassName="text-[11.5px] font-bold py-1.5 px-3 rounded-full border-none bg-[#31353F] text-[#F3F4F6]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bloque Presupuesto y Botones de Acción */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            <div className="text-right px-3 py-1.5 rounded-xl bg-[#31353F] border-none">
              <span className="text-[10px] text-[#6E7480] block uppercase font-bold tracking-wider">Presupuesto Planificado</span>
              <span className="text-sm sm:text-base font-bold text-[#F3F4F6] tabular-nums">
                {formatCOP(plannedBudget)}
              </span>
            </div>

            <button
              type="button"
              onClick={onEditProject}
              className="px-3 py-2 rounded-xl bg-[#31353F] hover:bg-[#3B404C] text-[#F3F4F6] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
            >
              <Edit className="w-4 h-4 text-[#9CA3AF]" />
              <span>Editar Proyecto</span>
            </button>
            <button
              type="button"
              onClick={onOpenDetail}
              className="px-3 py-2 rounded-xl bg-[#31353F] hover:bg-[#3B404C] text-[#F3F4F6] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
            >
              <Info className="w-4 h-4 text-[#93C5FD]" />
              <span>Ficha Detalle</span>
            </button>
            <button
              type="button"
              onClick={onOpenTemplates}
              className="px-3 py-2 rounded-xl bg-[#31353F] hover:bg-[#3B404C] text-[#F3F4F6] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
            >
              <FolderKanban className="w-4 h-4 text-[#93C5FD]" />
              <span>Plantillas WBS</span>
            </button>
            <button
              type="button"
              onClick={onOpenConfig}
              className="p-2 rounded-xl bg-[#31353F] hover:bg-[#3B404C] text-[#9CA3AF] hover:text-[#F3F4F6] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
              title="Configuración de Módulo"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenHistoricalCost}
              className="px-3 py-2 rounded-xl bg-[#D9822B] hover:bg-[#E59838] text-white flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none shadow-none"
            >
              <DollarSign className="w-4 h-4" />
              <span>Saldo Histórico</span>
            </button>
            <button
              type="button"
              onClick={onDeleteProject}
              className="p-2 rounded-xl bg-[rgba(239,68,68,0.16)] hover:bg-[rgba(239,68,68,0.25)] text-[#F87171] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
              title="Archivar Proyecto"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Fila Inferior de Metadatos en Grid de 5 Columnas Iguales */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-none">
          <div className="bg-[#31353F] p-2.5 rounded-xl border-none">
            <span className="text-[10px] font-bold text-[#6E7480] uppercase tracking-wider block">Cliente</span>
            <p className="text-xs font-bold text-[#F3F4F6] truncate mt-0.5">{(selectedProject as any).clienteNombre || selectedProject.clientName || 'Sin registrar'}</p>
          </div>
          <div className="bg-[#31353F] p-2.5 rounded-xl border-none">
            <span className="text-[10px] font-bold text-[#6E7480] uppercase tracking-wider block">Ubicación</span>
            <p className="text-xs font-bold text-[#F3F4F6] truncate mt-0.5">{selectedProject.location || 'Colombia'}</p>
          </div>
          <div className="bg-[#31353F] p-2.5 rounded-xl border-none">
            <span className="text-[10px] font-bold text-[#6E7480] uppercase tracking-wider block">Categoría</span>
            <p className="text-xs font-bold text-[#F3F4F6] truncate mt-0.5">{projectCategory || 'General'}</p>
          </div>
          <div className="bg-[#31353F] p-2.5 rounded-xl border-none">
            <span className="text-[10px] font-bold text-[#6E7480] uppercase tracking-wider block">Servicio</span>
            <p className="text-xs font-bold text-[#F3F4F6] truncate mt-0.5">{selectedProject.serviceId || selectedProject.serviceType || 'STC Especializado'}</p>
          </div>
          <div className="bg-[#31353F] p-2.5 rounded-xl border-none col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold text-[#6E7480] uppercase tracking-wider block">Líder</span>
            <p className="text-xs font-bold text-[#F3F4F6] truncate mt-0.5">{(selectedProject as any).responsableNombre || (selectedProject as any).leader || selectedProject.supervisorName || 'Sin asignar'}</p>
          </div>
        </div>

      </div>

      {/* Bitácora y Comentarios en Todo el Ancho */}
      <div className="w-full">
        <EntityCommentsPanel
          entityType="project"
          entityId={selectedProject.id}
          title="Bitácora y Comentarios del Proyecto"
        />
      </div>
    </div>
  );
};
