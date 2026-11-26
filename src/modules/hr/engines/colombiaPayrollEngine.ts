/**
 * Motor Puro de Nómina Colombia, PILA, Retención Art. 383 ET y Liquidación Art. 64 CST
 * Sin dependencias de React, Firebase ni Math.random(); reutiliza calculateColombiaHourlyRateCOP.
 */

import { calculateColombiaHourlyRateCOP } from '../../eam/engines/eamEngine';
import type { ColombianContractType } from '../../../types';
import type {
  ArlRiskLevel,
  ColombiaPayrollParameters,
  ContractTerminationReason,
  OvertimeHoursInput,
  PayrollDeductionsBreakdown,
  PayrollEarningsBreakdown,
  PayrollEmployerBreakdown,
  PayrollProvisionsBreakdown,
} from '../../../types/hrPayroll';

export const DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025: ColombiaPayrollParameters = {
  year: 2025,
  smmlvCOP: 1_423_500,
  transportAllowanceCOP: 200_000,
  uvtCOP: 49_799,
  maxIbcSmmlv: 25,
  employeeHealthPct: 0.04,
  employerHealthPct: 0.085,
  exoneratedArt114ThresholdSmmlv: 10,
  employeePensionPct: 0.04,
  employerPensionPct: 0.12,
  arlRiskRates: {
    1: 0.00522,
    2: 0.01044,
    3: 0.02436,
    4: 0.0435,
    5: 0.0696,
  },
  parafiscales: {
    ccfPct: 0.04,
    senaPct: 0.02,
    icbfPct: 0.03,
  },
  provisions: {
    primaPct: 1 / 12,
    cesantiasPct: 1 / 12,
    interesesCesantiasAnnualPct: 0.12,
    vacacionesPct: 1 / 24,
  },
  laborFactor: 1.52,
  monthlyHoursLey2101: 210,
};

export function calculateOvertimeAndSurchargesCOP(
  hourlyRateCOP: number,
  hours: OvertimeHoursInput = {}
): number {
  const rate = Math.max(0, Number(hourlyRateCOP) || 0);
  if (rate <= 0) return 0;

  const total =
    (Number(hours.diurnaExtraHours) || 0) * rate * 1.25 +
    (Number(hours.nocturnaExtraHours) || 0) * rate * 1.75 +
    (Number(hours.nocturnaSurchargeHours) || 0) * rate * 0.35 +
    (Number(hours.sundayHolidayHours) || 0) * rate * 1.75 +
    (Number(hours.sundayHolidayDiurnaExtraHours) || 0) * rate * 2.0 +
    (Number(hours.sundayHolidayNocturnaExtraHours) || 0) * rate * 2.5;

  return Math.round(total);
}

/** Fondo de Solidaridad Pensional (Art. 27 Ley 100/1993) según múltiplos de SMMLV. */
export function calculateFspRate(ibcCOP: number, smmlvCOP: number): number {
  if (smmlvCOP <= 0 || ibcCOP < 4 * smmlvCOP) return 0;
  const ratio = ibcCOP / smmlvCOP;
  if (ratio < 16) return 0.01;
  if (ratio <= 17) return 0.012;
  if (ratio <= 18) return 0.014;
  if (ratio <= 19) return 0.016;
  if (ratio <= 20) return 0.018;
  return 0.02;
}

/** Retención en la fuente salarios Art. 383 ET (renta exenta 25% aplicada sobre base gravable). */
export function calculateWithholdingTaxArt383COP(
  netTaxableIncomeBeforeExemptCOP: number,
  uvtCOP: number = DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025.uvtCOP
): number {
  if (netTaxableIncomeBeforeExemptCOP <= 0 || uvtCOP <= 0) return 0;
  const maxExempt25 = Math.min(netTaxableIncomeBeforeExemptCOP * 0.25, (790 / 12) * uvtCOP);
  const taxableCOP = Math.max(0, netTaxableIncomeBeforeExemptCOP - maxExempt25);
  const uvt = taxableCOP / uvtCOP;

  if (uvt <= 95) return 0;
  let taxUvt = 0;
  if (uvt <= 150) {
    taxUvt = (uvt - 95) * 0.19;
  } else if (uvt <= 360) {
    taxUvt = (uvt - 150) * 0.28 + 10;
  } else if (uvt <= 640) {
    taxUvt = (uvt - 360) * 0.33 + 69;
  } else if (uvt <= 945) {
    taxUvt = (uvt - 640) * 0.35 + 162;
  } else if (uvt <= 2300) {
    taxUvt = (uvt - 945) * 0.37 + 268;
  } else {
    taxUvt = (uvt - 2300) * 0.39 + 770;
  }

  return Math.round(taxUvt * uvtCOP);
}

export interface PayrollCalculationInput {
  baseSalaryCOP: number;
  workedDays?: number;
  overtimeHours?: OvertimeHoursInput;
  overtimeAndSurchargesCOP?: number;
  bonusesAndOthersCOP?: number;
  otherDeductionsCOP?: number;
  arlRiskLevel?: ArlRiskLevel;
  isArt114Exonerated?: boolean;
  isIntegralSalary?: boolean;
}

export interface PayrollCalculationResult {
  hourlyRateCOP: number;
  earnings: PayrollEarningsBreakdown;
  deductions: PayrollDeductionsBreakdown;
  employerContributions: PayrollEmployerBreakdown;
  provisions: PayrollProvisionsBreakdown;
  netPayCOP: number;
  totalCompanyCostCOP: number;
}

export function calculateColombiaPayrollRun(
  input: PayrollCalculationInput,
  params: ColombiaPayrollParameters = DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025
): PayrollCalculationResult {
  const baseSalary = Math.max(0, Math.round(Number(input.baseSalaryCOP) || 0));
  const workedDays = Math.min(30, Math.max(0, Number(input.workedDays ?? 30)));
  const dayFactor = workedDays / 30;

  // Reutilización obligatoria de eamEngine.ts
  const hourlyRateCOP = calculateColombiaHourlyRateCOP(
    baseSalary,
    params.laborFactor,
    params.monthlyHoursLey2101
  );
  const plainHourlyRate = baseSalary > 0 ? baseSalary / params.monthlyHoursLey2101 : 0;

  const proportionalSalaryCOP = Math.round(baseSalary * dayFactor);
  const appliesTransport = !input.isIntegralSalary && baseSalary > 0 && baseSalary <= 2 * params.smmlvCOP;
  const transportAllowanceCOP = appliesTransport
    ? Math.round(params.transportAllowanceCOP * dayFactor)
    : 0;

  const overtimeAndSurchargesCOP =
    typeof input.overtimeAndSurchargesCOP === 'number'
      ? Math.max(0, Math.round(input.overtimeAndSurchargesCOP))
      : calculateOvertimeAndSurchargesCOP(plainHourlyRate, input.overtimeHours);

  const bonusesAndOthersCOP = Math.max(0, Math.round(Number(input.bonusesAndOthersCOP) || 0));
  const totalAccruedCOP =
    proportionalSalaryCOP + transportAllowanceCOP + overtimeAndSurchargesCOP + bonusesAndOthersCOP;

  const salaryBaseForIbc = proportionalSalaryCOP + overtimeAndSurchargesCOP + bonusesAndOthersCOP;
  const rawIbc = input.isIntegralSalary ? Math.round(salaryBaseForIbc * 0.7) : salaryBaseForIbc;
  const maxIbc = params.maxIbcSmmlv * params.smmlvCOP;
  const minIbc = salaryBaseForIbc > 0 ? Math.round(params.smmlvCOP * dayFactor) : 0;
  const ibcCOP = salaryBaseForIbc > 0 ? Math.min(maxIbc, Math.max(minIbc, rawIbc)) : 0;

  // Deducciones empleado
  const healthCOP = Math.round(ibcCOP * params.employeeHealthPct);
  const pensionCOP = Math.round(ibcCOP * params.employeePensionPct);
  const fspCOP = Math.round(ibcCOP * calculateFspRate(ibcCOP, params.smmlvCOP));
  const withholdingTaxCOP = calculateWithholdingTaxArt383COP(
    Math.max(0, salaryBaseForIbc - healthCOP - pensionCOP - fspCOP),
    params.uvtCOP
  );
  const otherDeductionsCOP = Math.max(0, Math.round(Number(input.otherDeductionsCOP) || 0));
  const totalDeductionsCOP =
    healthCOP + pensionCOP + fspCOP + withholdingTaxCOP + otherDeductionsCOP;

  // Aportes empleador y parafiscales (Art. 114-1 ET)
  const exoneratedArt114 =
    input.isArt114Exonerated !== false &&
    ibcCOP < params.exoneratedArt114ThresholdSmmlv * params.smmlvCOP;
  const employerHealthCOP = exoneratedArt114 ? 0 : Math.round(ibcCOP * params.employerHealthPct);
  const employerPensionCOP = Math.round(ibcCOP * params.employerPensionPct);
  const arlRiskLevel: ArlRiskLevel = input.arlRiskLevel || 3;
  const arlCOP = Math.round(ibcCOP * (params.arlRiskRates[arlRiskLevel] ?? params.arlRiskRates[3]));
  const ccfCOP = Math.round(ibcCOP * params.parafiscales.ccfPct);
  const senaCOP = exoneratedArt114 ? 0 : Math.round(ibcCOP * params.parafiscales.senaPct);
  const icbfCOP = exoneratedArt114 ? 0 : Math.round(ibcCOP * params.parafiscales.icbfPct);
  const totalEmployerCOP =
    employerHealthCOP + employerPensionCOP + arlCOP + ccfCOP + senaCOP + icbfCOP;

  // Provisiones prestaciones sociales
  const prestacionalBase = proportionalSalaryCOP + overtimeAndSurchargesCOP + transportAllowanceCOP;
  const primaCOP = input.isIntegralSalary ? 0 : Math.round(prestacionalBase * params.provisions.primaPct);
  const cesantiasCOP = input.isIntegralSalary
    ? 0
    : Math.round(prestacionalBase * params.provisions.cesantiasPct);
  const interesesCesantiasCOP = input.isIntegralSalary
    ? 0
    : Math.round(cesantiasCOP * params.provisions.interesesCesantiasAnnualPct);
  const vacacionesCOP = Math.round(
    (proportionalSalaryCOP + overtimeAndSurchargesCOP) * params.provisions.vacacionesPct
  );
  const totalProvisionsCOP = primaCOP + cesantiasCOP + interesesCesantiasCOP + vacacionesCOP;

  const netPayCOP = Math.max(0, totalAccruedCOP - totalDeductionsCOP);
  const totalCompanyCostCOP = totalAccruedCOP + totalEmployerCOP + totalProvisionsCOP;

  return {
    hourlyRateCOP,
    earnings: {
      proportionalSalaryCOP,
      transportAllowanceCOP,
      overtimeAndSurchargesCOP,
      bonusesAndOthersCOP,
      totalAccruedCOP,
    },
    deductions: {
      healthCOP,
      pensionCOP,
      fspCOP,
      withholdingTaxCOP,
      otherDeductionsCOP,
      totalDeductionsCOP,
    },
    employerContributions: {
      ibcCOP,
      healthCOP: employerHealthCOP,
      exoneratedArt114,
      pensionCOP: employerPensionCOP,
      arlRiskLevel,
      arlCOP,
      ccfCOP,
      senaCOP,
      icbfCOP,
      totalEmployerCOP,
    },
    provisions: {
      primaCOP,
      cesantiasCOP,
      interesesCesantiasCOP,
      vacacionesCOP,
      totalProvisionsCOP,
    },
    netPayCOP,
    totalCompanyCostCOP,
  };
}

export interface ContractSettlementInput {
  contractType: ColombianContractType;
  baseSalaryCOP: number;
  workedDaysTotal: number;
  cesantiasDays?: number;
  primaDays?: number;
  pendingVacationDays?: number;
  remainingFixedTermDays?: number;
  pendingSalaryCOP?: number;
  deductionsCOP?: number;
  terminationReason: ContractTerminationReason;
  isIntegralSalary?: boolean;
}

export interface ContractSettlementResult {
  transportAllowanceCOP: number;
  cesantiasCOP: number;
  interesesCesantiasCOP: number;
  primaCOP: number;
  vacacionesCOP: number;
  indemnizacionArt64COP: number;
  netSettlementCOP: number;
}

/** Liquidación definitiva de contrato laboral en Colombia (CST Art. 64, 249, 306, 186). */
export function calculateContractSettlement(
  input: ContractSettlementInput,
  params: ColombiaPayrollParameters = DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025
): ContractSettlementResult {
  const baseSalary = Math.max(0, Math.round(Number(input.baseSalaryCOP) || 0));
  const isIntegral = Boolean(input.isIntegralSalary);
  const appliesTransport = !isIntegral && baseSalary > 0 && baseSalary <= 2 * params.smmlvCOP;
  const transportAllowanceCOP = appliesTransport ? params.transportAllowanceCOP : 0;

  const workedDays = Math.max(0, Number(input.workedDaysTotal) || 0);
  const cesantiasDays = Math.max(0, Number(input.cesantiasDays ?? workedDays));
  const primaDays = Math.max(0, Number(input.primaDays ?? Math.min(workedDays, 180)));

  const prestacionalBase = baseSalary + transportAllowanceCOP;
  const cesantiasCOP = isIntegral ? 0 : Math.round((prestacionalBase * cesantiasDays) / 360);
  const interesesCesantiasCOP = isIntegral
    ? 0
    : Math.round((cesantiasCOP * cesantiasDays * 0.12) / 360);
  const primaCOP = isIntegral ? 0 : Math.round((prestacionalBase * primaDays) / 360);

  const vacacionesCOP =
    typeof input.pendingVacationDays === 'number'
      ? Math.round((baseSalary * Math.max(0, input.pendingVacationDays)) / 30)
      : Math.round((baseSalary * workedDays) / 720);

  let indemnizacionArt64COP = 0;
  if (input.terminationReason === 'sin_justa_causa' && baseSalary > 0) {
    const dailySalary = baseSalary / 30;
    if (input.contractType === 'termino_fijo' || input.contractType === 'obra_labor') {
      const remainingDays = Math.max(15, Number(input.remainingFixedTermDays) || 0);
      indemnizacionArt64COP = Math.round(dailySalary * remainingDays);
    } else if (input.contractType === 'termino_indefinido') {
      const years = workedDays / 360;
      const highEarner = baseSalary >= 10 * params.smmlvCOP;
      const firstYearDays = highEarner ? 20 : 30;
      const extraYearDays = highEarner ? 15 : 20;
      const indemnityDays =
        years <= 1 ? firstYearDays : firstYearDays + (years - 1) * extraYearDays;
      indemnizacionArt64COP = Math.round(dailySalary * indemnityDays);
    }
  }

  const pendingSalary = Math.max(0, Math.round(Number(input.pendingSalaryCOP) || 0));
  const deductions = Math.max(0, Math.round(Number(input.deductionsCOP) || 0));
  const netSettlementCOP = Math.max(
    0,
    cesantiasCOP +
      interesesCesantiasCOP +
      primaCOP +
      vacacionesCOP +
      indemnizacionArt64COP +
      pendingSalary -
      deductions
  );

  return {
    transportAllowanceCOP,
    cesantiasCOP,
    interesesCesantiasCOP,
    primaCOP,
    vacacionesCOP,
    indemnizacionArt64COP,
    netSettlementCOP,
  };
}
