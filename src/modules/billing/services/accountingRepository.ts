/**
 * Repositorio Cloud-First para Contabilidad, Períodos, Bancos y Órdenes de Pago.
 * Reutiliza granularRepositories y accountingEngine sin propiedades undefined.
 */
import type { Unsubscribe } from 'firebase/firestore';
import type {
  AccountingAccount,
  AccountingPeriod,
  BankAccount,
  BankReconciliation,
  JournalEntry,
  PaymentOrder,
} from '../../../types/accounting';
import {
  loadGranularCollection,
  subscribeToGranularCollection,
  upsertGranularDoc,
} from '../../../core/services/granularRepositories';
import {
  buildJournalEntry,
  type BuildJournalEntryInput,
  INTECKNO_BASE_PUC,
} from './accountingEngine';

export const ACCOUNTING_COLLECTIONS = {
  accounts: 'accounting_accounts',
  periods: 'accounting_periods',
  journalEntries: 'journal_entries',
  bankAccounts: 'bank_accounts',
  bankReconciliations: 'bank_reconciliations',
  paymentOrders: 'payment_orders',
} as const;

export function stripUndefined<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export async function loadAccountingPeriods(): Promise<AccountingPeriod[]> {
  return loadGranularCollection<AccountingPeriod>(ACCOUNTING_COLLECTIONS.periods, 240);
}

export async function saveAccountingPeriod(
  period: AccountingPeriod,
  actorId: string
): Promise<void> {
  await upsertGranularDoc(ACCOUNTING_COLLECTIONS.periods, stripUndefined(period), actorId);
}

export async function postJournalEntryToCloud(
  input: BuildJournalEntryInput,
  actorId: string,
  knownPeriods?: AccountingPeriod[]
): Promise<JournalEntry> {
  const periods = knownPeriods ?? (await loadAccountingPeriods());
  const entry = buildJournalEntry(input, periods, INTECKNO_BASE_PUC);
  await upsertGranularDoc(ACCOUNTING_COLLECTIONS.journalEntries, stripUndefined(entry), actorId);
  return entry;
}

export function subscribeJournalEntries(
  onUpdate: (entries: JournalEntry[]) => void
): Unsubscribe | null {
  return subscribeToGranularCollection<JournalEntry>(
    ACCOUNTING_COLLECTIONS.journalEntries,
    (items) => {
      const sorted = [...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
      onUpdate(sorted);
    },
    { maxDocs: 2000 }
  );
}

export function subscribeAccountingPeriods(
  onUpdate: (periods: AccountingPeriod[]) => void
): Unsubscribe | null {
  return subscribeToGranularCollection<AccountingPeriod>(
    ACCOUNTING_COLLECTIONS.periods,
    (items) => onUpdate([...items].sort((a, b) => b.periodKey.localeCompare(a.periodKey))),
    { maxDocs: 240 }
  );
}

export function subscribeAccountingAccounts(
  onUpdate: (accounts: AccountingAccount[]) => void
): Unsubscribe | null {
  return subscribeToGranularCollection<AccountingAccount>(
    ACCOUNTING_COLLECTIONS.accounts,
    onUpdate,
    { maxDocs: 1000 }
  );
}

export function subscribeBankAccounts(
  onUpdate: (accounts: BankAccount[]) => void
): Unsubscribe | null {
  return subscribeToGranularCollection<BankAccount>(
    ACCOUNTING_COLLECTIONS.bankAccounts,
    onUpdate,
    { maxDocs: 100 }
  );
}

export async function saveBankAccount(account: BankAccount, actorId: string): Promise<void> {
  await upsertGranularDoc(ACCOUNTING_COLLECTIONS.bankAccounts, stripUndefined(account), actorId);
}

export async function saveBankReconciliation(
  rec: BankReconciliation,
  actorId: string
): Promise<void> {
  await upsertGranularDoc(ACCOUNTING_COLLECTIONS.bankReconciliations, stripUndefined(rec), actorId);
}

export async function loadPaymentOrders(): Promise<PaymentOrder[]> {
  return loadGranularCollection<PaymentOrder>(ACCOUNTING_COLLECTIONS.paymentOrders, 500);
}

export function subscribePaymentOrders(
  onUpdate: (orders: PaymentOrder[]) => void
): Unsubscribe | null {
  return subscribeToGranularCollection<PaymentOrder>(
    ACCOUNTING_COLLECTIONS.paymentOrders,
    (items) => onUpdate([...items].sort((a, b) => (b.date || '').localeCompare(a.date || ''))),
    { maxDocs: 500 }
  );
}

export async function savePaymentOrder(order: PaymentOrder, actorId: string): Promise<void> {
  await upsertGranularDoc(ACCOUNTING_COLLECTIONS.paymentOrders, stripUndefined(order), actorId);
}
