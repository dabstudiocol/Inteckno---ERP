import React, { useState, useMemo, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../core/services/bloqueB2Repositories';
import { Award, CalendarCheck, Users, DollarSign, Plus, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { formatCOP } from '../../core/services/trmService';

interface WorkerCert {
  id: string;
  employeeName: string;
  certType: string;
  expiresAt: string;
}

interface VacationRequest {
  id: string;
  employeeName: string;
  startDate: string;
  endDate: string;
  days: number;
  status: 'aprobada' | 'pendiente';
}

const CERT_TYPES = [
  'Alturas Autorizado/Coordinador',
  'Rescate en Alturas',
  'ASNT Nivel I/II/III',
  'AWS Soldadura',
  'LOTO Bloqueo/Etiquetado',
  'Examen Médico Énfasis Alturas',
  'Conducción Defensiva',
];

export const Sprint16HrOperationsPanel: React.FC = () => {
  const { employees, notify } = useErp();
  const [tab, setTab] = useState<'certs' | 'vacaciones' | 'pila'>('certs');

  // 1. Multi-Certificaciones STC
  const [certs, setCerts] = useState<WorkerCert[]>([]);
  const [certEmp, setCertEmp] = useState('');
  const [certType, setCertType] = useState(CERT_TYPES[0]);
  const [certExp, setCertExp] = useState('');

  useEffect(() => {
    const u1 = subscribeGranularCollection<WorkerCert>('certificaciones_personal', setCerts);
    const u2 = subscribeGranularCollection<VacationRequest>('solicitudes_vacaciones', setVacations);
    return () => { u1(); u2(); };
  }, []);

  const handleAddCert = async () => {
    if (!certEmp.trim() || !certExp) return;
    await saveGranularRecord('certificaciones_personal', {
      id: `wc-${Date.now()}`,
      employeeName: certEmp.trim(),
      certType,
      expiresAt: certExp,
    }, undefined, 'REGISTRAR_CERTIFICACION');
    setCertEmp('');
    setCertExp('');
    notify('success', 'Certificación STC', 'Certificación guardada en la nube con alerta 60/30/15/0d.');
  };

  // 2. Vacaciones (1.25 días/mes + bloqueo de traslapes)
  const [vacations, setVacations] = useState<VacationRequest[]>([]);
  const [vacEmp, setVacEmp] = useState('');
  const [vacStart, setVacStart] = useState('');
  const [vacEnd, setVacEnd] = useState('');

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
    await saveGranularRecord('solicitudes_vacaciones', {
      id: `vac-${Date.now()}`,
      employeeName: vacEmp.trim(),
      startDate: vacStart,
      endDate: vacEnd,
      days,
      status: 'aprobada',
    }, undefined, 'APROBAR_VACACIONES');
    setVacEmp('');
    setVacStart('');
    setVacEnd('');
    notify('success', 'Vacaciones', `Solicitud aprobada y guardada (${days} días).`);
  };

  // 3. Pre-Nómina PILA (Factor 1.52 / 210h)
  const pilaRows = useMemo(() => {
    return employees.map((e) => {
      const base = Number((e as any).salary) || 0;
      const loaded = base * 1.52;
      const hourly = loaded / 210;
      return { id: e.id, name: e.name, base, loaded, hourly };
    });
  }, [employees]);

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          Talento Humano Operativo, Multi-Certificaciones & Nómina PILA
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'certs', label: 'Multi-Certificaciones STC', icon: Award },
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

      {tab === 'certs' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={certEmp} placeholder="Trabajador" onChange={(e) => setCertEmp(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <select value={certType} onChange={(e) => setCertType(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              {CERT_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input type="date" value={certExp} onChange={(e) => setCertExp(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddCert} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Registrar Certificación
            </button>
          </div>
          {certs.map((c) => {
            const daysLeft = Math.ceil((new Date(c.expiresAt).getTime() - new Date(today).getTime()) / (1000 * 3600 * 24));
            const expired = daysLeft <= 0;
            const warn = daysLeft > 0 && daysLeft <= 30;
            return (
              <div key={c.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                <span className="font-bold text-slate-800">{c.employeeName} — {c.certType}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${expired ? 'bg-red-100 text-red-800' : warn ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  {expired ? 'VENCIDA (BLOQUEO CAMPO)' : `Vence en ${daysLeft}d (${c.expiresAt})`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'vacaciones' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={vacEmp} placeholder="Colaborador" onChange={(e) => setVacEmp(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="date" value={vacStart} onChange={(e) => setVacStart(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="date" value={vacEnd} onChange={(e) => setVacEnd(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddVacation} className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer">
              Aprobar (Anti-Traslape)
            </button>
          </div>
          {vacations.map((v) => (
            <div key={v.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
              <span className="font-bold text-slate-800">{v.employeeName}: {v.startDate} → {v.endDate} ({v.days} días)</span>
              <span className="text-emerald-700 font-bold flex items-center gap-1"><CheckCircle2 size={13} /> Aprobada</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'pila' && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs table-fixed">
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
