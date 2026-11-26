import React, { useState, useMemo } from 'react';
import { Truck, AlertTriangle, CheckCircle2, Plus, ClipboardList, Trash2 } from 'lucide-react';
import { saveGranularRecord, softDeleteGranularDoc } from '../../core/services/bloqueB2Repositories';
import { formatCOP } from '../../core/services/trmService';
import { useErp } from '../../core/storage/erpStore';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { SmartEmployeeSelect } from '../../components/common/SmartEmployeeSelect';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { evaluateFleetVehicleLegalStatus } from './engines/fleetEngine';
import type { FleetLogRecord, FleetVehicleRecord } from './types';

interface Props {
  vehicles: FleetVehicleRecord[];
  logs: FleetLogRecord[];
}

export const EamFleetTab: React.FC<Props> = ({ vehicles, logs }) => {
  const { projects, currentUser, notify } = useErp();

  const [plate, setPlate] = useState('');
  const [brandModel, setBrandModel] = useState('');
  const [soatExpiry, setSoatExpiry] = useState('');
  const [rtmExpiry, setRtmExpiry] = useState('');
  const [policyExpiry, setPolicyExpiry] = useState('');
  const [driverId, setDriverId] = useState('');
  const [driverName, setDriverName] = useState('');
  const [projectId, setProjectId] = useState('');
  const [odometerKm, setOdometerKm] = useState<number>(0);

  const [logVehicleId, setLogVehicleId] = useState('');
  const [logType, setLogType] = useState<FleetLogRecord['logType']>('combustible');
  const [logOdometer, setLogOdometer] = useState<number>(0);
  const [logCostCOP, setLogCostCOP] = useState<number>(0);
  const [logNotes, setLogNotes] = useState('');
  const [vehicleToDelete, setVehicleToDelete] = useState<FleetVehicleRecord | null>(null);

  const projectOptions = useMemo(
    () => projects.map((p) => ({ id: p.id, value: p.id, label: `${p.code} — ${p.name}` })),
    [projects]
  );
  const vehicleOptions = useMemo(
    () => vehicles.map((v) => ({ id: v.id, value: v.id, label: `${v.plate} — ${v.brandModel}` })),
    [vehicles]
  );

  const handleCreateVehicle = async () => {
    if (!plate.trim() || !brandModel.trim()) {
      notify('warning', 'Campos requeridos', 'Ingresa la placa y marca/modelo del vehículo.');
      return;
    }
    const prj = projects.find((p) => p.id === projectId);
    const rec: FleetVehicleRecord = {
      id: `veh-${crypto.randomUUID().slice(0, 8)}`,
      plate: plate.trim().toUpperCase(),
      brandModel: brandModel.trim(),
      soatExpiry,
      rtmExpiry,
      policyExpiry,
      assignedDriverId: driverId || undefined,
      assignedDriverName: driverName || undefined,
      assignedProjectId: prj?.id,
      assignedProjectCode: prj?.code,
      currentOdometerKm: odometerKm,
    };
    await saveGranularRecord('fleet_vehicles', rec, currentUser?.name, 'CREAR_VEHICULO_FLOTA');
    setPlate('');
    setBrandModel('');
    setSoatExpiry('');
    setRtmExpiry('');
    setPolicyExpiry('');
    setDriverId('');
    setDriverName('');
    setProjectId('');
    setOdometerKm(0);
    notify('success', 'Vehículo registrado', `${rec.plate} incorporado al maestro de flota.`);
  };

  const handleAddLog = async () => {
    const veh = vehicles.find((v) => v.id === logVehicleId);
    if (!veh) {
      notify('warning', 'Vehículo requerido', 'Selecciona un vehículo para registrar en la bitácora.');
      return;
    }
    const evalLegal = evaluateFleetVehicleLegalStatus(veh);
    if (evalLegal.isBlocked) {
      notify('urgent', 'Vehículo bloqueado legalmente', `${veh.plate}: documentos vencidos (${evalLegal.expiredDocs.join(', ')}).`);
      return;
    }

    const log: FleetLogRecord = {
      id: `flog-${crypto.randomUUID().slice(0, 8)}`,
      vehicleId: veh.id,
      plate: veh.plate,
      logType,
      date: new Date().toISOString().slice(0, 10),
      odometerKm: logOdometer,
      costCOP: logCostCOP,
      notes: logNotes.trim() || `Registro de ${logType}`,
    };
    await saveGranularRecord('fleet_logs', log, currentUser?.name, 'REGISTRAR_BITACORA_FLOTA');
    if (logOdometer > (veh.currentOdometerKm || 0)) {
      await saveGranularRecord('fleet_vehicles', { ...veh, currentOdometerKm: logOdometer }, currentUser?.name, 'ACTUALIZAR_ODOMETRO');
    }
    setLogOdometer(0);
    setLogCostCOP(0);
    setLogNotes('');
    notify('success', 'Bitácora registrada', `${veh.plate}: ${logType} guardado.`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
          <Truck size={16} className="text-[#00668F]" /> Maestro de Flota Vehicular y Control Legal (SOAT / RTM / Pólizas)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Placa</label>
            <input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="Ej. ABC123" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs uppercase" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Marca / Modelo</label>
            <input value={brandModel} onChange={(e) => setBrandModel(e.target.value)} placeholder="Ej. Toyota Hilux 4x4" className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <SmartEmployeeSelect
            label="Conductor asignado"
            value={driverId}
            onChange={(id, obj) => {
              setDriverId(id);
              setDriverName(obj?.name || '');
            }}
            placeholder="Seleccionar conductor..."
          />
          <CreatableSelect label="Proyecto asignado" value={projectId} onChange={setProjectId} options={projectOptions} placeholder="Proyecto..." allowCreate={false} />
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Vencimiento SOAT</label>
            <input type="date" value={soatExpiry} onChange={(e) => setSoatExpiry(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Vencimiento RTM</label>
            <input type="date" value={rtmExpiry} onChange={(e) => setRtmExpiry(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Vencimiento Póliza</label>
            <input type="date" value={policyExpiry} onChange={(e) => setPolicyExpiry(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Odómetro (km)</label>
              <input type="number" min={0} value={odometerKm || ''} placeholder="0" onChange={(e) => setOdometerKm(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            </div>
            <button type="button" onClick={handleCreateVehicle} className="px-3.5 py-2 bg-[#0B1E38] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0">
              <Plus size={14} /> Vehículo
            </button>
          </div>
        </div>
      </div>

      {vehicles.length === 0 ? (
        <div className="bg-white rounded-2xl p-6 text-center border border-dashed border-slate-200 text-xs text-slate-500">
          No hay vehículos registrados en flota.
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          {vehicles.map((v) => {
            const legal = evaluateFleetVehicleLegalStatus(v);
            const badgeCls =
              legal.operationalStatus === 'bloqueado_legal'
                ? 'bg-red-100 text-red-800'
                : legal.operationalStatus === 'alerta_preventiva'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800';
            return (
              <div key={v.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-extrabold text-[#0B1E38]">{v.plate} · {v.brandModel}</p>
                  <p className="text-[11px] text-slate-500">
                    Conductor: {v.assignedDriverName || 'Sin asignar'} · Proyecto: {v.assignedProjectCode || 'Disponible'} · Odómetro: {(v.currentOdometerKm || 0).toLocaleString('es-CO')} km
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold flex items-center gap-1 ${badgeCls}`}>
                    {legal.isBlocked ? <AlertTriangle size={11} /> : <CheckCircle2 size={11} />}
                    {legal.isBlocked
                      ? `BLOQUEADO LEGAL (${legal.expiredDocs.join(', ')})`
                      : legal.operationalStatus === 'alerta_preventiva'
                        ? `ALERTA (${[...legal.alerts30d, ...legal.alerts60d].join(', ')})`
                        : 'OPERATIVO'}
                  </span>
                  {currentUser?.role === 'admin_sistemas' && (
                    <button type="button" onClick={() => setVehicleToDelete(v)} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer" title="Eliminar vehículo">
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
          <ClipboardList size={16} className="text-[#00668F]" /> Bitácora de Combustible y Mantenimiento
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
          <CreatableSelect label="Vehículo" value={logVehicleId} onChange={setLogVehicleId} options={vehicleOptions} placeholder="Seleccionar placa..." allowCreate={false} />
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Tipo</label>
            <select value={logType} onChange={(e) => setLogType(e.target.value as FleetLogRecord['logType'])} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold">
              <option value="combustible">Combustible</option>
              <option value="mantenimiento">Mantenimiento</option>
              <option value="inspeccion">Inspección Preoperacional</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Odómetro (km)</label>
            <input type="number" min={0} value={logOdometer || ''} placeholder="0" onChange={(e) => setLogOdometer(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 mb-1">Valor (COP)</label>
            <input type="number" min={0} value={logCostCOP || ''} placeholder="0" onChange={(e) => setLogCostCOP(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div className="flex gap-2 items-end">
            <input value={logNotes} onChange={(e) => setLogNotes(e.target.value)} placeholder="Observaciones..." className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <button type="button" onClick={handleAddLog} className="px-3.5 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer shrink-0">
              Guardar
            </button>
          </div>
        </div>
        {logs.length > 0 && (
          <div className="space-y-1.5 pt-2">
            {logs.slice(0, 10).map((l) => (
              <div key={l.id} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs flex justify-between items-center">
                <span className="font-semibold text-[#0B1E38]">{l.date} · {l.plate} ({l.logType}) — {l.notes}</span>
                <span className="font-bold text-[#00668F]">{formatCOP(l.costCOP)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(vehicleToDelete)}
        title="Eliminar vehículo de flota"
        itemName={vehicleToDelete ? `${vehicleToDelete.plate} (${vehicleToDelete.brandModel})` : undefined}
        requireConfirmWord={true}
        onCancel={() => setVehicleToDelete(null)}
        onConfirm={async () => {
          if (vehicleToDelete) {
            await softDeleteGranularDoc('fleet_vehicles', vehicleToDelete.id, currentUser?.id || 'system', 'Retiro de vehículo de flota EAM');
            notify('info', 'Vehículo retirado', `${vehicleToDelete.plate} eliminado de flota.`);
          }
          setVehicleToDelete(null);
        }}
      />
    </div>
  );
};
