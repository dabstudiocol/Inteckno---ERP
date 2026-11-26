import React, { useState, useMemo } from 'react';
import { Wrench, AlertTriangle, CheckCircle2, PackageMinus, Plus, ShieldAlert } from 'lucide-react';
import { saveGranularRecord, recordKardexAndStockAtomic } from '../../core/services/bloqueB2Repositories';
import { applyProjectCostEntry } from '../../core/services/projectFinancialEngine';
import { formatCOP } from '../../core/services/trmService';
import { useErp } from '../../core/storage/erpStore';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import {
  computeEamReliabilityKpis,
  evaluateWorkOrderSla,
  validateWorkOrderMetrology,
  aggregateWorkOrderLabor,
  type EamWorkOrderType,
} from './engines/eamEngine';
import type { EamWorkOrderRecord, MetrologyCalibrationRecord, StcAssetRecord } from './types';

interface Props {
  workOrders: EamWorkOrderRecord[];
  assets: StcAssetRecord[];
  calibrations: MetrologyCalibrationRecord[];
  projectFilterId: string;
}

export const EamWorkOrdersTab: React.FC<Props> = ({
  workOrders,
  assets,
  calibrations,
  projectFilterId,
}) => {
  const { projects, products, timesheets, currentUser, updateProject, notify } = useErp();

  const [title, setTitle] = useState('');
  const [woType, setWoType] = useState<EamWorkOrderType>('Preventiva');
  const [assetId, setAssetId] = useState('');
  const [projectId, setProjectId] = useState(projectFilterId || '');
  const [instrumentId, setInstrumentId] = useState('');
  const [downtimeHours, setDowntimeHours] = useState<number>(0);

  const [partWoId, setPartWoId] = useState('');
  const [partSku, setPartSku] = useState('');
  const [partWarehouseId, setPartWarehouseId] = useState('wh-central');
  const [partQty, setPartQty] = useState<number>(0);

  const visibleWos = useMemo(
    () => (projectFilterId ? workOrders.filter((w) => w.projectId === projectFilterId) : workOrders),
    [workOrders, projectFilterId]
  );

  const totalHorometerHours = useMemo(() => {
    const scoped = projectFilterId ? assets.filter((a) => !a.projectId || a.projectId === projectFilterId) : assets;
    return scoped.reduce((sum, a) => sum + (Number(a.horometer) || 0), 0);
  }, [assets, projectFilterId]);

  const kpis = useMemo(
    () => computeEamReliabilityKpis(visibleWos, totalHorometerHours),
    [visibleWos, totalHorometerHours]
  );

  const assetOptions = useMemo(
    () => assets.map((a) => ({ id: a.id, value: a.id, label: `${a.hierarchyPath} (${a.serial})` })),
    [assets]
  );
  const projectOptions = useMemo(
    () => projects.map((p) => ({ id: p.id, value: p.id, label: `${p.code} — ${p.name}` })),
    [projects]
  );
  const instrumentOptions = useMemo(
    () => calibrations.map((c) => ({ id: c.id, value: c.id, label: `${c.name} (${c.serial})` })),
    [calibrations]
  );
  const productOptions = useMemo(
    () => products.map((p) => ({ id: p.sku, value: p.sku, label: `${p.sku} — ${p.name} (Disp: ${p.realStock})` })),
    [products]
  );

  const handleCreateWo = async () => {
    if (!title.trim() || !assetId) {
      notify('warning', 'Campos requeridos', 'Ingresa el título de la OT y selecciona el activo STC.');
      return;
    }
    const selectedInstruments = instrumentId
      ? calibrations.filter((c) => c.id === instrumentId)
      : [];
    const metroCheck = validateWorkOrderMetrology(woType, selectedInstruments);
    if (!metroCheck.allowed) {
      notify('urgent', 'Bloqueo Metrológico', metroCheck.reason || 'Instrumento bloqueado.');
      return;
    }

    const asset = assets.find((a) => a.id === assetId);
    const prj = projects.find((p) => p.id === (projectId || projectFilterId));
    const rec: EamWorkOrderRecord = {
      id: `ot-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber: `OT-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
      title: title.trim(),
      type: woType,
      status: 'abierta',
      assetId,
      assetName: asset?.hierarchyPath || assetId,
      projectId: prj?.id,
      projectCode: prj?.code,
      downtimeHours,
      requiredInstrumentIds: instrumentId ? [instrumentId] : [],
      consumedParts: [],
      createdByUserId: currentUser?.id || 'system',
      createdByName: currentUser?.name || 'Operaciones',
      createdAt: new Date().toISOString(),
    };
    await saveGranularRecord('work_orders', rec, currentUser?.name, 'CREAR_OT_EAM');
    setTitle('');
    setDowntimeHours(0);
    setInstrumentId('');
    notify('success', 'OT creada', `${rec.orderNumber} radicada en estado abierta.`);
  };

  const handleConsumePart = async () => {
    const wo = workOrders.find((w) => w.id === partWoId);
    const prod = products.find((p) => p.sku === partSku);
    if (!wo || !prod || partQty <= 0) {
      notify('warning', 'Datos incompletos', 'Selecciona OT abierta, repuesto y cantidad mayor a 0.');
      return;
    }
    const unitCostCOP = Number(prod.costPriceCOP) || 0;
    const totalCostCOP = Math.round(unitCostCOP * partQty);

    await recordKardexAndStockAtomic({
      warehouseId: partWarehouseId || 'wh-central',
      sku: prod.sku,
      productId: prod.id,
      productName: prod.name,
      deltaQty: -partQty,
      unitCost: unitCostCOP,
      type: 'CONSUMO_OT_EAM',
      referenceId: wo.orderNumber || wo.id,
      actorName: currentUser?.name || 'Operaciones EAM',
      actorUserId: currentUser?.id,
    });

    if (wo.projectId) {
      const targetPrj = projects.find((p) => p.id === wo.projectId);
      if (targetPrj) {
        const res = applyProjectCostEntry(targetPrj, {
          originType: 'DIRECT_ADJUSTMENT',
          originId: wo.id,
          originLineId: `eam-part-${prod.sku}-${crypto.randomUUID().slice(0, 6)}`,
          entryNature: 'ACTUAL',
          category: 'repuestos_fabricacion',
          concept: `Consumo Repuesto OT ${wo.orderNumber} — ${prod.name} (x${partQty})`,
          unit: prod.unit || 'unid',
          quantity: partQty,
          unitCostCOP,
          totalCostCOP,
          costType: 'directo',
          date: new Date().toISOString().slice(0, 10),
          observations: `Imputado automáticamente desde EAM (${wo.assetName}).`,
        });
        updateProject(targetPrj.id, {
          costMatrix: res.project.costMatrix,
          actualCostAC: res.project.actualCostAC,
          cpi: res.project.cpi,
        });
      }
    }

    const nextParts = [
      ...(wo.consumedParts || []),
      { sku: prod.sku, name: prod.name, warehouseId: partWarehouseId || 'wh-central', qty: partQty, unitCostCOP },
    ];
    await saveGranularRecord('work_orders', { ...wo, consumedParts: nextParts }, currentUser?.name, 'CONSUMO_OT_EAM');
    setPartQty(0);
    setPartSku('');
    notify('success', 'Repuesto consumido', `${prod.sku} (x${partQty}) descontado atómicamente de bodega.`);
  };

  const handleCloseWo = async (wo: EamWorkOrderRecord) => {
    const isAdmin = currentUser?.role === 'admin_sistemas';
    if (!isAdmin && wo.createdByUserId && wo.createdByUserId === currentUser?.id) {
      notify('urgent', 'Segregación de Funciones (SoD)', 'El creador de la OT no puede cerrarla salvo rol Administrador.');
      return;
    }
    const assignedInsts = (wo.requiredInstrumentIds || [])
      .map((id) => calibrations.find((c) => c.id === id))
      .filter((c): c is MetrologyCalibrationRecord => Boolean(c));
    const metroCheck = validateWorkOrderMetrology(wo.type, assignedInsts);
    if (!metroCheck.allowed) {
      notify('urgent', 'Bloqueo Metrológico al Cierre', metroCheck.reason || 'Instrumento fuera de tolerancia o vencido.');
      return;
    }
    await saveGranularRecord(
      'work_orders',
      {
        ...wo,
        status: 'cerrada',
        closedByUserId: currentUser?.id || 'system',
        closedByName: currentUser?.name || 'Supervisor',
        closedAt: new Date().toISOString(),
      },
      currentUser?.name,
      'CERRAR_OT_EAM'
    );
    notify('success', 'OT cerrada', `${wo.orderNumber} cerrada con validación SoD y metrológica.`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-bold text-slate-500">MTBF (Horómetro real)</p>
          <p className="text-lg font-extrabold text-[#0B1E38]">
            {kpis.hasOperatingHours ? `${kpis.mtbfHours.toFixed(1)} h` : 'Sin horómetros'}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-bold text-slate-500">MTTR</p>
          <p className="text-lg font-extrabold text-[#00668F]">{kpis.mttrHours.toFixed(1)} h</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-3.5">
          <p className="text-[11px] font-bold text-slate-500">Disponibilidad STC</p>
          <p className="text-lg font-extrabold text-emerald-700">
            {kpis.hasOperatingHours ? `${kpis.availabilityPct.toFixed(2)}%` : '0.00%'}
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
          <Wrench size={16} className="text-[#00668F]" /> Nueva Orden de Trabajo (OT)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Descripción / Título OT</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Inspección MRT cable portador"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <CreatableSelect label="Activo STC" value={assetId} onChange={setAssetId} options={assetOptions} placeholder="Seleccionar activo..." allowCreate={false} />
          <CreatableSelect label="Proyecto (opcional)" value={projectId} onChange={setProjectId} options={projectOptions} placeholder="Imputar a proyecto..." allowCreate={false} />
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Tipo de OT</label>
            <select value={woType} onChange={(e) => setWoType(e.target.value as EamWorkOrderType)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
              <option value="Preventiva">Preventiva</option>
              <option value="Correctiva">Correctiva</option>
              <option value="NDT">Ensayo No Destructivo (END)</option>
              <option value="Emergencia STC <12h">Emergencia STC (&lt;12h SLA)</option>
            </select>
          </div>
          <CreatableSelect label="Instrumento metrológico (opcional)" value={instrumentId} onChange={setInstrumentId} options={instrumentOptions} placeholder="Validar calibración..." allowCreate={false} />
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Parada (h)</label>
              <input type="number" min={0} value={downtimeHours || ''} placeholder="0" onChange={(e) => setDowntimeHours(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            </div>
            <button type="button" onClick={handleCreateWo} className="px-3.5 py-2 bg-[#0B1E38] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0">
              <Plus size={14} /> Crear OT
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
          <PackageMinus size={16} className="text-[#00668F]" /> Consumo Atómico de Repuestos en OT
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <CreatableSelect
            label="OT abierta / en ejecución"
            value={partWoId}
            onChange={setPartWoId}
            options={visibleWos.filter((w) => w.status === 'abierta' || w.status === 'en_ejecucion').map((w) => ({ id: w.id, value: w.id, label: `${w.orderNumber} — ${w.title}` }))}
            placeholder="Seleccionar OT..."
            allowCreate={false}
          />
          <CreatableSelect label="Repuesto de bodega" value={partSku} onChange={setPartSku} options={productOptions} placeholder="Buscar SKU..." allowCreate={false} />
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Bodega</label>
            <input value={partWarehouseId} onChange={(e) => setPartWarehouseId(e.target.value)} placeholder="wh-central" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Cantidad</label>
              <input type="number" min={0} value={partQty || ''} placeholder="0" onChange={(e) => setPartQty(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            </div>
            <button type="button" onClick={handleConsumePart} className="px-3.5 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer shrink-0">
              Imputar
            </button>
          </div>
        </div>
      </div>

      {visibleWos.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 text-center border border-dashed border-slate-200 text-xs text-slate-500">
          No hay Órdenes de Trabajo registradas para el filtro actual.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          {visibleWos.map((wo) => {
            const sla = evaluateWorkOrderSla(wo);
            const partsCost = (wo.consumedParts || []).reduce((s, p) => s + p.qty * p.unitCostCOP, 0);
            const { laborHoursTotal, laborCostCOP } = aggregateWorkOrderLabor(wo.id, timesheets);
            return (
              <div key={wo.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-extrabold text-[#0B1E38]">
                    {wo.orderNumber} · {wo.title}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {wo.type} · Activo: {wo.assetName}
                    {wo.projectCode ? ` · Proyecto: ${wo.projectCode}` : ''}
                    {partsCost > 0 ? ` · Repuestos: ${formatCOP(partsCost)}` : ''}
                    {laborHoursTotal > 0 ? ` · Mano de obra: ${laborHoursTotal}h (${formatCOP(laborCostCOP)})` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {sla.breached && (
                    <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-extrabold flex items-center gap-1">
                      <AlertTriangle size={11} /> SLA Vencido ({sla.targetHours}h)
                    </span>
                  )}
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${wo.status === 'cerrada' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'}`}>
                    {wo.status.toUpperCase()}
                  </span>
                  {(wo.status === 'abierta' || wo.status === 'en_ejecucion') && (
                    <button
                      type="button"
                      onClick={() => handleCloseWo(wo)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCircle2 size={12} /> Cerrar OT
                    </button>
                  )}
                  {wo.status === 'cerrada' && (
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <ShieldAlert size={11} /> Cerrada por {wo.closedByName || wo.closedByUserId}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
