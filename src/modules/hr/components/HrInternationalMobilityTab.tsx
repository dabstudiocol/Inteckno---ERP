import React, { useMemo, useState } from 'react';
import { Globe2, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP, getStoredTRM } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { evaluateInternationalAssignment } from '../engines/internationalMobilityEngine';
import type { AssignmentCurrency, InternationalAssignmentRecord } from '../../../types';

const CURRENCIES: Array<{ value: AssignmentCurrency; label: string }> = [
  { value: 'USD', label: 'USD (Dólar Estadounidense)' },
  { value: 'EUR', label: 'EUR (Euro)' },
  { value: 'PEN', label: 'PEN (Sol Peruano)' },
  { value: 'CLP', label: 'CLP (Peso Chileno)' },
  { value: 'MXN', label: 'MXN (Peso Mexicano)' },
  { value: 'COP', label: 'COP (Peso Colombiano)' },
];

export const HrInternationalMobilityTab: React.FC = () => {
  const {
    employees = [],
    projects = [],
    internationalAssignments = [],
    currentUser,
    saveInternationalAssignment,
  } = useErp();

  const [employeeId, setEmployeeId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [destinationCountry, setDestinationCountry] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [accumulatedDaysInYear, setAccumulatedDaysInYear] = useState<number>(0);
  const [currency, setCurrency] = useState<AssignmentCurrency>('USD');
  const [dailyPerDiemForeign, setDailyPerDiemForeign] = useState<number>(0);
  const [trmCOP, setTrmCOP] = useState<number>(() => getStoredTRM());
  const [visaStatus, setVisaStatus] =
    useState<InternationalAssignmentRecord['visaOrPermitStatus']>('vigente');
  const [ssStatus, setSsStatus] =
    useState<InternationalAssignmentRecord['socialSecurityCertificateStatus']>('vigente');

  const evaluation = useMemo(
    () =>
      evaluateInternationalAssignment({
        destinationCountry: destinationCountry || 'Destino',
        startDate,
        endDate,
        accumulatedDaysInYear,
        currency,
        dailyPerDiemForeign,
        trmCOP,
        visaOrPermitStatus: visaStatus,
        socialSecurityCertificateStatus: ssStatus,
      }),
    [
      destinationCountry,
      startDate,
      endDate,
      accumulatedDaysInYear,
      currency,
      dailyPerDiemForeign,
      trmCOP,
      visaStatus,
      ssStatus,
    ]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === employeeId);
    if (!emp || !destinationCountry.trim() || evaluation.plannedDays <= 0) return;

    const proj = projects.find((p) => p.id === projectId);
    const record: InternationalAssignmentRecord = {
      id: `MOV-${emp.id}-${startDate}`,
      employeeId: emp.id,
      employeeName: emp.name,
      employeeDocument: emp.documentId || '',
      destinationCountry: destinationCountry.trim(),
      ...(destinationCity.trim() ? { destinationCity: destinationCity.trim() } : {}),
      ...(proj ? { projectId: proj.id, costCenter: proj.code } : {}),
      startDate,
      endDate,
      plannedDays: evaluation.plannedDays,
      accumulatedDaysInYear,
      currency,
      dailyPerDiemForeign,
      trmCOP: evaluation.trmCOP,
      totalPerDiemCOP: evaluation.totalPerDiemCOP,
      taxResidencyAlert: evaluation.taxResidencyAlert,
      socialSecurityCertificateStatus: ssStatus,
      visaOrPermitStatus: visaStatus,
      status: 'planeada',
      createdBy: currentUser?.id || 'rrhh',
      createdAt: new Date().toISOString(),
    };

    saveInternationalAssignment(record);
    setEmployeeId('');
    setDestinationCountry('');
    setDestinationCity('');
    setStartDate('');
    setEndDate('');
    setDailyPerDiemForeign(0);
    setAccumulatedDaysInYear(0);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 rounded-2xl border border-slate-200">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
          <Globe2 size={17} className="text-[#00668F]" />
          Movilidad Internacional, Viáticos (TRM) y Residencia Fiscal
        </h3>
        <p className="text-xs text-slate-500">
          Control de asignaciones al exterior, conversión oficial vía TRM y alerta de permanencia (&ge; 183 días).
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Colaborador</label>
            <CreatableSelect
              options={employees.map((e) => ({ value: e.id, label: e.name }))}
              value={employeeId}
              onChange={(val) => setEmployeeId(val)}
              placeholder="Seleccionar colaborador..."
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">País Destino</label>
            <input
              type="text"
              value={destinationCountry}
              placeholder="Ej. Chile, Perú, México"
              onChange={(e) => setDestinationCountry(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
              required
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Proyecto Asociado (Opcional)</label>
            <CreatableSelect
              options={projects.map((p) => ({ value: p.id, label: `${p.code} — ${p.name}` }))}
              value={projectId}
              onChange={(val) => setProjectId(val)}
              placeholder="Seleccionar proyecto..."
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Fecha Inicio</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
              required
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Fecha Fin</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
              required
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Moneda</label>
            <CreatableSelect
              options={CURRENCIES}
              value={currency}
              onChange={(val) => setCurrency((val as AssignmentCurrency) || 'USD')}
              placeholder="Moneda..."
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Viático Diario</label>
            <input
              type="number"
              min={0}
              value={dailyPerDiemForeign || ''}
              placeholder="0"
              onChange={(e) => setDailyPerDiemForeign(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">TRM (COP)</label>
            <input
              type="number"
              min={0}
              value={trmCOP || ''}
              placeholder="0"
              onChange={(e) => setTrmCOP(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Días Acumulados Año</label>
            <input
              type="number"
              min={0}
              value={accumulatedDaysInYear || ''}
              placeholder="0"
              onChange={(e) => setAccumulatedDaysInYear(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Estado Visa / Permiso</label>
            <select
              value={visaStatus}
              onChange={(e) => setVisaStatus(e.target.value as InternationalAssignmentRecord['visaOrPermitStatus'])}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
            >
              <option value="vigente">Vigente</option>
              <option value="en_tramite">En Trámite</option>
              <option value="vencido">Vencido</option>
              <option value="no_requiere">No Requiere</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Seguridad Social / ARL Exterior</label>
            <select
              value={ssStatus}
              onChange={(e) => setSsStatus(e.target.value as InternationalAssignmentRecord['socialSecurityCertificateStatus'])}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
            >
              <option value="vigente">Vigente</option>
              <option value="pendiente">Pendiente</option>
              <option value="no_aplica">No Aplica</option>
            </select>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-4">
            <span>Días Misión: <strong>{evaluation.plannedDays}</strong></span>
            <span>Acumulado Anual: <strong>{evaluation.projectedAnnualDays}d</strong></span>
            <span>Total Viáticos: <strong className="text-[#00668F]">{formatCOP(evaluation.totalPerDiemCOP)}</strong></span>
            {evaluation.taxResidencyAlert && (
              <span className="text-amber-700 font-bold flex items-center gap-1">
                <AlertTriangle size={13} /> Alerta Residencia Fiscal (&ge; 183d)
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={!employeeId || !destinationCountry.trim() || evaluation.plannedDays <= 0}
            className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] disabled:opacity-50 text-white font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> Registrar Asignación
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        {internationalAssignments.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            <Globe2 size={28} className="mx-auto mb-2 text-slate-300" />
            Sin asignaciones internacionales registradas.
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
                <th className="p-3 text-left">Destino</th>
                <th className="p-3 text-left">Fechas</th>
                <th className="p-3 text-right">Viáticos (COP)</th>
                <th className="p-3 text-center">Cumplimiento</th>
              </tr>
            </thead>
            <tbody>
              {internationalAssignments.map((a) => (
                <tr key={a.id} className="border-b border-slate-100">
                  <td className="p-3 font-bold text-slate-900">{a.employeeName}</td>
                  <td className="p-3">{a.destinationCountry}{a.destinationCity ? ` (${a.destinationCity})` : ''}</td>
                  <td className="p-3">{a.startDate} → {a.endDate} ({a.plannedDays}d)</td>
                  <td className="p-3 text-right font-bold text-[#00668F]">{formatCOP(a.totalPerDiemCOP)}</td>
                  <td className="p-3 text-center">
                    {a.taxResidencyAlert ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <AlertTriangle size={11} /> Fiscal 183d
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold inline-flex items-center gap-1">
                        <CheckCircle2 size={11} /> En regla
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
