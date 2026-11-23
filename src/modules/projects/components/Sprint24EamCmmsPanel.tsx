import React, { useState, useMemo, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { ingestScadaTelemetry } from '../../../core/services/erpIntegrationsService';
import { Wrench, Cable, Activity, Plus } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { getPendingOutbox } from '../../../core/storage/offlineOutboxService';

interface StcAsset {
  id: string;
  hierarchyPath: string;
  serial: string;
  horometer: number;
}

interface CableLinearRecord {
  id: string;
  reelCode: string;
  lengthMeters: number;
  brokenWires: number;
  lmaPct: number;
  lastSpliceDate: string;
}

interface WorkOrder {
  id: string;
  type: 'Preventiva' | 'Correctiva' | 'NDT' | 'Emergencia STC <12h';
  assetName: string;
  downtimeHours: number;
  status: 'abierta' | 'cerrada';
}

export const Sprint24EamCmmsPanel: React.FC = () => {
  const { notify } = useErp();
  const [tab, setTab] = useState<'activos' | 'cables' | 'ots'>('activos');

  const [assets, setAssets] = useState<StcAsset[]>([]);
  const [aPath, setAPath] = useState('');
  const [aSerial, setASerial] = useState('');
  const [aHours, setAHours] = useState<number>(0);

  const [cables, setCables] = useState<CableLinearRecord[]>([]);
  const [cReel, setCReel] = useState('');
  const [cLen, setCLen] = useState<number>(0);
  const [cBroken, setCBroken] = useState<number>(0);
  const [cLma, setCLma] = useState<number>(0);

  const [ots, setOts] = useState<WorkOrder[]>([]);
  const [otType, setOtType] = useState<WorkOrder['type']>('Preventiva');
  const [otAsset, setOtAsset] = useState('');
  const [otDown, setOtDown] = useState<number>(0);

  useEffect(() => {
    const u1 = subscribeGranularCollection<StcAsset>('activos_stc', setAssets);
    const u2 = subscribeGranularCollection<WorkOrder>('work_orders', setOts);
    return () => { u1(); u2(); };
  }, []);

  const kpis = useMemo(() => {
    const failures = ots.filter((o) => o.type === 'Correctiva' || o.type === 'Emergencia STC <12h').length;
    const totalDown = ots.reduce((s, o) => s + o.downtimeHours, 0);
    const mttr = failures > 0 ? (totalDown / failures).toFixed(1) : '0.0';
    const mtbf = failures > 0 ? ((720 - totalDown) / failures).toFixed(1) : '720.0';
    const avail = (((720 - totalDown) / 720) * 100).toFixed(2);
    return { mttr, mtbf, avail };
  }, [ots]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          EAM / CMMS Especializado STC — EN 12927 & EN 1709
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={async () => {
              const pending = await getPendingOutbox();
              notify('info', 'Cola Offline', `Registros pendientes por sincronizar: ${pending.length}`);
            }}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 cursor-pointer"
          >
            Cola Offline
          </button>
          {[
            { id: 'activos', label: 'Árbol Activos STC', icon: Activity },
            { id: 'cables', label: 'Cables Lineales (EN 12927)', icon: Cable },
            { id: 'ots', label: 'Órdenes de Trabajo & MTBF', icon: Wrench },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.id} type="button" onClick={() => setTab(t.id as typeof tab)} className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${tab === t.id ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'}`}>
                <Icon size={13} /> {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'activos' && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={aPath} placeholder="Línea → Estación → Subsistema" onChange={(e) => setAPath(e.target.value)} className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={aSerial} placeholder="Serial" onChange={(e) => setASerial(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <div className="flex gap-1">
              <input type="number" value={aHours || ''} placeholder="Horóm." onChange={(e) => setAHours(Number(e.target.value) || 0)} className="w-24 px-2 py-2 rounded-xl border border-slate-200 text-xs" />
              <button type="button" onClick={async () => {
                if (!aPath.trim()) return;
                const tel = ingestScadaTelemetry({ assetId: aSerial || aPath.trim(), horometerHours: aHours, cyclesCount: 0, timestamp: new Date().toISOString() });
                await saveGranularRecord('activos_stc', { id: `as-${Date.now()}`, hierarchyPath: aPath.trim(), serial: aSerial, horometer: tel.horometerHours }, undefined, 'CREAR_ACTIVO_STC');
                setAPath(''); setASerial(''); setAHours(0);
              }} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer"><Plus size={14} /></button>
            </div>
          </div>
          {assets.map((a) => (
            <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
              <span className="font-bold text-slate-800">{a.hierarchyPath} (S/N: {a.serial || 'N/D'})</span>
              <span className="font-bold text-[#00668F]">{a.horometer} h</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'cables' && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            <input value={cReel} placeholder="Bobina / Cable" onChange={(e) => setCReel(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={cLen || ''} placeholder="Longitud (m)" onChange={(e) => setCLen(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={cBroken || ''} placeholder="Hilos rotos" onChange={(e) => setCBroken(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={cLma || ''} placeholder="LMA %" onChange={(e) => setCLma(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={() => { if (!cReel.trim()) return; setCables([{ id: `cb-${Date.now()}`, reelCode: cReel.trim(), lengthMeters: cLen, brokenWires: cBroken, lmaPct: cLma, lastSpliceDate: new Date().toISOString().slice(0, 10) }, ...cables]); setCReel(''); setCLen(0); setCBroken(0); setCLma(0); notify('success', 'Cable EN 12927', 'Registro MRT/LAM guardado.'); }} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">+ Registrar Cable</button>
          </div>
          {cables.map((c) => (
            <div key={c.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
              <span className="font-bold text-slate-800">{c.reelCode} — {c.lengthMeters} m</span>
              <span className="font-bold text-amber-700">Hilos rotos: {c.brokenWires} | LMA: {c.lmaPct}%</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'ots' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><strong>MTBF:</strong> {kpis.mtbf} h</div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200"><strong>MTTR:</strong> {kpis.mttr} h</div>
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800"><strong>Disponibilidad:</strong> {kpis.avail}%</div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <select value={otType} onChange={(e) => setOtType(e.target.value as WorkOrder['type'])} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option>Preventiva</option>
              <option>Correctiva</option>
              <option>NDT</option>
              <option>Emergencia STC &lt;12h</option>
            </select>
            <input value={otAsset} placeholder="Activo / Subsistema" onChange={(e) => setOtAsset(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={otDown || ''} placeholder="Horas parada" onChange={(e) => setOtDown(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={async () => {
              if (!otAsset.trim()) return;
              await saveGranularRecord('work_orders', { id: `ot-${Date.now()}`, type: otType, assetName: otAsset.trim(), downtimeHours: otDown, status: 'abierta' }, undefined, 'CREAR_OT_EAM');
              setOtAsset(''); setOtDown(0);
            }} className="px-3 py-2 bg-[#0B1E38] text-white rounded-xl text-xs font-bold cursor-pointer">+ Crear OT</button>
          </div>
        </div>
      )}
    </div>
  );
};
