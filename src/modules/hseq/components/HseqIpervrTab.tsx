import React, { useState, useEffect, useMemo } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../../core/services/bloqueB2Repositories';
import { Grid3X3, Plus } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { IpervrRow } from '../../../types/hseq';
import { evaluateGtc45Risk } from '../engines/hseqEngine';

interface HseqIpervrTabProps {
  projectId?: string;
}

export const HseqIpervrTab: React.FC<HseqIpervrTabProps> = ({ projectId }) => {
  const { currentUser, notify } = useErp();
  const [rows, setRows] = useState<IpervrRow[]>([]);

  const [processName, setProcessName] = useState('');
  const [activityName, setActivityName] = useState('');
  const [hazardCategory, setHazardCategory] = useState('Trabajo en Alturas / Caída de Distinto Nivel');
  const [hazardDescription, setHazardDescription] = useState('');
  const [possibleEffects, setPossibleEffects] = useState('');
  const [nd, setNd] = useState<number>(6);
  const [ne, setNe] = useState<number>(3);
  const [nc, setNc] = useState<number>(60);
  const [existingControls, setExistingControls] = useState('');
  const [interventionControls, setInterventionControls] = useState('');

  useEffect(() => {
    const u = subscribeGranularCollection<IpervrRow>('ipervr_matrices', setRows);
    return () => u();
  }, []);

  const previewEval = useMemo(() => evaluateGtc45Risk(nd, ne, nc), [nd, ne, nc]);

  const filteredRows = useMemo(
    () => rows.filter((r) => !projectId || r.projectId === projectId),
    [rows, projectId]
  );

  const handleAddRow = async () => {
    if (!processName.trim() || !activityName.trim() || !hazardDescription.trim() || !interventionControls.trim()) {
      notify('urgent', 'Matriz IPEVR', 'Complete proceso, actividad, peligro y controles de intervención.');
      return;
    }
    const evalRes = evaluateGtc45Risk(nd, ne, nc);
    const payload: IpervrRow = {
      id: `iper-${Date.now()}`,
      ...(projectId ? { projectId } : {}),
      processName: processName.trim(),
      activityName: activityName.trim(),
      hazardCategory,
      hazardDescription: hazardDescription.trim(),
      possibleEffects: possibleEffects.trim() || 'Lesión osteomuscular / trauma',
      nd,
      ne,
      np: evalRes.np,
      nc,
      nr: evalRes.nr,
      riskLevel: evalRes.riskLevel,
      acceptability: evalRes.acceptability,
      ...(existingControls.trim() ? { existingControls: existingControls.trim() } : {}),
      interventionControls: interventionControls.trim(),
    };
    await saveGranularRecord(
      'ipervr_matrices',
      payload,
      currentUser?.name,
      'CREAR_FILA_IPERVR_GTC45',
      currentUser?.id
    );
    setProcessName('');
    setActivityName('');
    setHazardDescription('');
    setPossibleEffects('');
    setExistingControls('');
    setInterventionControls('');
    notify('success', 'IPERVR GTC 45', `Riesgo Nivel ${evalRes.riskLevel} (NR=${evalRes.nr}) guardado.`);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-1.5">
            <Grid3X3 size={15} className="text-[#00668F]" />
            Matriz de Peligros y Valoración de Riesgos IPEVR (GTC 45)
          </h3>
          <p className="text-[11px] text-slate-500">
            Cálculo automático `NP = ND × NE` y `NR = NP × NC` con jerarquía de controles
          </p>
        </div>
        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
          previewEval.riskLevel === 'I'
            ? 'bg-rose-100 text-rose-800'
            : previewEval.riskLevel === 'II'
            ? 'bg-amber-100 text-amber-800'
            : 'bg-emerald-100 text-emerald-800'
        }`}>
          Vista Previa: Nivel {previewEval.riskLevel} (NR={previewEval.nr} · {previewEval.acceptability})
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
        <input value={processName} onChange={(e) => setProcessName(e.target.value)} placeholder="Proceso (ej. Montaje STC) *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
        <input value={activityName} onChange={(e) => setActivityName(e.target.value)} placeholder="Actividad (ej. Empalme Cable) *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
        <select value={hazardCategory} onChange={(e) => setHazardCategory(e.target.value)} className="md:col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
          <option>Trabajo en Alturas / Caída de Distinto Nivel</option>
          <option>Mecánico (Atrapamiento / Poleas / Volante)</option>
          <option>Eléctrico (Alta/Media Tensión)</option>
          <option>Físico (Radiación / Ruido / Viento)</option>
          <option>Químico (Lubricantes / Solventes END)</option>
        </select>
        <input value={hazardDescription} onChange={(e) => setHazardDescription(e.target.value)} placeholder="Descripción del peligro *" className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />

        <div>
          <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">ND (Deficiencia)</label>
          <select value={nd} onChange={(e) => setNd(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
            <option value={10}>10 - Muy Alto</option>
            <option value={6}>6 - Alto</option>
            <option value={2}>2 - Medio</option>
            <option value={0}>0 - Bajo</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">NE (Exposición)</label>
          <select value={ne} onChange={(e) => setNe(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
            <option value={4}>4 - Continua</option>
            <option value={3}>3 - Frecuente</option>
            <option value={2}>2 - Ocasional</option>
            <option value={1}>1 - Esporádica</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">NC (Consecuencia)</label>
          <select value={nc} onChange={(e) => setNc(Number(e.target.value))} className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white">
            <option value={100}>100 - Mortal</option>
            <option value={60}>60 - Muy Grave</option>
            <option value={25}>25 - Grave</option>
            <option value={10}>10 - Leve</option>
          </select>
        </div>
        <input value={existingControls} onChange={(e) => setExistingControls(e.target.value)} placeholder="Controles existentes" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
        <input value={interventionControls} onChange={(e) => setInterventionControls(e.target.value)} placeholder="Controles ingeniería / EPP *" className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
        <button type="button" onClick={handleAddRow} className="px-3 py-2 bg-[#0B1E38] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer h-[36px]">
          <Plus size={14} /> Agregar Riesgo
        </button>
      </div>

      <div className="space-y-1.5">
        {filteredRows.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-6">Sin peligros registrados en `ipervr_matrices`.</p>
        ) : (
          filteredRows.map((r) => (
            <div key={r.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
              <div>
                <span className="font-bold text-[#0B1E38]">{r.processName} · {r.activityName}</span>
                <span className="text-slate-600 ml-2">— {r.hazardCategory}: {r.hazardDescription}</span>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  NP={r.np} · NC={r.nc} · NR={r.nr} · Control: {r.interventionControls}
                </p>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                r.riskLevel === 'I' ? 'bg-rose-100 text-rose-800' : r.riskLevel === 'II' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
              }`}>
                Nivel {r.riskLevel} · {r.acceptability}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
