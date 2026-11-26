import React, { useEffect, useState } from 'react';
import { BookOpen, Download, Lock, Unlock, RotateCcw } from 'lucide-react';
import type { Project, User } from '../../../types';
import type { AccountingPeriod, JournalEntry } from '../../../types/accounting';
import { formatCOP } from '../../../core/services/trmService';
import {
  buildBalanceSheetESF,
  buildIncomeStatementPG,
  buildReversalJournalEntry,
  buildTrialBalance,
} from '../services/accountingEngine';
import {
  buildExogena1001,
  buildExogena1003,
  buildExogena1005to1009,
} from '../services/taxColombiaEngine';
import {
  postJournalEntryToCloud,
  saveAccountingPeriod,
  subscribeAccountingPeriods,
  subscribeJournalEntries,
} from '../services/accountingRepository';

interface AccountingLedgerTabProps {
  projects: Project[];
  currentUser: User;
  notify: (type: 'success' | 'urgent' | 'warning' | 'info', title: string, message: string) => void;
}

type LedgerSubView = 'journal' | 'pg' | 'esf' | 'periods_exogena';

export const AccountingLedgerTab: React.FC<AccountingLedgerTabProps> = ({
  projects,
  currentUser,
  notify,
}) => {
  const [subView, setSubView] = useState<LedgerSubView>('journal');
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [periods, setPeriods] = useState<AccountingPeriod[]>([]);
  const [filterProjectId, setFilterProjectId] = useState('');
  const [filterPeriodKey, setFilterPeriodKey] = useState('');
  const [newPeriodKey, setNewPeriodKey] = useState(() => new Date().toISOString().slice(0, 7));
  const [exogenaYear, setExogenaYear] = useState(() => new Date().getFullYear());

  useEffect(() => {
    const unsubEntries = subscribeJournalEntries(setEntries);
    const unsubPeriods = subscribeAccountingPeriods(setPeriods);
    return () => {
      if (unsubEntries) unsubEntries();
      if (unsubPeriods) unsubPeriods();
    };
  }, []);

  const filter = React.useMemo(
    () => ({
      ...(filterProjectId ? { projectId: filterProjectId } : {}),
      ...(filterPeriodKey ? { periodKey: filterPeriodKey } : {}),
    }),
    [filterProjectId, filterPeriodKey]
  );

  const trialBalance = React.useMemo(() => buildTrialBalance(entries, undefined, filter), [entries, filter]);
  const incomeStatement = React.useMemo(() => buildIncomeStatementPG(entries, filter), [entries, filter]);
  const balanceSheet = React.useMemo(() => buildBalanceSheetESF(entries, filter), [entries, filter]);

  const handleTogglePeriod = async (periodKey: string, nextStatus: 'abierto' | 'cerrado') => {
    if (!/^\d{4}-\d{2}$/.test(periodKey)) {
      notify('warning', 'Período Inválido', 'Use formato YYYY-MM.');
      return;
    }
    const [y, m] = periodKey.split('-').map(Number);
    const now = new Date().toISOString();
    const record: AccountingPeriod = {
      id: periodKey,
      periodKey,
      year: y,
      month: m,
      status: nextStatus,
      ...(nextStatus === 'cerrado'
        ? { closedAt: now, closedBy: currentUser.id }
        : { reopenedAt: now, reopenedBy: currentUser.id }),
    };
    await saveAccountingPeriod(record, currentUser.id);
    notify('success', 'Período Actualizado', `Período ${periodKey} marcado como ${nextStatus}.`);
  };

  const handleReverseEntry = async (entry: JournalEntry) => {
    try {
      const revDate = new Date().toISOString().split('T')[0];
      const reversal = buildReversalJournalEntry(
        entry,
        {
          reversalDate: revDate,
          entryNumber: `REV-${entry.entryNumber}`,
          createdBy: currentUser.id,
          reason: 'Reversión contable por contrapartida',
        },
        periods
      );
      await postJournalEntryToCloud(
        {
          id: reversal.id,
          entryNumber: reversal.entryNumber,
          date: reversal.date,
          description: reversal.description,
          originType: 'REVERSAL',
          originId: entry.id,
          idempotencyKey: reversal.idempotencyKey,
          lines: reversal.lines,
          createdBy: currentUser.id,
          projectId: entry.projectId,
          costCenter: entry.costCenter,
          reversesEntryId: entry.id,
        },
        currentUser.id,
        periods
      );
      notify('success', 'Asiento Revertido', `Se generó contrapartida ${reversal.entryNumber}.`);
    } catch (err: any) {
      notify('urgent', 'No se pudo revertir', err?.message || 'Verifique que el período esté abierto.');
    }
  };

  const handleExportExogenaCsv = () => {
    const f1001 = buildExogena1001(entries, exogenaYear);
    const f1003 = buildExogena1003(entries, exogenaYear);
    const f1005to9 = buildExogena1005to1009(entries, exogenaYear);
    const allRows = [
      ...f1001,
      ...f1003,
      ...f1005to9.f1005_ivaDescontable,
      ...f1005to9.f1006_ivaGenerado,
      ...f1005to9.f1007_ingresos,
      ...f1005to9.f1008_saldosCxC,
      ...f1005to9.f1009_saldosCxP,
    ];
    const header = 'Formato,NIT,Tercero,BaseCOP,ImpuestoRetencionCOP,Cuentas\n';
    const body = allRows
      .map((r) => `${r.formatCode},"${r.thirdPartyNit}","${r.thirdPartyName.replace(/"/g, '')}",${r.baseAmountCOP},${r.taxOrWithholdingCOP},"${r.accountCodes.join(';')}"`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `exogena_dian_${exogenaYear}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'Exógena Exportada', `${allRows.length} registros exportados para ${exogenaYear}.`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BookOpen size={20} className="text-[#00668F]" />
          <div>
            <h3 className="text-sm font-bold text-gray-900">Contabilidad NIIF / PUC — Libro Diario, ESF, P&G y Cierre</h3>
            <p className="text-xs text-gray-500">{entries.length} asientos registrados en `journal_entries`</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={filterProjectId} onChange={(e) => setFilterProjectId(e.target.value)} className="p-2 rounded-xl border border-slate-200">
            <option value="">Todos los Proyectos / CC</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
            ))}
          </select>
          <input
            type="month"
            value={filterPeriodKey}
            onChange={(e) => setFilterPeriodKey(e.target.value)}
            className="p-2 rounded-xl border border-slate-200"
          />
          {filterPeriodKey && (
            <button type="button" onClick={() => setFilterPeriodKey('')} className="px-2 py-1 text-slate-500 hover:text-slate-800 cursor-pointer">Limpiar</button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {([
          { id: 'journal', label: 'Libro Diario & Balance Prueba' },
          { id: 'pg', label: 'Estado de Resultados (P&G)' },
          { id: 'esf', label: 'Balance General (ESF)' },
          { id: 'periods_exogena', label: 'Cierre de Períodos & Exógena' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubView(t.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${subView === t.id ? 'bg-[#00668F] text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subView === 'journal' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[700px]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-gray-200">
                <tr>
                  <th className="p-3">Comprobante</th>
                  <th className="p-3">Fecha / Período</th>
                  <th className="p-3">Descripción</th>
                  <th className="p-3 text-right">Débito COP</th>
                  <th className="p-3 text-right">Crédito COP</th>
                  <th className="p-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {entries.filter((e) => (!filterPeriodKey || e.periodKey === filterPeriodKey) && (!filterProjectId || e.projectId === filterProjectId)).map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="p-3 font-mono font-bold text-slate-900">{entry.entryNumber}</td>
                    <td className="p-3 text-slate-600">{entry.date} ({entry.periodKey})</td>
                    <td className="p-3 text-slate-800">{entry.description}</td>
                    <td className="p-3 text-right font-mono font-bold">{formatCOP(entry.totalDebitCOP)}</td>
                    <td className="p-3 text-right font-mono font-bold">{formatCOP(entry.totalCreditCOP)}</td>
                    <td className="p-3 text-right">
                      {entry.originType !== 'REVERSAL' && (
                        <button
                          type="button"
                          onClick={() => handleReverseEntry(entry)}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw size={12} /> Revertir
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4">
            <h4 className="text-xs font-bold text-slate-900 mb-2">
              Balance de Prueba ({trialBalance.balanced ? 'Cuadrado' : 'Descuadrado'})
            </h4>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-gray-200">
                <tr>
                  <th className="p-2">Cuenta PUC</th>
                  <th className="p-2 text-right">Débito</th>
                  <th className="p-2 text-right">Crédito</th>
                  <th className="p-2 text-right">Saldo Neto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {trialBalance.rows.map((r) => (
                  <tr key={r.accountCode}>
                    <td className="p-2 font-medium">{r.accountCode} — {r.accountName}</td>
                    <td className="p-2 text-right font-mono">{formatCOP(r.totalDebitCOP)}</td>
                    <td className="p-2 text-right font-mono">{formatCOP(r.totalCreditCOP)}</td>
                    <td className="p-2 text-right font-mono font-bold">{formatCOP(r.netBalanceCOP)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'pg' && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-emerald-700 font-bold block">Ingresos Operacionales + FX</span>
            <span className="text-lg font-black text-emerald-900">{formatCOP(incomeStatement.revenueCOP)}</span>
          </div>
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
            <span className="text-amber-700 font-bold block">Costos Directos & Gastos</span>
            <span className="text-lg font-black text-amber-900">{formatCOP(incomeStatement.directCostsCOP + incomeStatement.operatingExpensesCOP + incomeStatement.fxExpenseCOP)}</span>
          </div>
          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200">
            <span className="text-[#00668F] font-bold block">Utilidad Neta del Período</span>
            <span className="text-lg font-black text-slate-900">{formatCOP(incomeStatement.netIncomeCOP)}</span>
          </div>
        </div>
      )}

      {subView === 'esf' && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-600 font-bold block">Total Activos (Clase 1)</span>
            <span className="text-lg font-black text-slate-900">{formatCOP(balanceSheet.assetsCOP)}</span>
          </div>
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-600 font-bold block">Total Pasivos (Clase 2)</span>
            <span className="text-lg font-black text-slate-900">{formatCOP(balanceSheet.liabilitiesCOP)}</span>
          </div>
          <div className="p-4 rounded-xl bg-sky-50 border border-sky-200">
            <span className="text-[#00668F] font-bold block">Patrimonio + Resultado ({balanceSheet.balanced ? 'Cuadrado' : 'Revisar'})</span>
            <span className="text-lg font-black text-slate-900">{formatCOP(balanceSheet.equityCOP)}</span>
          </div>
        </div>
      )}

      {subView === 'periods_exogena' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
            <h4 className="font-bold text-slate-900">Cierre y Apertura de Períodos Contables</h4>
            <div className="flex gap-2">
              <input type="month" value={newPeriodKey} onChange={(e) => setNewPeriodKey(e.target.value)} className="p-2 rounded-xl border border-slate-200 flex-1" />
              <button type="button" onClick={() => handleTogglePeriod(newPeriodKey, 'cerrado')} className="px-3 py-2 rounded-xl bg-rose-600 text-white font-bold flex items-center gap-1 cursor-pointer">
                <Lock size={13} /> Cerrar Mes
              </button>
              <button type="button" onClick={() => handleTogglePeriod(newPeriodKey, 'abierto')} className="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer">
                <Unlock size={13} /> Abrir Mes
              </button>
            </div>
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {periods.map((p) => (
                <div key={p.id} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="font-mono font-bold">{p.periodKey}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.status === 'cerrado' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                    {p.status.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-3">
            <h4 className="font-bold text-slate-900">Exportación Exógena DIAN (Formatos 1001, 1003, 1005–1009)</h4>
            <div className="flex gap-2 items-center">
              <input
                type="number"
                value={exogenaYear}
                onChange={(e) => setExogenaYear(Number(e.target.value) || 2026)}
                className="p-2 rounded-xl border border-slate-200 w-28 font-mono font-bold"
              />
              <button type="button" onClick={handleExportExogenaCsv} className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold flex items-center gap-1.5 cursor-pointer">
                <Download size={14} /> Descargar CSV Exógena
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
