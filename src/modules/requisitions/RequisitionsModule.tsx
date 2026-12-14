import React, { useState } from 'react';
import {
  Package,
  Plus,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
  ShoppingCart,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { InternalRequisition } from '../../types';
import { LightTable } from '../../components/ui/LightTable';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { CreateRequisitionModal } from '../procurement/components/CreateRequisitionModal';
import { RequisitionDetailModal } from '../procurement/components/RequisitionDetailModal';


export const RequisitionsModule: React.FC = () => {
  const { requisitions, purchaseOrders, deleteRequisition, setActiveModule, navigationContext, clearNavigationContext, navigateWithContext, currentUser } = useErp();

  // Control de rol: Compras, Administración TI y Gerencia pueden gestionar y convertir SOLPED a OC
  const isComprasRole = Boolean(
    currentUser &&
    (currentUser.role === 'coord_compras' ||
     currentUser.role === 'admin_sistemas' ||
     currentUser.role === 'gerente_general' ||
     currentUser.role === 'gerente_administrativa' ||
     currentUser.id === 'USR-99')
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedReqForDetail, setSelectedReqForDetail] = useState<InternalRequisition | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [reqToDelete, setReqToDelete] = useState<InternalRequisition | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending_approval' | 'approved' | 'rejected' | 'po_generated'>('all');
  const activeRequisitions = requisitions.filter((r) => !(r as any).isDeleted);
  const filteredRequisitions = activeRequisitions.filter((req) => {
    const matchesStatus = statusFilter === 'all' || req.status === statusFilter;
    const q = searchTerm.trim().toLowerCase();
    if (!q) return matchesStatus;
    const itemNames = (req.items || []).map((it) => `${it.productName || ''} ${it.productSku || ''}`).join(' ').toLowerCase();
    const matchesSearch =
      (req.reqNumber || '').toLowerCase().includes(q) ||
      (req.projectCode || '').toLowerCase().includes(q) ||
      (req.projectName || '').toLowerCase().includes(q) ||
      (req.requesterName || '').toLowerCase().includes(q) ||
      itemNames.includes(q);
    return matchesStatus && matchesSearch;
  });
  const [initialModalData, setInitialModalData] = useState<{
    projectId?: string;
    category?: string;
    itemConcept?: string;
    itemCode?: string;
    justification?: string;
    etoId?: string;
    bomItems?: Array<{ id?: string; description?: string; name?: string; sku?: string; quantity?: number; qty?: number; unit?: string }>;
    originDdrId?: string;
    originDdrNumber?: string;
    originDdrReporter?: string;
    originDdrDate?: string;
    originLocation?: string;
  }>({});

  React.useEffect(() => {
    if (navigationContext && (navigationContext.targetModule === 'requisiciones' || navigationContext.targetModule === 'requisitions')) {
      if (navigationContext.action === 'create_solped') {
        const proj = navigationContext.data?.project;
        setInitialModalData({
          projectId: proj?.id || navigationContext.data?.projectId,
          category: navigationContext.data?.category,
          itemConcept: navigationContext.data?.itemConcept,
          itemCode: navigationContext.data?.itemCode,
          justification: navigationContext.data?.justification || navigationContext.data?.description,
          originDdrId: navigationContext.data?.originDdrId,
          originDdrNumber: navigationContext.data?.originDdrNumber,
          originDdrReporter: navigationContext.data?.originDdrReporter,
          originDdrDate: navigationContext.data?.originDdrDate,
          originLocation: navigationContext.data?.originLocation || navigationContext.data?.component,
        });
        setIsModalOpen(true);
        clearNavigationContext();
      } else if (navigationContext.action === 'create_from_eto_bom') {
        const etoId = navigationContext.data?.etoId || '';
        setInitialModalData({
          projectId: navigationContext.data?.projectId,
          etoId,
          bomItems: Array.isArray(navigationContext.data?.bomItems) ? navigationContext.data.bomItems : [],
          justification: etoId
            ? `Solicitud de materiales BOM desde Orden de Fabricación ETO ${etoId}`
            : 'Solicitud de materiales BOM desde Ingeniería / ETO',
        });
        setIsModalOpen(true);
        clearNavigationContext();
      } else if (navigationContext.action === 'open_requisition' || navigationContext.action === 'view_requisition') {
        const req = navigationContext.data?.req || requisitions.find((r) => r.id === navigationContext.data?.reqId);
        if (req) {
          setSelectedReqForDetail(req);
          setIsDetailModalOpen(true);
        }
        clearNavigationContext();
      }
    }
  }, [navigationContext, clearNavigationContext]);


  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      
      {/* Encabezado y Principio Humano (Lenguaje sin burocracia) */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 pb-2 w-full min-w-0">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-[#F8FAFC] tracking-tight">Pedir Materiales y Repuestos</h2>
          <p className="text-xs text-gray-500 font-medium mt-0.5">
            Si hay existencias en bodega se autoriza la salida; si no hay existencias disponibles, el sistema genera la solicitud de compra.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            onClick={() => setIsModalOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-md flex items-center gap-2 active:scale-95 cursor-pointer"
          >
            <Plus size={16} />
            <span>Pedir Materiales Ahora</span>
          </button>
        </div>
      </div>

      {/* Trazabilidad de Requisiciones */}
      <div className="bg-[#1E222B] rounded-xl p-3.5 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
          <div>
            <h3 className="text-base font-bold text-[#F8FAFC]">Solicitudes Realizadas ({filteredRequisitions.length})</h3>
            <p className="text-xs text-[#94A3B8]">Trazabilidad desde el pedido en terreno hasta la recepción en almacén</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar SOLPED, proyecto, solicitante o material..."
              className="px-3 py-1.5 rounded-xl bg-[#161920] text-[#F8FAFC] placeholder-[#94A3B8] text-xs w-64 focus:outline-hidden"
            />
            {([
              { key: 'all', label: 'Todas' },
              { key: 'pending_approval', label: 'Pendiente V°B°' },
              { key: 'approved', label: 'Aprobadas' },
              { key: 'rejected', label: 'Rechazadas' },
              { key: 'po_generated', label: 'OC Generada' },
            ] as const).map((st) => (
              <button
                key={st.key}
                type="button"
                onClick={() => setStatusFilter(st.key)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer transition-colors ${
                  statusFilter === st.key
                    ? 'bg-[#0284C7] text-white'
                    : 'bg-[#262B38] text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <LightTable
          data={filteredRequisitions}
          keyExtractor={(req) => req.id}
          onRowClick={(req) => {
            setSelectedReqForDetail(req);
            setIsDetailModalOpen(true);
          }}
          columns={[
            {
              key: 'reqNumber',
              header: 'Número / Fecha',
              render: (req) => (
                <div>
                  <div className="font-bold text-xs text-[#00668F]">{req.reqNumber}</div>
                  <div className="text-[11px] text-gray-400 font-medium">Por: {req.requesterName}</div>
                </div>
              ),
            },
            {
              key: 'projectCode',
              header: 'Proyecto STC / Destino',
              render: (req) => (
                <div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateWithContext('proyectos', 'view_project', { 
                          projectId: req.projectId, 
                          tab: 'costs',
                          itemCode: req.itemCode,
                        });
                      }}
                      className="font-bold text-xs text-[#00668F] hover:underline cursor-pointer flex items-center gap-1"
                      title={req.itemCode ? `Ver en Matriz de Costos (${req.itemCode})` : "Ver Matriz de Costos del Proyecto"}
                    >
                      <span>{req.projectCode}</span>
                      <ArrowRight size={12} />
                    </button>
                    {req.itemCode && (
                      <span className="px-1.5 py-0.5 rounded-md bg-sky-100 text-[#00668F] text-[10px] font-bold">
                        {req.itemCode}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-gray-500">{req.projectName}</div>
                  {req.requisitionType && (
                    <span className="inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-sky-50 text-[#00668F]  -sky-200">
                      {req.requisitionType}
                    </span>
                  )}
                </div>
              ),
            },
            {
              key: 'priority',
              header: 'Urgencia',
              align: 'center',
              render: (req) => {
                const prio = req.priority || 'Normal';
                const isImmediate = prio.toLowerCase().includes('inmediat') || prio.toLowerCase().includes('crítica');
                const isHigh = prio.toLowerCase().includes('alta') || prio.toLowerCase().includes('urgente') || prio.toLowerCase().includes('24');
                return (
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isImmediate
                        ? 'bg-rose-100 text-rose-800  -rose-300'
                        : isHigh
                        ? 'bg-amber-100 text-amber-900  -amber-300'
                        : 'bg-[#262B38] text-[#94A3B8]  '
                    }`}
                  >
                    {prio}
                  </span>
                );
              },
            },
            {
              key: 'items',
              header: 'Materiales Solicitados',
              render: (req) => (
                <div className="space-y-1">
                  {req.items.map((i, idx) => (
                    <div key={idx} className="text-xs text-[#F8FAFC]">
                      <strong>{i.qtyRequested}x</strong> {i.productName}
                    </div>
                  ))}
                </div>
              ),
            },
            {
              key: 'status',
              header: 'Estado / Flujo Conectado',
              align: 'center',
              render: (req) => {
                if (req.status === 'auto_po_generated') {
                  return (
                    <div className="text-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-800  -purple-200">
                        <ShoppingCart size={11} />
                        Orden de Compra Generada ({req.generatedPoNumber})
                      </span>
                      <span className="block text-[10px] text-purple-600 font-semibold mt-0.5">
                        Sin existencias → Compra en trámite
                      </span>
                    </div>
                  );
                }
                if (req.status === 'pending_wilson_approval' || req.status === 'pending_approval') {
                  const approverLabel = req.targetApproverName ? req.targetApproverName.split(' ')[0] : 'V°B°';
                  return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-900  -amber-300">
                      <Clock size={11} />
                      Pendiente V°B° {approverLabel}
                    </span>
                  );
                }
                if (req.status === 'approved') {
                  return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-[#00668F]  -sky-200">
                      <CheckCircle2 size={11} />
                      Aprobada (Lista para Compra)
                    </span>
                  );
                }
                return (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-700">
                    {req.status === 'submitted' ? 'Radicada' : req.status}
                  </span>
                );
              },
            },
            {
              key: 'actions',
              header: 'Seguimiento / Acciones',
              align: 'right',
              render: (req) => {
                const linkedPOs = (purchaseOrders || []).filter((po: any) => po.requisitionId === req.id);
                const hasPendingToOrder = (req.items || []).some((it: any) => {
                  const reqQty = Number(it.qtyRequested) || 0;
                  const dispatched = Number(it.qtyDispatched) || 0;
                  const ordered = linkedPOs.reduce(
                    (sum, po) =>
                      sum +
                      (po.items || [])
                        .filter(
                          (pi: any) =>
                            (pi.productId && pi.productId === it.productId) ||
                            (pi.name || '').trim().toLowerCase() === (it.productName || '').trim().toLowerCase()
                        )
                        .reduce((s: number, pi: any) => s + (Number(pi.qty) || 0), 0),
                    0
                  );
                  return Math.max(0, reqQty - dispatched - ordered) > 0;
                });
                return (
                <div className="flex items-center justify-end gap-2">
                  {(req.generatedPoNumber || linkedPOs.length > 0) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveModule('compras');
                      }}
                      className="text-xs text-[#00668F] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <span>Ver Compra{linkedPOs.length > 1 ? `s (${linkedPOs.length})` : req.generatedPoNumber ? ` ${req.generatedPoNumber}` : ''}</span>
                      <ArrowRight size={13} />
                    </button>
                  )}
                  {isComprasRole && (!req.generatedPoNumber || hasPendingToOrder) ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigateWithContext('compras', 'create_po_from_req', { requisition: req });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#00668F] hover:bg-[#005073] text-white text-[11px] font-bold transition-all cursor-pointer"
                      title="Convertir esta SOLPED en Orden de Compra (Exclusivo Compras)"
                    >
                      <ShoppingCart size={12} />
                      <span>{req.generatedPoNumber || linkedPOs.length > 0 ? 'Otra OC' : 'Convertir en OC'}</span>
                    </button>
                  ) : !req.generatedPoNumber && linkedPOs.length === 0 ? (
                    <span className="text-[11px] text-slate-400 italic">En trámite de compras</span>
                  ) : null}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setReqToDelete(req);
                    }}
                    className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                    title="Eliminar Requisición Permanentemente"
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

      {/* Modal de Confirmación Escrita Obligatoria ('BORRAR') para Eliminar SOLPED */}
      <ConfirmDeleteModal
        isOpen={Boolean(reqToDelete)}
        title="Eliminar Requisición (SOLPED)"
        itemName={reqToDelete ? `${reqToDelete.reqNumber} - ${reqToDelete.projectName || reqToDelete.projectCode}` : ''}
        description="Esta acción retirará permanentemente la solicitud de materiales del sistema y de la nube."
        requireConfirmWord={true}
        confirmWord="BORRAR"
        onConfirm={() => {
          if (reqToDelete) {
            deleteRequisition(reqToDelete.id);
            setReqToDelete(null);
          }
        }}
        onCancel={() => setReqToDelete(null)}
      />

      {/* Modal de Detalle, Edición y Notificación a Wilson Alzate */}
      <RequisitionDetailModal
        isOpen={isDetailModalOpen}
        onClose={() => {
          setIsDetailModalOpen(false);
          setSelectedReqForDetail(null);
        }}
        requisition={selectedReqForDetail}
      />

      {/* Modal Universal de Peticiones de Compra (Proyectos & Insumos de Oficina) */}
      <CreateRequisitionModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialProjectId={initialModalData.projectId}
        initialCategory={initialModalData.category}
        initialItemConcept={initialModalData.itemConcept}
        initialItemCode={initialModalData.itemCode}
        initialJustification={initialModalData.justification}
        initialEtoId={initialModalData.etoId}
        initialBomItems={initialModalData.bomItems}
        originDdrId={initialModalData.originDdrId}
        originDdrNumber={initialModalData.originDdrNumber}
        originDdrReporter={initialModalData.originDdrReporter}
        originDdrDate={initialModalData.originDdrDate}
        originLocation={initialModalData.originLocation}
      />
    </div>
  );
};

