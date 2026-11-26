import React from 'react';
import { Opportunity, Partner, Project, User, WBSTask } from '../../../../types';
import { formatCOP } from '../../../../core/services/trmService';
import { calculateProjectFinancials } from '../../../../core/services/projectFinancialEngine';
import { ProjectDynamicForm } from '../ProjectDynamicForm';
import { UniversalModuleConfigModal } from '../../../../components/common/UniversalModuleConfigModal';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import { DetailModal } from '../../../../components/common/DetailModal';
import { TemplateManagerModal } from '../../../../components/common/TemplateManagerModal';

interface ProjectsModalsProps {
  selectedProject: Project | null;
  opportunities: Opportunity[];
  users: User[];
  partners: Partner[];
  tasks: WBSTask[];
  currentTrm: number;
  showCreateModal: boolean;
  onCloseCreateModal: () => void;
  onCreateProject: (data: any) => void;
  editingProject: Project | null;
  onCloseEditModal: () => void;
  onUpdateProject: (id: string, data: any) => void;
  isModuleConfigOpen: boolean;
  onCloseModuleConfig: () => void;
  isHistoricalCostModalOpen: boolean;
  onCloseHistoricalCost: () => void;
  histCostInput: number;
  setHistCostInput: (v: number) => void;
  histCutoffInput: string;
  setHistCutoffInput: (v: string) => void;
  histNotesInput: string;
  setHistNotesInput: (v: string) => void;
  projectToDelete: Project | null;
  onCancelDeleteProject: () => void;
  onConfirmDeleteProject: (id: string) => void;
  detailProject: Project | null;
  onCloseDetailProject: () => void;
  onOpenProjectWorkspace: (id: string) => void;
  getStatusBadge: (status: string) => { label: string; color: string };
  getProjectPortfolioCategory: (p: Project) => string;
  isTemplateManagerOpen: boolean;
  onCloseTemplateManager: () => void;
  onAddWbsTask: (task: any) => void;
}

export const ProjectsModals: React.FC<ProjectsModalsProps> = ({
  selectedProject,
  opportunities,
  users,
  partners,
  tasks,
  currentTrm,
  showCreateModal,
  onCloseCreateModal,
  onCreateProject,
  editingProject,
  onCloseEditModal,
  onUpdateProject,
  isModuleConfigOpen,
  onCloseModuleConfig,
  isHistoricalCostModalOpen,
  onCloseHistoricalCost,
  histCostInput,
  setHistCostInput,
  histCutoffInput,
  setHistCutoffInput,
  histNotesInput,
  setHistNotesInput,
  projectToDelete,
  onCancelDeleteProject,
  onConfirmDeleteProject,
  detailProject,
  onCloseDetailProject,
  onOpenProjectWorkspace,
  getStatusBadge,
  getProjectPortfolioCategory,
  isTemplateManagerOpen,
  onCloseTemplateManager,
  onAddWbsTask,
}) => {
  return (
    <>
      {showCreateModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl p-6">
            <ProjectDynamicForm
              opportunities={opportunities}
              erpUsers={users}
              partners={partners}
              currentTrm={currentTrm}
              onSubmit={(newProjData) => {
                onCreateProject(newProjData);
                onCloseCreateModal();
              }}
              onCancel={onCloseCreateModal}
            />
          </div>
        </div>
      )}

      {editingProject && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl p-6">
            <ProjectDynamicForm
              initialData={editingProject}
              opportunities={opportunities}
              erpUsers={users}
              partners={partners}
              currentTrm={currentTrm}
              onSubmit={(updatedData) => {
                onUpdateProject(editingProject.id, updatedData);
                onCloseEditModal();
              }}
              onCancel={onCloseEditModal}
            />
          </div>
        </div>
      )}

      <UniversalModuleConfigModal
        isOpen={isModuleConfigOpen}
        onClose={onCloseModuleConfig}
        moduleId="proyectos"
        moduleTitle="Configuración del Módulo de Proyectos"
      />

      {isHistoricalCostModalOpen && selectedProject && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Costo Histórico Acumulado Inicial</h3>
                <p className="text-[11px] text-slate-500">
                  {selectedProject.code} • {selectedProject.name}
                </p>
              </div>
              <button type="button" onClick={onCloseHistoricalCost} className="text-slate-400 hover:text-slate-600 font-bold px-2 py-1 rounded-lg hover:bg-slate-100">
                ✕
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateProject(selectedProject.id, {
                  historicalCostCOP: histCostInput,
                  historicalCostCutoffDate: histCutoffInput,
                  historicalCostNotes: histNotesInput.trim(),
                });
                onCloseHistoricalCost();
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Costo Histórico Acumulado (COP) *</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={histCostInput || ''}
                  placeholder="0"
                  onChange={(e) => setHistCostInput(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fecha de Corte *</label>
                <input
                  type="date"
                  required
                  value={histCutoffInput}
                  onChange={(e) => setHistCutoffInput(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Soporte / Observación *</label>
                <input
                  type="text"
                  required
                  value={histNotesInput}
                  onChange={(e) => setHistNotesInput(e.target.value)}
                  placeholder="Ej. Costos ejecutados antes de migración al ERP"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button type="button" onClick={onCloseHistoricalCost} className="px-3.5 py-1.5 rounded-xl text-slate-600 font-bold hover:bg-slate-100">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-1.5 bg-[#00668F] hover:bg-[#004f70] text-white rounded-xl font-bold">
                  Guardar Saldo Inicial
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(projectToDelete)}
        title="¿Eliminar Proyecto Crítico?"
        itemName={projectToDelete ? `${projectToDelete.code} - ${projectToDelete.name}` : ''}
        description="Esta acción eliminará el proyecto y todos sus paquetes de trabajo asociados. Escribe BORRAR para confirmar."
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Proyecto"
        onConfirm={() => {
          if (projectToDelete) {
            onConfirmDeleteProject(projectToDelete.id);
          }
        }}
        onCancel={onCancelDeleteProject}
      />

      <DetailModal
        isOpen={Boolean(detailProject)}
        title={detailProject?.name || 'Ficha de Proyecto'}
        subtitle={detailProject ? `Código: ${detailProject.code} | Cliente: ${detailProject.clientName}` : ''}
        badge={
          detailProject
            ? {
                label: getStatusBadge(detailProject.status).label,
                color: getStatusBadge(detailProject.status).color,
              }
            : undefined
        }
        onClose={onCloseDetailProject}
        actions={
          detailProject && !selectedProject ? (
            <button
              type="button"
              onClick={() => {
                onOpenProjectWorkspace(detailProject.id);
                onCloseDetailProject();
              }}
              className="px-3 py-1.5 text-xs font-bold rounded-lg bg-[#00668F] text-white hover:bg-[#005273]"
            >
              Abrir Espacio de Trabajo
            </button>
          ) : undefined
        }
        fields={
          detailProject
            ? [
                { label: 'Código de Proyecto', value: detailProject.code, isMono: true },
                { label: 'Cliente', value: detailProject.clientName },
                { label: 'Categoría de Servicio', value: detailProject.categoryId || getProjectPortfolioCategory(detailProject) },
                { label: 'Sub-servicio Técnico', value: detailProject.serviceId || detailProject.serviceType || 'Ingeniería Mecánica' },
                { label: 'Líder / PM Asignado', value: detailProject.supervisorName || 'Sin asignar' },
                { label: 'Ubicación / Sitio', value: detailProject.location || 'No especificada' },
                { label: 'Fecha Inicio Plan', value: detailProject.startDate || 'Pendiente' },
                { label: 'Fecha Fin Plan', value: detailProject.endDate || 'Pendiente' },
                {
                  label: 'Presupuesto Planificado (PV)',
                  value: formatCOP(
                    calculateProjectFinancials(detailProject, tasks.filter((t) => t.projectId === detailProject.id)).plannedCostPV ||
                      detailProject.budgetPV ||
                      0
                  ),
                  isMono: true,
                },
                { label: 'Valor Ganado (EV)', value: formatCOP(detailProject.earnedValueEV || 0), isMono: true },
                { label: 'Costo Real Incurrido (AC)', value: formatCOP(detailProject.actualCostAC || 0), isMono: true },
                { label: 'Índice SPI (Cronograma)', value: detailProject.spi ? detailProject.spi.toFixed(2) : '1.00', isMono: true },
                {
                  label: 'Índice CPI (Costos)',
                  value: detailProject.cpi !== null && detailProject.cpi !== undefined ? detailProject.cpi.toFixed(2) : 'N/D',
                  isMono: true,
                },
                { label: 'Descripción / Alcance', value: detailProject.description || detailProject.dynamicData?.scopeSummary || 'Sin descripción registrada.', colSpan: 2 },
              ]
            : []
        }
      />

      <TemplateManagerModal
        isOpen={isTemplateManagerOpen}
        onClose={onCloseTemplateManager}
        activeProjectName={selectedProject ? `${selectedProject.code} - ${selectedProject.name}` : undefined}
        onApplyTemplate={(tpl) => {
          if (!selectedProject) return;
          for (const item of tpl.tasks) {
            onAddWbsTask({
              projectId: selectedProject.id,
              code: item.code,
              name: item.name,
              plannedHours: item.plannedHours,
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
          }
        }}
      />
    </>
  );
};
