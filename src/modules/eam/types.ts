import type { EamWorkOrderStatus, EamWorkOrderType } from './engines/eamEngine';
import type { CableCorrosionLevel, CableDiscardVerdict } from './engines/cableEn12927Engine';

export interface StcAssetRecord {
  id: string;
  hierarchyPath: string;
  parentAssetId?: string;
  serial: string;
  horometer: number;
  projectId?: string;
  cyclesCount?: number;
  lastTelemetryAt?: string;
  _version?: number;
}

export interface MaintenancePlanRecord {
  id: string;
  name: string;
  assetId: string;
  assetName?: string;
  projectId?: string;
  triggerType: 'horometer' | 'calendar' | 'mixed';
  intervalHours?: number;
  nextDueHorometer?: number;
  nextDueDate?: string;
  defaultWoType: EamWorkOrderType;
  _version?: number;
}

export interface WorkOrderPartConsumption {
  sku: string;
  name: string;
  warehouseId: string;
  qty: number;
  unitCostCOP: number;
}

export interface EamWorkOrderRecord {
  id: string;
  orderNumber: string;
  title: string;
  type: EamWorkOrderType;
  status: EamWorkOrderStatus;
  assetId: string;
  assetName: string;
  projectId?: string;
  projectCode?: string;
  planId?: string;
  downtimeHours: number;
  requiredInstrumentIds?: string[];
  consumedParts?: WorkOrderPartConsumption[];
  createdByUserId: string;
  createdByName?: string;
  createdAt: string;
  closedByUserId?: string;
  closedByName?: string;
  closedAt?: string;
  _version?: number;
}

export interface CableSpliceRecord {
  id: string;
  date: string;
  type: 'empalme' | 'recorte';
  lengthMeters: number;
  notes?: string;
}

export interface CableInspectionRecord {
  id: string;
  reelCode: string;
  lengthMeters: number;
  brokenWires6d: number;
  brokenWires30d: number;
  lmaPct: number;
  nominalDiameterMm?: number;
  measuredDiameterMm?: number;
  diameterReductionPct?: number;
  corrosionLevel: CableCorrosionLevel;
  strandBreak?: boolean;
  discardVerdict: CableDiscardVerdict;
  inspectionDate: string;
  inspectorName?: string;
  spliceHistory?: CableSpliceRecord[];
  _version?: number;
}

export interface MetrologyCalibrationRecord {
  id: string;
  name: string;
  serial: string;
  labName: string;
  traceabilityStandard?: 'ONAC' | 'ILAC' | 'NIST';
  validUntil: string;
  asFoundStatus: 'en_tolerancia' | 'fuera_tolerancia';
  certificateEdmsId?: string;
  _version?: number;
}

export interface FleetVehicleRecord {
  id: string;
  plate: string;
  brandModel: string;
  soatExpiry: string;
  rtmExpiry: string;
  policyExpiry: string;
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedProjectId?: string;
  assignedProjectCode?: string;
  currentOdometerKm?: number;
  _version?: number;
}

export interface FleetLogRecord {
  id: string;
  vehicleId: string;
  plate: string;
  logType: 'combustible' | 'mantenimiento' | 'inspeccion';
  date: string;
  odometerKm: number;
  costCOP: number;
  notes: string;
  _version?: number;
}
