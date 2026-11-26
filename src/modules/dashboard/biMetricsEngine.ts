/**
 * Motor Puro de BI Gerencial (Zero window/localStorage, cero mezcla USD/COP, EAC real)
 */
import type { BillingMilestone, ExpenseEntry, Opportunity, Project, PurchaseOrder } from '../../types';
import type { JournalEntry } from '../../types/accounting';
import { buildIncomeStatementPG } from '../billing/services/accountingEngine';

const RATES_TO_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.88,
  MXN: 17.9,
  CLP: 960,
  PEN: 3.42,
  BOB: 12.24,
  CHF: 0.83,
};

export function toPureCOP(amount: number, currency: string = 'COP', trmCOP: number): number {
  const val = Number(amount) || 0;
  if (val <= 0) return 0;
  const cur = (currency || 'COP').toUpperCase();
  if (cur === 'COP') return Math.round(val);
  const usdRate = RATES_TO_USD[cur] || 1;
  return Math.round((val / usdRate) * trmCOP);
}

export interface ExecutiveBiInput {
  projects: Project[];
  purchaseOrders: PurchaseOrder[];
  milestones: BillingMilestone[];
  expenses: ExpenseEntry[];
  opportunities?: Opportunity[];
  journalEntries?: JournalEntry[];
  trmCOP: number;
}

export interface ExecutiveBiMetrics {
  totalContractedCOP: number;
  totalPlannedCostCOP: number;
  totalActualCostCOP: number;
  totalEacCOP: number;
  projectedMarginPctLabel: string;
  projectedMarginPct: number | null;
  totalCommittedCOP: number;
  invoicedRevenueCOP: number;
  effectiveRevenueCOP: number;
  directCostsCOP: number;
  operatingExpensesCOP: number;
  grossProfitCOP: number;
  grossMarginPercent: number;
  ebitdaCOP: number;
  ebitdaMarginPercent: number;
  ebitdaUSD: number;
  pipelineValueCOP: number;
  pendingReceivablesCOP: number;
  pendingPayablesCOP: number;
  fromAccountingLedger: boolean;
}

export function computeExecutiveBiMetrics(input: ExecutiveBiInput): ExecutiveBiMetrics {
  const { projects, purchaseOrders, milestones, expenses, opportunities = [], journalEntries = [], trmCOP } = input;

  const totalContractedCOP = (projects || []).reduce((sum, p) => {
    const explicitCop = Number((p as any).contractAmountCOP) || 0;
    if (explicitCop > 0) return sum + explicitCop;
    const raw = Number(p.contractPrice || p.contractAmount || p.budgetPV) || 0;
    return sum + toPureCOP(raw, (p as any).currency || 'COP', trmCOP);
  }, 0);

  let totalPlannedCostCOP = 0;
  let totalActualCostCOP = 0;

  for (const p of projects || []) {
    const matrix = (p as any).costMatrix;
    const directs = (matrix?.directCosts || (p as any).directCosts || []) as any[];
    const indirects = (matrix?.indirectCosts || (p as any).indirectCosts || []) as any[];
    const allItems = [...directs, ...indirects];

    const plannedFromMatrix = allItems.reduce((s, it) => s + (Number(it.plannedAmount || it.plannedTotal || 0)), 0);
    const actualFromMatrix = allItems.reduce((s, it) => s + (Number(it.executedAmount || it.amountCOP || it.actualTotal || it.subtotal || it.total || 0)), 0);
    const historical = Number((p as any).historicalCostCOP) || 0;

    totalPlannedCostCOP += plannedFromMatrix > 0 ? plannedFromMatrix : Number(p.costBudgetBaseline || p.budgetPV || 0);
    totalActualCostCOP += actualFromMatrix + historical;
  }

  const totalCommittedCOP = (purchaseOrders || [])
    .filter((po) => po.status !== 'rejected')
    .reduce((s, po) => {
      const cop = Number(po.totalAmountCOP) || 0;
      if (cop > 0) return s + cop;
      return s + toPureCOP(Number(po.totalAmountUSD) || 0, po.currency || 'USD', trmCOP);
    }, 0);

  const totalEacCOP = Math.max(totalActualCostCOP, totalPlannedCostCOP);
  const hasRealCosts = totalEacCOP > 0 && totalContractedCOP > 0;
  const projectedMarginPct = hasRealCosts
    ? Number((((totalContractedCOP - totalEacCOP) / totalContractedCOP) * 100).toFixed(1))
    : null;
  const projectedMarginPctLabel = projectedMarginPct !== null ? `${projectedMarginPct.toFixed(1)}%` : 'N/D';

  const activeEntries = (journalEntries || []).filter((e) => e.status === 'contabilizado');
  const fromAccountingLedger = activeEntries.length > 0;
  const pg = fromAccountingLedger ? buildIncomeStatementPG(activeEntries) : null;

  const invoicedFromMilestonesCOP = (milestones || [])
    .filter((m) => m.invoiceIssued)
    .reduce((acc, m) => acc + (Number(m.amountCOP) || toPureCOP(Number(m.amountUSD) || 0, 'USD', trmCOP)), 0);

  const invoicedRevenueCOP = pg ? pg.operatingRevenueCOP : invoicedFromMilestonesCOP;
  const effectiveRevenueCOP = pg ? pg.operatingRevenueCOP : invoicedFromMilestonesCOP;

  const approvedAdminExpCOP = (expenses || [])
    .filter((e) => e.status === 'approved' && (!e.projectId || e.imputationType === 'oficina'))
    .reduce((s, e) => s + toPureCOP(Number(e.amount) || 0, e.currency || 'COP', trmCOP), 0);

  const indirectMatrixCOP = (projects || []).reduce((acc, p) => {
    const indirects = ((p as any).costMatrix?.indirectCosts || (p as any).indirectCosts || []) as any[];
    return acc + indirects.reduce((s, i) => s + (Number(i.executedAmount || i.amountCOP || i.subtotal || i.total || 0)), 0);
  }, 0);

  const directCostsCOP = pg ? pg.directCostsCOP : totalActualCostCOP;
  const operatingExpensesCOP = pg ? pg.operatingExpensesCOP : indirectMatrixCOP + approvedAdminExpCOP;
  const grossProfitCOP = effectiveRevenueCOP - directCostsCOP;
  const grossMarginPercent = effectiveRevenueCOP > 0 ? (grossProfitCOP / effectiveRevenueCOP) * 100 : 0;
  const ebitdaCOP = grossProfitCOP - operatingExpensesCOP;
  const ebitdaMarginPercent = effectiveRevenueCOP > 0 ? (ebitdaCOP / effectiveRevenueCOP) * 100 : 0;
  const ebitdaUSD = trmCOP > 0 ? Math.round(ebitdaCOP / trmCOP) : 0;

  const pipelineValueCOP = (opportunities || []).reduce(
    (s, o) => s + toPureCOP(Number(o.estimatedValue) || 0, (o as any).currency || 'COP', trmCOP),
    0
  );

  const pendingReceivablesCOP = (milestones || [])
    .filter((m) => m.invoiceIssued && !m.isPaid)
    .reduce((s, m) => s + (Number(m.amountCOP) || toPureCOP(Number(m.amountUSD) || 0, 'USD', trmCOP)), 0);

  const pendingPayablesCOP = (purchaseOrders || [])
    .filter((po) => po.status !== 'rejected' && po.paymentStatus !== 'paid')
    .reduce((s, po) => {
      const total = Number(po.totalAmountCOP) || toPureCOP(Number(po.totalAmountUSD) || 0, po.currency || 'USD', trmCOP);
      return s + Math.max(0, total - (Number(po.paidAmountCOP) || 0));
    }, 0);

  return {
    totalContractedCOP,
    totalPlannedCostCOP,
    totalActualCostCOP,
    totalEacCOP,
    projectedMarginPctLabel,
    projectedMarginPct,
    totalCommittedCOP,
    invoicedRevenueCOP,
    effectiveRevenueCOP,
    directCostsCOP,
    operatingExpensesCOP,
    grossProfitCOP,
    grossMarginPercent,
    ebitdaCOP,
    ebitdaMarginPercent,
    ebitdaUSD,
    pipelineValueCOP,
    pendingReceivablesCOP,
    pendingPayablesCOP,
    fromAccountingLedger,
  };
}
