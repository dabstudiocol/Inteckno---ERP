import React from 'react';
import { ChevronRight, Info, Trash2 } from 'lucide-react';
import { Project, WBSTask } from '../../../../types';
import { formatCOP } from '../../../../core/services/trmService';
import { calculateProjectFinancials } from '../../../../core/services/projectFinancialEngine';
import { CreatableSelect } from '../../../../components/common/CreatableSelect';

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
    <div className="bg-white rounded-2xl p-3">
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[980px] table-fixed text-left text-xs">
          <colgroup>
            <col className="w-[16%]" />
            <col className="w-[13%]" />
            <col className="w-[11%]" />
            <col className="w-[13%]" />
            <col className="w-[11%]" />
            <col className="w-[10%]" />
            <col className="w-[8%]" />
            <col className="w-[145px]" />
            <col className="w-[98px]" />
          </colgroup>
          <thead>
            <tr className="bg-[#0B1E38] text-white">
              <th className="py-3 px-2.5">Código / Proyecto</th>
              <th className="py-3 px-2.5">Cliente</th>
              <th className="py-3 px-2.5">Línea STC</th>
              <th className="py-3 px-2.5">Responsable</th>
              <th className="py-3 px-2.5">Fechas</th>
              <th className="py-3 px-2.5">Presupuesto</th>
              <th className="py-3 px-2.5">Avance</th>
              <th className="py-3 px-2.5">Estado</th>
              <th className="py-3 px-2.5 text-right">Detalle</th>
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
                  className="hover:bg-[#EBF4FF] cursor-pointer transition-colors"
                >
                  <td className="py-3 px-2.5">
                    <div className="font-mono text-[11px] font-black text-[#0284C7] truncate" title={proj.code}>
                      {proj.code}
                    </div>
                    <div className="font-bold text-[#0F172A] truncate mt-0.5" title={proj.name}>
                      {proj.name}
                    </div>
                  </td>
                  <td className="py-3 px-2.5 font-bold text-[#0F172A] truncate" title={proj.clientName}>
                    {proj.clientName}
                  </td>
                  <td className="py-3 px-2.5">
                    <span className="inline-block max-w-full truncate capitalize px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#E0F2FE] text-[#0369A1]">
                      {proj.lineOfBusiness || 'Mantenimiento'}
                    </span>
                  </td>
                  <td className="py-3 px-2.5 font-semibold text-[#1E293B] truncate" title={proj.supervisorName || 'Sin asignar'}>
                    {proj.supervisorName || 'Sin asignar'}
                  </td>
                  <td className="py-3 px-2.5 text-[#334155] font-semibold text-[11px] whitespace-nowrap leading-tight">
                    <div>Ini: <span className="font-mono font-bold text-[#0F172A]">{proj.startDate || '-'}</span></div>
                    <div className="mt-0.5">Fin: <span className="font-mono font-bold text-[#0F172A]">{proj.endDate || '-'}</span></div>
                  </td>
                  <td className="py-3 px-2.5 font-extrabold text-[#0F172A] whitespace-nowrap tabular-nums">
                    {formatCOP(
                      calculateProjectFinancials(proj, tasks.filter((t) => t.projectId === proj.id)).plannedCostPV ||
                        proj.budgetPV ||
                        0
                    )}
                  </td>
                  <td className="py-3 px-2.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <div className="w-12 bg-[#E2E8F0] rounded-full h-2 overflow-hidden shrink-0">
                        <div
                          className="bg-[#0284C7] h-2 rounded-full transition-all"
                          style={{ width: `${Math.max(Math.min(progress, 100), progress > 0 ? 6 : 0)}%` }}
                        />
                      </div>
                      <span className="font-mono font-bold text-[11px] text-[#0284C7]">{progress}%</span>
                    </div>
                  </td>
                  <td className="py-3 px-2" onClick={(e) => e.stopPropagation()}>
                    <CreatableSelect
                      value={
                        proj.status === 'active' ? 'En ejecución' :
                        proj.status === 'in_adjustments' ? 'En ajustes' :
                        proj.status === 'on_hold' ? 'En espera (En pausa)' :
                        proj.status === 'cancelled' ? 'Cancelado' :
                        proj.status === 'completed' ? 'Cerrado / Finalizado' :
                        proj.status === 'archived' ? 'Archivado' :
                        proj.status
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
                      inputClassName={`py-1.5 pl-2.5 rounded-lg text-[11px] font-bold ${badge.color}`}
                    />
                  </td>
                  <td className="py-3 pl-1 pr-2 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj.id, 'costos')}
                        className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-[10px] font-bold transition-colors cursor-pointer mr-1"
                      >
                        Matriz
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj.id, 'dashboard')}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-[#00668F] hover:bg-blue-50 transition-colors cursor-pointer"
                        title="Ver detalles"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteProject(proj)}
                        className="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                        title="Eliminar proyecto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectProject(proj.id)}
                        className="w-7 h-7 rounded-lg bg-[#E0F2FE] hover:bg-[#0284C7] text-[#0369A1] hover:text-white flex items-center justify-center transition-all cursor-pointer shrink-0"
                        title="Abrir proyecto"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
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
