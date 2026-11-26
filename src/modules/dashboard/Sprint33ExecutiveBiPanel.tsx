import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, TrendingUp, AlertTriangle, ShieldCheck, Activity } from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { formatCOP, getStoredTRM } from '../../core/services/trmService';
import type { JournalEntry } from '../../types/accounting';
import { subscribeJournalEntries } from '../billing/services/accountingRepository';
import { computeExecutiveBiMetrics } from './biMetricsEngine';

export const Sprint33ExecutiveBiPanel: React.FC = () => {
  const { projects, purchaseOrders, milestones, expenses, employees, opportunities } = useErp();
  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>([]);

  useEffect(() => {
    const unsub = subscribeJournalEntries(setJournalEntries);
    return () => {
      if (unsub) unsub();
    };
  }, []);

  const metrics = useMemo(() => {
    const trmCOP = getStoredTRM();
    const bi = computeExecutiveBiMetrics({
      projects,
      purchaseOrders,
      milestones,
      expenses,
      opportunities,
      journalEntries,
      trmCOP,
    });

    const alerts: string[] = [];
    if (bi.totalCommittedCOP > bi.totalPlannedCostCOP && bi.totalPlannedCostCOP > 0) {
      alerts.push('Riesgo de sobrecosto temprano: comprometido en OC supera el presupuesto planeado.');
    }
    if (employees.length === 0) {
      alerts.push('Cuello de botella: sin personal técnico cargado en Talento Humano.');
    }
    if (projects.length === 0) {
      alerts.push('Sin proyectos activos en ejecución.');
    }

    return { ...bi, alerts };
  }, [projects, purchaseOrders, milestones, expenses, employees, opportunities, journalEntries]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
          <BarChart3 size={16} className="text-[#00668F]" />
          Tablero BI Gerencial Multidimensional & Alertas Predictivas
        </h3>
        <span className="text-[11px] font-bold text-slate-500">
          {metrics.fromAccountingLedger ? 'Fuente: Libro Diario NIIF' : 'Fuente: Proyectos & OC (COP)'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1"><TrendingUp size={12} /> Finanzas / Contratado</p>
          <p className="text-base font-extrabold text-slate-800 mt-1">{formatCOP(metrics.totalContractedCOP)}</p>
          <p className="text-[11px] text-emerald-700 font-bold">Margen EAC: {metrics.projectedMarginPctLabel}</p>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1"><Activity size={12} /> Operaciones / Comprometido</p>
          <p className="text-base font-extrabold text-[#00668F] mt-1">{formatCOP(metrics.totalCommittedCOP)}</p>
          <p className="text-[11px] text-slate-500">EAC: {formatCOP(metrics.totalEacCOP)}</p>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-[11px] font-bold text-slate-500 uppercase">Pipeline Comercial</p>
          <p className="text-base font-extrabold text-slate-800 mt-1">{formatCOP(metrics.pipelineValueCOP)}</p>
          <p className="text-[11px] text-slate-500">{opportunities.length} oportunidades</p>
        </div>
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
          <p className="text-[11px] font-bold text-slate-500 uppercase flex items-center gap-1"><ShieldCheck size={12} /> Talento & HSEQ</p>
          <p className="text-base font-extrabold text-slate-800 mt-1">{employees.length} colaboradores</p>
          <p className="text-[11px] text-emerald-700 font-bold">{projects.length} proyectos activos</p>
        </div>
      </div>

      {metrics.alerts.length > 0 && (
        <div className="space-y-1.5">
          {metrics.alerts.map((a, idx) => (
            <div key={idx} className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 flex items-center gap-2">
              <AlertTriangle size={14} className="text-amber-600 shrink-0" />
              <span>{a}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
