import React from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle2, Calendar } from 'lucide-react';
import { POLICY_TYPE_LABELS, evaluatePolicyAlert } from '../../../core/services/contractService';
import { formatCOP } from '../../../core/services/trmService';
import { ContractPolicy } from '../../../types';

export type PolicyRowWithAlert = ContractPolicy & {
  contractNumber: string;
  contractTitle: string;
  alert: ReturnType<typeof evaluatePolicyAlert>;
};

interface PoliciesMonitorTabProps {
  allPolicies: PolicyRowWithAlert[];
  onSchedulePolicyInCalendar: (pol: PolicyRowWithAlert) => void;
}

export const PoliciesMonitorTab: React.FC<PoliciesMonitorTabProps> = ({
  allPolicies,
  onSchedulePolicyInCalendar,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
      {allPolicies.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-600">
          No hay pólizas ni garantías registradas. Haz clic en <strong>+ Nueva Póliza</strong> para vincular amparos contractuales (Seriedad, Anticipo, Cumplimiento, Salarios, Estabilidad, Calidad, RCE).
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-xs">
            <colgroup>
              <col className="w-[15%]" />
              <col className="w-[25%]" />
              <col className="w-[18%]" />
              <col className="w-[15%]" />
              <col className="w-[15%]" />
              <col className="w-[12%]" />
            </colgroup>
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="py-2.5 px-3 text-left font-bold">Póliza / Contrato</th>
                <th className="py-2.5 px-3 text-left font-bold">Amparo & Aseguradora</th>
                <th className="py-2.5 px-3 text-right font-bold">Valor Asegurado</th>
                <th className="py-2.5 px-3 text-left font-bold">Vencimiento</th>
                <th className="py-2.5 px-3 text-left font-bold">Estado / Alerta</th>
                <th className="py-2.5 px-3 text-right font-bold">Calendario</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allPolicies.map((pol) => (
                <tr key={pol.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-mono font-bold text-[#00668F]">{pol.policyNumber}</div>
                    <div className="text-[11px] text-slate-600">{pol.contractNumber}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-[#0B1E38]">{POLICY_TYPE_LABELS[pol.policyType]}</div>
                    <div className="text-[11px] text-slate-500">{pol.insurerName}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-[#0B1E38]">
                    {formatCOP(pol.insuredAmountCOP)}
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-slate-700">
                    <div>{pol.expiryDate}</div>
                    <div className="text-slate-500">({pol.alert.daysRemaining} días)</div>
                  </td>
                  <td className="py-2.5 px-3">
                    {pol.alert.alertTier === 'requiere_ampliacion' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                        <ShieldAlert size={11} /> REQUIERE AMPLIACIÓN
                      </span>
                    ) : pol.alert.alertTier === 'vencida' || pol.alert.alertTier === 'critica_15d' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                        <AlertTriangle size={11} /> {pol.alert.alertTier === 'vencida' ? 'Vencida' : 'Alerta <=15d'}
                      </span>
                    ) : pol.alert.alertTier === 'media_30d' || pol.alert.alertTier === 'temprana_60d' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                        <AlertTriangle size={11} /> {pol.alert.alertTier === 'media_30d' ? 'Alerta <=30d' : 'Alerta <=60d'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                        <CheckCircle2 size={11} /> Vigente
                      </span>
                    )}
                    {pol.requiresExpansionReason && (
                      <div className="text-[10px] text-rose-700 mt-0.5">{pol.requiresExpansionReason}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => onSchedulePolicyInCalendar(pol)}
                      className="px-2.5 py-1 rounded-lg bg-[#EBF2FA] hover:bg-sky-100 text-[#0B1E38] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Calendar size={12} />
                      <span>Agendar</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
