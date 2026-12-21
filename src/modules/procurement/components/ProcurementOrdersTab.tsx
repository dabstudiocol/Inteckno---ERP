import React, { useState, useMemo } from 'react';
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
  const [onlyExpediting, setOnlyExpediting] = useState(false);

  const expeditingOrders = useMemo(() => {
    const nowMs = Date.now();
    return purchaseOrders.filter((po) => {
      if (po.status === 'received' || po.status === 'rejected') return false;
      const promisedDate = (po as any).expectedArrivalDate || (po as any).expectedDeliveryDate;
      if (!promisedDate) return false;
      const diffDays = (new Date(promisedDate).getTime() - nowMs) / 86400000;
      return diffDays <= 3;
    });
  }, [purchaseOrders]);

  const expeditingCount = expeditingOrders.length;
  const filteredOrders = onlyExpediting ? expeditingOrders : purchaseOrders;

  return (
    <div className="bg-white rounded-xl p-4 sm:p-5 border border-slate-200 shadow-2xs space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-100 gap-2">
        <div>
          <h3 className="text-base font-bold text-slate-900">Registro de Órdenes de Compra Emitidas a Proveedores</h3>
          <p className="text-xs text-slate-500">Trazabilidad de pedidos al proveedor, imputación presupuestal y recepción de almacén</p>
        </div>
        <button
          type="button"
          onClick={() => setOnlyExpediting((prev) => !prev)}
          className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
            onlyExpediting
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
          }`}
        >
          <Clock size={13} />
          <span>Seguimiento / Próximas a Vencer (&lt;= 3d o Vencidas)</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${onlyExpediting ? 'bg-white/20 text-white' : 'bg-amber-200/80 text-amber-900'}`}>
            {expeditingCount}
          </span>
        </button>
      </div>

      <LightTable
        data={filteredOrders}
        keyExtractor={(po) => po.id}
        onRowClick={onSelectPo}
        columns={[
          {
            key: 'orderNumber',
            header: 'N° Orden (OC) / Fecha',
            render: (po) => (
              <div>
                <div className="font-bold text-xs text-[#93C5FD] font-mono flex items-center gap-1.5">
                  <span>{po.orderNumber}</span>
                  {po.exchangeRateAlert && (
                    <span className="text-[9px] px-1.5 py-0.2 rounded bg-[rgba(245,158,11,0.26)] text-[#FCD34D] font-bold" title="Alerta TRM">
                      TRM
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#A1A7B3]">Emisión: {po.date}</div>
                {po.estimatedArrivalDate && (
                  <div className="text-[10px] text-[#6EE7B7] font-medium">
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
                <div className="font-semibold text-xs text-[#FFFFFF] line-clamp-1 flex items-center gap-1">
                  <span>{po.supplierName}</span>
                  {po.supplierHomologated && (
                    <span title="Homologado">
                      <ShieldCheck size={12} className="text-[#6EE7B7] shrink-0" />
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#A1A7B3]">
                  {po.projectCode ? (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (po.projectId) {
                            onNavigateToProject(po.projectId, po.itemCode);
                          } else {
                            onNavigateToProject('__COST_CENTERS__', po.projectCode);
                          }
                        }}
                        className="text-[11px] font-bold text-[#67E8F9] hover:underline flex items-center gap-1 cursor-pointer"
                        title={po.itemCode ? `Ver en Matriz de Costos (${po.itemCode})` : 'Ver en Matriz de Costos del Proyecto'}
                      >
                        <span>Centro Costos: {po.projectCode}</span>
                        <ArrowRight size={11} />
                      </button>
                      {po.itemCode && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-[rgba(37,99,235,0.28)] text-[#93C5FD]">
                          {po.itemCode}
                        </span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#A1A7B3]">Gasto General / Oficina</span>
                  )}
                </div>
              </div>
            ),
          },
          {
            key: 'totalAmountCOP',
            header: 'Monto Total (COP / USD)',
            align: 'right',
            render: (po) => {
              const hasItems = Array.isArray(po.items) && po.items.length > 0;
              const effTotal = hasItems
                ? (() => {
                    const sub = po.items.reduce(
                      (acc, it) => acc + Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0)),
                      0
                    );
                    const disc = Number((po as any).discountAmount || 0);
                    const ret = Number((po as any).retentionAmount || 0);
                    const hasIvaFlag = (po as any).hasIva !== false;
                    const ivaRateVal = Number((po as any).ivaRate ?? 19);
                    const iva = po.items.reduce((acc, it) => {
                      const lineSub = Number((it as any).subtotalCOP || (it.unitPriceCOP || 0) * (it.orderedQty || it.qty || 0));
                      const rate = (it as any).ivaRate !== undefined ? Number((it as any).ivaRate) : hasIvaFlag ? ivaRateVal : 0;
                      return acc + (lineSub * rate) / 100;
                    }, 0);
                    return Math.round(sub - disc + iva - ret);
                  })()
                : Math.round(po.totalAmountCOP || 0);
              return (
                <div className="text-right">
                  <div className="font-black text-xs text-slate-900 font-mono">
                    {formatCOP(effTotal)}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    ≈ {formatUSD(po.totalAmountUSD || effTotal / currentTrm)} USD
                  </div>
                </div>
              );
            },
          },
          {
            key: 'status',
            header: 'Entrega Física (Semáforo)',
            align: 'center',
            render: (po) => {
              if (po.status === 'pending_gm_approval') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(139,92,246,0.28)] text-[#DDD6FE] border-none">
                    <ShieldAlert size={11} />
                    Pendiente Visto Bueno GM
                  </span>
                );
              }
              if (po.status === 'received') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(16,185,129,0.26)] text-[#6EE7B7] border-none">
                    <CheckCircle2 size={11} />
                    100% en Almacén
                  </span>
                );
              }
              if (po.status === 'partial') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(245,158,11,0.26)] text-[#FCD34D] border-none">
                    <Clock size={11} />
                    Entrega Parcial
                  </span>
                );
              }
              return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(37,99,235,0.28)] text-[#93C5FD] border-none">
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
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(16,185,129,0.26)] text-[#6EE7B7] border-none">
                    Pagado 100%
                  </span>
                );
              }
              if (po.threeWayMatchStatus === 'matched' || po.paymentStatus === 'authorized_for_payment') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(139,92,246,0.28)] text-[#DDD6FE] border-none">
                    Cruce 3 Vías OK
                  </span>
                );
              }
              if (po.paymentStatus === 'advance_paid') {
                return (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[rgba(37,99,235,0.28)] text-[#93C5FD] border-none">
                    Anticipo {po.advancePaymentPercentage || 30}%
                  </span>
                );
              }
              return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#323640] text-[#E5E7EB] border-none">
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
                  className="p-1.5 rounded-lg bg-[#323640] hover:bg-[#3E4350] text-[#E5E7EB] transition-colors cursor-pointer border-none"
                >
                  <Eye size={13} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditPo(po);
                  }}
                  title="Editar Orden de Compra"
                  className="p-1.5 rounded-lg bg-[rgba(245,158,11,0.26)] hover:bg-[rgba(245,158,11,0.36)] text-[#FCD34D] transition-colors cursor-pointer border-none"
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
