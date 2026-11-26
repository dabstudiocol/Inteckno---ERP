import React, { useState, useMemo } from 'react';
import { GitBranch, Activity, CalendarClock, Plus, Wrench, Trash2 } from 'lucide-react';
import { saveGranularRecord, softDeleteGranularDoc } from '../../core/services/bloqueB2Repositories';
import { ingestScadaTelemetry } from '../../core/services/erpIntegrationsService';
import { useErp } from '../../core/storage/erpStore';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { evaluateMaintenancePlan, type EamWorkOrderType } from './engines/eamEngine';
import type { MaintenancePlanRecord, StcAssetRecord } from './types';

interface Props {
  assets: StcAssetRecord[];
  plans: MaintenancePlanRecord[];
  projectFilterId: string;
  onGenerateWoFromPlan: (plan: MaintenancePlanRecord, asset?: StcAssetRecord) => Promise<void>;
}

export const EamAssetsAndPlansTab: React.FC<Props> = ({
  assets,
  plans,
  projectFilterId,
  onGenerateWoFromPlan,
}) => {
  const { projects, currentUser, notify } = useErp();

  const [hierarchyPath, setHierarchyPath] = useState('');
  const [serial, setSerial] = useState('');
  const [parentAssetId, setParentAssetId] = useState('');
  const [horometer, setHorometer] = useState<number>(0);
  const [assetProjectId, setAssetProjectId] = useState(projectFilterId || '');

  const [planName, setPlanName] = useState('');
  const [planAssetId, setPlanAssetId] = useState('');
  const [triggerType, setTriggerType] = useState<'horometer' | 'calendar' | 'mixed'>('mixed');
  const [intervalHours, setIntervalHours] = useState<number>(0);
  const [nextDueDate, setNextDueDate] = useState('');
  const [defaultWoType, setDefaultWoType] = useState<EamWorkOrderType>('Preventiva');
  const [planToDelete, setPlanToDelete] = useState<MaintenancePlanRecord | null>(null);

  const visibleAssets = useMemo(
    () => (projectFilterId ? assets.filter((a) => !a.projectId || a.projectId === projectFilterId) : assets),
    [assets, projectFilterId]
  );

  const visiblePlans = useMemo(
    () => (projectFilterId ? plans.filter((p) => !p.projectId || p.projectId === projectFilterId) : plans),
    [plans, projectFilterId]
  );

  const assetOptions = useMemo(
    () => visibleAssets.map((a) => ({ id: a.id, value: a.id, label: `${a.hierarchyPath} (${a.serial})` })),
    [visibleAssets]
  );

  const projectOptions = useMemo(
    () => projects.map((p) => ({ id: p.id, value: p.id, label: `${p.code} — ${p.name}` })),
    [projects]
  );

  const handleCreateAsset = async () => {
    if (!hierarchyPath.trim() || !serial.trim()) {
      notify('warning', 'Campos requeridos', 'Ingresa la ruta jerárquica y el serial del activo STC.');
      return;
    }
    const telemetry = ingestScadaTelemetry({
      assetId: `ast-${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      horometerHours: horometer,
      cyclesCount: 0,
    });
    const rec: StcAssetRecord = {
      id: telemetry.assetId,
      hierarchyPath: hierarchyPath.trim(),
      parentAssetId: parentAssetId || undefined,
      serial: serial.trim(),
      horometer: telemetry.horometerHours,
      projectId: assetProjectId || projectFilterId || undefined,
      lastTelemetryAt: telemetry.timestamp,
    };
    await saveGranularRecord('assets', rec, currentUser?.name, 'CREAR_ACTIVO_STC');
    setHierarchyPath('');
    setSerial('');
    setParentAssetId('');
    setHorometer(0);
    notify('success', 'Activo registrado', `${rec.hierarchyPath} guardado con ${rec.horometer}h de horómetro.`);
  };

  const handleUpdateTelemetry = async (asset: StcAssetRecord) => {
    const telemetry = ingestScadaTelemetry({
      assetId: asset.id,
      timestamp: new Date().toISOString(),
      horometerHours: (Number(asset.horometer) || 0) + 12,
      cyclesCount: (Number(asset.cyclesCount) || 0) + 100,
    });
    await saveGranularRecord(
      'assets',
      { ...asset, horometer: telemetry.horometerHours, cyclesCount: telemetry.cyclesCount, lastTelemetryAt: telemetry.timestamp },
      currentUser?.name,
      'LECTURA_TELEMETRIA_SCADA'
    );
    notify('info', 'Telemetría SCADA', `${asset.serial}: horómetro actualizado a ${telemetry.horometerHours}h.`);
  };

  const handleCreatePlan = async () => {
    if (!planName.trim() || !planAssetId) {
      notify('warning', 'Campos requeridos', 'Define el nombre del plan y selecciona el activo asociado.');
      return;
    }
    const targetAsset = assets.find((a) => a.id === planAssetId);
    const currentH = Number(targetAsset?.horometer) || 0;
    const rec: MaintenancePlanRecord = {
      id: `pm-${crypto.randomUUID().slice(0, 8)}`,
      name: planName.trim(),
      assetId: planAssetId,
      assetName: targetAsset?.hierarchyPath || planAssetId,
      projectId: targetAsset?.projectId || projectFilterId || undefined,
      triggerType,
      intervalHours: intervalHours > 0 ? intervalHours : undefined,
      nextDueHorometer: intervalHours > 0 ? currentH + intervalHours : undefined,
      nextDueDate: nextDueDate || undefined,
      defaultWoType,
    };
    await saveGranularRecord('maintenance_plans', rec, currentUser?.name, 'CREAR_PLAN_MANTENIMIENTO');
    setPlanName('');
    setPlanAssetId('');
    setIntervalHours(0);
    setNextDueDate('');
    notify('success', 'Plan preventivo creado', `${rec.name} vinculado a ${rec.assetName}.`);
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
            <GitBranch size={16} className="text-[#00668F]" />
            Árbol Jerárquico de Activos STC y Telemetría de Horómetros
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Ruta jerárquica STC</label>
            <input
              value={hierarchyPath}
              onChange={(e) => setHierarchyPath(e.target.value)}
              placeholder="Ej. Línea 1 > Estación Motriz > Reductor"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Serial / Código</label>
            <input
              value={serial}
              onChange={(e) => setSerial(e.target.value)}
              placeholder="Ej. RED-STC-001"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <CreatableSelect
            label="Activo padre (opcional)"
            value={parentAssetId}
            onChange={setParentAssetId}
            options={assetOptions}
            placeholder="Raíz del sistema..."
            allowCreate={false}
          />
          <CreatableSelect
            label="Proyecto vinculado"
            value={assetProjectId}
            onChange={setAssetProjectId}
            options={projectOptions}
            placeholder="Global / Proyecto..."
            allowCreate={false}
          />
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Horómetro (h)</label>
              <input
                type="number"
                min={0}
                value={horometer || ''}
                placeholder="0"
                onChange={(e) => setHorometer(Number(e.target.value) || 0)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleCreateAsset}
              className="px-3.5 py-2 bg-[#0B1E38] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus size={14} /> Agregar
            </button>
          </div>
        </div>

        {visibleAssets.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
            No hay activos STC registrados todavía. Agrega el primer equipo o subsistema arriba.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {visibleAssets.map((a) => {
              const parent = assets.find((p) => p.id === a.parentAssetId);
              return (
                <div key={a.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#0B1E38] truncate">{a.hierarchyPath}</p>
                    <p className="text-[11px] text-slate-500">
                      Serial: <span className="font-semibold text-slate-700">{a.serial}</span>
                      {parent ? ` · Padre: ${parent.serial}` : ''} · Horómetro:{' '}
                      <span className="font-bold text-[#00668F]">{a.horometer}h</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUpdateTelemetry(a)}
                    className="px-2.5 py-1.5 rounded-lg bg-sky-50 text-[#00668F] border border-sky-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Activity size={12} /> +12h SCADA
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
            <CalendarClock size={16} className="text-[#00668F]" />
            Planes de Mantenimiento Preventivo (Horómetro / Calendario / Mixto)
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Nombre del plan</label>
            <input
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="Ej. Inspección mordazas cada 500h"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <CreatableSelect
            label="Activo STC"
            value={planAssetId}
            onChange={setPlanAssetId}
            options={assetOptions}
            placeholder="Seleccionar activo..."
            allowCreate={false}
          />
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Disparador</label>
            <select
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as 'horometer' | 'calendar' | 'mixed')}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
            >
              <option value="mixed">Mixto (Horómetro + Fecha)</option>
              <option value="horometer">Por Horómetro</option>
              <option value="calendar">Por Calendario</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Intervalo (horas)</label>
            <input
              type="number"
              min={0}
              value={intervalHours || ''}
              placeholder="0"
              onChange={(e) => setIntervalHours(Number(e.target.value) || 0)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Próxima fecha</label>
              <input
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleCreatePlan}
              className="px-3.5 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus size={14} /> Plan
            </button>
          </div>
        </div>

        {visiblePlans.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
            No existen planes preventivos creados. Registra un plan para activar alertas y generación de OTs.
          </div>
        ) : (
          <div className="space-y-2">
            {visiblePlans.map((plan) => {
              const asset = assets.find((a) => a.id === plan.assetId);
              const evalRes = evaluateMaintenancePlan(plan, Number(asset?.horometer) || 0);
              const badgeCls =
                evalRes.status === 'vencido'
                  ? 'bg-red-100 text-red-800'
                  : evalRes.status === 'proximo'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800';
              return (
                <div key={plan.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold text-[#0B1E38]">{plan.name}</p>
                    <p className="text-[11px] text-slate-500">
                      Activo: {asset?.hierarchyPath || plan.assetName || plan.assetId} · {evalRes.reason}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${badgeCls}`}>
                      {evalRes.status.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={() => onGenerateWoFromPlan(plan, asset)}
                      className="px-3 py-1.5 rounded-xl bg-[#0B1E38] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Wrench size={12} /> Generar OT desde Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanToDelete(plan)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Eliminar plan"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(planToDelete)}
        title="Eliminar plan de mantenimiento"
        itemName={planToDelete?.name}
        requireConfirmWord={true}
        onCancel={() => setPlanToDelete(null)}
        onConfirm={async () => {
          if (planToDelete) {
            await softDeleteGranularDoc('maintenance_plans', planToDelete.id, currentUser?.id || 'system', 'Eliminación de plan preventivo EAM');
            notify('info', 'Plan eliminado', `${planToDelete.name} fue retirado.`);
          }
          setPlanToDelete(null);
        }}
      />
    </div>
  );
};
