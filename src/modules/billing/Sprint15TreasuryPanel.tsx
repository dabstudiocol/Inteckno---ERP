import React, { useState, useMemo, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../core/services/bloqueB2Repositories';
import {
  Plane,
  Wallet,
  FileSpreadsheet,
  TrendingUp,
  Plus,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { formatCOP } from '../../core/services/trmService';
import { validateAndPrepareFiscalDocument } from '../../core/services/fiscalAdapterService';
import { exportNiifAccountingJournalCsv } from '../../core/services/erpIntegrationsService';

interface TravelAdvance {
  id: string;
  employeeName: string;
  destination: string;
  amountRequested: number;
  amountLegalized: number;
  status: 'solicitado' | 'desembolsado' | 'legalizado' | 'mora';
  createdAt: string;
}

interface PettyCashFund {
  id: string;
  name: string;
  custodian: string;
  capAmount: number;
  spentAmount: number;
  lastArqueoAt?: string;
}

interface CreditDebitNote {
  id: string;
  type: 'NC' | 'ND';
  invoiceRef: string;
  reason: string;
  amount: number;
  createdAt: string;
}

export const Sprint15TreasuryPanel: React.FC = () => {
  const { projects, purchaseOrders, employees, currentUser, notify } = useErp();
  const [tab, setTab] = useState<'anticipos' | 'caja_menor' | 'cartera' | 'flujo'>('anticipos');

  // 1. Anticipos de Viaje
  const [advances, setAdvances] = useState<TravelAdvance[]>([]);
  const [advEmp, setAdvEmp] = useState('');
  const [advDest, setAdvDest] = useState('Colombia - Nacional');
  const [advAmount, setAdvAmount] = useState<number>(0);

  useEffect(() => {
    const u1 = subscribeGranularCollection<TravelAdvance>('travel_advances', setAdvances);
    const u2 = subscribeGranularCollection<PettyCashFund>('petty_cash_funds', setFunds);
    const u3 = subscribeGranularCollection<CreditDebitNote>('credit_debit_notes', setNotes);
    return () => { u1(); u2(); u3(); };
  }, []);

  const hasOverdueAdvance = advances.some((a) => a.status === 'mora');

  const handleAddAdvance = async () => {
    if (hasOverdueAdvance) {
      notify('urgent', 'Bloqueo de Anticipo', 'Existen legalizaciones en mora pendientes.');
      return;
    }
    if (!advEmp.trim() || advAmount <= 0) return;
    await saveGranularRecord('travel_advances', {
      id: `adv-${Date.now()}`,
      employeeName: advEmp.trim(),
      destination: advDest,
      amountRequested: advAmount,
      amountLegalized: 0,
      status: 'solicitado',
      createdAt: new Date().toISOString().slice(0, 10),
    }, currentUser?.name, 'SOLICITAR_ANTICIPO');
    setAdvEmp('');
    setAdvAmount(0);
    notify('success', 'Anticipo de Viaje', 'Solicitud guardada en la nube.');
  };

  const advanceStatus = async (id: string) => {
    const a = advances.find((x) => x.id === id);
    if (!a) return;
    const next = a.status === 'solicitado' ? 'desembolsado' : 'legalizado';
    await saveGranularRecord('travel_advances', {
      ...a,
      status: next,
      amountLegalized: next === 'legalizado' ? a.amountRequested : a.amountLegalized,
    }, currentUser?.name, 'ACTUALIZAR_ANTICIPO');
  };

  // 2. Fondos de Caja Menor
  const [funds, setFunds] = useState<PettyCashFund[]>([
    { id: 'pc-1', name: 'Caja Menor Medellín', custodian: currentUser?.name || 'Tesorería', capAmount: 2000000, spentAmount: 0 },
  ]);
  const [pcName, setPcName] = useState('');
  const [pcCap, setPcCap] = useState<number>(0);

  const handleAddFund = async () => {
    if (!pcName.trim() || pcCap <= 0) return;
    await saveGranularRecord('petty_cash_funds', {
      id: `pc-${Date.now()}`,
      name: pcName.trim(),
      custodian: currentUser?.name || 'Custodio',
      capAmount: pcCap,
      spentAmount: 0,
    }, currentUser?.name, 'CREAR_CAJA_MENOR');
    setPcName('');
    setPcCap(0);
  };

  const signArqueo = async (id: string) => {
    const f = funds.find((x) => x.id === id);
    if (!f) return;
    await saveGranularRecord('petty_cash_funds', { ...f, lastArqueoAt: new Date().toLocaleString() }, currentUser?.name, 'FIRMAR_ARQUEO');
    notify('success', 'Arqueo de Caja', 'Arqueo periódico firmado y guardado.');
  };

  // 3. Notas Crédito/Débito & Cartera por Edades
  const [notes, setNotes] = useState<CreditDebitNote[]>([]);
  const [noteType, setNoteType] = useState<'NC' | 'ND'>('NC');
  const [noteInv, setNoteInv] = useState('');
  const [noteAmount, setNoteAmount] = useState<number>(0);

  const handleAddNote = async () => {
    if (!noteInv.trim() || noteAmount <= 0) return;
    await saveGranularRecord('credit_debit_notes', {
      id: `cn-${Date.now()}`,
      type: noteType,
      invoiceRef: noteInv.trim(),
      reason: 'Ajuste contractual',
      amount: noteAmount,
      createdAt: new Date().toISOString().slice(0, 10),
    }, currentUser?.name, 'EMITIR_NOTA_CD');
    setNoteInv('');
    setNoteAmount(0);
  };

  // 4. Flujo de Caja 30 / 60 / 90 días
  const cashflow = useMemo(() => {
    const cxcTotal = projects.reduce((s, p) => s + (Number(p.contractPrice || p.contractAmount) || 0) * 0.3, 0);
    const ocCommitted = purchaseOrders.reduce((s, po) => s + (Number(po.totalAmountCOP || po.totalAmountUSD) || 0), 0);
    const monthlyPayroll = employees.reduce((s, e) => s + (Number((e as any).salary) || 0) * 1.52, 0);

    return {
      d30: { inflows: cxcTotal * 0.5, outflows: ocCommitted * 0.4 + monthlyPayroll },
      d60: { inflows: cxcTotal * 0.3, outflows: ocCommitted * 0.35 + monthlyPayroll },
      d90: { inflows: cxcTotal * 0.2, outflows: ocCommitted * 0.25 + monthlyPayroll },
    };
  }, [projects, purchaseOrders, employees]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          Tesorería EPC, Anticipos, Caja Menor & Flujo 30/60/90d
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={async () => {
              const res = await validateAndPrepareFiscalDocument({
                country: 'CO',
                invoiceNumber: 'FE-TEST-001',
                nitEmisor: '900000000',
                nitReceptor: '800000000',
                subtotal: 1000000,
                taxAmount: 190000,
                total: 1190000,
                currency: 'COP',
                issueDate: new Date().toISOString().slice(0, 10),
              });
              notify('success', 'DIAN UBL 2.1', `CUFE SHA-384 generado: ${res.cufeOrCuf.slice(0, 16)}...`);
            }}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer"
          >
            Validar CUFE DIAN
          </button>
          <button
            type="button"
            onClick={() => {
              const csv = exportNiifAccountingJournalCsv([
                { date: new Date().toISOString().slice(0, 10), accountCode: '130505', accountName: 'Clientes Nacionales', debit: 1190000, credit: 0, reference: 'FE-001' },
                { date: new Date().toISOString().slice(0, 10), accountCode: '413505', accountName: 'Ingresos Operacionales', debit: 0, credit: 1190000, reference: 'FE-001' },
              ]);
              const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `poliza-niif-${new Date().toISOString().slice(0, 10)}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 cursor-pointer"
          >
            Exportar NIIF CSV
          </button>
          {[
            { id: 'anticipos', label: 'Anticipos de Viaje', icon: Plane },
            { id: 'caja_menor', label: 'Cajas Menores & Arqueo', icon: Wallet },
            { id: 'cartera', label: 'Notas C/D & Retegarantías', icon: FileSpreadsheet },
            { id: 'flujo', label: 'Flujo de Caja 30/60/90d', icon: TrendingUp },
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

      {tab === 'anticipos' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={advEmp} placeholder="Colaborador" onChange={(e) => setAdvEmp(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <select value={advDest} onChange={(e) => setAdvDest(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option value="Colombia - Nacional">Colombia - Nacional (Tope $3M)</option>
              <option value="Internacional - Latam">Internacional - Latam (Tope $8M)</option>
              <option value="Europa / Norteamérica">Europa / Norteamérica (Tope $15M)</option>
            </select>
            <input type="number" value={advAmount || ''} placeholder="Monto Anticipo (COP)" onChange={(e) => setAdvAmount(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddAdvance} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 cursor-pointer">
              <Plus size={14} /> Solicitar Anticipo
            </button>
          </div>
          {advances.map((a) => (
            <div key={a.id} className="p-3 rounded-xl border border-slate-200 text-xs flex flex-wrap justify-between items-center gap-2">
              <div>
                <span className="font-extrabold text-slate-800">{a.employeeName}</span>
                <span className="ml-2 text-slate-500">{a.destination}</span>
                <span className="ml-2 font-bold text-[#00668F]">{formatCOP(a.amountRequested)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px] uppercase">{a.status}</span>
                {a.status !== 'legalizado' && (
                  <button type="button" onClick={() => advanceStatus(a.id)} className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-bold cursor-pointer">
                    {a.status === 'solicitado' ? 'Desembolsar' : 'Legalizar'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'caja_menor' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input value={pcName} placeholder="Nombre Fondo Caja Menor" onChange={(e) => setPcName(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={pcCap || ''} placeholder="Tope Fondo (COP)" onChange={(e) => setPcCap(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddFund} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">
              + Crear Fondo
            </button>
          </div>
          {funds.map((f) => (
            <div key={f.id} className="p-3 rounded-xl border border-slate-200 text-xs flex flex-wrap justify-between items-center gap-2">
              <div>
                <span className="font-extrabold text-slate-800">{f.name}</span>
                <span className="ml-2 text-slate-500">Custodio: {f.custodian}</span>
                <span className="ml-2 font-bold text-emerald-700">Tope: {formatCOP(f.capAmount)}</span>
              </div>
              <div className="flex items-center gap-2">
                {f.lastArqueoAt && <span className="text-[11px] text-emerald-700 flex items-center gap-1"><CheckCircle2 size={12} /> Arqueo: {f.lastArqueoAt}</span>}
                <button type="button" onClick={() => signArqueo(f.id)} className="px-2.5 py-1 bg-[#0B1E38] text-white rounded-lg text-[10px] font-bold cursor-pointer">
                  Firmar Arqueo
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'cartera' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <select value={noteType} onChange={(e) => setNoteType(e.target.value as 'NC' | 'ND')} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold">
              <option value="NC">Nota Crédito (NC)</option>
              <option value="ND">Nota Débito (ND)</option>
            </select>
            <input value={noteInv} placeholder="Factura Ref. (ej. FE-001)" onChange={(e) => setNoteInv(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={noteAmount || ''} placeholder="Valor (COP)" onChange={(e) => setNoteAmount(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddNote} className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">
              Emitir Nota
            </button>
          </div>
          {notes.map((n) => (
            <div key={n.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
              <span className="font-bold text-slate-800">{n.type} sobre {n.invoiceRef} ({n.createdAt})</span>
              <span className="font-extrabold text-[#00668F]">{formatCOP(n.amount)}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'flujo' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            { label: 'Horizonte 30 Días', data: cashflow.d30 },
            { label: 'Horizonte 60 Días', data: cashflow.d60 },
            { label: 'Horizonte 90 Días', data: cashflow.d90 },
          ].map((h) => {
            const net = h.data.inflows - h.data.outflows;
            return (
              <div key={h.label} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs">
                <p className="font-extrabold text-slate-800 uppercase">{h.label}</p>
                <p className="text-emerald-700 font-bold">Ingresos Proy.: {formatCOP(h.data.inflows)}</p>
                <p className="text-red-600 font-bold">Egresos Proy.: {formatCOP(h.data.outflows)}</p>
                <p className={`text-sm font-extrabold pt-1 border-t border-slate-200 ${net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                  Neto: {formatCOP(net)}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
