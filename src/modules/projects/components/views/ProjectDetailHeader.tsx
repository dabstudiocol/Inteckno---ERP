import React, { useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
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
  const [isBitacoraOpen, setIsBitacoraOpen] = useState(false);
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState<string>('');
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

                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-3 py-1 rounded-full text-[11.5px] font-bold bg-[#31353F] text-[#F3F4F6] border border-slate-700">
                    {statusLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingStatus(statusLabel);
                      setIsStatusModalOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#00668F]/20 hover:bg-[#00668F]/40 text-[#93C5FD] text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    Cambiar Estado
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bloque Presupuesto y Botones de Acción */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            <div className="text-right px-3 py-1.5 rounded-xl bg-[#31353F] border-none">
              <span className="text-[10px] text-[#6E7480] block uppercase font-bold tracking-wider">VALOR CONTRATO (VENTA)</span>
              {(() => {
                const contractSaleAmount = Number(
                  selectedProject.contractAmount ??
                    (selectedProject as any).contractValueCOP ??
                    (selectedProject as any).contractValue ??
                    plannedBudget ??
                    0
                );
                const baseBudget = Number(selectedProject.budgetPV || (selectedProject as any).budget || 0);
                const targetMargin = contractSaleAmount > 0 ? ((contractSaleAmount - baseBudget) / contractSaleAmount) * 100 : 0;
                return (
                  <>
                    <span className="text-sm sm:text-base font-bold text-[#F3F4F6] tabular-nums block">
                      {formatCOP(contractSaleAmount)}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-400 block">
                      Margen Obj: {targetMargin.toFixed(1)}%
                    </span>
                  </>
                );
              })()}
            </div>

            <button
              type="button"
              onClick={() => setIsBitacoraOpen(true)}
              className="px-3 py-2 rounded-xl bg-[#31353F] hover:bg-[#3B404C] text-[#F3F4F6] flex items-center gap-1.5 text-xs font-semibold cursor-pointer border-none"
            >
              <MessageSquare className="w-4 h-4 text-[#93C5FD]" />
              <span>Bitácora</span>
            </button>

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

      {/* Drawer Lateral de Bitácora */}
      {isBitacoraOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-[#181B22] border-l border-slate-800 h-full flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-sky-400" />
                <span>Bitácora y Comentarios del Proyecto</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsBitacoraOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">
              <EntityCommentsPanel
                entityType="project"
                entityId={selectedProject.id}
                title="Bitácora y Comentarios del Proyecto"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modal de Confirmación para Cambio de Estado */}
      {isStatusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#181B22] border border-slate-800 p-5 shadow-2xl space-y-4">
            <h3 className="text-sm font-extrabold text-white">Confirmar Cambio de Estado</h3>
            <p className="text-xs text-slate-400">
              Selecciona el nuevo estado para <strong className="text-white">{selectedProject.name}</strong>:
            </p>
            <CreatableSelect
              value={pendingStatus}
              onChange={(val) => setPendingStatus(val)}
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
              inputClassName="text-xs font-bold py-2 px-3 rounded-xl bg-[#262930] text-white border border-slate-700"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsStatusModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (pendingStatus === 'Cerrado / Finalizado') {
                    const checklist = (selectedProject as any).closureChecklist || {};
                    const completedCount = Object.values(checklist).filter(Boolean).length;
                    if (completedCount < 5) {
                      alert('No se puede cerrar el proyecto: debes completar los 5 ítems del Checklist Obligatorio de Cierre en Líneas Base & Cierre.');
                      return;
                    }
                    if (Number((selectedProject as any).assignedAssetsCount || 0) > 0) {
                      alert('No se puede cerrar el proyecto: aún existen activos o herramientas asignadas sin devolver.');
                      return;
                    }
                  }
                  if (pendingStatus === 'En ejecución') onUpdateProject({ status: 'active' });
                  else if (pendingStatus === 'En ajustes') onUpdateProject({ status: 'in_adjustments' });
                  else if (pendingStatus === 'En espera (En pausa)') onUpdateProject({ status: 'on_hold' });
                  else if (pendingStatus === 'Cancelado') onUpdateProject({ status: 'cancelled' });
                  else if (pendingStatus === 'Cerrado / Finalizado') onUpdateProject({ status: 'completed' });
                  else if (pendingStatus === 'Archivado') onUpdateProject({ status: 'archived' });
                  setIsStatusModalOpen(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold cursor-pointer"
              >
                Confirmar Estado
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
