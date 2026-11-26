import React from 'react';
import { Users, X, AlertCircle } from 'lucide-react';
import { StaffAssignment } from '../../../../types';
import { CreatableSelect } from '../../../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';

interface StaffOption {
  id: string;
  name: string;
  role: string;
  department?: string;
}

interface CuadrillaModalsProps {
  assignmentToDelete: StaffAssignment | null;
  setAssignmentToDelete: (a: StaffAssignment | null) => void;
  handleDeleteAssignment: (id: string) => void;
  isModalOpen: boolean;
  setIsModalOpen: (v: boolean) => void;
  handleCreateAssignment: (e: React.FormEvent) => void;
  empName: string;
  setEmpName: (v: string) => void;
  empRole: string;
  setEmpRole: (v: string) => void;
  empLocation: string;
  setEmpLocation: (v: string) => void;
  weekStart: string;
  setWeekStart: (v: string) => void;
  weekEnd: string;
  setWeekEnd: (v: string) => void;
  allocPct: number;
  setAllocPct: (v: number) => void;
  availableStaff: StaffOption[];
  employees: any[];
  projectLocation?: string;
  totalProjectWeeks: number;
  getEmployeeActiveNovelty: (name: string) => any;
}

export const CuadrillaModals: React.FC<CuadrillaModalsProps> = ({
  assignmentToDelete,
  setAssignmentToDelete,
  handleDeleteAssignment,
  isModalOpen,
  setIsModalOpen,
  handleCreateAssignment,
  empName,
  setEmpName,
  empRole,
  setEmpRole,
  empLocation,
  setEmpLocation,
  weekStart,
  setWeekStart,
  weekEnd,
  setWeekEnd,
  allocPct,
  setAllocPct,
  availableStaff,
  employees,
  projectLocation,
  totalProjectWeeks,
  getEmployeeActiveNovelty,
}) => {
  return (
    <>
      {assignmentToDelete && (
        <ConfirmDeleteModal
          isOpen={true}
          title="Eliminar Asignación de Cuadrilla"
          itemName={`${assignmentToDelete.employeeName} (${assignmentToDelete.role})`}
          description="¿Estás seguro de eliminar este empleado del cronograma semanal de obra? Esta acción no se puede deshacer."
          confirmWord="BORRAR"
          requireConfirmWord={true}
          onConfirm={() => handleDeleteAssignment(assignmentToDelete.id)}
          onCancel={() => setAssignmentToDelete(null)}
        />
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Users className="text-[#00668F]" size={20} />
                <h3 className="text-base font-bold text-slate-900">Asignar Empleado al Cronograma</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Empleado / Personal de Nómina *</label>
                <CreatableSelect
                  value={empName}
                  onChange={(val) => {
                    const found = availableStaff.find(
                      (s) => s.name.toLowerCase() === val.toLowerCase() || `${s.name} (${s.role})` === val || s.id === val
                    );
                    if (found) {
                      setEmpName(found.name);
                      setEmpRole(found.role);
                    } else {
                      setEmpName(val);
                    }
                  }}
                  options={availableStaff.map((s) => {
                    const hasNov = getEmployeeActiveNovelty(s.name);
                    return {
                      id: s.id,
                      name: hasNov
                        ? `${s.name} (${s.role}) — ⚠️ En Novedad hasta ${hasNov.endDate}`
                        : `${s.name} (${s.role})`,
                    };
                  })}
                  placeholder="Seleccionar empleado..."
                />
                {empName && (() => {
                  const nov = getEmployeeActiveNovelty(empName);
                  const empObj = (employees || []).find((e: any) => (e.name || e.fullName || '').toLowerCase() === empName.toLowerCase());
                  const today = new Date().toISOString().split('T')[0];
                  const expiredDocs: string[] = [];
                  if ((empObj as any)?.heightsCertExpiry && (empObj as any).heightsCertExpiry < today) {
                    expiredDocs.push(`Alturas vencido (${(empObj as any).heightsCertExpiry})`);
                  }
                  if ((empObj as any)?.medicalExamExpiry && (empObj as any).medicalExamExpiry < today) {
                    expiredDocs.push(`Examen médico vencido (${(empObj as any).medicalExamExpiry})`);
                  }
                  if (!nov && expiredDocs.length === 0) return null;
                  return (
                    <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
                      ⚠️ {nov ? `Novedad activa (${nov.type}: ${nov.startDate} a ${nov.endDate})` : ''}
                      {nov && expiredDocs.length > 0 ? ' • ' : ''}
                      {expiredDocs.join(' • ')}
                    </div>
                  );
                })()}
              </div>

              {(() => {
                const selectedStaffNovelty = empName ? getEmployeeActiveNovelty(empName) : null;
                if (!selectedStaffNovelty) return null;
                return (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-amber-800">
                      <AlertCircle size={14} className="text-amber-600 shrink-0" />
                      <span>Alerta de Disponibilidad (Novedad Aprobada)</span>
                    </div>
                    <p className="text-[11px] text-amber-700">
                      <strong>{empName}</strong> cuenta con una novedad aprobada de tipo{' '}
                      <strong>{selectedStaffNovelty.typeLabel || selectedStaffNovelty.type}</strong> del{' '}
                      <strong>{selectedStaffNovelty.startDate}</strong> al{' '}
                      <strong>{selectedStaffNovelty.endDate}</strong> ({selectedStaffNovelty.daysCount} días).
                    </p>
                    <p className="text-[10px] text-amber-600 italic">
                      Puedes continuar con la asignación si el empleado prestará apoyo fuera del período de su descanso.
                    </p>
                  </div>
                );
              })()}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Cargo / Especialidad *</label>
                <input
                  type="text"
                  required
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Ubicación / Frente de Obra</label>
                <CreatableSelect
                  value={empLocation}
                  onChange={(val) => setEmpLocation(val)}
                  options={[
                    'Colombia',
                    'Bolivia',
                    'República Dominicana',
                    'Ecuador',
                    'Perú',
                    'Chile',
                    'Panamá',
                    'México',
                    'Taller Guayabal (Medellín)',
                    'Oficina Central Inteckno',
                  ]}
                  placeholder={projectLocation || 'Seleccionar frente o país...'}
                  allowCustomText={true}
                  inputClassName="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Semana Inicial</label>
                  <CreatableSelect
                    value={weekStart}
                    options={Array.from({ length: totalProjectWeeks }, (_, i) => {
                      const s = `S${String(i + 1).padStart(2, '0')}`;
                      return { id: s, name: s };
                    })}
                    onChange={(val) => setWeekStart(val || 'S01')}
                    placeholder="Semana inicial..."
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Semana Final</label>
                  <CreatableSelect
                    value={weekEnd}
                    options={Array.from({ length: totalProjectWeeks }, (_, i) => {
                      const s = `S${String(i + 1).padStart(2, '0')}`;
                      return { id: s, name: s };
                    })}
                    onChange={(val) => setWeekEnd(val || 'S12')}
                    placeholder="Semana final..."
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Porcentaje de Dedicación (%)</label>
                <CreatableSelect
                  value={String(allocPct)}
                  options={[
                    { id: '100', name: '100% - Tiempo Completo Exclusivo' },
                    { id: '50', name: '50% - Dedicación Compartida (Prorrateo)' },
                    { id: '25', name: '25% - Asesoría / Supervisión Parcial' },
                  ]}
                  onChange={(val) => setAllocPct(Number(val) || 100)}
                  placeholder="Dedicación..."
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 font-bold hover:bg-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#00668F] text-white font-bold hover:bg-[#005073] shadow-xs cursor-pointer active:scale-95"
                >
                  Confirmar Asignación
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
