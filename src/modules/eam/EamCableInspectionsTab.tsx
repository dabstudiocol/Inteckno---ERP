import React, { useState } from 'react';
import { Cable, AlertTriangle, CheckCircle2, Plus, Scissors } from 'lucide-react';
import { saveGranularRecord } from '../../core/services/bloqueB2Repositories';
import { useErp } from '../../core/storage/erpStore';
import { evaluateCableEn12927, type CableCorrosionLevel } from './engines/cableEn12927Engine';
import type { CableInspectionRecord, CableSpliceRecord } from './types';

interface Props {
  inspections: CableInspectionRecord[];
}

export const EamCableInspectionsTab: React.FC<Props> = ({ inspections }) => {
  const { currentUser, notify } = useErp();

  const [reelCode, setReelCode] = useState('');
  const [lengthMeters, setLengthMeters] = useState<number>(0);
  const [brokenWires6d, setBrokenWires6d] = useState<number>(0);
  const [brokenWires30d, setBrokenWires30d] = useState<number>(0);
  const [lmaPct, setLmaPct] = useState<number>(0);
  const [diameterReductionPct, setDiameterReductionPct] = useState<number>(0);
  const [corrosionLevel, setCorrosionLevel] = useState<CableCorrosionLevel>('ninguna');
  const [strandBreak, setStrandBreak] = useState(false);

  const [spliceTargetId, setSpliceTargetId] = useState('');
  const [spliceType, setSpliceType] = useState<'empalme' | 'recorte'>('empalme');
  const [spliceMeters, setSpliceMeters] = useState<number>(0);
  const [spliceNotes, setSpliceNotes] = useState('');

  const handleCreateInspection = async () => {
    if (!reelCode.trim()) {
      notify('warning', 'Código requerido', 'Ingresa el código de carrete o tramo de cable.');
      return;
    }
    const evaluation = evaluateCableEn12927({
      reelCode: reelCode.trim(),
      brokenWires6d,
      brokenWires30d,
      lmaPct,
      diameterReductionPct,
      corrosionLevel,
      strandBreak,
    });

    const rec: CableInspectionRecord = {
      id: `cab-${crypto.randomUUID().slice(0, 8)}`,
      reelCode: reelCode.trim(),
      lengthMeters,
      brokenWires6d,
      brokenWires30d,
      lmaPct,
      diameterReductionPct,
      corrosionLevel,
      strandBreak,
      discardVerdict: evaluation.discardVerdict,
      inspectionDate: new Date().toISOString().slice(0, 10),
      inspectorName: currentUser?.name || 'Inspector END',
      spliceHistory: [],
    };
    await saveGranularRecord('cable_inspections', rec, currentUser?.name, 'INSPECCION_CABLE_EN12927');

    if (evaluation.discardVerdict === 'DESCARTE_OBLIGATORIO') {
      notify('urgent', 'DESCARTE OBLIGATORIO EN 12927', `${rec.reelCode}: ${evaluation.reasons[0]}`);
    } else if (evaluation.discardVerdict === 'OBSERVACION') {
      notify('warning', 'Cable en Observación', `${rec.reelCode}: ${evaluation.reasons[0]}`);
    } else {
      notify('success', 'Inspección EN 12927', `${rec.reelCode} evaluado como APTO.`);
    }

    setReelCode('');
    setLengthMeters(0);
    setBrokenWires6d(0);
    setBrokenWires30d(0);
    setLmaPct(0);
    setDiameterReductionPct(0);
    setStrandBreak(false);
  };

  const handleAddSplice = async () => {
    const target = inspections.find((c) => c.id === spliceTargetId);
    if (!target || spliceMeters <= 0) {
      notify('warning', 'Datos incompletos', 'Selecciona una inspección/carrete y longitud mayor a 0.');
      return;
    }
    const newSplice: CableSpliceRecord = {
      id: `spl-${crypto.randomUUID().slice(0, 8)}`,
      date: new Date().toISOString().slice(0, 10),
      type: spliceType,
      lengthMeters: spliceMeters,
      notes: spliceNotes.trim() || undefined,
    };
    const nextLength =
      spliceType === 'recorte' ? Math.max(0, (Number(target.lengthMeters) || 0) - spliceMeters) : target.lengthMeters;

    await saveGranularRecord(
      'cable_inspections',
      {
        ...target,
        lengthMeters: nextLength,
        spliceHistory: [newSplice, ...(target.spliceHistory || [])],
      },
      currentUser?.name,
      'REGISTRAR_EMPALME_RECORTE'
    );
    setSpliceMeters(0);
    setSpliceNotes('');
    notify('success', 'Historial de cable actualizado', `${spliceType.toUpperCase()} registrado en ${target.reelCode}.`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
          <Cable size={16} className="text-[#00668F]" /> Inspección Normativa de Cables EN 12927 / EN 1709
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Código de carrete / cable</label>
            <input value={reelCode} onChange={(e) => setReelCode(e.target.value)} placeholder="Ej. CAB-PORT-01" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Longitud total (m)</label>
            <input type="number" min={0} value={lengthMeters || ''} placeholder="0" onChange={(e) => setLengthMeters(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Roturas en 6d</label>
            <input type="number" min={0} value={brokenWires6d || ''} placeholder="0" onChange={(e) => setBrokenWires6d(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Roturas en 30d</label>
            <input type="number" min={0} value={brokenWires30d || ''} placeholder="0" onChange={(e) => setBrokenWires30d(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Pérdida LMA (%)</label>
            <input type="number" min={0} step="0.1" value={lmaPct || ''} placeholder="0" onChange={(e) => setLmaPct(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Reducción diámetro (%)</label>
            <input type="number" min={0} step="0.1" value={diameterReductionPct || ''} placeholder="0" onChange={(e) => setDiameterReductionPct(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Corrosión</label>
            <select value={corrosionLevel} onChange={(e) => setCorrosionLevel(e.target.value as CableCorrosionLevel)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
              <option value="ninguna">Ninguna</option>
              <option value="superficial">Superficial</option>
              <option value="moderada">Moderada</option>
              <option value="severa">Severa</option>
            </select>
          </div>
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={strandBreak} onChange={(e) => setStrandBreak(e.target.checked)} />
              Rotura de torón
            </label>
            <button type="button" onClick={handleCreateInspection} className="px-3.5 py-2 bg-[#0B1E38] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0">
              <Plus size={14} /> Evaluar
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
          <Scissors size={16} className="text-[#00668F]" /> Registro de Empalmes y Recortes
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Carrete inspeccionado</label>
            <select value={spliceTargetId} onChange={(e) => setSpliceTargetId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
              <option value="">Seleccionar carrete...</option>
              {inspections.map((c) => (
                <option key={c.id} value={c.id}>{c.reelCode} ({c.lengthMeters}m)</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Evento</label>
            <select value={spliceType} onChange={(e) => setSpliceType(e.target.value as 'empalme' | 'recorte')} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
              <option value="empalme">Empalme</option>
              <option value="recorte">Recorte</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Longitud (m)</label>
            <input type="number" min={0} value={spliceMeters || ''} placeholder="0" onChange={(e) => setSpliceMeters(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div className="flex gap-2 items-end">
            <input value={spliceNotes} onChange={(e) => setSpliceNotes(e.target.value)} placeholder="Notas técnicas..." className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddSplice} className="px-3.5 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer shrink-0">
              Registrar
            </button>
          </div>
        </div>
      </div>

      {inspections.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 text-center border border-dashed border-slate-200 text-xs text-slate-500">
          No hay inspecciones EN 12927 registradas. Las inspecciones son inmutables por trazabilidad normativa.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          {inspections.map((c) => {
            const badge =
              c.discardVerdict === 'DESCARTE_OBLIGATORIO'
                ? 'bg-red-100 text-red-800'
                : c.discardVerdict === 'OBSERVACION'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800';
            return (
              <div key={c.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-extrabold text-[#0B1E38]">{c.reelCode} · {c.lengthMeters}m</p>
                  <p className="text-[11px] text-slate-500">
                    6d: {c.brokenWires6d} · 30d: {c.brokenWires30d} · LMA: {c.lmaPct}% · Corrosión: {c.corrosionLevel}
                    {(c.spliceHistory?.length || 0) > 0 ? ` · Empalmes/recortes: ${c.spliceHistory?.length}` : ''}
                  </p>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 ${badge}`}>
                  {c.discardVerdict === 'APTO' ? <CheckCircle2 size={11} /> : <AlertTriangle size={11} />}
                  {c.discardVerdict}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
