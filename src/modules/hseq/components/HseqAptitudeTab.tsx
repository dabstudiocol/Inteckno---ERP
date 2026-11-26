import React, { useState, useEffect, useMemo } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { HeartPulse, ShieldCheck, Plus, AlertTriangle, CheckCircle2, Lock } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import {
  MedicalAptitude,
  MedicalAptitudeConcept,
  WorkerCertification,
} from '../../../types/hseq';
import { SmartEmployeeSelect } from '../../../components/common/SmartEmployeeSelect';

function getExpiryBadge(validUntil: string, today: string) {
  if (!validUntil || validUntil < today) {
    return { label: 'Vencido', cls: 'bg-rose-100 text-rose-800' };
  }
  const diffDays = Math.ceil(
    (new Date(validUntil).getTime() - new Date(today).getTime()) / 86400000
  );
  if (diffDays <= 30) {
    return { label: `Por vencer (${diffDays}d)`, cls: 'bg-amber-100 text-amber-800' };
  }
  return { label: 'Vigente', cls: 'bg-emerald-100 text-emerald-800' };
}

export const HseqAptitudeTab: React.FC = () => {
  const { currentUser, notify } = useErp();
  const [subTab, setSubTab] = useState<'aptitudes' | 'certificaciones'>('aptitudes');

  const [aptitudes, setAptitudes] = useState<MedicalAptitude[]>([]);
  const [certs, setCerts] = useState<WorkerCertification[]>([]);

  // Form Aptitud Médica (Cero campos clínicos Ley 1581)
  const [empId, setEmpId] = useState('');
  const [empName, setEmpName] = useState('');
  const [examType, setExamType] = useState<MedicalAptitude['examType']>('alturas');
  const [concept, setConcept] = useState<MedicalAptitudeConcept>('APTO');
  const [examDate, setExamDate] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [restrictionsSummary, setRestrictionsSummary] = useState('');
  const [ipsName, setIpsName] = useState('');
  const [certificateEdmsId, setCertificateEdmsId] = useState('');

  // Form Certificación Técnica
  const [certEmpId, setCertEmpId] = useState('');
  const [certEmpName, setCertEmpName] = useState('');
  const [certType, setCertType] = useState('Trabajo en Alturas — Nivel Avanzado / Reentrenamiento');
  const [certIssuedAt, setCertIssuedAt] = useState('');
  const [certExpiresAt, setCertExpiresAt] = useState('');

  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const u1 = subscribeGranularCollection<MedicalAptitude>('medical_aptitudes', setAptitudes);
    const u2 = subscribeGranularCollection<WorkerCertification>('worker_certifications', setCerts);
    return () => {
      u1();
      u2();
    };
  }, []);

  const expiringCount = useMemo(() => {
    const expiredOrSoon = (d?: string) => {
      if (!d || d < today) return true;
      return Math.ceil((new Date(d).getTime() - new Date(today).getTime()) / 86400000) <= 30;
    };
    return (
      aptitudes.filter((a) => expiredOrSoon(a.validUntil)).length +
      certs.filter((c) => expiredOrSoon(c.expiresAt)).length
    );
  }, [aptitudes, certs, today]);

  const handleSaveAptitude = async () => {
    if (!empId || !empName.trim() || !examDate || !validUntil) {
      notify('urgent', 'Aptitud Médica', 'Seleccione trabajador, fecha de examen y fecha de vencimiento.');
      return;
    }
    const payload: MedicalAptitude = {
      id: `apt-${Date.now()}`,
      employeeId: empId,
      employeeName: empName.trim(),
      examType,
      aptitudeConcept: concept,
      issuedAt: examDate,
      examDate,
      validUntil,
      ...(restrictionsSummary.trim() ? { restrictionsSummary: restrictionsSummary.trim() } : {}),
      ...(ipsName.trim() ? { ipsName: ipsName.trim() } : {}),
      ...(certificateEdmsId.trim() ? { certificateEdmsId: certificateEdmsId.trim() } : {}),
    };
    await saveGranularRecord(
      'medical_aptitudes',
      payload,
      currentUser?.name,
      'REGISTRAR_APTITUD_MEDICA',
      currentUser?.id
    );
    setEmpId('');
    setEmpName('');
    setExamDate('');
    setValidUntil('');
    setRestrictionsSummary('');
    setIpsName('');
    setCertificateEdmsId('');
    notify('success', 'Ley 1581 / EMO', 'Concepto de aptitud médica guardado sin datos clínicos.');
  };

  const handleSaveCert = async () => {
    if (!certEmpId || !certEmpName.trim() || !certExpiresAt) {
      notify('urgent', 'Certificación', 'Seleccione trabajador y fecha de vencimiento.');
      return;
    }
    const payload: WorkerCertification = {
      id: `cert-${Date.now()}`,
      employeeId: certEmpId,
      employeeName: certEmpName.trim(),
      certificationType: certType,
      ...(certIssuedAt ? { issuedAt: certIssuedAt } : {}),
      expiresAt: certExpiresAt,
      status: certExpiresAt >= today ? 'vigente' : 'vencido',
    };
    await saveGranularRecord(
      'worker_certifications',
      payload,
      currentUser?.name,
      'REGISTRAR_CERTIFICACION_ALTURAS',
      currentUser?.id
    );
    setCertEmpId('');
    setCertEmpName('');
    setCertIssuedAt('');
    setCertExpiresAt('');
    notify('success', 'Certificación', 'Certificación registrada en worker_certifications.');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-1.5">
            <Lock size={14} className="text-[#00668F]" />
            Aptitud Médica Ocupacional (Ley 1581/2012) & Certificaciones de Alturas
          </h3>
          <p className="text-[11px] text-slate-500">
            Reserva médica estricta: solo conceptos laborales (`APTO`, `NO_APTO`, `APLAZADO`), cero diagnósticos o CIE-10
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('aptitudes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              subTab === 'aptitudes' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <HeartPulse size={13} /> Conceptos EMO ({aptitudes.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('certificaciones')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              subTab === 'certificaciones' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <ShieldCheck size={13} /> Certificaciones ({certs.length})
            {expiringCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-[#0B1E38] text-[10px]">
                {expiringCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {subTab === 'aptitudes' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
            <div className="md:col-span-2">
              <SmartEmployeeSelect
                label="Trabajador Evaluado *"
                value={empName}
                onChange={(id, emp) => {
                  setEmpId(emp?.employeeId || id);
                  setEmpName(emp?.name || '');
                }}
                placeholder="Seleccionar colaborador (RRHH)..."
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Tipo Examen</label>
              <select value={examType} onChange={(e) => setExamType(e.target.value as MedicalAptitude['examType'])} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="alturas">Énfasis Alturas</option>
                <option value="ingreso">Ingreso</option>
                <option value="periodico">Periódico</option>
                <option value="post_incapacidad">Post-Incapacidad</option>
                <option value="egreso">Egreso</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Concepto Aptitud *</label>
              <select value={concept} onChange={(e) => setConcept(e.target.value as MedicalAptitudeConcept)} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                <option value="APTO">APTO</option>
                <option value="APTO_CON_RESTRICCIONES">APTO CON RESTRICCIONES</option>
                <option value="APLAZADO">APLAZADO</option>
                <option value="NO_APTO">NO APTO</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Fecha Examen *</label>
              <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Vigente Hasta *</label>
              <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            </div>
            <input value={ipsName} onChange={(e) => setIpsName(e.target.value)} placeholder="IPS Ocupacional (opcional)" className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <input value={restrictionsSummary} onChange={(e) => setRestrictionsSummary(e.target.value)} placeholder="Restricciones laborales (sin datos clínicos)" className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <input value={certificateEdmsId} onChange={(e) => setCertificateEdmsId(e.target.value)} placeholder="ID Certificado EDMS" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <button type="button" onClick={handleSaveAptitude} className="px-3 py-2 bg-[#00668F] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer h-[36px]">
              <Plus size={14} /> Registrar EMO
            </button>
          </div>

          <div className="space-y-1.5">
            {aptitudes.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">Sin conceptos de aptitud registrados en `medical_aptitudes`.</p>
            ) : (
              aptitudes.map((a) => {
                const exp = getExpiryBadge(a.validUntil, today);
                const blocked = a.aptitudeConcept === 'NO_APTO' || a.aptitudeConcept === 'APLAZADO';
                return (
                  <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
                    <div>
                      <span className="font-bold text-slate-800">{a.employeeName}</span>
                      <span className="text-slate-500 ml-2 uppercase text-[10px]">[{a.examType}]</span>
                      <span className="text-slate-500 ml-2">Vence: {a.validUntil}</span>
                      {a.restrictionsSummary && <span className="text-amber-700 ml-2">· {a.restrictionsSummary}</span>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${blocked ? 'bg-rose-100 text-rose-800' : 'bg-blue-50 text-[#00668F]'}`}>
                        {a.aptitudeConcept}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${exp.cls}`}>
                        {exp.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {subTab === 'certificaciones' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
            <div className="md:col-span-2">
              <SmartEmployeeSelect
                label="Trabajador Certificado *"
                value={certEmpName}
                onChange={(id, emp) => {
                  setCertEmpId(emp?.employeeId || id);
                  setCertEmpName(emp?.name || '');
                }}
                placeholder="Seleccionar colaborador..."
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Certificación *</label>
              <select value={certType} onChange={(e) => setCertType(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
                <option>Trabajo en Alturas — Nivel Avanzado / Reentrenamiento</option>
                <option>Coordinador de Trabajo en Alturas (Res. 4272)</option>
                <option>Rescate Vertical en Línea de Cable</option>
                <option>Espacios Confinados</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Emisión</label>
              <input type="date" value={certIssuedAt} onChange={(e) => setCertIssuedAt(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Vencimiento *</label>
              <input type="date" value={certExpiresAt} onChange={(e) => setCertExpiresAt(e.target.value)} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            </div>
            <button type="button" onClick={handleSaveCert} className="md:col-span-6 px-4 py-2 bg-[#0B1E38] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Registrar Certificación en worker_certifications
            </button>
          </div>

          <div className="space-y-1.5">
            {certs.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">Sin certificaciones registradas.</p>
            ) : (
              certs.map((c) => {
                const exp = getExpiryBadge(c.expiresAt, today);
                return (
                  <div key={c.id} className="p-2.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
                    <div>
                      <span className="font-bold text-slate-800">{c.employeeName}</span>
                      <span className="text-slate-600 ml-2">{c.certificationType}</span>
                      <span className="text-slate-400 ml-2">(Vence: {c.expiresAt})</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${exp.cls}`}>
                      {exp.label === 'Vigente' ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                      {exp.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
