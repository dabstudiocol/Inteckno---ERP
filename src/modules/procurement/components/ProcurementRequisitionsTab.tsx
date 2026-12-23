import React, { useState } from 'react';
import { Eye, Trash2 } from 'lucide-react';
import { LightTable } from '../../../components/ui/LightTable';
import { DataOriginTooltip } from '../../../components/common/DataOriginTooltip';
import type { InternalRequisition } from '../../../types';

interface Props {
  requisitions: InternalRequisition[];
  onOpenDetail: (req: InternalRequisition) => void;
  onDeleteReq: (req: InternalRequisition) => void;
}

const REQ_STATUS_LABELS: Record<string, string> = {
  draft: 'Borrador',
  submitted: 'Radicada',
  pending_approval: 'Pendiente Aprobación',
  pending_wilson_approval: 'Pendiente Aprobación',
  approved: 'Aprobada',
  auto_po_generated: 'OC Generada',
  dispatched: 'Despachada',
  fulfilled: 'Completada',
  rejected: 'Rechazada',
};

export const ProcurementRequisitionsTab: React.FC<Props> = ({
  requisitions,
  onOpenDetail,
  onDeleteReq,
}) => {
  const [reqFilter, setReqFilter] = useState<'active' | 'history'>('active');
  const activeReqs = requisitions.filter((r) => r.status !== 'auto_po_generated');
  const historyReqs = requisitions.filter((r) => r.status === 'auto_po_generated');
  const filteredRequisitions = reqFilter === 'active' ? activeReqs : historyReqs;

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-100 gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">Bandeja de Peticiones de Compra Recibidas</h3>
          <p className="text-xs text-slate-500">
            Peticiones enviadas por ingenieros de proyectos y áreas operativas. Haz clic para revisar, editar y generar OC.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => setReqFilter('active')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                reqFilter === 'active'
                  ? 'bg-[#003650] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pendientes / Activas ({activeReqs.length})
            </button>
            <button
              type="button"
              onClick={() => setReqFilter('history')}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                reqFilter === 'history'
                  ? 'bg-[#003650] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Historial (Con OC) ({historyReqs.length})
            </button>
          </div>
        </div>
      </div>

      <LightTable
        data={filteredRequisitions}
        keyExtractor={(req) => req.id}
        onRowClick={onOpenDetail}
        columns={[
          {
            key: 'reqNumber',
            header: 'N° Petición / Fecha',
            render: (req) => (
              <div>
                <div className="font-bold text-xs text-[#003650] font-mono flex items-center gap-1.5">
                  <span className="hover:underline cursor-pointer">{req.reqNumber}</span>
                  <DataOriginTooltip
                    trace={{
                      sourceModule: 'Solicitud Interna de Abastecimiento (SOLPED)',
                      sourceEntityId: req.id,
                      sourceUser: req.originDdrReporter || req.requesterName || 'Técnico de Campo STC',
                      sourceTimestamp: req.originDdrDate || req.createdAt,
                      targetModule: `Abastecimiento • Requisición ${req.reqNumber}`,
                      calculationLogic: `Solicitud directa de repuestos para ${req.projectCode || 'Almacén Central'}`,
                      status: 'verified',
                    }}
                  />
                </div>
                <div className="text-[11px] text-slate-400">{(req as any).requestDate || (req.createdAt ? req.createdAt.slice(0, 10) : '') || (req as any).date || '—'}</div>
              </div>
            ),
          },
          {
            key: 'requesterName',
            header: 'Solicitante / Área',
            render: (req) => (
              <div>
                <div className="font-semibold text-xs text-slate-900">{req.requesterName}</div>
                <div className="text-[11px] text-slate-500">{req.department || 'Operaciones'}</div>
              </div>
            ),
          },
          {
            key: 'destination',
            header: 'Destino',
            render: (req) => (
              <div>
                <div className="font-bold text-xs text-slate-900">
                  {req.projectCode ? req.projectCode : 'Insumos Generales'}
                </div>
                <div className="text-[10px] text-slate-500 line-clamp-1">{req.projectName}</div>
              </div>
            ),
          },
          {
            key: 'itemsCount',
            header: 'Ítems Solicitados',
            align: 'center',
            render: (req) => (
              <span className="font-bold text-xs text-slate-800 font-mono">
                {(req.items || []).length} ítems
              </span>
            ),
          },
          {
            key: 'priority',
            header: 'Prioridad / Tipo',
            align: 'center',
            render: (req) => {
              const prio = req.priority || 'Normal';
              const isImmediate = prio.toLowerCase().includes('inmediat') || prio.toLowerCase().includes('crítica');
              const isHigh = prio.toLowerCase().includes('alta') || prio.toLowerCase().includes('urgente') || prio.toLowerCase().includes('24');

              return (
                <div className="flex flex-col items-center gap-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isImmediate
                        ? 'bg-rose-100 text-rose-800 border border-rose-300'
                        : isHigh
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {prio}
                  </span>
                  {req.requisitionType && (
                    <span className="text-[10px] text-slate-500 font-medium">{req.requisitionType}</span>
                  )}
                </div>
              );
            },
          },
          {
            key: 'status',
            header: 'Estado',
            align: 'center',
            render: (req) => {
              if (req.status === 'pending_wilson_approval' || req.status === 'pending_approval') {
                const approverLabel = req.targetApproverName ? req.targetApproverName.split(' ')[0] : 'Coordinación';
                return (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                    Pendiente V°B° {approverLabel}
                  </span>
                );
              }
              if (req.status === 'approved') {
                return (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                    Aprobada
                  </span>
                );
              }
              return (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-[#003650] border border-sky-200">
                  {REQ_STATUS_LABELS[req.status as string] || req.status}
                </span>
              );
            },
          },
          {
            key: 'actions',
            header: 'Acción',
            align: 'right',
            render: (req) => (
              <div className="flex items-center justify-end gap-1.5">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenDetail(req);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#003650] border border-sky-200 text-[11px] font-bold transition-all cursor-pointer flex items-center gap-1"
                >
                  <Eye size={12} />
                  <span>Ver / Editar</span>
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteReq(req);
                  }}
                  title="Eliminar Petición"
                  className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ),
          },
        ]}
      />
    </div>
  );
};
