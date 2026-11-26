/**
 * Motor Puro de Diferencia en Cambio y Reexpresión NIC 21 (Sección 30 NIIF Pymes)
 * Sin dependencias de React, Firebase ni Math.random(); sin propiedades undefined.
 */
import type { AccountingPeriod, JournalEntry, JournalLine } from '../../../types/accounting';
import { buildJournalEntry } from './accountingEngine';

export interface RealizedFxInput {
  amountUSD: number;
  accrualTrm: number;
  settlementTrm: number;
  direction: 'receivable' | 'payable';
  reference: string;
  thirdPartyId?: string;
  thirdPartyNit?: string;
  thirdPartyName?: string;
  projectId?: string;
  costCenter?: string;
}

export interface RealizedFxResult {
  amountUSD: number;
  accrualCOP: number;
  settlementCOP: number;
  differenceCOP: number;
  isGain: boolean;
  fxAccountCode: '421020' | '530525';
  counterAccountCode: '130510' | '221005';
  lines: JournalLine[];
}

function buildFxLinePair(
  absDiffCOP: number,
  isGain: boolean,
  counterAccountCode: '130510' | '221005',
  counterAccountName: string,
  description: string,
  meta: {
    amountUSD: number;
    trm: number;
    thirdPartyId?: string;
    thirdPartyNit?: string;
    thirdPartyName?: string;
    projectId?: string;
    costCenter?: string;
  }
): JournalLine[] {
  if (absDiffCOP <= 0) return [];
  const fxAccountCode = isGain ? '421020' : '530525';
  const fxAccountName = isGain ? 'Ingresos por Diferencia en Cambio' : 'Gastos por Diferencia en Cambio';

  const baseMeta: Partial<JournalLine> = {
    currency: 'USD',
    foreignAmount: meta.amountUSD,
    trm: meta.trm,
  };
  if (meta.thirdPartyId) baseMeta.thirdPartyId = meta.thirdPartyId;
  if (meta.thirdPartyNit) baseMeta.thirdPartyNit = meta.thirdPartyNit;
  if (meta.thirdPartyName) baseMeta.thirdPartyName = meta.thirdPartyName;
  if (meta.projectId) baseMeta.projectId = meta.projectId;
  if (meta.costCenter) baseMeta.costCenter = meta.costCenter;

  const counterLine: JournalLine = {
    lineNumber: 1,
    accountCode: counterAccountCode,
    accountName: counterAccountName,
    debitCOP: isGain ? absDiffCOP : 0,
    creditCOP: isGain ? 0 : absDiffCOP,
    description,
    ...baseMeta,
  };

  const fxLine: JournalLine = {
    lineNumber: 2,
    accountCode: fxAccountCode,
    accountName: fxAccountName,
    debitCOP: isGain ? 0 : absDiffCOP,
    creditCOP: isGain ? absDiffCOP : 0,
    description,
    ...baseMeta,
  };

  return [counterLine, fxLine];
}

/**
 * Calcula la diferencia en cambio realizada entre causación y pago/recaudo en USD.
 */
export function calculateRealizedFxDifference(input: RealizedFxInput): RealizedFxResult {
  const amountUSD = Number((input.amountUSD || 0).toFixed(2));
  const accrualCOP = Math.round(amountUSD * input.accrualTrm);
  const settlementCOP = Math.round(amountUSD * input.settlementTrm);

  const rawDiff =
    input.direction === 'receivable'
      ? settlementCOP - accrualCOP
      : accrualCOP - settlementCOP;

  const isGain = rawDiff >= 0;
  const differenceCOP = Math.abs(rawDiff);
  const fxAccountCode = isGain ? '421020' : '530525';
  const counterAccountCode = input.direction === 'receivable' ? '130510' : '221005';
  const counterAccountName =
    input.direction === 'receivable' ? 'Clientes del Exterior' : 'Proveedores del Exterior';

  const lines = buildFxLinePair(
    differenceCOP,
    isGain,
    counterAccountCode,
    counterAccountName,
    `Diferencia en cambio realizada (${input.reference})`,
    {
      amountUSD,
      trm: input.settlementTrm,
      thirdPartyId: input.thirdPartyId,
      thirdPartyNit: input.thirdPartyNit,
      thirdPartyName: input.thirdPartyName,
      projectId: input.projectId,
      costCenter: input.costCenter,
    }
  );

  return {
    amountUSD,
    accrualCOP,
    settlementCOP,
    differenceCOP,
    isGain,
    fxAccountCode,
    counterAccountCode,
    lines,
  };
}

export interface OpenForeignBalance {
  id: string;
  reference: string;
  direction: 'receivable' | 'payable';
  currency: 'USD';
  openAmountUSD: number;
  bookedTrm: number;
  thirdPartyId?: string;
  thirdPartyNit?: string;
  thirdPartyName?: string;
  projectId?: string;
  costCenter?: string;
}

export interface UnrealizedFxRevaluationResult {
  closingDate: string;
  closingTrm: number;
  totalGainCOP: number;
  totalLossCOP: number;
  netImpactCOP: number;
  itemsProcessed: number;
  journalEntry: JournalEntry | null;
}

/**
 * Reexpresión de saldos abiertos en USD al cierre mensual (NIC 21 / Sección 30 NIIF Pymes).
 */
export function calculateUnrealizedMonthEndFx(
  balances: OpenForeignBalance[],
  closingTrm: number,
  closingDate: string,
  entryNumber: string,
  createdBy: string,
  periods: AccountingPeriod[] = []
): UnrealizedFxRevaluationResult {
  if (!closingTrm || closingTrm <= 0) {
    throw new Error('TRM de cierre inválida para reexpresión NIC 21.');
  }

  let totalGainCOP = 0;
  let totalLossCOP = 0;
  const allLines: JournalLine[] = [];

  for (const item of balances || []) {
    const usd = Number((item.openAmountUSD || 0).toFixed(2));
    if (usd <= 0) continue;

    const bookedCOP = Math.round(usd * item.bookedTrm);
    const revaluedCOP = Math.round(usd * closingTrm);
    const rawDiff =
      item.direction === 'receivable' ? revaluedCOP - bookedCOP : bookedCOP - revaluedCOP;

    if (rawDiff === 0) continue;

    const isGain = rawDiff > 0;
    const absDiff = Math.abs(rawDiff);
    if (isGain) totalGainCOP += absDiff;
    else totalLossCOP += absDiff;

    const counterCode = item.direction === 'receivable' ? '130510' : '221005';
    const counterName =
      item.direction === 'receivable' ? 'Clientes del Exterior' : 'Proveedores del Exterior';

    const pair = buildFxLinePair(
      absDiff,
      isGain,
      counterCode,
      counterName,
      `Ajuste NIC 21 cierre ${closingDate.slice(0, 7)} (${item.reference})`,
      {
        amountUSD: usd,
        trm: closingTrm,
        thirdPartyId: item.thirdPartyId,
        thirdPartyNit: item.thirdPartyNit,
        thirdPartyName: item.thirdPartyName,
        projectId: item.projectId,
        costCenter: item.costCenter,
      }
    );

    pair.forEach((l) => {
      allLines.push({ ...l, lineNumber: allLines.length + 1 });
    });
  }

  const journalEntry =
    allLines.length >= 2
      ? buildJournalEntry(
          {
            entryNumber,
            date: closingDate,
            description: `Reexpresión cambiaria NIC 21 cierre ${closingDate.slice(0, 7)} (TRM ${closingTrm})`,
            originType: 'FX_REVALUATION',
            originId: `NIC21-${closingDate.slice(0, 7)}`,
            idempotencyKey: `FX_REVALUATION:${closingDate.slice(0, 7)}`,
            lines: allLines,
            createdBy,
          },
          periods
        )
      : null;

  return {
    closingDate,
    closingTrm,
    totalGainCOP,
    totalLossCOP,
    netImpactCOP: totalGainCOP - totalLossCOP,
    itemsProcessed: (balances || []).length,
    journalEntry,
  };
}
