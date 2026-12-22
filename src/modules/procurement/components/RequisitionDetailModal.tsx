import React, { useState, useEffect, useMemo } from 'react';
import {
  X, FileText, User, Calendar, AlertTriangle, CheckCircle2, Send, Plus, Trash2,
  Building, Save, Tag, Clock, ShieldCheck, UserCheck, Settings, ShoppingCart, Package,
} from 'lucide-react';
import { InternalRequisition, InternalRequisitionItem } from '../../../types';
import { useErp } from '../../../core/storage/erpStore';
import { hasSubPermission } from '../../../core/auth/rbac';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { RequisitionDetailItemsTable } from './RequisitionDetailItemsTable';

interface RequisitionDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  requisition: InternalRequisition | null;
}

export const RequisitionDetailModal: React.FC<RequisitionDetailModalProps> = ({
  isOpen,
  onClose,
  requisition,
}) => {
  const { updateRequisition, setActiveModule, notify, currentUser, users, employees, products, navigateWithContext } = useErp();
  const [selectedItemIdsForPo, setSelectedItemIdsForPo] = useState<string[]>([]);

  // Permiso de negocio: Compras, Administración TI y Gerencia General pueden generar Orden de Compra desde SOLPED
  const isComprasRole = Boolean(
    currentUser &&
    (currentUser.role === 'coord_compras' ||
     currentUser.role === 'admin_sistemas' ||
     currentUser.role === 'gerente_general' ||
     currentUser.role === 'gerente_administrativa' ||
     currentUser.id === 'USR-99')
  );

  // Catálogos dinámicos configurables por el usuario
  const urgencyOptions = useModuleCatalog('requisitions', 'urgencies');
  const requisitionTypeOptions = useModuleCatalog('requisitions', 'requisitionTypes');

  // Lista de aprobadores reconocidos dinámicamente desde colaboradores y usuarios del ERP
  const approverOptions = useMemo(() => {
    const keyApprovers: { id: string; name: string; shortName: string; role: string }[] = [];
    const seenIds = new Set<string>();

    // 1. Usuarios reales registrados en el ERP
    const pool = Array.isArray(users) ? users : [];
    pool.forEach((u) => {
      if (u.id === 'USR-99' || u.name?.toLowerCase().includes('sistemas') || u.role === 'admin_sistemas') return;
      if (!seenIds.has(u.id)) {
        seenIds.add(u.id);
        keyApprovers.push({
          id: u.id,
          name: u.name,
          shortName: u.name.split(' ')[0],
          role: u.roleLabel || u.department || 'Líder / Usuario ERP',
        });
      }
    });

    // 2. Colaboradores de Talento Humano
    if (Array.isArray(employees)) {
      employees.forEach((emp) => {
        if (!seenIds.has(emp.id) && (emp as any).accountStatus !== 'inactiva') {
          seenIds.add(emp.id);
          keyApprovers.push({
            id: emp.id,
            name: emp.name,
            shortName: emp.name.split(' ')[0],
            role: emp.role || emp.department || 'Colaborador Inteckno',
          });
        }
      });
    }

    if (keyApprovers.length === 0 && currentUser) {
      keyApprovers.push({
        id: currentUser.id,
        name: currentUser.name,
        shortName: currentUser.name.split(' ')[0],
        role: currentUser.roleLabel || 'Responsable Asignado',
      });
    }
    return keyApprovers;
  }, [users, employees, currentUser]);

  const [items, setItems] = useState<InternalRequisitionItem[]>([]);
  const [priority, setPriority] = useState<string>('Normal');
  const [requisitionType, setRequisitionType] = useState<string>('');
  const [neededDate, setNeededDate] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedApproverId, setSelectedApproverId] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (requisition) {
      setItems(
        requisition.items && requisition.items.length > 0
          ? JSON.parse(JSON.stringify(requisition.items)).map((it: any) => {
              const prod = (products || []).find(
                (p) =>
                  (it.productId && p.id === it.productId) ||
                  (it.productSku && p.sku.toLowerCase() === it.productSku.trim().toLowerCase()) ||
                  (it.productName && p.name.toLowerCase() === it.productName.trim().toLowerCase())
              );
              const existingPrice = Number(it.estimatedPrice ?? it.estimatedPriceCOP ?? 0);
              const fallbackPrice = existingPrice > 0
                ? existingPrice
                : Number((prod as any)?.unitCostCOP ?? (prod as any)?.costCOP ?? prod?.costPriceCOP ?? (prod as any)?.priceCOP ?? 0);
              return { ...it, estimatedPrice: fallbackPrice, estimatedPriceCOP: fallbackPrice };
            })
          : []
      );
      setPriority(requisition.priority || (urgencyOptions[0]?.name || 'Normal'));
      setRequisitionType(requisition.requisitionType || (requisitionTypeOptions[0]?.name || ''));
      setNeededDate(requisition.neededDate || new Date().toISOString().split('T')[0]);
      setNotes(requisition.notes || '');

      // Selección del aprobador: si la requisición ya tiene un aprobador asignado, respetarlo; de lo contrario, dejar limpio
      if (requisition.targetApproverId && requisition.targetApproverId !== 'USR-99') {
        setSelectedApproverId(requisition.targetApproverId);
      } else {
        setSelectedApproverId('');
      }
    }
  }, [requisition, urgencyOptions, requisitionTypeOptions]);

  const handleItemChange = (index: number, field: keyof InternalRequisitionItem, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const handleAddItem = () => {
    const newItem: InternalRequisitionItem = {
      productId: `REQ-ITEM-${Date.now()}`,
      productSku: `ITK-SOL-${items.length + 1}`,
      productName: '',
      measures: '',
      unit: 'unid',
      qtyRequested: 1,
      inStock: false,
      availableStock: 0,
    };
    setItems([...items, newItem]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) {
      notify('warning', 'Mínimo un ítem', 'La petición debe contener al menos un renglón de material o insumo.');
      return;
    }
    const updated = items.filter((_, idx) => idx !== index);
    setItems(updated);
  };

  const currentApprover = approverOptions.find((a) => a.id === selectedApproverId) || null;

  // Cruce en tiempo real con el stock disponible en Bodega (Inventario)
  const resolvedItems = useMemo(() => {
    return items.map((item) => {
      const matchedProduct = (products || []).find(
        (p) =>
          (item.productId && p.id === item.productId) ||
          (item.productSku && p.sku.toLowerCase() === item.productSku.trim().toLowerCase()) ||
          (item.productName && p.name.toLowerCase() === item.productName.trim().toLowerCase())
      );
      const liveAvailableStock = matchedProduct ? Math.max(0, matchedProduct.availableStock || 0) : 0;
      const qtyReq = Math.max(1, Number(item.qtyRequested) || 1);
      const qtyFromStock = Math.min(qtyReq, liveAvailableStock);
      const qtyToPurchase = Math.max(0, qtyReq - qtyFromStock);

      const fallbackPrice = matchedProduct
        ? Number((matchedProduct as any).unitCostCOP ?? (matchedProduct as any).costCOP ?? matchedProduct.costPriceCOP ?? (matchedProduct as any).priceCOP ?? 0)
        : 0;
      const currentPrice = Number((item as any).estimatedPriceCOP || (item as any).estimatedPrice || 0);

      return {
        ...item,
        productId: matchedProduct?.id || item.productId,
        productSku: matchedProduct?.sku || item.productSku,
        estimatedPriceCOP: currentPrice > 0 ? currentPrice : fallbackPrice,
        inStock: liveAvailableStock > 0,
        availableStock: liveAvailableStock,
        qtyFromStock,
        qtyToPurchase,
      };
    });
  }, [items, products]);

  const totalQtyFromStock = useMemo(
    () => resolvedItems.reduce((acc, it) => acc + (it.qtyFromStock || 0), 0),
    [resolvedItems]
  );

  const totalQtyToPurchase = useMemo(
    () => resolvedItems.reduce((acc, it) => acc + (it.qtyToPurchase || 0), 0),
    [resolvedItems]
  );

  if (!isOpen || !requisition) return null;

  const handleSaveChanges = (
    newStatus?: InternalRequisition['status'],
    approver?: typeof approverOptions[0]
  ) => {
    if (!requisition) return;
    if (items.length === 0) {
      notify('warning', 'Sin ítems', 'No puedes guardar una petición vacía.');
      return;
    }

    const hasEmptyNames = items.some((it) => !it.productName || !it.productName.trim());
    if (hasEmptyNames) {
      notify('warning', 'Campos obligatorios', 'Todos los ítems deben tener descripción o nombre del material.');
      return;
    }

    setIsSubmitting(true);
    const updatedData: Partial<InternalRequisition> = {
      items: resolvedItems,
      priority,
      requisitionType,
      neededDate,
      notes,
    };

    if (newStatus) {
      if (newStatus === 'pending_approval' && approver) {
        // Compatibilidad con Wilson y soporte universal para Clemencia, Gustavo u otros
        updatedData.status = approver.id === 'USR-18' ? 'pending_wilson_approval' : 'pending_approval';
        updatedData.targetApproverId = approver.id;
        updatedData.targetApproverName = approver.name;
      } else {
        updatedData.status = newStatus;
      }
    }

    updateRequisition(requisition.id, updatedData);

    if (newStatus === 'pending_approval' && approver) {
      notify(
        'urgent',
        `Notificación Enviada a ${approver.name}`,
        `La petición ${requisition.reqNumber} fue remitida a ${approver.name} (${approver.role}) para su revisión y aprobación formal.`
      );
    } else {
      notify('success', 'Petición Actualizada', `Se guardaron las modificaciones de ${requisition.reqNumber}.`);
    }

    setIsSubmitting(false);
    onClose();
  };

  const handleNotifyApprover = () => {
    handleSaveChanges('pending_approval', currentApprover);
  };

  const isAdminOrGerencia = currentUser?.role === 'admin_sistemas' || currentUser?.role === 'gerente_general';
  const APPROVER_ROLES = new Set(['gerente_general', 'admin_sistemas', 'director_operaciones', 'compras']);
  const isSelfRequest = !isAdminOrGerencia && Boolean(currentUser?.id && requisition?.requesterId && currentUser.id === requisition.requesterId);
  const hasApproverRole = Boolean(currentUser?.role && APPROVER_ROLES.has(currentUser.role));
  const canApproveOrReject = !isSelfRequest && hasApproverRole;

  const handleApproveByLeader = (approverName?: string) => {
    if (!canApproveOrReject) {
      notify(
        'urgent',
        'Bloqueo SoD / Permisos',
        isSelfRequest
          ? 'El solicitante no puede auto-aprobar su propia SOLPED.'
          : 'Tu rol no tiene permisos para aprobar o rechazar SOLPED.'
      );
      return;
    }
    const approverText = approverName || currentUser?.name || 'Dirección / Gerencia';
    updateRequisition(requisition!.id, {
      status: 'approved',
      approvedBy: approverText,
      approvedAt: new Date().toISOString(),
    });
    notify(
      'success',
      'Petición Aprobada',
      `${requisition!.reqNumber} ha sido aprobada por ${approverText} y está lista para trámite de cotización y compra.`
    );
    onClose();
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canApproveOrReject || !rejectReason.trim()) return;
    const rejector = currentUser?.name || 'Dirección / Gerencia';
    updateRequisition(requisition!.id, {
      status: 'rejected',
      rejectionReason: rejectReason.trim(),
      rejectedBy: rejector,
      rejectedAt: new Date().toISOString(),
    } as any);
    notify('info', 'SOLPED Rechazada', `${requisition!.reqNumber} fue rechazada por ${rejector}.`);
    setIsRejectModalOpen(false);
    setRejectReason('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="w-[98vw] max-w-[1600px] bg-[#1E222B] rounded-2xl shadow-2xl max-h-[96vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Cabecera Modal */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#003650] text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#1E222B]/10 flex items-center justify-center text-white shrink-0">
              <FileText size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-white">
                  Petición de Compra: {requisition.reqNumber}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    requisition.status === 'pending_wilson_approval'
                      ? 'bg-amber-400 text-slate-950'
                      : requisition.status === 'approved'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-[#1E222B]/20 text-white'
                  }`}
                >
                  {requisition.status === 'pending_wilson_approval'
                    ? `Esperando Visto Bueno de ${requisition.targetApproverName || 'Coordinación de Operaciones'}`
                    : requisition.status === 'pending_approval'
                    ? 'Pendiente de Aprobación'
                    : requisition.status === 'approved'
                    ? 'Aprobada'
                    : requisition.status === 'submitted'
                    ? 'Radicada'
                    : requisition.status === 'draft'
                    ? 'Borrador'
                    : requisition.status === 'auto_po_generated'
                    ? 'OC Generada'
                    : (requisition.status as string) === 'dispatched'
                    ? 'Despachada'
                    : requisition.status === 'rejected'
                    ? 'Rechazada'
                    : requisition.status}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Consulta los requerimientos, edita cantidades o especificaciones y remite para aprobación.
              </p>
            </div>
          </div>

          {/* Botones de acción cabecera */}
          <div className="flex items-center gap-2 shrink-0">
            {requisition.projectId && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigateWithContext('proyectos', 'view_project_tab', {
                    projectId: requisition.projectId,
                    tab: 'costos',
                  });
                }}
                className="px-2.5 py-1 rounded-xl bg-[#1E222B]/10 hover:bg-[#1E222B]/20 text-white flex items-center gap-1.5 transition-colors cursor-pointer text-xs font-semibold"
                title="Volver al Proyecto origen"
              >
                <Building size={14} />
                <span>Ver Proyecto</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-[#1E222B]/10 hover:bg-[#1E222B]/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Cerrar"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Contenido Desplazable */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          
        {/* Ficha Resumen de la Petición */}
        <div className="space-y-3 p-4 rounded-xl bg-[#161920]  ">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 -b /80">
            <div>
              <span className="text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider block">
                Solicitante
              </span>
              <div className="font-semibold text-[#F8FAFC] mt-0.5 flex items-center gap-1.5">
                <User size={13} className="text-[#00668F]" />
                <span>{requisition.requesterName}</span>
              </div>
              <span className="text-[11px] text-[#94A3B8]">
                Área: {requisition.department || 'Operaciones'}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider block">
                Destino / Imputación
              </span>
              <div className="font-bold text-[#003650] mt-0.5 flex items-center gap-1.5">
                <Building size={13} className="text-[#00668F]" />
                <span>{requisition.projectCode ? requisition.projectCode : 'Insumos Generales'}</span>
              </div>
              <span className="text-[11px] text-[#94A3B8] line-clamp-1">
                {requisition.projectName || 'Oficina y Mantenimiento'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div className="min-w-0">
              <label className="text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider block mb-1">
                Fecha Requerida
              </label>
              <input
                type="date"
                value={neededDate}
                onChange={(e) => setNeededDate(e.target.value)}
                className="w-full h-9 px-3 rounded-xl   bg-[#1E222B] font-medium text-[#F8FAFC] text-xs focus:outline-hidden focus:-[#00668F]"
              />
            </div>

            <div className="min-w-0">
              <label className="text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider block mb-1">
                Tipo de Requisición
              </label>
              <CreatableSelect
                options={requisitionTypeOptions.length > 0 ? (
                  requisitionTypeOptions.map((t) => ({ id: t.name, name: t.name }))
                ) : [
                  { id: 'Repuesto Crítico STC', name: 'Repuesto Crítico STC' },
                  { id: 'Herramienta e Instrumentación', name: 'Herramienta e Instrumentación' },
                  { id: 'EPP y Alturas', name: 'EPP y Alturas' },
                  { id: 'Insumo y Consumible Químico', name: 'Insumo y Consumible Químico' },
                  { id: 'Servicio Externo de Taller', name: 'Servicio Externo de Taller' },
                ]}
                value={requisitionType}
                onChange={(val) => setRequisitionType(val)}
                allowCustomText={true}
                placeholder="Seleccionar tipo..."
              />
            </div>

            <div className="min-w-0">
              <label className="text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider block mb-1">
                Nivel de Urgencia
              </label>
              <CreatableSelect
                options={urgencyOptions.length > 0 ? (
                  urgencyOptions.map((u) => ({ id: u.name, name: u.name }))
                ) : [
                  { id: 'Inmediata (Parada de Operación STC)', name: 'Inmediata (Parada de Operación STC)' },
                  { id: 'Alta (Requerida ≤ 24 Horas)', name: 'Alta (Requerida ≤ 24 Horas)' },
                  { id: 'Normal (Atención en Ventana Regular)', name: 'Normal (Atención en Ventana Regular)' },
                ]}
                value={priority}
                onChange={(val) => setPriority(val)}
                allowCustomText={true}
                placeholder="Seleccionar prioridad..."
              />
            </div>
          </div>
        </div>

          {/* Alerta si está pendiente de aprobación (Wilson, Clemencia, Gustavo u otro líder) */}
          {(requisition.status === 'pending_wilson_approval' || requisition.status === 'pending_approval') && (
            <div className="p-3.5 rounded-xl bg-amber-50  -amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900">
              <div className="flex items-center gap-2.5">
                <Clock size={18} className="text-amber-600 shrink-0" />
                <div>
                  <div className="font-bold text-xs">
                    Pendiente de Aprobación por {requisition.targetApproverName || 'Coordinación de Operaciones'}
                  </div>
                  <div className="text-[11px] text-amber-800">
                    Se notificó a {requisition.targetApproverName || 'Coordinación de Operaciones'} para validar justificación, especificaciones técnicas y presupuesto.
                  </div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1 shrink-0 self-end sm:self-auto">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!canApproveOrReject}
                    onClick={() => {
                      setRejectReason('');
                      setIsRejectModalOpen(true);
                    }}
                    title={
                      isSelfRequest
                        ? 'Bloqueo SoD: El solicitante no puede rechazar su propia SOLPED'
                        : !hasApproverRole
                        ? 'Requiere rol Gerencia General, Admin Sistemas, Director Operaciones o Compras'
                        : 'Rechazar SOLPED'
                    }
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs cursor-pointer transition-colors"
                  >
                    Rechazar SOLPED
                  </button>
                  <button
                    type="button"
                    disabled={!canApproveOrReject}
                    onClick={() => handleApproveByLeader(requisition.targetApproverName)}
                    title={
                      isSelfRequest
                        ? 'Bloqueo SoD: El solicitante no puede auto-aprobar su propia SOLPED'
                        : !hasApproverRole
                        ? 'Requiere rol Gerencia General, Admin Sistemas, Director Operaciones o Compras'
                        : 'Dar Visto Bueno (Aprobar)'
                    }
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs cursor-pointer flex items-center gap-1.5 shadow-2xs transition-colors"
                  >
                    <CheckCircle2 size={14} />
                    <span>Dar Visto Bueno (Aprobar)</span>
                  </button>
                </div>
                {!canApproveOrReject && (
                  <span className="text-[10px] text-amber-300 font-medium">
                    {isSelfRequest
                      ? 'SoD: el solicitante no puede aprobar/rechazar su propia SOLPED'
                      : 'Requiere rol autorizado (Gerencia, Admin, Operaciones o Compras)'}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Tabla de Ítems / Materiales Solicitados */}
          <RequisitionDetailItemsTable
            resolvedItems={resolvedItems}
            itemsLength={items.length}
            totalQtyFromStock={totalQtyFromStock}
            totalQtyToPurchase={totalQtyToPurchase}
            selectedItemIdsForPo={selectedItemIdsForPo}
            setSelectedItemIdsForPo={setSelectedItemIdsForPo}
            onAddItem={handleAddItem}
            onItemChange={handleItemChange}
            onRemoveItem={handleRemoveItem}
          />

          {/* Notas / Observaciones */}
          <div>
            <label className="block font-bold text-[#94A3B8] mb-1 text-xs">
              Observaciones y Justificación de la Petición:
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalles sobre urgencia, destino en obra o especificaciones requeridas..."
              className="w-full p-2.5 rounded-xl   text-xs focus:outline-hidden focus:-[#003650]"
            />
          </div>

        </div>

        {/* Footer con Acciones */}
        <div className="px-5 py-3 -t  bg-[#161920] flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <div className="text-[11px] text-[#94A3B8] font-medium">
            Fecha de Creación: <span className="font-mono text-[#94A3B8]">{requisition.createdAt}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-[#94A3B8] font-bold hover:bg-slate-200 text-xs cursor-pointer"
            >
              Cerrar
            </button>

            <button
              type="button"
              onClick={() => handleSaveChanges()}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-[#F8FAFC] font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Save size={14} />
              <span>Guardar Cambios</span>
            </button>

            {totalQtyFromStock > 0 && hasSubPermission(currentUser?.role || '', 'requisiciones', 'despachar_bodega') && (
              <button
                type="button"
                onClick={() => {
                  handleSaveChanges();
                  onClose();
                  navigateWithContext('inventario', 'create_dispatch_from_req', {
                    requisition: {
                      ...requisition,
                      items: resolvedItems,
                    },
                  });
                }}
                className="px-3.5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
                title="Preparar Remisión de Salida de Almacén con los ítems disponibles en stock"
              >
                <Package size={14} />
                <span>Despachar de Bodega ({totalQtyFromStock})</span>
              </button>
            )}

            {/* Botón de conversión a Orden de Compra: Exclusivo del Área de Compras */}
            {requisition.status === 'auto_po_generated' || Boolean(requisition.generatedPoNumber) ? (
              <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center gap-2">
                <span>✓ Atendida con Orden de Compra {requisition.generatedPoNumber || ''}</span>
              </div>
            ) : (
              <>
            {isComprasRole && (
              <>
              <button
                type="button"
                onClick={() => {
                  const hasSelection = selectedItemIdsForPo.length > 0;
                  const itemsForPo = hasSelection
                    ? resolvedItems.filter((_, idx) => selectedItemIdsForPo.includes(String(idx)))
                    : resolvedItems;
                  const remainingItems = hasSelection
                    ? resolvedItems.filter((_, idx) => !selectedItemIdsForPo.includes(String(idx)))
                    : [];
                  if (hasSelection && remainingItems.length > 0) {
                    updateRequisition(requisition.id, { items: remainingItems });
                  } else {
                    handleSaveChanges();
                  }
                  onClose();
                  navigateWithContext('compras', 'create_po_from_req', {
                    requisition: {
                      ...requisition,
                      items: itemsForPo,
                    },
                  });
                }}
                disabled={requisition.status !== 'approved'}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
                title={
                  requisition.status !== 'approved'
                    ? 'Requiere aprobación previa de la SOLPED para generar OC'
                    : 'Convertir esta SOLPED en Orden de Compra con las cantidades faltantes prellenadas (Exclusivo Compras)'
                }
              >
                <ShoppingCart size={14} />
                <span>Generar OC desde SOLPED{totalQtyToPurchase > 0 ? ` (${totalQtyToPurchase} falt.)` : ''}</span>
              </button>
              {requisition.status !== 'approved' && (
                <span className="text-[10px] text-amber-300 font-medium">
                  Requiere aprobación previa para generar OC
                </span>
              )}
              </>
            )}

            {/* SELECTOR DE APROBADOR Y NOTIFICACIÓN FORMAL */}
            <div className="flex flex-wrap items-center gap-1.5 bg-[#262B38] p-1.5 rounded-xl  ">
              <span className="text-[11px] font-bold text-[#94A3B8] pl-1 whitespace-nowrap">Aprobador:</span>
              <div className="min-w-[240px]">
                <CreatableSelect
                  options={approverOptions.map((a) => ({
                    id: a.id,
                    name: `${a.name} — ${a.role}`,
                    code: a.id
                  }))}
                  menuPlacement="top"
                  value={selectedApproverId}
                  onChange={(val) => setSelectedApproverId(val)}
                  placeholder="Seleccionar aprobador..."
                />
              </div>
              <button
                type="button"
                onClick={handleNotifyApprover}
                disabled={isSubmitting || !currentApprover}
                className="px-3.5 py-2 rounded-lg bg-[#003650] hover:bg-[#00283c] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95 transition-all whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
                title={currentApprover ? `Notificar formalmente a ${currentApprover.name}` : 'Seleccionar aprobador'}
              >
                <Send size={13} />
                <span>Notificar a {currentApprover?.shortName || 'Aprobador'}</span>
              </button>
            </div>
              </>
            )}
          </div>
        </div>

      </div>

      {isRejectModalOpen && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <form onSubmit={handleConfirmReject} className="w-full max-w-md bg-[#1E222B] rounded-2xl p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-[#F8FAFC]">Rechazar SOLPED {requisition.reqNumber}</h4>
              <p className="text-xs text-[#94A3B8] mt-1">Ingresa el motivo del rechazo de esta requisición:</p>
            </div>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Motivo del rechazo..."
              className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] placeholder-[#94A3B8] text-xs focus:outline-hidden"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsRejectModalOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#94A3B8] text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!rejectReason.trim()}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Confirmar Rechazo
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
