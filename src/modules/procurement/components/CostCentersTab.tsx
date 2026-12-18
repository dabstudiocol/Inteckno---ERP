import React, { useEffect, useRef, useState } from 'react';
import { Building2, Eye, Plus, Pencil, Trash2, X } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { subscribeGranularCollection, saveGranularRecord, softDeleteGranularDoc } from '../../../core/services/bloqueB2Repositories';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import type { CostCenterAreaRecord } from '../../../types/compliance';

const formatCOP = (val: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(val || 0);

const TYPE_PREFIX: Record<string, string> = {
  administrativo: 'CC-ADM',
  operativo: 'CC-OP',
  proyecto: 'CC-PRY',
  licitacion: 'CC-LIC',
  garantia: 'CC-GAR',
  investigacion: 'CC-ID',
};

export const CostCentersTab: React.FC = () => {
  const { employees, projects, purchaseOrders, currentUser, notify } = useErp();
  const locationCatalogOptions = useModuleCatalog('compras', 'locations');
  const [costCenters, setCostCenters] = useState<CostCenterAreaRecord[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'contabilidad'>('general');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingExecuted, setEditingExecuted] = useState<number>(0);
  const [deleteTarget, setDeleteTarget] = useState<CostCenterAreaRecord | null>(null);
  const [viewPoTarget, setViewPoTarget] = useState<CostCenterAreaRecord | null>(null);
  const [poSearch, setPoSearch] = useState('');
  const [poStatusFilter, setPoStatusFilter] = useState('');
  const [poTypeFilter, setPoTypeFilter] = useState('');
  const [poDateFrom, setPoDateFrom] = useState('');
  const [poDateTo, setPoDateTo] = useState('');

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [costCenterType, setCostCenterType] = useState<'administrativo' | 'operativo' | 'licitacion' | 'proyecto' | 'garantia' | 'investigacion'>('administrativo');
  const [location, setLocation] = useState('Oficina Principal');
  const [linkedProjectId, setLinkedProjectId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [parentId, setParentId] = useState('');
  const [leaderId, setLeaderId] = useState('');
  const [active, setActive] = useState(true);

  const [niifClass, setNiifClass] = useState<'clase_1' | 'clase_2' | 'clase_3' | 'clase_4' | 'clase_5' | 'clase_6' | 'clase_7' | 'clase_8' | 'clase_9'>('clase_5');
  const [pucAccount, setPucAccount] = useState('519530 - Útiles, Papelería y Fotocopias');
  const [budgetMode, setBudgetMode] = useState<'mensual' | 'trimestral' | 'anual' | 'bolsa_total'>('mensual');
  const [budgetBase, setBudgetBase] = useState<'subtotal' | 'total_iva'>('subtotal');
  const [monthlyBudget, setMonthlyBudget] = useState<number>(0);
  const [alertThresholdPct, setAlertThresholdPct] = useState<number>(80);
  const [controlRule, setControlRule] = useState<'advertencia' | 'bloqueo_excepcion' | 'bloqueo_estricto'>('advertencia');
  const [approverId, setApproverId] = useState('');
  const [maxApprovalAmount, setMaxApprovalAmount] = useState<number>(0);

  const syncedProjectsRef = useRef<Set<string>>(new Set());
  const [ccLoaded, setCcLoaded] = useState(false);

  useEffect(() => {
    return subscribeGranularCollection<CostCenterAreaRecord>(
      COLECCIONES_V3.centrosCostos,
      (rows) => {
        setCostCenters(rows.filter((r) => !r.isDeleted));
        setCcLoaded(true);
      }
    );
  }, []);

  useEffect(() => {
    if (!ccLoaded || projects.length === 0) return;
    for (const p of projects) {
      if (!p || (p as any).isDeleted) continue;
      if (syncedProjectsRef.current.has(p.id)) continue;
      const exists = costCenters.some(
        (c) => c.linkedProjectId === p.id || (p.code && c.code.toUpperCase() === p.code.toUpperCase())
      );
      syncedProjectsRef.current.add(p.id);
      if (!exists) {
        const autoCc: CostCenterAreaRecord = {
          id: `CC-PRY-${p.id}`,
          code: (p.code || `PRY-${p.id.slice(-4)}`).toUpperCase(),
          name: p.name,
          costCenterType: 'proyecto',
          linkedProjectId: p.id,
          niifClass: 'clase_7',
          pucAccount: '730505 - Costos Indirectos de Operación',
          budgetMode: 'bolsa_total',
          monthlyBudget: Number((p as any).budgetedCost || (p as any).contractValue || 0),
          alertThresholdPct: 80,
          controlRule: 'advertencia',
          executedAmount: 0,
          active: true,
        };
        void saveGranularRecord(
          COLECCIONES_V3.centrosCostos,
          JSON.parse(JSON.stringify(autoCc)),
          currentUser?.name || 'Sistema',
          'auto_sync_project_cost_center',
          currentUser?.id
        ).then((res) => {
          if (res && res.ok === false) {
            console.error('[CC-SYNC-ERROR]', res);
          }
        });
      }
    }
  }, [ccLoaded, projects.length, projects, costCenters, currentUser?.name, currentUser?.id]);

  const suggestCode = (type: string) => {
    const prefix = TYPE_PREFIX[type] || 'CC-ADM';
    const nextNum = String(costCenters.filter((c) => c.code.startsWith(prefix)).length + 1).padStart(2, '0');
    return `${prefix}-${nextNum}`;
  };

  const openNew = () => {
    setEditingId(null);
    setEditingExecuted(0);
    setActiveTab('general');
    setCostCenterType('administrativo');
    setCode(suggestCode('administrativo'));
    setName('');
    setLocation('Oficina Principal');
    setLinkedProjectId('');
    setStartDate('');
    setEndDate('');
    setParentId('');
    setLeaderId('');
    setActive(true);
    setNiifClass('clase_5');
    setPucAccount('519530 - Útiles, Papelería y Fotocopias');
    setBudgetMode('mensual');
    setBudgetBase('subtotal');
    setMonthlyBudget(0);
    setAlertThresholdPct(80);
    setControlRule('advertencia');
    setApproverId('');
    setMaxApprovalAmount(0);
    setIsModalOpen(true);
  };

  const openEdit = (cc: CostCenterAreaRecord) => {
    setEditingId(cc.id);
    setEditingExecuted(cc.executedAmount || 0);
    setActiveTab('general');
    setCode(cc.code);
    setName(cc.name);
    setCostCenterType(cc.costCenterType || 'administrativo');
    setLocation(cc.location || 'Oficina Principal');
    setLinkedProjectId(cc.linkedProjectId || '');
    setStartDate(cc.startDate || '');
    setEndDate(cc.endDate || '');
    setParentId(cc.parentId || '');
    setLeaderId(cc.leaderId || '');
    setActive(cc.active !== false);
    setNiifClass(cc.niifClass || 'clase_5');
    setPucAccount(cc.pucAccount || '519530 - Útiles, Papelería y Fotocopias');
    setBudgetMode(cc.budgetMode || 'mensual');
    setBudgetBase(cc.budgetBase || 'subtotal');
    setMonthlyBudget(cc.monthlyBudget || 0);
    setAlertThresholdPct(cc.alertThresholdPct ?? 80);
    setControlRule(cc.controlRule || 'advertencia');
    setApproverId(cc.approverId || '');
    setMaxApprovalAmount(cc.maxApprovalAmount || 0);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setActiveTab('general');
      notify('warning', 'Campos requeridos', 'Ingresa el código y el nombre del Centro de Costos.');
      return;
    }
    const leader = employees.find((emp) => emp.id === leaderId);
    const approver = employees.find((emp) => emp.id === approverId);
    const id = editingId || `CC-${Date.now()}`;
    const existing = costCenters.find((c) => c.id === editingId);
    const payload: CostCenterAreaRecord = {
      id,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      costCenterType,
      location,
      linkedProjectId: linkedProjectId || '',
      startDate: startDate || '',
      endDate: endDate || '',
      parentId: parentId || '',
      leaderId: leaderId || '',
      leaderName: leader?.name || '',
      niifClass,
      pucAccount: pucAccount.trim(),
      budgetMode,
      budgetBase,
      monthlyBudget: Number(monthlyBudget) || 0,
      alertThresholdPct: Number(alertThresholdPct) || 80,
      controlRule,
      approverId: approverId || '',
      approverName: approver?.name || '',
      maxApprovalAmount: Number(maxApprovalAmount) || 0,
      executedAmount: existing?.executedAmount || 0,
      active,
    };
    const res = await saveGranularRecord(
      COLECCIONES_V3.centrosCostos,
      JSON.parse(JSON.stringify(payload)),
      currentUser?.name || 'Sistema',
      editingId ? 'cost_center_updated' : 'cost_center_created',
      currentUser?.id
    );
    if (res && res.ok === false) {
      notify('urgent', 'Error al guardar', res.userMessage || 'No se pudo guardar en Firestore.');
      return;
    }
    notify('success', 'Centro de Costos guardado', `${payload.code} — ${payload.name}`);
    setIsModalOpen(false);
  };

  const getExecutedFromPOs = (cc: CostCenterAreaRecord) => {
    return purchaseOrders
      .filter(
        (po) =>
          po.status !== 'rejected' &&
          (po.projectCode === cc.code ||
            po.projectId === cc.id ||
            (po as any).costCenterId === cc.id ||
            po.projectCode === cc.name ||
            (cc.code === 'CC-ADM-01' && po.projectCode === 'dep-1'))
      )
      .reduce((acc, po) => acc + (po.totalAmountCOP || 0), 0);
  };

  const PUC_BY_CLASS: Record<string, { value: string; label: string }[]> = {
    clase_1: [
      { value: '152405 - Equipo de Oficina / CapEx', label: '152405 - Equipo de Oficina / CapEx' },
      { value: '152805 - Equipo de Cómputo y Comunicaciones', label: '152805 - Equipo de Cómputo y Comunicaciones' },
      { value: '154005 - Flota y Equipo de Transporte', label: '154005 - Flota y Equipo de Transporte' },
    ],
    clase_2: [
      { value: '220505 - Proveedores Nacionales', label: '220505 - Proveedores Nacionales' },
      { value: '233595 - Costos y Gastos por Pagar', label: '233595 - Costos y Gastos por Pagar' },
    ],
    clase_3: [
      { value: '310505 - Capital Suscrito y Pagado', label: '310505 - Capital Suscrito y Pagado' },
      { value: '330505 - Reservas Obligatorias', label: '330505 - Reservas Obligatorias' },
    ],
    clase_4: [
      { value: '413505 - Ingresos Operacionales / Contratos', label: '413505 - Ingresos Operacionales / Contratos' },
      { value: '429505 - Otros Ingresos Diversos', label: '429505 - Otros Ingresos Diversos' },
    ],
    clase_5: [
      { value: '519530 - Útiles, Papelería y Fotocopias', label: '519530 - Útiles, Papelería y Fotocopias' },
      { value: '519595 - Otros Gastos Administrativos', label: '519595 - Otros Gastos Administrativos' },
      { value: '529505 - Gastos Operativos / Ventas', label: '529505 - Gastos Operativos / Ventas' },
    ],
    clase_6: [
      { value: '613505 - Costo de Ventas / Suministros', label: '613505 - Costo de Ventas / Suministros' },
      { value: '615005 - Costo de Servicios Técnicos', label: '615005 - Costo de Servicios Técnicos' },
    ],
    clase_7: [
      { value: '730505 - Costos Indirectos de Operación', label: '730505 - Costos Indirectos de Operación' },
      { value: '734505 - Mantenimiento y Reparaciones', label: '734505 - Mantenimiento y Reparaciones' },
    ],
    clase_8: [
      { value: '811505 - Bienes y Valores en Custodia', label: '811505 - Bienes y Valores en Custodia' },
      { value: '839505 - Otras Cuentas de Orden Deudoras', label: '839505 - Otras Cuentas de Orden Deudoras' },
    ],
    clase_9: [
      { value: '911505 - Contratos de Garantía / Pólizas', label: '911505 - Contratos de Garantía / Pólizas' },
      { value: '939505 - Otras Cuentas de Orden Acreedoras', label: '939505 - Otras Cuentas de Orden Acreedoras' },
    ],
  };
  const pucOptions = PUC_BY_CLASS[niifClass] || PUC_BY_CLASS.clase_5;

  const isProjectType = costCenterType === 'proyecto' || costCenterType === 'licitacion';
  const lockIdentity = Boolean(editingId && editingExecuted > 0);

  const orderedCostCenters: { cc: CostCenterAreaRecord; isChild: boolean }[] = [];
  const roots = costCenters.filter((c) => !c.parentId || !costCenters.some((p) => p.id === c.parentId));
  for (const r of roots) {
    orderedCostCenters.push({ cc: r, isChild: false });
    const children = costCenters.filter((c) => c.parentId === r.id);
    for (const ch of children) orderedCostCenters.push({ cc: ch, isChild: true });
  }

  return (
    <div className="bg-[#1E222B] rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#F8FAFC] flex items-center gap-2">
            <Building2 size={18} className="text-[#38BDF8]" />
            Centros de Costos / Áreas Administrativas
          </h3>
          <p className="text-xs text-[#94A3B8]">Maestro contable NIIF (PUC), responsable y control presupuestal de oficina</p>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="px-3.5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0284C7]/90 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} /> Nuevo Centro de Costos
        </button>
      </div>

      {costCenters.length === 0 ? (
        <div className="bg-[#161920] rounded-xl p-8 text-center text-xs text-[#94A3B8]">
          No hay Centros de Costos registrados. Crea el primero para imputar Órdenes de Compra de oficina.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl bg-[#161920]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1E38] text-white text-[11px] uppercase">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Área / Nombre</th>
                <th className="p-3">Responsable</th>
                <th className="p-3">Cuenta PUC</th>
                <th className="p-3 text-right">Presupuesto</th>
                <th className="p-3 text-right">Ejecutado (OC)</th>
                <th className="p-3 min-w-[140px]">Ejecución</th>
                <th className="p-3 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262B38]">
              {orderedCostCenters.map(({ cc, isChild }) => {
                const executed = getExecutedFromPOs(cc);
                const budget = cc.monthlyBudget || 0;
                const pct = budget > 0 ? Math.min(100, Math.round((executed / budget) * 100)) : 0;
                const threshold = cc.alertThresholdPct ?? 80;
                const barCls = pct >= 100 ? 'bg-rose-500' : pct >= threshold ? 'bg-amber-400' : 'bg-emerald-500';
                return (
                  <tr key={cc.id} className="hover:bg-[#1E222B]/60">
                    <td className={`p-3 font-mono font-bold text-[#38BDF8] ${isChild ? 'pl-6' : ''}`}>
                      {isChild && <span className="text-[#94A3B8] mr-1">↳</span>}
                      {cc.code}
                    </td>
                    <td className="p-3 font-semibold text-[#F8FAFC]">{cc.name}</td>
                    <td className="p-3 text-[#94A3B8]">{cc.leaderName || 'Sin asignar'}</td>
                    <td className="p-3 text-[#94A3B8] font-mono text-[11px]">{cc.pucAccount}</td>
                    <td className="p-3 text-right font-mono text-[#F8FAFC]">{formatCOP(budget)}</td>
                    <td className="p-3 text-right font-mono font-bold text-[#F8FAFC]">{formatCOP(executed)}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-[#262B38] overflow-hidden">
                          <div className={`h-full ${barCls}`} style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-[10px] font-mono text-[#94A3B8] w-8 text-right">{pct}%</span>
                      </div>
                    </td>
                    <td className="p-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewPoTarget(cc)}
                          className="px-2 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          title="Ver Órdenes de Compra imputadas"
                        >
                          <Eye size={12} /> Ver OC
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(cc)}
                          className="p-1.5 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] cursor-pointer"
                          title="Editar"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(cc)}
                          className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-[95vw] max-w-3xl max-h-[92vh] bg-[#1E222B] text-[#F8FAFC] rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#161920]">
              <h4 className="text-sm font-bold">{editingId ? 'Editar Centro de Costos' : 'Nuevo Centro de Costos'}</h4>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg bg-[#262B38] text-[#94A3B8] hover:text-white cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="flex items-center gap-1.5 px-5 py-2.5 bg-[#161920]">
              <button
                type="button"
                onClick={() => setActiveTab('general')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${activeTab === 'general' ? 'bg-[#0284C7] text-white' : 'bg-[#262B38] text-[#94A3B8]'}`}
              >
                1. Datos Generales
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('contabilidad')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${activeTab === 'contabilidad' ? 'bg-[#0284C7] text-white' : 'bg-[#262B38] text-[#94A3B8]'}`}
              >
                2. Contabilidad y Presupuesto
              </button>
            </div>

            <form noValidate onSubmit={handleSave} className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
              {activeTab === 'general' ? (
                <div className="bg-[#161920] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Código *</label>
                    <input
                      type="text"
                      disabled={lockIdentity}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Ej. CC-ADM-01"
                      className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">
                      {isProjectType ? 'Nombre del Centro de Costos / Proyecto *' : 'Nombre del Área *'}
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej. Administración y Gerencia"
                      className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Tipo de Centro de Costos</label>
                    <CreatableSelect
                      disabled={lockIdentity}
                      options={[
                        { value: 'administrativo', label: 'Administrativo' },
                        { value: 'operativo', label: 'Operativo' },
                        { value: 'licitacion', label: 'Licitación' },
                        { value: 'proyecto', label: 'Proyecto / Obra' },
                        { value: 'garantia', label: 'Garantía / Postventa' },
                        { value: 'investigacion', label: 'Investigación y Desarrollo (I+D)' },
                      ]}
                      value={costCenterType}
                      onChange={(val) => {
                        const next = (val as any) || 'administrativo';
                        setCostCenterType(next);
                        if (!editingId) setCode(suggestCode(next));
                      }}
                      placeholder="Seleccionar tipo..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Sede / Ubicación</label>
                    <CreatableSelect
                      options={
                        locationCatalogOptions.length > 0
                          ? locationCatalogOptions.map((o) => ({ value: o.name, label: o.name }))
                          : [
                              { value: 'Oficina Principal', label: 'Oficina Principal' },
                              { value: 'Taller de Producción', label: 'Taller de Producción' },
                              { value: 'Frente de Obra', label: 'Frente de Obra' },
                              { value: 'Bodega / Almacén Central', label: 'Bodega / Almacén Central' },
                              { value: 'En Tránsito / Logística', label: 'En Tránsito / Logística' },
                            ]
                      }
                      value={location}
                      onChange={(val) => setLocation(val || 'Oficina Principal')}
                      placeholder="Seleccionar sede..."
                    />
                  </div>
                  {isProjectType && (
                    <>
                      <div className="sm:col-span-2">
                        <label className="block font-bold text-[#94A3B8] mb-1">Proyecto Asociado</label>
                        <CreatableSelect
                          options={projects.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}` }))}
                          value={linkedProjectId}
                          onChange={(val) => setLinkedProjectId(val)}
                          placeholder="Seleccionar proyecto..."
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#94A3B8] mb-1">Fecha Inicio</label>
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-[#94A3B8] mb-1">Fecha Cierre</label>
                        <input
                          type="date"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] focus:outline-hidden"
                        />
                      </div>
                    </>
                  )}
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Centro de Costos Padre (Opcional)</label>
                    <CreatableSelect
                      options={costCenters.filter((c) => c.id !== editingId).map((c) => ({ id: c.id, name: `${c.code} — ${c.name}` }))}
                      value={parentId}
                      onChange={(val) => setParentId(val)}
                      placeholder="Ninguno..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Responsable</label>
                    <CreatableSelect
                      options={employees.map((emp) => ({ id: emp.id, name: emp.name }))}
                      value={leaderId}
                      onChange={(val) => setLeaderId(val)}
                      placeholder="Seleccionar colaborador..."
                    />
                  </div>
                  <div className="sm:col-span-2 flex items-center pt-1">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="w-4 h-4 rounded accent-[#0284C7]" />
                      <span className="font-bold text-[#F8FAFC]">Centro de Costos Activo</span>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="bg-[#161920] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Clasificación NIIF</label>
                    <CreatableSelect
                      options={[
                        { value: 'clase_1', label: 'Clase 1 - Activos' },
                        { value: 'clase_2', label: 'Clase 2 - Pasivos' },
                        { value: 'clase_3', label: 'Clase 3 - Patrimonio' },
                        { value: 'clase_4', label: 'Clase 4 - Ingresos' },
                        { value: 'clase_5', label: 'Clase 5 - Gastos' },
                        { value: 'clase_6', label: 'Clase 6 - Costos de Ventas' },
                        { value: 'clase_7', label: 'Clase 7 - Costos de Producción o de Operación' },
                        { value: 'clase_8', label: 'Clase 8 - Cuentas de Orden Deudoras' },
                        { value: 'clase_9', label: 'Clase 9 - Cuentas de Orden Acreedoras' },
                      ]}
                      value={niifClass}
                      onChange={(val) => {
                        const next = (val as any) || 'clase_5';
                        setNiifClass(next);
                        const first = (PUC_BY_CLASS[next] || PUC_BY_CLASS.clase_5)[0]?.value || '';
                        setPucAccount(first);
                      }}
                      placeholder="Seleccionar clase NIIF..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Cuenta Contable Predeterminada (PUC)</label>
                    <CreatableSelect
                      key={niifClass}
                      options={pucOptions}
                      value={pucAccount}
                      onChange={(val) => setPucAccount(val || pucOptions[0].value)}
                      placeholder="Ej. 519530..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Modalidad de Presupuesto</label>
                    <CreatableSelect
                      options={[
                        { value: 'mensual', label: 'Mensual Recurrente' },
                        { value: 'trimestral', label: 'Trimestral' },
                        { value: 'anual', label: 'Anual' },
                        { value: 'bolsa_total', label: 'Bolsa Total' },
                      ]}
                      value={budgetMode}
                      onChange={(val) => setBudgetMode((val as any) || 'mensual')}
                      placeholder="Modalidad..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Base de Control Presupuestal</label>
                    <CreatableSelect
                      options={[
                        { value: 'subtotal', label: 'Subtotal (IVA descontable)' },
                        { value: 'total_iva', label: 'Total con IVA (Mayor valor del costo)' },
                      ]}
                      value={budgetBase}
                      onChange={(val) => setBudgetBase((val as any) || 'subtotal')}
                      placeholder="Base..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Monto Presupuesto (COP)</label>
                    <input
                      type="number"
                      min={0}
                      value={monthlyBudget || ''}
                      onChange={(e) => setMonthlyBudget(Number(e.target.value) || 0)}
                      placeholder="0"
                      className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono text-right focus:outline-hidden"
                    />
                    {monthlyBudget > 0 && (
                      <div className="text-[10px] font-mono text-[#94A3B8] text-right mt-0.5">{formatCOP(monthlyBudget)}</div>
                    )}
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">% Alerta Temprana</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={alertThresholdPct || ''}
                      onChange={(e) => setAlertThresholdPct(Number(e.target.value) || 80)}
                      placeholder="80"
                      className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono text-right focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Regla de Control Presupuestal</label>
                    <CreatableSelect
                      options={[
                        { value: 'advertencia', label: 'Solo Advertencia' },
                        { value: 'bloqueo_excepcion', label: 'Bloqueo con Excepción de Gerencia' },
                        { value: 'bloqueo_estricto', label: 'Bloqueo Estricto' },
                      ]}
                      value={controlRule}
                      onChange={(val) => setControlRule((val as any) || 'advertencia')}
                      placeholder="Regla..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Aprobador de Gastos</label>
                    <CreatableSelect
                      options={employees.map((emp) => ({ id: emp.id, name: emp.name }))}
                      value={approverId}
                      onChange={(val) => setApproverId(val)}
                      placeholder="Seleccionar aprobador..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Monto Máximo de Aprobación (COP)</label>
                    <input
                      type="number"
                      min={0}
                      disabled={!approverId}
                      value={maxApprovalAmount || ''}
                      onChange={(e) => setMaxApprovalAmount(Number(e.target.value) || 0)}
                      placeholder={!approverId ? 'Sin límite / Requiere Gerencia' : '0'}
                      className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono text-right focus:outline-hidden disabled:opacity-50"
                    />
                    {maxApprovalAmount > 0 && (
                      <div className="text-[10px] font-mono text-[#94A3B8] text-right mt-0.5">{formatCOP(maxApprovalAmount)}</div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg bg-[#262B38] text-[#94A3B8] font-bold cursor-pointer">
                  Cancelar
                </button>
                {activeTab === 'general' ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab('contabilidad')}
                    className="px-4 py-2 rounded-lg bg-[#0284C7] text-white font-bold cursor-pointer"
                  >
                    Siguiente →
                  </button>
                ) : (
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#0284C7] text-white font-bold cursor-pointer">
                    Guardar Centro de Costos
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Eliminar Centro de Costos"
        description={`¿Confirmas eliminar ${deleteTarget?.code} — ${deleteTarget?.name}?`}
        requireConfirmWord={true}
        onConfirm={async () => {
          if (deleteTarget) {
            await softDeleteGranularDoc(COLECCIONES_V3.centrosCostos, deleteTarget.id, currentUser?.name || 'Sistema', currentUser?.id);
            setDeleteTarget(null);
          }
        }}
        onClose={() => setDeleteTarget(null)}
      />

      {viewPoTarget && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-[95vw] max-w-6xl max-h-[90vh] bg-[#161920] text-[#F8FAFC] rounded-2xl p-6 shadow-2xl overflow-hidden flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#262B38]">
              <div>
                <h4 className="text-base font-bold">Órdenes de Compra — {viewPoTarget.code} ({viewPoTarget.name})</h4>
                <p className="text-xs text-[#94A3B8]">Historial detallado de órdenes imputadas a este Centro de Costos.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setViewPoTarget(null);
                  setPoSearch('');
                  setPoStatusFilter('');
                  setPoTypeFilter('');
                  setPoDateFrom('');
                  setPoDateTo('');
                }}
                className="p-1.5 rounded-lg bg-[#262B38] text-[#94A3B8] hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {(() => {
              const PO_STATUS_LABELS: Record<string, string> = {
                ordered: 'Emitida / En Tránsito',
                pending_gm_approval: 'Pendiente Gerencia',
                received: 'Recibida',
                cancelled: 'Cancelada',
              };
              const basePos = purchaseOrders.filter(
                (po) =>
                  po.status !== 'rejected' &&
                  (po.projectCode === viewPoTarget.code ||
                    po.projectId === viewPoTarget.id ||
                    (po as any).costCenterId === viewPoTarget.id ||
                    po.projectCode === viewPoTarget.name ||
                    (viewPoTarget.code === 'CC-ADM-01' && po.projectCode === 'dep-1'))
              );
              const filteredPos = basePos.filter((po) => {
                const q = poSearch.trim().toLowerCase();
                if (q && !(po.orderNumber || '').toLowerCase().includes(q) && !(po.supplierName || '').toLowerCase().includes(q)) {
                  return false;
                }
                if (poStatusFilter && po.status !== poStatusFilter) return false;
                if (poTypeFilter && ((po as any).costType || '').toLowerCase() !== poTypeFilter.toLowerCase()) return false;
                const poDate = (po as any).issueDate || po.date || (po as any).createdAt?.slice(0, 10) || '';
                if (poDateFrom && poDate && poDate < poDateFrom) return false;
                if (poDateTo && poDate && poDate > poDateTo) return false;
                return true;
              });
              const totalFiltered = filteredPos.reduce((acc, po) => acc + (po.totalAmountCOP || 0), 0);

              return (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-[#1E222B] p-3 rounded-xl">
                    <div>
                      <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Buscar OC / Proveedor</label>
                      <input
                        type="text"
                        value={poSearch}
                        onChange={(e) => setPoSearch(e.target.value)}
                        placeholder="Ej. PO-2026 o proveedor..."
                        className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Estado</label>
                      <CreatableSelect
                        options={[
                          { value: 'ordered', label: 'Emitida / En Tránsito' },
                          { value: 'pending_gm_approval', label: 'Pendiente Gerencia' },
                          { value: 'received', label: 'Recibida' },
                          { value: 'cancelled', label: 'Cancelada' },
                        ]}
                        value={poStatusFilter}
                        onChange={(val) => setPoStatusFilter(val || '')}
                        placeholder="Todos los estados..."
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Tipo</label>
                      <CreatableSelect
                        options={[
                          { value: 'directo', label: 'Directo' },
                          { value: 'indirecto', label: 'Indirecto' },
                          { value: 'administrativo', label: 'Administrativo' },
                          { value: 'operativo', label: 'Operativo' },
                        ]}
                        value={poTypeFilter}
                        onChange={(val) => setPoTypeFilter(val || '')}
                        placeholder="Todos los tipos..."
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Fecha Desde</label>
                      <input
                        type="date"
                        value={poDateFrom}
                        onChange={(e) => setPoDateFrom(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-xs text-[#F8FAFC] focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#94A3B8] mb-1">Fecha Hasta</label>
                      <input
                        type="date"
                        value={poDateTo}
                        onChange={(e) => setPoDateTo(e.target.value)}
                        className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-xs text-[#F8FAFC] focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#1E222B] text-xs">
                    <span className="text-[#94A3B8]">
                      Órdenes encontradas: <strong className="text-[#F8FAFC]">{filteredPos.length}</strong>
                    </span>
                    <span className="text-[#94A3B8]">
                      Monto Total Filtrado: <strong className="text-[#38BDF8] font-mono">{formatCOP(totalFiltered)}</strong>
                    </span>
                  </div>

                  <div className="overflow-y-auto flex-1 rounded-xl bg-[#1E222B]">
                    {filteredPos.length === 0 ? (
                      <div className="text-center text-xs text-[#94A3B8] py-10">
                        No hay Órdenes de Compra que coincidan con los filtros seleccionados.
                      </div>
                    ) : (
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#0B1E38] text-white text-[11px] uppercase sticky top-0">
                          <tr>
                            <th className="p-3">OC</th>
                            <th className="p-3">Proveedor</th>
                            <th className="p-3">Solicitante / Tipo</th>
                            <th className="p-3">Fecha</th>
                            <th className="p-3 text-right">Total COP</th>
                            <th className="p-3 text-center">Estado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#262B38]">
                          {filteredPos.map((po) => {
                            const poDate = (po as any).issueDate || po.date || (po as any).createdAt?.slice(0, 10) || '—';
                            const statusLabel = PO_STATUS_LABELS[po.status] || po.status;
                            const tipoLabel = (po as any).costType ? String((po as any).costType).toUpperCase() : 'OFICINA';
                            return (
                              <tr key={po.id} className="hover:bg-[#262B38]/50">
                                <td className="p-3 font-mono font-bold text-[#38BDF8]">{po.orderNumber}</td>
                                <td className="p-3 font-medium">{po.supplierName}</td>
                                <td className="p-3 text-[#94A3B8]">
                                  {(po as any).requesterName || 'Compras'} · <span className="text-[10px] font-bold text-[#F8FAFC]">{tipoLabel}</span>
                                </td>
                                <td className="p-3 text-[#94A3B8]">{poDate}</td>
                                <td className="p-3 text-right font-mono font-bold">{formatCOP(po.totalAmountCOP || 0)}</td>
                                <td className="p-3 text-center">
                                  <span className="px-2 py-0.5 rounded-md bg-[#262B38] text-[10px] font-bold text-[#38BDF8]">
                                    {statusLabel}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
