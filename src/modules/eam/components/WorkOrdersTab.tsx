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
  Copy,
  Printer,
  Eye,
  Upload,
} from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { subscribeGranularCollection, saveGranularRecord, uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { isSupplierHomologated } from '../../../core/services/complianceGateService';
import { formatCOP } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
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
  usedQty?: number;
  availableStock: number;
  unitCostCOP: number;
  requireMillTest?: boolean;
  millTestUrl?: string;
}

export interface WorkOrderRouteTask {
  id: string;
  title: string;
  estimatedHours: number;
  actualHours?: number;
  normalHours?: number;
  extraHours?: number;
  nightHours?: number;
  holidayHours?: number;
  completed: boolean;
  isOutsourced?: boolean;
  supplierName?: string;
  workerId?: string;
  workerName?: string;
  subcontractCostCOP?: number;
}

const HSEQ_PERMITS = [
  'Trabajo en Alturas',
  'Trabajo en Caliente',
  'Izaje de Cargas',
  'Espacios Confinados',
  'Bloqueo y Etiquetado LOTO',
];

export interface WorkOrderRecord {
  id: string;
  code: string;
  type: 'interna' | 'externa';
  status: WorkOrderStatus;
  destType?: 'proyecto' | 'activo' | 'cable' | 'metrologia' | 'flota';
  destRefId?: string;
  destRefLabel?: string;
  meterReading?: number;
  projectId?: string;
  projectCode: string;
  projectName: string;
  responsibleId: string;
  responsibleName: string;
  supervisorId?: string;
  supervisorName?: string;
  scope: string;
  dueDate: string;
  priority: 'baja' | 'normal' | 'alta' | 'critica';
  machineStopped?: boolean;
  stopReason?: string;
  actualStartAt?: string;
  actualEndAt?: string;
  workPerformedNotes?: string;
  closedBy?: string;
  closedAt?: string;
  bomItems: WorkOrderBomItem[];
  routeTasks: WorkOrderRouteTask[];
  hseqChecks?: { ats: boolean; permiso: boolean; epp: boolean };
  requiredHseqPermits?: string[];
  engineeringDocUrl?: string;
  engineeringDocVersion?: string;
  linkedSolpedCode?: string;
  auditLog?: Array<{ at: string; by: string; action: string }>;
  solpedRequested?: boolean;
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

export interface WorkOrderPrefill {
  destType: 'activo' | 'cable' | 'metrologia' | 'flota';
  destRefId: string;
  projectId?: string;
  scope?: string;
  meterReading?: number;
}

export const WorkOrdersTab: React.FC<{ prefillOt?: WorkOrderPrefill | null; onClearPrefill?: () => void }> = ({
  prefillOt,
  onClearPrefill,
}) => {
  const { projects, products, employees, users, partners, currentUser, notify, navigateWithContext } = useErp();
  const [workOrders, setWorkOrders] = useState<WorkOrderRecord[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterAreaRecord[]>([]);
  const [stcAssets, setStcAssets] = useState<any[]>([]);
  const [cableInspections, setCableInspections] = useState<any[]>([]);
  const [metrologyItems, setMetrologyItems] = useState<any[]>([]);
  const [fleetVehicles, setFleetVehicles] = useState<any[]>([]);
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'interna' | 'externa'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkOrderStatus>('all');
  const [onlyRiskFilter, setOnlyRiskFilter] = useState(false);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedOt, setSelectedOt] = useState<WorkOrderRecord | null>(null);
  const [detailTab, setDetailTab] = useState<'general' | 'bom' | 'route' | 'hseq' | 'costs'>('general');
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [deleteTargetOt, setDeleteTargetOt] = useState<WorkOrderRecord | null>(null);

  const handleRequestDeleteOt = (ot: WorkOrderRecord) => {
    if (ot.status === 'cerrada') {
      notify('urgent', 'Eliminación Bloqueada', `La OT ${ot.code} está cerrada y no puede eliminarse.`);
      return;
    }
    if (ot.bomItems.some((b) => (b.usedQty || 0) > 0)) {
      notify('urgent', 'Eliminación Bloqueada', `La OT ${ot.code} ya tiene materiales despachados/consumidos en el BOM.`);
      return;
    }
    setDeleteTargetOt(ot);
  };

  const handleConfirmDeleteOt = async () => {
    if (!deleteTargetOt) return;
    const updated = JSON.parse(JSON.stringify({
      ...deleteTargetOt,
      isDeleted: true,
      deletedAt: new Date().toISOString(),
      deletedBy: currentUser?.name || currentUser?.id || 'sistema',
    }));
    await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'ELIMINAR_OT');
    if (selectedOt?.id === deleteTargetOt.id) setSelectedOt(null);
    notify('success', 'OT Eliminada', `La Orden de Trabajo ${deleteTargetOt.code} fue eliminada.`);
    setDeleteTargetOt(null);
  };

  const persistOt = async (updated: WorkOrderRecord, action: string) => {
    setSaveStatus('saving');
    const clean = JSON.parse(JSON.stringify(updated)) as WorkOrderRecord;
    await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, clean, currentUser?.id || 'sistema', action);
    setSelectedOt(clean);
    setSaveStatus('saved');
  };

  const getWorkerHourlyRate = (workerId?: string) => {
    if (!workerId) return 0;
    const emp = employees.find((e) => e.id === workerId || e.userId === workerId);
    const salary = Number((emp as any)?.salary || (emp as any)?.baseSalary || 0);
    return salary > 0 ? (salary * 1.52) / 210 : 0;
  };

  const [formType, setFormType] = useState<'interna' | 'externa'>('interna');
  const [formDestType, setFormDestType] = useState<'proyecto' | 'activo' | 'cable' | 'metrologia' | 'flota'>('proyecto');
  const [formDestRefId, setFormDestRefId] = useState('');
  const [formMeterReading, setFormMeterReading] = useState<number>(0);
  const [formEngDocUrl, setFormEngDocUrl] = useState('');
  const [formEngDocVersion, setFormEngDocVersion] = useState('');
  const [formHseqPermits, setFormHseqPermits] = useState<string[]>([]);
  const [autoGenerateSolped, setAutoGenerateSolped] = useState<boolean>(true);
  const [formProjectKey, setFormProjectKey] = useState('');
  const [formResponsibleId, setFormResponsibleId] = useState('');
  const [formSupervisorId, setFormSupervisorId] = useState('');
  const [formScope, setFormScope] = useState('');
  const [formDueDate, setFormDueDate] = useState('');
  const [formPriority, setFormPriority] = useState<'baja' | 'normal' | 'alta' | 'critica'>('normal');
  const [formMachineStopped, setFormMachineStopped] = useState(false);
  const [formStopReason, setFormStopReason] = useState('');
  const [formBom, setFormBom] = useState<WorkOrderBomItem[]>([]);
  const [formTasks, setFormTasks] = useState<WorkOrderRouteTask[]>([]);
  const [newBomProductId, setNewBomProductId] = useState('');
  const [newBomQty, setNewBomQty] = useState<number>(0);
  const [newBomMillTest, setNewBomMillTest] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskHours, setNewTaskHours] = useState<number>(0);
  const [newTaskOutsourced, setNewTaskOutsourced] = useState(false);
  const [newTaskSupplier, setNewTaskSupplier] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!prefillOt) return;
    resetForm();
    setFormDestType(prefillOt.destType);
    setFormDestRefId(prefillOt.destRefId);
    if (prefillOt.projectId) setFormProjectKey(prefillOt.projectId);
    if (prefillOt.scope) setFormScope(prefillOt.scope);
    if (prefillOt.meterReading) setFormMeterReading(prefillOt.meterReading);
    setIsCreateOpen(true);
    onClearPrefill?.();
  }, [prefillOt]);

  useEffect(() => {
    const u1 = subscribeGranularCollection<WorkOrderRecord>(COLECCIONES_V3.ordenesTrabajo, (rows) => setWorkOrders(rows.filter((r) => !r.isDeleted)));
    const u2 = subscribeGranularCollection<CostCenterAreaRecord>(COLECCIONES_V3.centrosCostos, (rows) => setCostCenters(rows.filter((r) => !(r as any).isDeleted)));
    const u3 = subscribeGranularCollection<any>('stc_assets', (rows) => setStcAssets(rows.filter((r) => !r.isDeleted)));
    const u4 = subscribeGranularCollection<any>('metrology_calibrations', (rows) => setMetrologyItems(rows.filter((r) => !r.isDeleted)));
    const u5 = subscribeGranularCollection<any>('fleet_vehicles', (rows) => setFleetVehicles(rows.filter((r) => !r.isDeleted)));
    const u6 = subscribeGranularCollection<any>('cable_inspections', (rows) => setCableInspections(rows.filter((r) => !r.isDeleted)));
    return () => { u1(); u2(); u3(); u4(); u5(); u6(); };
  }, []);

  const collaborators = useMemo(() => {
    const map = new Map<string, { id: string; name: string }>();
    (employees || []).forEach((e: any) => { if (e?.id && e?.name) map.set(e.id, { id: e.id, name: e.name }); });
    (users || []).forEach((u: any) => { if (u?.id && u?.name && !map.has(u.id)) map.set(u.id, { id: u.id, name: u.name }); });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [employees, users]);

  const homologatedSuppliers = useMemo(
    () => (partners || []).filter((p) => (p as any).active !== false && isSupplierHomologated(p)),
    [partners]
  );

  const destinationOptions = useMemo(() => {
    const opts: Array<{ id: string; name: string; code: string; projectId?: string }> = [];
    projects.forEach((p) => opts.push({ id: p.id, name: `${p.code} — ${p.name}`, code: p.code, projectId: p.id }));
    costCenters.forEach((cc) => {
      if (!opts.some((o) => o.code === cc.code)) opts.push({ id: cc.code, name: `${cc.code} — ${cc.name}`, code: cc.code, projectId: cc.linkedProjectId });
    });
    return opts;
  }, [projects, costCenters]);

  const polymorphicOptions = useMemo(() => {
    if (formDestType === 'activo') return stcAssets.map((a) => ({ id: a.id, name: a.hierarchyPath || a.name || a.id }));
    if (formDestType === 'cable') return cableInspections.map((c) => ({ id: c.id, name: `${c.cableName || c.lineName || c.id} (${c.inspectionDate || ''})` }));
    if (formDestType === 'metrologia') return metrologyItems.map((m) => ({ id: m.id, name: `${m.equipmentName || m.name || m.id} (${m.serialNumber || 'S/N'})` }));
    if (formDestType === 'flota') return fleetVehicles.map((v) => ({ id: v.id, name: `${v.plate || v.code || v.id} — ${v.brand || ''} ${v.model || ''}`.trim() }));
    return [];
  }, [formDestType, stcAssets, cableInspections, metrologyItems, fleetVehicles]);

  const todayIso = new Date().toISOString().split('T')[0];
  const in48hIso = new Date(Date.now() + 48 * 3600 * 1000).toISOString().split('T')[0];

  const metrologyExpired = useMemo(() => {
    if (formDestType !== 'metrologia' || !formDestRefId) return false;
    const m = metrologyItems.find((x) => x.id === formDestRefId);
    if (!m) return false;
    return m.status === 'vencida' || (Boolean(m.nextCalibrationDate) && m.nextCalibrationDate < todayIso);
  }, [formDestType, formDestRefId, metrologyItems, todayIso]);

  const isSlaRisk = (ot: WorkOrderRecord) =>
    ot.status !== 'cerrada' && Boolean(ot.dueDate) && ot.dueDate <= in48hIso;

  const filtered = useMemo(() => {
    return workOrders.filter((ot) => {
      if (projectFilter !== 'all' && ot.projectCode !== projectFilter) return false;
      if (typeFilter !== 'all' && ot.type !== typeFilter) return false;
      if (statusFilter !== 'all' && ot.status !== statusFilter) return false;
      if (onlyRiskFilter && !isSlaRisk(ot)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!ot.code.toLowerCase().includes(q) && !ot.scope.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [workOrders, projectFilter, typeFilter, statusFilter, onlyRiskFilter, search]);

  const kpis = useMemo(() => {
    const active = workOrders.filter((o) => o.status !== 'cerrada').length;
    const inExec = workOrders.filter((o) => o.status === 'en_ejecucion').length;
    const waitingMat = workOrders.filter((o) => o.status === 'planificada_compras').length;
    const closed = workOrders.filter((o) => o.status === 'cerrada').length;
    const atRisk = workOrders.filter(isSlaRisk).length;
    return { active, inExec, waitingMat, closed, atRisk };
  }, [workOrders, in48hIso]);

  const resetForm = () => {
    setFormType('interna');
    setFormDestType('proyecto');
    setFormDestRefId('');
    setFormMeterReading(0);
    setFormEngDocUrl('');
    setFormEngDocVersion('');
    setFormHseqPermits([]);
    setAutoGenerateSolped(true);
    setFormProjectKey('');
    setFormResponsibleId('');
    setFormSupervisorId('');
    setFormScope('');
    setFormDueDate('');
    setFormPriority('normal');
    setFormMachineStopped(false);
    setFormStopReason('');
    setFormBom([]);
    setFormTasks([]);
    setNewBomProductId('');
    setNewBomQty(0);
    setNewBomMillTest(false);
    setNewTaskTitle('');
    setNewTaskHours(0);
    setNewTaskOutsourced(false);
    setNewTaskSupplier('');
  };

  const handleCloneOt = (ot: WorkOrderRecord) => {
    resetForm();
    setFormType(ot.type);
    setFormDestType(ot.destType || 'proyecto');
    setFormDestRefId(ot.destRefId || '');
    setFormProjectKey(ot.projectId || ot.projectCode);
    setFormResponsibleId(ot.responsibleId);
    setFormSupervisorId(ot.supervisorId || '');
    setFormScope(ot.scope);
    setFormPriority(ot.priority || 'normal');
    setFormBom(ot.bomItems.map((b) => ({ ...b })));
    setFormTasks(ot.routeTasks.map((t, i) => ({ ...t, id: `task-${Date.now()}-${i}`, completed: false })));
    setIsCreateOpen(true);
  };

  const handlePrintRouteSheet = (ot: WorkOrderRecord) => {
    const win = window.open('', '_blank');
    if (!win) return;
    const bomHtml = ot.bomItems
      .map((b) => `<tr><td>${b.sku}</td><td>${b.name}</td><td style="text-align:center">${b.requiredQty} ${b.unit}</td><td style="text-align:center">${b.usedQty ?? 0} ${b.unit}</td><td>${b.requireMillTest ? 'Sí (Mill Test / EN 12927)' : 'No'}</td></tr>`)
      .join('');
    const routeHtml = ot.routeTasks
      .map((t, i) => `<tr><td>${i + 1}</td><td>${t.title}</td><td style="text-align:center">${t.estimatedHours} h</td><td style="text-align:center">N:${t.normalHours || 0} / E:${t.extraHours || 0} / Noc:${t.nightHours || 0} / F:${t.holidayHours || 0}</td><td>${t.isOutsourced ? `Tercerizado (${t.supplierName || 'Por definir'})` : 'Interno'}</td></tr>`)
      .join('');
    win.document.write(`<!DOCTYPE html><html><head><title>Hoja de Ruta y Acta ${ot.code}</title>
      <style>@page{margin:12mm;}body{font-family:Arial,sans-serif;color:#111;margin:0;padding:12px;font-size:12px;}.hdr{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:10px;border-bottom:2px solid #0B1E38;padding-bottom:8px;}.qr-box{border:1px solid #0B1E38;border-radius:6px;padding:6px 10px;text-align:right;background:#f8fafc;min-width:150px;}.qr-code{font-family:monospace;font-size:12px;font-weight:bold;color:#0B1E38;}.qr-sub{font-size:9px;color:#475569;margin-top:2px;}h1{font-size:16px;color:#0B1E38;margin:0;}table{width:100%;border-collapse:collapse;margin:10px 0 18px;}th{background:#0B1E38;color:#fff;padding:6px;text-align:left;}td{border:1px solid #cbd5e1;padding:6px;}.sign{margin-top:40px;display:flex;justify-content:space-between;}.sign div{width:30%;border-top:1px solid #111;padding-top:6px;text-align:center;}</style></head><body>
      <div class="hdr">
        <div>
          <h1>INTECKNO S.A.S. — Hoja de Ruta y Acta de Cierre (${ot.code})</h1>
          <p style="margin:4px 0 0;font-size:11px;color:#475569;">Control Operativo &bull; Sistemas de Transporte por Cable &amp; END</p>
        </div>
        <div class="qr-box">
          <div class="qr-code">${ot.code}</div>
          <div class="qr-sub">ID NFC / Escaneo Taller</div>
        </div>
      </div>
      <p><strong>Destino:</strong> ${ot.projectCode} ${ot.destRefLabel ? `| ${ot.destRefLabel}` : ''} | <strong>Responsable:</strong> ${ot.responsibleName} | <strong>Fecha Límite:</strong> ${ot.dueDate}</p>
      <p><strong>Parada de Equipo:</strong> ${ot.machineStopped ? `SÍ (${ot.stopReason || 'Sin causa'})` : 'No'} | <strong>Inicio Real:</strong> ${ot.actualStartAt || 'N/D'} | <strong>Conclusión Real:</strong> ${ot.actualEndAt || 'N/D'}</p>
      <p><strong>Alcance Técnico:</strong> ${ot.scope}</p>
      <h3>Lista de Materiales (BOM — Planificado vs. Utilizado)</h3>
      <table><thead><tr><th>SKU</th><th>Descripción</th><th>Planificado</th><th>Utilizado</th><th>Certificado</th></tr></thead><tbody>${bomHtml || '<tr><td colspan="5">Sin materiales</td></tr>'}</tbody></table>
      <h3>Ruta de Operaciones y Tiempos</h3>
      <table><thead><tr><th>#</th><th>Operación</th><th>Est.</th><th>Horas Reales (N/E/Noc/F)</th><th>Ejecución</th></tr></thead><tbody>${routeHtml || '<tr><td colspan="5">Sin tareas</td></tr>'}</tbody></table>
      <h3>Hallazgos Técnicos / Trabajo Realizado</h3>
      <p>${ot.workPerformedNotes || 'Pendiente de cierre técnico.'}</p>
      <div class="sign"><div>Ejecutante (${ot.responsibleName})</div><div>Supervisor HSEQ (${ot.supervisorName || 'Por asignar'})</div><div>Aprobado por (${ot.closedBy || 'Pendiente'})</div></div>
      <script>window.onload=function(){window.print();};</script></body></html>`);
    win.document.close();
  };

  const handleAddBomItem = () => {
    const prod = products.find((p) => p.id === newBomProductId);
    if (!prod || newBomQty <= 0) {
      notify('warning', 'Datos incompletos', 'Selecciona un artículo del inventario e ingresa una cantidad mayor a 0.');
      return;
    }
    const stock = Math.max(0, Number((prod as any).stock ?? (prod as any).quantity ?? 0) - Number((prod as any).reserved ?? 0));
    const unitCost = Number((prod as any).unitCostCOP ?? (prod as any).costCOP ?? (prod as any).priceCOP ?? 0);
    setFormBom((prev) => [
      ...prev,
      {
        productId: prod.id,
        sku: prod.sku || prod.id,
        name: prod.name,
        unit: (prod as any).unit || 'UND',
        requiredQty: newBomQty,
        usedQty: 0,
        availableStock: stock,
        unitCostCOP: unitCost,
        requireMillTest: newBomMillTest,
      },
    ]);
    setNewBomProductId('');
    setNewBomQty(0);
    setNewBomMillTest(false);
  };

  const handleAddTask = () => {
    if (!newTaskTitle.trim() || newTaskHours <= 0) {
      notify('warning', 'Datos incompletos', 'Ingresa la descripción de la tarea y las horas estimadas.');
      return;
    }
    setFormTasks((prev) => [
      ...prev,
      {
        id: `task-${Date.now()}`,
        title: newTaskTitle.trim(),
        estimatedHours: newTaskHours,
        completed: false,
        isOutsourced: newTaskOutsourced,
        supplierName: newTaskOutsourced ? newTaskSupplier : undefined,
      },
    ]);
    setNewTaskTitle('');
    setNewTaskHours(0);
    setNewTaskOutsourced(false);
    setNewTaskSupplier('');
  };

  const handleCreateOt = async () => {
    if (!formProjectKey || !formResponsibleId || !formScope.trim() || !formDueDate) {
      notify('urgent', 'Campos Obligatorios', 'Selecciona Proyecto/Centro de Costos, Responsable Técnico, Alcance y Fecha Límite.');
      return;
    }
    setIsSaving(true);
    try {
      const dest = destinationOptions.find((d) => d.id === formProjectKey || d.code === formProjectKey);
      const poly = polymorphicOptions.find((p) => p.id === formDestRefId);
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
          destType: formDestType,
          destRefId: formDestRefId || '',
          destRefLabel: poly?.name || '',
          meterReading: formMeterReading || 0,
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
          machineStopped: formMachineStopped,
          stopReason: formMachineStopped ? formStopReason.trim() : '',
          bomItems: formBom,
          routeTasks: formTasks,
          hseqChecks: { ats: false, permiso: false, epp: false },
          requiredHseqPermits: formHseqPermits,
          engineeringDocUrl: formEngDocUrl,
          engineeringDocVersion: formEngDocVersion.trim(),
          auditLog: [{ at: new Date().toISOString(), by: currentUser?.name || 'Operaciones', action: `Creación de OT (${STATUS_META[initialStatus].label})` }],
          solpedRequested: autoGenerateSolped && hasMissingStock,
          ...(autoGenerateSolped && hasMissingStock ? { linkedSolpedCode: `SOLPED-${code}` } : {}),
          createdAt: new Date().toISOString(),
          createdBy: currentUser?.name || 'Operaciones',
        })
      );

      await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, payload, currentUser?.id || 'sistema', 'CREAR_OT');
      notify('success', 'Orden de Trabajo Creada', `${code} registrada correctamente.`);
      const shouldAutoSolped = autoGenerateSolped && hasMissingStock;
      resetForm();
      setIsCreateOpen(false);
      if (shouldAutoSolped) {
        handleGenerateSolped(payload);
      }
    } catch (err: any) {
      notify('urgent', 'Error al guardar OT', err?.message || 'No se pudo guardar la Orden de Trabajo.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateOtStatus = async (ot: WorkOrderRecord, nextStatus: WorkOrderStatus) => {
    if (nextStatus === 'en_ejecucion') {
      const h = ot.hseqChecks || { ats: false, permiso: false, epp: false };
      if (!h.ats || !h.permiso || !h.epp) {
        notify('urgent', 'Candado HSEQ Activo', 'Debes verificar ATS, Permiso de Trabajo y EPP en la pestaña Calidad & HSEQ antes de iniciar ejecución.');
        setDetailTab('hseq');
        return;
      }
    }
    if (nextStatus === 'cerrada') {
      const missingCert = ot.bomItems.some((b) => b.requireMillTest && !b.millTestUrl);
      if (missingCert) {
        notify('urgent', 'Candado de Calidad Activo', 'Adjunta el Certificado Mill Test / EN 12927 en los ítems requeridos antes de cerrar la OT.');
        setDetailTab('bom');
        return;
      }
      if (!ot.workPerformedNotes?.trim()) {
        notify('urgent', 'Hallazgos Requeridos', 'Documenta la Descripción del Trabajo Realizado / Hallazgos Técnicos en Cierre Técnico y Costos antes de cerrar la OT.');
        setDetailTab('costs');
        return;
      }
    }
    const prevLog = ot.auditLog || [];
    const updated = JSON.parse(JSON.stringify({
      ...ot,
      status: nextStatus,
      ...(nextStatus === 'cerrada' ? { closedBy: currentUser?.name || 'Operaciones', closedAt: new Date().toISOString() } : {}),
      auditLog: [...prevLog, { at: new Date().toISOString(), by: currentUser?.name || 'Operaciones', action: `Cambio de estado a ${STATUS_META[nextStatus].label}` }],
    }));
    await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'ACTUALIZAR_ESTADO_OT');
    if (selectedOt?.id === ot.id) setSelectedOt(updated);
    notify('success', 'Estado Actualizado', `${ot.code} ahora está en ${STATUS_META[nextStatus].label}.`);
  };

  const handleToggleHseqCheck = async (ot: WorkOrderRecord, key: 'ats' | 'permiso' | 'epp') => {
    const cur = ot.hseqChecks || { ats: false, permiso: false, epp: false };
    const updated = JSON.parse(JSON.stringify({ ...ot, hseqChecks: { ...cur, [key]: !cur[key] } }));
    await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'HSEQ_OT');
    setSelectedOt(updated);
  };

  const handleGenerateSolped = async (ot: WorkOrderRecord) => {
    if (!ot.linkedSolpedCode) {
      await persistOt({ ...ot, linkedSolpedCode: `SOLPED-${ot.code}`, solpedRequested: true }, 'VINCULAR_SOLPED_OT');
    }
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
      {/* 5 KPIs Clicables */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'OTs Activas', value: kpis.active, icon: <Wrench size={15} className="text-sky-400" />, active: statusFilter === 'all' && !onlyRiskFilter, onClick: () => { setStatusFilter('all'); setOnlyRiskFilter(false); } },
          { label: 'En Ejecución', value: kpis.inExec, icon: <Clock size={15} className="text-indigo-400" />, active: statusFilter === 'en_ejecucion' && !onlyRiskFilter, onClick: () => { setOnlyRiskFilter(false); setStatusFilter(statusFilter === 'en_ejecucion' ? 'all' : 'en_ejecucion'); } },
          { label: 'En Espera Material / Compras', value: kpis.waitingMat, icon: <AlertTriangle size={15} className="text-amber-400" />, active: statusFilter === 'planificada_compras' && !onlyRiskFilter, onClick: () => { setOnlyRiskFilter(false); setStatusFilter(statusFilter === 'planificada_compras' ? 'all' : 'planificada_compras'); } },
          { label: 'Completadas / Cerradas', value: kpis.closed, icon: <CheckCircle2 size={15} className="text-emerald-400" />, active: statusFilter === 'cerrada' && !onlyRiskFilter, onClick: () => { setOnlyRiskFilter(false); setStatusFilter(statusFilter === 'cerrada' ? 'all' : 'cerrada'); } },
          { label: 'OTs Vencidas / En Riesgo', value: kpis.atRisk, icon: <AlertTriangle size={15} className="text-rose-400" />, active: onlyRiskFilter, onClick: () => { setStatusFilter('all'); setOnlyRiskFilter((v) => !v); } },
        ].map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={k.onClick}
            className={`text-left bg-[#111827] border rounded-2xl p-3.5 cursor-pointer transition-all ${
              k.active ? 'border-sky-400/60 ring-1 ring-sky-400/30' : 'border-white/[0.08] hover:border-white/20'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <span>{k.label}</span>
              {k.icon}
            </div>
            <div className="text-xl font-black text-white font-mono mt-1">{k.value}</div>
          </button>
        ))}
      </div>

      {/* Barra de Filtros y Vista Dual */}
      <div className="bg-[#111827] border border-white/[0.08] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar # OT o alcance..." className="pl-8 pr-3 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200 w-52" />
          </div>
          <select value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} className="px-2.5 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200">
            <option value="all">Todos los Destinos</option>
            {destinationOptions.map((d) => <option key={d.id} value={d.code}>{d.code}</option>)}
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="px-2.5 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200">
            <option value="all">Tipo: Todos</option>
            <option value="interna">OT Interna</option>
            <option value="externa">OT Externa / Subcontratación</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="px-2.5 py-1.5 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200">
            <option value="all">Estado: Todos</option>
            {KANBAN_COLUMNS.map((st) => <option key={st} value={st}>{STATUS_META[st].label}</option>)}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-white/10 bg-[#0B0F19] p-0.5 text-xs font-bold">
            <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer ${viewMode === 'table' ? 'bg-sky-600 text-white' : 'text-slate-400'}`}>
              <Table2 size={13} /> Tabla Operativa
            </button>
            <button type="button" onClick={() => setViewMode('kanban')} className={`px-2.5 py-1 rounded-lg flex items-center gap-1 cursor-pointer ${viewMode === 'kanban' ? 'bg-sky-600 text-white' : 'text-slate-400'}`}>
              <Columns3 size={13} /> Tablero Kanban
            </button>
          </div>
          <button type="button" onClick={() => { resetForm(); setIsCreateOpen(true); }} className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">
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
                  <th className="px-3 py-2.5">Activo / Destino</th>
                  <th className="px-3 py-2.5">Alcance Técnico</th>
                  <th className="px-3 py-2.5">Responsable</th>
                  <th className="px-3 py-2.5 text-center">BOM</th>
                  <th className="px-3 py-2.5 text-center">Avance Dual</th>
                  <th className="px-3 py-2.5">Fecha Límite</th>
                  <th className="px-3 py-2.5 text-center">Estado</th>
                  <th className="px-3 py-2.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                      No hay Órdenes de Trabajo registradas. Haz clic en <strong>"Nueva Orden de Trabajo"</strong> para crear una.
                    </td>
                  </tr>
                ) : (
                  filtered.map((ot) => {
                    const missingCount = ot.bomItems.filter((b) => b.availableStock < b.requiredQty).length;
                    const opPct = ot.routeTasks.length > 0 ? Math.round((ot.routeTasks.filter((t) => t.completed).length / ot.routeTasks.length) * 100) : 0;
                    const bomCost = ot.bomItems.reduce((acc, b) => acc + b.requiredQty * b.unitCostCOP, 0);
                    const cc = costCenters.find((c) => c.code === ot.projectCode);
                    const budPct = cc && Number(cc.monthlyBudget) > 0 ? Math.min(100, Math.round((bomCost / Number(cc.monthlyBudget)) * 100)) : 0;
                    const overdue = ot.status !== 'cerrada' && Boolean(ot.dueDate) && ot.dueDate < todayIso;
                    const nearDue = !overdue && isSlaRisk(ot);
                    return (
                      <tr key={ot.id} onClick={() => { setSelectedOt(ot); setDetailTab('general'); }} className="hover:bg-white/[0.03] text-slate-200 cursor-pointer">
                        <td className="px-3 py-2.5 font-mono font-bold text-sky-400">{ot.code}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-mono text-[11px] font-bold">{ot.projectCode}</div>
                          {ot.destRefLabel && <div className="text-[10px] text-slate-400 truncate max-w-[150px]">{ot.destRefLabel}</div>}
                        </td>
                        <td className="px-3 py-2.5 max-w-[200px] truncate">{ot.scope}</td>
                        <td className="px-3 py-2.5">{ot.responsibleName}</td>
                        <td className="px-3 py-2.5 text-center">
                          {missingCount === 0 ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">100% En Stock</span>
                          ) : ot.status === 'planificada_compras' || ot.solpedRequested ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">En Compras</span>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); handleGenerateSolped(ot); }}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                            >
                              Faltante sin SOLPED
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="w-24 mx-auto space-y-1">
                            <div className="flex justify-between text-[9px] font-mono text-slate-400"><span>Fís {opPct}%</span><span>Ppto {budPct}%</span></div>
                            <div className="w-full h-1.5 bg-[#1E293B] rounded-full overflow-hidden">
                              <div className="h-full bg-[#0EA5E9]" style={{ width: `${opPct}%` }} />
                            </div>
                            <div className="w-full h-1.5 bg-[#1E293B] rounded-full overflow-hidden">
                              <div className={`h-full ${budPct > 100 ? 'bg-rose-500' : budPct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, budPct)}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className={`px-3 py-2.5 font-mono ${overdue ? 'text-rose-400 font-bold' : nearDue ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
                          {ot.dueDate}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_META[ot.status].badge}`}>
                            {STATUS_META[ot.status].label}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button type="button" title="Abrir Detalle 360°" onClick={(e) => { e.stopPropagation(); setSelectedOt(ot); setDetailTab('general'); }} className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer">
                              <Eye size={13} />
                            </button>
                            <button type="button" title="Imprimir Hoja de Ruta" onClick={(e) => { e.stopPropagation(); handlePrintRouteSheet(ot); }} className="p-1 rounded hover:bg-white/10 text-sky-300 cursor-pointer">
                              <Printer size={13} />
                            </button>
                            <button type="button" title="Clonar OT" onClick={(e) => { e.stopPropagation(); handleCloneOt(ot); }} className="p-1 rounded hover:bg-white/10 text-slate-300 cursor-pointer">
                              <Copy size={13} />
                            </button>
                            <button type="button" title="Eliminar OT" onClick={(e) => { e.stopPropagation(); handleRequestDeleteOt(ot); }} className="p-1 rounded hover:bg-rose-500/20 text-rose-400 cursor-pointer">
                              <Trash2 size={13} />
                            </button>
                          </div>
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
                  <div key={ot.id} onClick={() => { setSelectedOt(ot); setDetailTab('general'); }} className="p-2.5 rounded-xl bg-[#0B0F19] border border-white/10 hover:border-sky-400/50 cursor-pointer space-y-1.5">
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
                  <CreatableSelect options={destinationOptions.map((d) => ({ id: d.id, name: d.name, code: d.code }))} value={formProjectKey} onChange={(val) => setFormProjectKey(val)} placeholder="Seleccionar proyecto o centro de costos..." />
                </div>
                <div>
                  <label className="block font-bold mb-1">Tipo de Destino Técnico</label>
                  <select value={formDestType} onChange={(e) => { setFormDestType(e.target.value as any); setFormDestRefId(''); }} className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10">
                    <option value="proyecto">Proyecto General</option>
                    <option value="activo">Activo STC / Cable</option>
                    <option value="cable">Cable EN 12927</option>
                    <option value="metrologia">Equipo de Metrología</option>
                    <option value="flota">Flota Vehicular</option>
                  </select>
                </div>
                {formDestType !== 'proyecto' && (
                  <div>
                    <label className="block font-bold mb-1">Activo / Equipo / Placa *</label>
                    <select
                      value={formDestRefId}
                      onChange={(e) => setFormDestRefId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10 text-slate-200"
                    >
                      <option value="">Seleccionar...</option>
                      {polymorphicOptions.map((o) => (
                        <option key={o.id} value={o.id}>{o.name}</option>
                      ))}
                    </select>
                    {metrologyExpired && (
                      <div className="mt-1 p-2 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[11px] font-bold">
                        Calibración vencida: no se puede emitir OT sobre este equipo hasta recalibrarlo.
                      </div>
                    )}
                  </div>
                )}
                {(formDestType === 'flota' || formDestType === 'activo') && (
                  <div>
                    <label className="block font-bold mb-1">Horómetro / Odómetro actual</label>
                    <input type="number" min={0} value={formMeterReading || ''} onChange={(e) => setFormMeterReading(Number(e.target.value) || 0)} placeholder="0" className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10 font-mono" />
                  </div>
                )}
                <div>
                  <label className="block font-bold mb-1">Responsable Técnico *</label>
                  <CreatableSelect options={collaborators.map((c) => ({ id: c.id, name: c.name }))} value={formResponsibleId} onChange={(val) => setFormResponsibleId(val)} placeholder="Seleccionar colaborador..." />
                </div>
                <div>
                  <label className="block font-bold mb-1">Supervisor</label>
                  <CreatableSelect options={collaborators.map((c) => ({ id: c.id, name: c.name }))} value={formSupervisorId} onChange={(val) => setFormSupervisorId(val)} placeholder="Seleccionar supervisor..." />
                </div>
                <div>
                  <label className="block font-bold mb-1">Fecha Límite *</label>
                  <input type="date" value={formDueDate} onChange={(e) => setFormDueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10" />
                </div>
                <div>
                  <label className="block font-bold mb-1">Prioridad</label>
                  <select value={formPriority} onChange={(e) => setFormPriority(e.target.value as any)} className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10">
                    <option value="baja">Baja</option>
                    <option value="normal">Normal</option>
                    <option value="alta">Alta</option>
                    <option value="critica">Crítica / Parada de Planta</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">¿Máquina / Operación parada?</label>
                  <select value={formMachineStopped ? 'si' : 'no'} onChange={(e) => setFormMachineStopped(e.target.value === 'si')} className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10">
                    <option value="no">No</option>
                    <option value="si">Sí — Equipo / Operación Detenida</option>
                  </select>
                </div>
                {formMachineStopped && (
                  <div className="md:col-span-2">
                    <label className="block font-bold mb-1">Causa / Motivo de Parada</label>
                    <input type="text" value={formStopReason} onChange={(e) => setFormStopReason(e.target.value)} placeholder="Ej. Falla en rodamiento de polea motriz..." className="w-full px-3 py-2 rounded-xl bg-[#0B0F19] border border-white/10" />
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold mb-1">Alcance Técnico *</label>
                <textarea rows={2} value={formScope} onChange={(e) => setFormScope(e.target.value)} placeholder="Describe el trabajo técnico a ejecutar..." className="w-full p-2.5 rounded-xl bg-[#0B0F19] border border-white/10" />
              </div>

              {/* Ingeniería y Permisos HSEQ */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#0B0F19] border border-white/10">
                <div className="space-y-2">
                  <div className="font-bold text-white">Ingeniería (Plano / WPS / Ficha Técnica)</div>
                  <div className="flex items-center gap-2">
                    <label className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 font-bold cursor-pointer flex items-center gap-1.5">
                      <Upload size={13} /> {formEngDocUrl ? 'PDF Adjunto ✓' : 'Subir PDF'}
                      <input
                        type="file"
                        accept="application/pdf,image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (!f) return;
                          const res = await uploadInventoryDocument('ordenes_trabajo', f);
                          if (res?.urlArchivo) {
                            setFormEngDocUrl(res.urlArchivo);
                            notify('success', 'Documento Cargado', f.name);
                          }
                        }}
                      />
                    </label>
                    <input type="text" value={formEngDocVersion} onChange={(e) => setFormEngDocVersion(e.target.value)} placeholder="Versión (ej. Rev. A)" className="flex-1 px-2.5 py-1.5 rounded-xl bg-[#161920] border border-white/10" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="font-bold text-white">Permisos HSEQ Requeridos</div>
                  <div className="flex flex-wrap gap-2">
                    {HSEQ_PERMITS.map((perm) => (
                      <label key={perm} className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formHseqPermits.includes(perm)}
                          onChange={(e) => setFormHseqPermits((prev) => e.target.checked ? [...prev, perm] : prev.filter((x) => x !== perm))}
                        />
                        {perm}
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* BOM */}
              <div className="p-3.5 rounded-xl bg-[#0B0F19] border border-white/10 space-y-2.5">
                <div className="font-bold text-white">Lista de Materiales (BOM)</div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[200px]">
                    <CreatableSelect options={products.map((p) => ({ id: p.id, name: `${p.sku || p.id} — ${p.name}`, code: p.sku }))} value={newBomProductId} onChange={(val) => setNewBomProductId(val)} placeholder="Buscar artículo en inventario..." />
                  </div>
                  <input type="number" min={0} value={newBomQty || ''} onChange={(e) => setNewBomQty(Number(e.target.value) || 0)} placeholder="0" className="w-20 px-2.5 py-1.5 rounded-xl bg-[#161920] border border-white/10 text-right font-mono" />
                  {newBomProductId && (() => {
                    const selProd = products.find((p) => p.id === newBomProductId);
                    const avail = Math.max(0, Number((selProd as any)?.stock ?? (selProd as any)?.quantity ?? 0) - Number((selProd as any)?.reserved ?? 0));
                    const unit = (selProd as any)?.unit || 'und';
                    const req = newBomQty || 1;
                    const ok = avail >= req;
                    return (
                      <span className={`px-2 py-1 rounded-lg text-[10px] font-bold ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                        {unit} • {ok ? `Disponible: ${avail}` : `Faltan ${req - avail}`}
                      </span>
                    );
                  })()}
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={newBomMillTest} onChange={(e) => setNewBomMillTest(e.target.checked)} />
                    Exigir Certificado Mill Test / EN 12927
                  </label>
                  <button type="button" onClick={handleAddBomItem} className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer">+ Agregar</button>
                </div>
                {formBom.map((b, i) => {
                  const ok = b.availableStock >= b.requiredQty;
                  return (
                    <div key={i} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#161920] border border-white/5">
                      <span className="truncate">{b.sku} — {b.name} ({b.requiredQty} {b.unit}) {b.requireMillTest ? '• [Mill Test]' : ''}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                          {ok ? `En Stock (${b.availableStock})` : `Sin Stock / Requiere SOLPED (${b.availableStock})`}
                        </span>
                        <button type="button" onClick={() => setFormBom((prev) => prev.filter((_, idx) => idx !== i))} className="text-rose-400 cursor-pointer"><Trash2 size={13} /></button>
                      </div>
                    </div>
                  );
                })}
                {formBom.some((b) => b.availableStock < b.requiredQty) && (
                  <label className="flex items-center gap-2 pt-1 text-[11px] font-bold text-amber-300 cursor-pointer">
                    <input type="checkbox" checked={autoGenerateSolped} onChange={(e) => setAutoGenerateSolped(e.target.checked)} />
                    Generar SOLPED automática por faltantes al crear OT
                  </label>
                )}
              </div>

              {/* Ruta de Operaciones */}
              <div className="p-3.5 rounded-xl bg-[#0B0F19] border border-white/10 space-y-2.5">
                <div className="font-bold text-white">Ruta de Operaciones</div>
                <div className="flex flex-wrap items-center gap-2">
                  <input type="text" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="Tarea / Operación..." className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-[#161920] border border-white/10" />
                  <input type="number" min={0} value={newTaskHours || ''} onChange={(e) => setNewTaskHours(Number(e.target.value) || 0)} placeholder="Horas" className="w-20 px-2.5 py-1.5 rounded-xl bg-[#161920] border border-white/10 text-right font-mono" />
                  <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={newTaskOutsourced} onChange={(e) => setNewTaskOutsourced(e.target.checked)} />
                    Tercerizado / Subcontrato
                  </label>
                  {newTaskOutsourced && (
                    <select
                      value={newTaskSupplier}
                      onChange={(e) => setNewTaskSupplier(e.target.value)}
                      className="w-52 px-2.5 py-1.5 rounded-xl bg-[#161920] border border-white/10 text-slate-200"
                    >
                      <option value="">Proveedor Homologado *...</option>
                      {homologatedSuppliers.map((s) => (
                        <option key={s.id} value={s.name}>{s.name}</option>
                      ))}
                    </select>
                  )}
                  <button type="button" onClick={handleAddTask} className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer">+ Tarea</button>
                </div>
                {formTasks.map((t, i) => (
                  <div key={t.id} className="flex items-center justify-between p-2 rounded-lg bg-[#161920]">
                    <span>{i + 1}. {t.title} ({t.estimatedHours} h) {t.isOutsourced ? `• Tercerizado: ${t.supplierName || 'Por definir'}` : ''}</span>
                    <button type="button" onClick={() => setFormTasks((prev) => prev.filter((x) => x.id !== t.id))} className="text-rose-400 cursor-pointer"><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            </div>
            <div className="px-5 py-3 bg-[#0B0F19] border-t border-white/10 flex justify-end gap-2 shrink-0">
              <button type="button" onClick={() => setIsCreateOpen(false)} className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">Cancelar</button>
              <button type="button" disabled={isSaving || metrologyExpired} onClick={handleCreateOt} className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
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
                  {saveStatus !== 'idle' && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${saveStatus === 'saving' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>
                      {saveStatus === 'saving' ? 'Guardando...' : 'Guardado en Firestore ✓'}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-300 mt-0.5">{selectedOt.projectCode} {selectedOt.destRefLabel ? `• ${selectedOt.destRefLabel}` : ''} — {selectedOt.responsibleName}</div>
              </div>
              <button type="button" onClick={() => setSelectedOt(null)} className="text-slate-300 hover:text-white cursor-pointer"><X size={18} /></button>
            </div>

            <div className="flex gap-1 px-5 pt-3 border-b border-white/10 text-xs font-bold overflow-x-auto shrink-0">
              {[
                { id: 'general', label: 'General' },
                { id: 'bom', label: 'BOM, Bodega y Certificados' },
                { id: 'hseq', label: 'Ejecución y HSEQ' },
                { id: 'costs', label: 'Cierre Técnico y Costos' },
                { id: 'route', label: 'Hoja de Ruta y Auditoría' },
              ].map((t) => (
                <button key={t.id} type="button" onClick={() => setDetailTab(t.id as any)} className={`px-3 py-2 border-b-2 cursor-pointer ${detailTab === t.id ? 'border-sky-400 text-sky-400' : 'border-transparent text-slate-400'}`}>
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
                      {KANBAN_COLUMNS.map((st) => <option key={st} value={st}>{STATUS_META[st].label}</option>)}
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
                        <div key={i} className="p-2.5 rounded-xl bg-[#0B0F19] space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span>{b.sku} — {b.name} (Plan: {b.requiredQty} {b.unit}) {b.requireMillTest ? '• [Requiere Mill Test]' : ''}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] text-slate-400">Usado:</span>
                              <input
                                type="number"
                                min={0}
                                disabled={selectedOt.status === 'cerrada'}
                                value={b.usedQty ?? ''}
                                placeholder="0"
                                onChange={async (e) => {
                                  const used = Number(e.target.value) || 0;
                                  const nextBom = selectedOt.bomItems.map((it, idx) => idx === i ? { ...it, usedQty: used } : it);
                                  await persistOt({ ...selectedOt, bomItems: nextBom }, 'USO_BOM_OT');
                                }}
                                className="w-16 px-2 py-0.5 rounded bg-[#161920] border border-white/10 text-right font-mono disabled:opacity-50"
                              />
                              {selectedOt.status !== 'cerrada' && b.availableStock > 0 && (b.usedQty || 0) < b.requiredQty && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const dispatchQty = Math.min(b.availableStock, b.requiredQty - (b.usedQty || 0));
                                    const nextBom = selectedOt.bomItems.map((it, idx) => idx === i ? { ...it, usedQty: (it.usedQty || 0) + dispatchQty } : it);
                                    await persistOt({ ...selectedOt, bomItems: nextBom }, 'DESPACHO_BODEGA_OT');
                                    notify('success', 'Despacho Registrado', `Se despacharon ${dispatchQty} ${b.unit} de ${b.name}.`);
                                  }}
                                  className="px-2 py-0.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  Despachar de Bodega
                                </button>
                              )}
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${ok ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                                {ok ? `En Stock (${b.availableStock})` : `Faltan ${b.requiredQty - b.availableStock}`}
                              </span>
                            </div>
                          </div>
                          {b.requireMillTest && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5 text-[11px]">
                              <label className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 font-bold cursor-pointer">
                                {b.millTestUrl ? 'Reemplazar Certificado PDF' : 'Subir Certificado Mill Test (PDF)'}
                                <input
                                  type="file"
                                  accept="application/pdf"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    e.target.value = '';
                                    if (!file) return;
                                    const res = await uploadInventoryDocument('ordenes_trabajo', file);
                                    if (res?.urlArchivo) {
                                      const nextBom = selectedOt.bomItems.map((it, idx) => idx === i ? { ...it, millTestUrl: res.urlArchivo } : it);
                                      const updated = JSON.parse(JSON.stringify({ ...selectedOt, bomItems: nextBom }));
                                      await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'CERTIFICADO_OT');
                                      setSelectedOt(updated);
                                      notify('success', 'Certificado Adjuntado', `Certificado cargado para ${b.name}.`);
                                    }
                                  }}
                                />
                              </label>
                              {b.millTestUrl ? (
                                <a href={b.millTestUrl} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline font-bold">
                                  ✓ Ver Certificado
                                </a>
                              ) : (
                                <span className="text-amber-300 font-bold">Pendiente para cerrar OT</span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  {selectedOt.linkedSolpedCode ? (
                    <button
                      type="button"
                      onClick={() => navigateWithContext('compras', 'open_requisitions', { otCode: selectedOt.code })}
                      className="px-3 py-1.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/30 font-bold text-xs cursor-pointer hover:bg-sky-500/30"
                    >
                      Vinculada a {selectedOt.linkedSolpedCode} →
                    </button>
                  ) : (selectedOt.bomItems.some((b) => b.availableStock < b.requiredQty) || selectedOt.type === 'externa') && (
                    <button
                      type="button"
                      onClick={async () => {
                        await persistOt({ ...selectedOt, linkedSolpedCode: `SOLPED-${selectedOt.code}` }, 'VINCULAR_SOLPED_OT');
                        handleGenerateSolped(selectedOt);
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingCart size={14} /> Generar SOLPED por Faltantes
                    </button>
                  )}
                </div>
              )}

              {detailTab === 'route' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">Ruta de Operaciones</span>
                    <button type="button" onClick={() => handlePrintRouteSheet(selectedOt)} className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer">
                      <Printer size={12} /> Imprimir Hoja de Ruta
                    </button>
                  </div>
                  {selectedOt.routeTasks.length === 0 ? (
                    <div className="text-slate-400">Sin tareas en la ruta de operaciones.</div>
                  ) : (
                    selectedOt.routeTasks.map((t, i) => (
                      <div key={t.id} className="p-2.5 rounded-xl bg-[#0B0F19] flex justify-between">
                        <span>{i + 1}. {t.title} {t.isOutsourced ? `• Tercerizado (${t.supplierName || 'Por definir'})` : ''}</span>
                        <span className="font-mono text-sky-300">{t.actualHours ?? 0} / {t.estimatedHours} h</span>
                      </div>
                    ))
                  )}
                  <div className="p-3 rounded-xl bg-[#0B0F19] space-y-1.5">
                    <div className="font-bold text-white">Historial de Auditoría</div>
                    {(selectedOt.auditLog || []).length === 0 ? (
                      <div className="text-slate-400">Sin eventos registrados.</div>
                    ) : (
                      (selectedOt.auditLog || []).map((ev, idx) => (
                        <div key={idx} className="text-[11px] text-slate-300 font-mono">
                          {ev.at.slice(0, 16).replace('T', ' ')} — {ev.by}: {ev.action}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {detailTab === 'hseq' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#0B0F19] space-y-3">
                    <div className="flex items-center gap-2 font-bold text-white"><ShieldCheck size={15} className="text-emerald-400" /> Candado HSEQ (Obligatorio para pasar a En Ejecución)</div>
                    {[
                      { key: 'ats' as const, label: 'ATS (Análisis de Trabajo Seguro) diligenciado' },
                      { key: 'permiso' as const, label: 'Permiso de Trabajo aprobado' },
                      { key: 'epp' as const, label: 'EPP y equipos de altura verificados' },
                    ].map((chk) => (
                      <label key={chk.key} className="flex items-center gap-2 cursor-pointer text-slate-200">
                        <input type="checkbox" checked={Boolean(selectedOt.hseqChecks?.[chk.key])} onChange={() => handleToggleHseqCheck(selectedOt, chk.key)} />
                        {chk.label}
                      </label>
                    ))}
                    {Array.isArray(selectedOt.requiredHseqPermits) && selectedOt.requiredHseqPermits.length > 0 && (
                      <div className="pt-2 border-t border-white/10">
                        <div className="text-[11px] font-semibold text-amber-300 mb-1.5">Permisos Especiales Requeridos en esta OT:</div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedOt.requiredHseqPermits.map((perm) => (
                            <span key={perm} className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-200 border border-amber-500/30 text-[11px] font-semibold">
                              {perm}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="p-4 rounded-xl bg-[#0B0F19] space-y-3">
                    <div className="font-bold text-white">Tiempos Reales de Ejecución</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Fecha/Hora Inicio Real</label>
                        <input
                          type="datetime-local"
                          value={selectedOt.actualStartAt || ''}
                          onChange={async (e) => {
                            const updated = JSON.parse(JSON.stringify({ ...selectedOt, actualStartAt: e.target.value }));
                            await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'TIEMPO_OT');
                            setSelectedOt(updated);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#161920] border border-white/10"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Fecha/Hora Conclusión Real</label>
                        <input
                          type="datetime-local"
                          value={selectedOt.actualEndAt || ''}
                          onChange={async (e) => {
                            const updated = JSON.parse(JSON.stringify({ ...selectedOt, actualEndAt: e.target.value }));
                            await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'TIEMPO_OT');
                            setSelectedOt(updated);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-[#161920] border border-white/10"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0B0F19] space-y-2">
                    <div className="font-bold text-white">Registro de Avance y Desglose de Horas (Normal / Extra / Nocturna / Festiva)</div>
                    {selectedOt.routeTasks.map((t, idx) => (
                      <div key={t.id} className="p-2.5 rounded-lg bg-[#161920] space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="flex items-center gap-2 cursor-pointer font-bold">
                            <input
                              type="checkbox"
                              checked={t.completed}
                              onChange={async () => {
                                const nextTasks = selectedOt.routeTasks.map((x, i) => i === idx ? { ...x, completed: !x.completed } : x);
                                const updated = JSON.parse(JSON.stringify({ ...selectedOt, routeTasks: nextTasks }));
                                await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'AVANCE_OT');
                                setSelectedOt(updated);
                              }}
                            />
                            <span>{t.title}</span>
                          </label>
                          <span className="font-mono text-sky-300 text-[11px]">Est: {t.estimatedHours} h</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="text-slate-400">Colaborador:</span>
                          <select
                            disabled={selectedOt.status === 'cerrada'}
                            value={t.workerId || ''}
                            onChange={async (e) => {
                              const wId = e.target.value;
                              const wName = employees.find((em) => em.id === wId || em.userId === wId)?.name || users.find((u) => u.id === wId)?.name || '';
                              const nextTasks = selectedOt.routeTasks.map((x, i) => i === idx ? { ...x, workerId: wId, workerName: wName } : x);
                              await persistOt({ ...selectedOt, routeTasks: nextTasks }, 'COLABORADOR_OT');
                            }}
                            className="px-2 py-1 rounded bg-[#0B0F19] border border-white/10 text-slate-200 disabled:opacity-50"
                          >
                            <option value="">-- Sin asignar --</option>
                            {employees.map((em) => (
                              <option key={em.id} value={em.id}>{em.name}</option>
                            ))}
                          </select>
                          {t.workerId && (
                            <span className="text-[10px] text-slate-400">
                              {getWorkerHourlyRate(t.workerId) > 0 ? `Tarifa: ${formatCOP(Math.round(getWorkerHourlyRate(t.workerId)))}/h` : '$ 0 / Sin salario en RRHH'}
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-[10px]">
                          {(
                            [
                              { k: 'normalHours', lbl: 'Normal' },
                              { k: 'extraHours', lbl: 'Extra' },
                              { k: 'nightHours', lbl: 'Nocturna' },
                              { k: 'holidayHours', lbl: 'Festiva' },
                            ] as const
                          ).map((hf) => (
                            <div key={hf.k}>
                              <span className="text-slate-400 block mb-0.5">{hf.lbl}</span>
                              <input
                                type="number"
                                min={0}
                                value={(t as any)[hf.k] || ''}
                                placeholder="0"
                                onChange={async (e) => {
                                  const v = Number(e.target.value) || 0;
                                  const nextTasks = selectedOt.routeTasks.map((x, i) => {
                                    if (i !== idx) return x;
                                    const updatedTask = { ...x, [hf.k]: v };
                                    updatedTask.actualHours = (updatedTask.normalHours || 0) + (updatedTask.extraHours || 0) + (updatedTask.nightHours || 0) + (updatedTask.holidayHours || 0);
                                    return updatedTask;
                                  });
                                  const updated = JSON.parse(JSON.stringify({ ...selectedOt, routeTasks: nextTasks }));
                                  await saveGranularRecord(COLECCIONES_V3.ordenesTrabajo, updated, currentUser?.id || 'sistema', 'HORAS_OT');
                                  setSelectedOt(updated);
                                }}
                                className="w-full px-2 py-1 rounded bg-[#0B0F19] border border-white/10 text-right font-mono"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {detailTab === 'costs' && (() => {
                const matBudget = selectedOt.bomItems.reduce((acc, b) => acc + b.requiredQty * b.unitCostCOP, 0);
                const matReal = selectedOt.bomItems.reduce((acc, b) => acc + (b.usedQty ?? 0) * b.unitCostCOP, 0);
                const estHours = selectedOt.routeTasks.reduce((acc, t) => acc + (t.estimatedHours || 0), 0);
                const actHours = selectedOt.routeTasks.reduce((acc, t) => acc + (t.actualHours || 0), 0);
                const laborCostReal = Math.round(selectedOt.routeTasks.reduce((acc, t) => {
                  const rate = getWorkerHourlyRate(t.workerId);
                  return acc + rate * ((t.normalHours || 0) + (t.extraHours || 0) * 1.25 + (t.nightHours || 0) * 1.35 + (t.holidayHours || 0) * 1.75);
                }, 0));
                const subcontractCostReal = selectedOt.routeTasks.reduce((acc, t) => acc + (t.subcontractCostCOP || 0), 0);
                const totalRealCost = matReal + laborCostReal + subcontractCostReal;
                const canReopen = ['admin_sistemas', 'gerente_general', 'coordinador'].includes(currentUser?.role || '');
                return (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-[#0B0F19] space-y-2">
                      <div className="flex items-center gap-2 font-bold text-white"><DollarSign size={15} className="text-sky-400" /> Comparativo Presupuestado vs. Real</div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                        <div className="p-3 rounded-lg bg-[#161920]">
                          <div className="text-slate-400 text-[10px]">BOM Presupuestado</div>
                          <div className="text-sm font-black font-mono text-white">{formatCOP(matBudget)}</div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#161920]">
                          <div className="text-slate-400 text-[10px]">BOM Real Utilizado</div>
                          <div className="text-sm font-black font-mono text-emerald-300">{formatCOP(matReal)}</div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#161920]">
                          <div className="text-slate-400 text-[10px]">Mano de Obra ({actHours}/{estHours} h)</div>
                          <div className="text-sm font-black font-mono text-sky-300">{formatCOP(laborCostReal)}</div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#161920]">
                          <div className="text-slate-400 text-[10px]">Subcontratos</div>
                          <div className="text-sm font-black font-mono text-amber-300">{formatCOP(subcontractCostReal)}</div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#161920] border border-emerald-500/30">
                          <div className="text-slate-400 text-[10px]">Costo Total Real</div>
                          <div className="text-sm font-black font-mono text-emerald-400">{formatCOP(totalRealCost)}</div>
                        </div>
                      </div>
                    </div>
                    <div className="p-4 rounded-xl bg-[#0B0F19] space-y-2">
                      <label className="block font-bold text-white">Descripción del Trabajo Realizado / Hallazgos Técnicos *</label>
                      <textarea
                        rows={3}
                        disabled={selectedOt.status === 'cerrada'}
                        value={selectedOt.workPerformedNotes || ''}
                        placeholder="Documenta los hallazgos técnicos, mediciones finales y trabajo ejecutado..."
                        onChange={async (e) => {
                          await persistOt({ ...selectedOt, workPerformedNotes: e.target.value }, 'HALLAZGOS_OT');
                        }}
                        className="w-full p-2.5 rounded-xl bg-[#161920] border border-white/10 disabled:opacity-60"
                      />
                    </div>
                    <div className="p-4 rounded-xl bg-[#0B0F19] grid grid-cols-3 gap-3 text-[11px]">
                      <div><span className="text-slate-400 block">Ejecutante</span><strong className="text-white">{selectedOt.responsibleName}</strong></div>
                      <div><span className="text-slate-400 block">Supervisor HSEQ</span><strong className="text-white">{selectedOt.supervisorName || 'Por asignar'}</strong></div>
                      <div><span className="text-slate-400 block">Aprobado por</span><strong className="text-emerald-300">{selectedOt.closedBy ? `${selectedOt.closedBy} (${selectedOt.closedAt?.replace('T', ' ').slice(0, 16)})` : 'Pendiente de cierre'}</strong></div>
                    </div>
                    {selectedOt.status !== 'cerrada' ? (
                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          onClick={() => handleUpdateOtStatus(selectedOt, 'cerrada')}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/30 cursor-pointer transition-colors"
                        >
                          ✓ Aprobar y Cerrar OT
                        </button>
                      </div>
                    ) : canReopen && (
                      <div className="flex justify-end pt-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const reason = window.prompt('Motivo obligatorio para reabrir esta Orden de Trabajo:');
                            if (!reason || !reason.trim()) {
                              notify('warning', 'Motivo requerido', 'Debes ingresar un motivo para reabrir la OT.');
                              return;
                            }
                            const prevLog = selectedOt.auditLog || [];
                            await persistOt({
                              ...selectedOt,
                              status: 'en_ejecucion',
                              auditLog: [...prevLog, { at: new Date().toISOString(), by: currentUser?.name || 'Supervisor', action: `OT Reabierta: ${reason.trim()}` }],
                            }, 'REABRIR_OT');
                            notify('success', 'OT Reabierta', `${selectedOt.code} volvió a En Ejecución.`);
                          }}
                          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs cursor-pointer transition-colors"
                        >
                          Reabrir OT
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
            <div className="px-5 py-3 border-t border-white/10 bg-[#0B0F19] flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => handleRequestDeleteOt(selectedOt)}
                className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={13} /> Eliminar OT
              </button>
              <button
                type="button"
                onClick={() => setSelectedOt(null)}
                className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTargetOt)}
        title="Eliminar Orden de Trabajo"
        description={deleteTargetOt ? `¿Estás seguro de eliminar la Orden de Trabajo ${deleteTargetOt.code}? Esta acción la retirará de la operación activa.` : ''}
        itemName={deleteTargetOt?.code}
        requireConfirmWord={true}
        onConfirm={handleConfirmDeleteOt}
        onCancel={() => setDeleteTargetOt(null)}
      />
    </div>
  );
};
