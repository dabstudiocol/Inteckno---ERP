/**
 * Motor Puro de Contabilidad Partida Doble & PUC Colombia (NIIF Pymes)
 * Sin dependencias de React, Firebase ni Math.random(); sin propiedades undefined.
 */
import type {
  AccountClass,
  AccountNature,
  AccountingAccount,
  AccountingPeriod,
  JournalEntry,
  JournalLine,
  JournalOriginType,
} from '../../../types/accounting';

const acc = (
  code: string,
  name: string,
  accountClass: AccountClass,
  nature: AccountNature,
  requiresThirdParty = false,
  requiresCostCenter = false
): AccountingAccount => ({
  id: code,
  code,
  name,
  accountClass,
  nature,
  isActive: true,
  requiresThirdParty,
  requiresCostCenter,
});

export const INTECKNO_BASE_PUC: AccountingAccount[] = [
  // Clase 1: Activo
  acc('110505', 'Caja General', '1', 'debito'),
  acc('110510', 'Cajas Menores', '1', 'debito', true, true),
  acc('111005', 'Bancos Moneda Nacional', '1', 'debito'),
  acc('111010', 'Bancos Moneda Extranjera', '1', 'debito'),
  acc('130505', 'Clientes Nacionales', '1', 'debito', true, true),
  acc('130510', 'Clientes del Exterior', '1', 'debito', true, true),
  acc('135515', 'Anticipo Retención en la Fuente', '1', 'debito', true),
  acc('135517', 'Impuesto a las Ventas Retenido (ReteIVA)', '1', 'debito', true),
  acc('135518', 'Impuesto de Industria y Comercio Retenido', '1', 'debito', true),
  acc('136505', 'Anticipos y Préstamos a Trabajadores', '1', 'debito', true),
  acc('143505', 'Inventario Repuestos e Insumos STC', '1', 'debito', false, true),
  // Clase 2: Pasivo
  acc('220505', 'Proveedores Nacionales', '2', 'credito', true, true),
  acc('221005', 'Proveedores del Exterior', '2', 'credito', true, true),
  acc('233525', 'Servicios Técnicos y Subcontratos por Pagar', '2', 'credito', true, true),
  acc('236505', 'Retención en la Fuente - Salarios y Pagos Laborales', '2', 'credito', true),
  acc('236515', 'Retención en la Fuente - Honorarios', '2', 'credito', true),
  acc('236525', 'Retención en la Fuente - Servicios', '2', 'credito', true),
  acc('236540', 'Retención en la Fuente - Compras', '2', 'credito', true),
  acc('236701', 'IVA Retenido por Pagar (ReteIVA)', '2', 'credito', true),
  acc('236801', 'ReteICA por Pagar', '2', 'credito', true),
  acc('237005', 'Aportes a Entidades Promotoras de Salud (EPS)', '2', 'credito', true),
  acc('237006', 'Aportes a Administradoras de Riesgos Laborales (ARL)', '2', 'credito', true),
  acc('237010', 'Aportes a ICBF, SENA y Cajas de Compensación', '2', 'credito', true),
  acc('238030', 'Fondos de Cesantías y/o Pensiones por Pagar', '2', 'credito', true),
  acc('240801', 'IVA Generado por Pagar', '2', 'credito', true),
  acc('240802', 'IVA Descontable por Compras y Servicios', '2', 'debito', true),
  acc('250505', 'Salarios por Pagar', '2', 'credito', true, true),
  acc('261005', 'Provisión Cesantías', '2', 'credito', true),
  acc('261010', 'Provisión Intereses sobre Cesantías', '2', 'credito', true),
  acc('261015', 'Provisión Vacaciones', '2', 'credito', true),
  acc('261020', 'Provisión Prima de Servicios', '2', 'credito', true),
  // Clase 3: Patrimonio
  acc('310505', 'Capital Suscrito y Pagado', '3', 'credito'),
  acc('360505', 'Utilidad del Ejercicio', '3', 'credito'),
  acc('370505', 'Utilidades Acumuladas', '3', 'credito'),
  // Clase 4: Ingresos
  acc('413505', 'Ingresos Servicios Ingeniería y Montaje STC', '4', 'credito', true, true),
  acc('413510', 'Ingresos Ensayos No Destructivos END / MRT', '4', 'credito', true, true),
  acc('413515', 'Venta de Repuestos y Equipos', '4', 'credito', true, true),
  acc('421020', 'Ingresos por Diferencia en Cambio', '4', 'credito', true, true),
  // Clase 5: Gastos
  acc('510506', 'Sueldos y Salarios Administración', '5', 'debito', true),
  acc('510515', 'Horas Extras y Recargos Administración', '5', 'debito', true),
  acc('510527', 'Auxilio de Transporte Administración', '5', 'debito', true),
  acc('510530', 'Cesantías, Prima, Vacaciones y Prestaciones Admin', '5', 'debito', true),
  acc('510568', 'Aportes Seguridad Social y Parafiscales Admin', '5', 'debito', true),
  acc('513530', 'Servicios Técnicos y Honorarios', '5', 'debito', true, true),
  acc('519525', 'Gastos Generales de Operación', '5', 'debito', true, true),
  acc('530525', 'Gastos por Diferencia en Cambio', '5', 'debito', true, true),
  // Clase 6: Costos de Ventas y Servicios
  acc('613505', 'Costo Directo Operación Proyectos STC y END', '6', 'debito', true, true),
  acc('613510', 'Costo Materiales y Repuestos Consumidos', '6', 'debito', true, true),
  // Clase 7: Costos de Producción / Operación
  acc('710505', 'Materiales Directos de Obra STC', '7', 'debito', true, true),
  acc('720505', 'Mano de Obra Directa Proyectos STC', '7', 'debito', true, true),
  acc('720515', 'Mano de Obra Directa - Prestaciones y Aportes STC', '7', 'debito', true, true),
  acc('730505', 'Costos Indirectos (Grúas, Logística y Pólizas)', '7', 'debito', true, true),
];

export function getPeriodKeyFromDate(dateStr: string): string {
  const clean = (dateStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    throw new Error(`Fecha contable inválida "${dateStr}". Se requiere formato YYYY-MM-DD.`);
  }
  return clean.slice(0, 7);
}

export function isPeriodClosed(periodKey: string, periods: AccountingPeriod[] = []): boolean {
  const found = periods.find((p) => p.periodKey === periodKey || p.id === periodKey);
  return found?.status === 'cerrado';
}

export interface BalanceValidationResult {
  valid: boolean;
  totalDebitCOP: number;
  totalCreditCOP: number;
  differenceCOP: number;
  errors: string[];
}

export function validateBalancedEntry(
  lines: Array<Pick<JournalLine, 'accountCode' | 'debitCOP' | 'creditCOP'>>
): BalanceValidationResult {
  const errors: string[] = [];
  if (!Array.isArray(lines) || lines.length < 2) {
    errors.push('Un asiento contable requiere al menos 2 líneas (partida doble).');
  }

  let totalDebitCOP = 0;
  let totalCreditCOP = 0;

  (lines || []).forEach((line, idx) => {
    const debit = Math.round(Number(line.debitCOP || 0));
    const credit = Math.round(Number(line.creditCOP || 0));
    if (!line.accountCode || !line.accountCode.trim()) {
      errors.push(`Línea ${idx + 1}: código de cuenta PUC requerido.`);
    }
    if (debit < 0 || credit < 0) {
      errors.push(`Línea ${idx + 1}: débitos y créditos no pueden ser negativos.`);
    }
    if (debit > 0 && credit > 0) {
      errors.push(`Línea ${idx + 1}: una línea no puede tener débito y crédito simultáneos.`);
    }
    if (debit === 0 && credit === 0) {
      errors.push(`Línea ${idx + 1}: debe tener un valor mayor a cero en débito o crédito.`);
    }
    totalDebitCOP += debit;
    totalCreditCOP += credit;
  });

  const differenceCOP = Math.abs(totalDebitCOP - totalCreditCOP);
  if (totalDebitCOP <= 0) {
    errors.push('El total débito debe ser mayor a cero.');
  }
  if (totalDebitCOP !== totalCreditCOP) {
    errors.push(`Asiento desbalanceado: Débito ${totalDebitCOP} vs Crédito ${totalCreditCOP}.`);
  }

  return {
    valid: errors.length === 0 && totalDebitCOP === totalCreditCOP && totalDebitCOP > 0,
    totalDebitCOP,
    totalCreditCOP,
    differenceCOP,
    errors,
  };
}

function sanitizeLine(line: JournalLine, index: number, accountCatalog: AccountingAccount[]): JournalLine {
  const matched = accountCatalog.find((a) => a.code === line.accountCode);
  const clean: JournalLine = {
    lineNumber: line.lineNumber || index + 1,
    accountCode: line.accountCode.trim(),
    accountName: line.accountName || matched?.name || `Cuenta ${line.accountCode}`,
    debitCOP: Math.round(Number(line.debitCOP || 0)),
    creditCOP: Math.round(Number(line.creditCOP || 0)),
    description: line.description || '',
  };
  if (line.thirdPartyId) clean.thirdPartyId = line.thirdPartyId;
  if (line.thirdPartyNit) clean.thirdPartyNit = line.thirdPartyNit;
  if (line.thirdPartyName) clean.thirdPartyName = line.thirdPartyName;
  if (line.projectId) clean.projectId = line.projectId;
  if (line.costCenter) clean.costCenter = line.costCenter;
  if (line.currency) clean.currency = line.currency;
  if (typeof line.foreignAmount === 'number') clean.foreignAmount = line.foreignAmount;
  if (typeof line.trm === 'number') clean.trm = line.trm;
  return clean;
}

export interface BuildJournalEntryInput {
  id?: string;
  entryNumber: string;
  date: string;
  description: string;
  originType: JournalOriginType;
  originId: string;
  idempotencyKey?: string;
  lines: JournalLine[];
  createdBy: string;
  createdAt?: string;
  projectId?: string;
  costCenter?: string;
  reversesEntryId?: string;
}

export function buildJournalEntry(
  input: BuildJournalEntryInput,
  periods: AccountingPeriod[] = [],
  accountCatalog: AccountingAccount[] = INTECKNO_BASE_PUC
): JournalEntry {
  const periodKey = getPeriodKeyFromDate(input.date);
  if (isPeriodClosed(periodKey, periods)) {
    throw new Error(`El período contable ${periodKey} está cerrado; no se permiten nuevos asientos.`);
  }

  const sanitizedLines = input.lines.map((l, i) => sanitizeLine(l, i, accountCatalog));
  const balance = validateBalancedEntry(sanitizedLines);
  if (!balance.valid) {
    throw new Error(`No se puede construir el asiento: ${balance.errors.join(' ')}`);
  }

  const idempotencyKey = input.idempotencyKey || `${input.originType}:${input.originId}:${periodKey}`;
  const safeId = (input.id || `je_${idempotencyKey}`).replace(/[^a-zA-Z0-9_-]/g, '_');

  const entry: JournalEntry = {
    id: safeId,
    entryNumber: input.entryNumber,
    date: input.date,
    periodKey,
    description: input.description,
    originType: input.originType,
    originId: input.originId,
    idempotencyKey,
    lines: sanitizedLines,
    totalDebitCOP: balance.totalDebitCOP,
    totalCreditCOP: balance.totalCreditCOP,
    status: 'contabilizado',
    createdBy: input.createdBy,
    createdAt: input.createdAt || `${input.date}T00:00:00.000Z`,
  };

  if (input.projectId) entry.projectId = input.projectId;
  if (input.costCenter) entry.costCenter = input.costCenter;
  if (input.reversesEntryId) entry.reversesEntryId = input.reversesEntryId;
  return entry;
}

export function buildReversalJournalEntry(
  original: JournalEntry,
  params: {
    reversalDate: string;
    entryNumber: string;
    createdBy: string;
    reason: string;
    createdAt?: string;
  },
  periods: AccountingPeriod[] = [],
  accountCatalog: AccountingAccount[] = INTECKNO_BASE_PUC
): JournalEntry {
  if (original.status === 'revertido') {
    throw new Error(`El asiento ${original.entryNumber} ya fue revertido.`);
  }

  const reversedLines: JournalLine[] = original.lines.map((line, idx) => ({
    ...line,
    lineNumber: idx + 1,
    debitCOP: line.creditCOP,
    creditCOP: line.debitCOP,
    description: `Reversión (${params.reason}): ${line.description}`,
  }));

  return buildJournalEntry(
    {
      id: `je_rev_${original.id}`,
      entryNumber: params.entryNumber,
      date: params.reversalDate,
      description: `Reversión asiento ${original.entryNumber}: ${params.reason}`,
      originType: 'REVERSAL',
      originId: original.id,
      idempotencyKey: `REVERSAL:${original.id}`,
      lines: reversedLines,
      createdBy: params.createdBy,
      createdAt: params.createdAt,
      projectId: original.projectId,
      costCenter: original.costCenter,
      reversesEntryId: original.id,
    },
    periods,
    accountCatalog
  );
}

export interface FinancialReportFilter {
  periodKey?: string;
  projectId?: string;
  costCenter?: string;
}

function filterLines(entries: JournalEntry[], filter?: FinancialReportFilter): JournalLine[] {
  const lines: JournalLine[] = [];
  for (const entry of entries || []) {
    if (filter?.periodKey && entry.periodKey !== filter.periodKey) continue;
    for (const line of entry.lines || []) {
      const lineProj = line.projectId || entry.projectId;
      const lineCc = line.costCenter || entry.costCenter;
      if (filter?.projectId && lineProj !== filter.projectId) continue;
      if (filter?.costCenter && lineCc !== filter.costCenter) continue;
      lines.push(line);
    }
  }
  return lines;
}

export interface TrialBalanceRow {
  accountCode: string;
  accountName: string;
  accountClass: AccountClass;
  totalDebitCOP: number;
  totalCreditCOP: number;
  netBalanceCOP: number;
}

export function buildTrialBalance(
  entries: JournalEntry[],
  accountCatalog: AccountingAccount[] = INTECKNO_BASE_PUC,
  filter?: FinancialReportFilter
): { rows: TrialBalanceRow[]; totalDebitCOP: number; totalCreditCOP: number; balanced: boolean } {
  const lines = filterLines(entries, filter);
  const map = new Map<string, TrialBalanceRow>();

  for (const line of lines) {
    const existing = map.get(line.accountCode);
    const accMeta = accountCatalog.find((a) => a.code === line.accountCode);
    const accountClass = (accMeta?.accountClass || line.accountCode.charAt(0) || '1') as AccountClass;
    if (existing) {
      existing.totalDebitCOP += line.debitCOP;
      existing.totalCreditCOP += line.creditCOP;
    } else {
      map.set(line.accountCode, {
        accountCode: line.accountCode,
        accountName: line.accountName || accMeta?.name || line.accountCode,
        accountClass,
        totalDebitCOP: line.debitCOP,
        totalCreditCOP: line.creditCOP,
        netBalanceCOP: 0,
      });
    }
  }

  const rows = Array.from(map.values())
    .map((r) => {
      const isDebitNature = r.accountClass === '1' || r.accountClass === '5' || r.accountClass === '6' || r.accountClass === '7';
      return {
        ...r,
        netBalanceCOP: isDebitNature ? r.totalDebitCOP - r.totalCreditCOP : r.totalCreditCOP - r.totalDebitCOP,
      };
    })
    .sort((a, b) => a.accountCode.localeCompare(b.accountCode));

  const totalDebitCOP = rows.reduce((s, r) => s + r.totalDebitCOP, 0);
  const totalCreditCOP = rows.reduce((s, r) => s + r.totalCreditCOP, 0);
  return { rows, totalDebitCOP, totalCreditCOP, balanced: totalDebitCOP === totalCreditCOP };
}

export function buildIncomeStatementPG(
  entries: JournalEntry[],
  filter?: FinancialReportFilter,
  accountCatalog: AccountingAccount[] = INTECKNO_BASE_PUC
) {
  const { rows } = buildTrialBalance(entries, accountCatalog, filter);
  const byAccount = rows.filter((r) => ['4', '5', '6', '7'].includes(r.accountClass));

  const operatingRevenueCOP = byAccount
    .filter((r) => r.accountClass === '4' && !r.accountCode.startsWith('421020'))
    .reduce((s, r) => s + r.netBalanceCOP, 0);
  const fxIncomeCOP = byAccount
    .filter((r) => r.accountCode.startsWith('421020'))
    .reduce((s, r) => s + r.netBalanceCOP, 0);
  const revenueCOP = operatingRevenueCOP + fxIncomeCOP;

  const directCostsCOP = byAccount
    .filter((r) => r.accountClass === '6' || r.accountClass === '7')
    .reduce((s, r) => s + r.netBalanceCOP, 0);

  const operatingExpensesCOP = byAccount
    .filter((r) => r.accountClass === '5' && !r.accountCode.startsWith('530525'))
    .reduce((s, r) => s + r.netBalanceCOP, 0);
  const fxExpenseCOP = byAccount
    .filter((r) => r.accountCode.startsWith('530525'))
    .reduce((s, r) => s + r.netBalanceCOP, 0);

  const grossProfitCOP = operatingRevenueCOP - directCostsCOP;
  const operatingIncomeCOP = grossProfitCOP - operatingExpensesCOP;
  const netIncomeCOP = revenueCOP - directCostsCOP - operatingExpensesCOP - fxExpenseCOP;

  return {
    operatingRevenueCOP,
    fxIncomeCOP,
    revenueCOP,
    directCostsCOP,
    grossProfitCOP,
    operatingExpensesCOP,
    fxExpenseCOP,
    operatingIncomeCOP,
    netIncomeCOP,
    byAccount,
  };
}

export function buildBalanceSheetESF(
  entries: JournalEntry[],
  filter?: FinancialReportFilter,
  accountCatalog: AccountingAccount[] = INTECKNO_BASE_PUC
) {
  const { rows } = buildTrialBalance(entries, accountCatalog, filter);
  const pg = buildIncomeStatementPG(entries, filter, accountCatalog);
  const byAccount = rows.filter((r) => ['1', '2', '3'].includes(r.accountClass));

  const assetsCOP = byAccount.filter((r) => r.accountClass === '1').reduce((s, r) => s + r.netBalanceCOP, 0);
  const liabilitiesCOP = byAccount.filter((r) => r.accountClass === '2').reduce((s, r) => s + r.netBalanceCOP, 0);
  const equityBaseCOP = byAccount.filter((r) => r.accountClass === '3').reduce((s, r) => s + r.netBalanceCOP, 0);
  const currentPeriodResultCOP = pg.netIncomeCOP;
  const equityCOP = equityBaseCOP + currentPeriodResultCOP;
  const totalLiabilitiesAndEquityCOP = liabilitiesCOP + equityCOP;

  return {
    assetsCOP,
    liabilitiesCOP,
    equityBaseCOP,
    currentPeriodResultCOP,
    equityCOP,
    totalLiabilitiesAndEquityCOP,
    balanced: assetsCOP === totalLiabilitiesAndEquityCOP,
    byAccount,
  };
}

export interface PayrollAccrualJournalInput {
  sourceId: string;
  entryNumber: string;
  date: string; // YYYY-MM-DD
  periodKey?: string;
  employeeName: string;
  employeeDocument: string;
  isDirectProjectLabor?: boolean;
  projectId?: string;
  costCenter?: string;
  salaryAndExtrasCOP: number;
  transportAllowanceCOP: number;
  employerSocialSecurityAndParafiscalesCOP: number;
  provisionsCOP: number;
  netPayCOP: number;
  healthAndPensionPayableCOP: number;
  arlAndParafiscalesPayableCOP: number;
  withholdingTaxCOP: number;
  otherDeductionsCOP?: number;
  provisionsPayableCOP: number;
  createdBy: string;
}

export function buildPayrollAccrualJournalEntry(
  input: PayrollAccrualJournalInput,
  periods: AccountingPeriod[] = [],
  accountCatalog: AccountingAccount[] = INTECKNO_BASE_PUC
): JournalEntry {
  const periodKey = input.periodKey || getPeriodKeyFromDate(input.date);
  const salaryAcct = input.isDirectProjectLabor ? '720505' : '510506';
  const laborBenefitsAcct = input.isDirectProjectLabor ? '720515' : '510530';
  const socialSecAcct = input.isDirectProjectLabor ? '720515' : '510568';

  const rawLines: Array<Omit<JournalLine, 'lineNumber' | 'accountName'> & { accountName?: string }> = [];
  const pushDebit = (accountCode: string, amount: number, desc: string) => {
    const val = Math.round(Number(amount) || 0);
    if (val <= 0) return;
    rawLines.push({
      accountCode,
      debitCOP: val,
      creditCOP: 0,
      description: desc,
      thirdPartyNit: input.employeeDocument,
      thirdPartyName: input.employeeName,
      projectId: input.projectId,
      costCenter: input.costCenter,
    });
  };
  const pushCredit = (accountCode: string, amount: number, desc: string) => {
    const val = Math.round(Number(amount) || 0);
    if (val <= 0) return;
    rawLines.push({
      accountCode,
      debitCOP: 0,
      creditCOP: val,
      description: desc,
      thirdPartyNit: input.employeeDocument,
      thirdPartyName: input.employeeName,
      projectId: input.projectId,
      costCenter: input.costCenter,
    });
  };

  pushDebit(salaryAcct, input.salaryAndExtrasCOP, `Salarios y recargos (${input.employeeName})`);
  pushDebit('510527', input.transportAllowanceCOP, `Auxilio de transporte (${input.employeeName})`);
  pushDebit(socialSecAcct, input.employerSocialSecurityAndParafiscalesCOP, `Aportes PILA y parafiscales (${input.employeeName})`);
  pushDebit(laborBenefitsAcct, input.provisionsCOP, `Provisiones prestaciones sociales (${input.employeeName})`);

  pushCredit('250505', input.netPayCOP, `Neto salarios por pagar (${input.employeeName})`);
  pushCredit('237005', input.healthAndPensionPayableCOP, `Aportes EPS y pensión por pagar (${input.employeeName})`);
  pushCredit('237010', input.arlAndParafiscalesPayableCOP, `ARL, CCF, SENA e ICBF por pagar (${input.employeeName})`);
  pushCredit('236505', input.withholdingTaxCOP, `Retefuente salarios Art. 383 ET (${input.employeeName})`);
  pushCredit('136505', input.otherDeductionsCOP || 0, `Descuentos/préstamos empleados (${input.employeeName})`);
  pushCredit('261005', input.provisionsPayableCOP, `Provisiones prestaciones por pagar (${input.employeeName})`);

  const lines: JournalLine[] = rawLines.map((l, idx) => ({
    lineNumber: idx + 1,
    accountCode: l.accountCode,
    accountName: l.accountName || '',
    debitCOP: l.debitCOP,
    creditCOP: l.creditCOP,
    description: l.description,
    thirdPartyNit: l.thirdPartyNit,
    thirdPartyName: l.thirdPartyName,
    projectId: l.projectId,
    costCenter: l.costCenter,
  }));

  return buildJournalEntry(
    {
      entryNumber: input.entryNumber,
      date: input.date,
      description: `Causación nómina/liquidación ${periodKey} - ${input.employeeName}`,
      originType: 'PAYROLL',
      originId: input.sourceId,
      idempotencyKey: `PAYROLL:${input.sourceId}:${periodKey}`,
      lines,
      createdBy: input.createdBy,
      projectId: input.projectId,
      costCenter: input.costCenter,
    },
    periods,
    accountCatalog
  );
}
