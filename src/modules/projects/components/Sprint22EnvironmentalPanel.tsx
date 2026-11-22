import React, { useState, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { Leaf, AlertTriangle, Truck, Flame, Plus, CheckCircle2 } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';

interface RespelRecord {
  id: string;
  streamCode: string; // Y8, Y9, A4060...
  description: string;
  weightKg: number;
  storedSince: string;
  managerName: string;
  manifestRef?: string;
}

interface EnvManager {
  id: string;
  name: string;
  licenseNumber: string;
  validUntil: string;
}

export const Sprint22EnvironmentalPanel: React.FC = () => {
  const { notify } = useErp();
  const [tab, setTab] = useState<'respel' | 'gestores' | 'consumos'>('respel');

  const [managers, setManagers] = useState<EnvManager[]>([]);
  const [mgrName, setMgrName] = useState('');
  const [mgrLic, setMgrLic] = useState('');
  const [mgrExp, setMgrExp] = useState('');

  const [respels, setRespels] = useState<RespelRecord[]>([]);
  const [stream, setStream] = useState('Y8 - Aceites / Grasas de Cable');
  const [desc, setDesc] = useState('');
  const [weight, setWeight] = useState<number>(0);
  const [selectedMgr, setSelectedMgr] = useState('');

  const [fuelLiters, setFuelLiters] = useState<number>(0);
  const [kwh, setKwh] = useState<number>(0);
  const co2Kg = (fuelLiters * 2.68 + kwh * 0.164).toFixed(1);

  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const u1 = subscribeGranularCollection<EnvManager>('environmental_managers', setManagers);
    const u2 = subscribeGranularCollection<RespelRecord>('respel_records', setRespels);
    return () => { u1(); u2(); };
  }, []);

  const handleAddManager = async () => {
    if (!mgrName.trim() || !mgrLic.trim() || !mgrExp) return;
    await saveGranularRecord('environmental_managers', {
      id: `mgr-${Date.now()}`,
      name: mgrName.trim(),
      licenseNumber: mgrLic.trim(),
      validUntil: mgrExp,
    }, undefined, 'CREAR_GESTOR_AMBIENTAL');
    setMgrName('');
    setMgrLic('');
    setMgrExp('');
    notify('success', 'Gestor Ambiental', 'Gestor autorizado guardado en la nube.');
  };

  const handleAddRespel = async () => {
    if (!desc.trim() || weight <= 0) return;
    const mgr = managers.find((m) => m.name === selectedMgr);
    if (mgr && mgr.validUntil < today) {
      notify('urgent', 'Licencia Vencida', 'Gestor bloqueado: licencia ambiental vencida.');
      return;
    }
    await saveGranularRecord('respel_records', {
      id: `rsp-${Date.now()}`,
      streamCode: stream,
      description: desc.trim(),
      weightKg: weight,
      storedSince: today,
      managerName: selectedMgr || 'Acopio Temporal',
    }, undefined, 'REGISTRAR_RESPEL');
    setDesc('');
    setWeight(0);
    notify('success', 'RESPEL', 'Residuo peligroso guardado en la nube.');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          Gestión Ambiental SGI — ISO 14001 / RESPEL
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'respel', label: 'RESPEL (Dec. 1076)', icon: AlertTriangle },
            { id: 'gestores', label: 'Gestores Autorizados', icon: Truck },
            { id: 'consumos', label: 'Consumos & Huella CO₂', icon: Flame },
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

      {tab === 'respel' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
            <select value={stream} onChange={(e) => setStream(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option value="Y8 - Aceites / Grasas de Cable">Y8 - Aceites / Grasas</option>
              <option value="Y9 - Emulsiones / Solventes">Y9 - Solventes</option>
              <option value="A4060 - Estopas / EPP Contaminados">A4060 - Estopas / EPP</option>
            </select>
            <input value={desc} placeholder="Descripción residuo..." onChange={(e) => setDesc(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={weight || ''} placeholder="Peso (kg)" onChange={(e) => setWeight(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <select value={selectedMgr} onChange={(e) => setSelectedMgr(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs">
              <option value="">Acopio Temporal</option>
              {managers.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
            </select>
            <button type="button" onClick={handleAddRespel} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Registrar RESPEL
            </button>
          </div>
          {respels.map((r) => (
            <div key={r.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
              <span className="font-bold text-slate-800">{r.streamCode} — {r.description} ({r.weightKg} kg)</span>
              <span className="text-slate-500">{r.managerName} | {r.storedSince}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'gestores' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={mgrName} placeholder="Gestor Ambiental" onChange={(e) => setMgrName(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={mgrLic} placeholder="Nro. Licencia Ambiental" onChange={(e) => setMgrLic(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="date" value={mgrExp} onChange={(e) => setMgrExp(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddManager} className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer">
              + Agregar Gestor
            </button>
          </div>
          {managers.map((m) => {
            const expired = m.validUntil < today;
            return (
              <div key={m.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                <span className="font-bold text-slate-800">{m.name} — Lic. {m.licenseNumber}</span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${expired ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  {expired ? 'BLOQUEADO (Licencia Vencida)' : `Vigente hasta ${m.validUntil}`}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'consumos' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <label className="font-bold text-slate-700">
            Combustible (Litros)
            <input type="number" value={fuelLiters || ''} placeholder="0" onChange={(e) => setFuelLiters(Number(e.target.value) || 0)} className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200" />
          </label>
          <label className="font-bold text-slate-700">
            Energía Eléctrica (kWh)
            <input type="number" value={kwh || ''} placeholder="0" onChange={(e) => setKwh(Number(e.target.value) || 0)} className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200" />
          </label>
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col justify-center">
            <span className="text-[11px] font-bold text-emerald-800 uppercase flex items-center gap-1"><Leaf size={12} /> Huella de Carbono Estimada</span>
            <span className="text-lg font-extrabold text-emerald-900">{co2Kg} kg CO₂e</span>
          </div>
        </div>
      )}
    </div>
  );
};
