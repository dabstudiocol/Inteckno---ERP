import React, { useState, useMemo, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
} from '../../core/services/bloqueB2Repositories';
import {
  Plane,
  Wallet,
  TrendingUp,
  Plus,
  CheckCircle2,
  Landmark,
  Upload,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { formatCOP } from '../../core/services/trmService';
import type { BankAccount, BankReconciliation } from '../../types/accounting';
import {
  saveBankAccount,
  saveBankReconciliation,
  subscribeBankAccounts,
} from './services/accountingRepository';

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

export const Sprint15TreasuryPanel: React.FC = () => {
  const { milestones, purchaseOrders, employees, currentUser, notify } = useErp();
  const [tab, setTab] = useState<'anticipos' | 'caja_menor' | 'bancos' | 'flujo'>('anticipos');

  const [advances, setAdvances] = useState<TravelAdvance[]>([]);
  const [advEmp, setAdvEmp] = useState('');
  const [advDest, setAdvDest] = useState('Colombia - Nacional');
  const [advAmount, setAdvAmount] = useState<number>(0);

  const [funds, setFunds] = useState<PettyCashFund[]>([]);
  const [pcName, setPcName] = useState('');
  const [pcCap, setPcCap] = useState<number>(0);

  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [bankName, setBankName] = useState('');
  const [bankNumber, setBankNumber] = useState('');
  const [bankBalance, setBankBalance] = useState<number>(0);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [statementBalance, setStatementBalance] = useState<number>(0);
  const [parsedLinesCount, setParsedLinesCount] = useState<number>(0);

  useEffect(() => {
    const u1 = subscribeGranularCollection<TravelAdvance>('travel_advances', setAdvances);
    const u2 = subscribeGranularCollection<PettyCashFund>('petty_cash_funds', setFunds);
    const u3 = subscribeBankAccounts(setBankAccounts);
    return () => {
      u1();
      u2();
      if (u3) u3();
    };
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

  const handleAddBankAccount = async () => {
    if (!bankName.trim() || !bankNumber.trim()) return;
    const account: BankAccount = {
      id: `bank_${Date.now()}`,
      bankName: bankName.trim(),
      accountNumber: bankNumber.trim(),
      accountType: 'corriente',
      currency: 'COP',
      pucAccountCode: '111005',
      currentBalance: bankBalance || 0,
      isActive: true,
      updatedAt: new Date().toISOString(),
    };
    await saveBankAccount(account, currentUser.id);
    setBankName('');
    setBankNumber('');
    setBankBalance(0);
    notify('success', 'Cuenta Bancaria Registrada', `${account.bankName} (${account.accountNumber}) guardada.`);
  };

  const handleImportStatement = async (file: File) => {
    const text = await file.text();
    const isOfx = file.name.toLowerCase().endsWith('.ofx') || text.includes('<OFX>');
    let linesCount = 0;
    let totalMovement = 0;

    if (isOfx) {
      const trnMatches: string[] = Array.from(text.match(/<TRNAMT>([-+]?\d+(?:\.\d+)?)/g) || []);
      linesCount = trnMatches.length;
      totalMovement = trnMatches.reduce((s, m) => s + Number(m.replace('<TRNAMT>', '') || 0), 0);
    } else {
      const rows: string[] = text.split(/\r?\n/).filter((r) => r.trim().length > 0);
      linesCount = Math.max(0, rows.length - 1);
      rows.slice(1).forEach((row) => {
        const cols: string[] = row.split(/[,;]/);
        const numeric = cols.map((c: string) => Number(c.replace(/[^0-9.-]/g, ''))).find((n) => !Number.isNaN(n) && n !== 0);
        if (numeric) totalMovement += numeric;
      });
    }

    setParsedLinesCount(linesCount);
    if (totalMovement !== 0) setStatementBalance(Math.round(totalMovement));

    const targetBank = bankAccounts.find((b) => b.id === selectedBankId) || bankAccounts[0];
    if (!targetBank) {
      notify('warning', 'Sin Cuenta Bancaria', 'Registre primero una cuenta bancaria en `bank_accounts`.');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const bookBal = targetBank.currentBalance || 0;
    const stmtBal = totalMovement !== 0 ? Math.round(totalMovement) : statementBalance;
    const rec: BankReconciliation = {
      id: `rec_${targetBank.id}_${today}`,
      bankAccountId: targetBank.id,
      periodKey: today.slice(0, 7),
      statementDate: today,
      statementBalance: stmtBal,
      bookBalance: bookBal,
      difference: stmtBal - bookBal,
      status: stmtBal === bookBal ? 'conciliado' : 'borrador',
      matchedEntryIds: [],
      unmatchedItemsCount: linesCount,
      reconciledBy: currentUser.id,
      reconciledAt: new Date().toISOString(),
    };
    await saveBankReconciliation(rec, currentUser.id);
    notify('success', 'Extracto Procesado', `${linesCount} movimientos analizados para ${targetBank.bankName}.`);
  };

  // Flujo de Caja Real 30 / 60 / 90 días desde CxC (milestones), CxP (purchaseOrders) y Nómina real
  const cashflow = useMemo(() => {
    const todayMs = Date.now();
    const bucket = (dateStr?: string): 30 | 60 | 90 => {
      if (!dateStr) return 30;
      const diff = Math.ceil((new Date(dateStr).getTime() - todayMs) / (1000 * 3600 * 24));
      if (diff <= 30) return 30;
      if (diff <= 60) return 60;
      return 90;
    };

    const inflows = { 30: 0, 60: 0, 90: 0 };
    const outflows = { 30: 0, 60: 0, 90: 0 };

    (milestones || [])
      .filter((m) => !m.isPaid)
      .forEach((m) => {
        const b = bucket(m.dueDate);
        inflows[b] += Number(m.amountCOP || 0);
      });

    (purchaseOrders || [])
      .filter((po) => po.status !== 'rejected' && po.paymentStatus !== 'paid')
      .forEach((po) => {
        const pending = Math.max(0, (Number(po.totalAmountCOP) || 0) - (Number(po.paidAmountCOP) || 0));
        const b = bucket(po.paymentDueDate);
        outflows[b] += pending;
      });

    const monthlyPayroll = (employees || []).reduce(
      (s, e) => s + (Number(e.monthlyBaseSalary || e.baseSalaryCOP || (e as any).salary) || 0) * 1.52,
      0
    );

    return {
      d30: { inflows: inflows[30], outflows: outflows[30] + monthlyPayroll },
      d60: { inflows: inflows[60], outflows: outflows[60] + monthlyPayroll },
      d90: { inflows: inflows[90], outflows: outflows[90] + monthlyPayroll },
    };
  }, [milestones, purchaseOrders, employees]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          Tesorería Real, Bancos, Anticipos & Flujo de Caja 30/60/90d
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'anticipos', label: 'Anticipos de Viaje', icon: Plane },
            { id: 'caja_menor', label: 'Fondos Caja Menor', icon: Wallet },
            { id: 'bancos', label: 'Bancos & Conciliación', icon: Landmark },
            { id: 'flujo', label: 'Flujo de Caja Real', icon: TrendingUp },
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
          {funds.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">Sin fondos de caja menor creados en `petty_cash_funds`.</p>
          ) : (
            funds.map((f) => (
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
            ))
          )}
        </div>
      )}

      {tab === 'bancos' && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <input value={bankName} placeholder="Banco (ej. Bancolombia)" onChange={(e) => setBankName(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200" />
            <input value={bankNumber} placeholder="N° Cuenta" onChange={(e) => setBankNumber(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 font-mono" />
            <input type="number" value={bankBalance || ''} placeholder="Saldo Libros (COP)" onChange={(e) => setBankBalance(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-right font-mono" />
            <button type="button" onClick={handleAddBankAccount} className="px-3 py-2 bg-[#00668F] text-white rounded-xl font-bold cursor-pointer">
              + Registrar Cuenta
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <select value={selectedBankId} onChange={(e) => setSelectedBankId(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 bg-white">
              <option value="">Seleccionar cuenta para conciliar...</option>
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>{b.bankName} — {b.accountNumber} ({formatCOP(b.currentBalance)})</option>
              ))}
            </select>
            <label className="px-3 py-2 rounded-xl bg-[#0B1E38] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Upload size={13} />
              <span>Importar Extracto CSV / OFX</span>
              <input
                type="file"
                accept=".csv,.ofx,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportStatement(f);
                }}
              />
            </label>
            {parsedLinesCount > 0 && (
              <span className="text-emerald-700 font-bold">{parsedLinesCount} movimientos conciliados ({formatCOP(statementBalance)})</span>
            )}
          </div>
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
                <p className="text-emerald-700 font-bold">Ingresos CxC Reales: {formatCOP(h.data.inflows)}</p>
                <p className="text-red-600 font-bold">Egresos CxP + Nómina: {formatCOP(h.data.outflows)}</p>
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
