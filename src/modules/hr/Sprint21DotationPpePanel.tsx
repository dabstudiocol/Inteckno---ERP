import React, { useState, useMemo, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
  recordKardexAndStockAtomic,
} from '../../core/services/bloqueB2Repositories';
import { HardHat, Shirt, FileCheck2, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';

interface WorkerSizingProfile {
  employeeId: string;
  employeeName: string;
  shirtSize: string;
  pantsSize: string;
  bootSize: string;
  harnessSize: string;
  salary: number;
  eligibleLegalDotation: boolean;
}

interface PpeDeliveryAct {
  id: string;
  employeeName: string;
  category: 'Dotación Legal' | 'EPP';
  itemName: string;
  serial?: string;
  lifeMonths: number;
  deliveredAt: string;
  fallArrestDestroyed?: boolean;
}

const SMMLV_2026 = 1423500;

export const Sprint21DotationPpePanel: React.FC = () => {
  const { employees, notify } = useErp();
  const [tab, setTab] = useState<'tallaje' | 'entregas' | 'alertas'>('tallaje');

  const [profiles, setProfiles] = useState<WorkerSizingProfile[]>([]);
  const [profEmp, setProfEmp] = useState('');
  const [shirt, setShirt] = useState('M');
  const [pants, setPants] = useState('32');
  const [boot, setBoot] = useState('41');
  const [harness, setHarness] = useState('M/L');

  const [acts, setActs] = useState<PpeDeliveryAct[]>([]);
  const [actEmp, setActEmp] = useState('');
  const [actCat, setActCat] = useState<'Dotación Legal' | 'EPP'>('EPP');
  const [actItem, setActItem] = useState('');
  const [actSerial, setActSerial] = useState('');
  const [actLife, setActLife] = useState<number>(12);

  const handleAddProfile = () => {
    if (!profEmp.trim()) return;
    const emp = employees.find((e) => e.name.toLowerCase().includes(profEmp.trim().toLowerCase()));
    const salary = Number((emp as any)?.salary) || 0;
    const eligibleLegalDotation = salary > 0 && salary <= SMMLV_2026 * 2;
    setProfiles([
      {
        employeeId: emp?.id || `emp-${Date.now()}`,
        employeeName: emp?.name || profEmp.trim(),
        shirtSize: shirt,
        pantsSize: pants,
        bootSize: boot,
        harnessSize: harness,
        salary,
        eligibleLegalDotation,
      },
      ...profiles,
    ]);
    setProfEmp('');
    notify('success', 'Tallaje', 'Perfil de tallaje guardado.');
  };

  useEffect(() => {
    const u1 = subscribeGranularCollection<PpeDeliveryAct>('entregas_dotacion_epp', setActs);
    return () => { u1(); };
  }, []);

  const handleAddAct = async () => {
    if (!actEmp.trim() || !actItem.trim()) return;
    const isFallArrest = /arn[eé]s|eslinga|l[ií]nea de vida/i.test(actItem);
    if (isFallArrest && !actSerial.trim()) {
      notify('urgent', 'Serial Obligatorio', 'Los equipos contra caídas requieren serial obligatorio.');
      return;
    }
    const act: PpeDeliveryAct = {
      id: `act-${Date.now()}`,
      employeeName: actEmp.trim(),
      category: actCat,
      itemName: actItem.trim(),
      serial: actSerial.trim() || undefined,
      lifeMonths: actLife || 12,
      deliveredAt: new Date().toISOString().slice(0, 10),
    };
    await saveGranularRecord('entregas_dotacion_epp', act, undefined, 'ENTREGAR_DOTACION_EPP');
    await recordKardexAndStockAtomic({
      warehouseId: 'wh-central',
      sku: act.itemName.toUpperCase().replace(/\s+/g, '-'),
      deltaQty: -1,
      type: 'ENTREGA_DOTACION_EPP',
      referenceId: act.id,
      actorName: act.employeeName,
    });
    setActEmp('');
    setActItem('');
    setActSerial('');
    notify('success', 'Acta Digital', 'Entrega de Dotación/EPP guardada con asiento en Kardex.');
  };

  const destroyFallArrest = async (id: string) => {
    const a = acts.find((x) => x.id === id);
    if (!a) return;
    await saveGranularRecord('entregas_dotacion_epp', { ...a, fallArrestDestroyed: true }, undefined, 'BAJA_OBLIGATORIA_DESTRUCCION');
    notify('warning', 'Baja Obligatoria', 'Arnés dado de baja definitiva por detención de caída.');
  };

  const legalDates = useMemo(
    () => [
      { label: '1ra Entrega Legal (30 de Abril)', date: '30 Abr' },
      { label: '2da Entrega Legal (31 de Agosto)', date: '31 Ago' },
      { label: '3ra Entrega Legal (20 de Diciembre)', date: '20 Dic' },
    ],
    []
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          Dotación Legal (CST Art. 230) & Gestión EPP
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'tallaje', label: 'Tallaje & Elegibilidad', icon: Shirt },
            { id: 'entregas', label: 'Actas Entrega EPP/Dotación', icon: HardHat },
            { id: 'alertas', label: 'Fechas Legales & Paz y Salvo', icon: FileCheck2 },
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

      {tab === 'tallaje' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
            <input value={profEmp} placeholder="Trabajador" onChange={(e) => setProfEmp(e.target.value)} className="md:col-span-2 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={shirt} placeholder="Camisa" onChange={(e) => setShirt(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={pants} placeholder="Pantalón" onChange={(e) => setPants(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={boot} placeholder="Calzado" onChange={(e) => setBoot(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddProfile} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">
              + Guardar Tallaje
            </button>
          </div>
          {profiles.map((p) => (
            <div key={p.employeeId} className="p-2.5 rounded-xl border border-slate-200 text-xs flex flex-wrap justify-between items-center">
              <span className="font-bold text-slate-800">
                {p.employeeName} — Camisa {p.shirtSize} | Pantalón {p.pantsSize} | Botas {p.bootSize} | Arnés {p.harnessSize}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${p.eligibleLegalDotation ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                {p.eligibleLegalDotation ? 'Elegible Dotación Legal (≤2 SMMLV)' : 'Solo EPP Operativo'}
              </span>
            </div>
          ))}
        </div>
      )}

      {tab === 'entregas' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2">
            <input value={actEmp} placeholder="Trabajador" onChange={(e) => setActEmp(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <select value={actCat} onChange={(e) => setActCat(e.target.value as 'Dotación Legal' | 'EPP')} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option value="EPP">EPP</option>
              <option value="Dotación Legal">Dotación Legal</option>
            </select>
            <input value={actItem} placeholder="Elemento (ej. Arnés)" onChange={(e) => setActItem(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={actSerial} placeholder="Serial (oblig. caídas)" onChange={(e) => setActSerial(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={actLife || ''} placeholder="Vida útil (meses)" onChange={(e) => setActLife(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddAct} className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Firmar Acta
            </button>
          </div>
          {acts.map((a) => (
            <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex flex-wrap justify-between items-center gap-2">
              <div>
                <span className="font-extrabold text-slate-800">{a.employeeName}</span>
                <span className="ml-2 text-slate-600">[{a.category}] {a.itemName}</span>
                {a.serial && <span className="ml-2 font-mono text-[11px] text-[#00668F]">S/N: {a.serial}</span>}
              </div>
              {a.fallArrestDestroyed ? (
                <span className="text-red-700 font-extrabold flex items-center gap-1"><AlertTriangle size={12} /> DESTRUIDO POR DETENCIÓN CAÍDA</span>
              ) : (
                <button type="button" onClick={() => destroyFallArrest(a.id)} className="px-2 py-1 bg-red-50 text-red-700 border border-red-200 rounded-lg text-[10px] font-bold cursor-pointer">
                  Baja por Caída
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'alertas' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {legalDates.map((d) => (
            <div key={d.label} className="p-3 rounded-xl border border-slate-200 bg-slate-50 text-xs flex items-center justify-between">
              <span className="font-bold text-slate-800">{d.label}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] flex items-center gap-1">
                <CheckCircle2 size={11} /> Alerta -30d Activa
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
