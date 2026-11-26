import React, { useState, useMemo, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../core/services/bloqueB2Repositories';
import { CalendarCheck, DollarSign, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { formatCOP } from '../../core/services/trmService';
import { calculateColombiaHourlyRateCOP } from '../eam/engines/eamEngine';

interface VacationRequest {
  id: string;
  employeeName: string;
  startDate: string;
  endDate: string;
  days: number;
  status: 'aprobada' | 'pendiente';
  userId?: string;
}

export const Sprint16HrOperationsPanel: React.FC = () => {
  const { employees, currentUser, notify, navigateWithContext } = useErp();
  const [tab, setTab] = useState<'vacaciones' | 'pila'>('vacaciones');
  const [vacations, setVacations] = useState<VacationRequest[]>([]);
  const [vacEmp, setVacEmp] = useState('');
  const [vacStart, setVacStart] = useState('');
  const [vacEnd, setVacEnd] = useState('');

  useEffect(() => {
    const unsub = subscribeGranularCollection<VacationRequest>('vacation_requests', setVacations);
    return () => { unsub(); };
  }, []);

  const handleAddVacation = async () => {
    if (!vacEmp.trim() || !vacStart || !vacEnd) return;
    const overlap = vacations.some(
      (v) => v.employeeName.toLowerCase() === vacEmp.trim().toLowerCase() && !(vacEnd < v.startDate || vacStart > v.endDate)
    );
    if (overlap) {
      notify('urgent', 'Traslape Bloqueado', 'Ya existen vacaciones aprobadas para este colaborador en esas fechas.');
      return;
    }
    const d1 = new Date(vacStart).getTime();
    const d2 = new Date(vacEnd).getTime();
    const days = Math.max(1, Math.round((d2 - d1) / (1000 * 3600 * 24)) + 1);
    await saveGranularRecord(
      'vacation_requests',
      {
        id: `vac-${Date.now()}`,
        employeeName: vacEmp.trim(),
        startDate: vacStart,
        endDate: vacEnd,
        days,
        status: 'pendiente',
        userId: currentUser?.id || '',
      },
      undefined,
      'SOLICITAR_VACACIONES'
    );
    setVacEmp('');
    setVacStart('');
    setVacEnd('');
    notify('success', 'Vacaciones', `Solicitud registrada (${days} días) para aprobación con segregación de funciones.`);
  };

  const pilaRows = useMemo(() => {
    return employees.map((e) => {
      const base = Number(e.baseSalaryCOP || e.monthlyBaseSalary || 0);
      const factor = Number(e.customFactorPrestacional) || 1.52;
      const loaded = Math.round(base * factor);
      const hourly = Number(e.customHourlyRateCOP) > 0
        ? Number(e.customHourlyRateCOP)
        : calculateColombiaHourlyRateCOP(base, factor, 210);
      return { id: e.id, name: e.name, base, loaded, hourly };
    });
  }, [employees]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          Talento Humano Operativo & Pre-Nómina PILA
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigateWithContext('hseq', 'open_permits')}
            className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
          >
            <ShieldCheck size={13} /> Certificados y EPP en HSEQ
          </button>
          {[
            { id: 'vacaciones', label: 'Vacaciones (1.25d/mes)', icon: CalendarCheck },
            { id: 'pila', label: 'Pre-Nómina & PILA', icon: DollarSign },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  tab === t.id ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Icon size={13} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'vacaciones' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={vacEmp} placeholder="Colaborador" onChange={(e) => setVacEmp(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="date" value={vacStart} onChange={(e) => setVacStart(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="date" value={vacEnd} onChange={(e) => setVacEnd(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddVacation} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">
              Radicar (Anti-Traslape)
            </button>
          </div>
          {vacations.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">Sin solicitudes de vacaciones registradas.</p>
          ) : (
            vacations.map((v) => (
              <div key={v.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
                <span className="font-bold text-slate-800">{v.employeeName}: {v.startDate} → {v.endDate} ({v.days} días)</span>
                <span className="text-emerald-700 font-bold flex items-center gap-1"><CheckCircle2 size={13} /> {v.status}</span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'pila' && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs table-fixed">
            <colgroup>
              <col className="w-2/5" />
              <col className="w-1/5" />
              <col className="w-1/5" />
              <col className="w-1/5" />
            </colgroup>
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="text-left p-2.5">Colaborador</th>
                <th className="text-right p-2.5">Salario Base</th>
                <th className="text-right p-2.5">Costo Real (x1.52)</th>
                <th className="text-right p-2.5">Valor Hora (210h)</th>
              </tr>
            </thead>
            <tbody>
              {pilaRows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100">
                  <td className="p-2.5 font-bold text-slate-800">{r.name}</td>
                  <td className="p-2.5 text-right">{formatCOP(r.base)}</td>
                  <td className="p-2.5 text-right font-bold text-[#00668F]">{formatCOP(r.loaded)}</td>
                  <td className="p-2.5 text-right">{formatCOP(r.hourly)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
