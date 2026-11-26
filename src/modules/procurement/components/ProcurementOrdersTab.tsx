import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Pencil,
  FileText,
  Trash2,
} from 'lucide-react';
import { LightTable } from '../../../components/ui/LightTable';
import { formatCOP, formatUSD } from '../../../core/services/trmService';
import { openPurchaseOrderSupplierPdf } from '../../../core/services/purchaseOrderPdfService';
import type { Partner, PurchaseOrder } from '../../../types';

interface Props {
  purchaseOrders: PurchaseOrder[];
  suppliers: Partner[];
  currentTrm: number;
  onSelectPo: (po: PurchaseOrder) => void;
  onEditPo: (po: PurchaseOrder) => void;
  onDeletePo: (po: PurchaseOrder) => void;
  onNavigateToProject: (projectId?: string, itemCode?: string) => void;
}

export const ProcurementOrdersTab: React.FC<Props> = ({
  purchaseOrders,
  suppliers,
  currentTrm,
  onSelectPo,
  onEditPo,
  onDeletePo,
  onNavigateToProject,
}) => {
  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-100 gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">Registro de Órdenes de Compra Emitidas a Proveedores</h3>
          <p className="text-xs text-slate-500">Trazabilidad de pedidos al proveedor, imputación presupuestal y recepción de almacén</p>
        </div>
      </div>

      <LightTable
        data={purchaseOrders}
        keyExtractor={(po) => po.id}
        onRowClick={onSelectPo}
        columns={[
          {
            key: 'orderNumber',
            header: 'N° Orden (OC) / Fecha',
            render: (po) => (
              <div>
                <div className="font-bold text-xs text-[#003650] font-mono flex items-center gap-1.5">
                  <span>{po.orderNumber}</span>
                  {po.exchangeRateAlert && (
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 font-bold" title="Alerta TRM">
                      TRM
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">Emisión: {po.date}</div>
                {po.estimatedArrivalDate && (
                  <div className="text-[10px] text-emerald-700 font-medium">
                    Prometida: {po.estimatedArrivalDate}
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'supplierName',
            header: 'Proveedor',
            render: (po) => (
              <div>
                <div className="font-semibold text-xs text-slate-900 line-clamp-1 flex items-center gap-1">
                  <span>{po.supplierName}</span>
                  {po.supplierHomologated && (
                    <span title="Homologado">
                      <ShieldCheck size={12} className="text-emerald-600 shrink-0" />
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500">
                  {po.projectCode ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigateToProject(po.projectId, po.itemCode);
                        }}
                        className="text-[11px] font-bold text-[#00668F] hover:underline flex items-center gap-1 cursor-pointer"
                        title={po.itemCode ? `Ver en Matriz de Costos (${po.itemCode})` : 'Ver en Matriz de Costos del Proyecto'}
                      >
                        <span>Centro Costos: {po.projectCode}</span>
                        <ArrowRight size={11} />
                      </button>
                      {po.itemCode && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-sky-100 text-[#00668F]">
                          {po.itemCode}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">Gasto General / Oficina</span>
                  )}
                </div>
              </div>
            ),
          },
          {
            key: 'totalAmountCOP',
            header: 'Monto Total (COP / USD)',
            align: 'right',
            render: (po) => (
              <div className="text-right">
                <div className="font-black text-xs text-slate-900 font-mono">
                  {formatCOP(po.totalAmountCOP || 0)}
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  ≈ {formatUSD(po.totalAmountUSD || (po.totalAmountCOP || 0) / currentTrm)} USD
                </div>
              </div>
            ),
          },
          {
            key: 'status',
            header: 'Entrega Física (Semáforo)',
            align: 'center',
            render: (po) => {
              if (po.status === 'pending_gm_approval') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200">
                    <ShieldAlert size={11} />
                    Pendiente Visto Bueno GM
                  </span>
                );
              }
              if (po.status === 'received') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-200">
                    <CheckCircle2 size={11} />
                    100% en Almacén
                  </span>
                );
              }
              if (po.status === 'partial') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                    <Clock size={11} />
                    Entrega Parcial
                  </span>
                );
              }
              return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-[#003650] border border-sky-200">
                  En Tránsito
                </span>
              );
            },
          },
          {
            key: 'paymentStatus',
            header: 'Estado de Pago & Cruce',
            align: 'center',
            render: (po) => {
              if (po.paymentStatus === 'paid') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-900">
                    Pagado 100%
                  </span>
                );
              }
              if (po.threeWayMatchStatus === 'matched' || po.paymentStatus === 'authorized_for_payment') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-200">
                    Cruce 3 Vías OK
                  </span>
                );
              }
              if (po.paymentStatus === 'advance_paid') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-900">
                    Anticipo {po.advancePaymentPercentage || 30}%
                  </span>
                );
              }
              return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                  Pendiente
                </span>
              );
            },
          },
          {
            key: 'logistics',
            header: 'Guía / Transportadora',
            render: (po) => (
              <div className="text-xs">
                <div className="font-semibold text-slate-800 line-clamp-1">{po.carrierName || 'Envía Colvanes'}</div>
                {po.trackingNumber ? (
                  <div className="font-mono text-[10px] text-[#00668F]">Guía: {po.trackingNumber}</div>
                ) : (
                  <div className="text-[10px] text-slate-400">Sin guía registrada</div>
                )}
              </div>
            ),
          },
          {
            key: 'actions',
            header: 'Acción',
            align: 'right',
            render: (po) => (
              <div className="flex items-center justify-end gap-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectPo(po);
                  }}
                  title="Ver Detalle y Cruce de 3 Vías"
                  className="p-1.5 rounded-lg text-slate-500 hover:text-[#003650] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <Eye size={13} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditPo(po);
                  }}
                  title="Editar Orden de Compra"
                  className="p-1.5 rounded-lg text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
                >
                  <Pencil size={13} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    const sup = suppliers.find((s) => s.id === po.supplierId || s.name === po.supplierName);
                    openPurchaseOrderSupplierPdf(po, { nit: sup?.nit, address: sup?.address });
                  }}
                  title="Generar PDF Oficial para Proveedor"
                  className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                >
                  <FileText size={14} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePo(po);
                  }}
                  title="Eliminar Orden de Compra"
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
