import React, { useEffect, useState } from 'react';
import { Building2, Plus, Pencil, Trash2, X } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { subscribeGranularCollection, saveGranularRecord, softDeleteGranularDoc } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import type { CostCenterAreaRecord } from '../../../types/compliance';

const formatCOP = (val: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(val || 0);

export const CostCentersTab: React.FC = () => {
  const { employees, purchaseOrders, currentUser, notify } = useErp();
  const [costCenters, setCostCenters] = useState<CostCenterAreaRecord[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'contabilidad'>('general');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CostCenterAreaRecord | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [costCenterType, setCostCenterType] = useState<'administrativo' | 'operativo' | 'licitacion' | 'proyecto'>('administrativo');
  const [parentId, setParentId] = useState('');
  const [leaderId, setLeaderId] = useState('');
  const [active, setActive] = useState(true);

  const [niifClass, setNiifClass] = useState<'clase_5' | 'clase_6_7'>('clase_5');
  const [pucAccount, setPucAccount] = useState('519530 - Útiles, Papelería y Fotocopias');
  const [budgetMode, setBudgetMode] = useState<'mensual' | 'bolsa_total'>('mensual');
  const [monthlyBudget, setMonthlyBudget] = useState<number>(0);
  const [alertThresholdPct, setAlertThresholdPct] = useState<number>(80);
  const [controlRule, setControlRule] = useState<'advertencia' | 'bloqueo_estricto'>('advertencia');
  const [approverId, setApproverId] = useState('');

  useEffect(() => {
    return subscribeGranularCollection<CostCenterAreaRecord>(
      COLECCIONES_V3.centrosCostos,
      (rows) => setCostCenters(rows.filter((r) => !r.isDeleted))
    );
  }, []);

  const openNew = () => {
    setEditingId(null);
    setActiveTab('general');
    setCode('');
    setName('');
    setCostCenterType('administrativo');
    setParentId('');
    setLeaderId('');
    setActive(true);
    setNiifClass('clase_5');
    setPucAccount('519530 - Útiles, Papelería y Fotocopias');
    setBudgetMode('mensual');
    setMonthlyBudget(0);
    setAlertThresholdPct(80);
    setControlRule('advertencia');
    setApproverId('');
    setIsModalOpen(true);
  };

  const openEdit = (cc: CostCenterAreaRecord) => {
    setEditingId(cc.id);
    setActiveTab('general');
    setCode(cc.code);
    setName(cc.name);
    setCostCenterType(cc.costCenterType || 'administrativo');
    setParentId(cc.parentId || '');
    setLeaderId(cc.leaderId || '');
    setActive(cc.active !== false);
    setNiifClass(cc.niifClass || 'clase_5');
    setPucAccount(cc.pucAccount || '519530 - Útiles, Papelería y Fotocopias');
    setBudgetMode(cc.budgetMode || 'mensual');
    setMonthlyBudget(cc.monthlyBudget || 0);
    setAlertThresholdPct(cc.alertThresholdPct ?? 80);
    setControlRule(cc.controlRule || 'advertencia');
    setApproverId(cc.approverId || '');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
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
      parentId: parentId || '',
      leaderId: leaderId || '',
      leaderName: leader?.name || '',
      niifClass,
      pucAccount: pucAccount.trim(),
      budgetMode,
      monthlyBudget: Number(monthlyBudget) || 0,
      alertThresholdPct: Number(alertThresholdPct) || 80,
      controlRule,
      approverId: approverId || '',
      approverName: approver?.name || '',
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
    const poSum = purchaseOrders
      .filter((po) => po.status !== 'rejected' && !po.projectId && (po.projectCode === cc.code || po.projectCode === cc.name))
      .reduce((acc, po) => acc + (po.totalAmountCOP || 0), 0);
    return Math.max(poSum, cc.executedAmount || 0);
  };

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
                <th className="p-3 text-center">Control</th>
                <th className="p-3 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262B38]">
              {costCenters.map((cc) => {
                const executed = getExecutedFromPOs(cc);
                const over = cc.monthlyBudget > 0 && executed > cc.monthlyBudget;
                return (
                  <tr key={cc.id} className="hover:bg-[#1E222B]/60">
                    <td className="p-3 font-mono font-bold text-[#38BDF8]">{cc.code}</td>
                    <td className="p-3 font-semibold text-[#F8FAFC]">{cc.name}</td>
                    <td className="p-3 text-[#94A3B8]">{cc.leaderName || 'Sin asignar'}</td>
                    <td className="p-3 text-[#94A3B8] font-mono text-[11px]">{cc.pucAccount}</td>
                    <td className="p-3 text-right font-mono text-[#F8FAFC]">{formatCOP(cc.monthlyBudget)}</td>
                    <td className={`p-3 text-right font-mono font-bold ${over ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {formatCOP(executed)}
                    </td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${cc.controlRule === 'bloqueo_estricto' ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}`}>
                        {cc.controlRule === 'bloqueo_estricto' ? 'Bloqueo Estricto' : 'Advertencia'}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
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
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Ej. CC-ADM-01"
                      className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Nombre del Área *</label>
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
                      options={[
                        { value: 'administrativo', label: 'Administrativo' },
                        { value: 'operativo', label: 'Operativo' },
                        { value: 'licitacion', label: 'Licitación' },
                        { value: 'proyecto', label: 'Proyecto' },
                      ]}
                      value={costCenterType}
                      onChange={(val) => setCostCenterType((val as any) || 'administrativo')}
                      placeholder="Seleccionar tipo..."
                    />
                  </div>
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
                  <div className="flex items-end pb-1">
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
                        { value: 'clase_5', label: 'Clase 5 - Gasto Operacional' },
                        { value: 'clase_6_7', label: 'Clase 6/7 - Costo de Ventas/Producción' },
                      ]}
                      value={niifClass}
                      onChange={(val) => setNiifClass((val as any) || 'clase_5')}
                      placeholder="Seleccionar clase NIIF..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Cuenta Contable PUC (6-8 dígitos)</label>
                    <CreatableSelect
                      options={[
                        { value: '519530 - Útiles, Papelería y Fotocopias', label: '519530 - Útiles, Papelería y Fotocopias' },
                        { value: '519595 - Otros Gastos Administrativos', label: '519595 - Otros Gastos Administrativos' },
                        { value: '529505 - Gastos Operativos / Ventas', label: '529505 - Gastos Operativos / Ventas' },
                        { value: '730505 - Costos Indirectos de Operación', label: '730505 - Costos Indirectos de Operación' },
                      ]}
                      value={pucAccount}
                      onChange={(val) => setPucAccount(val || '519530 - Útiles, Papelería y Fotocopias')}
                      placeholder="Ej. 519530..."
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#94A3B8] mb-1">Modalidad de Presupuesto</label>
                    <CreatableSelect
                      options={[
                        { value: 'mensual', label: 'Mensual Recurrente' },
                        { value: 'bolsa_total', label: 'Bolsa Total' },
                      ]}
                      value={budgetMode}
                      onChange={(val) => setBudgetMode((val as any) || 'mensual')}
                      placeholder="Modalidad..."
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
                        { value: 'bloqueo_estricto', label: 'Bloqueo Estricto' },
                      ]}
                      value={controlRule}
                      onChange={(val) => setControlRule((val as any) || 'advertencia')}
                      placeholder="Regla..."
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-[#94A3B8] mb-1">Aprobador de Gastos</label>
                    <CreatableSelect
                      options={employees.map((emp) => ({ id: emp.id, name: emp.name }))}
                      value={approverId}
                      onChange={(val) => setApproverId(val)}
                      placeholder="Seleccionar aprobador..."
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg bg-[#262B38] text-[#94A3B8] font-bold cursor-pointer">
                  Cancelar
                </button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[#0284C7] text-white font-bold cursor-pointer">
                  Guardar
                </button>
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
    </div>
  );
};
