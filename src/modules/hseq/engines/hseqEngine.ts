/**
 * hseqEngine.ts
 * Motor puro de validación HSEQ, indicadores Resolución 0312/2019,
 * matriz de riesgos GTC 45 y segregación de funciones (SoD) en NC/CAPA.
 * Sin dependencias de React ni Firebase.
 */

import {
  CapaAction,
  Gtc45RiskLevel,
  HseqIncident,
  MedicalAptitude,
  NonConformity,
  WorkPermit,
  WorkPermitAptitudeCheck,
  WorkerCertification,
} from '../../../types/hseq';

export interface WorkPermitValidationResult {
  valid: boolean;
  reasons: string[];
  aptitudeChecks: WorkPermitAptitudeCheck[];
}

export interface Res0312IndicatorsResult {
  totalAccidents: number;
  totalLostDays: number;
  frequencyIndex: number; // IF
  severityIndex: number; // IS
  ili: number; // Índice de Lesiones Incapacitantes
  accidentRatePercent: number; // Tasa de accidentalidad (%)
}

export interface Gtc45EvaluationResult {
  np: number;
  nr: number;
  riskLevel: Gtc45RiskLevel;
  acceptability: 'NO_ACEPTABLE' | 'ACEPTABLE_CON_CONTROL' | 'MEJORABLE' | 'ACEPTABLE';
  interpretation: string;
}

export interface NonConformityClosureResult {
  canClose: boolean;
  reasons: string[];
}

const WIND_LIMIT_KMH = 40;
const RES0312_CONSTANT_K = 240000;

function normalizeId(value?: string): string {
  return (value || '').trim().toLowerCase();
}

/**
 * Valida las compuertas duras (Hard Gates) de un permiso de trabajo en alturas / ARO:
 * 1. Viento < 40 km/h
 * 2. Segregación de funciones (executorId !== coordinatorId)
 * 3. Vigencia de certificado de alturas (Res. 4272/2021)
 * 4. Concepto médico ocupacional vigente ('APTO' o 'APTO_CON_RESTRICCIONES')
 */
export function validateWorkPermitHardGates(
  permit: Pick<
    WorkPermit,
    'executorId' | 'executorName' | 'coordinatorId' | 'coordinatorName' | 'windKmh'
  >,
  aptitudes: MedicalAptitude[],
  certs: WorkerCertification[],
  today: string = new Date().toISOString().slice(0, 10)
): WorkPermitValidationResult {
  const reasons: string[] = [];
  const aptitudeChecks: WorkPermitAptitudeCheck[] = [];

  if (!Number.isFinite(permit.windKmh) || permit.windKmh < 0) {
    reasons.push('La velocidad del viento debe ser un valor numérico válido (>= 0 km/h).');
  } else if (permit.windKmh >= WIND_LIMIT_KMH) {
    reasons.push(
      `Velocidad del viento (${permit.windKmh} km/h) supera o iguala el límite seguro de ${WIND_LIMIT_KMH} km/h.`
    );
  }

  const execId = normalizeId(permit.executorId);
  const coordId = normalizeId(permit.coordinatorId);
  if (!execId || !coordId) {
    reasons.push('Debe especificar tanto el ejecutor como el coordinador de alturas.');
  } else if (execId === coordId) {
    reasons.push(
      'Segregación de funciones (SoD): el ejecutor del trabajo no puede ser el mismo coordinador que aprueba el permiso.'
    );
  }

  const matchWorker = (targetId?: string, targetName?: string) => {
    const tId = normalizeId(targetId);
    const tName = normalizeId(targetName);
    return (recId?: string, recName?: string) => {
      if (tId && normalizeId(recId) === tId) return true;
      if (tName && normalizeId(recName) === tName) return true;
      return false;
    };
  };

  const isExecutor = matchWorker(permit.executorId, permit.executorName);

  const workerCerts = certs.filter((c) => isExecutor(c.employeeId, c.employeeName));
  const validCert = workerCerts.find(
    (c) => c.status !== 'vencido' && Boolean(c.expiresAt) && c.expiresAt >= today
  );
  if (!validCert) {
    reasons.push(
      `El ejecutor (${permit.executorName || permit.executorId || 'sin identificar'}) no cuenta con certificado de alturas vigente al ${today}.`
    );
  }

  const workerAptitudes = aptitudes
    .filter((a) => isExecutor(a.employeeId, a.employeeName))
    .sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''));

  const latestAptitude = workerAptitudes[0];
  let aptitudeOk = false;
  let aptitudeReason: string | undefined;

  if (!latestAptitude) {
    aptitudeReason = 'Sin concepto de aptitud médica registrado.';
    reasons.push(
      `El ejecutor (${permit.executorName || permit.executorId || 'sin identificar'}) no tiene certificado de aptitud médica registrado.`
    );
  } else if (latestAptitude.validUntil < today) {
    aptitudeReason = `Concepto médico vencido (${latestAptitude.validUntil}).`;
    reasons.push(
      `Concepto médico de ${latestAptitude.employeeName || permit.executorName} vencido el ${latestAptitude.validUntil}.`
    );
  } else if (
    latestAptitude.aptitudeConcept === 'NO_APTO' ||
    latestAptitude.aptitudeConcept === 'APLAZADO'
  ) {
    aptitudeReason = `Concepto médico bloqueante: ${latestAptitude.aptitudeConcept}.`;
    reasons.push(
      `Bloqueo médico para ${latestAptitude.employeeName || permit.executorName}: concepto ${latestAptitude.aptitudeConcept}.`
    );
  } else {
    aptitudeOk = true;
  }

  aptitudeChecks.push({
    employeeId: permit.executorId,
    employeeName: permit.executorName,
    concept: latestAptitude ? latestAptitude.aptitudeConcept : 'SIN_REGISTRO',
    validUntil: latestAptitude?.validUntil,
    heightCertValid: Boolean(validCert),
    ok: aptitudeOk && Boolean(validCert),
    reason: aptitudeReason,
  });

  return {
    valid: reasons.length === 0,
    reasons,
    aptitudeChecks,
  };
}

/**
 * Calcula los indicadores mínimos de accidentalidad según Resolución 0312 de 2019:
 * IF, IS, ILI y Tasa de Accidentalidad sin divisiones por cero.
 */
export function computeRes0312Indicators(
  incidents: HseqIncident[],
  totalWorkers: number,
  totalHoursWorked: number
): Res0312IndicatorsResult {
  const workAccidents = incidents.filter((inc) => inc.type === 'accidente_trabajo');
  const totalAccidents = workAccidents.length;
  const totalLostDays = workAccidents.reduce(
    (sum, inc) => sum + Math.max(0, Number(inc.lostWorkDays || 0)) + Math.max(0, Number(inc.chargedDays || 0)),
    0
  );

  const frequencyIndex =
    totalHoursWorked > 0
      ? Number(((totalAccidents / totalHoursWorked) * RES0312_CONSTANT_K).toFixed(2))
      : 0;

  const severityIndex =
    totalHoursWorked > 0
      ? Number(((totalLostDays / totalHoursWorked) * RES0312_CONSTANT_K).toFixed(2))
      : 0;

  const ili =
    frequencyIndex > 0 && severityIndex > 0
      ? Number(((frequencyIndex * severityIndex) / 1000).toFixed(2))
      : 0;

  const accidentRatePercent =
    totalWorkers > 0
      ? Number(((totalAccidents / totalWorkers) * 100).toFixed(2))
      : 0;

  return {
    totalAccidents,
    totalLostDays,
    frequencyIndex,
    severityIndex,
    ili,
    accidentRatePercent,
  };
}

/**
 * Evalúa el nivel de riesgo según la metodología GTC 45:
 * NP = ND * NE, NR = NP * NC, nivel I | II | III | IV.
 */
export function evaluateGtc45Risk(nd: number, ne: number, nc: number): Gtc45EvaluationResult {
  const safeNd = Math.max(0, Number(nd) || 0);
  const safeNe = Math.max(0, Number(ne) || 0);
  const safeNc = Math.max(0, Number(nc) || 0);
  const np = safeNd * safeNe;
  const nr = np * safeNc;

  if (nr >= 600) {
    return {
      np,
      nr,
      riskLevel: 'I',
      acceptability: 'NO_ACEPTABLE',
      interpretation: 'Situación crítica: suspender actividad hasta intervenir el riesgo.',
    };
  }
  if (nr >= 150) {
    return {
      np,
      nr,
      riskLevel: 'II',
      acceptability: 'ACEPTABLE_CON_CONTROL',
      interpretation: 'Corregir y adoptar medidas de control inmediato.',
    };
  }
  if (nr >= 40) {
    return {
      np,
      nr,
      riskLevel: 'III',
      acceptability: 'MEJORABLE',
      interpretation: 'Mejorar si es posible; justificar rentabilidad de intervención.',
    };
  }
  return {
    np,
    nr,
    riskLevel: 'IV',
    acceptability: 'ACEPTABLE',
    interpretation: 'Mantener las medidas de control existentes.',
  };
}

/**
 * Valida las reglas de cierre de una No Conformidad (ISO 9001 / SoD):
 * 1. Análisis de causa raíz diligenciado
 * 2. Al menos una acción CAPA ejecutada o verificada eficaz
 * 3. Segregación de funciones: quien cierra no puede ser quien abrió la NC
 */
export function canCloseNonConformity(
  nc: NonConformity,
  capaActions: CapaAction[],
  closingActorId: string
): NonConformityClosureResult {
  const reasons: string[] = [];

  if (!nc.rootCauseAnalysis || !nc.rootCauseAnalysis.trim()) {
    reasons.push('Debe registrar el análisis de causa raíz antes de cerrar la No Conformidad.');
  }

  const linkedCapas = capaActions.filter((c) => c.nonConformityId === nc.id);
  const hasEffectiveCapa = linkedCapas.some(
    (c) => c.status === 'eficaz' || c.status === 'ejecutada' || c.verifiedEffective === true
  );
  if (!hasEffectiveCapa) {
    reasons.push(
      'Debe existir al menos una acción CAPA ejecutada o verificada como eficaz asociada a esta No Conformidad.'
    );
  }

  const actor = normalizeId(closingActorId);
  const opener = normalizeId(nc.openedBy);
  if (!actor) {
    reasons.push('Debe identificar el usuario responsable de verificar y cerrar la No Conformidad.');
  } else if (opener && actor === opener) {
    reasons.push(
      'Segregación de funciones (SoD): quien cierra la No Conformidad debe ser distinto a quien la abrió.'
    );
  }

  return {
    canClose: reasons.length === 0,
    reasons,
  };
}
