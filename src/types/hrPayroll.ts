/**
 * Tipos de Nómina Colombiana, PILA, Liquidación de Contratos y Movilidad Internacional
 * Fase 9A (F9A-1) — Inteckno ERP
 */

import type { ColombianContractType } from './index';

export type ArlRiskLevel = 1 | 2 | 3 | 4 | 5;

export interface ColombiaPayrollParameters {
  year: number;
  smmlvCOP: number;
  transportAllowanceCOP: number;
  uvtCOP: number;
  maxIbcSmmlv: number;
  employeeHealthPct: number;
  employerHealthPct: number;
  exoneratedArt114ThresholdSmmlv: number;
  employeePensionPct: number;
  employerPensionPct: number;
  arlRiskRates: Record<ArlRiskLevel, number>;
  parafiscales: {
    ccfPct: number;
    senaPct: number;
    icbfPct: number;
  };
  provisions: {
    primaPct: number;
    cesantiasPct: number;
    interesesCesantiasAnnualPct: number;
    vacacionesPct: number;
  };
  laborFactor: number;
  monthlyHoursLey2101: number;
}

export interface OvertimeHoursInput {
  diurnaExtraHours?: number; // 1.25
  nocturnaExtraHours?: number; // 1.75
  nocturnaSurchargeHours?: number; // 0.35
  sundayHolidayHours?: number; // 1.75 (0.75 recargo + 1.00 ordinario)
  sundayHolidayDiurnaExtraHours?: number; // 2.00
  sundayHolidayNocturnaExtraHours?: number; // 2.50
}

export interface PayrollEarningsBreakdown {
  proportionalSalaryCOP: number;
  transportAllowanceCOP: number;
  overtimeAndSurchargesCOP: number;
  bonusesAndOthersCOP: number;
  totalAccruedCOP: number;
}

export interface PayrollDeductionsBreakdown {
  healthCOP: number;
  pensionCOP: number;
  fspCOP: number;
  withholdingTaxCOP: number;
  otherDeductionsCOP: number;
  totalDeductionsCOP: number;
}

export interface PayrollEmployerBreakdown {
  ibcCOP: number;
  healthCOP: number;
  exoneratedArt114: boolean;
  pensionCOP: number;
  arlRiskLevel: ArlRiskLevel;
  arlCOP: number;
  ccfCOP: number;
  senaCOP: number;
  icbfCOP: number;
  totalEmployerCOP: number;
}

export interface PayrollProvisionsBreakdown {
  primaCOP: number;
  cesantiasCOP: number;
  interesesCesantiasCOP: number;
  vacacionesCOP: number;
  totalProvisionsCOP: number;
}

export type PayrollRunStatus = 'borrador' | 'aprobada' | 'pagada' | 'transmitida_dian';

export interface PayrollRunRecord {
  id: string;
  periodMonth: string; // YYYY-MM
  periodStart: string; // YYYY-MM-DD
  periodEnd: string; // YYYY-MM-DD
  employeeId: string;
  employeeName: string;
  employeeDocument: string;
  contractType?: ColombianContractType;
  workedDays: number;
  baseSalaryCOP: number;
  hourlyRateCOP: number;
  earnings: PayrollEarningsBreakdown;
  deductions: PayrollDeductionsBreakdown;
  employerContributions: PayrollEmployerBreakdown;
  provisions: PayrollProvisionsBreakdown;
  netPayCOP: number;
  totalCompanyCostCOP: number;
  status: PayrollRunStatus;
  dianCune?: string;
  journalEntryId?: string;
  projectId?: string;
  costCenter?: string;
  createdBy: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

export type ContractTerminationReason =
  | 'renuncia'
  | 'mutuo_acuerdo'
  | 'terminacion_obra_o_plazo'
  | 'sin_justa_causa'
  | 'con_justa_causa';

export type ContractSettlementStatus = 'borrador' | 'aprobada' | 'pagada';

export interface ContractSettlementRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeDocument: string;
  contractType: ColombianContractType;
  hireDate: string;
  terminationDate: string;
  terminationReason: ContractTerminationReason;
  baseSalaryCOP: number;
  transportAllowanceCOP: number;
  workedDaysTotal: number;
  pendingVacationDays: number;
  cesantiasCOP: number;
  interesesCesantiasCOP: number;
  primaCOP: number;
  vacacionesCOP: number;
  indemnizacionArt64COP: number;
  pendingSalaryCOP: number;
  deductionsCOP: number;
  netSettlementCOP: number;
  status: ContractSettlementStatus;
  journalEntryId?: string;
  projectId?: string;
  costCenter?: string;
  createdBy: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
}

export type AssignmentCurrency = 'USD' | 'EUR' | 'PEN' | 'CLP' | 'MXN' | 'COP';
export type InternationalAssignmentStatus = 'planeada' | 'en_curso' | 'finalizada' | 'cancelada';

export interface InternationalAssignmentRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeDocument: string;
  destinationCountry: string;
  destinationCity?: string;
  projectId?: string;
  costCenter?: string;
  startDate: string;
  endDate: string;
  plannedDays: number;
  accumulatedDaysInYear: number;
  currency: AssignmentCurrency;
  dailyPerDiemForeign: number;
  trmCOP: number;
  totalPerDiemCOP: number;
  taxResidencyAlert: boolean;
  socialSecurityCertificateStatus: 'vigente' | 'pendiente' | 'no_aplica';
  visaOrPermitStatus: 'vigente' | 'en_tramite' | 'vencido' | 'no_requiere';
  status: InternationalAssignmentStatus;
  notes?: string;
  createdBy: string;
  createdAt: string;
}
