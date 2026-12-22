import React, { useState, useEffect } from 'react';
import { GitBranch, Wrench, Cable, Gauge, Truck, ArrowLeft, X } from 'lucide-react';
import { subscribeGranularCollection, saveGranularRecord } from '../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { useErp } from '../../core/storage/erpStore';
import { hasSubPermission } from '../../core/auth/rbac';
import { EamAssetsAndPlansTab } from './EamAssetsAndPlansTab';
import { WorkOrdersTab, WorkOrderPrefill } from './components/WorkOrdersTab';
import { EamCableInspectionsTab } from './EamCableInspectionsTab';
import { EamMetrologyTab } from './EamMetrologyTab';
import { EamFleetTab } from './EamFleetTab';
import type {
  CableInspectionRecord,
  EamWorkOrderRecord,
  FleetLogRecord,
  FleetVehicleRecord,
  MaintenancePlanRecord,
  MetrologyCalibrationRecord,
  StcAssetRecord,
} from './types';

type EamTabId = 'activos' | 'ots' | 'cables' | 'metrologia' | 'flota';

export const EamOperationsModule: React.FC = () => {
  const { projects, currentUser, navigationContext, clearNavigationContext, navigateWithContext, notify } = useErp();

  const [activeTab, setActiveTab] = useState<EamTabId>('activos');
  const [prefillOt, setPrefillOt] = useState<WorkOrderPrefill | null>(null);
  const [projectFilterId, setProjectFilterId] = useState('');

  const [assets, setAssets] = useState<StcAssetRecord[]>([]);
  const [plans, setPlans] = useState<MaintenancePlanRecord[]>([]);
  const [workOrders, setWorkOrders] = useState<EamWorkOrderRecord[]>([]);
  const [otCount, setOtCount] = useState(0);
  const [cableInspections, setCableInspections] = useState<CableInspectionRecord[]>([]);
  const [calibrations, setCalibrations] = useState<MetrologyCalibrationRecord[]>([]);
  const [vehicles, setVehicles] = useState<FleetVehicleRecord[]>([]);
  const [fleetLogs, setFleetLogs] = useState<FleetLogRecord[]>([]);

  useEffect(() => {
    const u1 = subscribeGranularCollection<StcAssetRecord>('assets', setAssets);
    const u2 = subscribeGranularCollection<MaintenancePlanRecord>('maintenance_plans', setPlans);
    const u3 = subscribeGranularCollection<EamWorkOrderRecord>('work_orders', setWorkOrders);
    const u4 = subscribeGranularCollection<CableInspectionRecord>('cable_inspections', setCableInspections);
    const u5 = subscribeGranularCollection<MetrologyCalibrationRecord>('metrology_calibrations', setCalibrations);
    const u6 = subscribeGranularCollection<FleetVehicleRecord>('fleet_vehicles', setVehicles);
    const u7 = subscribeGranularCollection<FleetLogRecord>('fleet_logs', setFleetLogs);
    const u8 = subscribeGranularCollection<any>(COLECCIONES_V3.ordenesTrabajo, (rows) => {
      setOtCount(rows.filter((r) => !r.isDeleted).length);
    });
    return () => { u1(); u2(); u3(); u4(); u5(); u6(); u7(); u8(); };
  }, []);

  useEffect(() => {
    if (!navigationContext) return;
    const { action, data } = navigationContext;
    if (action === 'filter_project') {
      setProjectFilterId(String(data?.projectId || ''));
      setActiveTab('ots');
      clearNavigationContext();
    } else if (action === 'open_metrology') {
      setActiveTab('metrologia');
      clearNavigationContext();
    } else if (action === 'open_fleet') {
      setActiveTab('flota');
      clearNavigationContext();
    } else if (action === 'open_cables') {
      setActiveTab('cables');
      clearNavigationContext();
    }
  }, [navigationContext, clearNavigationContext]);

  const handleGenerateWoFromPlan = async (plan: MaintenancePlanRecord, asset?: StcAssetRecord) => {
    const prj = projects.find((p) => p.id === (plan.projectId || asset?.projectId));
    const rec: EamWorkOrderRecord = {
      id: `ot-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber: `OT-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
      title: `Plan Preventivo: ${plan.name}`,
      type: plan.defaultWoType || 'Preventiva',
      status: 'abierta',
      assetId: plan.assetId,
      assetName: asset?.hierarchyPath || plan.assetName || plan.assetId,
      projectId: prj?.id,
      projectCode: prj?.code,
      planId: plan.id,
      downtimeHours: 0,
      createdByUserId: currentUser?.id || 'system',
      createdByName: currentUser?.name || 'Operaciones',
      createdAt: new Date().toISOString(),
    };
    await saveGranularRecord('work_orders', rec, currentUser?.name, 'GENERAR_OT_DESDE_PLAN');
    setActiveTab('ots');
    notify('success', 'OT generada desde Plan', `${rec.orderNumber} creada para ${rec.assetName}.`);
  };

  const filteredProject = projects.find((p) => p.id === projectFilterId);

  const tabs: Array<{ id: EamTabId; label: string; icon: React.ComponentType<{ size?: number }>; count: number }> = [
    { id: 'activos', label: 'Activos STC y Planes', icon: GitBranch, count: assets.length },
    { id: 'ots', label: 'Órdenes de Trabajo', icon: Wrench, count: otCount },
    { id: 'cables', label: 'Cables EN 12927', icon: Cable, count: cableInspections.length },
    { id: 'metrologia', label: 'Metrología', icon: Gauge, count: calibrations.length },
    { id: 'flota', label: 'Flota Vehicular', icon: Truck, count: vehicles.length },
  ];

  return (
    <div className="space-y-4 min-w-0">
      <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex overflow-x-auto min-w-0 gap-1.5">
          {tabs.filter((t) => hasSubPermission(currentUser?.role || '', 'eam', t.id)).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                  active ? 'bg-[#0B1E38] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon size={14} />
                <span>{t.label}</span>
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'}`}>
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {filteredProject && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateWithContext('proyectos', 'open_project', { projectId: filteredProject.id })}
              className="px-3 py-1.5 rounded-xl bg-sky-50 text-[#00668F] border border-sky-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft size={13} /> Volver a {filteredProject.code}
            </button>
            <button
              type="button"
              onClick={() => setProjectFilterId('')}
              className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
              title="Limpiar filtro de proyecto"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      {activeTab === 'activos' && (
        <EamAssetsAndPlansTab
          assets={assets}
          plans={plans}
          projectFilterId={projectFilterId}
          onGenerateWoFromPlan={handleGenerateWoFromPlan}
        />
      )}
      {activeTab === 'ots' && <WorkOrdersTab prefillOt={prefillOt} onClearPrefill={() => setPrefillOt(null)} />}
      {activeTab === 'cables' && <EamCableInspectionsTab inspections={cableInspections} />}
      {activeTab === 'metrologia' && <EamMetrologyTab calibrations={calibrations} />}
      {activeTab === 'flota' && <EamFleetTab vehicles={vehicles} logs={fleetLogs} />}
    </div>
  );
};

export default EamOperationsModule;
