import { describe, it, expect } from 'vitest';
import { calculateQuoteBreakdown } from '../src/modules/international/services/costCalculatorEngine';
import type { InternationalCalculationState } from '../src/modules/international/types';
import {
  evaluatePolicyAlert,
  applyContractAddendumWithPolicyAlert,
  computeRupResidualSummary,
} from '../src/core/services/contractService';
import { checkThirdPartyCompliance } from '../src/core/services/complianceGateService';
import { buildAwardedProjectPayload } from '../src/core/storage/domains/commercialSlice';
import type { Contract, ContractAddendum, ContractPolicy, Opportunity, RupProfile } from '../src/types';
import type { DueDiligenceRecord } from '../src/types/compliance';

function createBaseIntlState(overrides: Partial<InternationalCalculationState> = {}): InternationalCalculationState {
  return {
    unitSystem: 'metric',
    packages: [
      {
        id: 'pkg-1',
        description: 'Equipo END MRT',
        length: 100,
        width: 100,
        height: 100,
        weight: 500,
        quantity: 2,
        fragile: false,
        moistureSensitive: false,
        stackable: true,
      },
    ],
    originCountry: 'Colombia',
    destinationCountry: 'México',
    destinationCity: 'CDMX',
    targetPackaging: 'vacio_vci_anticorrosion',
    packagingCostUSD: 500,
    targetFreightMode: 'maritimo_fcl',
    targetContainer: '40ft',
    manufacturingCostUSD: 10000,
    baseMarginPct: 20,
    selectedIncoterm: 'DDP',
    inlandFreightOriginUSD: 300,
    exportCustomsAndThcUSD: 200,
    internationalFreightUSD: 1500,
    insuranceRatePct: 0.65,
    insuranceMinUSD: 150,
    destinationThcAndPortUSD: 400,
    inlandFreightDestinationUSD: 300,
    hsCode: '8428.60.00',
    hsDescription: 'Teleféricos y equipos',
    baseDutyPct: 10,
    isFtaApplied: false,
    ftaAgreementName: '',
    destinationCustomsBrokerUSD: 350,
    localTaxesDestPct: 16,
    quoteCurrency: 'USD',
    exchangeRates: {
      USD: 1,
      EUR: 0.88,
      COP: 4000,
      MXN: 18,
      CLP: 960,
      PEN: 3.42,
      BOB: 6.96,
      CHF: 0.83,
    },
    forexRiskMarginPct: 0,
    hasLetterOfCredit: false,
    letterOfCreditCostPct: 0,
    hasBankGuarantee: false,
    bankGuaranteeCostUSD: 0,
    creditTermDays: 0,
    financingAnnualRatePct: 0,
    complianceStandards: [],
    exportRegime: 'exportacion_definitiva',
    ...overrides,
  };
}

describe('Fase 3 — Calculadora Internacional, Exportación Temporal END, Contratos, SAGRILAFT y Traspaso CRM->Proyectos', () => {
  it('calcula exportación definitiva y respeta tasa de seguro 0% y mínimo 0% con ??', () => {
    const stateZeroIns = createBaseIntlState({
      insuranceRatePct: 0,
      insuranceMinUSD: 0,
    });
    const res = calculateQuoteBreakdown(stateZeroIns);

    expect(res.exwPriceUSD).toBe(12000);
    expect(res.fobPriceUSD).toBe(13000);
    expect(res.cfrPriceUSD).toBe(14500);
    expect(res.transitInsuranceUSD).toBe(0);
    expect(res.importDutyUSD).toBeGreaterThan(0);
    expect(res.dutySuspendedUSD).toBe(0);
    expect(res.containerOccupancyPct).toBeCloseTo((2 / 67.7) * 100, 1);
  });

  it('suspende aranceles/IVA y suma póliza + retorno en Exportación Temporal END / Cuaderno ATA', () => {
    const temporalState = createBaseIntlState({
      exportRegime: 'exportacion_temporal_end',
      customsGuaranteeBondUSD: 600,
      returnFreightUSD: 1200,
      returnBrokerageUSD: 250,
      ataCarnetNumber: 'CO-ATA-2026-001',
      reimportDeadlineDate: '2026-12-31',
    });
    const res = calculateQuoteBreakdown(temporalState);

    expect(res.importDutyUSD).toBe(0);
    expect(res.destinationTaxesUSD).toBe(0);
    expect(res.dutySuspendedUSD).toBeGreaterThan(0);
    expect(res.customsGuaranteeBondUSD).toBe(600);
    expect(res.returnLogisticsUSD).toBe(1450);
    expect(res.ddpPriceUSD).toBe(
      res.dapPriceUSD + res.importBrokerAndFormalitiesUSD + 600 + 1450
    );
  });

  it('evalúa alertas de pólizas STC, dispara requiere_ampliacion en Otrosí y pondera Cupo RUP en Consorcio', () => {
    const policy: ContractPolicy = {
      id: 'pol-1',
      contractId: 'ctr-1',
      policyType: 'cumplimiento',
      policyNumber: 'POL-001',
      insurerName: 'Seguros Bolívar',
      insuredAmountCOP: 100_000_000,
      startDate: '2026-01-01',
      expiryDate: '2026-06-15',
      status: 'vigente',
    };

    const alert15 = evaluatePolicyAlert(policy, '2026-06-05');
    expect(alert15.alertTier).toBe('critica_15d');

    const contract: Contract = {
      id: 'ctr-1',
      contractNumber: 'CTR-2026-001',
      title: 'Mantenimiento Cablebús',
      clientId: 'cli-1',
      clientName: 'STE',
      modality: 'global',
      currency: 'COP',
      contractValueCOP: 500_000_000,
      advancePercentage: 20,
      retentionPercentage: 10,
      startDate: '2026-01-01',
      endDate: '2026-06-30',
      status: 'activo',
      isConsortium: true,
      intecknoParticipationPct: 40,
      policies: [policy],
      addendums: [],
      createdAt: '2026-01-01',
    };

    const addendum: ContractAddendum = {
      id: 'add-1',
      contractId: 'ctr-1',
      code: 'OTROSI-01',
      title: 'Ampliación de alcance y plazo',
      type: 'ambos',
      valueDeltaCOP: 100_000_000,
      newEndDate: '2026-09-30',
      approvedBy: 'Gerencia',
      approvedAt: '2026-05-01',
    };

    const { updatedContract, affectedPoliciesCount } = applyContractAddendumWithPolicyAlert({
      contract,
      addendum,
    });
    expect(affectedPoliciesCount).toBe(1);
    expect(updatedContract.contractValueCOP).toBe(600_000_000);
    expect(updatedContract.endDate).toBe('2026-09-30');
    expect(updatedContract.policies[0].status).toBe('requiere_ampliacion');

    const rup: RupProfile = {
      id: 'rup_profile',
      rupNumber: 'RUP-123',
      rupRenewalDate: '2027-01-01',
      kMaxContractingCOP: 1_000_000_000,
      unspscCodes: ['72151500'],
    };
    const rupSummary = computeRupResidualSummary(rup, [updatedContract]);
    // 600M * 40% participación = 240M comprometidos -> 760M residual
    expect(rupSummary.committedCOP).toBe(240_000_000);
    expect(rupSummary.kResidualCOP).toBe(760_000_000);
  });

  it('bloquea compuerta SAGRILAFT/PTEE ante registro faltante, rechazado o vencido y aprueba vigente', () => {
    const baseRecord: DueDiligenceRecord = {
      id: 'dd-1',
      entityId: '900123456-7',
      entityName: 'Cliente S.A.S.',
      entityDocument: '900123456-7',
      counterpartyType: 'client',
      riskLevel: 'bajo',
      status: 'APROBADO',
      screeningChecks: [],
      beneficialOwners: [],
      originOfFundsDeclared: true,
      reviewedBy: 'Oficial Cumplimiento',
      reviewedAt: '2026-01-10',
      expiresAt: '2027-01-10',
      createdBy: 'usr-comp',
      createdAt: '2026-01-05',
      updatedAt: '2026-01-10',
    };

    expect(checkThirdPartyCompliance('900123456-7', []).allowed).toBe(false);
    expect(
      checkThirdPartyCompliance('900123456-7', [{ ...baseRecord, status: 'RECHAZADO' }], new Date('2026-06-01'))
        .allowed
    ).toBe(false);
    expect(
      checkThirdPartyCompliance('900123456-7', [baseRecord], new Date('2027-02-01')).allowed
    ).toBe(false);
    expect(
      checkThirdPartyCompliance('900123456-7', [baseRecord], new Date('2026-06-01')).allowed
    ).toBe(true);
  });

  it('construye traspaso determinista CRM -> Proyectos: costCenter === code, costMatrix: [] y Precio != Costo', () => {
    const opp: Opportunity = {
      id: 'opp-1',
      code: 'OPP-2026-010',
      title: 'Suministro e Inspección Cable',
      clientId: 'cli-1',
      clientName: 'Metro Medellín',
      cableType: 'Inspección END',
      country: 'Colombia',
      estimatedValueUSD: 50000,
      currency: 'COP',
      stage: 'economic_proposal',
      expectedCloseDate: '2026-08-30',
      technicalSpecs: '',
      assignedOwnerId: 'usr-com',
      assignedOwnerName: 'Comercial',
      createdAt: '2026-05-01',
      quotations: [
        {
          id: 'q-1',
          code: 'COT-001',
          title: 'Oferta Cable',
          items: [
            {
              id: 'qi-1',
              category: 'Servicio',
              description: 'Inspección MRT',
              qty: 1,
              unitPrice: 200_000_000,
              currency: 'COP',
            },
          ],
          subtotal: 200_000_000,
          taxRate: 0.19,
          taxAmount: 38_000_000,
          total: 238_000_000,
          currency: 'COP',
          validUntil: '2026-09-01',
          paymentTerms: '30 días',
          createdAt: '2026-05-01',
        },
      ],
    };

    const project = buildAwardedProjectPayload({
      opp,
      existingProjectCount: 2,
      customData: {
        code: 'PRJ-2026-003',
        contractAmount: 238_000_000,
        projectLeaderId: 'usr-pm',
        projectLeaderName: 'Líder PM',
      },
    });

    expect(project.code).toBe('PRJ-2026-003');
    expect(project.costCenter).toBe('PRJ-2026-003');
    expect(project.costMatrix).toEqual([]);
    // Precio != Costo: sin offerBudget ni costBudgetBaseline explícito, el costo planeado NO copia contractAmount ni unitPrice
    expect(project.budgetPV).toBe(0);
    expect(project.costBudgetBaseline).toBe(0);
    expect(project.projectItems?.[0]?.budgetPlanned).toBe(0);
  });

  it('calcula Cupo RUP Comprometido y K Residual ponderado por % Consorcio y cascada de Otrosí', async () => {
    const { computeRupResidualSummary, applyContractAddendumWithPolicyAlert } = await import(
      '../src/core/services/contractService'
    );
    const rup = {
      id: 'rup_profile',
      rupNumber: 'RUP-001',
      rupRenewalDate: '2027-01-01',
      kMaxContractingCOP: 100_000_000,
      unspscCodes: [],
    };
    const contracts: any[] = [
      {
        id: 'CTR-1',
        contractNumber: 'CTR-2026-001',
        title: 'Contrato Consorcio',
        modality: 'global',
        clientName: 'Cliente A',
        clientNit: '9001',
        contractValueCOP: 40_000_000,
        status: 'activo',
        isConsortium: true,
        intecknoParticipationPct: 50,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        policies: [
          {
            id: 'POL-1',
            contractId: 'CTR-1',
            policyType: 'cumplimiento',
            policyNumber: 'P-100',
            insurerName: 'Seguros',
            insuredAmountCOP: 8_000_000,
            startDate: '2026-01-01',
            expiryDate: '2027-01-01',
            status: 'vigente',
          },
        ],
        addendums: [],
      },
    ];

    const summary = computeRupResidualSummary(rup, contracts);
    expect(summary.committedCOP).toBe(20_000_000);
    expect(summary.kResidualCOP).toBe(80_000_000);

    const { updatedContract, affectedPoliciesCount } = applyContractAddendumWithPolicyAlert({
      contract: contracts[0],
      addendum: {
        id: 'OTR-1',
        contractId: 'CTR-1',
        code: 'OTR-01',
        title: 'Adición en valor',
        type: 'valor',
        valueDeltaCOP: 10_000_000,
        approvedAt: '2026-06-01',
        approvedBy: 'Gerencia',
      },
    });
    expect(updatedContract.contractValueCOP).toBe(50_000_000);
    expect(affectedPoliciesCount).toBe(1);
    expect(updatedContract.policies[0].status).toBe('requiere_ampliacion');
  });

  it('asigna vigencias legales diferenciadas en buildStandardPoliciesForContract y libera cupo RUP al liquidar', async () => {
    const { buildStandardPoliciesForContract, computeRupResidualSummary } = await import(
      '../src/core/services/contractService'
    );
    const pols = buildStandardPoliciesForContract({
      id: 'CTR-2026-010',
      contractNumber: 'CTR-2026-010',
      title: 'Obra STC',
      modality: 'global',
      clientName: 'Cliente',
      clientNit: '9001',
      contractValueCOP: 100_000_000,
      advancePercentage: 0,
      retentionPercentage: 5,
      penaltyClausePct: 10,
      startDate: '2026-01-15',
      endDate: '2026-02-15',
      status: 'activo',
      isConsortium: false,
      intecknoParticipationPct: 100,
      policies: [],
      addendums: [],
      createdAt: '2026-01-15T00:00:00Z',
    });

    expect(pols.every((p) => (p.status as string) === 'pendiente_emision')).toBe(true);
    expect(pols.find((p) => p.policyType === 'buen_manejo_anticipo')).toBeUndefined();
    expect(pols.find((p) => p.policyType === 'cumplimiento')?.expiryDate).toBe('2026-08-15');
    expect(pols.find((p) => p.policyType === 'salarios_prestaciones')?.expiryDate).toBe('2029-02-15');
    expect(pols.find((p) => p.policyType === 'estabilidad_obra')?.expiryDate).toBe('2031-02-15');

    const rup = {
      id: 'rup_profile',
      rupNumber: 'RUP-001',
      rupRenewalDate: '2027-01-01',
      kMaxContractingCOP: 100_000_000,
      unspscCodes: [],
    };
    const summaryLiquidado = computeRupResidualSummary(rup, [
      { id: 'CTR-LIQ', contractValueCOP: 80_000_000, status: 'liquidado', isConsortium: false, intecknoParticipationPct: 100 } as any,
    ]);
    expect(summaryLiquidado.committedCOP).toBe(0);
    expect(summaryLiquidado.kResidualCOP).toBe(100_000_000);
  });

  it('calcula el 5to día hábil de abril en Colombia y recalcula pólizas pendiente_emision al editar contrato', async () => {
    const { getNextColombiaRupRenewalDate, reconcilePoliciesOnContractEdit } = await import(
      '../src/core/services/contractService'
    );
    // 2026: 1=mié, 2=jue, 3=vie, 4=sáb, 5=dom, 6=lun, 7=mar -> 5to día hábil = 2026-04-07
    expect(getNextColombiaRupRenewalDate(new Date('2026-02-01T12:00:00Z'))).toBe('2026-04-07');

    const prevContract: any = {
      id: 'CTR-1',
      contractNumber: 'CTR-2026-001',
      contractValueCOP: 100_000_000,
      advancePercentage: 0,
      startDate: '2026-01-01',
      endDate: '2026-02-01',
    };
    const nextContract: any = {
      ...prevContract,
      contractValueCOP: 150_000_000,
      advancePercentage: 20,
      endDate: '2026-03-01',
    };
    const existingPolicies: any[] = [
      {
        id: 'POL-1',
        contractId: 'CTR-1',
        policyType: 'cumplimiento',
        policyNumber: 'PEND-CTR-2026-001-1',
        insurerName: 'Por asignar aseguradora',
        insuredAmountCOP: 20_000_000,
        porcentajeAmparo: 20,
        startDate: '2026-01-01',
        expiryDate: '2026-08-01',
        status: 'pendiente_emision',
      },
    ];
    const { updatedPolicies, createdPolicies, affectedCount } = reconcilePoliciesOnContractEdit(
      prevContract,
      nextContract,
      existingPolicies
    );
    expect(affectedCount).toBe(1);
    expect(updatedPolicies[0].insuredAmountCOP).toBe(30_000_000);
    expect(updatedPolicies[0].expiryDate).toBe('2026-09-01');
    expect(createdPolicies.length).toBe(1);
    expect(createdPolicies[0].policyType).toBe('buen_manejo_anticipo');
    expect(createdPolicies[0].insuredAmountCOP).toBe(30_000_000);
  });
});
