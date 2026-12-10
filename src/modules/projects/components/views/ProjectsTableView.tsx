import React from 'react';
import { ChevronRight, Info, Trash2 } from 'lucide-react';
import { Project, WBSTask } from '../../../../types';
import { formatCOP } from '../../../../core/services/trmService';
import { calculateProjectFinancials } from '../../../../core/services/projectFinancialEngine';
import { CreatableSelect } from '../../../../components/common/CreatableSelect';
import { formatProjectStatus } from '../../ProjectsModule';

interface ProjectsTableViewProps {
  filteredProjects: Project[];
  tasks: WBSTask[];
  getStatusBadge: (status: string) => { color: string; label?: string };
  onSelectProject: (projectId: string, initialTab?: string) => void;
  onUpdateProjectStatus: (projectId: string, status: Project['status']) => void;
  onDeleteProject: (project: Project) => void;
}

export const ProjectsTableView: React.FC<ProjectsTableViewProps> = ({
  filteredProjects,
  tasks,
  getStatusBadge,
  onSelectProject,
  onUpdateProjectStatus,
  onDeleteProject,
}) => {
  return (
    <div className="bg-[#262930] rounded-2xl p-3 border-none">
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[1080px] table-auto text-left text-xs">
          <thead>
            <tr className="bg-[#181A1F] text-white rounded-xl">
              <th className="py-3.5 px-4 min-w-[240px] max-w-[300px]">Código / Proyecto</th>
              <th className="py-3.5 px-3 min-w-[130px]">Cliente</th>
              <th className="py-3.5 px-3 min-w-[110px]">Línea STC</th>
              <th className="py-3.5 px-3 min-w-[130px]">Responsable</th>
              <th className="py-3.5 px-3 min-w-[125px]">Fechas</th>
              <th className="py-3.5 px-3 min-w-[120px] text-right">Presupuesto</th>
              <th className="py-3.5 px-3 min-w-[90px] text-center">Avance</th>
              <th className="py-3.5 px-3 min-w-[175px] text-center">Estado</th>
              <th className="py-3.5 px-4 min-w-[130px] text-right">Detalle</th>
            </tr>
          </thead>
          <tbody>
            {filteredProjects.map((proj) => {
              const badge = getStatusBadge(proj.status);
              const progress =
                proj.budgetPV > 0
                  ? Math.round(((proj.earnedValueEV || 0) / proj.budgetPV) * 100)
                  : (proj as any).progressPercent || 0;
              return (
                <tr
                  key={proj.id}
                  onClick={() => onSelectProject(proj.id)}
                  className="hover:bg-[#31353F] cursor-pointer transition-colors border-none"
                >
                  <td className="py-3.5 px-4 min-w-[240px] max-w-[300px]">
                    <div className="font-mono text-[11px] font-black text-[#93C5FD] truncate" title={proj.code}>
                      {proj.code}
                    </div>
                    <div className="font-bold text-[#FFFFFF] line-clamp-2 whitespace-normal mt-0.5 leading-snug" title={proj.name}>
                      {proj.name}
                    </div>
                  </td>
                  <td className="py-3.5 px-3 font-bold text-[#FFFFFF] truncate" title={proj.clientName}>
                    {proj.clientName}
                  </td>
                  <td className="py-3.5 px-3">
                    <span className="inline-block max-w-full truncate capitalize px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[rgba(25,103,158,0.28)] text-[#93C5FD] border-none">
                      {proj.lineOfBusiness || 'Mantenimiento'}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 font-semibold text-[#E5E7EB] truncate" title={proj.supervisorName || 'Sin asignar'}>
                    {proj.supervisorName || 'Sin asignar'}
                  </td>
                  <td className="py-3.5 px-3 text-[#A1A7B3] font-semibold text-[11px] whitespace-nowrap leading-tight">
                    <div>Ini: <span className="font-mono font-bold text-[#FFFFFF]">{proj.startDate || '-'}</span></div>
                    <div className="mt-0.5">Fin: <span className="font-mono font-bold text-[#FFFFFF]">{proj.endDate || '-'}</span></div>
                  </td>
                  <td className="py-3.5 px-3 font-extrabold text-[#FFFFFF] whitespace-nowrap tabular-nums text-right">
                    {formatCOP(
                      calculateProjectFinancials(proj, tasks.filter((t) => t.projectId === proj.id)).plannedCostPV ||
                        proj.budgetPV ||
                        0
                    )}
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <div className="flex items-center justify-center gap-1.5">
                      <div className="w-12 bg-[#E2E8F0] rounded-full h-2 overflow-hidden shrink-0">
                        <div
                          className="bg-[#0284C7] h-2 rounded-full transition-all"
                          style={{ width: `${Math.max(Math.min(progress, 100), progress > 0 ? 6 : 0)}%` }}
                        />
                      </div>
                      <span className="font-mono font-bold text-[11px] text-[#0284C7]">{progress}%</span>
                    </div>
                  </td>
                  <td className="py-3.5 px-3 min-w-[175px]" onClick={(e) => e.stopPropagation()}>
                    <CreatableSelect
                      value={
                        proj.status === 'active' ? 'En ejecución' :
                        proj.status === 'in_adjustments' ? 'En ajustes' :
                        proj.status === 'on_hold' ? 'En espera (En pausa)' :
                        proj.status === 'cancelled' ? 'Cancelado' :
                        proj.status === 'completed' ? 'Cerrado / Finalizado' :
                        proj.status === 'archived' ? 'Archivado' :
                        formatProjectStatus(proj.status || (proj as any).estado)
                      }
                      onChange={(val) => {
                        if (val === 'En ejecución') onUpdateProjectStatus(proj.id, 'active');
                        else if (val === 'En ajustes') onUpdateProjectStatus(proj.id, 'in_adjustments');
                        else if (val === 'En espera (En pausa)') onUpdateProjectStatus(proj.id, 'on_hold');
                        else if (val === 'Cancelado') onUpdateProjectStatus(proj.id, 'cancelled');
                        else if (val === 'Cerrado / Finalizado') onUpdateProjectStatus(proj.id, 'completed');
                        else if (val === 'Archivado') onUpdateProjectStatus(proj.id, 'archived');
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
                      isClearable={false}
                      compact={true}
                      inputClassName={`py-1.5 px-3 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 ${badge.color}`}
                    />
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj.id, 'costos')}
                        className="px-2.5 py-1.5 rounded-xl bg-[rgba(37,99,235,0.28)] hover:bg-[rgba(37,99,235,0.38)] text-[#93C5FD] text-[11px] font-bold transition-colors cursor-pointer border-none shrink-0"
                        title="Ver Matriz de Costos"
                      >
                        Matriz
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj.id, 'dashboard')}
                        className="w-8 h-8 rounded-xl bg-[rgba(15,23,42,0.06)] hover:bg-[rgba(37,99,235,0.12)] text-[#475569] hover:text-[#1E3A8A] flex items-center justify-center transition-colors cursor-pointer border-none shrink-0"
                        title="Ver detalles"
                      >
                        <Info className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(proj)}
                        className="w-8 h-8 rounded-xl bg-[rgba(220,38,38,0.12)] hover:bg-[rgba(220,38,38,0.22)] text-[#991B1B] flex items-center justify-center transition-all cursor-pointer shrink-0 border-none"
                        title="Eliminar proyecto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj.id)}
                        className="w-8 h-8 rounded-xl bg-[rgba(37,99,235,0.15)] hover:bg-[rgba(37,99,235,0.25)] text-[#1E3A8A] flex items-center justify-center transition-all cursor-pointer shrink-0 border-none"
                        title="Abrir proyecto"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
