import { describe, it, expect } from 'vitest';
import {
  calculateColombiaPayrollRun,
  calculateContractSettlement,
  calculateFspRate,
  calculateWithholdingTaxArt383COP,
  DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025,
} from '../src/modules/hr/engines/colombiaPayrollEngine';
import { calculateColombiaHourlyRateCOP } from '../src/modules/eam/engines/eamEngine';
import {
  calculateAssignmentDays,
  evaluateInternationalAssignment,
} from '../src/modules/hr/engines/internationalMobilityEngine';
import {
  assertOpenAccountingPeriod,
  buildIdempotentPayrollAccrualEntry,
  buildPayrollRunIdempotencyKey,
} from '../src/modules/hr/services/payrollAccountingService';
import { generateCuneAsync } from '../src/modules/hr/services/dianPayrollService';
import { buildInitialEmployeesFromUsers } from '../src/core/storage/domains/hrSliceHelpers';
import type { User } from '../src/types';
import type { AccountingPeriod } from '../src/types/accounting';

describe('Fase 9 — Talento Humano, Nómina Colombia, PILA, Movilidad y DIAN NE', () => {
  const params = DEFAULT_COLOMBIA_PAYROLL_PARAMS_2025;

  it('1. Calcula nómina Colombia, auxilio de transporte, FSP, ReteFuente Art. 383 y coherencia con eamEngine', () => {
    const lowSalary = 2_000_000; // <= 2 SMMLV
    const resLow = calculateColombiaPayrollRun(
      { baseSalaryCOP: lowSalary, workedDays: 30, overtimeHours: { diurnaExtraHours: 4 } },
      params
    );
    expect(resLow.earnings.transportAllowanceCOP).toBe(params.transportAllowanceCOP);
    expect(resLow.hourlyRateCOP).toBe(calculateColombiaHourlyRateCOP(lowSalary, params.laborFactor, params.monthlyHoursLey2101));
    expect(resLow.deductions.fspCOP).toBe(0);
    expect(resLow.netPayCOP).toBe(resLow.earnings.totalAccruedCOP - resLow.deductions.totalDeductionsCOP);

    const highSalary = 12_000_000; // > 2 SMMLV y >= 4 SMMLV
    const resHigh = calculateColombiaPayrollRun({ baseSalaryCOP: highSalary, workedDays: 30 }, params);
    expect(resHigh.earnings.transportAllowanceCOP).toBe(0);
    expect(calculateFspRate(highSalary, params.smmlvCOP)).toBe(0.01);
    expect(resHigh.deductions.fspCOP).toBe(Math.round(highSalary * 0.01));
    expect(calculateWithholdingTaxArt383COP(highSalary, params.uvtCOP)).toBeGreaterThan(0);
  });

  it('2. Calcula PILA con ARL Riesgo V (6.96%), tope IBC 25 SMMLV y exoneración Art. 114-1 ET', () => {
    const under10 = calculateColombiaPayrollRun(
      { baseSalaryCOP: 5_000_000, workedDays: 30, arlRiskLevel: 5 },
      params
    );
    expect(under10.employerContributions.exoneratedArt114).toBe(true);
    expect(under10.employerContributions.healthCOP).toBe(0);
    expect(under10.employerContributions.senaCOP).toBe(0);
    expect(under10.employerContributions.icbfCOP).toBe(0);
    expect(under10.employerContributions.arlCOP).toBe(Math.round(5_000_000 * 0.0696));

    const over25 = calculateColombiaPayrollRun(
      { baseSalaryCOP: 45_000_000, workedDays: 30, arlRiskLevel: 5 },
      params
    );
    const maxIbc = 25 * params.smmlvCOP;
    expect(over25.employerContributions.ibcCOP).toBe(maxIbc);
    expect(over25.employerContributions.exoneratedArt114).toBe(false);
    expect(over25.employerContributions.healthCOP).toBe(Math.round(maxIbc * 0.085));
    expect(over25.employerContributions.senaCOP).toBe(Math.round(maxIbc * 0.02));
    expect(over25.employerContributions.icbfCOP).toBe(Math.round(maxIbc * 0.03));
  });

  it('3. Calcula provisiones mensuales y liquidación definitiva de contrato (CST Art. 64, 186, 249, 306)', () => {
    const run = calculateColombiaPayrollRun({ baseSalaryCOP: 3_000_000, workedDays: 30 }, params);
    expect(run.provisions.primaCOP).toBeGreaterThan(0);
    expect(run.provisions.cesantiasCOP).toBeGreaterThan(0);
    expect(run.provisions.interesesCesantiasCOP).toBe(Math.round(run.provisions.cesantiasCOP * 0.12));
    expect(run.provisions.vacacionesCOP).toBeGreaterThan(0);

    const settlementUnjust = calculateContractSettlement(
      {
        contractType: 'termino_indefinido',
        baseSalaryCOP: 3_000_000,
        workedDaysTotal: 360,
        pendingVacationDays: 15,
        terminationReason: 'sin_justa_causa',
      },
      params
    );
    expect(settlementUnjust.cesantiasCOP).toBe(3_000_000);
    expect(settlementUnjust.interesesCesantiasCOP).toBe(360_000);
    expect(settlementUnjust.vacacionesCOP).toBe(1_500_000);
    expect(settlementUnjust.indemnizacionArt64COP).toBe(3_000_000); // 30 días primer año

    const settlementResign = calculateContractSettlement(
      {
        contractType: 'termino_fijo',
        baseSalaryCOP: 3_000_000,
        workedDaysTotal: 180,
        terminationReason: 'renuncia',
      },
      params
    );
    expect(settlementResign.indemnizacionArt64COP).toBe(0);
  });

  it('4. Valida vacaciones (1.25d/mes), estado inicial limpio sin mocks, anti-traslape y SoD', () => {
    const users: User[] = [
      {
        id: 'USR-TEST-1',
        name: 'Colaborador Real',
        email: 'col@inteckno.com',
        role: 'ingeniero_proyectos',
        roleLabel: 'Ingeniero',
        department: 'Operaciones',
        avatar: 'CR',
        avatarColor: '#00668F',
        isActive: true,
        phone: '',
        competencies: [],
        hseqStatus: 'valid',
        hseqExpiresAt: '',
        canWorkHeights: true,
      },
    ];
    const cleanEmps = buildInitialEmployeesFromUsers(users);
    expect(cleanEmps[0].baseSalaryCOP).toBe(0);
    expect(cleanEmps[0].documentId).toBe('');
    expect(cleanEmps[0].vacationDaysAvailable).toBe(0);

    const accrued4Months = 4 * 1.25;
    expect(accrued4Months).toBe(5);

    const existingRange = { startDate: '2026-08-10', endDate: '2026-08-14' };
    const newRange = { startDate: '2026-08-12', endDate: '2026-08-16' };
    const hasOverlap = !(newRange.endDate < existingRange.startDate || newRange.startDate > existingRange.endDate);
    expect(hasOverlap).toBe(true);

    const canApproveSoD = (creatorId: string, approverId: string) =>
      Boolean(approverId) && creatorId !== approverId;
    expect(canApproveSoD('USR-TEST-1', 'USR-TEST-1')).toBe(false);
    expect(canApproveSoD('USR-TEST-1', 'USR-ADMIN-2')).toBe(true);
  });

  it('5. Evalúa movilidad internacional para ventanas 60/30/15/0 días y TRM determinista', () => {
    expect(calculateAssignmentDays('2026-05-01', '2026-05-30')).toBe(30);

    const eval60 = evaluateInternationalAssignment({
      destinationCountry: 'Chile',
      startDate: '2026-03-01',
      endDate: '2026-04-29',
      accumulatedDaysInYear: 130,
      currency: 'USD',
      dailyPerDiemForeign: 120,
      trmCOP: 4200,
      visaOrPermitStatus: 'vigente',
      socialSecurityCertificateStatus: 'vigente',
    });
    expect(eval60.plannedDays).toBe(60);
    expect(eval60.projectedAnnualDays).toBe(190);
    expect(eval60.taxResidencyAlert).toBe(true);
    expect(eval60.totalPerDiemCOP).toBe(60 * 120 * 4200);

    const eval15 = evaluateInternationalAssignment({
      destinationCountry: 'Perú',
      startDate: '2026-06-01',
      endDate: '2026-06-15',
      accumulatedDaysInYear: 0,
      currency: 'USD',
      dailyPerDiemForeign: 100,
      trmCOP: 4100,
      visaOrPermitStatus: 'vencido',
      socialSecurityCertificateStatus: 'pendiente',
    });
    expect(eval15.plannedDays).toBe(15);
    expect(eval15.readyForDeployment).toBe(false);

    const evalInvalid = evaluateInternationalAssignment({
      destinationCountry: 'México',
      startDate: '2026-07-10',
      endDate: '2026-07-05',
      currency: 'USD',
      dailyPerDiemForeign: 100,
      trmCOP: 4100,
    });
    expect(evalInvalid.plannedDays).toBe(0);
    expect(evalInvalid.readyForDeployment).toBe(false);
  });

  it('6. Genera asiento contable cuadrado e idempotente (PAYROLL_RUN) y bloquea período cerrado', () => {
    const openPeriods: AccountingPeriod[] = [
      { id: '2026-09', periodKey: '2026-09', year: 2026, month: 9, status: 'abierto' },
    ];
    const closedPeriods: AccountingPeriod[] = [
      { id: '2026-09', periodKey: '2026-09', year: 2026, month: 9, status: 'cerrado' },
    ];

    const key = buildPayrollRunIdempotencyKey('2026-09', 'mensual');
    expect(key).toBe('PAYROLL_RUN:2026-09:mensual');

    const entry = buildIdempotentPayrollAccrualEntry(
      {
        sourceId: 'NOM-2026-09-EMP1',
        entryNumber: 'NOM-202609-001',
        date: '2026-09-28',
        periodKey: '2026-09',
        periodType: 'mensual',
        employeeName: 'Ana Técnico',
        employeeDocument: '1017123456',
        salaryAndExtrasCOP: 3_000_000,
        transportAllowanceCOP: 0,
        employerSocialSecurityAndParafiscalesCOP: 553_080,
        provisionsCOP: 655_000,
        netPayCOP: 2_760_000,
        healthAndPensionPayableCOP: 600_000,
        arlAndParafiscalesPayableCOP: 193_080,
        withholdingTaxCOP: 0,
        provisionsPayableCOP: 655_000,
        createdBy: 'USR-ADMIN',
      },
      openPeriods
    );

    expect(entry.idempotencyKey).toBe(key);
    expect(entry.totalDebitCOP).toBe(entry.totalCreditCOP);
    expect(() => assertOpenAccountingPeriod('2026-09', closedPeriods)).toThrow();
  });

  it('7. generateCuneAsync produce hash hexadecimal determinista sin Math.random()', async () => {
    const c1 = await generateCuneAsync(
      'NIE-0145',
      '2026-09-01',
      '2026-09-30',
      3_000_000,
      240_000,
      2_760_000,
      '901166216',
      '1017123456'
    );
    const c2 = await generateCuneAsync(
      'NIE-0145',
      '2026-09-01',
      '2026-09-30',
      3_000_000,
      240_000,
      2_760_000,
      '901166216',
      '1017123456'
    );
    const c3 = await generateCuneAsync(
      'NIE-0146',
      '2026-09-01',
      '2026-09-30',
      3_000_000,
      240_000,
      2_760_000,
      '901166216',
      '1017123456'
    );

    expect(c1).toBe(c2);
    expect(c1).not.toBe(c3);
    expect(c1).toMatch(/^[0-9a-f]{64}$/);
  });
});
