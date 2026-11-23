import React, { useState, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { ShieldAlert, ClipboardCheck, AlertOctagon, Plus, CheckCircle2 } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';

interface HighRiskPermit {
  id: string;
  type: string;
  executor: string;
  coordinator: string;
  windKmh: number;
  approved: boolean;
}

interface NonConformity {
  id: string;
  title: string;
  severity: 'A_bloquea_entrega' | 'B';
  capaAction: string;
  closed: boolean;
}

export const Sprint23HseqQualityPanel: React.FC = () => {
  const { notify } = useErp();
  const [tab, setTab] = useState<'permisos' | 'nc_capa'>('permisos');

  const [permits, setPermits] = useState<HighRiskPermit[]>([]);
  const [pType, setPType] = useState('Alturas >2m (Res. 4272/2021)');
  const [pExec, setPExec] = useState('');
  const [pCoord, setPCoord] = useState('');
  const [pWind, setPWind] = useState<number>(0);

  const [ncs, setNcs] = useState<NonConformity[]>([]);
  const [ncTitle, setNcTitle] = useState('');
  const [ncSev, setNcSev] = useState<'A_bloquea_entrega' | 'B'>('A_bloquea_entrega');
  const [ncCapa, setNcCapa] = useState('');

  const [certs, setCerts] = useState<{ employeeName: string; expiresAt: string }[]>([]);

  useEffect(() => {
    const u1 = subscribeGranularCollection<HighRiskPermit>('permisos_trabajo', setPermits);
    const u2 = subscribeGranularCollection<NonConformity>('no_conformidades', setNcs);
    const u3 = subscribeGranularCollection<{ employeeName: string; expiresAt: string }>('certificaciones_personal', setCerts);
    return () => { u1(); u2(); u3(); };
  }, []);

  const handleAddPermit = async () => {
    if (!pExec.trim() || !pCoord.trim()) return;
    if (pExec.trim().toLowerCase() === pCoord.trim().toLowerCase()) {
      notify('urgent', 'Hard Gate HSEQ', 'El Coordinador de Alturas debe ser distinto al ejecutor.');
      return;
    }
    if (pWind >= 40) {
      notify('urgent', 'Hard Gate HSEQ', 'Bloqueado: velocidad del viento >= 40 km/h.');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const expiredCert = certs.find(
      (c) =>
        (c.employeeName.toLowerCase() === pExec.trim().toLowerCase() ||
          c.employeeName.toLowerCase() === pCoord.trim().toLowerCase()) &&
        c.expiresAt < today
    );
    if (expiredCert) {
      notify('urgent', 'Hard Gate HSEQ', `Bloqueado: ${expiredCert.employeeName} tiene certificación vencida (${expiredCert.expiresAt}).`);
      return;
    }
    await saveGranularRecord('permisos_trabajo', {
      id: `pt-${Date.now()}`,
      type: pType,
      executor: pExec.trim(),
      coordinator: pCoord.trim(),
      windKmh: pWind,
      approved: true,
    }, undefined, 'ABRIR_PERMISO_ALTO_RIESGO');
    setPExec('');
    setPCoord('');
    setPWind(0);
    notify('success', 'Permiso Alto Riesgo', 'Permiso aprobado y guardado en la nube.');
  };

  const handleAddNc = async () => {
    if (!ncTitle.trim()) return;
    await saveGranularRecord('no_conformidades', {
      id: `nc-${Date.now()}`,
      title: ncTitle.trim(),
      severity: ncSev,
      capaAction: ncCapa.trim() || 'Pendiente CAPA',
      closed: false,
    }, undefined, 'REGISTRAR_NC_CAPA');
    setNcTitle('');
    setNcCapa('');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          SG-SST Integral (Res. 4272 / GTC 45) & Calidad ISO 9001
        </h3>
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setTab('permisos')} className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === 'permisos' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'}`}>
            <ShieldAlert size={13} /> Permisos Alto Riesgo (Hard Gate)
          </button>
          <button type="button" onClick={() => setTab('nc_capa')} className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === 'nc_capa' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'}`}>
            <ClipboardCheck size={13} /> NC, CAPA & Punch List
          </button>
        </div>
      </div>

      {tab === 'permisos' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
            <select value={pType} onChange={(e) => setPType(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option>Alturas &gt;2m (Res. 4272/2021)</option>
              <option>LOTO Energía Cero</option>
              <option>Izaje Crítico</option>
              <option>Espacios Confinados</option>
            </select>
            <input value={pExec} placeholder="Ejecutor" onChange={(e) => setPExec(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={pCoord} placeholder="Coordinador Alturas" onChange={(e) => setPCoord(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={pWind || ''} placeholder="Viento (km/h)" onChange={(e) => setPWind(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddPermit} className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Abrir Permiso
            </button>
          </div>
          {permits.map((p) => (
            <div key={p.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
              <span className="font-bold text-slate-800">{p.type} — Ejec: {p.executor} | Coord: {p.coordinator} ({p.windKmh} km/h)</span>
              <span className="text-emerald-700 font-bold flex items-center gap-1"><CheckCircle2 size={13} /> Aprobado</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'nc_capa' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={ncTitle} placeholder="Hallazgo / No Conformidad..." onChange={(e) => setNcTitle(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <select value={ncSev} onChange={(e) => setNcSev(e.target.value as 'A_bloquea_entrega' | 'B')} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option value="A_bloquea_entrega">Tipo A (Bloquea Entrega)</option>
              <option value="B">Tipo B (Menor)</option>
            </select>
            <input value={ncCapa} placeholder="Acción CAPA..." onChange={(e) => setNcCapa(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddNc} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">
              + Registrar NC / Punch
            </button>
          </div>
          {ncs.map((n) => (
            <div key={n.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
              <span className="font-bold text-slate-800">{n.title} — {n.capaAction}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${n.severity === 'A_bloquea_entrega' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}>
                {n.severity === 'A_bloquea_entrega' ? 'BLOQUEA ENTREGA' : 'Tipo B'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
