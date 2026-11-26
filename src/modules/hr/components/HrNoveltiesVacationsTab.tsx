import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Check,
  X,
  Trash2,
  Palmtree,
  Search,
  ShieldAlert,
  Pencil,
} from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import type { EmployeeRecord, PayrollNovelty, PayrollNoveltyType } from '../../../types';

const NOVELTY_TYPE_OPTIONS: Array<{ value: PayrollNoveltyType; label: string }> = [
  { value: 'vacaciones', label: 'Vacaciones Anuales' },
  { value: 'compensatorio', label: 'Día Compensatorio' },
  { value: 'incapacidad_general', label: 'Incapacidad General (EPS)' },
  { value: 'incapacidad_laboral', label: 'Incapacidad Laboral (ARL)' },
  { value: 'licencia_remunerada', label: 'Licencia Remunerada' },
  { value: 'licencia_no_remunerada', label: 'Licencia No Remunerada' },
  { value: 'permiso_medico', label: 'Permiso / Cita Médica' },
  { value: 'calamidad', label: 'Calamidad Doméstica' },
  { value: 'dia_familia', label: 'Día de la Familia (Ley 1857)' },
];

export const HrNoveltiesVacationsTab: React.FC = () => {
  const {
    employees = [],
    novelties = [],
    currentUser,
    requestPayrollNovelty,
    approvePayrollNovelty,
    rejectPayrollNovelty,
    deletePayrollNovelty,
    updateEmployee,
    notify,
  } = useErp();

  const [noveltyView, setNoveltyView] = useState<'historial' | 'balance'>('historial');
  const [noveltySearch, setNoveltySearch] = useState('');
  const [noveltyStatusFilter, setNoveltyStatusFilter] = useState('all');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [noveltyToDelete, setNoveltyToDelete] = useState<PayrollNovelty | null>(null);

  const [noveltyEmpId, setNoveltyEmpId] = useState('');
  const [noveltyType, setNoveltyType] = useState<PayrollNoveltyType>('vacaciones');
  const [noveltyStartDate, setNoveltyStartDate] = useState('');
  const [noveltyEndDate, setNoveltyEndDate] = useState('');
  const [noveltyDaysCount, setNoveltyDaysCount] = useState<number>(0);
  const [noveltyJustification, setNoveltyJustification] = useState('');

  const [adjustingEmp, setAdjustingEmp] = useState<EmployeeRecord | null>(null);
  const [vacAvailableInput, setVacAvailableInput] = useState<number>(0);
  const [vacReasonInput, setVacReasonInput] = useState('');

  useEffect(() => {
    if (noveltyStartDate && noveltyEndDate) {
      const d1 = new Date(noveltyStartDate);
      const d2 = new Date(noveltyEndDate);
      if (!Number.isNaN(d1.getTime()) && !Number.isNaN(d2.getTime()) && d2 >= d1) {
        setNoveltyDaysCount(Math.round((d2.getTime() - d1.getTime()) / 86_400_000) + 1);
      }
    }
  }, [noveltyStartDate, noveltyEndDate]);

  const filteredNovelties = useMemo(() => {
    const q = noveltySearch.trim().toLowerCase();
    return novelties.filter((n) => {
      const matchSearch =
        !q ||
        n.employeeName.toLowerCase().includes(q) ||
        (n.documentId || '').toLowerCase().includes(q) ||
        n.justification.toLowerCase().includes(q);
      const matchStatus = noveltyStatusFilter === 'all' || n.status === noveltyStatusFilter;
      return matchSearch && matchStatus;
    });
  }, [novelties, noveltySearch, noveltyStatusFilter]);

  const totalVacationDays = useMemo(
    () => employees.reduce((sum, emp) => sum + (Number(emp.vacationDaysAvailable) || 0), 0),
    [employees]
  );
  const pendingCount = useMemo(
    () => novelties.filter((n) => n.status === 'solicitada').length,
    [novelties]
  );

  const isSelfNovelty = (n: PayrollNovelty): boolean => {
    const novUserId = (n as PayrollNovelty & { userId?: string }).userId;
    return Boolean(
      (novUserId && currentUser?.id && novUserId === currentUser.id) ||
        (currentUser?.employeeId && n.employeeId === currentUser.employeeId) ||
        (currentUser?.nationalId && n.documentId && n.documentId === currentUser.nationalId)
    );
  };

  const handleCreateNovelty = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === noveltyEmpId);
    if (!emp || !noveltyStartDate || !noveltyEndDate || noveltyDaysCount <= 0) return;

    requestPayrollNovelty({
      employeeId: emp.id,
      employeeName: emp.name,
      documentId: emp.documentId,
      type: noveltyType,
      typeLabel: NOVELTY_TYPE_OPTIONS.find((t) => t.value === noveltyType)?.label || noveltyType,
      startDate: noveltyStartDate,
      endDate: noveltyEndDate,
      daysCount: noveltyDaysCount,
      justification: noveltyJustification.trim() || 'Sin observaciones adicionales.',
      impactsAvailability: true,
    });

    setIsNewModalOpen(false);
    setNoveltyEmpId('');
    setNoveltyStartDate('');
    setNoveltyEndDate('');
    setNoveltyDaysCount(0);
    setNoveltyJustification('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900">Novedades de Nómina, Licencias y Vacaciones</h3>
          <p className="text-xs text-slate-500">
            Control de ausentismo con segregación de funciones (SoD) en aprobaciones.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setNoveltyView(noveltyView === 'historial' ? 'balance' : 'historial')}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-bold cursor-pointer"
          >
            {noveltyView === 'historial' ? 'Ver Saldos de Vacaciones' : 'Ver Historial de Novedades'}
          </button>
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> Radicar Novedad
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Solicitudes Pendientes</span>
          <p className="text-xl font-extrabold text-amber-700 mt-1">{pendingCount}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Total Novedades</span>
          <p className="text-xl font-extrabold text-slate-900 mt-1">{novelties.length}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200">
          <span className="text-[11px] font-bold text-slate-500 uppercase">Días Vacaciones Disponibles</span>
          <p className="text-xl font-extrabold text-[#00668F] mt-1">{totalVacationDays}</p>
        </div>
      </div>

      {noveltyView === 'historial' ? (
        <>
          <div className="flex flex-col sm:flex-row gap-2 bg-white p-3 rounded-2xl border border-slate-200">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={noveltySearch}
                onChange={(e) => setNoveltySearch(e.target.value)}
                placeholder="Buscar por colaborador o justificación..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <select
              value={noveltyStatusFilter}
              onChange={(e) => setNoveltyStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              <option value="all">Todos los Estados</option>
              <option value="solicitada">Solicitadas</option>
              <option value="aprobada">Aprobadas</option>
              <option value="rechazada">Rechazadas</option>
            </select>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
            {filteredNovelties.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <Palmtree size={28} className="mx-auto mb-2 text-slate-300" />
                No hay novedades registradas.
              </div>
            ) : (
              <table className="w-full text-xs table-fixed">
                <colgroup>
                  <col className="w-1/4" />
                  <col className="w-1/5" />
                  <col className="w-1/5" />
                  <col className="w-1/6" />
                  <col className="w-1/6" />
                </colgroup>
                <thead>
                  <tr className="bg-[#0B1E38] text-white">
                    <th className="p-3 text-left">Colaborador</th>
                    <th className="p-3 text-left">Tipo</th>
                    <th className="p-3 text-left">Fechas / Días</th>
                    <th className="p-3 text-center">Estado</th>
                    <th className="p-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredNovelties.map((nov) => {
                    const selfReq = isSelfNovelty(nov);
                    return (
                      <tr key={nov.id} className="border-b border-slate-100">
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{nov.employeeName}</div>
                          <div className="text-[11px] text-slate-500 truncate">{nov.justification}</div>
                        </td>
                        <td className="p-3 font-semibold text-slate-800">{nov.typeLabel || nov.type}</td>
                        <td className="p-3">{nov.startDate} → {nov.endDate} ({nov.daysCount}d)</td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            nov.status === 'aprobada'
                              ? 'bg-emerald-100 text-emerald-800'
                              : nov.status === 'rechazada'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {nov.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {nov.status === 'solicitada' && (
                              <>
                                <button
                                  type="button"
                                  disabled={selfReq}
                                  title={selfReq ? 'Segregación de Funciones: no puedes aprobar tu propia solicitud' : 'Aprobar'}
                                  onClick={() => approvePayrollNovelty(nov.id, currentUser?.name || 'RRHH')}
                                  className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 cursor-pointer"
                                >
                                  {selfReq ? <ShieldAlert size={14} /> : <Check size={14} />}
                                </button>
                                <button
                                  type="button"
                                  disabled={selfReq}
                                  onClick={() => rejectPayrollNovelty(nov.id, currentUser?.name || 'RRHH')}
                                  className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 disabled:opacity-40 cursor-pointer"
                                  title="Rechazar"
                                >
                                  <X size={14} />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setNoveltyToDelete(nov)}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Eliminar"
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
        </>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-xs table-fixed">
            <colgroup>
              <col className="w-2/5" />
              <col className="w-1/5" />
              <col className="w-1/5" />
              <col className="w-1/5" />
            </colgroup>
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="p-3 text-left">Colaborador</th>
                <th className="p-3 text-right">Días Disponibles</th>
                <th className="p-3 text-right">Días Disfrutados</th>
                <th className="p-3 text-right">Ajustar Saldo</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id} className="border-b border-slate-100">
                  <td className="p-3 font-bold text-slate-900">{emp.name}</td>
                  <td className="p-3 text-right font-bold text-[#00668F]">{emp.vacationDaysAvailable || 0}</td>
                  <td className="p-3 text-right">{emp.vacationDaysTaken || 0}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjustingEmp(emp);
                        setVacAvailableInput(emp.vacationDaysAvailable || 0);
                        setVacReasonInput('');
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Pencil size={12} /> Ajustar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Radicar Novedad de Nómina / Vacaciones</h3>
              <button type="button" onClick={() => setIsNewModalOpen(false)} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateNovelty} className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Colaborador</label>
                  <CreatableSelect
                    options={employees.map((e) => ({ value: e.id, label: e.name }))}
                    value={noveltyEmpId}
                    onChange={(val) => setNoveltyEmpId(val)}
                    placeholder="Seleccionar colaborador..."
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tipo de Novedad</label>
                  <CreatableSelect
                    options={NOVELTY_TYPE_OPTIONS}
                    value={noveltyType}
                    onChange={(val) => setNoveltyType((val as PayrollNoveltyType) || 'vacaciones')}
                    placeholder="Seleccionar tipo..."
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fecha Inicio</label>
                  <input type="date" value={noveltyStartDate} onChange={(e) => setNoveltyStartDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fecha Fin</label>
                  <input type="date" value={noveltyEndDate} onChange={(e) => setNoveltyEndDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" required />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Días</label>
                  <input type="number" min={1} value={noveltyDaysCount || ''} placeholder="0" onChange={(e) => setNoveltyDaysCount(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Justificación / Observaciones</label>
                <textarea value={noveltyJustification} onChange={(e) => setNoveltyJustification(e.target.value)} rows={2} placeholder="Detalle de la solicitud..." className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={() => setIsNewModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer">Radicar Novedad</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {adjustingEmp && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold">Ajustar Saldo de Vacaciones — {adjustingEmp.name}</h3>
              <button type="button" onClick={() => setAdjustingEmp(null)} className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X size={16} /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Días Disponibles</label>
                <input type="number" min={0} step="0.5" value={vacAvailableInput || ''} placeholder="0" onChange={(e) => setVacAvailableInput(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Motivo del Ajuste</label>
                <input type="text" value={vacReasonInput} placeholder="Ej. Corte anual de vacaciones" onChange={(e) => setVacReasonInput(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAdjustingEmp(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer">Cancelar</button>
                <button
                  type="button"
                  onClick={() => {
                    updateEmployee(adjustingEmp.id, { vacationDaysAvailable: vacAvailableInput });
                    notify('success', 'Saldo Actualizado', `${adjustingEmp.name}: ${vacAvailableInput} días disponibles.`);
                    setAdjustingEmp(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer"
                >
                  Guardar Saldo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={!!noveltyToDelete}
        onClose={() => setNoveltyToDelete(null)}
        onConfirm={() => {
          if (noveltyToDelete) {
            deletePayrollNovelty(noveltyToDelete.id);
            setNoveltyToDelete(null);
          }
        }}
        title="Eliminar Novedad"
        itemName={noveltyToDelete ? `${noveltyToDelete.typeLabel || noveltyToDelete.type} - ${noveltyToDelete.employeeName}` : ''}
        requireConfirmWord={true}
        message="¿Confirmas eliminar este registro de novedad de nómina?"
      />
    </div>
  );
};
