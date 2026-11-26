import { describe, it, expect } from 'vitest';
import {
  computeEamReliabilityKpis,
  evaluateMaintenancePlan,
  evaluateWorkOrderSla,
  validateWorkOrderMetrology,
  calculateColombiaHourlyRateCOP,
  canApproveTimesheetEntry,
  aggregateWorkOrderLabor,
} from '../src/modules/eam/engines/eamEngine';
import { evaluateCableEn12927 } from '../src/modules/eam/engines/cableEn12927Engine';
import { evaluateFleetVehicleLegalStatus } from '../src/modules/eam/engines/fleetEngine';
import { isInstrumentBlocked, evaluateInstrumentBlock } from '../src/utils/calibrationUtils';
import { checkMetrologyDispatchBlock } from '../src/core/services/remissionOperationsService';

describe('Fase 6 OLA 6A — Motores EAM, Cables EN 12927, Flota y Metrología', () => {
  it('calcula MTBF, MTTR y Disponibilidad (%) usando horometerHours reales sin constante 720', () => {
    const empty = computeEamReliabilityKpis([], 0);
    expect(empty.hasOperatingHours).toBe(false);
    expect(empty.mtbfHours).toBe(0);
    expect(empty.availabilityPct).toBe(0);

    const kpis = computeEamReliabilityKpis(
      [
        { id: 'OT-1', type: 'Correctiva', status: 'cerrada', downtimeHours: 10 },
        { id: 'OT-2', type: 'Emergencia STC <12h', status: 'cerrada', downtimeHours: 5 },
        { id: 'OT-3', type: 'Preventiva', status: 'cerrada', downtimeHours: 5 },
      ],
      200
    );
    expect(kpis.hasOperatingHours).toBe(true);
    expect(kpis.totalFailures).toBe(2);
    expect(kpis.totalDowntimeHours).toBe(20);
    expect(kpis.mttrHours).toBe(10);
    expect(kpis.mtbfHours).toBe(90);
    expect(kpis.availabilityPct).toBeCloseTo(90, 2);
  });

  it('evalúa vencimiento de planes de mantenimiento (horometer, calendar, mixed) y SLA de OTs', () => {
    const duePlan = evaluateMaintenancePlan(
      { id: 'PM-1', name: 'Inspección Mordazas', triggerType: 'mixed', nextDueHorometer: 1000, nextDueDate: '2026-12-30' },
      1020,
      '2026-11-26'
    );
    expect(duePlan.status).toBe('vencido');
    expect(duePlan.isDue).toBe(true);

    const slaBreached = evaluateWorkOrderSla({
      id: 'OT-EMG-1',
      type: 'Emergencia STC <12h',
      status: 'en_ejecucion',
      downtimeHours: 14,
      createdAt: '2026-11-26T00:00:00Z',
    }, '2026-11-26T14:00:00Z');
    expect(slaBreached.targetHours).toBe(12);
    expect(slaBreached.breached).toBe(true);
  });

  it('evalúa criterios normativos EN 12927 para cables de acero', () => {
    expect(
      evaluateCableEn12927({
        reelCode: 'CAB-01',
        brokenWires6d: 0,
        brokenWires30d: 1,
        lmaPct: 1.5,
        diameterReductionPct: 0.5,
        corrosionLevel: 'ninguna',
      }).discardVerdict
    ).toBe('APTO');

    expect(
      evaluateCableEn12927({
        reelCode: 'CAB-02',
        brokenWires6d: 3,
        brokenWires30d: 4,
        lmaPct: 5.5,
        diameterReductionPct: 2,
        corrosionLevel: 'moderada',
      }).discardVerdict
    ).toBe('OBSERVACION');

    const discard = evaluateCableEn12927({
      reelCode: 'CAB-03',
      brokenWires6d: 7,
      brokenWires30d: 10,
      lmaPct: 11,
      diameterReductionPct: 4,
      corrosionLevel: 'superficial',
    });
    expect(discard.discardVerdict).toBe('DESCARTE_OBLIGATORIO');
    expect(discard.requiresImmediateLockout).toBe(true);
  });

  it('evalúa bloqueos legales de flota (SOAT, RTM, Póliza) y alertas 30/60 días', () => {
    const blocked = evaluateFleetVehicleLegalStatus(
      { id: 'VEH-1', plate: 'ABC123', soatExpiry: '2026-11-20', rtmExpiry: '2027-05-01', policyExpiry: '2027-01-10' },
      '2026-11-26'
    );
    expect(blocked.operationalStatus).toBe('bloqueado_legal');
    expect(blocked.isBlocked).toBe(true);
    expect(blocked.expiredDocs).toContain('SOAT');

    const alert = evaluateFleetVehicleLegalStatus(
      { id: 'VEH-2', plate: 'XYZ987', soatExpiry: '2026-12-15', rtmExpiry: '2027-01-15', policyExpiry: '2027-08-01' },
      '2026-11-26'
    );
    expect(alert.operationalStatus).toBe('alerta_preventiva');
    expect(alert.alerts30d.length).toBe(1);
    expect(alert.alerts60d.length).toBe(1);
  });

  it('unifica evaluación metrológica en calibrationUtils y bloquea OT/Remisión si fuera_tolerancia o vencido', () => {
    expect(isInstrumentBlocked({ serial: 'SN-1', validUntil: '2026-12-31', asFoundStatus: 'en_tolerancia' }, '2026-11-26')).toBe(false);
    expect(isInstrumentBlocked({ serial: 'SN-2', validUntil: '2026-12-31', asFoundStatus: 'fuera_tolerancia' }, '2026-11-26')).toBe(true);
    expect(evaluateInstrumentBlock({ serial: 'SN-3', validUntil: '2026-10-01', asFoundStatus: 'en_tolerancia' }, '2026-11-26').reason).toBe('vencido');

    const woCheck = validateWorkOrderMetrology('NDT', [{ id: 'M-1', name: 'Equipo MRT', serial: 'MRT-01', validUntil: '2026-12-31', asFoundStatus: 'fuera_tolerancia' }], '2026-11-26');
    expect(woCheck.allowed).toBe(false);

    const remCheck = checkMetrologyDispatchBlock(
      [],
      [{ productId: 'M-1', sku: 'MRT-01' }],
      [{ id: 'M-1', name: 'Equipo MRT', serial: 'MRT-01', validUntil: '2026-12-31', asFoundStatus: 'fuera_tolerancia' }],
      '2026-11-26'
    );
    expect(remCheck.hasExpiredTools).toBe(true);
  });

  it('aplica SoD en cierre de OT y aprobación de timesheets (mismo usuario bloqueado salvo admin_sistemas)', () => {
    const canCloseWorkOrder = (createdByUserId: string, actor: { id: string; role: string }) =>
      actor.role === 'admin_sistemas' || (Boolean(actor.id) && actor.id !== createdByUserId);

    expect(canCloseWorkOrder('USR-10', { id: 'USR-10', role: 'supervisor_tecnico' })).toBe(false);
    expect(canCloseWorkOrder('USR-10', { id: 'USR-05', role: 'supervisor_tecnico' })).toBe(true);
    expect(canCloseWorkOrder('USR-10', { id: 'USR-10', role: 'admin_sistemas' })).toBe(true);

    expect(canApproveTimesheetEntry({ userId: 'USR-10' }, { id: 'USR-10', role: 'lider_proyectos' })).toBe(false);
    expect(canApproveTimesheetEntry({ userId: 'USR-10' }, { id: 'USR-10', role: 'admin_sistemas' })).toBe(true);
    expect(canApproveTimesheetEntry({ userId: 'USR-10' }, { id: 'USR-05', role: 'gerente_proyectos' })).toBe(true);
    expect(canApproveTimesheetEntry({ userId: 'USR-10' }, { id: 'USR-05', role: 'tecnico_stc' })).toBe(false);
  });

  it('calcula tarifa hora Colombia estricta (1.52 / 210) y acumula mano de obra en OT sin doble conteo', () => {
    expect(calculateColombiaHourlyRateCOP(2100000)).toBe(15200);
    expect(calculateColombiaHourlyRateCOP(0)).toBe(0);
    expect(calculateColombiaHourlyRateCOP(undefined)).toBe(0);

    const labor = aggregateWorkOrderLabor('ot-100', [
      { workOrderId: 'ot-100', status: 'approved', hours: 4, hourlyRateCOP: 15200, totalCostCOP: 60800 },
      { workOrderId: 'ot-100', status: 'approved', hours: 2, hourlyRateCOP: 15200 },
      { workOrderId: 'ot-100', status: 'submitted', hours: 8, hourlyRateCOP: 15200 },
      { workOrderId: 'ot-200', status: 'approved', hours: 5, hourlyRateCOP: 15200 },
    ]);
    expect(labor.laborHoursTotal).toBe(6);
    expect(labor.laborCostCOP).toBe(91200);
  });
});
