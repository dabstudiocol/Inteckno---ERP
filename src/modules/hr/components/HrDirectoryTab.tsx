import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Check,
} from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP } from '../../../core/services/trmService';
import {
  useModuleCatalog,
  calculateCustomizableHourlyRate,
} from '../../../core/services/moduleConfigService';
import { calculateColombiaHourlyRateCOP } from '../../eam/engines/eamEngine';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import type { ColombianContractType, EmployeeRecord } from '../../../types';

const CONTRACT_OPTIONS: Array<{ value: ColombianContractType; label: string }> = [
  { value: 'termino_indefinido', label: 'Término Indefinido' },
  { value: 'termino_fijo', label: 'Término Fijo' },
  { value: 'obra_labor', label: 'Obra o Labor' },
  { value: 'prestacion_servicios', label: 'Prestación de Servicios' },
  { value: 'aprendizaje', label: 'Contrato de Aprendizaje' },
  { value: 'medio_tiempo', label: 'Medio Tiempo' },
];

const EMPTY_EMP_FORM = {
  name: '',
  documentId: '',
  role: '',
  department: '',
  contractType: 'termino_indefinido' as ColombianContractType,
  hireDate: '',
  baseSalaryCOP: 0,
  customHourlyRateCOP: 0,
  customFactorPrestacional: 1.52,
  heightCertExpiry: '',
  medicalExamExpiry: '',
  emergencyContact: '',
  emergencyPhone: '',
};

export const HrDirectoryTab: React.FC = () => {
  const {
    employees = [],
    createEmployee,
    updateEmployee,
    deleteEmployee,
    seedEmployeesFromUsers,
    navigateWithContext,
    notify,
  } = useErp();

  const [empSearch, setEmpSearch] = useState('');
  const [empDeptFilter, setEmpDeptFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeRecord | null>(null);
  const [employeeToDelete, setEmployeeToDelete] = useState<EmployeeRecord | null>(null);
  const [empForm, setEmpForm] = useState(EMPTY_EMP_FORM);

  const catalogDepartments = useModuleCatalog('empleados', 'departments');
  const catalogRoles = useModuleCatalog('empleados', 'roles');

  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => { if (e.department) set.add(e.department); });
    return Array.from(set).sort();
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    const seen = new Set<string>();
    return employees.filter((e) => {
      const dedupKey = (e.documentId || e.email || e.id || '').trim().toLowerCase();
      if (dedupKey) {
        if (seen.has(dedupKey)) return false;
        seen.add(dedupKey);
      }
      const matchSearch =
        !q ||
        e.name.toLowerCase().includes(q) ||
        (e.documentId || '').toLowerCase().includes(q) ||
        (e.role || '').toLowerCase().includes(q);
      const matchDept = empDeptFilter === 'all' || e.department === empDeptFilter;
      return matchSearch && matchDept;
    });
  }, [employees, empSearch, empDeptFilter]);

  const openCreateModal = () => {
    setEditingEmployee(null);
    setEmpForm(EMPTY_EMP_FORM);
    setIsModalOpen(true);
  };

  const openEditModal = (emp: EmployeeRecord) => {
    setEditingEmployee(emp);
    setEmpForm({
      name: emp.name || '',
      documentId: emp.documentId || '',
      role: emp.role || '',
      department: emp.department || '',
      contractType: emp.contractType || 'termino_indefinido',
      hireDate: emp.hireDate || '',
      baseSalaryCOP: Number(emp.baseSalaryCOP || emp.monthlyBaseSalary || 0),
      customHourlyRateCOP: Number(emp.customHourlyRateCOP || 0),
      customFactorPrestacional: Number(emp.customFactorPrestacional || 1.52),
      heightCertExpiry: emp.heightCertExpiry || '',
      medicalExamExpiry: emp.medicalExamExpiry || '',
      emergencyContact: emp.emergencyContact || '',
      emergencyPhone: emp.emergencyPhone || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empForm.name.trim() || !empForm.documentId.trim() || !empForm.role.trim()) {
      notify('warning', 'Campos Incompletos', 'Nombre, cédula y cargo técnico son obligatorios.');
      return;
    }
    if (!empForm.baseSalaryCOP || empForm.baseSalaryCOP <= 0) {
      notify('warning', 'Salario Base Requerido', 'Debe ingresar el salario base mensual.');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const isHeightValid = empForm.heightCertExpiry ? empForm.heightCertExpiry >= today : false;
    const isExamValid = empForm.medicalExamExpiry ? empForm.medicalExamExpiry >= today : false;

    if (editingEmployee) {
      updateEmployee(editingEmployee.id, {
        ...empForm,
        monthlyBaseSalary: empForm.baseSalaryCOP,
        customHourlyRateCOP: empForm.customHourlyRateCOP > 0 ? empForm.customHourlyRateCOP : undefined,
        customFactorPrestacional: empForm.customFactorPrestacional > 0 ? empForm.customFactorPrestacional : undefined,
        heightCertStatus: isHeightValid ? 'vigente' : 'vencido',
        medicalExamStatus: isExamValid ? 'vigente' : 'vencido',
      });
    } else {
      const duplicate = employees.some((emp) => emp.documentId.trim() === empForm.documentId.trim());
      if (duplicate) {
        notify('urgent', 'Documento Duplicado', `Ya existe un colaborador con cédula ${empForm.documentId}.`);
        return;
      }
      createEmployee({
        ...empForm,
        monthlyBaseSalary: empForm.baseSalaryCOP,
        customHourlyRateCOP: empForm.customHourlyRateCOP > 0 ? empForm.customHourlyRateCOP : undefined,
        customFactorPrestacional: empForm.customFactorPrestacional > 0 ? empForm.customFactorPrestacional : undefined,
        hireDate: empForm.hireDate || today,
        heightCertStatus: isHeightValid ? 'vigente' : 'vencido',
        medicalExamStatus: isExamValid ? 'vigente' : 'vencido',
        vacationDaysAvailable: 0,
      });
    }
    setIsModalOpen(false);
    setEditingEmployee(null);
    setEmpForm(EMPTY_EMP_FORM);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">Directorio de Colaboradores y Contratos</h3>
          <p className="text-xs text-slate-500">
            Fichas de personal, modalidad contractual y valor hora laboral (Ley 2101 / 210h).
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => navigateWithContext('hseq', 'open_permits')}
            className="px-3 py-2 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck size={14} /> Permisos y Certificados en HSEQ
          </button>
          {employees.length === 0 && (
            <button
              type="button"
              onClick={() => seedEmployeesFromUsers?.()}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <Sparkles size={14} className="text-amber-400" /> Sincronizar desde Usuarios
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-[#00668F] hover:bg-[#005273] text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            <Plus size={14} /> Nuevo Colaborador
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 bg-white p-3 rounded-2xl border border-slate-200">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={empSearch}
            onChange={(e) => setEmpSearch(e.target.value)}
            placeholder="Buscar por nombre, cédula o cargo..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
        </div>
        <select
          value={empDeptFilter}
          onChange={(e) => setEmpDeptFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
        >
          <option value="all">Todos los Departamentos</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        {filteredEmployees.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            <Users size={28} className="mx-auto mb-2 text-slate-300" />
            No hay colaboradores registrados que coincidan con el filtro.
          </div>
        ) : (
          <table className="w-full text-xs table-fixed">
            <colgroup>
              <col className="w-1/4" />
              <col className="w-1/6" />
              <col className="w-1/5" />
              <col className="w-1/6" />
              <col className="w-1/6" />
            </colgroup>
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="p-3 text-left">Colaborador</th>
                <th className="p-3 text-left">Documento / Contrato</th>
                <th className="p-3 text-left">Cargo / Área</th>
                <th className="p-3 text-right">Salario / Hora</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((emp) => {
                const base = Number(emp.baseSalaryCOP || emp.monthlyBaseSalary || 0);
                const hourly = emp.customHourlyRateCOP
                  ? emp.customHourlyRateCOP
                  : emp.customFactorPrestacional
                  ? calculateCustomizableHourlyRate(emp)
                  : calculateColombiaHourlyRateCOP(base);

                return (
                  <tr key={emp.id} className="border-b border-slate-100">
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{emp.name}</div>
                      <div className="text-[11px] text-slate-500">{emp.email || 'Sin correo'}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800">{emp.documentId || 'Sin Doc'}</div>
                      <div className="text-[11px] text-slate-500">{emp.contractType || 'termino_indefinido'}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800">{emp.role}</div>
                      <div className="text-[11px] text-slate-500">{emp.department}</div>
                    </td>
                    <td className="p-3 text-right">
                      <div className="font-bold text-slate-900">{formatCOP(base)}</div>
                      <div className="text-[11px] text-[#00668F]">{formatCOP(hourly)}/h</div>
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(emp)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="Editar colaborador"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEmployeeToDelete(emp)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Eliminar colaborador"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">
                {editingEmployee ? 'Editar Ficha de Colaborador' : 'Nuevo Colaborador'}
              </h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nombre Completo *</label>
                  <input
                    type="text"
                    value={empForm.name}
                    placeholder="Nombre y apellidos"
                    onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cédula / Documento *</label>
                  <input
                    type="text"
                    value={empForm.documentId}
                    placeholder="Número de identificación"
                    onChange={(e) => setEmpForm({ ...empForm, documentId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cargo Técnico *</label>
                  <CreatableSelect
                    options={catalogRoles}
                    value={empForm.role}
                    onChange={(val) => setEmpForm({ ...empForm, role: val })}
                    placeholder="Seleccionar o crear cargo..."
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Departamento</label>
                  <CreatableSelect
                    options={catalogDepartments}
                    value={empForm.department}
                    onChange={(val) => setEmpForm({ ...empForm, department: val })}
                    placeholder="Seleccionar departamento..."
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tipo de Contrato</label>
                  <CreatableSelect
                    options={CONTRACT_OPTIONS}
                    value={empForm.contractType}
                    onChange={(val) => setEmpForm({ ...empForm, contractType: (val as ColombianContractType) || 'termino_indefinido' })}
                    placeholder="Modalidad..."
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Salario Base (COP) *</label>
                  <input
                    type="number"
                    min={0}
                    value={empForm.baseSalaryCOP || ''}
                    placeholder="0"
                    onChange={(e) => setEmpForm({ ...empForm, baseSalaryCOP: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fecha de Ingreso</label>
                  <input
                    type="date"
                    value={empForm.hireDate}
                    onChange={(e) => setEmpForm({ ...empForm, hireDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Contacto de Emergencia</label>
                  <input
                    type="text"
                    value={empForm.emergencyContact}
                    placeholder="Nombre completo"
                    onChange={(e) => setEmpForm({ ...empForm, emergencyContact: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Teléfono Emergencia</label>
                  <input
                    type="text"
                    value={empForm.emergencyPhone}
                    placeholder="Número de contacto"
                    onChange={(e) => setEmpForm({ ...empForm, emergencyPhone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white font-bold flex items-center gap-1.5 cursor-pointer">
                  <Check size={14} /> Guardar Colaborador
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={!!employeeToDelete}
        onClose={() => setEmployeeToDelete(null)}
        onConfirm={() => {
          if (employeeToDelete) {
            deleteEmployee(employeeToDelete.id);
            setEmployeeToDelete(null);
          }
        }}
        title="Eliminar Colaborador"
        itemName={employeeToDelete?.name || ''}
        requireConfirmWord={true}
        message={`¿Estás seguro de eliminar a ${employeeToDelete?.name || 'este colaborador'} de la base de personal?`}
      />
    </div>
  );
};
