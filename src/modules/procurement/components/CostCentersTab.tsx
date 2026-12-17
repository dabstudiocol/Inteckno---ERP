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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CostCenterAreaRecord | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [leaderId, setLeaderId] = useState('');
  const [pucAccount, setPucAccount] = useState('5195 - Gastos Administrativos');
  const [monthlyBudget, setMonthlyBudget] = useState<number>(0);

  useEffect(() => {
    return subscribeGranularCollection<CostCenterAreaRecord>(
      COLECCIONES_V3.centrosCostos,
      (rows) => setCostCenters(rows.filter((r) => !r.isDeleted))
    );
  }, []);

  const openNew = () => {
    setEditingId(null);
    setCode('');
    setName('');
    setLeaderId('');
    setPucAccount('5195 - Gastos Administrativos');
    setMonthlyBudget(0);
    setIsModalOpen(true);
  };

  const openEdit = (cc: CostCenterAreaRecord) => {
    setEditingId(cc.id);
    setCode(cc.code);
    setName(cc.name);
    setLeaderId(cc.leaderId || '');
    setPucAccount(cc.pucAccount || '5195 - Gastos Administrativos');
    setMonthlyBudget(cc.monthlyBudget || 0);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      notify('warning', 'Campos requeridos', 'Ingresa el código y el nombre del Centro de Costos.');
      return;
    }
    const leader = employees.find((emp) => emp.id === leaderId);
    const id = editingId || `CC-${Date.now()}`;
    const existing = costCenters.find((c) => c.id === editingId);
    const payload: CostCenterAreaRecord = {
      id,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      leaderId: leaderId || '',
      leaderName: leader?.name || '',
      pucAccount: pucAccount.trim(),
      monthlyBudget: Number(monthlyBudget) || 0,
      executedAmount: existing?.executedAmount || 0,
      active: true,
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
          <p className="text-xs text-[#94A3B8]">Maestro contable (PUC), responsable y control presupuestal de oficina</p>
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
                <th className="p-3 text-right">Presupuesto Mensual</th>
                <th className="p-3 text-right">Ejecutado (OC)</th>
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
          <div className="w-full max-w-lg bg-[#1E222B] text-[#F8FAFC] rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">{editingId ? 'Editar Centro de Costos' : 'Nuevo Centro de Costos'}</h4>
              <button type="button" onClick={() => setIsModalOpen(false)} className="p-1 rounded-lg bg-[#262B38] text-[#94A3B8] hover:text-white cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <form noValidate onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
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
                  <label className="block font-bold text-[#94A3B8] mb-1">Presupuesto Mensual (COP)</label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyBudget || ''}
                    onChange={(e) => setMonthlyBudget(Number(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono text-right focus:outline-hidden"
                  />
                </div>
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
                <label className="block font-bold text-[#94A3B8] mb-1">Responsable</label>
                <CreatableSelect
                  options={employees.map((emp) => ({ id: emp.id, name: emp.name }))}
                  value={leaderId}
                  onChange={(val) => setLeaderId(val)}
                  placeholder="Seleccionar colaborador..."
                />
              </div>
              <div>
                <label className="block font-bold text-[#94A3B8] mb-1">Cuenta Contable (PUC)</label>
                <CreatableSelect
                  options={[
                    { value: '5195 - Gastos Administrativos', label: '5195 - Gastos Administrativos' },
                    { value: '5295 - Gastos Operativos / Ventas', label: '5295 - Gastos Operativos / Ventas' },
                    { value: '5105 - Gastos de Personal', label: '5105 - Gastos de Personal' },
                  ]}
                  value={pucAccount}
                  onChange={(val) => setPucAccount(val || '5195 - Gastos Administrativos')}
                  placeholder="Cuenta PUC..."
                />
              </div>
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
