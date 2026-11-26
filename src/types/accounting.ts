/**
 * Tipos de Contabilidad NIIF/PUC, Tesorería y Períodos Contables — Inteckno ERP
 */

export type AccountClass = '1' | '2' | '3' | '4' | '5' | '6' | '7';
export type AccountNature = 'debito' | 'credito';

export interface AccountingAccount {
  id: string;
  code: string;
  name: string;
  accountClass: AccountClass;
  nature: AccountNature;
  isActive: boolean;
  requiresThirdParty: boolean;
  requiresCostCenter: boolean;
  parentCode?: string;
  niifGroup?: string;
}

export type AccountingPeriodStatus = 'abierto' | 'cerrado';

export interface AccountingPeriod {
  id: string; // YYYY-MM
  periodKey: string; // YYYY-MM
  year: number;
  month: number;
  status: AccountingPeriodStatus;
  closedAt?: string;
  closedBy?: string;
  reopenedAt?: string;
  reopenedBy?: string;
  notes?: string;
}

export type JournalOriginType =
  | 'INVOICE'
  | 'EXPENSE'
  | 'PURCHASE_ORDER'
  | 'PAYMENT_ORDER'
  | 'PAYROLL'
  | 'FX_REVALUATION'
  | 'REVERSAL'
  | 'MANUAL'
  | 'OPENING_BALANCE';

export interface JournalLine {
  lineNumber: number;
  accountCode: string;
  accountName: string;
  debitCOP: number;
  creditCOP: number;
  description: string;
  thirdPartyId?: string;
  thirdPartyNit?: string;
  thirdPartyName?: string;
  projectId?: string;
  costCenter?: string;
  currency?: string;
  foreignAmount?: number;
  trm?: number;
}

export interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string; // YYYY-MM-DD
  periodKey: string; // YYYY-MM
  description: string;
  originType: JournalOriginType;
  originId: string;
  idempotencyKey: string;
  lines: JournalLine[];
  totalDebitCOP: number;
  totalCreditCOP: number;
  status: 'contabilizado' | 'revertido';
  reversedByEntryId?: string;
  reversesEntryId?: string;
  createdBy: string;
  createdAt: string;
  projectId?: string;
  costCenter?: string;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountType: 'corriente' | 'ahorros' | 'fiducia' | 'caja_menor';
  currency: 'COP' | 'USD' | 'EUR';
  pucAccountCode: string;
  currentBalance: number;
  isActive: boolean;
  updatedAt: string;
}

export interface BankReconciliation {
  id: string;
  bankAccountId: string;
  periodKey: string;
  statementDate: string;
  statementBalance: number;
  bookBalance: number;
  difference: number;
  status: 'borrador' | 'conciliado';
  matchedEntryIds: string[];
  unmatchedItemsCount: number;
  reconciledBy: string;
  reconciledAt: string;
}

export type PaymentOrderStatus =
  | 'borrador'
  | 'pendiente_aprobacion'
  | 'aprobada'
  | 'pagada'
  | 'rechazada'
  | 'anulada';

export interface PaymentOrder {
  id: string;
  orderNumber: string;
  date: string;
  periodKey: string;
  beneficiaryId: string;
  beneficiaryNit: string;
  beneficiaryName: string;
  concept: string;
  currency: string;
  amount: number;
  amountCOP: number;
  trm?: number;
  bankAccountId?: string;
  projectId?: string;
  costCenter?: string;
  sourceType?: 'PO' | 'EXPENSE' | 'PAYROLL' | 'TAX' | 'OTHER';
  sourceId?: string;
  status: PaymentOrderStatus;
  createdBy: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
  paidBy?: string;
  paidAt?: string;
  journalEntryId?: string;
}
