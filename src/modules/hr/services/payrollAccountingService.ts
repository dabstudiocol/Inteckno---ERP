/**
 * Servicio Compartido de Contabilización Idempotente de Nómina (RRHH <-> DIAN NE)
 * Garantiza un único idempotencyKey (`PAYROLL_RUN:${periodKey}:${periodType}`)
 * y valida que el período contable (`accounting_periods`) esté abierto.
 */

import {
  buildPayrollAccrualJournalEntry,
  getPeriodKeyFromDate,
  isPeriodClosed,
  type PayrollAccrualJournalInput,
} from '../../billing/services/accountingEngine';
import {
  loadAccountingPeriods,
  postJournalEntryToCloud,
} from '../../billing/services/accountingRepository';
import type { AccountingPeriod, JournalEntry } from '../../../types/accounting';

export type PayrollPeriodType = 'mensual' | 'quincenal_1' | 'quincenal_2' | 'liquidacion';

export function buildPayrollRunIdempotencyKey(
  periodKey: string,
  periodType: PayrollPeriodType | string = 'mensual'
): string {
  return `PAYROLL_RUN:${periodKey}:${periodType}`;
}

export function assertOpenAccountingPeriod(
  periodKey: string,
  periods: AccountingPeriod[] = []
): void {
  if (isPeriodClosed(periodKey, periods)) {
    throw new Error(
      `El período contable ${periodKey} está cerrado o bloqueado; no se permite contabilizar nómina.`
    );
  }
}

export interface PayrollAccrualPostingInput extends PayrollAccrualJournalInput {
  periodType?: PayrollPeriodType | string;
}

export function buildIdempotentPayrollAccrualEntry(
  input: PayrollAccrualPostingInput,
  periods: AccountingPeriod[] = []
): JournalEntry {
  const periodKey = input.periodKey || getPeriodKeyFromDate(input.date);
  assertOpenAccountingPeriod(periodKey, periods);

  const periodType = input.periodType || 'mensual';
  const idempotencyKey = buildPayrollRunIdempotencyKey(periodKey, periodType);
  const entry = buildPayrollAccrualJournalEntry(
    { ...input, periodKey },
    periods
  );

  return {
    ...entry,
    id: `je_${idempotencyKey}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    idempotencyKey,
  };
}

export async function postPayrollAccrualToCloud(
  input: PayrollAccrualPostingInput,
  actorId: string,
  knownPeriods?: AccountingPeriod[]
): Promise<JournalEntry> {
  const periods = knownPeriods ?? (await loadAccountingPeriods());
  const entry = buildIdempotentPayrollAccrualEntry(input, periods);

  return postJournalEntryToCloud(
    {
      id: entry.id,
      entryNumber: entry.entryNumber,
      date: entry.date,
      description: entry.description,
      originType: entry.originType,
      originId: entry.originId,
      idempotencyKey: entry.idempotencyKey,
      lines: entry.lines,
      createdBy: entry.createdBy,
      projectId: entry.projectId,
      costCenter: entry.costCenter,
    },
    actorId,
    periods
  );
}
