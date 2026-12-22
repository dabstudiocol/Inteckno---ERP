import React, { useEffect, useState } from 'react';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import {
  Truck,
  Package,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  Filter,
  Eye,
  Check,
  Building2,
  Calendar,
  Layers,
  MapPin,
  Paperclip,
} from 'lucide-react';
import { PurchaseOrder, Partner, Project } from '../../../types';
import { LightTable } from '../../../components/ui/LightTable';
import { formatCOP } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { useErp } from '../../../core/storage/erpStore';
import { AttachmentPicker } from '../../../components/common/AttachmentPicker';

interface Props {
  purchaseOrders: PurchaseOrder[];
  partners: Partner[];
  projects: Project[];
  onSelectPo: (po: PurchaseOrder) => void;
  onUpdatePo: (poId: string, updates: Partial<PurchaseOrder>) => void;
  initialPoId?: string | null;
  onClearInitialPoId?: () => void;
}

export const ProcurementPendingDeliveryTab: React.FC<Props> = ({
  purchaseOrders,
  partners,
  projects,
  onSelectPo,
  onUpdatePo,
  initialPoId,
  onClearInitialPoId,
}) => {
  const { receivePurchaseOrderPartial, employees, users, currentUser, notify } = useErp();
  const [itemQuality, setItemQuality] = useState<Record<string, { status: 'Conforme' | 'No Conforme'; notes: string; photoUrl?: string }>>({});
  const [receiverSignatureDataUrl, setReceiverSignatureDataUrl] = useState('');
  const signatureCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = React.useRef(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'in_transit' | 'delayed'>('all');
  const [receivingPo, setReceivingPo] = useState<PurchaseOrder | null>(null);
  const [receivedDateInput, setReceivedDateInput] = useState<string>(new Date().toISOString().split('T')[0]);
  const [receivedWarehouse, setReceivedWarehouse] = useState<string>('BOD-MED-01');
  const [receiptQtys, setReceiptQtys] = useState<Record<string, number>>({});
  const [guideNumberInput, setGuideNumberInput] = useState<string>('');
  const [carrierNameInput, setCarrierNameInput] = useState<string>('');
  const [receivedByInput, setReceivedByInput] = useState<string>('');
  const [qualityStatusInput, setQualityStatusInput] = useState<'Conforme' | 'Con Novedad / Dañado'>('Conforme');
  const [receiptNotesInput, setReceiptNotesInput] = useState<string>('');
  const [receiptAttachmentName, setReceiptAttachmentName] = useState<string>('');
  const [receiptAttachmentDataUrl, setReceiptAttachmentDataUrl] = useState<string>('');

  useEffect(() => {
    if (!initialPoId) return;
    const found = purchaseOrders.find((p) => p.id === initialPoId || p.orderNumber === initialPoId);
    if (found) {
      setSearchTerm(found.orderNumber || '');
      handleOpenReceiveModal(found);
      onClearInitialPoId?.();
    }
  }, [initialPoId, purchaseOrders]);

  const handleOpenReceiveModal = (po: PurchaseOrder) => {
    setReceivingPo(po);
    setReceivedDateInput(new Date().toISOString().split('T')[0]);
    setReceivedWarehouse('BOD-MED-01');
    setGuideNumberInput((po as any).trackingNumber || (po as any).guideNumber || (po as any).waybillNumber || '');
    setCarrierNameInput((po as any).carrierName || (po as any).carrier || (po as any).transportCompany || '');
    setReceivedByInput('');
    setReceiverSignatureDataUrl('');
    setQualityStatusInput('Conforme');
    setReceiptNotesInput('');
    setReceiptAttachmentName('');
    setReceiptAttachmentDataUrl('');
    const initialQtys: Record<string, number> = {};
    const initialQuality: Record<string, { status: 'Conforme' | 'No Conforme'; notes: string; photoUrl?: string }> = {};
    (po.items || []).forEach((it) => {
      const ordered = it.orderedQty ?? it.qty ?? 0;
      const already = it.receivedQty ?? 0;
      initialQtys[it.sku] = Math.max(0, ordered - already);
      initialQuality[it.sku] = { status: 'Conforme', notes: '' };
    });
    setReceiptQtys(initialQtys);
    setItemQuality(initialQuality);
  };

  const handleReceiptAttachmentChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!receivingPo?.id) {
      notify('urgent', 'Orden de Compra requerida', 'Selecciona una Orden de Compra válida antes de subir el soporte.');
      return;
    }
    try {
      const res = await uploadInventoryDocument(`ordenes_compra/${receivingPo.id}`, file);
      if (!res?.urlArchivo) throw new Error('No se obtuvo URL de descarga desde Storage.');
      setReceiptAttachmentName(file.name);
      setReceiptAttachmentDataUrl(res.urlArchivo);
    } catch (err: any) {
      notify('urgent', 'Error al subir archivo', err?.message || 'No se pudo subir el soporte a Storage.');
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  // Filtrar órdenes pendientes de recepción física
  const pendingList = purchaseOrders.filter((po) => {
    if (po.status === 'rejected' || po.status === 'received') return false;
    if (po.deliveryStatus === 'entregado') return false;
    return true;
  });

  // Métricas
  const inTransitCount = pendingList.filter((po) => po.deliveryStatus === 'en_transito' || Boolean(po.trackingNumber)).length;
  const delayedCount = pendingList.filter((po) => po.estimatedArrivalDate && po.estimatedArrivalDate < todayStr).length;
  const pendingDispatchCount = pendingList.filter((po) => !po.trackingNumber && po.deliveryStatus !== 'en_transito').length;

  // Filtrado
  const filteredList = pendingList.filter((po) => {
    const isDelayed = po.estimatedArrivalDate && po.estimatedArrivalDate < todayStr;
    if (statusFilter === 'delayed' && !isDelayed) return false;
    if (statusFilter === 'in_transit' && !(po.deliveryStatus === 'en_transito' || po.trackingNumber)) return false;
    if (statusFilter === 'pending' && (po.deliveryStatus === 'en_transito' || po.trackingNumber)) return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchNum = (po.orderNumber || '').toLowerCase().includes(q);
      const matchSup = (po.supplierName || '').toLowerCase().includes(q);
      const matchProj = (po.projectCode || '').toLowerCase().includes(q);
      const matchGuide = (po.trackingNumber || '').toLowerCase().includes(q);
      const matchSolped = (po.solpedNumber || '').toLowerCase().includes(q);
      if (!matchNum && !matchSup && !matchProj && !matchGuide && !matchSolped) return false;
    }
    return true;
  });

  const handleConfirmReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receivingPo) return;

    const itemReceipts = (receivingPo.items || []).map((it) => ({
      sku: it.sku,
      receivedQty: Math.max(0, Number(receiptQtys[it.sku] || 0)),
    }));

    const totalReceivingNow = itemReceipts.reduce((sum, r) => sum + r.receivedQty, 0);
    if (totalReceivingNow <= 0) return;

    const nonConformingItems = (receivingPo.items || []).filter(
      (it) => (receiptQtys[it.sku] || 0) > 0 && itemQuality[it.sku]?.status === 'No Conforme'
    );
    const missingObs = nonConformingItems.find((it) => !itemQuality[it.sku]?.notes?.trim());
    if (missingObs) {
      notify('urgent', 'Observación requerida', `Indica por qué no está conforme el ítem ${missingObs.name}.`);
      return;
    }

    receivePurchaseOrderPartial(receivingPo.id, itemReceipts, {
      date: receivedDateInput,
      warehouseCode: receivedWarehouse,
      guideNumber: guideNumberInput.trim(),
      carrierName: carrierNameInput.trim() || undefined,
      receivedBy: receivedByInput.trim(),
      qualityStatus: nonConformingItems.length > 0 ? 'Con Novedad / Dañado' : qualityStatusInput,
      notes: [
        receiptNotesInput.trim(),
        ...nonConformingItems.map((it) => `[NO CONFORME - ${it.name}]: ${itemQuality[it.sku]?.notes?.trim()}`),
      ].filter(Boolean).join(' | ') || undefined,
      attachmentName: receiptAttachmentName || undefined,
      attachmentDataUrl: receiptAttachmentDataUrl || undefined,
      receiverSignatureDataUrl: receiverSignatureDataUrl || undefined,
    } as any);

    if (nonConformingItems.length > 0) {
      const detail = nonConformingItems.map((it) => `${it.name} (${itemQuality[it.sku]?.notes?.trim()})`).join(', ');
      notify('warning', 'Novedad en Recepción de OC', `Alerta a Compras — ${receivingPo.orderNumber}: ${detail}`);
    }

    setReceivingPo(null);
  };

  return (
    <div className="space-y-4">
      {/* 1. TARJETAS DE SEGUIMIENTO LOGÍSTICO */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#1E222B] p-4 rounded-2xl  /80 shadow-2xs">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold text-[#94A3B8] uppercase">Pendientes de Entrada</span>
            <span className="p-1.5 rounded-lg bg-sky-50 text-[#00668F]">
              <Package size={14} />
            </span>
          </div>
          <div className="text-base font-black text-[#F8FAFC] truncate">{pendingList.length} Pedidos</div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Compras aprobadas y pagadas pendientes de recibir en bodega
          </div>
        </div>

        <div className="bg-[#1E222B] p-4 rounded-2xl  -blue-200 bg-blue-50/20 shadow-2xs">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold text-blue-700 uppercase">En Tránsito con Guía</span>
            <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
              <Truck size={14} />
            </span>
          </div>
          <div className="text-base font-black text-blue-800 truncate">{inTransitCount} En Ruta</div>
          <div className="text-[10px] text-blue-700 mt-0.5">
            Transportadora asignada con número de guía de rastreo
          </div>
        </div>

        <div className="bg-[#1E222B] p-4 rounded-2xl  -amber-200 bg-amber-50/20 shadow-2xs">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold text-amber-700 uppercase">Por Despachar (Fábrica)</span>
            <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700">
              <Clock size={14} />
            </span>
          </div>
          <div className="text-base font-black text-amber-800 truncate">{pendingDispatchCount} En Alistamiento</div>
          <div className="text-[10px] text-amber-700 mt-0.5">
            Pendiente confirmación de despacho por el proveedor
          </div>
        </div>

        <div className="bg-[#1E222B] p-4 rounded-2xl  -rose-200 bg-rose-50/20 shadow-2xs">
          <div className="flex items-center justify-between pb-2">
            <span className="text-[11px] font-bold text-rose-700 uppercase">Entregas Retrasadas</span>
            <span className="p-1.5 rounded-lg bg-rose-100 text-rose-700">
              <AlertTriangle size={14} />
            </span>
          </div>
          <div className="text-base font-black text-rose-700 truncate">{delayedCount} Críticas</div>
          <div className="text-[10px] text-rose-600 mt-0.5">
            Han superado la fecha límite prometida por el fabricante
          </div>
        </div>
      </div>

      {/* 2. FILTROS Y BÚSQUEDA */}
      <div className="bg-[#1E222B] p-3.5 rounded-2xl  /80 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar por N° OC, # SOLPED, proveedor, guía o proyecto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-[#161920]   rounded-xl text-xs font-semibold focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 bg-[#262B38] p-1 rounded-xl text-xs">
          {(['all', 'pending', 'in_transit', 'delayed'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-2.5 py-1 rounded-lg font-bold text-[11px] transition-all capitalize ${
                statusFilter === s ? 'bg-[#003650] text-white shadow-2xs' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {s === 'all' ? 'Todos' : s === 'pending' ? 'Por Despachar' : s === 'in_transit' ? 'En Tránsito' : 'Retrasados'}
            </button>
          ))}
        </div>
      </div>

      {/* 3. TABLA DE ENTREGAS PENDIENTES */}
      <div className="bg-[#1E222B] rounded-2xl  /80 shadow-2xs p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between pb-2 -b ">
          <div>
            <h3 className="text-sm font-bold text-[#F8FAFC]">
              Seguimiento Logístico de Recepción Física ({filteredList.length} Pedidos)
            </h3>
            <p className="text-[11px] text-[#94A3B8]">
              Monitoreo de guías de transportadoras, aduana y confirmación de ingreso al Kardex
            </p>
          </div>
        </div>

        <LightTable
          data={filteredList}
          keyExtractor={(po) => po.id}
          onRowClick={(po) => onSelectPo(po)}
          columns={[
            {
              key: 'orderNumber',
              header: 'N° Orden / # SOLPED',
              render: (po) => (
                <div>
                  <div className="font-bold text-xs text-[#003650] font-mono">
                    {po.orderNumber}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {po.solpedNumber ? `# SOLPED: ${po.solpedNumber}` : `Emisión: ${po.date}`}
                  </div>
                </div>
              ),
            },
            {
              key: 'supplier',
              header: 'Proveedor / Destino',
              render: (po) => (
                <div>
                  <div className="font-bold text-xs text-[#F8FAFC] line-clamp-1">{po.supplierName}</div>
                  <div className="text-[11px] text-[#94A3B8] flex items-center gap-1">
                    <MapPin size={11} className="text-slate-400 shrink-0" />
                    <span>{po.projectCode || 'Almacén Central Poblado'}</span>
                  </div>
                </div>
              ),
            },
            {
              key: 'deliveryDates',
              header: 'Fecha Prometida',
              render: (po) => {
                if (!po.estimatedArrivalDate) {
                  return <span className="text-[11px] text-slate-400 italic">No especificada</span>;
                }
                const isDelayed = po.estimatedArrivalDate < todayStr;
                return (
                  <div>
                    <div className={`font-mono text-xs font-bold ${isDelayed ? 'text-rose-600' : 'text-[#F8FAFC]'}`}>
                      {po.estimatedArrivalDate}
                    </div>
                    {isDelayed && (
                      <span className="text-[9px] font-bold px-1.5 py-0.2 bg-rose-100 text-rose-800 rounded">
                        RETRASADA
                      </span>
                    )}
                  </div>
                );
              },
            },
            {
              key: 'logistics',
              header: 'Transportadora & Guía',
              render: (po) => (
                <div>
                  <div className="font-bold text-xs text-[#F8FAFC]">
                    {po.carrierName || 'Envía / TCC / Coordinadora'}
                  </div>
                  {po.trackingNumber ? (
                    <div className="text-[11px] text-[#00668F] font-mono font-semibold">
                      Guía: {po.trackingNumber}
                    </div>
                  ) : (
                    <div className="text-[10px] text-amber-700 italic">
                      Sin guía asignada
                    </div>
                  )}
                </div>
              ),
            },
            {
              key: 'itemsSummary',
              header: 'Ítems por Recibir',
              render: (po) => (
                <div className="text-xs">
                  <span className="font-bold text-[#F8FAFC]">{po.items?.length || 1} renglones</span>
                  <div className="text-[11px] text-[#94A3B8] truncate max-w-[200px]">
                    {po.items?.[0]?.name || 'Insumo / Repuesto'}
                  </div>
                </div>
              ),
            },
            {
              key: 'actions',
              header: 'Acciones',
              align: 'right',
              render: (po) => (
                <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => {
                      handleOpenReceiveModal(po);
                      setReceivedDateInput(todayStr);
                    }}
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-all cursor-pointer"
                    title="Confirmar Entrada en Almacén"
                  >
                    <CheckCircle2 size={12} />
                    <span>Recibir</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPo(po)}
                    className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-[#262B38] rounded transition-colors cursor-pointer"
                    title="Ver detalle"
                  >
                    <Eye size={13} />
                  </button>
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* MODAL CONFIRMAR RECEPCIÓN EN BODEGA */}
      {receivingPo && (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
          <div className="bg-[#1E222B] rounded-2xl shadow-2xl   max-w-3xl w-full p-5 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between -b  pb-2.5">
              <div>
                <h3 className="text-sm font-bold text-[#F8FAFC]">Recepción Física en Almacén</h3>
                <p className="text-[11px] text-[#94A3B8] font-mono">
                  {receivingPo.orderNumber} • {receivingPo.supplierName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReceivingPo(null)}
                className="text-slate-400 hover:text-[#94A3B8] font-bold px-2 py-1 rounded-lg hover:bg-[#262B38]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleConfirmReceive} className="space-y-3.5 text-xs">
              {/* TABLA DE ÍTEMS PARA RECEPCIÓN PARCIAL O TOTAL */}
              <div className="  rounded-xl overflow-hidden">
                <table className="w-full text-left -collapse table-fixed">
                  <colgroup>
                    <col className="w-[34%]" />
                    <col className="w-[12%]" />
                    <col className="w-[14%]" />
                    <col className="w-[16%]" />
                    <col className="w-[24%]" />
                  </colgroup>
                  <thead>
                    <tr className="bg-[#0B1E38] text-white text-[10px] uppercase">
                      <th className="px-3 py-2 font-bold">Ítem / SKU</th>
                      <th className="px-2 py-2 font-bold text-right">Pedida</th>
                      <th className="px-2 py-2 font-bold text-right">Ya Recibida</th>
                      <th className="px-3 py-2 font-bold text-right">Recibir Ahora</th>
                      <th className="px-2 py-2 font-bold text-left">Inspección</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {(receivingPo.items || []).map((item) => {
                      const ordered = item.orderedQty ?? item.qty ?? 0;
                      const already = item.receivedQty ?? 0;
                      const pending = Math.max(0, ordered - already);
                      return (
                        <tr key={item.sku} className="hover:bg-[#161920]/70">
                          <td className="px-3 py-2">
                            <div className="font-bold text-[#F8FAFC] truncate">{item.name}</div>
                            <div className="text-[10px] font-mono text-[#94A3B8]">{item.sku}</div>
                          </td>
                          <td className="px-2 py-2 text-right font-mono font-semibold text-[#94A3B8]">{ordered}</td>
                          <td className="px-2 py-2 text-right font-mono text-emerald-700 font-semibold">{already}</td>
                          <td className="px-3 py-2 text-right">
                            <input
                              type="number"
                              min="0"
                              max={pending}
                              step="any"
                              disabled={pending <= 0}
                              value={receiptQtys[item.sku] ?? ''}
                              placeholder="0"
                              onChange={(e) => {
                                const val = Math.min(pending, Math.max(0, Number(e.target.value) || 0));
                                setReceiptQtys((prev) => ({ ...prev, [item.sku]: val }));
                              }}
                              className="w-20 px-2 py-1 bg-[#161920]   rounded-lg font-mono text-right font-bold text-[#F8FAFC] disabled:opacity-50"
                            />
                          </td>
                          <td className="px-2 py-2">
                            <div className="flex flex-col gap-1.5">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = { ...itemQuality, [item.sku]: { ...(itemQuality[item.sku] || { notes: '' }), status: 'Conforme' as const } };
                                    setItemQuality(next);
                                    const hasIssue = Object.values(next).some((q) => q.status === 'No Conforme');
                                    setQualityStatusInput(hasIssue ? 'Con Novedad / Dañado' : 'Conforme');
                                  }}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                                    (itemQuality[item.sku]?.status || 'Conforme') === 'Conforme'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-[#161920] text-slate-400 hover:text-white'
                                  }`}
                                >
                                  ✓ Conforme
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = { ...itemQuality, [item.sku]: { ...(itemQuality[item.sku] || { notes: '' }), status: 'No Conforme' as const } };
                                    setItemQuality(next);
                                    setQualityStatusInput('Con Novedad / Dañado');
                                  }}
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors ${
                                    itemQuality[item.sku]?.status === 'No Conforme'
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-[#161920] text-slate-400 hover:text-white'
                                  }`}
                                >
                                  ✗ No Conforme
                                </button>
                              </div>
                              {itemQuality[item.sku]?.status === 'No Conforme' && (
                                <div className="flex items-center gap-1">
                                  <input
                                    type="text"
                                    value={itemQuality[item.sku]?.notes || ''}
                                    onChange={(e) => setItemQuality((prev) => ({
                                      ...prev,
                                      [item.sku]: { ...(prev[item.sku] || { status: 'No Conforme' }), notes: e.target.value },
                                    }))}
                                    placeholder="¿Por qué no está conforme? *"
                                    className="w-full px-1.5 py-0.5 rounded bg-[#161920] border border-rose-500/40 text-[10px] text-slate-200"
                                  />
                                  <label className="px-1.5 py-0.5 rounded bg-white/10 hover:bg-white/15 text-[10px] text-slate-200 font-bold cursor-pointer shrink-0">
                                    {itemQuality[item.sku]?.photoUrl ? 'Foto ✓' : 'Foto'}
                                    <input
                                      type="file"
                                      accept="image/*,application/pdf"
                                      className="hidden"
                                      onChange={async (e) => {
                                        const f = e.target.files?.[0];
                                        e.target.value = '';
                                        if (!f) return;
                                        const res = await uploadInventoryDocument('remisiones_oc', f);
                                        if (res?.urlArchivo) {
                                          setItemQuality((prev) => ({
                                            ...prev,
                                            [item.sku]: { ...(prev[item.sku] || { status: 'No Conforme', notes: '' }), photoUrl: res.urlArchivo },
                                          }));
                                        }
                                      }}
                                    />
                                  </label>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Bodega / Almacén de Destino *</label>
                  <CreatableSelect
                    value={
                      receivedWarehouse === 'BOD-MED-01' ? 'BOD-MED-01 (Almacén Central Poblado, Medellín)' :
                      receivedWarehouse === 'TAL-GBL-02' ? 'TAL-GBL-02 (Taller de Fabricación Guayabal)' :
                      receivedWarehouse === 'BOD-METRO-03' ? 'BOD-METRO-03 (Patios Bello Metro Medellín Línea K)' :
                      receivedWarehouse === 'BOD-BOL-04' ? 'BOD-BOL-04 (Almacén de Obra Bolivia - Mi Teleférico)' :
                      receivedWarehouse === 'BOD-RD-05' ? 'BOD-RD-05 (Almacén Obra República Dominicana)' :
                      receivedWarehouse === 'BOD-MOV-06' ? 'BOD-MOV-06 (Contenedor Móvil de Obra)' :
                      receivedWarehouse
                    }
                    onChange={(val) => {
                      const code = val.split(' ')[0]?.trim() || val;
                      setReceivedWarehouse(code);
                    }}
                    options={[
                      'BOD-MED-01 (Almacén Central Poblado, Medellín)',
                      'TAL-GBL-02 (Taller de Fabricación Guayabal)',
                      'BOD-METRO-03 (Patios Bello Metro Medellín Línea K)',
                      'BOD-BOL-04 (Almacén de Obra Bolivia - Mi Teleférico)',
                      'BOD-RD-05 (Almacén Obra República Dominicana)',
                      'BOD-MOV-06 (Contenedor Móvil de Obra)',
                    ]}
                    placeholder="Seleccionar almacén..."
                    allowCustomText={true}
                    inputClassName="w-full px-3 py-2 bg-[#161920]   rounded-xl font-bold text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Fecha Real de Llegada *</label>
                  <input
                    type="date"
                    required
                    value={receivedDateInput}
                    onChange={(e) => setReceivedDateInput(e.target.value)}
                    className="w-full px-3 py-2 bg-[#161920]   rounded-xl font-mono text-xs font-semibold text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">N° Remisión / Guía *</label>
                  <input
                    type="text"
                    required
                    value={guideNumberInput}
                    onChange={(e) => setGuideNumberInput(e.target.value)}
                    placeholder="Ej. REM-8841 o Guía Servientrega"
                    className="w-full px-3 py-2 bg-[#161920]   rounded-xl font-mono text-xs font-semibold text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Transportadora</label>
                  <input
                    type="text"
                    value={carrierNameInput}
                    onChange={(e) => setCarrierNameInput(e.target.value)}
                    placeholder="Ej. Coordinadora, TCC, Propia..."
                    className="w-full px-3 py-2 bg-[#161920]   rounded-xl text-xs font-semibold text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <CreatableSelect
                    label="Responsable que Recibe *"
                    value={receivedByInput}
                    onChange={(val) => setReceivedByInput(val)}
                    options={Array.from(new Set([
                      ...(employees || []).map((e) => e.name),
                      ...(users || []).map((u) => u.name),
                    ].filter(Boolean)))}
                    placeholder="Seleccionar colaborador de almacén..."
                  />
                </div>
                <div>
                  <CreatableSelect
                    label="Estado de Inspección / Calidad *"
                    value={qualityStatusInput}
                    onChange={(val) => setQualityStatusInput((val || 'Conforme') as 'Conforme' | 'Con Novedad / Dañado')}
                    options={['Conforme', 'Con Novedad / Dañado']}
                    allowCustomText={false}
                    placeholder="Seleccionar estado..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Observaciones</label>
                  <input
                    type="text"
                    value={receiptNotesInput}
                    onChange={(e) => setReceiptNotesInput(e.target.value)}
                    placeholder="Novedades de empaque, faltantes, etc."
                    className="w-full px-3 py-2 bg-[#161920]   rounded-xl text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Foto Mercancía / Remisión Firmada</label>
                  <AttachmentPicker
                    fileName={receiptAttachmentName}
                    onSelect={(name, dataUrl) => {
                      setReceiptAttachmentName(name);
                      setReceiptAttachmentDataUrl(dataUrl);
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-[#94A3B8]">Firma de Quien Recibe</label>
                  <button
                    type="button"
                    onClick={() => {
                      const canvas = signatureCanvasRef.current;
                      if (canvas) {
                        const ctx = canvas.getContext('2d');
                        ctx?.clearRect(0, 0, canvas.width, canvas.height);
                      }
                      setReceiverSignatureDataUrl('');
                    }}
                    className="text-[11px] font-bold text-slate-400 hover:text-white cursor-pointer"
                  >
                    Limpiar Firma
                  </button>
                </div>
                <canvas
                  ref={signatureCanvasRef}
                  width={480}
                  height={96}
                  onPointerDown={(e) => {
                    const canvas = signatureCanvasRef.current;
                    if (!canvas) return;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return;
                    const rect = canvas.getBoundingClientRect();
                    ctx.strokeStyle = '#38BDF8';
                    ctx.lineWidth = 2;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
                    isDrawingRef.current = true;
                  }}
                  onPointerMove={(e) => {
                    if (!isDrawingRef.current) return;
                    const canvas = signatureCanvasRef.current;
                    if (!canvas) return;
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return;
                    const rect = canvas.getBoundingClientRect();
                    ctx.lineTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
                    ctx.stroke();
                  }}
                  onPointerUp={() => {
                    if (!isDrawingRef.current) return;
                    isDrawingRef.current = false;
                    const canvas = signatureCanvasRef.current;
                    if (canvas) setReceiverSignatureDataUrl(canvas.toDataURL('image/png'));
                  }}
                  onPointerLeave={() => {
                    if (!isDrawingRef.current) return;
                    isDrawingRef.current = false;
                    const canvas = signatureCanvasRef.current;
                    if (canvas) setReceiverSignatureDataUrl(canvas.toDataURL('image/png'));
                  }}
                  className="w-full h-24 rounded-xl bg-[#161920] border border-white/10 touch-none cursor-crosshair"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 -t ">
                <button
                  type="button"
                  onClick={() => setReceivingPo(null)}
                  className="px-3.5 py-1.5 rounded-xl text-[#94A3B8] font-bold hover:bg-[#262B38]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#00668F] hover:bg-[#004f70] text-white rounded-xl font-bold transition-all shadow-2xs"
                >
                  Confirmar Entrada a Inventario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
