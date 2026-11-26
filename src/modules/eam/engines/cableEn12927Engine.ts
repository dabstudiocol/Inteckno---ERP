/**
 * Evaluador normativo puro EN 12927 / EN 1709 para inspección de cables de acero en STC.
 * Sin dependencias de React ni Firebase.
 */

export type CableDiscardVerdict = 'APTO' | 'OBSERVACION' | 'DESCARTE_OBLIGATORIO';
export type CableCorrosionLevel = 'ninguna' | 'superficial' | 'moderada' | 'severa';

export interface CableInspectionInput {
  reelCode: string;
  brokenWires6d: number;
  brokenWires30d: number;
  lmaPct: number;
  diameterReductionPct?: number;
  nominalDiameterMm?: number;
  measuredDiameterMm?: number;
  corrosionLevel: CableCorrosionLevel;
  strandBreak?: boolean;
}

export interface CableEn12927Thresholds {
  discardBrokenWires6d: number;
  observeBrokenWires6d: number;
  discardBrokenWires30d: number;
  observeBrokenWires30d: number;
  discardLmaPct: number;
  observeLmaPct: number;
  discardDiameterReductionPct: number;
  observeDiameterReductionPct: number;
}

export interface CableEn12927Evaluation {
  reelCode: string;
  discardVerdict: CableDiscardVerdict;
  computedDiameterReductionPct: number;
  requiresImmediateLockout: boolean;
  reasons: string[];
}

export const DEFAULT_EN12927_THRESHOLDS: CableEn12927Thresholds = {
  discardBrokenWires6d: 6,
  observeBrokenWires6d: 3,
  discardBrokenWires30d: 12,
  observeBrokenWires30d: 6,
  discardLmaPct: 10,
  observeLmaPct: 5,
  discardDiameterReductionPct: 6,
  observeDiameterReductionPct: 3,
};

export function computeDiameterReductionPct(input: CableInspectionInput): number {
  if (typeof input.diameterReductionPct === 'number' && !Number.isNaN(input.diameterReductionPct)) {
    return Math.max(0, input.diameterReductionPct);
  }
  const nominal = Number(input.nominalDiameterMm) || 0;
  const measured = Number(input.measuredDiameterMm) || 0;
  if (nominal > 0 && measured > 0 && measured <= nominal) {
    return ((nominal - measured) / nominal) * 100;
  }
  return 0;
}

/**
 * Evalúa criterios de descarte EN 12927 / EN 1709 sobre una inspección de cable.
 */
export function evaluateCableEn12927(
  input: CableInspectionInput,
  thresholds: CableEn12927Thresholds = DEFAULT_EN12927_THRESHOLDS
): CableEn12927Evaluation {
  const broken6d = Math.max(0, Number(input.brokenWires6d) || 0);
  const broken30d = Math.max(0, Number(input.brokenWires30d) || 0);
  const lmaPct = Math.max(0, Number(input.lmaPct) || 0);
  const diamPct = computeDiameterReductionPct(input);

  const discardReasons: string[] = [];
  const observeReasons: string[] = [];

  if (input.strandBreak) {
    discardReasons.push('Rotura de torón detectada (criterio absoluto EN 12927)');
  }
  if (lmaPct >= thresholds.discardLmaPct) {
    discardReasons.push(`Pérdida de sección metálica LMA ${lmaPct.toFixed(2)}% >= ${thresholds.discardLmaPct}%`);
  } else if (lmaPct >= thresholds.observeLmaPct) {
    observeReasons.push(`LMA en observación (${lmaPct.toFixed(2)}% >= ${thresholds.observeLmaPct}%)`);
  }

  if (diamPct >= thresholds.discardDiameterReductionPct) {
    discardReasons.push(`Reducción de diámetro ${diamPct.toFixed(2)}% >= ${thresholds.discardDiameterReductionPct}%`);
  } else if (diamPct >= thresholds.observeDiameterReductionPct) {
    observeReasons.push(`Reducción de diámetro en observación (${diamPct.toFixed(2)}% >= ${thresholds.observeDiameterReductionPct}%)`);
  }

  if (broken6d >= thresholds.discardBrokenWires6d) {
    discardReasons.push(`Roturas concentradas en 6d: ${broken6d} >= ${thresholds.discardBrokenWires6d}`);
  } else if (broken6d >= thresholds.observeBrokenWires6d) {
    observeReasons.push(`Roturas en 6d bajo seguimiento: ${broken6d} >= ${thresholds.observeBrokenWires6d}`);
  }

  if (broken30d >= thresholds.discardBrokenWires30d) {
    discardReasons.push(`Roturas en 30d: ${broken30d} >= ${thresholds.discardBrokenWires30d}`);
  } else if (broken30d >= thresholds.observeBrokenWires30d) {
    observeReasons.push(`Roturas en 30d bajo seguimiento: ${broken30d} >= ${thresholds.observeBrokenWires30d}`);
  }

  if (input.corrosionLevel === 'severa') {
    discardReasons.push('Corrosión severa con pérdida de integridad');
  } else if (input.corrosionLevel === 'moderada') {
    observeReasons.push('Corrosión moderada: requiere lubricación e inspección reforzada');
  }

  if (discardReasons.length > 0) {
    return {
      reelCode: input.reelCode,
      discardVerdict: 'DESCARTE_OBLIGATORIO',
      computedDiameterReductionPct: diamPct,
      requiresImmediateLockout: true,
      reasons: [...discardReasons, ...observeReasons],
    };
  }

  if (observeReasons.length > 0) {
    return {
      reelCode: input.reelCode,
      discardVerdict: 'OBSERVACION',
      computedDiameterReductionPct: diamPct,
      requiresImmediateLockout: false,
      reasons: observeReasons,
    };
  }

  return {
    reelCode: input.reelCode,
    discardVerdict: 'APTO',
    computedDiameterReductionPct: diamPct,
    requiresImmediateLockout: false,
    reasons: ['Parámetros dentro de tolerancia normativa EN 12927'],
  };
}
