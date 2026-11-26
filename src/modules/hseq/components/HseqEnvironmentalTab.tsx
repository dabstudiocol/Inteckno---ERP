import React, { useState, useEffect, useMemo } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { Leaf, AlertTriangle, Truck, Flame, Plus, CheckCircle2 } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { EnvironmentalConsumption, EnvironmentalManager, RespelRecord } from '../../../types/hseq';
import { computeCarbonFootprint, validateEnvironmentalManager } from '../engines/environmentalEngine';

interface EnvironmentalAspect {
  id: string;
  projectId?: string;
  activity: string;
  aspect: string;
  impact: string;
  significance: 'alta' | 'media' | 'baja';
  controlMeasure: string;
  updatedAt?: string;
}

interface HseqEnvironmentalTabProps {
  projectIdFilter?: string;
}

export const HseqEnvironmentalTab: React.FC<HseqEnvironmentalTabProps> = ({ projectIdFilter }) => {
  const { projects = [], currentUser, notify } = useErp();
  const [tab, setTab] = useState<'respel' | 'gestores' | 'consumos' | 'aspectos'>('respel');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(projectIdFilter || '');

  useEffect(() => {
    if (projectIdFilter !== undefined) setSelectedProjectId(projectIdFilter);
  }, [projectIdFilter]);

  const [managers, setManagers] = useState<EnvironmentalManager[]>([]);
  const [mgrName, setMgrName] = useState('');
  const [mgrLic, setMgrLic] = useState('');
  const [mgrExp, setMgrExp] = useState('');

  const [respels, setRespels] = useState<RespelRecord[]>([]);
  const [stream, setStream] = useState('Y8 - Aceites / Grasas de Cable');
  const [desc, setDesc] = useState('');
  const [weight, setWeight] = useState<number>(0);
  const [selectedMgrId, setSelectedMgrId] = useState('');
  const [manifestRef, setManifestRef] = useState('');

  const [consumptions, setConsumptions] = useState<EnvironmentalConsumption[]>([]);
  const [dieselLiters, setDieselLiters] = useState<number>(0);
  const [gasolinaLiters, setGasolinaLiters] = useState<number>(0);
  const [kwh, setKwh] = useState<number>(0);

  const [aspects, setAspects] = useState<EnvironmentalAspect[]>([]);
  const [aspActivity, setAspActivity] = useState('');
  const [aspAspect, setAspAspect] = useState('');
  const [aspImpact, setAspImpact] = useState('');
  const [aspSig, setAspSig] = useState<'alta' | 'media' | 'baja'>('media');
  const [aspControl, setAspControl] = useState('');

  const today = new Date().toISOString().slice(0, 10);
  const footprint = useMemo(
    () => computeCarbonFootprint({ dieselLiters, gasolinaLiters, kwh }),
    [dieselLiters, gasolinaLiters, kwh]
  );

  useEffect(() => {
    const u1 = subscribeGranularCollection<EnvironmentalManager>('environmental_managers', setManagers);
    const u2 = subscribeGranularCollection<RespelRecord>('respel_records', setRespels);
    const u3 = subscribeGranularCollection<EnvironmentalConsumption>('environmental_consumptions', setConsumptions);
    const u4 = subscribeGranularCollection<EnvironmentalAspect>('environmental_aspects', setAspects);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  const filteredRespels = useMemo(
    () => respels.filter((r) => !selectedProjectId || r.projectId === selectedProjectId),
    [respels, selectedProjectId]
  );
  const filteredConsumptions = useMemo(
    () => consumptions.filter((c) => !selectedProjectId || c.projectId === selectedProjectId),
    [consumptions, selectedProjectId]
  );
  const filteredAspects = useMemo(
    () => aspects.filter((a) => !selectedProjectId || a.projectId === selectedProjectId),
    [aspects, selectedProjectId]
  );

  const handleAddManager = async () => {
    if (!mgrName.trim() || !mgrLic.trim() || !mgrExp) return;
    await saveGranularRecord(
      'environmental_managers',
      {
        id: `mgr-${Date.now()}`,
        name: mgrName.trim(),
        licenseNumber: mgrLic.trim(),
        validUntil: mgrExp,
      },
      currentUser?.name,
      'CREAR_GESTOR_AMBIENTAL',
      currentUser?.id
    );
    setMgrName('');
    setMgrLic('');
    setMgrExp('');
    notify('success', 'Gestor Ambiental', 'Gestor autorizado guardado en la nube.');
  };

  const handleAddRespel = async () => {
    if (!desc.trim() || weight <= 0 || !manifestRef.trim()) {
      notify('urgent', 'RESPEL Decreto 1076', 'Descripción, peso (> 0) y N° de Manifiesto son obligatorios.');
      return;
    }
    const mgr = managers.find((m) => m.id === selectedMgrId);
    const mgrCheck = validateEnvironmentalManager(mgr, today);
    if (!mgrCheck.valid) {
      notify('urgent', 'Gestor Ambiental Bloqueado', mgrCheck.reason || 'Gestor inválido.');
      return;
    }
    const next: RespelRecord = {
      id: `rsp-${Date.now()}`,
      ...(selectedProjectId ? { projectId: selectedProjectId } : {}),
      streamCode: stream,
      description: desc.trim(),
      weightKg: weight,
      storedSince: today,
      managerId: mgr!.id,
      managerName: mgr!.name,
      manifestRef: manifestRef.trim(),
    };
    await saveGranularRecord('respel_records', next, currentUser?.name, 'REGISTRAR_RESPEL', currentUser?.id);
    setDesc('');
    setWeight(0);
    setManifestRef('');
    notify('success', 'RESPEL', 'Residuo peligroso con manifiesto guardado en la nube.');
  };

  const handleAddConsumption = async () => {
    if (dieselLiters <= 0 && gasolinaLiters <= 0 && kwh <= 0) {
      notify('urgent', 'Huella CO₂', 'Ingrese al menos un consumo de Diésel, Gasolina o kWh.');
      return;
    }
    const next: EnvironmentalConsumption = {
      id: `envc-${Date.now()}`,
      ...(selectedProjectId ? { projectId: selectedProjectId } : {}),
      date: today,
      dieselLiters,
      gasolinaLiters,
      kwh,
      co2Kg: footprint.totalCo2Kg,
    };
    await saveGranularRecord('environmental_consumptions', next, currentUser?.name, 'REGISTRAR_CONSUMO_CO2', currentUser?.id);
    setDieselLiters(0);
    setGasolinaLiters(0);
    setKwh(0);
    notify('success', 'Huella de Carbono', `Consumo registrado (${footprint.totalCo2Kg} kg CO₂e).`);
  };

  const handleAddAspect = async () => {
    if (!aspActivity.trim() || !aspAspect.trim() || !aspImpact.trim() || !aspControl.trim()) {
      notify('urgent', 'Aspectos Ambientales', 'Complete actividad, aspecto, impacto y medida de control.');
      return;
    }
    const next: EnvironmentalAspect = {
      id: `asp-${Date.now()}`,
      ...(selectedProjectId ? { projectId: selectedProjectId } : {}),
      activity: aspActivity.trim(),
      aspect: aspAspect.trim(),
      impact: aspImpact.trim(),
      significance: aspSig,
      controlMeasure: aspControl.trim(),
    };
    await saveGranularRecord('environmental_aspects', next, currentUser?.name, 'CREAR_ASPECTO_AMBIENTAL', currentUser?.id);
    setAspActivity('');
    setAspAspect('');
    setAspImpact('');
    setAspControl('');
    notify('success', 'ISO 14001', 'Aspecto e impacto ambiental registrado.');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#0B1E38]">
            Gestión Ambiental SGI — ISO 14001 / RESPEL (Decreto 1076/2015)
          </h3>
          <p className="text-[11px] text-slate-500">
            Manifiestos RESPEL, gestores con licencia vigente, huella CO₂e diferenciada y matriz de aspectos
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Sede Central / Todos los Proyectos</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'respel', label: 'RESPEL', icon: AlertTriangle },
              { id: 'gestores', label: 'Gestores', icon: Truck },
              { id: 'consumos', label: 'Huella CO₂e', icon: Flame },
              { id: 'aspectos', label: 'Aspectos e Impactos', icon: Leaf },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as 'respel' | 'gestores' | 'consumos' | 'aspectos')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    tab === t.id ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Icon size={13} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {tab === 'respel' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <select value={stream} onChange={(e) => setStream(e.target.value)} className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              <option>Y8 - Aceites / Grasas de Cable</option>
              <option>Y9 - Emulsiones / Solventes END</option>
              <option>Y12 - Pinturas / Resinas Epóxicas</option>
              <option>A4060 - Trapos / EPP Contaminados</option>
            </select>
            <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Descripción residuo *" className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <input type="number" min={0} value={weight || ''} onChange={(e) => setWeight(Number(e.target.value) || 0)} placeholder="Peso (kg) *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <input value={manifestRef} onChange={(e) => setManifestRef(e.target.value)} placeholder="Manifiesto N° *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <select value={selectedMgrId} onChange={(e) => setSelectedMgrId(e.target.value)} className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="">Gestor Autorizado *</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} (Vence {m.validUntil})
                </option>
              ))}
            </select>
            <button type="button" onClick={handleAddRespel} className="md:col-span-6 px-4 py-2 bg-[#00668F] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Registrar Manifiesto RESPEL
            </button>
          </div>

          <div className="space-y-1.5">
            {filteredRespels.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">Sin registros RESPEL en esta vista.</p>
            ) : (
              filteredRespels.map((r) => (
                <div key={r.id} className="p-2.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
                  <div>
                    <span className="font-bold text-slate-800">{r.streamCode}</span>
                    <span className="text-slate-600 ml-2">{r.description}</span>
                    <span className="text-slate-400 ml-2">({r.weightKg} kg · Gestor: {r.managerName})</span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono text-[10px] font-bold">
                    Manifiesto: {r.manifestRef || 'N/A'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'gestores' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input value={mgrName} onChange={(e) => setMgrName(e.target.value)} placeholder="Razón social del gestor *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <input value={mgrLic} onChange={(e) => setMgrLic(e.target.value)} placeholder="Licencia Ambiental N° *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <input type="date" value={mgrExp} onChange={(e) => setMgrExp(e.target.value)} className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <button type="button" onClick={handleAddManager} className="px-4 py-2 bg-[#0B1E38] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Agregar Gestor
            </button>
          </div>
          <div className="space-y-1.5">
            {managers.map((m) => {
              const expired = m.validUntil < today;
              return (
                <div key={m.id} className="p-2.5 rounded-xl border border-slate-200 flex justify-between items-center text-xs">
                  <div>
                    <span className="font-bold text-slate-800">{m.name}</span>
                    <span className="text-slate-500 ml-2 font-mono">Lic: {m.licenseNumber}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${expired ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                    <CheckCircle2 size={11} /> {expired ? `Vencida (${m.validUntil})` : `Vigente hasta ${m.validUntil}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'consumos' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Diésel (L) [2.68]</label>
              <input type="number" min={0} value={dieselLiters || ''} onChange={(e) => setDieselLiters(Number(e.target.value) || 0)} placeholder="0" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Gasolina (L) [2.31]</label>
              <input type="number" min={0} value={gasolinaLiters || ''} onChange={(e) => setGasolinaLiters(Number(e.target.value) || 0)} placeholder="0" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Energía (kWh) [0.164]</label>
              <input type="number" min={0} value={kwh || ''} onChange={(e) => setKwh(Number(e.target.value) || 0)} placeholder="0" className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            </div>
            <div className="p-2 rounded-lg bg-white border border-slate-200 text-xs">
              <span className="text-[10px] text-slate-500 block">Huella Estimada</span>
              <span className="font-extrabold text-[#00668F]">{footprint.totalCo2Kg} kg CO₂e</span>
            </div>
            <button type="button" onClick={handleAddConsumption} className="px-4 py-2 bg-[#00668F] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer h-[36px]">
              <Plus size={14} /> Registrar
            </button>
          </div>
          <div className="space-y-1.5">
            {filteredConsumptions.map((c) => (
              <div key={c.id} className="p-2.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs">
                <span>{c.date} · Diésel: {c.dieselLiters || 0} L · Gasolina: {c.gasolinaLiters || 0} L · kWh: {c.kwh || 0}</span>
                <span className="font-bold text-slate-800">{c.co2Kg} kg CO₂e</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'aspectos' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input value={aspActivity} onChange={(e) => setAspActivity(e.target.value)} placeholder="Actividad *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <input value={aspAspect} onChange={(e) => setAspAspect(e.target.value)} placeholder="Aspecto ambiental *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <input value={aspImpact} onChange={(e) => setAspImpact(e.target.value)} placeholder="Impacto ambiental *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <select value={aspSig} onChange={(e) => setAspSig(e.target.value as 'alta' | 'media' | 'baja')} className="px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
              <option value="alta">Significancia Alta</option>
              <option value="media">Significancia Media</option>
              <option value="baja">Significancia Baja</option>
            </select>
            <input value={aspControl} onChange={(e) => setAspControl(e.target.value)} placeholder="Control operacional *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
            <button type="button" onClick={handleAddAspect} className="px-3 py-2 bg-[#0B1E38] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Agregar
            </button>
          </div>
          <div className="space-y-1.5">
            {filteredAspects.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">Sin aspectos ambientales registrados en `environmental_aspects`.</p>
            ) : (
              filteredAspects.map((a) => (
                <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
                  <div>
                    <span className="font-bold text-slate-800">{a.activity}</span>: {a.aspect} ➔ {a.impact}
                    <span className="text-slate-500 ml-2">(Control: {a.controlMeasure})</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    a.significance === 'alta' ? 'bg-rose-100 text-rose-800' : a.significance === 'media' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {a.significance}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
