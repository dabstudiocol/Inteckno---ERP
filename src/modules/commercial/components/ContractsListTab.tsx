import React from 'react';
import { ArrowUpRight, MessageSquarePlus, FolderOpen, CheckCircle2, PauseCircle, Archive, Edit3, ShieldPlus } from 'lucide-react';
import { CONTRACT_MODALITY_LABELS } from '../../../core/services/contractService';
import { formatCOP } from '../../../core/services/trmService';
import { Contract, UserRole } from '../../../types';

const STATUS_BADGE: Record<Contract['status'], string> = {
  borrador: 'bg-slate-100 text-slate-700 border-slate-300',
  activo: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  suspendido: 'bg-amber-50 text-amber-800 border-amber-200',
  liquidado: 'bg-sky-50 text-[#00668F] border-sky-200',
};

const AUTHORIZED_CONTRACT_TRANSITION_ROLES: UserRole[] = [
  'admin_sistemas',
  'gerente_general',
  'gerente_administrativa',
  'gerente_proyectos',
  'coord_administrativo',
];

interface ContractsListTabProps {
  contracts: Contract[];
  currentUserRole: UserRole;
  onOpenComments: (contract: Contract) => void;
  onTransitionStatus: (contract: Contract, nextStatus: Contract['status']) => void;
  onEditContract?: (contract: Contract) => void;
  onGeneratePolicies?: (contract: Contract) => void;
  onOpenAddendum?: (contract: Contract) => void;
  onOpenEdms?: (contract: Contract) => void;
  navigateWithContext: (targetModule: string, action: string, data?: any) => void;
}

export const ContractsListTab: React.FC<ContractsListTabProps> = ({
  contracts,
  currentUserRole,
  onOpenComments,
  onTransitionStatus,
  onEditContract,
  onGeneratePolicies,
  onOpenAddendum,
  onOpenEdms,
  navigateWithContext,
}) => {
  const canTransition = AUTHORIZED_CONTRACT_TRANSITION_ROLES.includes(currentUserRole);

  return (
    <div className="bg-[#1E222B] rounded-2xl overflow-hidden">
      {contracts.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-400">
          No hay contratos formales registrados aún. Crea el primer contrato con su modalidad, anticipos, retegarantías o consorcio.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-fixed text-xs">
            <colgroup>
              <col className="w-[15%]" />
              <col className="w-[23%]" />
              <col className="w-[18%]" />
              <col className="w-[15%]" />
              <col className="w-[14%]" />
              <col className="w-[15%]" />
            </colgroup>
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="py-2.5 px-3 text-left font-bold">Contrato & Estado</th>
                <th className="py-2.5 px-3 text-left font-bold">Objeto & Cliente</th>
                <th className="py-2.5 px-3 text-left font-bold">Modalidad & Consorcio</th>
                <th className="py-2.5 px-3 text-right font-bold">Valor Actual</th>
                <th className="py-2.5 px-3 text-left font-bold">Vigencia</th>
                <th className="py-2.5 px-3 text-right font-bold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contracts.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-mono font-bold text-[#00668F]">{c.contractNumber}</div>
                    <span
                      className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        STATUS_BADGE[c.status] || STATUS_BADGE.borrador
                      }`}
                    >
                      {c.status}
                    </span>
                    {c.projectCode && (
                      <button
                        type="button"
                        onClick={() => navigateWithContext('proyectos', 'select', { projectId: c.projectId })}
                        className="text-[10px] font-bold text-emerald-700 hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
                      >
                        <span>{c.projectCode}</span>
                        <ArrowUpRight size={10} />
                      </button>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-[#0B1E38] truncate">{c.title}</div>
                    <div className="text-[11px] text-slate-600 truncate">{c.clientName}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#0B1E38]">{CONTRACT_MODALITY_LABELS[c.modality]}</div>
                    {c.isConsortium && (
                      <div className="mt-0.5 space-y-0.5">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-[#00668F] border border-sky-200">
                          Consorcio {c.intecknoParticipationPct}% ({c.consortiumMembers?.length || 1} miembros)
                        </span>
                        {c.consortiumNit && (
                          <div className="text-[10px] font-mono text-slate-500">NIT UT: {c.consortiumNit}</div>
                        )}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="font-extrabold text-white">{formatCOP(c.contractValueCOP)}</div>
                    {Number((c as any).valorContratado || 0) > 0 && Number((c as any).valorContratado) !== Number(c.contractValueCOP) && (
                      <div className="text-[10px] text-slate-400">
                        Base: {formatCOP(Number((c as any).valorContratado))}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400">
                      Ant: {c.advancePercentage}% ({formatCOP(Math.round((c.contractValueCOP || 0) * ((c.advancePercentage || 0) / 100)))}) • Ret: {c.retentionPercentage}% ({formatCOP(Math.round((c.contractValueCOP || 0) * ((c.retentionPercentage || 0) / 100)))})
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-slate-700">
                    <div>Inicio: {c.startDate}</div>
                    <div>Fin: {c.endDate}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex items-center justify-end gap-1 flex-wrap">
                      {onEditContract && (
                        <button
                          type="button"
                          onClick={() => onEditContract(c)}
                          className="px-2 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-slate-200 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 size={11} />
                          <span>Editar</span>
                        </button>
                      )}
                      {onGeneratePolicies && (
                        <button
                          type="button"
                          onClick={() => onGeneratePolicies(c)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                            (c.policies || []).length === 0
                              ? 'bg-[#F97316] hover:bg-[#EA580C] text-white'
                              : 'bg-[#262B38] hover:bg-[#323846] text-[#F97316]'
                          }`}
                        >
                          <ShieldPlus size={11} />
                          <span>{(c.policies || []).length === 0 ? 'Autogenerar Pólizas y Checklist EDMS' : 'Pólizas'}</span>
                        </button>
                      )}
                      {onOpenAddendum && (
                        <button
                          type="button"
                          onClick={() => onOpenAddendum(c)}
                          className="px-2 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-[10px] font-bold cursor-pointer"
                        >
                          Otrosí
                        </button>
                      )}
                      {onOpenEdms && (
                        <button
                          type="button"
                          onClick={() => onOpenEdms(c)}
                          className="px-2 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-slate-200 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FolderOpen size={11} />
                          <span>EDMS</span>
                        </button>
                      )}
                      {canTransition && (c.status === 'borrador' || c.status === 'suspendido') && (
                        <button
                          type="button"
                          onClick={() => onTransitionStatus(c, 'activo')}
                          className="px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 size={11} />
                          <span>Activar</span>
                        </button>
                      )}
                      {canTransition && c.status === 'activo' && (
                        <button
                          type="button"
                          onClick={() => onTransitionStatus(c, 'suspendido')}
                          className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <PauseCircle size={11} />
                          <span>Suspender</span>
                        </button>
                      )}
                      {canTransition && (c.status === 'activo' || c.status === 'suspendido' || c.status === 'borrador') && (
                        <button
                          type="button"
                          onClick={() => onTransitionStatus(c, 'liquidado')}
                          className="px-2 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-slate-300 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Archive size={11} />
                          <span>Liquidar</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenComments(c)}
                        className="p-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] cursor-pointer"
                        title="Comentarios y Bitácora"
                      >
                        <MessageSquarePlus size={12} />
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
