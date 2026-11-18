import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  FileText,
  User,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Send,
  Plus,
  Trash2,
  Building,
  Save,
  Tag,
  Clock,
  ShieldCheck,
  UserCheck,
  Settings,
  ShoppingCart,
  Package,
} from 'lucide-react';
import { InternalRequisition, InternalRequisitionItem } from '../../../types';
import { useErp } from '../../../core/storage/erpStore';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { SEED_USERS } from '../../../seed/intecknoData';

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

    // 1. Usuarios del sistema
    const pool = (users && users.length > 0) ? users : SEED_USERS;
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

  useEffect(() => {
    if (requisition) {
      setItems(
        requisition.items && requisition.items.length > 0
          ? JSON.parse(JSON.stringify(requisition.items))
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

      return {
        ...item,
        productId: matchedProduct?.id || item.productId,
        productSku: matchedProduct?.sku || item.productSku,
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

  const handleApproveByLeader = (approverName?: string) => {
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

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-150">
        
        {/* Cabecera Modal */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#003650] text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-white shrink-0">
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
                      : 'bg-white/20 text-white'
                  }`}
                >
                  {requisition.status === 'pending_wilson_approval'
                    ? `Esperando Visto Bueno de ${requisition.targetApproverName || 'Coordinación de Operaciones'}`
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
                className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 transition-colors cursor-pointer text-xs font-semibold"
                title="Volver al Proyecto origen"
              >
                <Building size={14} />
                <span>Ver Proyecto</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Cerrar"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Contenido Desplazable */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          
        {/* Ficha Resumen de la Petición */}
        <div className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-3 border-b border-slate-200/80">
            <div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Solicitante
              </span>
              <div className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5">
                <User size={13} className="text-[#00668F]" />
                <span>{requisition.requesterName}</span>
              </div>
              <span className="text-[11px] text-slate-500">
                Área: {requisition.department || 'Operaciones'}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Destino / Imputación
              </span>
              <div className="font-bold text-[#003650] mt-0.5 flex items-center gap-1.5">
                <Building size={13} className="text-[#00668F]" />
                <span>{requisition.projectCode ? requisition.projectCode : 'Insumos Generales'}</span>
              </div>
              <span className="text-[11px] text-slate-600 line-clamp-1">
                {requisition.projectName || 'Oficina y Mantenimiento'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
            <div className="min-w-0">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
                Fecha Requerida
              </label>
              <input
                type="date"
                value={neededDate}
                onChange={(e) => setNeededDate(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-300 bg-white font-medium text-slate-800 text-xs focus:outline-hidden focus:border-[#00668F]"
              />
            </div>

            <div className="min-w-0">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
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
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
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
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900">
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
              <button
                type="button"
                onClick={() => handleApproveByLeader(requisition.targetApproverName)}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shrink-0 cursor-pointer flex items-center gap-1.5 shadow-2xs transition-colors self-end sm:self-auto"
              >
                <CheckCircle2 size={14} />
                <span>Dar Visto Bueno (Aprobar)</span>
              </button>
            </div>
          )}

          {/* Tabla de Ítems / Materiales Solicitados */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-slate-900 text-xs">
                  Materiales e Insumos de la Petición ({resolvedItems.length})
                </h4>
                <p className="text-[11px] text-slate-500">
                  Cruce automático con Bodega: <span className="font-bold text-emerald-700">{totalQtyFromStock} unid. disponibles en stock</span> y <span className="font-bold text-amber-700">{totalQtyToPurchase} unid. faltantes por comprar</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#003650] font-bold text-xs border border-sky-200 transition-colors cursor-pointer"
              >
                <Plus size={13} />
                <span>Agregar Ítem</span>
              </button>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">
              <div className="grid grid-cols-12 bg-slate-100 p-2.5 font-bold text-slate-700 text-[11px] border-b border-slate-200">
                <div className="col-span-2">SKU / Ref</div>
                <div className="col-span-3">Descripción del Material</div>
                <div className="col-span-2">Medidas / Especif.</div>
                <div className="col-span-1 text-center">Unid.</div>
                <div className="col-span-1 text-center">Pedida</div>
                <div className="col-span-2 text-center">Bodega / Faltante</div>
                <div className="col-span-1 text-center">Acción</div>
              </div>

              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
                {resolvedItems.map((item, idx) => (
                  <div key={item.id || idx} className="grid grid-cols-12 gap-2 p-2.5 items-center hover:bg-slate-50/60">
                    <div className="col-span-2 flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={selectedItemIdsForPo.includes(String(idx))}
                        onChange={(e) => {
                          const key = String(idx);
                          setSelectedItemIdsForPo((prev) =>
                            e.target.checked ? [...prev, key] : prev.filter((k) => k !== key)
                          );
                        }}
                        title="Seleccionar ítem para incluir en la Orden de Compra"
                        className="w-3.5 h-3.5 rounded accent-[#00668F] cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={item.productSku || ''}
                        onChange={(e) => handleItemChange(idx, 'productSku', e.target.value)}
                        placeholder="SKU"
                        className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white font-mono font-bold text-xs"
                      />
                    </div>

                    <div className="col-span-3">
                      <input
                        type="text"
                        required
                        value={item.productName || ''}
                        onChange={(e) => handleItemChange(idx, 'productName', e.target.value)}
                        placeholder="Nombre o descripción..."
                        className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white font-medium text-xs"
                      />
                    </div>

                    <div className="col-span-2 flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={selectedItemIdsForPo.includes(String(idx))}
                        onChange={(e) => {
                          const key = String(idx);
                          setSelectedItemIdsForPo((prev) =>
                            e.target.checked ? [...prev, key] : prev.filter((k) => k !== key)
                          );
                        }}
                        title="Seleccionar ítem para incluir en la Orden de Compra"
                        className="w-3.5 h-3.5 rounded accent-[#00668F] cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={item.measures || ''}
                        onChange={(e) => handleItemChange(idx, 'measures', e.target.value)}
                        placeholder="Medidas (opcional)"
                        className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>

                    <div className="col-span-1">
                      <input
                        type="text"
                        value={item.unit || 'unid'}
                        onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                        className="w-full h-8 px-1 text-center rounded-lg border border-slate-300 bg-white font-bold text-xs"
                      />
                    </div>

                    <div className="col-span-1">
                      <input
                        type="number"
                        min="1"
                        value={item.qtyRequested || ''}
                        placeholder="0"
                        onChange={(e) => handleItemChange(idx, 'qtyRequested', Number(e.target.value) || 0)}
                        className="w-full h-8 px-1 text-center font-mono font-bold rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>

                    <div className="col-span-2 flex flex-col items-center justify-center gap-0.5 text-[10px]">
                      <span className={`px-1.5 py-0.5 rounded font-bold ${item.availableStock > 0 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'}`}>
                        En Bodega: {item.availableStock} ({item.qtyFromStock} desp.)
                      </span>
                      {(item.qtyToPurchase || 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded font-bold bg-amber-50 text-amber-800 border border-amber-200">
                          Comprar: {item.qtyToPurchase}
                        </span>
                      )}
                    </div>

                    <div className="col-span-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        disabled={items.length <= 1}
                        className="text-slate-400 hover:text-rose-600 disabled:opacity-30 p-1 cursor-pointer transition-colors"
                        title="Eliminar ítem"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Notas / Observaciones */}
          <div>
            <label className="block font-bold text-slate-700 mb-1 text-xs">
              Observaciones y Justificación de la Petición:
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalles sobre urgencia, destino en obra o especificaciones requeridas..."
              className="w-full p-2.5 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:border-[#003650]"
            />
          </div>

        </div>

        {/* Footer con Acciones */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-2.5 shrink-0">
          <div className="text-[11px] text-slate-500 font-medium">
            Fecha de Creación: <span className="font-mono text-slate-700">{requisition.createdAt}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-slate-600 font-bold hover:bg-slate-200 text-xs cursor-pointer"
            >
              Cerrar
            </button>

            <button
              type="button"
              onClick={() => handleSaveChanges()}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Save size={14} />
              <span>Guardar Cambios</span>
            </button>

            {totalQtyFromStock > 0 && (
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
            {isComprasRole && (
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
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-all"
                title="Convertir esta SOLPED en Orden de Compra con las cantidades faltantes prellenadas (Exclusivo Compras)"
              >
                <ShoppingCart size={14} />
                <span>Generar OC desde SOLPED{totalQtyToPurchase > 0 ? ` (${totalQtyToPurchase} falt.)` : ''}</span>
              </button>
            )}

            {/* SELECTOR DE APROBADOR Y NOTIFICACIÓN FORMAL */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
              <span className="text-[11px] font-bold text-slate-600 pl-1 whitespace-nowrap">Aprobador:</span>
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
          </div>
        </div>

      </div>
    </div>
  );
};
