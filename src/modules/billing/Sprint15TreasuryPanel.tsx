import React, { useState, useMemo, useEffect } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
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
  ArrowLeftRight,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { formatCOP } from '../../core/services/trmService';
import { getFirebaseDb } from '../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { CreatableSelect } from '../../components/common/CreatableSelect';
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
  const { milestones, purchaseOrders, employees, currentUser, notify, navigationContext } = useErp();
  const [tab, setTab] = useState<'anticipos' | 'caja_menor' | 'bancos' | 'flujo'>('anticipos');

  const [advances, setAdvances] = useState<TravelAdvance[]>([]);
  const [advEmp, setAdvEmp] = useState('');
  const [advDest, setAdvDest] = useState('Colombia - Nacional');
  const [advAmount, setAdvAmount] = useState<number>(0);

  const [funds, setFunds] = useState<PettyCashFund[]>([]);
  const [pcName, setPcName] = useState('');
  const [pcCap, setPcCap] = useState<number>(0);

  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [ssotAccounts, setSsotAccounts] = useState<any[]>([]);
  const [bankName, setBankName] = useState('');
  const [bankAlias, setBankAlias] = useState('');
  const [bankType, setBankType] = useState('Cuenta Corriente');
  const [bankNumber, setBankNumber] = useState('');
  const [bankCurrency, setBankCurrency] = useState<'COP' | 'USD'>('COP');
  const [bankPuc, setBankPuc] = useState('11100501 - Bancos Nacionales');
  const [bankBalance, setBankBalance] = useState<number>(0);
  const [bankActive, setBankActive] = useState<boolean>(true);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferFromId, setTransferFromId] = useState('');
  const [transferToId, setTransferToId] = useState('');
  const [transferAmount, setTransferAmount] = useState<number>(0);
  const [expandedBankId, setExpandedBankId] = useState<string | null>(null);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [movBankId, setMovBankId] = useState('');
  const [movType, setMovType] = useState<'gmf' | 'comision' | 'rendimiento'>('gmf');
  const [movConcept, setMovConcept] = useState('');
  const [movRef, setMovRef] = useState('');
  const [movAmount, setMovAmount] = useState<number>(0);
  const [legalizeAdv, setLegalizeAdv] = useState<TravelAdvance | null>(null);
  const [legalizeSpent, setLegalizeSpent] = useState<number>(0);
  const [legalizeProjectId, setLegalizeProjectId] = useState<string>('');
  const [supportPreviewUrl, setSupportPreviewUrl] = useState<string | null>(null);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [statementBalance, setStatementBalance] = useState<number>(0);
  const [parsedLinesCount, setParsedLinesCount] = useState<number>(0);

  useEffect(() => {
    const u1 = subscribeGranularCollection<TravelAdvance>('travel_advances', setAdvances);
    const u2 = subscribeGranularCollection<PettyCashFund>('petty_cash_funds', setFunds);
    const u3 = subscribeBankAccounts(setBankAccounts);
    const db = getFirebaseDb();
    const u4 = db
      ? onSnapshot(doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias'), (snap) => {
          if (snap.exists()) {
            const data = snap.data() as any;
            setSsotAccounts(Array.isArray(data?.cuentas) ? data.cuentas : []);
          }
        })
      : () => {};
    return () => {
      u1();
      u2();
      if (u3) u3();
      u4();
    };
  }, []);

  useEffect(() => {
    if (navigationContext?.action === 'treasury_banks') {
      setTab('bancos');
      const targetBankId = navigationContext?.data?.bankAccountId;
      const targetRef = navigationContext?.data?.reference;
      if (targetBankId) {
        setSelectedBankId(targetBankId);
        setExpandedBankId(targetBankId);
      } else if (targetRef && ssotAccounts.length > 0) {
        const found = ssotAccounts.find((a: any) =>
          (a.movimientos || []).some((mv: any) => mv.referencia === targetRef)
        );
        if (found?.id) {
          setSelectedBankId(found.id);
          setExpandedBankId(found.id);
        }
      }
    }
  }, [navigationContext, ssotAccounts]);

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
    if (!bankName.trim() || !bankNumber.trim()) {
      notify('urgent', 'Campos requeridos', 'Ingresa la Entidad Bancaria y el Número de Cuenta.');
      return;
    }
    const newAccount = {
      id: `CTA-${Date.now()}`,
      banco: bankName.trim(),
      alias: bankAlias.trim() || `${bankName.trim()} ${bankType}`,
      tipoCuenta: bankType,
      numeroCuenta: bankNumber.trim(),
      moneda: bankCurrency,
      cuentaPuc: bankPuc,
      saldoLibros: Number(bankBalance || 0),
      saldoExtracto: Number(bankBalance || 0),
      activa: bankActive,
      estado: bankActive ? 'Activa' : 'Inactiva',
      createdAt: new Date().toISOString(),
    };
    const nextAccounts = [...ssotAccounts, newAccount];
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Firestore no disponible');
      const cleanPayload = JSON.parse(JSON.stringify({ cuentas: nextAccounts, updatedAt: new Date().toISOString() }));
      await setDoc(doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias'), cleanPayload, { merge: true });
      setBankName('');
      setBankAlias('');
      setBankNumber('');
      setBankBalance(0);
      notify('success', 'Cuenta Bancaria Registrada', `${newAccount.banco} (${newAccount.numeroCuenta}) guardada.`);
    } catch (err: any) {
      notify('urgent', 'Error al guardar cuenta', err?.message || 'No se pudo guardar en Firestore.');
    }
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {(() => {
          const dispCop =
            ssotAccounts
              .filter((a: any) => a.activa !== false && String(a.estado || 'Activa') !== 'Inactiva' && (!a.moneda || String(a.moneda).toUpperCase() === 'COP'))
              .reduce((acc: number, a: any) => acc + Number(a.saldoLibros || 0), 0) +
            funds.reduce((acc, f) => acc + Math.max(0, Number(f.capAmount || 0) - Number(f.spentAmount || 0)), 0);
          const dispUsd = ssotAccounts
            .filter((a: any) => a.activa !== false && String(a.estado || 'Activa') !== 'Inactiva' && String(a.moneda).toUpperCase() === 'USD')
            .reduce((acc: number, a: any) => acc + Number(a.saldoLibros || 0), 0);
          const antPend = advances
            .filter((a) => a.status !== 'legalizado')
            .reduce((acc, a) => acc + Number(a.amountRequested || 0), 0);
          const cxcPend = (milestones || [])
            .filter((m: any) => !m.isPaid)
            .reduce((acc: number, m: any) => acc + Number(m.amountCOP || 0), 0);
          return (
            <>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">Disponibilidad Total COP</span>
                <span className="text-sm font-extrabold text-emerald-700 font-mono">{formatCOP(dispCop)}</span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">Disponibilidad Total USD</span>
                <span className="text-sm font-extrabold text-sky-700 font-mono">
                  USD {dispUsd.toLocaleString('es-CO')}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">Anticipos por Legalizar</span>
                <span className="text-sm font-extrabold text-amber-600 font-mono">{formatCOP(antPend)}</span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                <span className="block text-[10px] font-bold text-slate-500 uppercase">Cartera por Recaudar</span>
                <span className="text-sm font-extrabold text-[#00668F] font-mono">{formatCOP(cxcPend)}</span>
              </div>
            </>
          );
        })()}
      </div>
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
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setLegalizeAdv(a);
                        setLegalizeSpent(a.amountRequested || 0);
                        setLegalizeProjectId('');
                      }}
                      className="px-2.5 py-1 bg-[#00668F] text-white rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      Legalizar Gastos
                    </button>
                    <button type="button" onClick={() => advanceStatus(a.id)} className="px-2.5 py-1 bg-emerald-600 text-white rounded-lg text-[10px] font-bold cursor-pointer">
                      {a.status === 'solicitado' ? 'Desembolsar' : 'Legalizar'}
                    </button>
                  </>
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
            <p className="text-xs text-slate-400 text-center py-4">No hay fondos de caja menor activos registrados.</p>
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
                  {f.capAmount > 0 && f.spentAmount / f.capAmount >= 0.7 && (
                    <button
                      type="button"
                      onClick={() => {
                        void signArqueo(f.id);
                        notify('info', 'Reembolso de Caja Menor', `Arqueo y solicitud de reembolso generada para ${f.name}.`);
                      }}
                      className="px-2.5 py-1 bg-amber-600 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                    >
                      Arqueo y Reembolso
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'bancos' && (
        <div className="space-y-4 text-xs">
          <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Entidad Bancaria *</label>
                <CreatableSelect
                  value={bankName}
                  onChange={(v) => setBankName(String(v || ''))}
                  options={[
                    'Bancolombia',
                    'Davivienda',
                    'Banco de Bogotá',
                    'BBVA',
                    'Banco de Occidente',
                    'Itaú',
                    'Scotiabank Colpatrias',
                    'Banco Agrario',
                    'Fiduciaria Bancolombia',
                    'Fiduciaria Bogotá',
                  ].map((b) => ({ value: b, label: b }))}
                  placeholder="Seleccionar banco..."
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Alias / Nombre Identificador</label>
                <input
                  value={bankAlias}
                  placeholder="Ej. Bancolombia Principal"
                  onChange={(e) => setBankAlias(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tipo de Cuenta *</label>
                <select
                  value={bankType}
                  onChange={(e) => setBankType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="Cuenta Corriente">Cuenta Corriente</option>
                  <option value="Cuenta de Ahorros">Cuenta de Ahorros</option>
                  <option value="Encargo Fiduciario">Encargo Fiduciario</option>
                  <option value="Cuenta Compensación Exterior">Cuenta Compensación Exterior</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Número de Cuenta *</label>
                <input
                  value={bankNumber}
                  placeholder="Ej. 123-456789-01"
                  onChange={(e) => setBankNumber(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono bg-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Moneda *</label>
                <select
                  value={bankCurrency}
                  onChange={(e) => setBankCurrency(e.target.value as 'COP' | 'USD')}
                  className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="COP">COP</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Cuenta Contable PUC *</label>
                <select
                  value={bankPuc}
                  onChange={(e) => setBankPuc(e.target.value)}
                  className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="11100501 - Bancos Nacionales">11100501 - Bancos Nacionales</option>
                  <option value="11200501 - Cuentas de Ahorro">11200501 - Cuentas de Ahorro</option>
                  <option value="11101001 - Bancos del Exterior">11101001 - Bancos del Exterior</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Saldo Inicial en Libros *</label>
                <input
                  type="number"
                  value={bankBalance || ''}
                  placeholder="0"
                  onChange={(e) => setBankBalance(Number(e.target.value) || 0)}
                  className="w-full h-[38px] px-3 rounded-xl border border-slate-200 text-right font-mono bg-white"
                />
                <span className="block text-[11px] text-slate-500 mt-0.5 text-right">{formatCOP(bankBalance)}</span>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-transparent select-none mb-1">&nbsp;</label>
                <div className="flex items-center gap-2 h-[38px]">
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bankActive}
                      onChange={(e) => setBankActive(e.target.checked)}
                      className="rounded"
                    />
                    Activa
                  </label>
                  <button
                    type="button"
                    onClick={handleAddBankAccount}
                    className="flex-1 h-[38px] px-3 bg-[#00668F] text-white rounded-xl font-bold cursor-pointer"
                  >
                    + Registrar Cuenta
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-extrabold text-slate-800 uppercase tracking-wide text-[11px]">
              Cuentas Bancarias Registradas ({ssotAccounts.length})
            </h4>
            <button
              type="button"
              onClick={() => setShowTransferModal(true)}
              className="px-3 py-1.5 rounded-xl bg-[#0B1E38] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeftRight size={13} />
              <span>Traslado entre Cuentas</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full table-fixed text-[11px]">
              <thead className="bg-[#0B1E38] text-white">
                <tr>
                  <th className="p-2 text-left w-[20%]">Banco / Alias</th>
                  <th className="p-2 text-left w-[13%]">Tipo</th>
                  <th className="p-2 text-left w-[12%]">N° Cuenta</th>
                  <th className="p-2 text-center w-[7%]">Moneda</th>
                  <th className="p-2 text-left w-[14%]">Cuenta PUC</th>
                  <th className="p-2 text-right w-[11%]">Saldo Libros</th>
                  <th className="p-2 text-right w-[11%]">Saldo Extracto</th>
                  <th className="p-2 text-right w-[6%]">Dif.</th>
                  <th className="p-2 text-center w-[6%]">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {ssotAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-4 text-center text-slate-400">
                      Sin cuentas bancarias registradas en Tesorería.
                    </td>
                  </tr>
                ) : (
                  ssotAccounts.map((acc: any, idx: number) => {
                    const libros = Number(acc.saldoLibros || 0);
                    const extracto = Number(acc.saldoExtracto ?? libros);
                    const dif = extracto - libros;
                    const isAct = acc.activa !== false && String(acc.estado || 'Activa') !== 'Inactiva';
                    const isExpanded = expandedBankId === acc.id;
                    const movs: any[] = Array.isArray(acc.movimientos) ? acc.movimientos : [];
                    return (
                      <React.Fragment key={acc.id || idx}>
                        <tr
                          onClick={() => setExpandedBankId(isExpanded ? null : acc.id)}
                          className="hover:bg-slate-50 cursor-pointer"
                        >
                          <td className="p-2 font-bold text-slate-800 truncate">
                            {acc.banco || 'Banco'}
                            {acc.alias ? <span className="block text-[10px] font-normal text-slate-500 truncate">{acc.alias}</span> : null}
                          </td>
                          <td className="p-2 text-slate-600 truncate">{acc.tipoCuenta || '—'}</td>
                          <td className="p-2 font-mono text-slate-700 truncate">{acc.numeroCuenta || '—'}</td>
                          <td className="p-2 text-center font-bold">{acc.moneda || 'COP'}</td>
                          <td className="p-2 text-slate-600 truncate">{acc.cuentaPuc || '—'}</td>
                          <td className="p-2 text-right font-mono font-bold text-slate-800">{formatCOP(libros)}</td>
                          <td className="p-2 text-right font-mono text-slate-700">{formatCOP(extracto)}</td>
                          <td className={`p-2 text-right font-mono font-bold ${dif === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                            {formatCOP(dif)}
                          </td>
                          <td className="p-2 text-center" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={async () => {
                                const next = ssotAccounts.map((item: any, i: number) =>
                                  i === idx ? { ...item, activa: !isAct, estado: !isAct ? 'Activa' : 'Inactiva' } : item
                                );
                                try {
                                  const db = getFirebaseDb();
                                  if (db) {
                                    await setDoc(
                                      doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias'),
                                      JSON.parse(JSON.stringify({ cuentas: next, updatedAt: new Date().toISOString() })),
                                      { merge: true }
                                    );
                                  }
                                } catch (err: any) {
                                  notify('urgent', 'Error', err?.message || 'No se pudo actualizar estado.');
                                }
                              }}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                                isAct ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {isAct ? 'Activa' : 'Inactiva'}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={9} className="bg-slate-50/90 p-3 border-t border-slate-200">
                              <div className="flex items-center justify-between mb-2">
                                <span className="font-extrabold text-slate-700 uppercase text-[10px]">
                                  Libro Auxiliar (Kardex) — {acc.banco} ({acc.numeroCuenta})
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMovBankId(acc.id);
                                    setMovType('gmf');
                                    setMovConcept('');
                                    setMovRef('');
                                    setMovAmount(0);
                                    setShowMovementModal(true);
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-[#00668F] text-white text-[10px] font-bold cursor-pointer"
                                >
                                  + Movimiento Bancario
                                </button>
                              </div>
                              <table className="w-full text-[10px] border border-slate-200 rounded-lg overflow-hidden">
                                <thead className="bg-slate-200/70 text-slate-700">
                                  <tr>
                                    <th className="p-1.5 text-left">Fecha</th>
                                    <th className="p-1.5 text-left">Tipo</th>
                                    <th className="p-1.5 text-left">Concepto</th>
                                    <th className="p-1.5 text-left">Referencia</th>
                                    <th className="p-1.5 text-right">Débito (+)</th>
                                    <th className="p-1.5 text-right">Crédito (-)</th>
                                    <th className="p-1.5 text-right">Saldo</th>
                                    <th className="p-1.5 text-center">Soporte</th>
                                  </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-slate-100">
                                  {movs.length === 0 ? (
                                    <tr>
                                      <td colSpan={8} className="p-3 text-center text-slate-400">
                                        Sin movimientos registrados en este libro auxiliar.
                                      </td>
                                    </tr>
                                  ) : (
                                    movs.map((mv: any, mIdx: number) => {
                                      const matchedMilestone = (milestones || []).find((m: any) =>
                                        (m.paymentHistory || []).some((p: any) => p.referenceNumber === mv.referencia) ||
                                        (mv.referencia && m.paymentReference === mv.referencia)
                                      );
                                      const matchedPayment = matchedMilestone
                                        ? (matchedMilestone.paymentHistory || []).find((p: any) => p.referenceNumber === mv.referencia)
                                        : null;
                                      const resolvedSupport =
                                        mv.supportUrl ||
                                        (matchedPayment as any)?.supportUrl ||
                                        (matchedPayment as any)?.attachmentDataUrl ||
                                        (matchedMilestone as any)?.attachmentDataUrl ||
                                        '';
                                      const resolvedClient = mv.clientName || (matchedMilestone as any)?.clientName || '';
                                      const resolvedProject = mv.projectCode || matchedMilestone?.projectCode || '';
                                      const resolvedRet =
                                        mv.retentionsSummary ||
                                        (matchedPayment
                                          ? {
                                              reteFuente: (matchedPayment as any).reteFuenteCOP || 0,
                                              reteIca: (matchedPayment as any).reteIcaCOP || 0,
                                              reteIva: (matchedPayment as any).reteIvaCOP || 0,
                                            }
                                          : null);
                                      return (
                                        <tr key={mv.id || mIdx}>
                                          <td className="p-1.5 font-mono">{mv.fecha || '—'}</td>
                                          <td className="p-1.5 font-semibold">{mv.tipo || '—'}</td>
                                          <td className="p-1.5">
                                            <div>{mv.concepto || '—'}</div>
                                            {(resolvedClient || resolvedProject || resolvedRet) && (
                                              <div className="text-[10px] text-slate-400">
                                                {[resolvedClient, resolvedProject].filter(Boolean).join(' · ')}
                                                {resolvedRet && (resolvedRet.reteFuente > 0 || resolvedRet.reteIca > 0 || resolvedRet.reteIva > 0)
                                                  ? `${resolvedClient || resolvedProject ? ' · ' : ''}RF: ${formatCOP(resolvedRet.reteFuente || 0)} | RICA: ${formatCOP(resolvedRet.reteIca || 0)} | RIVA: ${formatCOP(resolvedRet.reteIva || 0)}`
                                                  : ''}
                                              </div>
                                            )}
                                          </td>
                                          <td className="p-1.5 font-mono">{mv.referencia || '—'}</td>
                                          <td className="p-1.5 text-right font-mono text-emerald-700">{mv.debito ? formatCOP(mv.debito) : '—'}</td>
                                          <td className="p-1.5 text-right font-mono text-rose-600">{mv.credito ? formatCOP(mv.credito) : '—'}</td>
                                          <td className="p-1.5 text-right font-mono font-bold">{formatCOP(mv.saldo || 0)}</td>
                                          <td className="p-1.5 text-center">
                                            {resolvedSupport ? (
                                              <button
                                                type="button"
                                                onClick={() => setSupportPreviewUrl(resolvedSupport)}
                                                className="text-sky-600 hover:text-sky-700 underline font-semibold cursor-pointer"
                                              >
                                                Ver Soporte
                                              </button>
                                            ) : (
                                              '—'
                                            )}
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {showMovementModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
                <h4 className="font-extrabold text-sm text-slate-900">Registrar Movimiento Bancario Directo</h4>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tipo de Nota Bancaria *</label>
                  <select
                    value={movType}
                    onChange={(e) => setMovType(e.target.value as 'gmf' | 'comision' | 'rendimiento')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="gmf">GMF 4x1000 (Cuenta 5305)</option>
                    <option value="comision">Comisiones Bancarias / Cuota de Manejo (Cuenta 5305)</option>
                    <option value="rendimiento">Rendimientos Financieros (Cuenta 4210)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Concepto</label>
                  <input
                    value={movConcept}
                    onChange={(e) => setMovConcept(e.target.value)}
                    placeholder="Ej. Cuota de manejo mensual"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Referencia</label>
                  <input
                    value={movRef}
                    onChange={(e) => setMovRef(e.target.value)}
                    placeholder="Ej. ND-0045"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Valor (COP) *</label>
                  <input
                    type="number"
                    min={0}
                    value={movAmount || ''}
                    placeholder="0"
                    onChange={(e) => setMovAmount(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-right font-mono"
                  />
                  <span className="block text-[11px] text-slate-500 mt-0.5 text-right">{formatCOP(movAmount)}</span>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowMovementModal(false)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!movBankId || movAmount <= 0) {
                        notify('urgent', 'Datos inválidos', 'Ingresa un valor mayor a 0.');
                        return;
                      }
                      const isDebit = movType === 'rendimiento';
                      const labelMap = {
                        gmf: 'GMF 4x1000 (5305)',
                        comision: 'Comisión Bancaria (5305)',
                        rendimiento: 'Rendimiento Financiero (4210)',
                      };
                      const next = ssotAccounts.map((a: any) => {
                        if (a.id !== movBankId) return a;
                        const prevBal = Number(a.saldoLibros || 0);
                        const newBal = isDebit ? prevBal + movAmount : prevBal - movAmount;
                        const newMov = {
                          id: `MOV-${Date.now()}`,
                          fecha: new Date().toISOString().slice(0, 10),
                          tipo: labelMap[movType],
                          concepto: movConcept.trim() || labelMap[movType],
                          referencia: movRef.trim() || 'NOTA-BANCARIA',
                          debito: isDebit ? movAmount : 0,
                          credito: isDebit ? 0 : movAmount,
                          saldo: newBal,
                        };
                        return {
                          ...a,
                          saldoLibros: newBal,
                          movimientos: [newMov, ...(Array.isArray(a.movimientos) ? a.movimientos : [])],
                        };
                      });
                      try {
                        const db = getFirebaseDb();
                        if (db) {
                          await setDoc(
                            doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias'),
                            JSON.parse(JSON.stringify({ cuentas: next, updatedAt: new Date().toISOString() })),
                            { merge: true }
                          );
                        }
                        setShowMovementModal(false);
                        notify('success', 'Movimiento registrado', 'Libro auxiliar y saldo actualizados.');
                      } catch (err: any) {
                        notify('urgent', 'Error', err?.message || 'No se pudo guardar el movimiento.');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer"
                  >
                    Guardar Movimiento
                  </button>
                </div>
              </div>
            </div>
          )}

          {showTransferModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
              <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
                <h4 className="font-extrabold text-sm text-slate-900">Traslado entre Cuentas Propias</h4>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cuenta Origen *</label>
                  <select
                    value={transferFromId}
                    onChange={(e) => setTransferFromId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Seleccionar origen...</option>
                    {ssotAccounts.map((a: any) => (
                      <option key={a.id} value={a.id}>{a.banco} — {a.numeroCuenta} ({formatCOP(a.saldoLibros || 0)})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Cuenta Destino *</label>
                  <select
                    value={transferToId}
                    onChange={(e) => setTransferToId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Seleccionar destino...</option>
                    {ssotAccounts.filter((a: any) => a.id !== transferFromId).map((a: any) => (
                      <option key={a.id} value={a.id}>{a.banco} — {a.numeroCuenta} ({formatCOP(a.saldoLibros || 0)})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Monto a Trasladar (COP) *</label>
                  <input
                    type="number"
                    min={0}
                    value={transferAmount || ''}
                    placeholder="0"
                    onChange={(e) => setTransferAmount(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-right font-mono"
                  />
                  <span className="block text-[11px] text-slate-500 mt-0.5 text-right">{formatCOP(transferAmount)}</span>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowTransferModal(false)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!transferFromId || !transferToId || transferFromId === transferToId || transferAmount <= 0) {
                        notify('urgent', 'Datos inválidos', 'Selecciona origen, destino distinto y un monto mayor a 0.');
                        return;
                      }
                      const next = ssotAccounts.map((a: any) => {
                        if (a.id === transferFromId) return { ...a, saldoLibros: Number(a.saldoLibros || 0) - transferAmount };
                        if (a.id === transferToId) return { ...a, saldoLibros: Number(a.saldoLibros || 0) + transferAmount };
                        return a;
                      });
                      try {
                        const db = getFirebaseDb();
                        if (db) {
                          await setDoc(
                            doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias'),
                            JSON.parse(JSON.stringify({ cuentas: next, updatedAt: new Date().toISOString() })),
                            { merge: true }
                          );
                        }
                        setShowTransferModal(false);
                        setTransferAmount(0);
                        notify('success', 'Traslado aplicado', `Se trasladaron ${formatCOP(transferAmount)} entre cuentas.`);
                      } catch (err: any) {
                        notify('urgent', 'Error en traslado', err?.message || 'No se pudo guardar el traslado.');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer"
                  >
                    Confirmar Traslado
                  </button>
                </div>
              </div>
            </div>
          )}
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

      {tab === 'flujo' && (() => {
        const cajaHoyBancos = ssotAccounts
          .filter((a: any) => a.activa !== false && String(a.estado || 'Activa') !== 'Inactiva' && (!a.moneda || String(a.moneda).toUpperCase() === 'COP'))
          .reduce((acc: number, a: any) => acc + Number(a.saldoLibros || 0), 0);
        const saldo30 = cajaHoyBancos + cashflow.d30.inflows - cashflow.d30.outflows;
        const saldo60 = saldo30 + cashflow.d60.inflows - cashflow.d60.outflows;
        const saldo90 = saldo60 + cashflow.d90.inflows - cashflow.d90.outflows;
        return (
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-between text-xs">
              <span className="font-bold text-sky-900">Caja Hoy (Bancos Activos COP):</span>
              <span className="font-mono font-extrabold text-sky-800">{formatCOP(cajaHoyBancos)}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { label: 'Horizonte 30 Días', initLabel: 'Caja Hoy (Bancos)', initVal: cajaHoyBancos, data: cashflow.d30, net: saldo30 },
                { label: 'Horizonte 60 Días', initLabel: 'Saldo Inicial (Día 30)', initVal: saldo30, data: cashflow.d60, net: saldo60 },
                { label: 'Horizonte 90 Días', initLabel: 'Saldo Inicial (Día 60)', initVal: saldo60, data: cashflow.d90, net: saldo90 },
              ].map((h) => (
                <div key={h.label} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1.5 text-xs">
                  <p className="font-extrabold text-slate-800 uppercase">{h.label}</p>
                  <p className="text-sky-700 font-bold">{h.initLabel}: {formatCOP(h.initVal)}</p>
                  <p className="text-emerald-700 font-bold">Ingresos CxC Reales: {formatCOP(h.data.inflows)}</p>
                  <p className="text-red-600 font-bold">Egresos CxP + Nómina: {formatCOP(h.data.outflows)}</p>
                  <p className={`text-sm font-extrabold pt-1 border-t border-slate-200 ${h.net >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                    Saldo Proyectado: {formatCOP(h.net)}
                  </p>
                </div>
              ))}
            </div>
            {(() => {
              const items = [
                { label: '30 Días', inc: cashflow.d30.inflows, out: cashflow.d30.outflows },
                { label: '60 Días', inc: cashflow.d60.inflows, out: cashflow.d60.outflows },
                { label: '90 Días', inc: cashflow.d90.inflows, out: cashflow.d90.outflows },
              ];
              const maxVal = Math.max(1, ...items.flatMap((i) => [i.inc, i.out]));
              return (
                <div className="p-4 rounded-2xl border border-slate-200 bg-white">
                  <p className="text-[11px] font-extrabold text-slate-700 uppercase mb-3">
                    Comparativa Ingresos CxC vs Egresos CxP + Nómina
                  </p>
                  <svg viewBox="0 0 420 140" className="w-full h-36">
                    {items.map((it, idx) => {
                      const xBase = 40 + idx * 130;
                      const hInc = Math.round((it.inc / maxVal) * 90);
                      const hOut = Math.round((it.out / maxVal) * 90);
                      return (
                        <g key={it.label}>
                          <rect x={xBase} y={105 - hInc} width={28} height={hInc} rx={4} fill="#10b981" />
                          <rect x={xBase + 34} y={105 - hOut} width={28} height={hOut} rx={4} fill="#ef4444" />
                          <text x={xBase + 31} y={125} textAnchor="middle" fontSize="11" fill="#475569" fontWeight="bold">
                            {it.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              );
            })()}
          </div>
        );
      })()}
      {legalizeAdv && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
            <h4 className="font-extrabold text-sm text-slate-900">Legalizar Gastos — {legalizeAdv.employeeName}</h4>
            <p className="text-slate-600">Anticipo entregado: <strong>{formatCOP(legalizeAdv.amountRequested)}</strong></p>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Valor Gastado Soportado (COP) *</label>
              <input
                type="number"
                min={0}
                value={legalizeSpent || ''}
                placeholder="0"
                onChange={(e) => setLegalizeSpent(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-right font-mono"
              />
              <span className="block text-[11px] text-slate-500 mt-0.5 text-right">{formatCOP(legalizeSpent)}</span>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Proyecto / Centro de Costo (opcional)</label>
              <input
                value={legalizeProjectId}
                onChange={(e) => setLegalizeProjectId(e.target.value)}
                placeholder="Ej. PRY-2026-001"
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold">
              {legalizeAdv.amountRequested - legalizeSpent >= 0
                ? `Saldo a devolver a Tesorería: ${formatCOP(legalizeAdv.amountRequested - legalizeSpent)}`
                : `Saldo a reembolsar al colaborador: ${formatCOP(legalizeSpent - legalizeAdv.amountRequested)}`}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setLegalizeAdv(null)} className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer">
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  await saveGranularRecord(
                    'travel_advances',
                    {
                      ...legalizeAdv,
                      amountLegalized: legalizeSpent,
                      projectId: legalizeProjectId || undefined,
                      status: 'legalizado',
                    },
                    currentUser?.name,
                    'LEGALIZAR_ANTICIPO'
                  );
                  setLegalizeAdv(null);
                  notify('success', 'Anticipo legalizado', 'Gastos registrados correctamente.');
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
              >
                Confirmar Legalización
              </button>
            </div>
          </div>
        </div>
      )}
      {supportPreviewUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
              <h4 className="font-bold text-sm text-white">Soporte de Recaudo</h4>
              <button
                type="button"
                onClick={() => setSupportPreviewUrl(null)}
                className="text-slate-400 hover:text-white cursor-pointer px-2 py-1"
              >
                ✕
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1 flex items-center justify-center bg-slate-950/60">
              {supportPreviewUrl.startsWith('data:application/pdf') || supportPreviewUrl.toLowerCase().includes('.pdf') ? (
                <iframe
                  src={supportPreviewUrl}
                  title="Soporte de recaudo PDF"
                  className="w-full h-[70vh] rounded border border-slate-700"
                />
              ) : (
                <img
                  src={supportPreviewUrl}
                  alt="Soporte de pago"
                  className="max-w-full max-h-[70vh] mx-auto rounded object-contain"
                />
              )}
            </div>
            <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
              <a
                href={supportPreviewUrl}
                download="soporte-recaudo"
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold"
              >
                Descargar
              </a>
              <button
                type="button"
                onClick={() => setSupportPreviewUrl(null)}
                className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
