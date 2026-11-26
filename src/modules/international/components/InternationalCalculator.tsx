import React, { useState, useMemo, useEffect } from 'react';
import { getStoredTRM } from '../../../core/services/trmService';
import { getNextAtomicConsecutive } from '../../../core/services/granularRepositories';
import {
  InternationalCalculationState,
  CargoPackage,
  UnitSystem,
  AiPackagingRecommendation,
  AiHsCodeRecommendation,
  GlobalOpportunity,
} from '../types';
import {
  calculateCargoMetrics,
  suggestPackagingAndFreight,
  classifyHsCodeAndFta,
  auditComplianceWithAi,
  getDefaultComplianceStandards,
  CONTAINER_SPECS,
} from '../services/internationalAiService';
import { getGeminiApiKey, testApiKey } from '../../../core/services/aiVisionExpenseService';
import { calculateQuoteBreakdown } from '../services/costCalculatorEngine';
import { QuotePdfModal } from './QuotePdfModal';
import { AiDataSourceInspector } from './AiDataSourceInspector';
import { CalcTopBarAndMeta } from './CalcTopBarAndMeta';
import { CalcLogisticsSection } from './CalcLogisticsSection';
import { CalcIncotermsSection } from './CalcIncotermsSection';
import { CalcCustomsFinanceSection } from './CalcCustomsFinanceSection';
import { CalcSummaryAndCharts } from './CalcSummaryAndCharts';
import { fetchLiveExchangeRates, LiveForexResult } from '../services/exchangeRateService';
import { useErp } from '../../../core/storage/erpStore';
import type { OpportunityQuotation } from '../../../types';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { UniversalModuleConfigModal } from '../../../components/common/UniversalModuleConfigModal';

interface InternationalCalculatorProps {
  initialOpportunity?: GlobalOpportunity | null;
}

export const InternationalCalculator: React.FC<InternationalCalculatorProps> = ({
  initialOpportunity,
}) => {
  const {
    partners,
    contacts,
    opportunities,
    equipment,
    createOpportunity,
    updateOpportunity,
    notify,
    currentUser,
    navigateWithContext,
  } = useErp();

  const [state, setState] = useState<InternationalCalculationState>(() => ({
    unitSystem: 'metric',
    packages: [],
    originCountry: 'Colombia',
    destinationCountry: '',
    destinationCity: '',
    targetPackaging: 'vacio_vci_anticorrosion',
    packagingCostUSD: 0,
    targetFreightMode: 'maritimo_fcl',
    targetContainer: '20ft',
    manufacturingCostUSD: 0,
    baseMarginPct: 0,
    selectedIncoterm: 'DDP',
    inlandFreightOriginUSD: 0,
    exportCustomsAndThcUSD: 0,
    internationalFreightUSD: 0,
    insuranceRatePct: 0,
    insuranceMinUSD: 0,
    destinationThcAndPortUSD: 0,
    inlandFreightDestinationUSD: 0,
    hsCode: '',
    hsDescription: '',
    baseDutyPct: 0,
    isFtaApplied: false,
    ftaAgreementName: '',
    destinationCustomsBrokerUSD: 0,
    localTaxesDestPct: 0,
    quoteCurrency: 'USD',
    exchangeRates: {
      USD: 1,
      EUR: 0.88,
      COP: getStoredTRM(),
      MXN: 17.9,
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
    customsGuaranteeBondUSD: 0,
    returnFreightUSD: 0,
    returnBrokerageUSD: 0,
    ataCarnetNumber: '',
    reimportDeadlineDate: '',
    linkedEquipmentIds: [],
  }));

  const [quoteTitle, setQuoteTitle] = useState('');
  const [clientName, setClientName] = useState('');
  const [isSendingToCrm, setIsSendingToCrm] = useState(false);

  const [aiLoadingLogistics, setAiLoadingLogistics] = useState(false);
  const [aiLogisticsResult, setAiLogisticsResult] = useState<AiPackagingRecommendation | null>(null);

  const [aiLoadingCustoms, setAiLoadingCustoms] = useState(false);
  const [aiCustomsQuery, setAiCustomsQuery] = useState('');
  const [aiCustomsResult, setAiCustomsResult] = useState<AiHsCodeRecommendation | null>(null);

  const [aiLoadingCompliance, setAiLoadingCompliance] = useState(false);
  const [aiComplianceSummary, setAiComplianceSummary] = useState<string | null>(null);

  const [forexData, setForexData] = useState<LiveForexResult | null>(null);
  const [isLoadingForex, setIsLoadingForex] = useState(false);
  const [showInspector, setShowInspector] = useState(false);

  useEffect(() => {
    let isMounted = true;
    fetchLiveExchangeRates().then((res) => {
      if (isMounted) {
        setForexData(res);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleRefreshForex = async () => {
    setIsLoadingForex(true);
    try {
      const res = await fetchLiveExchangeRates();
      setForexData(res);
      setState((prev) => ({
        ...prev,
        exchangeRates: res.rates,
      }));
    } catch (e) {
      console.error('Error al actualizar tasas de cambio en vivo:', e);
    } finally {
      setIsLoadingForex(false);
    }
  };

  useEffect(() => {
    if (initialOpportunity) {
      setQuoteTitle(initialOpportunity.title);
      setClientName(initialOpportunity.entity);
      handleDestinationCountryChange(initialOpportunity.country);
      setState((prev) => ({
        ...prev,
        destinationCountry: initialOpportunity.country,
        destinationCity: initialOpportunity.city,
        manufacturingCostUSD: Math.round(initialOpportunity.budgetUSD * 0.65),
      }));
    }
  }, [initialOpportunity]);

  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [apiKeyTestResult, setApiKeyTestResult] = useState<{ testing: boolean; valid?: boolean; message?: string }>({
    testing: false,
  });
  const hasGeminiApiKey = Boolean(getGeminiApiKey());

  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  const configuredOriginCountries = useModuleCatalog('international', 'originCountries');
  const configuredDestCountries = useModuleCatalog('international', 'destinationCountries');

  const originCountryOptions = useMemo(() => {
    const list = configuredOriginCountries.map((c) => c.name);
    return list.length > 0
      ? list
      : ['Colombia', 'Austria', 'Francia', 'Suiza', 'China', 'Italia', 'Alemania', 'Estados Unidos', 'España'];
  }, [configuredOriginCountries]);

  const destinationCountryOptions = useMemo(() => {
    const list = configuredDestCountries.map((c) => c.name);
    return list.length > 0
      ? list
      : ['México', 'Bolivia', 'Ecuador', 'Estados Unidos', 'Chile', 'Perú', 'Colombia', 'España', 'Suiza', 'Panamá'];
  }, [configuredDestCountries]);

  const breakdown = useMemo(() => calculateQuoteBreakdown(state), [state]);
  const cargoMetrics = useMemo(() => calculateCargoMetrics(state.packages, state.unitSystem), [
    state.packages,
    state.unitSystem,
  ]);

  const handleDestinationCountryChange = (newCountry: string) => {
    const newStandards = getDefaultComplianceStandards(newCountry, quoteTitle);
    let fta = `Tratado Comercial Bilateral con ${newCountry}`;
    const d = newCountry.toLowerCase();
    if (d.includes('méxico') || d.includes('mexico')) fta = 'Tratado de Libre Comercio TLC G3 / Alianza del Pacífico';
    else if (d.includes('estados unidos') || d.includes('ee.uu') || d.includes('usa'))
      fta = 'Tratado de Promoción Comercial (TPA) Colombia - EE.UU.';
    else if (d.includes('chile')) fta = 'Acuerdo de Libre Comercio ACE 24 / Alianza del Pacífico';
    else if (d.includes('bolivia') || d.includes('ecuador') || d.includes('perú') || d.includes('peru'))
      fta = 'Comunidad Andina de Naciones (CAN) - Desgravación 100%';
    else if (d.includes('europa') || d.includes('españa') || d.includes('francia') || d.includes('alemania'))
      fta = 'Acuerdo Comercial Multipartes Unión Europea - Colombia';

    setState((prev) => ({
      ...prev,
      destinationCountry: newCountry,
      ftaAgreementName: fta,
      complianceStandards: newStandards,
    }));
    setAiComplianceSummary(null);
  };

  const handleRunAiCompliance = async () => {
    setAiLoadingCompliance(true);
    try {
      const res = await auditComplianceWithAi(state.destinationCountry, quoteTitle);
      setState((prev) => ({ ...prev, complianceStandards: res.standards }));
      setAiComplianceSummary(res.summary);
    } catch (e) {
      console.error(e);
    } finally {
      setAiLoadingCompliance(false);
    }
  };

  const handleSaveApiKey = async () => {
    setApiKeyTestResult({ testing: true });
    const res = await testApiKey();
    if (res.valid) {
      setApiKeyTestResult({
        testing: false,
        valid: true,
        message: 'Proxy Seguro de IA en Cloud Functions activo y autenticado.',
      });
      setTimeout(() => setIsApiKeyModalOpen(false), 1200);
    } else {
      setApiKeyTestResult({
        testing: false,
        valid: false,
        message: res.error || 'No se pudo verificar el Proxy Cloud IA',
      });
    }
  };

  const toggleUnitSystem = (newSystem: UnitSystem) => {
    if (newSystem === state.unitSystem) return;
    const isToImperial = newSystem === 'imperial';
    const convertedPackages = state.packages.map((pkg) => ({
      ...pkg,
      length: isToImperial ? Math.round(pkg.length / 2.54) : Math.round(pkg.length * 2.54),
      width: isToImperial ? Math.round(pkg.width / 2.54) : Math.round(pkg.width * 2.54),
      height: isToImperial ? Math.round(pkg.height / 2.54) : Math.round(pkg.height * 2.54),
      weight: isToImperial ? Math.round(pkg.weight * 2.20462) : Math.round(pkg.weight / 2.20462),
    }));
    setState((prev) => ({ ...prev, unitSystem: newSystem, packages: convertedPackages }));
  };

  const handleRunAiLogistics = async () => {
    setAiLoadingLogistics(true);
    try {
      const res = await suggestPackagingAndFreight(state.packages, state.destinationCountry, state.unitSystem);
      setAiLogisticsResult(res);
    } catch (e) {
      console.error(e);
    } finally {
      setAiLoadingLogistics(false);
    }
  };

  const handleApplyAiLogistics = () => {
    if (!aiLogisticsResult) return;
    setState((prev) => ({
      ...prev,
      targetPackaging: aiLogisticsResult.packagingType,
      packagingCostUSD: aiLogisticsResult.packagingCostUSD,
      targetFreightMode: aiLogisticsResult.freightMode,
      targetContainer: aiLogisticsResult.containerRecommendation,
    }));
  };

  const handleRunAiCustoms = async () => {
    const textToAnalyze = aiCustomsQuery || quoteTitle || state.packages[0]?.description || 'Maquinaria STC';
    setAiLoadingCustoms(true);
    try {
      const res = await classifyHsCodeAndFta(textToAnalyze, state.destinationCountry, state.originCountry);
      setAiCustomsResult(res);
    } catch (e) {
      console.error(e);
    } finally {
      setAiLoadingCustoms(false);
    }
  };

  const handleApplyAiCustoms = () => {
    if (!aiCustomsResult) return;
    setState((prev) => ({
      ...prev,
      hsCode: aiCustomsResult.hsCode,
      hsDescription: aiCustomsResult.nomenclatureTitle,
      baseDutyPct: aiCustomsResult.generalDutyPct,
      isFtaApplied: aiCustomsResult.hasFtaAgreement,
      ftaAgreementName: aiCustomsResult.ftaName,
    }));
  };

  const handleAddPackage = () => {
    const newPkg: CargoPackage = {
      id: `pkg-${Date.now()}`,
      description: '',
      length: 0,
      width: 0,
      height: 0,
      weight: 0,
      quantity: 1,
      fragile: false,
      moistureSensitive: false,
      stackable: true,
    };
    setState((prev) => ({ ...prev, packages: [...prev.packages, newPkg] }));
  };

  const handleRemovePackage = (id: string) => {
    setState((prev) => ({ ...prev, packages: prev.packages.filter((p) => p.id !== id) }));
  };

  const handleSendToCrm = async () => {
    if (isSendingToCrm) return;
    setIsSendingToCrm(true);
    try {
      const titleToUse =
        quoteTitle.trim() || `Suministro Internacional (${state.selectedIncoterm}) - ${state.destinationCountry || 'Exportación'}`;
      const clientToUse = clientName.trim() || 'Cliente Internacional';
      const copRate = state.exchangeRates.COP || getStoredTRM();
      const totalUSD = Math.round(breakdown.selectedIncotermPriceUSD || 0);
      const totalCOP = Math.round(totalUSD * copRate);
      const exwCOP = Math.round((breakdown.exwPriceUSD || 0) * copRate);
      const logisticsCOP = Math.max(0, totalCOP - exwCOP);

      const currentYear = new Date().getFullYear();
      let quoteCode = `COT-INT-${currentYear}-${String(opportunities.length + 1).padStart(3, '0')}`;
      try {
        const atomic = await getNextAtomicConsecutive({
          counterKey: 'international_quotes',
          prefix: 'COT-INT',
          minSeedValue: opportunities.length,
          padLength: 3,
          includeYear: true,
          actorId: currentUser?.id,
        });
        quoteCode = atomic.formattedCode;
      } catch (err) {
        console.warn('[InternationalCalculator] Fallback consecutivo local:', err);
      }

      const quotationItems = [
        {
          id: `q-item-mfg-${Date.now()}`,
          category: 'Repuesto/Suministro',
          description: `${titleToUse} (Base EXW / Fabricación)`,
          qty: 1,
          unitPrice: exwCOP,
          currency: 'COP' as const,
        },
        ...(logisticsCOP > 0
          ? [
              {
                id: `q-item-log-${Date.now()}`,
                category: 'Logística/Viáticos',
                description: `Logística internacional, embalaje, flete, seguro y aduana hasta ${state.selectedIncoterm} (${state.destinationCity || state.destinationCountry})`,
                qty: 1,
                unitPrice: logisticsCOP,
                currency: 'COP' as const,
              },
            ]
          : []),
      ];

      const newQuotation: OpportunityQuotation = {
        id: `COT-INT-${Date.now()}`,
        code: quoteCode,
        title: titleToUse,
        operationType: 'exportacion',
        items: quotationItems,
        subtotal: totalCOP,
        logisticsCost: logisticsCOP,
        taxRate: 0,
        taxAmount: 0,
        total: totalCOP,
        validUntil: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        paymentTerms: state.creditTermDays > 0 ? `Crédito ${state.creditTermDays} días` : 'Según contrato',
        createdAt: new Date().toISOString().split('T')[0],
        incoterm: state.selectedIncoterm,
        customsSubheading: state.hsCode,
        destinationCity: state.destinationCity,
        exchangeRateTRM: copRate,
        currency: 'COP',
        notes: `Generada desde Calculadora Internacional. Incoterm ${state.selectedIncoterm} 2020. Destino: ${state.destinationCity}, ${state.destinationCountry}. Total USD ${totalUSD.toLocaleString('en-US')}.`,
      };

      const existingOpp = opportunities.find(
        (o) => o.title.toLowerCase() === titleToUse.toLowerCase() && o.stage !== 'awarded' && o.stage !== 'lost'
      );

      if (existingOpp) {
        updateOpportunity(existingOpp.id, {
          stage: 'economic_proposal',
          estimatedValueUSD: totalUSD || existingOpp.estimatedValueUSD,
          quotations: [newQuotation, ...(existingOpp.quotations || [])],
        });
        notify(
          'success',
          'Cotización Sincronizada con CRM',
          `Se adjuntó la oferta ${newQuotation.code} (USD ${totalUSD.toLocaleString('en-US')}) a "${existingOpp.title}".`
        );
        navigateWithContext('comercial', 'view_opportunity', { oppId: existingOpp.id });
      } else {
        createOpportunity({
          title: titleToUse,
          clientId: '',
          clientName: clientToUse,
          cableType: '',
          country: state.destinationCountry,
          estimatedValueUSD: totalUSD,
          currency: 'USD',
          stage: 'economic_proposal',
          expectedCloseDate: newQuotation.validUntil,
          technicalSpecs: '',
          assignedOwnerId: currentUser?.id || '',
          assignedOwnerName: currentUser?.name || '',
          quotations: [newQuotation],
        });
        notify(
          'success',
          'Oportunidad Creada en CRM',
          `La cotización ${newQuotation.code} quedó registrada en el pipeline comercial.`
        );
        navigateWithContext('comercial', 'view_opportunity', { query: titleToUse });
      }
    } finally {
      setIsSendingToCrm(false);
    }
  };

  const currentContainerSpec = CONTAINER_SPECS[state.targetContainer] || CONTAINER_SPECS['20ft'];
  const volumeFitPct = Math.min(100, Math.round((cargoMetrics.totalCBM / currentContainerSpec.maxCBM) * 100));
  const weightFitPct = Math.min(100, Math.round((cargoMetrics.totalGrossWeightKg / currentContainerSpec.maxPayloadKg) * 100));

  return (
    <div className="w-full max-w-full min-w-0 overflow-x-hidden space-y-4 sm:space-y-6">
      <CalcTopBarAndMeta
        initialOpportunity={initialOpportunity}
        state={state}
        setState={setState}
        breakdown={breakdown}
        volumeFitPct={volumeFitPct}
        quoteTitle={quoteTitle}
        setQuoteTitle={setQuoteTitle}
        clientName={clientName}
        setClientName={setClientName}
        partners={partners}
        contacts={contacts}
        originCountryOptions={originCountryOptions}
        destinationCountryOptions={destinationCountryOptions}
        handleDestinationCountryChange={handleDestinationCountryChange}
        showInspector={showInspector}
        setShowInspector={setShowInspector}
        hasGeminiApiKey={hasGeminiApiKey}
        onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)}
        onSendToCrm={handleSendToCrm}
        isSendingToCrm={isSendingToCrm}
        aiCustomsResult={aiCustomsResult}
        onSendOemRequisition={() => {
          navigateWithContext('compras', 'create_oem_requisition', {
            source: 'international_calculator',
            hsCode: aiCustomsResult?.hsCode || state.hsCode || '',
            currency: 'USD',
          });
          notify('info', 'Solicitud OEM', 'Redirigiendo a Compras con datos de importación OEM...');
        }}
        onOpenPdfModal={() => setIsPdfModalOpen(true)}
        onOpenConfigModal={() => setIsConfigModalOpen(true)}
        onBackToRadar={() => navigateWithContext('radar-oportunidades', 'view_radar', {})}
      />

      {showInspector && (
        <AiDataSourceInspector
          state={state}
          breakdown={breakdown}
          forexData={forexData}
          onRefreshForex={handleRefreshForex}
          isLoadingForex={isLoadingForex}
          aiLogisticsResult={aiLogisticsResult}
          aiCustomsResult={aiCustomsResult}
          aiComplianceSummary={aiComplianceSummary}
          hasGeminiApiKey={hasGeminiApiKey}
          onOpenApiKeyModal={() => setIsApiKeyModalOpen(true)}
        />
      )}

      {/* Grid de 5 Módulos */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-6">
          <CalcLogisticsSection
            state={state}
            setState={setState}
            cargoMetrics={cargoMetrics}
            currentContainerSpec={currentContainerSpec}
            volumeFitPct={volumeFitPct}
            weightFitPct={weightFitPct}
            toggleUnitSystem={toggleUnitSystem}
            handleAddPackage={handleAddPackage}
            handleRemovePackage={handleRemovePackage}
            aiLoadingLogistics={aiLoadingLogistics}
            aiLogisticsResult={aiLogisticsResult}
            handleRunAiLogistics={handleRunAiLogistics}
            handleApplyAiLogistics={handleApplyAiLogistics}
          />
          <CalcIncotermsSection
            state={state}
            setState={setState}
            breakdown={breakdown}
            equipmentList={equipment}
          />
        </div>

        <CalcCustomsFinanceSection
          state={state}
          setState={setState}
          breakdown={breakdown}
          aiLoadingCustoms={aiLoadingCustoms}
          aiCustomsQuery={aiCustomsQuery}
          setAiCustomsQuery={setAiCustomsQuery}
          aiCustomsResult={aiCustomsResult}
          handleRunAiCustoms={handleRunAiCustoms}
          handleApplyAiCustoms={handleApplyAiCustoms}
          isLoadingForex={isLoadingForex}
          handleRefreshForex={handleRefreshForex}
          onOpenInspector={() => setShowInspector(true)}
          aiLoadingCompliance={aiLoadingCompliance}
          aiComplianceSummary={aiComplianceSummary}
          handleRunAiCompliance={handleRunAiCompliance}
        />
      </div>

      <CalcSummaryAndCharts
        breakdown={breakdown}
        isApiKeyModalOpen={isApiKeyModalOpen}
        onCloseApiKeyModal={() => setIsApiKeyModalOpen(false)}
        apiKeyTestResult={apiKeyTestResult}
        onTestApiKey={handleSaveApiKey}
      />

      <QuotePdfModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        state={state}
        breakdown={breakdown}
        quoteTitle={quoteTitle}
        clientName={clientName}
      />

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="international"
      />
    </div>
  );
};
