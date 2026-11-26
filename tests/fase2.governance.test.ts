import { describe, it, expect } from 'vitest';
import { canUserAccessModule, resolveCanonicalModuleId } from '../src/core/auth/rbac';
import {
  calculateArcoDeadline,
  checkThirdPartyCompliance,
} from '../src/core/services/complianceGateService';
import { findScheduleConflicts } from '../src/core/services/scheduleUtils';
import { calculateDealScore } from '../src/core/services/dealScoringService';
import type { DueDiligenceRecord } from '../src/types/compliance';
import type { CalendarEvent, Opportunity } from '../src/types';

describe('Fase 2 — RBAC, SoD y Alias Canónicos', () => {
  it('resuelve todos los alias principales de App.tsx a su ID canónico', () => {
    const expectedAliases: Record<string, string> = {
      users: 'usuarios-ti',
      usuarios: 'usuarios-ti',
      payroll: 'nomina',
      invoices: 'contabilidad',
      actas: 'contabilidad',
      'firma-electronica': 'contabilidad',
      solped: 'requisiciones',
      gantt: 'planeacion',
      wbs: 'planeacion',
      timesheet: 'registro-horas',
      compliance: 'cumplimiento',
      sagrilaft: 'cumplimiento',
      'habeas-data': 'cumplimiento',
      chat: 'conversaciones',
      mensajes: 'conversaciones',
    };

    for (const [alias, canonical] of Object.entries(expectedAliases)) {
      expect(resolveCanonicalModuleId(alias)).toBe(canonical);
    }
  });

  it('aplica Segregación de Funciones (SoD) en usuarios-ti, contador_externo y oficial_cumplimiento', () => {
    expect(canUserAccessModule('coord_talento_humano', 'usuarios-ti')).toBe(false);
    expect(canUserAccessModule('coord_talento_humano', 'users')).toBe(false);
    expect(canUserAccessModule('admin_sistemas', 'usuarios-ti')).toBe(true);

    expect(canUserAccessModule('contador_externo', 'conversaciones')).toBe(false);
    expect(canUserAccessModule('contador_externo', 'cargos')).toBe(false);
    expect(canUserAccessModule('contador_externo', 'contabilidad')).toBe(true);
    expect(canUserAccessModule('contador_externo', 'perfil')).toBe(true);

    expect(canUserAccessModule('oficial_cumplimiento', 'cumplimiento')).toBe(true);
    expect(canUserAccessModule('oficial_cumplimiento', 'sagrilaft')).toBe(true);
    expect(canUserAccessModule('oficial_cumplimiento', 'habeas-data')).toBe(true);
    expect(canUserAccessModule('tecnico_stc', 'cumplimiento')).toBe(false);
    expect(canUserAccessModule('tecnico_stc', 'solped')).toBe(true);
  });
});

describe('Fase 2 — SAGRILAFT/PTEE Gate & Plazos ARCO (Ley 1581)', () => {
  const baseRecord: DueDiligenceRecord = {
    id: 'DD-1',
    entityId: '900111222',
    entityName: 'Proveedor Andino S.A.S.',
    entityDocument: '900111222',
    counterpartyType: 'supplier',
    status: 'APROBADO',
    beneficialOwners: [],
    originOfFundsDeclared: true,
    screeningChecks: [],
    riskLevel: 'bajo',
    expiresAt: '2027-12-31',
    createdBy: 'Oficial',
    createdAt: '2026-11-01T10:00:00Z',
  };

  it('checkThirdPartyCompliance valida estado APROBADO y vigencia', () => {
    const now = new Date('2026-11-25T12:00:00Z');
    expect(checkThirdPartyCompliance('900111222', [baseRecord], now).allowed).toBe(true);

    for (const badStatus of ['PENDIENTE', 'EN_VERIFICACION', 'ALERTA', 'RECHAZADO'] as const) {
      const res = checkThirdPartyCompliance(
        '900111222',
        [{ ...baseRecord, status: badStatus }],
        now
      );
      expect(res.allowed).toBe(false);
    }

    const expiredRes = checkThirdPartyCompliance(
      '900111222',
      [{ ...baseRecord, expiresAt: '2026-11-01' }],
      now
    );
    expect(expiredRes.allowed).toBe(false);
    expect(checkThirdPartyCompliance('999999', [baseRecord], now).allowed).toBe(false);
  });

  it('calculateArcoDeadline calcula 10 días hábiles para consulta y 15 para rectificacion/supresion/revocatoria', () => {
    // Lunes 2026-11-02 -> +10 días hábiles = Lunes 2026-11-16
    expect(calculateArcoDeadline('2026-11-02T10:00:00Z', 'consulta')).toBe('2026-11-16');
    // Lunes 2026-11-02 -> +15 días hábiles = Lunes 2026-11-23
    expect(calculateArcoDeadline('2026-11-02T10:00:00Z', 'rectificacion')).toBe('2026-11-23');
    expect(calculateArcoDeadline('2026-11-02T10:00:00Z', 'supresion')).toBe('2026-11-23');
    expect(calculateArcoDeadline('2026-11-02T10:00:00Z', 'revocatoria')).toBe('2026-11-23');
  });
});

describe('Fase 2 — Utilidades Puras (scheduleUtils & dealScoringService)', () => {
  it('findScheduleConflicts detecta traslapes de horario y participante', () => {
    const existing: CalendarEvent[] = [
      {
        id: 'EVT-1',
        title: 'Inspección Cable',
        date: '2026-11-26',
        time: '09:00',
        startTime: '09:00',
        endTime: '11:00',
        location: 'Medellín',
        type: 'visita_campo',
        attendees: ['Ing. Carlos'],
        attendeeIds: ['USR-1'],
        creatorId: 'USR-1',
      },
    ];

    const overlapping = findScheduleConflicts(
      existing,
      [],
      '2026-11-26',
      '10:00',
      '12:00',
      ['USR-1']
    );
    expect(overlapping.length).toBeGreaterThan(0);

    const nonOverlapping = findScheduleConflicts(
      existing,
      [],
      '2026-11-26',
      '14:00',
      '16:00',
      ['USR-1']
    );
    expect(nonOverlapping).toHaveLength(0);
  });

  it('calculateDealScore calcula puntaje acotado y factores explicativos', () => {
    const opp: Opportunity = {
      id: 'OPP-1',
      code: 'OP-2026-01',
      title: 'Inspección MRT Metrocable',
      clientId: 'CLI-1',
      clientName: 'Operador Metro',
      cableType: 'teleferico_monocable',
      stage: 'under_review',
      estimatedValue: 250000000,
      estimatedValueUSD: 60000,
      currency: 'COP',
      probabilityPct: 75,
      expectedCloseDate: '2026-12-20',
      technicalSpecs: 'Inspección MRT',
      assignedOwnerId: 'USR-1',
      assignedOwnerName: 'Comercial',
      country: 'Colombia',
      createdAt: '2026-10-01',
    };

    const result = calculateDealScore(opp);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.factors.length).toBeGreaterThan(0);
    expect(result.details.length).toBeGreaterThan(0);
  });
});
