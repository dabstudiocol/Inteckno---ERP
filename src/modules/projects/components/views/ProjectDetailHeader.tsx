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

  const plannedBudget =
    calculateProjectFinancials(selectedProject, projectTasks).plannedCostPV ||
    selectedProject.budgetPV ||
    0;

  return (
    <div className="space-y-4 w-full">
      {/* Tarjeta Cabecera del Proyecto Full-Width Flat-Translucent */}
      <div className="w-full bg-[rgba(15,23,42,0.08)] p-5 rounded-2xl border-none space-y-4">
        
        {/* Fila Superior: Identificación + Acciones Principales y Presupuesto */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 w-full">
          
          {/* Identificación y Título */}
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={onBack}
              className="p-2.5 rounded-xl bg-[rgba(15,23,42,0.08)] hover:bg-[rgba(15,23,42,0.14)] text-[#0F172A] transition-colors cursor-pointer shrink-0 border-none"
              title="Volver al listado de proyectos"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-[#1D4ED8] bg-[rgba(37,99,235,0.14)] px-2.5 py-0.5 rounded-full border-none">
                  {selectedProject.code}
                </span>

                {(!(selectedProject as any).items || (selectedProject as any).items.length === 0) && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[rgba(124,58,237,0.14)] text-[#5B21B6] border-none">
                    Matriz ID: MC-{selectedProject.code}
                  </span>
                )}

                {selectedProject.currency && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[rgba(5,150,105,0.14)] text-[#065F46] border-none">
                    {selectedProject.currency}
                  </span>
                )}

                {selectedProject.contractCode && (
                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[rgba(15,23,42,0.08)] text-[#475569] border-none">
                    Contrato: {selectedProject.contractCode}
                  </span>
                )}

                {selectedProject.quoteCode && (
                  <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-[rgba(217,119,6,0.14)] text-[#92400E] border-none">
                    Cotización: {selectedProject.quoteCode}
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-0.5">
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] whitespace-normal break-words leading-snug">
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
                    inputClassName="text-[11.5px] font-bold py-1.5 px-3 rounded-full border-none bg-[rgba(37,99,235,0.16)] text-[#1E3A8A]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bloque Presupuesto y Botones de Acción */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            <div className="text-right px-3 py-1.5 rounded-xl bg-[rgba(15,23,42,0.06)] border-none">
              <span className="text-[10px] text-[#64748B] block uppercase font-bold tracking-wider">Presupuesto Planificado</span>
              <span className="text-sm sm:text-base font-bold text-[#0F172A] tabular-nums">
                {formatCOP(plannedBudget)}
              </span>
            </div>

            <button
              type="button"
              onClick={onEditProject}
              className="px-3 py-2 rounded-xl bg-[rgba(37,99,235,0.14)] hover:bg-[rgba(37,99,235,0.22)] text-[#1E3A8A] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
            >
              <Edit className="w-4 h-4" />
              <span>Editar Proyecto</span>
            </button>
            <button
              type="button"
              onClick={onOpenDetail}
              className="px-3 py-2 rounded-xl bg-[rgba(15,23,42,0.08)] hover:bg-[rgba(15,23,42,0.14)] text-[#0F172A] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
            >
              <Info className="w-4 h-4 text-[#2563EB]" />
              <span>Ficha Detalle</span>
            </button>
            <button
              type="button"
              onClick={onOpenTemplates}
              className="px-3 py-2 rounded-xl bg-[rgba(15,23,42,0.08)] hover:bg-[rgba(15,23,42,0.14)] text-[#0F172A] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
            >
              <FolderKanban className="w-4 h-4 text-[#2563EB]" />
              <span>Plantillas WBS</span>
            </button>
            <button
              type="button"
              onClick={onOpenConfig}
              className="p-2 rounded-xl bg-[rgba(15,23,42,0.08)] hover:bg-[rgba(15,23,42,0.14)] text-[#475569] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
              title="Configuración de Módulo"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenHistoricalCost}
              className="px-3 py-2 rounded-xl bg-[rgba(217,119,6,0.14)] hover:bg-[rgba(217,119,6,0.22)] text-[#92400E] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
            >
              <DollarSign className="w-4 h-4" />
              <span>Saldo Histórico</span>
            </button>
            <button
              type="button"
              onClick={onDeleteProject}
              className="p-2 rounded-xl bg-[rgba(220,38,38,0.12)] hover:bg-[rgba(220,38,38,0.20)] text-[#991B1B] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
              title="Archivar Proyecto"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Fila Inferior de Metadatos en Grid de 5 Columnas Iguales */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 border-none">
          <div className="bg-[rgba(15,23,42,0.06)] p-2.5 rounded-xl border-none">
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">Cliente</span>
            <p className="text-xs font-bold text-[#0F172A] truncate mt-0.5">{selectedProject.clientName || 'Sin registrar'}</p>
          </div>
          <div className="bg-[rgba(15,23,42,0.06)] p-2.5 rounded-xl border-none">
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">Ubicación</span>
            <p className="text-xs font-bold text-[#0F172A] truncate mt-0.5">{selectedProject.location || 'Colombia'}</p>
          </div>
          <div className="bg-[rgba(15,23,42,0.06)] p-2.5 rounded-xl border-none">
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">Categoría</span>
            <p className="text-xs font-bold text-[#0F172A] truncate mt-0.5">{projectCategory || 'General'}</p>
          </div>
          <div className="bg-[rgba(15,23,42,0.06)] p-2.5 rounded-xl border-none">
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">Servicio</span>
            <p className="text-xs font-bold text-[#0F172A] truncate mt-0.5">{selectedProject.serviceId || selectedProject.serviceType || 'STC Especializado'}</p>
          </div>
          <div className="bg-[rgba(15,23,42,0.06)] p-2.5 rounded-xl border-none col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold text-[#64748B] uppercase tracking-wider block">Líder</span>
            <p className="text-xs font-bold text-[#0F172A] truncate mt-0.5">{selectedProject.supervisorName || 'Sin asignar'}</p>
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
