/**
 * Motor puro de gestión legal y preventiva de Flota Vehicular.
 * Sin dependencias de React ni Firebase.
 */

export type FleetOperationalStatus = 'operativo' | 'alerta_preventiva' | 'bloqueado_legal';
export type FleetDocAlertLevel = 'vigente' | 'alerta_60d' | 'alerta_30d' | 'vencido' | 'no_registrado';

export interface FleetVehicleInput {
  id: string;
  plate: string;
  soatExpiry?: string;
  rtmExpiry?: string;
  policyExpiry?: string;
}

export interface FleetDocumentStatus {
  document: 'SOAT' | 'RTM' | 'Póliza';
  expiryDate?: string;
  daysRemaining: number | null;
  level: FleetDocAlertLevel;
}

export interface FleetLegalEvaluation {
  vehicleId: string;
  plate: string;
  operationalStatus: FleetOperationalStatus;
  isBlocked: boolean;
  expiredDocs: string[];
  alerts30d: string[];
  alerts60d: string[];
  documentStatuses: FleetDocumentStatus[];
}

function getTodayIso(todayIso?: string): string {
  if (todayIso && /^\d{4}-\d{2}-\d{2}/.test(todayIso)) return todayIso.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

function evaluateDocument(
  document: FleetDocumentStatus['document'],
  expiryDate: string | undefined,
  todayIso: string
): FleetDocumentStatus {
  const clean = expiryDate?.trim().slice(0, 10);
  if (!clean || !/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return { document, expiryDate, daysRemaining: null, level: 'no_registrado' };
  }

  const todayMs = new Date(`${todayIso}T00:00:00Z`).getTime();
  const expiryMs = new Date(`${clean}T00:00:00Z`).getTime();
  const daysRemaining = Math.ceil((expiryMs - todayMs) / (1000 * 3600 * 24));

  let level: FleetDocAlertLevel = 'vigente';
  if (daysRemaining <= 0) level = 'vencido';
  else if (daysRemaining <= 30) level = 'alerta_30d';
  else if (daysRemaining <= 60) level = 'alerta_60d';

  return { document, expiryDate: clean, daysRemaining, level };
}

/**
 * Evalúa bloqueos legales (SOAT, RTM, pólizas vencidas -> 'bloqueado_legal') y alertas tempranas 30/60 días.
 */
export function evaluateFleetVehicleLegalStatus(
  vehicle: FleetVehicleInput,
  todayIso?: string
): FleetLegalEvaluation {
  const refToday = getTodayIso(todayIso);
  const documentStatuses: FleetDocumentStatus[] = [
    evaluateDocument('SOAT', vehicle.soatExpiry, refToday),
    evaluateDocument('RTM', vehicle.rtmExpiry, refToday),
    evaluateDocument('Póliza', vehicle.policyExpiry, refToday),
  ];

  const expiredDocs = documentStatuses
    .filter((d) => d.level === 'vencido')
    .map((d) => d.document);
  const alerts30d = documentStatuses
    .filter((d) => d.level === 'alerta_30d')
    .map((d) => `${d.document} (${d.daysRemaining}d)`);
  const alerts60d = documentStatuses
    .filter((d) => d.level === 'alerta_60d')
    .map((d) => `${d.document} (${d.daysRemaining}d)`);

  const isBlocked = expiredDocs.length > 0;
  const operationalStatus: FleetOperationalStatus = isBlocked
    ? 'bloqueado_legal'
    : alerts30d.length > 0 || alerts60d.length > 0
      ? 'alerta_preventiva'
      : 'operativo';

  return {
    vehicleId: vehicle.id,
    plate: vehicle.plate,
    operationalStatus,
    isBlocked,
    expiredDocs,
    alerts30d,
    alerts60d,
    documentStatuses,
  };
}
