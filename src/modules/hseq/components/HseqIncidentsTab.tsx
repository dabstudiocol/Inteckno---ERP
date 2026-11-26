import React, { useState, useEffect, useMemo } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { AlertTriangle, Plus, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { CapaAction, HseqIncident, HseqIncidentType } from '../../../types/hseq';
import { computeRes0312Indicators } from '../engines/hseqEngine';
import { SmartEmployeeSelect } from '../../../components/common/SmartEmployeeSelect';

interface HseqIncidentsTabProps {
  projectId?: string;
}

export const HseqIncidentsTab: React.FC<HseqIncidentsTabProps> = ({ projectId }) => {
  const { employees = [], currentUser, notify } = useErp();
  const [incidents, setIncidents] = useState<HseqIncident[]>([]);

  // Parámetros base para indicadores Res. 0312
  const [totalWorkers, setTotalWorkers] = useState<number>(employees.length || 0);
  const [totalHoursWorked, setTotalHoursWorked] = useState<number>(0);

  // Form incidente
  const [date, setDate] = useState('');
  const [incType, setIncType] = useState<HseqIncidentType>('incidente_casi_accidente');
  const [severity, setSeverity] = useState<HseqIncident['severity']>('sin_lesion');
  const [affectedId, setAffectedId] = useState('');
  const [affectedName, setAffectedName] = useState('');
  const [lostWorkDays, setLostWorkDays] = useState<number>(0);
  const [furatNumber, setFuratNumber] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    const u = subscribeGranularCollection<HseqIncident>('hseq_incidents', setIncidents);
    return () => u();
  }, []);

  useEffect(() => {
    if (employees.length > 0 && totalWorkers === 0) {
      setTotalWorkers(employees.length);
    }
  }, [employees.length, totalWorkers]);

  const filteredIncidents = useMemo(
    () => incidents.filter((i) => !projectId || i.projectId === projectId),
    [incidents, projectId]
  );

  const indicators = useMemo(
    () => computeRes0312Indicators(filteredIncidents, totalWorkers, totalHoursWorked),
    [filteredIncidents, totalWorkers, totalHoursWorked]
  );

  const handleCreateIncident = async () => {
    if (!date || !description.trim()) {
      notify('urgent', 'Incidentes ATEL', 'Fecha y descripción del evento son obligatorios.');
      return;
    }
    const payload: HseqIncident = {
      id: `inc-${Date.now()}`,
      ...(projectId ? { projectId } : {}),
      date,
      type: incType,
      severity,
      ...(affectedId ? { affectedEmployeeId: affectedId } : {}),
      ...(affectedName.trim() ? { affectedEmployeeName: affectedName.trim() } : {}),
      description: description.trim(),
      lostWorkDays: Math.max(0, lostWorkDays),
      reportedToArl: Boolean(furatNumber.trim()),
      ...(furatNumber.trim() ? { furatNumber: furatNumber.trim() } : {}),
      investigationClosed: false,
      reportedBy: currentUser?.id || 'USR-SYSTEM',
    };
    await saveGranularRecord(
      'hseq_incidents',
      payload,
      currentUser?.name,
      'REPORTAR_INCIDENTE_ATEL',
      currentUser?.id
    );
    setDate('');
    setLostWorkDays(0);
    setFuratNumber('');
    setDescription('');
    setAffectedId('');
    setAffectedName('');
    notify('success', 'ATEL / FURAT', 'Evento registrado en hseq_incidents.');
  };

  const handleCreateLinkedCapa = async (inc: HseqIncident) => {
    const capaId = `capa-inc-${Date.now()}`;
    const due = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);
    const capa: CapaAction & { openedBy?: string } = {
      id: capaId,
      nonConformityId: inc.id,
      actionType: 'correctiva',
      description: `Investigación Res. 1401 (${inc.date}): ${inc.description}`,
      responsibleId: currentUser?.id || 'USR-HSEQ',
      responsibleName: currentUser?.name || 'Coordinador HSEQ',
      dueDate: due,
      status: 'en_progreso',
      openedBy: currentUser?.id || 'USR-SYSTEM',
    };
    await saveGranularRecord('capa_actions', capa, currentUser?.name, 'CREAR_CAPA_DESDE_INCIDENTE', currentUser?.id);
    await saveGranularRecord(
      'hseq_incidents',
      { ...inc, linkedCapaId: capaId },
      currentUser?.name,
      'VINCULAR_CAPA_INCIDENTE',
      currentUser?.id
    );
    notify('success', 'CAPA Vinculada', `Acción ${capaId} creada y vinculada al evento ${inc.id}.`);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#0B1E38]">
            Incidentes ATEL, FURAT (Res. 1401) & Indicadores Resolución 0312/2019
          </h3>
          <p className="text-[11px] text-slate-500">
            Cálculo en tiempo real de Índice de Frecuencia (IF), Severidad (IS), ILI y Tasa de Accidentalidad
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="text-slate-600 font-semibold">Trabajadores:</label>
          <input
            type="number"
            min={0}
            value={totalWorkers || ''}
            onChange={(e) => setTotalWorkers(Number(e.target.value) || 0)}
            placeholder="0"
            className="w-20 px-2 py-1 border border-slate-300 rounded-lg bg-white"
          />
          <label className="text-slate-600 font-semibold">HHT (Horas Hombre):</label>
          <input
            type="number"
            min={0}
            value={totalHoursWorked || ''}
            onChange={(e) => setTotalHoursWorked(Number(e.target.value) || 0)}
            placeholder="0"
            className="w-24 px-2 py-1 border border-slate-300 rounded-lg bg-white"
          />
        </div>
      </div>

      {/* Tablero KPIs Res. 0312 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
        {[
          { label: 'Accidentes Trabajo', val: indicators.totalAccidents, cls: 'text-[#0B1E38]' },
          { label: 'Días Perdidos', val: indicators.totalLostDays, cls: 'text-rose-700' },
          { label: 'Índice Frecuencia (IF)', val: indicators.frequencyIndex, cls: 'text-[#00668F]' },
          { label: 'Índice Severidad (IS)', val: indicators.severityIndex, cls: 'text-amber-700' },
          { label: 'ILI / Tasa (%)', val: `${indicators.ili} / ${indicators.accidentRatePercent}%`, cls: 'text-emerald-700' },
        ].map((k) => (
          <div key={k.label} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold text-slate-500 uppercase block">{k.label}</span>
            <span className={`text-base font-extrabold ${k.cls}`}>{k.val}</span>
          </div>
        ))}
      </div>

      {/* Formulario de reporte */}
      <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
        <div>
          <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Fecha Evento *</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Tipo Evento</label>
          <select value={incType} onChange={(e) => setIncType(e.target.value as HseqIncidentType)} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
            <option value="incidente_casi_accidente">Incidente / Casi Accidente</option>
            <option value="accidente_trabajo">Accidente de Trabajo (AT)</option>
            <option value="enfermedad_laboral">Enfermedad Laboral (EL)</option>
            <option value="emergencia_ambiental">Emergencia Ambiental</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Severidad</label>
          <select value={severity} onChange={(e) => setSeverity(e.target.value as HseqIncident['severity'])} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
            <option value="sin_lesion">Sin Lesión</option>
            <option value="leve">Leve</option>
            <option value="grave">Grave</option>
            <option value="mortal">Mortal</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <SmartEmployeeSelect
            label="Trabajador Afectado (opcional)"
            value={affectedName}
            onChange={(id, emp) => {
              setAffectedId(emp?.employeeId || id);
              setAffectedName(emp?.name || '');
            }}
            placeholder="Seleccionar colaborador..."
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Días Perdidos</label>
          <input type="number" min={0} value={lostWorkDays || ''} onChange={(e) => setLostWorkDays(Number(e.target.value) || 0)} placeholder="0" className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
        </div>
        <input value={furatNumber} onChange={(e) => setFuratNumber(e.target.value)} placeholder="Radicado FURAT ARL (opcional)" className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
        <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Descripción del evento ATEL *" className="md:col-span-3 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
        <button type="button" onClick={handleCreateIncident} className="px-4 py-2 bg-[#00668F] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer h-[36px]">
          <Plus size={14} /> Reportar Evento
        </button>
      </div>

      {/* Lista de eventos */}
      <div className="space-y-1.5">
        {filteredIncidents.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">Sin incidentes o accidentes reportados en `hseq_incidents`.</p>
        ) : (
          filteredIncidents.map((inc) => (
            <div key={inc.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <AlertTriangle size={13} className={inc.type === 'accidente_trabajo' ? 'text-rose-600' : 'text-amber-600'} />
                  <span className="font-bold text-slate-800">{inc.description}</span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">{inc.severity}</span>
                  {inc.furatNumber && <span className="font-mono text-[10px] text-[#00668F]">FURAT: {inc.furatNumber}</span>}
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Fecha: {inc.date} · Días perdidos: {inc.lostWorkDays} {inc.affectedEmployeeName ? `· Afectado: ${inc.affectedEmployeeName}` : ''}
                </p>
              </div>
              {inc.linkedCapaId ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                  <CheckCircle2 size={12} /> CAPA: {inc.linkedCapaId}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleCreateLinkedCapa(inc)}
                  className="px-3 py-1.5 rounded-lg bg-[#0B1E38] text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <ShieldCheck size={12} /> Crear CAPA vinculada
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
