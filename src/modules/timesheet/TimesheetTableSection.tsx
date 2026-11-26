import React, { useState } from 'react';
import { ExternalLink, Trash2 } from 'lucide-react';
import { LightTable } from '../../components/ui/LightTable';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { formatCOP } from '../../core/services/trmService';
import { canApproveTimesheetEntry } from '../eam/engines/eamEngine';
import type { TimesheetEntry, User } from '../../types';

interface Props {
  timesheets: TimesheetEntry[];
  baseHourlyRateCOP: number;
  currentUser: User;
  isLeader: boolean;
  approveTimesheet: (id: string) => void;
  rejectTimesheet: (id: string, reason: string) => void;
  deleteTimesheet: (id: string) => void;
  navigateWithContext: (targetModule: string, action: string, data?: Record<string, unknown>) => void;
}

export const TimesheetTableSection: React.FC<Props> = ({
  timesheets,
  baseHourlyRateCOP,
  currentUser,
  isLeader,
  approveTimesheet,
  rejectTimesheet,
  deleteTimesheet,
  navigateWithContext,
}) => {
  const [timesheetToDelete, setTimesheetToDelete] = useState<TimesheetEntry | null>(null);
  const visibleRows = timesheets.filter((t) => !t.isDeleted);

  return (
    <>
      <div className="bg-white rounded-xl p-3.5 sm:p-5 space-y-3.5 w-full max-w-full min-w-0 shadow-2xs border border-slate-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 gap-1 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">Historial de Horas y Control de Planillas</h3>
            <p className="text-xs text-slate-500">Trazabilidad por ÍTEM Contractual, Orden de Trabajo y liquidación de costos reales</p>
          </div>
          <span className="text-xs font-semibold text-slate-500">Total Registros: {visibleRows.length}</span>
        </div>

        <LightTable
          data={visibleRows}
          keyExtractor={(t) => t.id}
          columns={[
            {
              key: 'date',
              header: 'Fecha / Técnico',
              render: (t) => (
                <div>
                  <div className="font-bold text-xs text-gray-900">{t.userName}</div>
                  <div className="text-[11px] text-gray-500">{t.date} • {t.userRole}</div>
                </div>
              ),
            },
            {
              key: 'projectCode',
              header: 'Proyecto STC / Ítem / OT',
              render: (t) => (
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {t.projectId && !t.projectId.startsWith('PRJ-INTERNAL') ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigateWithContext('proyectos', 'view_project', { projectId: t.projectId, tab: 'horas' });
                        }}
                        title={`Ir al Proyecto ${t.projectCode}`}
                        className="font-bold text-xs text-[#00668F] hover:underline flex items-center gap-1 group cursor-pointer"
                      >
                        <span>{t.projectCode}</span>
                        <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ) : (
                      <span className="font-bold text-xs text-[#00668F]">{t.projectCode}</span>
                    )}
                    {t.itemCode && (
                      <span className="px-2 py-0.5 rounded-md bg-sky-100 text-[#00668F] text-[10px] font-bold">
                        {t.itemCode}
                      </span>
                    )}
                    {t.workOrderId && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigateWithContext('eam-operaciones', 'filter_project', { projectId: t.projectId });
                        }}
                        className="px-2 py-0.5 rounded-md bg-slate-100 text-[#0B1E38] text-[10px] font-bold hover:bg-slate-200 cursor-pointer"
                      >
                        OT: {t.workOrderId}
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500 line-clamp-1">{t.projectName}</div>
                </div>
              ),
            },
            {
              key: 'taskName',
              header: 'Actividad Realizada',
              render: (t) => (
                <div>
                  <div className="text-xs text-gray-800 font-medium">{t.taskName}</div>
                  {t.description && <div className="text-[11px] text-gray-500 line-clamp-1">{t.description}</div>}
                </div>
              ),
            },
            {
              key: 'hours',
              header: 'Horas / Costo Imputado',
              align: 'center',
              render: (t) => (
                <div className="flex flex-col items-center">
                  <span className="font-extrabold text-xs text-gray-800 bg-gray-100 px-2.5 py-0.5 rounded-full">
                    {t.hours} hrs
                  </span>
                  <span className="text-[10px] text-emerald-700 font-bold mt-0.5">
                    {t.totalCostCOP ? formatCOP(t.totalCostCOP) : formatCOP((t.hours || 0) * (t.hourlyRateCOP || baseHourlyRateCOP))}
                  </span>
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Estado',
              align: 'center',
              render: (t) => (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    t.status === 'approved'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : t.status === 'rejected'
                        ? 'bg-rose-50 text-rose-800 border border-rose-200'
                        : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {t.status === 'approved' ? 'Aprobado' : t.status === 'rejected' ? 'Rechazado' : 'Pendiente Visto Bueno'}
                </span>
              ),
            },
            {
              key: 'actions',
              header: 'Acciones',
              align: 'right',
              render: (t) => {
                const canApprove =
                  currentUser.role === 'admin_sistemas' ||
                  (isLeader && canApproveTimesheetEntry(t, { id: currentUser.id, role: currentUser.role }));

                return (
                  <div className="flex items-center justify-end gap-1.5">
                    {t.status === 'submitted' && isLeader && (
                      canApprove ? (
                        <>
                          <button
                            type="button"
                            onClick={() => approveTimesheet(t.id)}
                            className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs transition-all cursor-pointer"
                          >
                            Aprobar
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectTimesheet(t.id, 'Requiere mayor detalle en actividades de campo.')}
                            className="px-2 py-1 rounded-full bg-gray-100 hover:bg-rose-50 text-gray-600 hover:text-rose-700 text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            Devolver
                          </button>
                        </>
                      ) : (
                        <span
                          title="Segregación de Funciones (SoD): No puedes auto-aprobar tus propias horas."
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold cursor-help"
                        >
                          Bloqueo SoD
                        </span>
                      )
                    )}
                    <button
                      type="button"
                      onClick={() => setTimesheetToDelete(t)}
                      title="Eliminar Registro de Horas"
                      className="p-1.5 rounded-lg text-gray-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              },
            },
          ]}
        />
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(timesheetToDelete)}
        title="¿Eliminar Registro de Horas?"
        itemName={timesheetToDelete ? `${timesheetToDelete.userName} - ${timesheetToDelete.hours}h (${timesheetToDelete.projectCode})` : ''}
        description="Esta acción eliminará el registro de horas de campo de forma definitiva."
        requireConfirmWord={true}
        confirmText="Eliminar Horas"
        onConfirm={() => {
          if (timesheetToDelete) {
            deleteTimesheet(timesheetToDelete.id);
            setTimesheetToDelete(null);
          }
        }}
        onCancel={() => setTimesheetToDelete(null)}
      />
    </>
  );
};
