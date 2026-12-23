import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ChevronRight, MoreVertical, Pencil, ShoppingBag, ShieldAlert, Trash2 } from 'lucide-react';
import { Project, WBSTask } from '../../../../types';
import { formatCOP } from '../../../../core/services/trmService';
import { calculateProjectFinancials } from '../../../../core/services/projectFinancialEngine';
import { formatProjectStatus } from '../../ProjectsModule';

interface ProjectsTableViewProps {
  filteredProjects: Project[];
  tasks: WBSTask[];
  purchaseOrders?: any[];
  requisitions?: any[];
  getStatusBadge: (status: string) => { color: string; label?: string };
  onSelectProject: (projectId: string, initialTab?: string) => void;
  onUpdateProjectStatus: (projectId: string, status: Project['status']) => void;
  onEditProject?: (project: Project) => void;
  onDeleteProject: (project: Project) => void;
}

export const ProjectsTableView: React.FC<ProjectsTableViewProps> = ({
  filteredProjects,
  tasks,
  purchaseOrders = [],
  requisitions = [],
  getStatusBadge,
  onSelectProject,
  onEditProject,
  onDeleteProject,
}) => {
  const [openMenu, setOpenMenu] = useState<{ proj: Project; totalCost: number; top: number; left: number } | null>(null);
  const [openRadar, setOpenRadar] = useState<{
    projectId: string;
    type: 'COM' | 'PRE' | 'SGI';
    top: number;
    left: number;
    title: string;
    alerts: string[];
    tab: string;
    tabLabel: string;
  } | null>(null);
  const now = new Date();

  return (
    <div className="bg-[#262930] rounded-2xl p-3 border-none">
      <div className="w-full overflow-x-auto">
        <table className="w-full min-w-[1220px] table-fixed text-left text-xs">
          <thead>
            <tr className="bg-[#0B1E38] text-white">
              <th className="py-3.5 px-3 w-[220px] rounded-tl-xl">Código y Proyecto</th>
              <th className="py-3.5 px-3 w-[160px]">Cliente y Línea STC</th>
              <th className="py-3.5 px-3 w-[130px]">Equipo Clave</th>
              <th className="py-3.5 px-3 w-[140px]">Cronograma y Plazo</th>
              <th className="py-3.5 px-3 w-[170px] text-right">Control Presupuestal</th>
              <th className="py-3.5 px-3 w-[145px]">Avance Dual</th>
              <th className="py-3.5 px-3 w-[110px] text-center">Radar Alertas</th>
              <th className="py-3.5 px-3 w-[175px] text-right rounded-tr-xl">Estado y Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-700/40">
            {filteredProjects.map((proj) => {
              const badge = getStatusBadge(proj.status);
              const projTasks = tasks.filter((t) => t.projectId === proj.id);
              const financials = calculateProjectFinancials(proj, projTasks);

              const contractValue = Number((proj as any).contractValueCOP || (proj as any).contractValue || proj.budgetPV || financials.plannedCostPV || 0);
              const projPos = purchaseOrders.filter((po: any) => !po.isDeleted && po.projectId === proj.id);
              const committedCost = projPos.reduce((s: number, po: any) => s + Number(po.totalAmountCOP || po.totalCOP || 0), 0);
              const executedCost = Number(proj.actualCostAC || (proj as any).executedCostCOP || 0);
              const totalCost = Math.max(executedCost, committedCost);
              const marginPct = contractValue > 0 ? ((contractValue - totalCost) / contractValue) * 100 : 0;

              const physicalProgress =
                proj.budgetPV > 0
                  ? Math.round(((proj.earnedValueEV || 0) / proj.budgetPV) * 100)
                  : Number((proj as any).progressPercent || 0);
              const budgetConsumedPct = contractValue > 0 ? Math.round((totalCost / contractValue) * 100) : 0;

              let daysRemaining: number | null = null;
              if (proj.endDate) {
                const end = new Date(proj.endDate);
                if (!isNaN(end.getTime())) {
                  daysRemaining = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                }
              }

              const activeSolpeds = requisitions.filter(
                (r: any) => !r.isDeleted && r.projectId === proj.id && r.status !== 'auto_po_generated' && r.status !== 'fulfilled'
              );
              const pendingDeliveries = projPos.filter(
                (po: any) => po.status !== 'received' && po.status !== 'closed' && po.status !== 'cancelled'
              );
              const comCount = activeSolpeds.length + pendingDeliveries.length;

              const isOverBudget = contractValue > 0 && totalCost > contractValue;
              const budgetDeviation = budgetConsumedPct - physicalProgress;
              const preCount = (isOverBudget ? 1 : 0) + (budgetDeviation > 15 ? 1 : 0);
              const preCritical = isOverBudget || budgetDeviation > 25;

              const hseqAlerts = Number((proj as any).hseqAlertsCount || 0);
              const sgiCount = hseqAlerts;
              const amendmentsCount = Array.isArray((proj as any).amendments) ? (proj as any).amendments.length : 0;

              const statusLabel =
                proj.status === 'active'
                  ? 'En ejecución'
                  : proj.status === 'in_adjustments'
                  ? 'En ajustes'
                  : proj.status === 'on_hold'
                  ? 'En espera'
                  : proj.status === 'cancelled'
                  ? 'Cancelado'
                  : proj.status === 'completed'
                  ? 'Cerrado'
                  : proj.status === 'archived'
                  ? 'Archivado'
                  : badge.label || formatProjectStatus(proj.status || (proj as any).estado);

              return (
                <tr
                  key={proj.id}
                  onClick={() => onSelectProject(proj.id)}
                  className="hover:bg-[#31353F] cursor-pointer transition-colors"
                >
                  {/* 1. Código y Proyecto */}
                  <td className="py-3 px-3 align-top">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[11px] font-black text-[#93C5FD]" title={proj.code}>
                        {proj.code}
                      </span>
                      {amendmentsCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                          Otrosí ({amendmentsCount})
                        </span>
                      )}
                    </div>
                    <div className="font-bold text-white line-clamp-2 mt-0.5 leading-snug" title={proj.name}>
                      {proj.name}
                    </div>
                    {((proj as any).contractNumber || (proj as any).poNumber) && (
                      <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                        CTO/OC: {(proj as any).contractNumber || (proj as any).poNumber}
                      </div>
                    )}
                  </td>

                  {/* 2. Cliente y Línea STC */}
                  <td className="py-3 px-3 align-top">
                    <div className="font-bold text-white truncate" title={proj.clientName}>
                      {proj.clientName}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1">
                      <span className="inline-block truncate capitalize px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[rgba(25,103,158,0.35)] text-[#93C5FD]">
                        {proj.lineOfBusiness || 'STC / END'}
                      </span>
                    </div>
                    {(proj as any).costCenterCode && (
                      <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                        CC: {(proj as any).costCenterCode}
                      </div>
                    )}
                  </td>

                  {/* 3. Equipo Clave */}
                  <td className="py-3 px-3 align-top">
                    <div className="font-semibold text-[#E5E7EB] truncate" title={proj.supervisorName || 'Sin asignar'}>
                      {proj.supervisorName || 'Sin asignar'}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">Responsable</div>
                  </td>

                  {/* 4. Cronograma y Plazo */}
                  <td className="py-3 px-3 align-top text-[11px] leading-tight">
                    {!proj.startDate && !proj.endDate && onEditProject ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditProject(proj);
                        }}
                        className="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-[10px] font-bold cursor-pointer transition-colors"
                      >
                        + Definir fechas
                      </button>
                    ) : (
                      <>
                        <div className="text-slate-400">
                          Ini: <span className="font-mono font-bold text-white">{proj.startDate || '—'}</span>
                        </div>
                        <div className="text-slate-400 mt-0.5">
                          Fin: <span className="font-mono font-bold text-white">{proj.endDate || '—'}</span>
                        </div>
                      </>
                    )}
                    {daysRemaining !== null && proj.status !== 'completed' && proj.status !== 'cancelled' && (
                      <div
                        className={`mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          daysRemaining < 0
                            ? 'bg-rose-500/20 text-rose-300'
                            : daysRemaining <= 15
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-slate-700/60 text-slate-300'
                        }`}
                      >
                        {daysRemaining < 0 ? `${Math.abs(daysRemaining)}d atraso` : `${daysRemaining}d rest.`}
                      </div>
                    )}
                  </td>

                  {/* 5. Control Presupuestal */}
                  <td className="py-3 px-3 align-top text-right tabular-nums">
                    <div className="font-extrabold text-white" title="Valor Contratado">
                      {formatCOP(contractValue)}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5" title="Costo Ejecutado + Comprometido">
                      Costo: {formatCOP(totalCost)}
                    </div>
                    <div
                      className={`text-[10px] font-bold mt-0.5 ${
                        marginPct >= 15 ? 'text-emerald-400' : marginPct >= 0 ? 'text-amber-400' : 'text-rose-400'
                      }`}
                    >
                      Margen: {marginPct.toFixed(1)}%
                    </div>
                  </td>

                  {/* 6. Avance Dual */}
                  <td className="py-3 px-3 align-top">
                    <div className="space-y-1.5">
                      <div>
                        <div className="flex justify-between text-[10px] mb-0.5">
                          <span className="text-slate-300">Físico</span>
                          <span className="font-mono font-bold text-sky-400">{physicalProgress}%</span>
                        </div>
                        <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden">
                          <div
                            className="bg-sky-500 h-1.5 rounded-full transition-all"
                            style={{ width: `${Math.min(100, Math.max(physicalProgress, physicalProgress > 0 ? 5 : 0))}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[10px] mb-0.5">
                          <span className="text-slate-300">Presup.</span>
                          <span
                            className={`font-mono font-bold ${
                              budgetConsumedPct > 95 || budgetConsumedPct - physicalProgress > 25
                                ? 'text-rose-400'
                                : budgetConsumedPct - physicalProgress > 15
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {budgetConsumedPct}%
                          </span>
                        </div>
                        <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-1.5 rounded-full transition-all ${
                              budgetConsumedPct > 95 || budgetConsumedPct - physicalProgress > 25
                                ? 'bg-rose-500'
                                : budgetConsumedPct - physicalProgress > 15
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(budgetConsumedPct, budgetConsumedPct > 0 ? 5 : 0))}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* 7. Radar de Alertas */}
                  <td className="py-3 px-3 align-top relative" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-center gap-1">
                      {(
                        [
                          {
                            type: 'COM' as const,
                            count: comCount,
                            critical: false,
                            title: 'Compras y Abastecimiento',
                            tab: 'suministros',
                            tabLabel: 'Ir a Suministros del Proyecto →',
                            alerts: [
                              ...(activeSolpeds.length > 0 ? [`${activeSolpeds.length} SOLPED(s) pendientes de gestión`] : []),
                              ...(pendingDeliveries.length > 0 ? [`${pendingDeliveries.length} OC(s) con entrega pendiente`] : []),
                            ],
                          },
                          {
                            type: 'PRE' as const,
                            count: preCount,
                            critical: preCritical,
                            title: 'Presupuesto y Costos',
                            tab: 'costos',
                            tabLabel: 'Ir a Costos del Proyecto →',
                            alerts: [
                              ...(isOverBudget ? [`Sobrecosto real: ${formatCOP(totalCost)} > ${formatCOP(contractValue)}`] : []),
                              ...(budgetDeviation > 15 ? [`Desviación presupuestal de +${budgetDeviation}% vs. avance físico`] : []),
                            ],
                          },
                          {
                            type: 'SGI' as const,
                            count: sgiCount,
                            critical: sgiCount > 0,
                            title: 'Calidad, HSEQ y Pólizas',
                            tab: 'hseq',
                            tabLabel: 'Ir a HSEQ del Proyecto →',
                            alerts: sgiCount > 0 ? [`${sgiCount} alerta(s) de HSEQ / Pólizas / Calibración END`] : [],
                          },
                        ]
                      ).map((pill) => {
                        const isOpen = openRadar?.projectId === proj.id && openRadar?.type === pill.type;
                        const colorClass =
                          pill.count === 0
                            ? 'opacity-40 bg-slate-800/60 border-slate-700/50 text-slate-400'
                            : pill.critical
                            ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                            : 'bg-amber-500/15 border-amber-500/40 text-amber-300';

                        return (
                          <div key={pill.type} className="relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                if (isOpen) {
                                  setOpenRadar(null);
                                } else {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setOpenMenu(null);
                                  setOpenRadar({
                                    projectId: proj.id,
                                    type: pill.type,
                                    top: rect.bottom + 6,
                                    left: Math.min(window.innerWidth - 270, Math.max(12, rect.right - 256)),
                                    title: pill.title,
                                    alerts: pill.alerts,
                                    tab: pill.tab,
                                    tabLabel: pill.tabLabel,
                                  });
                                }
                              }}
                              className={`px-1.5 py-0.5 rounded-md border text-[10px] font-mono font-bold cursor-pointer transition-all ${colorClass}`}
                              title={pill.title}
                            >
                              {pill.type} {pill.count}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </td>

                  {/* 8. Estado y Acciones */}
                  <td className="py-3 px-3 align-top text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-200 border border-slate-700">
                        {statusLabel}
                      </span>
                      <div className="relative flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectProject(proj.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#00668F] hover:bg-[#005273] text-white text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          <span>Abrir Proyecto</span>
                          <ChevronRight size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            if (openMenu?.proj.id === proj.id) {
                              setOpenMenu(null);
                            } else {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setOpenRadar(null);
                              setOpenMenu({
                                proj,
                                totalCost,
                                top: rect.bottom + 4,
                                left: Math.min(window.innerWidth - 190, Math.max(12, rect.right - 176)),
                              });
                            }
                          }}
                          title="Más opciones"
                          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700/60 transition-colors cursor-pointer"
                        >
                          <MoreVertical size={14} />
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {openRadar &&
        createPortal(
          <div
            style={{ position: 'fixed', top: openRadar.top, left: openRadar.left }}
            className="w-64 rounded-xl bg-[#181B22] border border-slate-700 shadow-2xl z-[9999] p-3 text-left"
          >
            <div className="text-[11px] font-extrabold text-white border-b border-slate-700/70 pb-1.5 mb-2 flex items-center justify-between">
              <span>{openRadar.title}</span>
              <button
                type="button"
                onClick={() => setOpenRadar(null)}
                className="text-slate-400 hover:text-white text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>
            {openRadar.alerts.length === 0 ? (
              <p className="text-[11px] text-slate-400 mb-2">Sin alertas activas en este frente.</p>
            ) : (
              <ul className="space-y-1 mb-2.5 text-[11px] text-slate-200 list-disc pl-4">
                {openRadar.alerts.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => {
                const { projectId, tab } = openRadar;
                setOpenRadar(null);
                onSelectProject(projectId, tab);
              }}
              className="w-full text-left text-[11px] font-bold text-sky-400 hover:text-sky-300 cursor-pointer"
            >
              {openRadar.tabLabel}
            </button>
          </div>,
          document.body
        )}

      {openMenu &&
        createPortal(
          <div
            style={{ position: 'fixed', top: openMenu.top, left: openMenu.left }}
            className="w-44 rounded-xl bg-[#181B22] border border-slate-700 shadow-2xl z-[9999] py-1 text-left"
          >
            {onEditProject && (
              <button
                type="button"
                onClick={() => {
                  const p = openMenu.proj;
                  setOpenMenu(null);
                  onEditProject(p);
                }}
                className="w-full px-3 py-2 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
              >
                <Pencil size={12} />
                <span>Editar Proyecto</span>
              </button>
            )}
            <button
              type="button"
              disabled={openMenu.totalCost > 0}
              title={openMenu.totalCost > 0 ? 'Bloqueado: el proyecto tiene costos imputados' : 'Eliminar proyecto'}
              onClick={() => {
                const p = openMenu.proj;
                setOpenMenu(null);
                onDeleteProject(p);
              }}
              className={`w-full px-3 py-2 text-[11px] font-semibold flex items-center gap-2 ${
                openMenu.totalCost > 0
                  ? 'text-slate-500 cursor-not-allowed'
                  : 'text-rose-400 hover:bg-rose-500/10 cursor-pointer'
              }`}
            >
              <Trash2 size={12} />
              <span>{openMenu.totalCost > 0 ? 'Eliminar (Con costos)' : 'Eliminar Proyecto'}</span>
            </button>
          </div>,
          document.body
        )}
    </div>
  );
};
