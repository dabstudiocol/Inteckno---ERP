import React, { useState, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../core/services/bloqueB2Repositories';
import { Gauge, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';

interface MetrologicalInstrument {
  id: string;
  name: string;
  serial: string;
  labName: string;
  validUntil: string;
  asFoundStatus: 'en_tolerancia' | 'fuera_tolerancia';
}

export const Sprint25MetrologyPanel: React.FC = () => {
  const { notify } = useErp();
  const [instruments, setInstruments] = useState<MetrologicalInstrument[]>([]);
  const [name, setName] = useState('');
  const [serial, setSerial] = useState('');
  const [lab, setLab] = useState('Laboratorio Acreditado ONAC');
  const [validUntil, setValidUntil] = useState('');
  const [asFound, setAsFound] = useState<'en_tolerancia' | 'fuera_tolerancia'>('en_tolerancia');

  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    const u1 = subscribeGranularCollection<MetrologicalInstrument>('calibraciones_metrologia', setInstruments);
    return () => { u1(); };
  }, []);

  const handleAdd = async () => {
    if (!name.trim() || !serial.trim() || !validUntil) return;
    const rec: MetrologicalInstrument = { id: `met-${Date.now()}`, name: name.trim(), serial: serial.trim(), labName: lab, validUntil, asFoundStatus: asFound };
    await saveGranularRecord('calibraciones_metrologia', rec, undefined, 'REGISTRAR_CALIBRACION');
    if (asFound === 'fuera_tolerancia') {
      await saveGranularRecord('no_conformidades', {
        id: `nc-7152-${Date.now()}`,
        title: `Cláusula 7.1.5.2: Instrumento ${serial.trim()} fuera de tolerancia`,
        severity: 'A_bloquea_entrega',
        capaAction: 'Análisis retrospectivo de OTs e informes firmados',
        closed: false,
      }, undefined, 'NC_AUTOMATICA_7152');
      notify('urgent', 'Cláusula 7.1.5.2', `Instrumento ${serial} fuera de tolerancia: NC automática creada.`);
    } else {
      notify('success', 'Metrología', `Instrumento ${serial} guardado en la nube.`);
    }
    setName('');
    setSerial('');
    setValidUntil('');
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
          <Gauge size={16} className="text-[#00668F]" />
          Metrología y Calibración ISO 9001 (7.1.5) & ISO/IEC 17025
        </h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
        <input value={name} placeholder="Instrumento (ej. Torquímetro)" onChange={(e) => setName(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <input value={serial} placeholder="Serial" onChange={(e) => setSerial(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <input value={lab} placeholder="Lab ONAC/ILAC" onChange={(e) => setLab(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
        <select value={asFound} onChange={(e) => setAsFound(e.target.value as 'en_tolerancia' | 'fuera_tolerancia')} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
          <option value="en_tolerancia">As-Found: En Tolerancia</option>
          <option value="fuera_tolerancia">As-Found: Fuera Tolerancia</option>
        </select>
        <button type="button" onClick={handleAdd} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
          <Plus size={14} /> Registrar
        </button>
      </div>

      <div className="space-y-2">
        {instruments.map((inst) => {
          const blocked = inst.validUntil < today || inst.asFoundStatus === 'fuera_tolerancia';
          return (
            <div key={inst.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex flex-wrap justify-between items-center gap-2">
              <span className="font-bold text-slate-800">{inst.name} (S/N: {inst.serial}) — {inst.labName}</span>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 ${blocked ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'}`}>
                {blocked ? <><AlertTriangle size={11} /> BLOQUEADO ({inst.asFoundStatus === 'fuera_tolerancia' ? 'Fuera Tolerancia 7.1.5.2' : 'Vencido'})</> : <><CheckCircle2 size={11} /> Vigente hasta {inst.validUntil}</>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
