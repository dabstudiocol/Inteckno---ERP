/**
 * Motor puro EAM / CMMS para Sistemas de Transporte por Cable (STC).
 * Sin dependencias de React ni Firebase.
 */
import {
  evaluateInstrumentBlock,
  type InstrumentBlockEvaluation,
  type MetrologicalInstrumentInput,
} from '../../../utils/calibrationUtils';

export type EamWorkOrderType = 'Preventiva' | 'Correctiva' | 'NDT' | 'Emergencia STC <12h';
export type EamWorkOrderStatus = 'abierta' | 'en_ejecucion' | 'cerrada' | 'cancelada';

export interface EamWorkOrderInput {
  id: string;
  type: EamWorkOrderType;
  status: EamWorkOrderStatus;
  downtimeHours: number;
  createdAt?: string;
  closedAt?: string;
  slaTargetHours?: number;
}

export interface EamReliabilityKpis {
  totalFailures: number;
  totalDowntimeHours: number;
  horometerHours: number;
  mttrHours: number;
  mtbfHours: number;
  availabilityPct: number;
  hasOperatingHours: boolean;
}

export interface MaintenancePlanInput {
  id: string;
  name: string;
  triggerType: 'horometer' | 'calendar' | 'mixed';
  nextDueHorometer?: number;
  warningThresholdHours?: number;
  nextDueDate?: string;
  warningThresholdDays?: number;
}

export interface MaintenancePlanEvaluation {
  planId: string;
  status: 'vencido' | 'proximo' | 'vigente';
  isDue: boolean;
  remainingHours: number | null;
  daysRemaining: number | null;
  reason: string;
}

export interface WorkOrderSlaEvaluation {
  workOrderId: string;
  targetHours: number;
  elapsedHours: number;
  remainingHours: number;
  breached: boolean;
}

export interface WorkOrderMetrologyCheck {
  allowed: boolean;
  blockedInstruments: Array<{ id?: string; name?: string; serial?: string; evaluation: InstrumentBlockEvaluation }>;
  reason: string | null;
}

const DEFAULT_SLA_HOURS: Record<EamWorkOrderType, number> = {
  'Emergencia STC <12h': 12,
  Correctiva: 48,
  NDT: 72,
  Preventiva: 168,
};

function parseIsoDayMs(dateIso: string): number | null {
  const clean = dateIso.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const ms = new Date(`${clean}T00:00:00Z`).getTime();
  return Number.isNaN(ms) ? null : ms;
}

function getTodayIso(todayIso?: string): string {
  if (todayIso && /^\d{4}-\d{2}-\d{2}/.test(todayIso)) return todayIso.slice(0, 10);
  return new Date().toISOString().slice(0, 10);
}

/** Calcula MTBF, MTTR y Disponibilidad (%) usando horas reales de horómetro del período (sin constante 720h). */
export function computeEamReliabilityKpis(
  workOrders: EamWorkOrderInput[],
  horometerHours: number
): EamReliabilityKpis {
  const safeHours = Math.max(0, Number(horometerHours) || 0);
  const activeWos = workOrders.filter((wo) => wo.status !== 'cancelada');
  const totalFailures = activeWos.filter(
    (wo) => wo.type === 'Correctiva' || wo.type === 'Emergencia STC <12h'
  ).length;
  const totalDowntimeHours = activeWos.reduce((sum, wo) => sum + Math.max(0, Number(wo.downtimeHours) || 0), 0);
  const mttrHours = totalFailures > 0 ? totalDowntimeHours / totalFailures : 0;

  if (safeHours <= 0) {
    return { totalFailures, totalDowntimeHours, horometerHours: 0, mttrHours, mtbfHours: 0, availabilityPct: 0, hasOperatingHours: false };
  }

  const uptimeHours = Math.max(0, safeHours - totalDowntimeHours);
  const mtbfHours = totalFailures > 0 ? uptimeHours / totalFailures : safeHours;
  const availabilityPct = Math.min(100, Math.max(0, (uptimeHours / safeHours) * 100));

  return { totalFailures, totalDowntimeHours, horometerHours: safeHours, mttrHours, mtbfHours, availabilityPct, hasOperatingHours: true };
}

/** Evalúa vencimiento de planes de mantenimiento por horómetro, calendario o mixto. */
export function evaluateMaintenancePlan(
  plan: MaintenancePlanInput,
  currentHorometer: number,
  todayIso?: string
): MaintenancePlanEvaluation {
  const safeHorometer = Math.max(0, Number(currentHorometer) || 0);
  const warnHours = Math.max(0, plan.warningThresholdHours ?? 25);
  const warnDays = Math.max(0, plan.warningThresholdDays ?? 15);

  let remainingHours: number | null = null;
  let horometerDue = false;
  let horometerSoon = false;

  if ((plan.triggerType === 'horometer' || plan.triggerType === 'mixed') && typeof plan.nextDueHorometer === 'number') {
    remainingHours = plan.nextDueHorometer - safeHorometer;
    horometerDue = remainingHours <= 0;
    horometerSoon = remainingHours > 0 && remainingHours <= warnHours;
  }

  let daysRemaining: number | null = null;
  let calendarDue = false;
  let calendarSoon = false;

  if ((plan.triggerType === 'calendar' || plan.triggerType === 'mixed') && plan.nextDueDate) {
    const todayMs = parseIsoDayMs(getTodayIso(todayIso));
    const dueMs = parseIsoDayMs(plan.nextDueDate);
    if (todayMs !== null && dueMs !== null) {
      daysRemaining = Math.ceil((dueMs - todayMs) / 86400000);
      calendarDue = daysRemaining <= 0;
      calendarSoon = daysRemaining > 0 && daysRemaining <= warnDays;
    }
  }

  const isDue = horometerDue || calendarDue;
  const isSoon = !isDue && (horometerSoon || calendarSoon);
  const status: MaintenancePlanEvaluation['status'] = isDue ? 'vencido' : isSoon ? 'proximo' : 'vigente';

  let reason = 'Plan vigente';
  if (horometerDue) reason = `Vencido por horómetro (${remainingHours}h)`;
  else if (calendarDue) reason = `Vencido por calendario (${daysRemaining}d)`;
  else if (horometerSoon) reason = `Próximo por horómetro (${remainingHours}h restantes)`;
  else if (calendarSoon) reason = `Próximo por calendario (${daysRemaining}d restantes)`;

  return { planId: plan.id, status, isDue, remainingHours, daysRemaining, reason };
}

/** Calcula cumplimiento de SLA de una Orden de Trabajo (ej. Emergencia STC <12h). */
export function evaluateWorkOrderSla(wo: EamWorkOrderInput, referenceIso?: string): WorkOrderSlaEvaluation {
  const targetHours =
    typeof wo.slaTargetHours === 'number' && wo.slaTargetHours > 0 ? wo.slaTargetHours : DEFAULT_SLA_HOURS[wo.type];
  const startMs = wo.createdAt ? new Date(wo.createdAt).getTime() : NaN;
  const endMs = wo.closedAt ? new Date(wo.closedAt).getTime() : referenceIso ? new Date(referenceIso).getTime() : Date.now();
  const elapsedHours =
    !Number.isNaN(startMs) && !Number.isNaN(endMs)
      ? Math.max(0, (endMs - startMs) / 3600000)
      : Math.max(0, Number(wo.downtimeHours) || 0);

  return {
    workOrderId: wo.id,
    targetHours,
    elapsedHours,
    remainingHours: targetHours - elapsedHours,
    breached: wo.status !== 'cancelada' && elapsedHours > targetHours,
  };
}

/** Valida bloqueo de OT / END contra calibraciones metrológicas (fuera_tolerancia o vencido). */
export function validateWorkOrderMetrology(
  _woType: EamWorkOrderType,
  assignedInstruments: MetrologicalInstrumentInput[],
  todayIso?: string
): WorkOrderMetrologyCheck {
  const blockedInstruments: WorkOrderMetrologyCheck['blockedInstruments'] = [];
  for (const inst of assignedInstruments) {
    const evaluation = evaluateInstrumentBlock(inst, todayIso);
    if (evaluation.blocked) {
      blockedInstruments.push({ id: inst.id, name: inst.name, serial: inst.serial, evaluation });
    }
  }
  if (blockedInstruments.length > 0) {
    const first = blockedInstruments[0];
    return {
      allowed: false,
      blockedInstruments,
      reason: `${first.name || first.serial || 'Instrumento'}: ${first.evaluation.message}`,
    };
  }
  return { allowed: true, blockedInstruments: [], reason: null };
}

/** Costo hora laboral Colombia: (baseSalaryCOP * 1.52) / 210 (Ley 2101/2021). Sin salario -> 0. */
export function calculateColombiaHourlyRateCOP(
  baseSalaryCOP?: number | null,
  factor = 1.52,
  monthlyHours = 210
): number {
  const salary = Number(baseSalaryCOP) || 0;
  if (salary <= 0 || monthlyHours <= 0) return 0;
  return Math.round((salary * factor) / monthlyHours);
}

/** Valida SoD en aprobación de planillas de horas (alineado con firestore.rules). */
export function canApproveTimesheetEntry(
  entry: { userId: string },
  approver: { id: string; role: string }
): boolean {
  if (!approver.id) return false;
  if (approver.role === 'admin_sistemas') return true;
  const authorizedRoles = [
    'gerente_general',
    'gerente_administrativa',
    'gerente_proyectos',
    'lider_proyectos',
    'supervisor_tecnico',
  ];
  return authorizedRoles.includes(approver.role) && approver.id !== entry.userId;
}

/** Acumula horas y costo de mano de obra aprobados para una OT sin doble conteo. */
export function aggregateWorkOrderLabor(
  workOrderId: string,
  timesheets: Array<{
    workOrderId?: string;
    status: string;
    hours: number;
    totalCostCOP?: number;
    hourlyRateCOP?: number;
  }>
): { laborHoursTotal: number; laborCostCOP: number } {
  let laborHoursTotal = 0;
  let laborCostCOP = 0;
  for (const t of timesheets) {
    if (t.workOrderId !== workOrderId || t.status !== 'approved') continue;
    const hrs = Math.max(0, Number(t.hours) || 0);
    laborHoursTotal += hrs;
    laborCostCOP +=
      typeof t.totalCostCOP === 'number' && t.totalCostCOP > 0
        ? t.totalCostCOP
        : Math.round(hrs * (Number(t.hourlyRateCOP) || 0));
  }
  return { laborHoursTotal, laborCostCOP };
}

