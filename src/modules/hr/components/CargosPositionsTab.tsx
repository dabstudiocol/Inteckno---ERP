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
      <div className="bg-[rgba(15,23,42,0.035)] rounded-2xl p-3 border-none flex flex-col sm:flex-row gap-2.5 items-center justify-between">
        <div className="relative flex-1 w-full">
          <Search size={15} className="absolute left-3.5 top-3 text-[#94A3B8]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por código, título del cargo o departamento..."
            className="w-full pl-10 pr-4 py-2 bg-[rgba(15,23,42,0.055)] rounded-xl text-xs text-[#0F172A] focus:bg-[rgba(15,23,42,0.08)] border-none focus:outline-none"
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
        <div className="p-8 text-center bg-[rgba(15,23,42,0.03)] rounded-2xl border-none text-[#64748B] text-xs">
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
                className="bg-[rgba(15,23,42,0.035)] rounded-2xl p-4 sm:p-5 border-none space-y-3.5 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(37,99,235,0.12)] text-[#1D4ED8]">
                      {job.code}
                    </span>
                    {isOpenVacancy ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(217,119,6,0.12)] text-[#B45309] flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D97706] animate-pulse" />
                        Vacante Abierta
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(15,23,42,0.06)] text-[#475569]">
                        Activo
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A] leading-snug">{job.title}</h3>
                    <p className="text-[11px] text-[#64748B]">{job.department}</p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                    <span className="text-[10px] font-bold text-[#64748B]">Empleados:</span>
                    {occupants.length > 0 ? (
                      occupants.map((occ) => (
                        <span
                          key={occ.id}
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[rgba(37,99,235,0.08)] text-[#1D4ED8] flex items-center gap-1 border-none"
                        >
                          <Users size={10} className="text-[#2563EB]" />
                          <span className="truncate max-w-[130px]">{occ.name}</span>
                          {canManage && (
                            <button
                              type="button"
                              onClick={() => onUnassignOccupant(occ.id, job.title)}
                              className="text-[#94A3B8] hover:text-[#DC2626] p-0.5 rounded-full cursor-pointer ml-0.5 border-none"
                              title="Desvincular empleado de este cargo"
                            >
                              <X size={10} />
                            </button>
                          )}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-[#94A3B8] italic">Sin empleados asignados</span>
                    )}
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onOpenAssignModal(job)}
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold text-[#1D4ED8] bg-[rgba(37,99,235,0.10)] hover:bg-[rgba(37,99,235,0.16)] flex items-center gap-1 cursor-pointer border-none"
                      >
                        <Plus size={10} /> <span>Asignar</span>
                      </button>
                    )}
                  </div>

                  <p className="text-xs text-[#475569] line-clamp-2 leading-relaxed">{job.purpose}</p>

                  <div className="pt-2 bg-[rgba(15,23,42,0.02)] p-2.5 rounded-xl space-y-1.5 text-[11px] text-[#475569]">
                    <div className="flex items-center gap-1.5">
                      <GraduationCap size={13} className="text-[#2563EB] shrink-0" />
                      <span className="truncate">{(job.academicRequirements || [])[0] || 'Profesional'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Wrench size={13} className="text-[#7C3AED] shrink-0" />
                      <span className="truncate">
                        {(job.technicalSkills || job.technicalSkillsRequired || []).slice(0, 2).join(' • ')}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <DollarSign size={13} className="text-[#059669] shrink-0" />
                      {canViewSalaries ? (
                        <span className="font-bold text-[#047857] tabular-nums">{salaryString}</span>
                      ) : (
                        <span className="text-[#94A3B8] italic flex items-center gap-1">
                          <Lock size={11} /> Salario reservado
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-2 justify-between">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenGapModal(job)}
                      className="px-2.5 py-1.5 bg-[rgba(37,99,235,0.10)] hover:bg-[rgba(37,99,235,0.16)] text-[#1D4ED8] text-[11px] font-semibold rounded-lg flex items-center gap-1 cursor-pointer border-none"
                    >
                      <Users size={12} /> <span>Comparar Personal</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenOfferModal(job)}
                      className="px-2.5 py-1.5 bg-[rgba(124,58,237,0.11)] hover:bg-[rgba(124,58,237,0.18)] text-[#6D28D9] text-[11px] font-semibold rounded-lg flex items-center gap-1 cursor-pointer border-none"
                    >
                      <Sparkles size={12} /> <span>Generar Oferta</span>
                    </button>
                  </div>

                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenAssignModal(job)}
                        className="px-2.5 py-1.5 bg-[rgba(37,99,235,0.10)] hover:bg-[rgba(37,99,235,0.16)] text-[#1D4ED8] text-[11px] font-semibold rounded-lg flex items-center gap-1 cursor-pointer border-none"
                      >
                        <UserCheck size={12} /> <span>Asignar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(job)}
                        className="px-2.5 py-1.5 bg-[rgba(15,23,42,0.06)] hover:bg-[rgba(15,23,42,0.10)] text-[#334155] text-[11px] font-semibold rounded-lg flex items-center gap-1 cursor-pointer border-none"
                      >
                        <Edit size={12} /> <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleVacancy(job.id || '')}
                        className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-lg cursor-pointer border-none ${
                          isOpenVacancy
                            ? 'bg-[rgba(220,38,38,0.10)] text-[#B91C1C] hover:bg-[rgba(220,38,38,0.16)]'
                            : 'bg-[rgba(5,150,105,0.11)] text-[#047857] hover:bg-[rgba(5,150,105,0.16)]'
                        }`}
                      >
                        {isOpenVacancy ? 'Cerrar Vacante' : 'Abrir Vacante'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePosition(job)}
                        className="p-1.5 text-[#94A3B8] hover:text-[#DC2626] rounded-lg cursor-pointer border-none"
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
