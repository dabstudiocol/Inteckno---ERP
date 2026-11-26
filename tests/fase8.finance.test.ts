import { describe, it, expect } from 'vitest';
import {
  validateBalancedEntry,
  buildJournalEntry,
  buildReversalJournalEntry,
  buildTrialBalance,
  buildIncomeStatementPG,
  buildBalanceSheetESF,
} from '../src/modules/billing/services/accountingEngine';
import {
  calculateAiuBreakdown,
  checkMinimumWithholdingThreshold,
  buildExogena1001,
} from '../src/modules/billing/services/taxColombiaEngine';
import { calculateColombianTaxesAndWithholdings } from '../src/modules/billing/services/dianTaxRulesEngine';
import {
  calculateRealizedFxDifference,
  calculateUnrealizedMonthEndFx,
} from '../src/modules/billing/services/fxRevaluationEngine';
import { validateThreeWayMatch } from '../src/core/services/inventoryCostEngine';
import { buildSodPaymentOrder } from '../src/modules/procurement/components/payablesHelpers';
import {
  computeDeterministicWebCryptoHash,
  generateCufe,
} from '../src/modules/billing/services/dianElectronicBillingGateway';
import { computeExecutiveBiMetrics } from '../src/modules/dashboard/biMetricsEngine';
import type { AccountingPeriod } from '../src/types/accounting';
import type { DianRutData, PurchaseOrder } from '../src/types';

describe('Fase 8 — Contabilidad NIIF/PUC, Tributario, NIC 21, CxP, DIAN y BI', () => {
  it('1. Valida partida doble cuadrada, contrapartida de reversión y reportes ESF/P&G', () => {
    const unbalanced = validateBalancedEntry([
      { accountCode: '130505', debitCOP: 1000000, creditCOP: 0 },
      { accountCode: '413505', debitCOP: 0, creditCOP: 900000 },
    ]);
    expect(unbalanced.valid).toBe(false);
    expect(unbalanced.differenceCOP).toBe(100000);

    const entry = buildJournalEntry({
      entryNumber: 'FE-ITK-2026-0001',
      date: '2026-03-15',
      description: 'Factura Hito 1 STC',
      originType: 'INVOICE',
      originId: 'ms-1',
      createdBy: 'usr-fin',
      projectId: 'prj-1',
      costCenter: 'CC-STC-01',
      lines: [
        { lineNumber: 1, accountCode: '130505', accountName: 'Clientes Nacionales', debitCOP: 11900000, creditCOP: 0, description: 'CxC', thirdPartyNit: '900123456', thirdPartyName: 'Metro', projectId: 'prj-1', costCenter: 'CC-STC-01' },
        { lineNumber: 2, accountCode: '413505', accountName: 'Ingresos STC', debitCOP: 0, creditCOP: 10000000, description: 'Ingreso', projectId: 'prj-1', costCenter: 'CC-STC-01' },
        { lineNumber: 3, accountCode: '240801', accountName: 'IVA Generado', debitCOP: 0, creditCOP: 1900000, description: 'IVA', projectId: 'prj-1', costCenter: 'CC-STC-01' },
      ],
    });
    expect(entry.totalDebitCOP).toBe(11900000);
    expect(entry.totalCreditCOP).toBe(11900000);
    expect(entry.periodKey).toBe('2026-03');

    const reversal = buildReversalJournalEntry(entry, {
      reversalDate: '2026-03-20',
      entryNumber: 'REV-FE-0001',
      createdBy: 'usr-fin',
      reason: 'Anulación',
    });
    expect(reversal.reversesEntryId).toBe(entry.id);
    expect(reversal.lines[0].creditCOP).toBe(11900000);

    const tb = buildTrialBalance([entry, reversal]);
    expect(tb.balanced).toBe(true);
    const pg = buildIncomeStatementPG([entry], { projectId: 'prj-1' });
    expect(pg.revenueCOP).toBe(10000000);
    const esf = buildBalanceSheetESF([entry]);
    expect(esf.balanced).toBe(true);
    expect(esf.assetsCOP).toBe(esf.totalLiabilitiesAndEquityCOP);
  });

  it('2. Bloquea estrictamente la creación de asientos en períodos contables cerrados', () => {
    const closedPeriod: AccountingPeriod = {
      id: '2026-02',
      periodKey: '2026-02',
      year: 2026,
      month: 2,
      status: 'cerrado',
    };
    expect(() =>
      buildJournalEntry(
        {
          entryNumber: 'AS-02',
          date: '2026-02-10',
          description: 'Intento en mes cerrado',
          originType: 'MANUAL',
          originId: 'm-02',
          createdBy: 'usr-fin',
          lines: [
            { lineNumber: 1, accountCode: '519525', accountName: 'Gastos', debitCOP: 50000, creditCOP: 0, description: 'D' },
            { lineNumber: 2, accountCode: '110505', accountName: 'Caja', debitCOP: 0, creditCOP: 50000, description: 'C' },
          ],
        },
        [closedPeriod]
      )
    ).toThrow(/cerrado/i);
  });

  it('3. Calcula AIU (Art. 462-1 E.T.) gravando solo Utilidad y ReteIVA 15% en Régimen Simple O-47', () => {
    const aiu = calculateAiuBreakdown(100000000, 10, 5, 10, 0.19);
    expect(aiu.adminAmountCOP).toBe(10000000);
    expect(aiu.unforeseenAmountCOP).toBe(5000000);
    expect(aiu.utilityAmountCOP).toBe(10000000);
    expect(aiu.ivaBaseCOP).toBe(10000000);
    expect(aiu.ivaAmountCOP).toBe(1900000);
    expect(aiu.grandTotalCOP).toBe(126900000);

    const threshold = checkMinimumWithholdingThreshold(100000, 'servicios', 2026);
    expect(threshold.applies).toBe(false);

    const simpleRut: DianRutData = {
      nit: '900888777',
      dv: '1',
      razonSocial: 'Servicios RST S.A.S.',
      tipoPersona: 'juridica',
      responsabilidades: [{ code: 'O-47', name: 'Régimen Simple', description: 'RST' }],
      municipio: 'Medellín',
      departamento: 'Antioquia',
      direccion: 'Cra 43',
      telefono: '6040000',
    };
    const taxes = calculateColombianTaxesAndWithholdings(10000000, 'mantenimiento_maquinaria', simpleRut, false, {
      year: 2026,
      applyUvtThresholds: true,
    });
    expect(taxes.applyReteFuente).toBe(false);
    expect(taxes.applyReteIca).toBe(false);
    expect(taxes.applyReteIva).toBe(true);
    expect(taxes.reteIvaRate).toBe(0.15);
    expect(taxes.reteIvaAmount).toBe(285000);

    const exogena = buildExogena1001([], 2026);
    expect(exogena).toEqual([]);
  });

  it('4. Calcula diferencia en cambio realizada y cierre mensual NIC 21 hacia 421020/530525', () => {
    const realized = calculateRealizedFxDifference({
      amountUSD: 10000,
      accrualTrm: 4000,
      settlementTrm: 4200,
      direction: 'receivable',
      reference: 'FAC-USD-01',
    });
    expect(realized.isGain).toBe(true);
    expect(realized.differenceCOP).toBe(2000000);
    expect(realized.fxAccountCode).toBe('421020');

    const monthEnd = calculateUnrealizedMonthEndFx(
      [
        {
          id: 'bal-1',
          reference: 'OC-EXT-01',
          direction: 'payable',
          currency: 'USD',
          openAmountUSD: 5000,
          bookedTrm: 4000,
        },
      ],
      4150,
      '2026-03-31',
      'NIC21-2026-03',
      'usr-fin'
    );
    expect(monthEnd.totalLossCOP).toBe(750000);
    expect(monthEnd.journalEntry).not.toBeNull();
    expect(monthEnd.journalEntry?.totalDebitCOP).toBe(750000);
  });

  it('5. Exige 3-Way Match y SoD en órdenes de pago CxP', () => {
    const po: PurchaseOrder = {
      id: 'po-1',
      orderNumber: 'OC-2026-01',
      supplierId: 'sup-1',
      supplierName: 'Proveedor Cables S.A.',
      projectId: 'prj-1',
      projectCode: 'PRJ-01',
      items: [{ sku: 'CAB-01', name: 'Cable', quantity: 10, unitPriceCOP: 100000, totalCOP: 1000000 } as any],
      totalAmountCOP: 1000000,
      totalAmountUSD: 250,
      currency: 'COP',
      status: 'approved',
      issueDate: '2026-03-01',
      createdBy: 'usr-comp',
    } as any;
    const noReceipt = validateThreeWayMatch({
      po,
      itemReceipts: [{ sku: 'CAB-01', receivedQty: 0 }],
      invoiceNumber: 'FE-99',
      invoiceTotalCOP: 1000000,
    });
    expect(noReceipt.matched).toBe(false);

    const sodOrder = buildSodPaymentOrder({
      po,
      paymentAmountInput: 1000000,
      date: '2026-03-10',
      reason: noReceipt.reason,
      createdBy: 'usr-comp',
    });
    expect(sodOrder.status).toBe('pendiente_aprobacion');
    expect(sodOrder.createdBy).toBe('usr-comp');
  });

  it('6. Genera hashes DIAN deterministas sin Math.random()', async () => {
    const c1 = generateCufe('FE-1', '2026-03-15', '10:00:00', 1000, 190, 1190, '901166216', '800123456');
    const c2 = generateCufe('FE-1', '2026-03-15', '10:00:00', 1000, 190, 1190, '901166216', '800123456');
    expect(c1).toBe(c2);
    expect(c1.length).toBe(64);

    const h1 = await computeDeterministicWebCryptoHash('FE-1|030|2026-03-15');
    const h2 = await computeDeterministicWebCryptoHash('FE-1|030|2026-03-15');
    expect(h1).toBe(h2);
    expect(h1.length).toBe(64);
  });

  it('7. Calcula métricas BI en COP puro sin mezcla USD/COP y retorna N/D sin costos', () => {
    const biNoCosts = computeExecutiveBiMetrics({
      projects: [{ id: 'p1', code: 'P1', name: 'Teleférico', contractPrice: 10000, currency: 'USD' } as any],
      purchaseOrders: [{ id: 'po1', status: 'approved', totalAmountCOP: 0, totalAmountUSD: 1000, currency: 'USD' } as any],
      milestones: [],
      expenses: [],
      trmCOP: 4000,
    });
    expect(biNoCosts.totalContractedCOP).toBe(40000000);
    expect(biNoCosts.totalCommittedCOP).toBe(4000000);
    expect(biNoCosts.projectedMarginPctLabel).toBe('N/D');
  });
});
