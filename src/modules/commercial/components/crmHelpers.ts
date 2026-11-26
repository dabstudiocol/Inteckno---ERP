import { CRMContact, Opportunity, Partner } from '../../../types';
import { getStoredTRM } from '../../../core/services/trmService';
import { calculateDealScore } from '../../../core/services/lucianaService';
import { NewOppFormState } from './NewOpportunityModal';
import { NewContactFormState } from './NewContactModal';

export const INITIAL_OPP_FORM: NewOppFormState = {
  title: '',
  clientName: '',
  clientId: '',
  clientNit: '',
  clientContactPerson: '',
  clientEmail: '',
  clientPhone: '',
  cableType: '',
  country: '',
  currency: 'COP',
  estimatedValue: 0,
  estimatedValueUSD: 0,
  stage: 'qualification',
  expectedCloseDate: '',
  technicalSpecs: '',
  leadSource: '',
  tags: [],
};

export const INITIAL_CONTACT_FORM: NewContactFormState = {
  name: '',
  company: '',
  role: '',
  email: '',
  phone: '',
  stcSystem: '',
  country: 'Colombia',
  notes: '',
  tags: [],
  nit: '',
  dunsId: '',
  website: '',
};

export function buildCombinedClientOptions(partners: Partner[], contacts: CRMContact[]) {
  const list: {
    id: string;
    name: string;
    code?: string;
    taxId?: string;
    contact?: string;
    email?: string;
    phone?: string;
    country?: string;
    cableType?: string;
  }[] = [];
  const seenNames = new Set<string>();

  partners.forEach((p) => {
    const name = (p.name || '').trim();
    if (name && !seenNames.has(name.toLowerCase())) {
      seenNames.add(name.toLowerCase());
      list.push({
        id: p.id,
        name: p.name,
        code: p.taxId ? `NIT: ${p.taxId}` : p.country,
        taxId: p.taxId,
        contact: p.contactPerson,
        email: p.email,
        phone: p.phone,
        country: p.country,
      });
    }
  });

  contacts.forEach((c) => {
    const company = (c.company || '').trim();
    if (company && !seenNames.has(company.toLowerCase())) {
      seenNames.add(company.toLowerCase());
      list.push({
        id: c.id,
        name: company,
        code: c.nit ? `NIT: ${c.nit}` : c.country,
        taxId: c.nit,
        contact: c.name,
        email: c.email,
        phone: c.phone,
        country: c.country,
        cableType: c.stcSystem,
      });
    }
  });

  return list;
}

export function prepareOppForEdit(opp: Opportunity, currentTrm: number): Opportunity {
  let currentScore = opp.aiDealScore;
  let currentDetails = opp.aiDealScoreDetails;
  let currentFactors = opp.aiDealScoreFactors;
  if (!currentScore) {
    const calculated = calculateDealScore(opp);
    currentScore = calculated.score;
    currentDetails = calculated.details;
    currentFactors = calculated.factors;
  }

  let quotations = opp.quotations;
  const isCo = (opp.country || '').toLowerCase().includes('colombia');
  const quoteCurrency: 'COP' | 'USD' | 'EUR' = opp.currency || (isCo ? 'COP' : 'USD');
  const trm = currentTrm > 0 ? currentTrm : getStoredTRM();

  if (!quotations || quotations.length === 0) {
    quotations = [
      {
        id: `COT-${Date.now()}`,
        code: `COT-${opp.code || 'STC'}-01`,
        title: opp.title ? `Cotización: ${opp.title}` : '',
        operationType: isCo ? 'nacional' : 'exportacion',
        items: [],
        subtotal: 0,
        discountPercent: 0,
        discountAmount: 0,
        logisticsCost: 0,
        taxRate: isCo ? 0.19 : 0,
        taxAmount: 0,
        applyReteFuente: isCo,
        reteFuenteRate: 0.04,
        reteFuenteAmount: 0,
        applyReteIca: isCo,
        reteIcaRate: 0.00966,
        reteIcaAmount: 0,
        total: 0,
        netReceivable: 0,
        validUntil: opp.expectedCloseDate || '',
        paymentTerms: '',
        createdAt: new Date().toISOString().split('T')[0],
        incoterm: '',
        currency: quoteCurrency,
        exchangeRateTRM: trm,
        warranty: '',
        notes: '',
      },
    ];
  } else {
    quotations = quotations.map((q) => ({
      ...q,
      exchangeRateTRM: q.exchangeRateTRM && q.exchangeRateTRM >= 3800 ? q.exchangeRateTRM : trm,
    }));
  }

  return {
    ...opp,
    aiDealScore: currentScore,
    aiDealScoreDetails: currentDetails,
    aiDealScoreFactors: currentFactors,
    quotations,
  };
}
