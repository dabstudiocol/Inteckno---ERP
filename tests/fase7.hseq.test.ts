import { describe, it, expect } from 'vitest';
import {
  validateWorkPermitHardGates,
  computeRes0312Indicators,
  evaluateGtc45Risk,
  canCloseNonConformity,
} from '../src/modules/hseq/engines/hseqEngine';
import {
  computeCarbonFootprint,
  validateEnvironmentalManager,
} from '../src/modules/hseq/engines/environmentalEngine';
import {
  CapaAction,
  EnvironmentalManager,
  HseqIncident,
  MedicalAptitude,
  NonConformity,
  WorkerCertification,
} from '../src/types/hseq';

const TODAY = '2026-11-26';

const validAptitudes: MedicalAptitude[] = [
  {
    id: 'apt-1',
    employeeId: 'EMP-01',
    employeeName: 'Carlos Pérez',
    examType: 'alturas',
    aptitudeConcept: 'APTO',
    issuedAt: '2026-01-10',
    validUntil: '2027-01-10',
  },
];

const validCerts: WorkerCertification[] = [
  {
    id: 'cert-1',
    employeeId: 'EMP-01',
    employeeName: 'Carlos Pérez',
    certificationType: 'Trabajo en Alturas',
    expiresAt: '2027-06-01',
    status: 'vigente',
  },
];

describe('Fase 7 — Motores HSEQ, Calidad ISO 9001 y Ambiental ISO 14001', () => {
  describe('validateWorkPermitHardGates (Hard Gates ARO / Alturas)', () => {
    it('aprueba permiso válido con viento < 40 km/h, SoD, certificado y EMO APTO vigentes', () => {
      const res = validateWorkPermitHardGates(
        {
          executorId: 'EMP-01',
          executorName: 'Carlos Pérez',
          coordinatorId: 'EMP-02',
          coordinatorName: 'Ana Gómez',
          windKmh: 28,
        },
        validAptitudes,
        validCerts,
        TODAY
      );
      expect(res.valid).toBe(true);
      expect(res.reasons).toHaveLength(0);
      expect(res.aptitudeChecks[0]?.ok).toBe(true);
    });

    it('bloquea cuando el viento es >= 40 km/h', () => {
      const res = validateWorkPermitHardGates(
        {
          executorId: 'EMP-01',
          executorName: 'Carlos Pérez',
          coordinatorId: 'EMP-02',
          coordinatorName: 'Ana Gómez',
          windKmh: 40,
        },
        validAptitudes,
        validCerts,
        TODAY
      );
      expect(res.valid).toBe(false);
      expect(res.reasons.some((r) => r.includes('40 km/h'))).toBe(true);
    });

    it('bloquea por violación de SoD (executorId === coordinatorId)', () => {
      const res = validateWorkPermitHardGates(
        {
          executorId: 'EMP-01',
          executorName: 'Carlos Pérez',
          coordinatorId: 'EMP-01',
          coordinatorName: 'Carlos Pérez',
          windKmh: 15,
        },
        validAptitudes,
        validCerts,
        TODAY
      );
      expect(res.valid).toBe(false);
      expect(res.reasons.some((r) => r.includes('SoD'))).toBe(true);
    });

    it('bloquea por certificado de alturas vencido', () => {
      const expiredCerts: WorkerCertification[] = [
        { ...validCerts[0], expiresAt: '2026-10-01', status: 'vencido' },
      ];
      const res = validateWorkPermitHardGates(
        {
          executorId: 'EMP-01',
          executorName: 'Carlos Pérez',
          coordinatorId: 'EMP-02',
          coordinatorName: 'Ana Gómez',
          windKmh: 10,
        },
        validAptitudes,
        expiredCerts,
        TODAY
      );
      expect(res.valid).toBe(false);
      expect(res.reasons.some((r) => r.includes('certificado de alturas'))).toBe(true);
    });

    it('bloquea por concepto médico NO_APTO, APLAZADO o vencido', () => {
      for (const concept of ['NO_APTO', 'APLAZADO'] as const) {
        const res = validateWorkPermitHardGates(
          {
            executorId: 'EMP-01',
            executorName: 'Carlos Pérez',
            coordinatorId: 'EMP-02',
            coordinatorName: 'Ana Gómez',
            windKmh: 12,
          },
          [{ ...validAptitudes[0], aptitudeConcept: concept }],
          validCerts,
          TODAY
        );
        expect(res.valid).toBe(false);
        expect(res.aptitudeChecks[0]?.ok).toBe(false);
      }

      const expiredEmoRes = validateWorkPermitHardGates(
        {
          executorId: 'EMP-01',
          executorName: 'Carlos Pérez',
          coordinatorId: 'EMP-02',
          coordinatorName: 'Ana Gómez',
          windKmh: 12,
        },
        [{ ...validAptitudes[0], validUntil: '2026-05-01' }],
        validCerts,
        TODAY
      );
      expect(expiredEmoRes.valid).toBe(false);
    });
  });

  describe('canCloseNonConformity (Ciclo Cerrado NC Metrología ➔ CAPA ➔ SoD)', () => {
    const autoMetrologyNc: NonConformity = {
      id: 'nc-7152',
      title: 'Instrumento fuera de tolerancia',
      severity: 'A_bloquea_entrega',
      capaAction: 'Recalibrar y verificar lotes',
      sourceInstrumentId: 'INST-7152',
      closed: false,
    };

    it('normaliza NC automática nc-7152 y bloquea cierre sin causa raíz ni CAPA eficaz', () => {
      const normalized: NonConformity = {
        ...autoMetrologyNc,
        status: autoMetrologyNc.status || (autoMetrologyNc.closed ? 'cerrada' : 'abierta'),
        openedBy: autoMetrologyNc.openedBy || 'SISTEMA_METROLOGIA',
      };
      const res = canCloseNonConformity(normalized, [], 'USR-HSEQ-01');
      expect(res.canClose).toBe(false);
      expect(res.reasons.length).toBeGreaterThanOrEqual(2);
    });

    it('bloquea cierre por SoD cuando quien cierra es quien abrió la NC', () => {
      const nc: NonConformity = {
        ...autoMetrologyNc,
        openedBy: 'USR-05',
        rootCauseAnalysis: 'Deriva térmica del sensor por almacenamiento inadecuado',
      };
      const capas: CapaAction[] = [
        {
          id: 'capa-1',
          nonConformityId: 'nc-7152',
          actionType: 'correctiva',
          description: 'Calibración externa ONAC',
          responsibleId: 'USR-08',
          dueDate: '2026-12-01',
          status: 'eficaz',
          verifiedEffective: true,
        },
      ];
      const blocked = canCloseNonConformity(nc, capas, 'USR-05');
      expect(blocked.canClose).toBe(false);
      expect(blocked.reasons.some((r) => r.includes('SoD'))).toBe(true);

      const allowed = canCloseNonConformity(nc, capas, 'USR-HSEQ-02');
      expect(allowed.canClose).toBe(true);
    });
  });

  describe('computeRes0312Indicators & evaluateGtc45Risk', () => {
    it('calcula IF, IS, ILI y tasa de accidentalidad sin divisiones por cero', () => {
      const incidents: HseqIncident[] = [
        {
          id: 'inc-1',
          date: '2026-11-01',
          type: 'accidente_trabajo',
          severity: 'leve',
          description: 'Golpe menor en montaje',
          lostWorkDays: 5,
          reportedBy: 'USR-01',
        },
        {
          id: 'inc-2',
          date: '2026-11-05',
          type: 'incidente_casi_accidente',
          severity: 'sin_lesion',
          description: 'Casi caída de herramienta',
          lostWorkDays: 0,
          reportedBy: 'USR-01',
        },
      ];

      const zeroSafe = computeRes0312Indicators(incidents, 0, 0);
      expect(zeroSafe.frequencyIndex).toBe(0);
      expect(zeroSafe.severityIndex).toBe(0);
      expect(zeroSafe.ili).toBe(0);
      expect(zeroSafe.accidentRatePercent).toBe(0);

      const kpi = computeRes0312Indicators(incidents, 20, 48000);
      expect(kpi.totalAccidents).toBe(1);
      expect(kpi.totalLostDays).toBe(5);
      expect(kpi.frequencyIndex).toBe(5);
      expect(kpi.severityIndex).toBe(25);
      expect(kpi.ili).toBe(0.13);
      expect(kpi.accidentRatePercent).toBe(5);
    });

    it('evalúa niveles de riesgo GTC 45 (I, II, III, IV)', () => {
      expect(evaluateGtc45Risk(6, 4, 60)).toMatchObject({ np: 24, nr: 1440, riskLevel: 'I' });
      expect(evaluateGtc45Risk(6, 2, 25)).toMatchObject({ np: 12, nr: 300, riskLevel: 'II' });
      expect(evaluateGtc45Risk(2, 2, 10)).toMatchObject({ np: 4, nr: 40, riskLevel: 'III' });
      expect(evaluateGtc45Risk(2, 1, 10)).toMatchObject({ np: 2, nr: 20, riskLevel: 'IV' });
    });
  });

  describe('environmentalEngine (CO2e y Gestores Ambientales)', () => {
    it('calcula huella CO2e diferenciada por diesel, gasolina y kwh', () => {
      const res = computeCarbonFootprint({ dieselLiters: 100, gasolinaLiters: 50, kwh: 1000 });
      expect(res.dieselCo2Kg).toBe(268);
      expect(res.gasolinaCo2Kg).toBe(115.5);
      expect(res.electricityCo2Kg).toBe(164);
      expect(res.totalCo2Kg).toBe(547.5);
    });

    it('bloquea gestor ambiental con licencia vencida', () => {
      const expiredMgr: EnvironmentalManager = {
        id: 'mgr-1',
        name: 'EcoRespel S.A.S.',
        licenseNumber: 'LIC-9988',
        validUntil: '2026-10-15',
      };
      expect(validateEnvironmentalManager(expiredMgr, TODAY).valid).toBe(false);
      expect(
        validateEnvironmentalManager({ ...expiredMgr, validUntil: '2027-10-15' }, TODAY).valid
      ).toBe(true);
    });
  });
});
