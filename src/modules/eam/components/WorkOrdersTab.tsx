import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Search,
  Table2,
  Columns3,
  Wrench,
  Clock,
  AlertTriangle,
  CheckCircle2,
  ShoppingCart,
  Trash2,
  X,
  ShieldCheck,
  DollarSign,
} from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { subscribeGranularCollection, saveGranularRecord } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { formatCOP } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type { CostCenterAreaRecord } from '../../../types/compliance';

export type WorkOrderStatus =
  | 'borrador'
  | 'planificada_compras'
  | 'lista_ejecutar'
  | 'en_ejecucion'
  | 'control_calidad'
  | 'cerrada';

export interface WorkOrderBomItem {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  requiredQty: number;
  availableStock: number;
  unitCostCOP: number;
}

export interface WorkOrderRouteTask {
  id: string;
  title: string;
  estimatedHours: number;
  completed: boolean;
}

export interface WorkOrderRecord {
  id: string;
  code: string;
  type: 'interna' | 'externa';
  status: WorkOrderStatus;
  projectId?: string;
  projectCode: string;
  projectName: string;
  responsibleId: string;
  responsibleName: string;
  supervisorId?: string;
  supervisorName?: string;
  scope: string;
  dueDate: string;
  priority: 'baja' | 'media' | 'alta' | 'critica';
  bomItems: WorkOrderBomItem[];
  routeTasks: WorkOrderRouteTask[];
  hseqChecklistOk?: boolean;
  hseqNotes?: string;
  createdAt: string;
  createdBy: string;
  isDeleted?: boolean;
}

const STATUS_META: Record<WorkOrderStatus, { label: string; badge: string }> = {
  borrador: { label: 'Borrador', badge: 'bg-slate-700/60 text-slate-200' },
  planificada_compras: { label: 'Planificada / En Compras', badge: 'bg-amber-500/20 text-amber-300' },
  lista_ejecutar: { label: 'Lista para Ejecutar', badge: 'bg-sky-500/20 text-sky-300' },
  en_ejecucion: { label: 'En Ejecución', badge: 'bg-indigo-500/20 text-indigo-300' },
  control_calidad: { label: 'Control Calidad', badge: 'bg-purple-500/20 text-purple-300' },
  cerrada: { label: 'Cerrada', badge: 'bg-emerald-500/20 text-emerald-300' },
};

const KANBAN_COLUMNS: WorkOrderStatus[] = [
  'borrador',
  'planificada_compras',
  'lista_ejecutar',
  'en_ejecucion',
  'control_calidad',
  'cerrada',
];

export const WorkOrdersTab: React.FC = () => {
  const { projects, products, employees, users, currentUser, notify, navigateWithContext } = useErp();
  const [workOrders, setWorkOrders] = useState<WorkOrderRecord[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterAreaRecord[]>([]);
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'interna' | 'externa'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkOrderStatus>('all');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedOt, setSelectedOt] = useState<WorkOrderRecord | null>(null);
  const [detailTab, setDetailTab] = useState<'general' | 'bom' | 'route' | 'hseq' | 'costs'>('general');

  // Formulario limpio (cero valores preescritos)
  const [formType, setFormType] = useState<'interna' | 'externa'>('interna');
  const [formProjectKey, setFormProjectKey] = useState('');
  const [formResponsibleId, setFormResponsibleId] = useState('');
  const [formSupervisorId, setFormSupervisorId] = useState('');
  const [formScope, setFormScope] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formPriority, setFormPriority] = useState<'baja' | 'media' | 'alta' | 'critica'>('media');
  const [formBom, setFormBom] = useState<WorkOrderBomItem[]>([]);
  const [formTasks, setFormTasks] = useState<WorkOrderRouteTask[]>([]);
  const [newBomProductId, setNewBomProductId] = useState('');
  const [newBomQty, setNewBomQty] = useState<number>(0);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskHours, setNewTaskHours] = useState<number>(0);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const u1 = subscribeGranularCollection<WorkOrderRecord>(
      COLECCIONES_V3.ordenesTrabajo,
      (rows) => setWorkOrders(rows.filter((r) => !r.isDeleted))
    );
    const u2 = subscribeGranularCollection<CostCenterAreaRecord>(
      COLECCIONES_V3.centrosCostos,
      (rows) => setCostCenters(rows.filter((r) => !(r as any).isDeleted))
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  const collaborators = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    (employees || []).forEach((e: any) => {
      if (e?.id && e?.name) map.set(e.id, { id: e.id, name: e.name });
    });
    (users || []).forEach((u: any) => {
      if (u?.id && u?.name && !map.has(u.id)) map.set(u.id, { id: u.id, name: u.name });
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, users]);

  const destinationOptions = useMemo(() => {
    const opts: Array<{ id: string; name: string; code: string; projectId?: string }> = [];
    projects.forEach((p) => {
      opts.push({ id: p.id, name: `${p.code} — ${p.name}`, code: p.code, projectId: p.id });
    });
    costCenters.forEach((cc) => {
      if (!opts.some((o) => o.code === cc.code)) {
        opts.push({ id: cc.code, name: `${cc.code} — ${cc.name}`, code: cc.code, projectId: cc.linkedProjectId });
      }
    });
    return opts;
  }, [projects, costCenters]);

  const filtered = useMemo(() => {
    return workOrders.filter((ot) => {
      if (projectFilter !== 'all' && ot.projectCode !== projectFilter) return false;
      if (typeFilter !== 'all' && ot.type !== typeFilter) return false;
      if (statusFilter !== 'all' && ot.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!ot.code.toLowerCase().includes(q) && !ot.scope.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [workOrders, projectFilter, typeFilter, statusFilter, search]);

  const kpis = useMemo(() => {
    const active = workOrders.filter((o) => o.status !== 'cerrada').length;
    const inExec = workOrders.filter((o) => o.status === 'en_ejecucion').length;
    const waitingMat = workOrders.filter((o) => o.status === 'planificada_compras').length;
    const closed = workOrders.filter((o) => o.status === 'cerrada').length;
    return { active, inExec, waitingMat, closed };
  }, [workOrders]);

  const resetForm = () => {
    setFormType('interna');
    setFormProjectKey('');
    setFormResponsibleId('');
    setFormSupervisorId('');
    setFormScope('');
    setFormDueDate('');
    setFormPriority('media');
    setFormBom([]);
    setFormTasks([]);
    setNewBomProductId('');
    setNewBomQty(0);
    setNewTaskTitle('');
    setNewTaskHours(0);
  };

  const handleAddBomItem = () => {
    const prod = products.find((p) => p.id === newBomProductId);
    if (!prod || newBomQty <= 0) {
      notify('warning', 'Datos incompletos', 'Selecciona un artículo del inventario e ingresa una cantidad mayor a 0.');
      return;
    }
    const stock = Number((prod as any).stock ?? (prod as any).quantity ?? 0);
    const unitCost = Number((prod as any).unitCostCOP ?? (prod as any).costCOP ?? (prod as any).priceCOP ?? 0);
    setFormBom((prev) => [
      ...prev,
      {
        productId: prod.id,
        sku: prod.sku || prod.id,
        name: prod.name,
        unit: (prod as any).unit || 'UND',
        requiredQty: newBomQty,
        availableStock: stock,
        unitCostCOP: unitCost,
      },
    ]);
    setNewBomProductId('');
    setNewBomQty(0);
  };

  const handleAddTask = () => {
    if (!newTaskTitle.trim() || newTaskHours <= 0) {
      notify('warning', 'Datos incompletos', 'Ingresa la descripción de la tarea y las horas estimadas.');
      return;
    }
    setFormTasks((prev) => [
      ...prev,
      { id: `task-${Date.now()}`, title: newTaskTitle.trim(), estimatedHours: newTaskHours, completed: false },
    ]);
    setNewTaskTitle('');
    setNewTaskHours(0);
  };

  const handleCreateOt = async () => {
    if (!formProjectKey || !formResponsibleId || !formScope.trim() || !formDueDate) {
      notify('urgent', 'Campos Obligatorios', 'Selecciona Proyecto/Centro de Costos, Responsable Técnico, Alcance y Fecha Límite.');
      return;
    }
    setIsSaving(true);
    try {
      const dest = destinationOptions.find((d) => d.id === formProjectKey || d.code === formProjectKey);
      const resp = collaborators.find((c) => c.id === formResponsibleId);
      const sup = collaborators.find((c) => c.id === formSupervisorId);
      const seq = String(workOrders.length + 1).padStart(3, '0');
      const code = `OT-${new Date().getFullYear()}-${seq}`;
      const hasMissingStock = formBom.some((b) => b.availableStock < b.requiredQty);
      const initialStatus: WorkOrderStatus = hasMissingStock || formType === 'externa' ? 'planificada_compras' : 'borrador';

      const payload: WorkOrderRecord = JSON.parse(
        JSON.stringify({
          id: `ot-${Date.now()}`,
          code,
          type: formType,
          status: initialStatus,
          projectId: dest?.projectId || '',
          projectCode: dest?.code || formProjectKey,
          projectName: dest?.name || formProjectKey,
          responsibleId: formResponsibleId,
          responsibleName: resp?.name || '',
          supervisorId: formSupervisorId || '',
          supervisorName: sup?.name || '',
          scope: formScope.trim(),
          dueDate: formDueDate,
          priority: formPriority,
          bomItems: formBom,
          routeTasks: formTasks,
          hseqChecklistOk: false,
          hseqNotes: '',
          createdAt: new Date().toISOString(),
          createdBy: currentUser?.name || 'Operaciones',
        })
      );

      await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, payload, currentUser?.id || 'sistema', 'CREAR_OT');
      notify('success', 'Orden de Trabajo Creada', `${code} registrada correctamente.`);
      resetForm();
      setIsCreateOpen(false);
    } catch (err: any) {
      notify('urgent', 'Error al guardar OT', err?.message || 'No se pudo guardar la Orden de Trabajo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateOtStatus = async (ot: WorkOrderRecord, nextStatus: WorkOrderStatus) => {
    const updated = JSON.parse(JSON.stringify({ ...ot, status: nextStatus }));
    await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'ACTUALIZAR_ESTADO_OT');
    if (selectedOt?.id === ot.id) setSelectedOt(updated);
    notify('success', 'Estado Actualizado', `${ot.code} ahora está en ${STATUS_META[nextStatus].label}.`);
  };

  const handleGenerateSolped = (ot: WorkOrderRecord) => {
    const missingItems = ot.bomItems
      .filter((b) => b.availableStock < b.requiredQty)
      .map((b) => ({
        productId: b.productId,
        sku: b.sku,
        name: b.name,
        unit: b.unit,
        qty: Math.max(1, b.requiredQty - b.availableStock),
        estimatedPrice: b.unitCostCOP,
      }));
    navigateWithContext('compras', 'create_requisition_from_ot', {
      otId: ot.id,
      otCode: ot.code,
      projectId: ot.projectId,
      projectCode: ot.projectCode,
      missingItems,
    });
  };

  return (
    <div className="space-y-4">
      {/* 4 KPIs Reales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'OTs Activas', value: kpis.active, icon: <Wrench size={15} className="text-sky-400" /> },
          { label: 'En Ejecución', value: kpis.inExec, icon: <Clock size={15} className="text-indigo-400" /> },
          { label: 'En Espera Material / Compras', value: kpis.waitingMat, icon: <AlertTriangle size={15} className="text-amber-400" /> },
          { label: 'Completadas / Cerradas', value: kpis.closed, icon: <CheckCircle2 size={15} className="text-emerald-400" /> },
        ].map((k) => (
          <div key={k.label} className="bg-[#111827] border border-white/[0.08] rounded-2xl p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>{k.label}</span>
              {k.icon}
            </div>
            <div className="text-xl font-black text-white font-mono mt-1">{k.value}</div>
          </div>
        ))}
      </div>

      {/* Barra de Filtros y Vista Dual */}
      <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar # OT o alcance..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200 w-52"
            />
          </div>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200"
          >
            <option value="all">Todos los Destinos</option>
            {destinationOptions.map((d) => (
              <option key={d.id} value={d.code}>{d.code}</option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className="px-2.5 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200"
          >
            <option value="all">Tipo: Todos</option>
            <option value="interna">OT Interna</option>
            <option value="externa">OT Externa / Subcontratación</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-2.5 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200"
          >
            <option value="all">Estado: Todos</option>
            {KANBAN_COLUMNS.map((st) => (
              <option key={st} value={st}>{STATUS_META[st].label}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-white/10 bg-[#0B0F19] p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer ${viewMode === 'table' ? 'bg-sky-600 text-white' : 'text-slate-400'}`}
            >
              <Table2 size={13} /> Tabla Operativa
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer ${viewMode === 'kanban' ? 'bg-sky-600 text-white' : 'text-slate-400'}`}
            >
              <Columns3 size={13} /> Tablero Kanban
            </button>
          </div>
          <button
            type="button"
            onClick={() => { resetForm(); setIsCreateOpen(true); }}
            className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} /> Nueva Orden de Trabajo
          </button>
        </div>
      </div>

      {/* Vista Dual */}
      {viewMode === 'table' ? (
        <div className="bg-[#111827] border border-white/[0.08] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="bg-[#0B1E38] text-white text-[10px] uppercase tracking-wider">
                  <th className="px-3 py-2.5"># OT</th>
                  <th className="px-3 py-2.5">Tipo</th>
                  <th className="px-3 py-2.5">Proyecto / Centro Costos</th>
                  <th className="px-3 py-2.5">Alcance Técnico</th>
                  <th className="px-3 py-2.5">Responsable</th>
                  <th className="px-3 py-2.5 text-center">BOM</th>
                  <th className="px-3 py-2.5">Fecha Límite</th>
                  <th className="px-3 py-2.5 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-400">
                      No hay Órdenes de Trabajo registradas. Haz clic en <strong>"Nueva Orden de Trabajo"</strong> para crear una.
                    </td>
                  </tr>
                ) : (
                  filtered.map((ot) => {
                    const missingCount = ot.bomItems.filter((b) => b.availableStock < b.requiredQty).length;
                    return (
                      <tr key={ot.id} onClick={() => { setSelectedOt(ot); setDetailTab('general'); }} className="hover:bg-white/[0.03] text-slate-200 cursor-pointer">
                        <td className="px-3 py-2.5 font-mono font-bold text-sky-400">{ot.code}</td>
                        <td className="px-3 py-2.5">{ot.type === 'interna' ? 'Interna' : 'Externa'}</td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">{ot.projectCode}</td>
                        <td className="px-3 py-2.5 max-w-[240px] truncate">{ot.scope}</td>
                        <td className="px-3 py-2.5">{ot.responsibleName}</td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${missingCount > 0 ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                            {missingCount > 0 ? `${missingCount} faltante(s)` : `${ot.bomItems.length} OK`}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-400">{ot.dueDate}</td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_META[ot.status].badge}`}>
                            {STATUS_META[ot.status].label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-3">
          {KANBAN_COLUMNS.map((col) => {
            const colOts = filtered.filter((o) => o.status === col);
            return (
              <div key={col} className="bg-[#111827] border border-white/[0.08] rounded-2xl p-3 space-y-2.5 min-h-[260px]">
                <div className="flex items-center justify-between text-[11px] font-bold text-white border-b border-white/[0.06] pb-2">
                  <span className="truncate">{STATUS_META[col].label}</span>
                  <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[10px]">{colOts.length}</span>
                </div>
                {colOts.map((ot) => (
                  <div
                    key={ot.id}
                    onClick={() => { setSelectedOt(ot); setDetailTab('general'); }}
                    className="p-2.5 rounded-xl bg-[#0B0F19] border border-white/10 hover:border-sky-400/50 cursor-pointer space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold text-sky-400">{ot.code}</span>
                      <span className="text-[10px] text-slate-400 font-mono">{ot.projectCode}</span>
                    </div>
                    <div className="text-xs text-slate-200 line-clamp-2">{ot.scope}</div>
                    <div className="text-[10px] text-slate-400">{ot.responsibleName}</div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Creación Nueva OT */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-4xl max-h-[92vh] bg-[#161920] border border-white/10 rounded-2xl flex flex-col overflow-hidden text-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] flex items-center justify-between shrink-0">
              <h3 className="font-bold text-sm text-white">Nueva Orden de Trabajo (OT)</h3>
              <button type="button" onClick={() => setIsCreateOpen(false)} className="text-slate-300 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Tipo de OT *</label>
                  <select value={formType} onChange={(e) => setFormType(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10">
                    <option value="interna">OT Interna (Taller / Campo)</option>
                    <option value="externa">OT Externa / Subcontratación</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Proyecto / Centro de Costos *</label>
                  <CreatableSelect
                    options={destinationOptions.map((d) => ({ id: d.id, name: d.name, code: d.code }))}
                    value={formProjectKey}
                    onChange={(val) => setFormProjectKey(val)}
                    placeholder="Seleccionar proyecto o centro de costos..."
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Responsable Técnico *</label>
                  <CreatableSelect
                    options={collaborators.map((c) => ({ id: c.id, name: c.name }))}
                    value={formResponsibleId}
                    onChange={(val) => setFormResponsibleId(val)}
                    placeholder="Seleccionar colaborador..."
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Supervisor</label>
                  <CreatableSelect
                    options={collaborators.map((c) => ({ id: c.id, name: c.name }))}
                    value={formSupervisorId}
                    onChange={(val) => setFormSupervisorId(val)}
                    placeholder="Seleccionar supervisor..."
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Fecha Límite *</label>
                  <input type="date" value={formDueDate} onChange={(e) => setFormDueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Prioridad</label>
                  <select value={formPriority} onChange={(e) => setFormPriority(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10">
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                    <option value="critica">Crítica</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Alcance Técnico *</label>
                <textarea rows={2} value={formScope} onChange={(e) => setFormScope(e.target.value)} placeholder="Describe el trabajo técnico a ejecutar..." className="w-full p-2.5 rounded-xl bg-[#0B0F19] border border-white/10" />
              </div>

              {/* BOM */}
              <div className="p-3.5 rounded-xl bg-[#0B0F19] border border-white/10 space-y-2.5">
                <div className="font-bold text-white">Lista de Materiales (BOM)</div>
                <div className="flex flex-wrap gap-2">
                  <div className="flex-1 min-w-[220px]">
                    <CreatableSelect
                      options={products.map((p) => ({ id: p.id, name: `${p.sku || p.id} — ${p.name}`, code: p.sku }))}
                      value={newBomProductId}
                      onChange={(val) => setNewBomProductId(val)}
                      placeholder="Buscar artículo en inventario..."
                    />
                  </div>
                  <input type="number" min={0} value={newBomQty || ''} onChange={(e) => setNewBomQty(Number(e.target.value) || 0)} placeholder="0" className="w-24 px-2.5 py-1.5 rounded-xl bg-[#161920] border border-white/10 text-right font-mono" />
                  <button type="button" onClick={handleAddBomItem} className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer">+ Agregar</button>
                </div>
                {formBom.length > 0 && (
                  <div className="space-y-1">
                    {formBom.map((b, i) => {
                      const ok = b.availableStock >= b.requiredQty;
                      return (
                        <div key={i} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#161920] border border-white/5">
                          <span className="truncate">{b.sku} — {b.name} ({b.requiredQty} {b.unit})</span>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                              {ok ? `En Stock (${b.availableStock})` : `Sin Stock / Requiere SOLPED (${b.availableStock})`}
                            </span>
                            <button type="button" onClick={() => setFormBom((prev) => prev.filter((_, idx) => idx !== i))} className="text-rose-400 cursor-pointer"><Trash2 size={13} /></button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Ruta de Operaciones */}
              <div className="p-3.5 rounded-xl bg-[#0B0F19] border border-white/10 space-y-2.5">
                <div className="font-bold text-white">Ruta de Operaciones</div>
                <div className="flex flex-wrap gap-2">
                  <input type="text" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Tarea / Operación..." className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-[#161920] border border-white/10" />
                  <input type="number" min={0} value={newTaskHours || ''} onChange={(e) => setNewTaskHours(Number(e.target.value) || 0)} placeholder="Horas" className="w-24 px-2.5 py-1.5 rounded-xl bg-[#161920] border border-white/10 text-right font-mono" />
                  <button type="button" onClick={handleAddTask} className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer">+ Tarea</button>
                </div>
                {formTasks.map((t, i) => (
                  <div key={t.id} className="flex items-center justify-between p-2 rounded-lg bg-[#161920]">
                    <span>{i + 1}. {t.title} ({t.estimatedHours} h)</span>
                    <button type="button" onClick={() => setFormTasks((prev) => prev.filter((x) => x.id !== t.id))} className="text-rose-400 cursor-pointer"><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-5 py-3 bg-[#0B0F19] border-t border-white/10 flex justify-end gap-2 shrink-0">
              <button type="button" onClick={() => setIsCreateOpen(false)} className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">Cancelar</button>
              <button type="button" disabled={isSaving} onClick={handleCreateOt} className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                {isSaving ? 'Guardando...' : 'Crear Orden de Trabajo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detalle 360° de OT */}
      {selectedOt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-4xl max-h-[92vh] bg-[#161920] border border-white/10 rounded-2xl flex flex-col overflow-hidden text-slate-200">
            <div className="px-5 py-4 bg-[#0B1E38] flex items-center justify-between shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-white">{selectedOt.code}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_META[selectedOt.status].badge}`}>
                    {STATUS_META[selectedOt.status].label}
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-0.5">{selectedOt.projectCode} — {selectedOt.responsibleName}</div>
              </div>
              <button type="button" onClick={() => setSelectedOt(null)} className="text-slate-300 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>

            <div className="flex gap-1 px-5 pt-3 border-b border-white/10 text-xs font-bold overflow-x-auto shrink-0">
              {[
                { id: 'general', label: 'General' },
                { id: 'bom', label: 'Materiales (BOM & SOLPED)' },
                { id: 'route', label: 'Ruta & Tiempos' },
                { id: 'hseq', label: 'Calidad & HSEQ' },
                { id: 'costs', label: 'Costos en Vivo' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id as any)}
                  className={`px-3 py-2 border-b-2 cursor-pointer ${detailTab === t.id ? 'border-sky-400 text-sky-400' : 'border-transparent text-slate-400'}`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 text-xs space-y-4">
              {detailTab === 'general' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-[#0B0F19]"><strong>Tipo:</strong> {selectedOt.type === 'interna' ? 'OT Interna' : 'OT Externa'}</div>
                    <div className="p-3 rounded-xl bg-[#0B0F19]"><strong>Fecha Límite:</strong> {selectedOt.dueDate}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0B0F19]"><strong>Alcance Técnico:</strong><p className="mt-1 text-slate-300">{selectedOt.scope}</p></div>
                  <div>
                    <label className="block font-bold mb-1">Cambiar Estado Operativo:</label>
                    <select value={selectedOt.status} onChange={(e) => handleUpdateOtStatus(selectedOt, e.target.value as WorkOrderStatus)} className="px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10">
                      {KANBAN_COLUMNS.map((st) => (
                        <option key={st} value={st}>{STATUS_META[st].label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {detailTab === 'bom' && (
                <div className="space-y-3">
                  {selectedOt.bomItems.length === 0 ? (
                    <div className="text-slate-400">Sin materiales registrados en el BOM.</div>
                  ) : (
                    selectedOt.bomItems.map((b, i) => {
                      const ok = b.availableStock >= b.requiredQty;
                      return (
                        <div key={i} className="flex items-center justify-between p-2.5 rounded-xl bg-[#0B0F19]">
                          <span>{b.sku} — {b.name} ({b.requiredQty} {b.unit})</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                            {ok ? `En Stock (${b.availableStock})` : `Faltan ${b.requiredQty - b.availableStock}`}
                          </span>
                        </div>
                      );
                    })
                  )}
                  {(selectedOt.bomItems.some((b) => b.availableStock < b.requiredQty) || selectedOt.type === 'externa') && (
                    <button
                      type="button"
                      onClick={() => handleGenerateSolped(selectedOt)}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingCart size={14} /> Generar SOLPED por Faltantes
                    </button>
                  )}
                </div>
              )}

              {detailTab === 'route' && (
                <div className="space-y-2">
                  {selectedOt.routeTasks.length === 0 ? (
                    <div className="text-slate-400">Sin tareas en la ruta de operaciones.</div>
                  ) : (
                    selectedOt.routeTasks.map((t, i) => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-[#0B0F19] flex justify-between">
                        <span>{i + 1}. {t.title}</span>
                        <span className="font-mono text-sky-300">{t.estimatedHours} h</span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'hseq' && (
                <div className="p-4 rounded-xl bg-[#0B0F19] space-y-2">
                  <div className="flex items-center gap-2 font-bold text-white"><ShieldCheck size={15} className="text-emerald-400" /> Control de Calidad & HSEQ</div>
                  <p className="text-slate-400">Estado checklist: {selectedOt.hseqChecklistOk ? 'Aprobado' : 'Pendiente de verificación'}</p>
                </div>
              )}

              {detailTab === 'costs' && (
                <div className="p-4 rounded-xl bg-[#0B0F19] space-y-2">
                  <div className="flex items-center gap-2 font-bold text-white"><DollarSign size={15} className="text-sky-400" /> Costo Estimado BOM</div>
                  <div className="text-lg font-black font-mono text-white">
                    {formatCOP(selectedOt.bomItems.reduce((acc, b) => acc + b.requiredQty * b.unitCostCOP, 0))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
