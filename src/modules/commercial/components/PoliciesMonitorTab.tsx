import React from 'react';
import { ShieldAlert, AlertTriangle, CheckCircle2, Calendar, Edit3, Trash2, Clock } from 'lucide-react';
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
  onEditPolicy?: (pol: PolicyRowWithAlert) => void;
  onDeletePolicy?: (pol: PolicyRowWithAlert) => void;
}

export const PoliciesMonitorTab: React.FC<PoliciesMonitorTabProps> = ({
  allPolicies,
  onSchedulePolicyInCalendar,
  onEditPolicy,
  onDeletePolicy,
}) => {
  return (
    <div className="bg-[#1E222B] rounded-2xl overflow-hidden">
      {allPolicies.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">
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
              <tr className="bg-[#161920] text-slate-300">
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
                <tr key={pol.id} className="hover:bg-[#262B38]/60">
                  <td className="py-2.5 px-3">
                    <div className="font-mono font-bold text-[#38BDF8]">{pol.policyNumber}</div>
                    <div className="text-[11px] text-slate-400">{pol.contractNumber}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-white">{POLICY_TYPE_LABELS[pol.policyType]}</div>
                    <div className="text-[11px] text-slate-400">{pol.insurerName}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-white">
                    <div>{formatCOP(pol.insuredAmountCOP)}</div>
                    <div className="text-[10px] font-normal text-slate-400">
                      {pol.policyType === 'cumplimiento'
                        ? '20% del contrato • Fin + 6 meses'
                        : pol.policyType === 'buen_manejo_anticipo'
                        ? '100% del anticipo • Fin + 6 meses'
                        : pol.policyType === 'salarios_prestaciones'
                        ? '10% del contrato • Fin + 3 años'
                        : pol.policyType === 'estabilidad_obra' || pol.policyType === 'calidad_servicio'
                        ? '20% del contrato • Fin + 5 años'
                        : '10% del contrato • Plazo ejecución'}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-slate-300">
                    <div>{pol.expiryDate}</div>
                    <div className="text-slate-400">({pol.alert.daysRemaining} días)</div>
                  </td>
                  <td className="py-2.5 px-3">
                    {pol.alert.alertTier === 'pendiente_emision' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#262B38] text-[#F97316]">
                        <Clock size={11} /> Pendiente de Emisión
                      </span>
                    ) : pol.alert.alertTier === 'requiere_ampliacion' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">
                        <ShieldAlert size={11} /> REQUIERE AMPLIACIÓN
                      </span>
                    ) : pol.alert.alertTier === 'vencida' || pol.alert.alertTier === 'critica_15d' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">
                        <AlertTriangle size={11} /> {pol.alert.alertTier === 'vencida' ? 'Vencida' : 'Alerta <=15d'}
                      </span>
                    ) : pol.alert.alertTier === 'media_30d' || pol.alert.alertTier === 'temprana_60d' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                        <AlertTriangle size={11} /> {pol.alert.alertTier === 'media_30d' ? 'Alerta <=30d' : 'Alerta <=60d'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                        <CheckCircle2 size={11} /> Vigente
                      </span>
                    )}
                    {pol.requiresExpansionReason && (
                      <div className="text-[10px] text-rose-300 mt-0.5">{pol.requiresExpansionReason}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      {onEditPolicy && (
                        <button
                          type="button"
                          onClick={() => onEditPolicy(pol)}
                          className="p-1.5 rounded-lg bg-[#262B38] hover:bg-[#323846] text-slate-200 cursor-pointer"
                          title="Editar póliza"
                        >
                          <Edit3 size={12} />
                        </button>
                      )}
                      {onDeletePolicy && (
                        <button
                          type="button"
                          onClick={() => onDeletePolicy(pol)}
                          className="p-1.5 rounded-lg bg-[#262B38] hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                          title="Eliminar póliza"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSchedulePolicyInCalendar(pol)}
                        className="px-2 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        title="Agendar en Calendario"
                      >
                        <Calendar size={12} />
                      </button>
                    </div>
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
