import { InternationalCalculationState, QuoteCostBreakdown } from '../types';
import { calculateCargoMetrics, CONTAINER_SPECS } from './internationalAiService';
import { getStoredTRM } from '../../../core/services/trmService';

export function calculateQuoteBreakdown(state: InternationalCalculationState): QuoteCostBreakdown {
  const metrics = calculateCargoMetrics(state.packages, state.unitSystem);

  // 1. EXW (Costo Base + Utilidad Base de Fabricación)
  const exwManufacturingUSD = state.manufacturingCostUSD || 0;
  const exwBaseProfitUSD = exwManufacturingUSD * ((state.baseMarginPct || 0) / 100);
  const exwPriceUSD = exwManufacturingUSD + exwBaseProfitUSD;

  // 2. FOB / FCA (Salida de Origen)
  const exportPackagingUSD = state.packagingCostUSD || 0;
  const inlandFreightOriginUSD = state.inlandFreightOriginUSD || 0;
  const exportCustomsUSD = state.exportCustomsAndThcUSD || 0;
  const fobPriceUSD = exwPriceUSD + exportPackagingUSD + inlandFreightOriginUSD + exportCustomsUSD;

  // 3. CFR / CPT (Flete Internacional)
  const internationalFreightUSD = state.internationalFreightUSD || 0;
  const cfrPriceUSD = fobPriceUSD + internationalFreightUSD;

  // 4. CIF / CIP (Seguro Marítimo / Aéreo)
  const insuranceRatePct = state.insuranceRatePct ?? 0.65;
  const insuranceMinUSD = state.insuranceMinUSD ?? 150;
  const calculatedInsurance = cfrPriceUSD * (insuranceRatePct / 100);
  const transitInsuranceUSD = Math.max(calculatedInsurance, insuranceMinUSD);
  const cifPriceUSD = cfrPriceUSD + transitInsuranceUSD;

  // 5. DAP (Llegada a Puerto Destino + Transporte Terrestre Interno)
  const destinationPortAndThcUSD = state.destinationThcAndPortUSD || 0;
  const inlandFreightDestinationUSD = state.inlandFreightDestinationUSD || 0;
  const dapPriceUSD = cifPriceUSD + destinationPortAndThcUSD + inlandFreightDestinationUSD;

  // 6. DDP / Régimen Exportación Temporal END (Cuaderno ATA)
  const isTemporalEnd = state.exportRegime === 'exportacion_temporal_end';
  const effectiveDutyPct = state.isFtaApplied ? 0 : (state.baseDutyPct || 0);
  const rawImportDutyUSD = Math.round(cifPriceUSD * (effectiveDutyPct / 100));
  const importBrokerAndFormalitiesUSD = state.destinationCustomsBrokerUSD || 0;
  const rawImportTaxBaseUSD = cifPriceUSD + rawImportDutyUSD;
  const rawDestinationTaxesUSD = Math.round(rawImportTaxBaseUSD * ((state.localTaxesDestPct || 0) / 100));

  const importDutyUSD = isTemporalEnd ? 0 : rawImportDutyUSD;
  const destinationTaxesUSD = isTemporalEnd ? 0 : rawDestinationTaxesUSD;
  const dutySuspendedUSD = isTemporalEnd ? rawImportDutyUSD + rawDestinationTaxesUSD : 0;

  const customsGuaranteeBondUSD = isTemporalEnd ? (state.customsGuaranteeBondUSD || 0) : 0;
  const returnLogisticsUSD = isTemporalEnd
    ? (state.returnFreightUSD || 0) + (state.returnBrokerageUSD || 0)
    : 0;
  const temporalExtrasUSD = customsGuaranteeBondUSD + returnLogisticsUSD;

  const ddpPriceUSD =
    dapPriceUSD + importDutyUSD + importBrokerAndFormalitiesUSD + destinationTaxesUSD + temporalExtrasUSD;

  // Base de precio según el Incoterm seleccionado por el usuario
  let baseIncotermPriceUSD = 0;
  switch (state.selectedIncoterm) {
    case 'EXW':
      baseIncotermPriceUSD = exwPriceUSD;
      break;
    case 'FCA':
    case 'FOB':
      baseIncotermPriceUSD = fobPriceUSD;
      break;
    case 'CPT':
    case 'CFR':
      baseIncotermPriceUSD = cfrPriceUSD;
      break;
    case 'CIP':
    case 'CIF':
      baseIncotermPriceUSD = cifPriceUSD;
      break;
    case 'DAP':
      baseIncotermPriceUSD = dapPriceUSD;
      break;
    case 'DDP':
    default:
      baseIncotermPriceUSD = ddpPriceUSD;
      break;
  }
  if (isTemporalEnd && state.selectedIncoterm !== 'DDP') {
    baseIncotermPriceUSD += temporalExtrasUSD;
  }

  // Costos Financieros & Gestión de Riesgo (calculados sobre el subtotal del Incoterm)
  const forexRiskBufferUSD = Math.round(baseIncotermPriceUSD * ((state.forexRiskMarginPct || 0) / 100));

  const letterOfCreditCostUSD = state.hasLetterOfCredit
    ? Math.round(baseIncotermPriceUSD * ((state.letterOfCreditCostPct || 0) / 100))
    : 0;

  const bankGuaranteeCostUSD = state.hasBankGuarantee ? (state.bankGuaranteeCostUSD || 0) : 0;

  const financingCostUSD =
    state.creditTermDays > 0
      ? Math.round(baseIncotermPriceUSD * ((state.financingAnnualRatePct || 0) / 100) * (state.creditTermDays / 360))
      : 0;

  const totalFinancialCostUSD = forexRiskBufferUSD + letterOfCreditCostUSD + bankGuaranteeCostUSD + financingCostUSD;

  // Compliance & Normativas Técnicas Seleccionadas
  const complianceCostUSD = state.complianceStandards
    ? state.complianceStandards.filter((s) => s.selected).reduce((acc, s) => acc + (s.estimatedCostUSD || 0), 0)
    : 0;

  // Precio Final Comercial en USD para el cliente
  const selectedIncotermPriceUSD = Math.round(baseIncotermPriceUSD + totalFinancialCostUSD + complianceCostUSD);

  // Conversión a la divisa solicitada por el cliente
  const targetRate = state.exchangeRates[state.quoteCurrency] || 1;
  const selectedIncotermPriceTargetCurrency = Math.round(selectedIncotermPriceUSD * targetRate * 100) / 100;

  // Costo Real Total para Inteckno (gastos puros sin margen de ganancia)
  let directExpensesUSD = 0;
  if (['FCA', 'FOB', 'CFR', 'CPT', 'CIF', 'CIP', 'DAP', 'DDP'].includes(state.selectedIncoterm)) {
    directExpensesUSD += exportPackagingUSD + inlandFreightOriginUSD + exportCustomsUSD;
  }
  if (['CFR', 'CPT', 'CIF', 'CIP', 'DAP', 'DDP'].includes(state.selectedIncoterm)) {
    directExpensesUSD += internationalFreightUSD;
  }
  if (['CIF', 'CIP', 'DAP', 'DDP'].includes(state.selectedIncoterm)) {
    directExpensesUSD += transitInsuranceUSD;
  }
  if (['DAP', 'DDP'].includes(state.selectedIncoterm)) {
    directExpensesUSD += destinationPortAndThcUSD + inlandFreightDestinationUSD;
  }
  if (state.selectedIncoterm === 'DDP') {
    directExpensesUSD += importDutyUSD + importBrokerAndFormalitiesUSD + destinationTaxesUSD;
  }
  if (isTemporalEnd) {
    directExpensesUSD += temporalExtrasUSD;
  }

  // Costos financieros puros asumidos (excluyendo el colchón forex que es margen de contingencia)
  const financialExpensesUSD = letterOfCreditCostUSD + bankGuaranteeCostUSD + financingCostUSD;
  const complianceExpensesUSD = complianceCostUSD;

  const totalCostIntecknoUSD = Math.round(exwManufacturingUSD + directExpensesUSD + financialExpensesUSD + complianceExpensesUSD);
  
  // Utilidad Real Inteckno (Precio Final menos Costos Reales)
  const totalProfitIntecknoUSD = selectedIncotermPriceUSD - totalCostIntecknoUSD;
  const totalProfitIntecknoCOP = Math.round(totalProfitIntecknoUSD * (state.exchangeRates.COP || getStoredTRM()));

  const netMarginPct = selectedIncotermPriceUSD > 0
    ? Math.round((totalProfitIntecknoUSD / selectedIncotermPriceUSD) * 1000) / 10
    : 0;

  return {
    exwManufacturingUSD,
    exwBaseProfitUSD,
    exwPriceUSD,

    exportPackagingUSD,
    inlandFreightOriginUSD,
    exportCustomsUSD,
    fobPriceUSD,

    internationalFreightUSD,
    cfrPriceUSD,

    transitInsuranceUSD,
    cifPriceUSD,

    destinationPortAndThcUSD,
    inlandFreightDestinationUSD,
    dapPriceUSD,

    importDutyUSD,
    importBrokerAndFormalitiesUSD,
    destinationTaxesUSD,
    dutySuspendedUSD,
    customsGuaranteeBondUSD,
    returnLogisticsUSD,
    ddpPriceUSD,

    forexRiskBufferUSD,
    letterOfCreditCostUSD,
    bankGuaranteeCostUSD,
    financingCostUSD,
    totalFinancialCostUSD,

    complianceCostUSD,

    selectedIncotermPriceUSD,
    selectedIncotermPriceTargetCurrency,
    totalCostIntecknoUSD,
    totalProfitIntecknoUSD,
    totalProfitIntecknoCOP,
    netMarginPct,

    totalGrossWeightKg: metrics.totalGrossWeightKg,
    totalCBM: metrics.totalCBM,
    volumetricWeightKg: metrics.totalAirVolumetricKg,
    chargeableWeightKg: ['aereo_carga', 'aereo_express'].includes(state.targetFreightMode)
      ? metrics.chargeableWeightAirKg
      : metrics.chargeableWeightSeaKg,
    containerOccupancyPct: Math.min(
      100,
      Math.round((metrics.totalCBM / (CONTAINER_SPECS[state.targetContainer]?.maxCBM || 33.2)) * 100)
    ),
  };
}
