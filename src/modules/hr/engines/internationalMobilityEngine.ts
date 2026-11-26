/**
 * Motor Puro de Movilidad Internacional, Viáticos (Per Diem) y Control Migratorio / Fiscal
 * Sin dependencias de React ni Firebase; acepta TRM opcional para ser 100% determinista en tests.
 */

import { getStoredTRM } from '../../../core/services/trmService';
import type {
  AssignmentCurrency,
  InternationalAssignmentRecord,
} from '../../../types/hrPayroll';

const TAX_RESIDENCY_DAYS_THRESHOLD = 183;

export function calculateAssignmentDays(startDate: string, endDate: string): number {
  const start = new Date(`${(startDate || '').slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${(endDate || '').slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return 0;
  return Math.floor(diffMs / 86_400_000) + 1;
}

export interface InternationalMobilityInput {
  destinationCountry: string;
  startDate: string;
  endDate: string;
  accumulatedDaysInYear?: number;
  currency: AssignmentCurrency;
  dailyPerDiemForeign: number;
  trmCOP?: number;
  socialSecurityCertificateStatus?: InternationalAssignmentRecord['socialSecurityCertificateStatus'];
  visaOrPermitStatus?: InternationalAssignmentRecord['visaOrPermitStatus'];
}

export interface InternationalMobilityEvaluation {
  plannedDays: number;
  projectedAnnualDays: number;
  trmCOP: number;
  totalPerDiemForeign: number;
  totalPerDiemCOP: number;
  taxResidencyAlert: boolean;
  complianceAlerts: string[];
  readyForDeployment: boolean;
}

export function evaluateInternationalAssignment(
  input: InternationalMobilityInput
): InternationalMobilityEvaluation {
  const plannedDays = calculateAssignmentDays(input.startDate, input.endDate);
  const priorDays = Math.max(0, Math.round(Number(input.accumulatedDaysInYear) || 0));
  const projectedAnnualDays = priorDays + plannedDays;

  const resolvedTrm =
    input.currency === 'COP'
      ? 1
      : typeof input.trmCOP === 'number' && input.trmCOP > 0
      ? input.trmCOP
      : getStoredTRM();

  const dailyForeign = Math.max(0, Number(input.dailyPerDiemForeign) || 0);
  const totalPerDiemForeign = Math.round(dailyForeign * plannedDays * 100) / 100;
  const totalPerDiemCOP = Math.round(totalPerDiemForeign * resolvedTrm);
  const taxResidencyAlert = projectedAnnualDays >= TAX_RESIDENCY_DAYS_THRESHOLD;

  const complianceAlerts: string[] = [];
  if (taxResidencyAlert) {
    complianceAlerts.push(
      `Alerta de residencia fiscal (${projectedAnnualDays} días acumulados >= ${TAX_RESIDENCY_DAYS_THRESHOLD} días en ${input.destinationCountry}).`
    );
  }
  if (input.visaOrPermitStatus === 'vencido' || input.visaOrPermitStatus === 'en_tramite') {
    complianceAlerts.push(
      `Permiso migratorio/visa en estado "${input.visaOrPermitStatus}" para ${input.destinationCountry}.`
    );
  }
  if (input.socialSecurityCertificateStatus === 'pendiente') {
    complianceAlerts.push(
      'Certificado de cobertura de seguridad social internacional / ARL exterior pendiente.'
    );
  }
  if (plannedDays <= 0) {
    complianceAlerts.push('Rango de fechas de asignación internacional inválido.');
  }

  const readyForDeployment =
    plannedDays > 0 &&
    input.visaOrPermitStatus !== 'vencido' &&
    input.socialSecurityCertificateStatus !== 'pendiente';

  return {
    plannedDays,
    projectedAnnualDays,
    trmCOP: resolvedTrm,
    totalPerDiemForeign,
    totalPerDiemCOP,
    taxResidencyAlert,
    complianceAlerts,
    readyForDeployment,
  };
}
