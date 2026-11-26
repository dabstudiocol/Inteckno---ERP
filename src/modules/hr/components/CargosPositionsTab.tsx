import React from 'react';
import {
  Search,
  Plus,
  Users,
  GraduationCap,
  Wrench,
  DollarSign,
  Lock,
  Sparkles,
  UserCheck,
  Edit,
  Trash2,
  X,
} from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type { EmployeeRecord, JobPosition } from '../../../types';

interface CargosPositionsTabProps {
  positions: JobPosition[];
  employees: EmployeeRecord[];
  departmentsList: string[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedDeptFilter: string;
  onDeptFilterChange: (dept: string) => void;
  canManage: boolean;
  canViewSalaries: boolean;
  onOpenGapModal: (job: JobPosition) => void;
  onOpenOfferModal: (job: JobPosition) => void;
  onOpenAssignModal: (job: JobPosition) => void;
  onUnassignOccupant: (personId: string, cargoTitle?: string) => void;
  onOpenEditModal: (job: JobPosition) => void;
  onToggleVacancy: (posId: string) => void;
  onDeletePosition: (job: JobPosition) => void;
}

export const CargosPositionsTab: React.FC<CargosPositionsTabProps> = ({
  positions,
  employees,
  departmentsList,
  searchQuery,
  onSearchChange,
  selectedDeptFilter,
  onDeptFilterChange,
  canManage,
  canViewSalaries,
  onOpenGapModal,
  onOpenOfferModal,
  onOpenAssignModal,
  onUnassignOccupant,
  onOpenEditModal,
  onToggleVacancy,
  onDeletePosition,
}) => {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl p-3 border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-2.5 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search size={15} className="absolute left-3.5 top-3 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por código, título del cargo o departamento..."
            className="w-full pl-10 pr-4 py-2 bg-slate-100 rounded-xl text-xs text-gray-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#00668F]/30"
          />
        </div>

        <div className="w-full sm:w-56">
          <CreatableSelect
            value={selectedDeptFilter}
            options={[
              { id: 'all', name: 'Todos los Departamentos' },
              ...departmentsList.map((dept) => ({ id: dept, name: dept })),
            ]}
            onChange={(val) => onDeptFilterChange(val || 'all')}
            placeholder="Departamento..."
          />
        </div>
      </div>

      {positions.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-dashed border-slate-200 text-slate-500 text-xs">
          No hay cargos que coincidan con los filtros actuales.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {positions.map((job) => {
            const isOpenVacancy = job.status === 'vacante_abierta';
            const salaryString =
              typeof job.salaryRange === 'object' && job.salaryRange
                ? `$ ${job.salaryRange.min.toLocaleString()} - $ ${job.salaryRange.max.toLocaleString()} ${job.salaryRange.currency}`
                : typeof job.salaryRange === 'string'
                ? job.salaryRange
                : 'Sin banda salarial definida';

            const occupants = employees.filter(
              (e) =>
                (e.jobPositionId && (e.jobPositionId === job.id || e.jobPositionId === job.code)) ||
                (!e.jobPositionId &&
                  e.role !== 'Sin cargo asignado' &&
                  (e.role?.toLowerCase() === job.title?.toLowerCase() ||
                    e.position?.toLowerCase() === job.title?.toLowerCase()))
            );

            return (
              <div
                key={job.id || job.code}
                className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#00668F] text-white">
                      {job.code}
                    </span>
                    {isOpenVacancy ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-pulse" />
                        Vacante Abierta
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        Activo
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-gray-900 leading-snug">{job.title}</h3>
                    <p className="text-[11px] text-gray-500">{job.department}</p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                    <span className="text-[10px] font-bold text-slate-500">Empleados:</span>
                    {occupants.length > 0 ? (
                      occupants.map((occ) => (
                        <span
                          key={occ.id}
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200 flex items-center gap-1"
                        >
                          <Users size={10} className="text-sky-600" />
                          <span className="truncate max-w-[130px]">{occ.name}</span>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => onUnassignOccupant(occ.id, job.title)}
                              className="text-slate-400 hover:text-rose-600 p-0.5 rounded-full cursor-pointer ml-0.5"
                              title="Desvincular empleado de este cargo"
                            >
                              <X size={10} />
                            </button>
                          )}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-slate-400 italic">Sin empleados asignados</span>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onOpenAssignModal(job)}
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold text-[#00668F] hover:bg-sky-50 border border-dashed border-sky-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={10} /> <span>Asignar</span>
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">{job.purpose}</p>

                  <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[11px] text-gray-600">
                    <div className="flex items-center gap-1.5">
                      <GraduationCap size={13} className="text-[#00668F] shrink-0" />
                      <span className="truncate">{(job.academicRequirements || [])[0] || 'Profesional'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Wrench size={13} className="text-purple-600 shrink-0" />
                      <span className="truncate">
                        {(job.technicalSkills || job.technicalSkillsRequired || []).slice(0, 2).join(' • ')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <DollarSign size={13} className="text-emerald-600 shrink-0" />
                      {canViewSalaries ? (
                        <span className="font-bold text-emerald-800 font-mono">{salaryString}</span>
                      ) : (
                        <span className="text-gray-400 italic flex items-center gap-1">
                          <Lock size={11} /> Salario reservado
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 justify-between">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenGapModal(job)}
                      className="px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-[#00668F] text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <Users size={12} /> <span>Comparar Personal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenOfferModal(job)}
                      className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles size={12} /> <span>Generar Oferta</span>
                    </button>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenAssignModal(job)}
                        className="px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-[#00668F] text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <UserCheck size={12} /> <span>Asignar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(job)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <Edit size={12} /> <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleVacancy(job.id || '')}
                        className={`px-2.5 py-1.5 text-[11px] font-bold rounded-lg cursor-pointer ${
                          isOpenVacancy
                            ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {isOpenVacancy ? 'Cerrar Vacante' : 'Abrir Vacante'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePosition(job)}
                        className="p-1.5 text-gray-400 hover:text-rose-600 rounded-lg cursor-pointer"
                        title="Eliminar cargo"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
