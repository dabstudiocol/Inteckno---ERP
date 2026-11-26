import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';
import { getStoredTRM } from './trmService';
import type { Opportunity } from '../../types';

export interface DealScoreFactorRule {
  id: string;
  name: string;
  category: 'core' | 'geography' | 'value' | 'source' | 'stakeholders' | 'stage' | 'aging';
  weight: number; // Porcentaje de impacto (+ o -)
  enabled: boolean;
  description: string;
}

export interface DealScoreSettings {
  baseScore: number;
  rules: DealScoreFactorRule[];
}

export const DEFAULT_DEAL_SCORE_SETTINGS: DealScoreSettings = {
  baseScore: 35,
  rules: [
    {
      id: 'rule-core',
      name: 'Especialidad Core STC / Teleféricos',
      category: 'core',
      weight: 15,
      enabled: true,
      description: 'Suma si el sistema es teleférico, monocable, bicable, funicular o cables aéreos.',
    },
    {
      id: 'rule-colombia',
      name: 'Sede e Infraestructura en Colombia',
      category: 'geography',
      weight: 15,
      enabled: true,
      description: 'Suma si el proyecto opera en Colombia (Medellín, Bogotá, Manizales, etc.).',
    },
    {
      id: 'rule-latam',
      name: 'Corredor Internacional LATAM',
      category: 'geography',
      weight: 10,
      enabled: true,
      description: 'Suma si opera en México, Ecuador, Bolivia, Perú o Chile.',
    },
    {
      id: 'rule-optimal-budget',
      name: 'Presupuesto Óptimo ($30k - $400k USD)',
      category: 'value',
      weight: 15,
      enabled: true,
      description: 'Suma si el valor estimado se encuentra en el rango de mayor rentabilidad y adjudicación.',
    },
    {
      id: 'rule-formal-source',
      name: 'Licitación Pública o Cliente Recurrente',
      category: 'source',
      weight: 10,
      enabled: true,
      description: 'Suma si proviene de SECOP II, CompraNet o es cliente con historial previo.',
    },
    {
      id: 'rule-stakeholder-decisor',
      name: 'Decisor Económico Vinculado en Mapa',
      category: 'stakeholders',
      weight: 10,
      enabled: true,
      description: 'Suma si la oportunidad cuenta con un tomador de decisión (Gerente/Director) identificado.',
    },
    {
      id: 'rule-stage-progress',
      name: 'Fase Avanzada de Evaluación / Negociación',
      category: 'stage',
      weight: 10,
      enabled: true,
      description: 'Suma si está en etapa de propuesta económica o revisión formal.',
    },
    {
      id: 'rule-inactivity-warning',
      name: 'Alerta de Inactividad (> 15 días)',
      category: 'aging',
      weight: -10,
      enabled: true,
      description: 'Resta si no se registra actividad comercial reciente en más de 15 días.',
    },
    {
      id: 'rule-inactivity-critical',
      name: 'Estancamiento Severo (> 45 días)',
      category: 'aging',
      weight: -20,
      enabled: true,
      description: 'Penaliza fuertemente si el negocio supera los 45 días sin interacción.',
    },
  ],
};

const LEGACY_DEAL_SCORE_STORAGE_KEY = 'ITK_DEAL_SCORE_SETTINGS_V1';
let inMemoryDealScoreSettings: DealScoreSettings | null = null;
let dealScoreCloudLoaded = false;

export function getDealScoreSettings(): DealScoreSettings {
  if (!inMemoryDealScoreSettings && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(LEGACY_DEAL_SCORE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.baseScore === 'number' && Array.isArray(parsed.rules)) {
          inMemoryDealScoreSettings = parsed;
          saveDealScoreSettings(parsed);
        }
        localStorage.removeItem(LEGACY_DEAL_SCORE_STORAGE_KEY);
      }
    } catch {}
  }

  if (!dealScoreCloudLoaded) {
    dealScoreCloudLoaded = true;
    const db = getFirebaseDb();
    if (db) {
      getDoc(doc(db, 'erp_config', 'deal_score_settings'))
        .then((snap) => {
          if (snap.exists()) {
            const d = snap.data() as DealScoreSettings;
            if (d && typeof d.baseScore === 'number' && Array.isArray(d.rules)) {
              inMemoryDealScoreSettings = d;
            }
          }
        })
        .catch(() => {});
    }
  }

  return inMemoryDealScoreSettings || DEFAULT_DEAL_SCORE_SETTINGS;
}

export function saveDealScoreSettings(settings: DealScoreSettings): void {
  inMemoryDealScoreSettings = settings;
  const db = getFirebaseDb();
  if (!db) return;
  setDoc(
    doc(db, 'erp_config', 'deal_score_settings'),
    JSON.parse(JSON.stringify({ id: 'deal_score_settings', ...settings, updatedAt: new Date().toISOString() })),
    { merge: true }
  ).catch((err) => {
    console.warn('Error saving deal score settings to Cloud Firestore:', err);
  });
}

export function resetDealScoreSettings(): DealScoreSettings {
  inMemoryDealScoreSettings = DEFAULT_DEAL_SCORE_SETTINGS;
  saveDealScoreSettings(DEFAULT_DEAL_SCORE_SETTINGS);
  return DEFAULT_DEAL_SCORE_SETTINGS;
}

export interface DealScoreResult {
  score: number;
  details: string;
  factors: { factor: string; impact: string; isPositive: boolean }[];
}

/**
 * Calcula el Deal Score (0-100) ponderando especialidad técnica STC,
 * benchmark histórico de valor, geografía LATAM, lead source, mapa de decisión y envejecimiento.
 * Los factores y ponderaciones son configurables por el usuario.
 */
export function calculateDealScore(
  opp: Opportunity,
  customSettings?: DealScoreSettings
): DealScoreResult {
  const settings = customSettings || getDealScoreSettings();

  // Casos definitivos
  if (opp.stage === 'awarded') {
    return {
      score: 100,
      details: 'Oportunidad adjudicada / ganada exitosamente.',
      factors: [{ factor: 'Adjudicación completada', impact: '100%', isPositive: true }],
    };
  }
  if (opp.stage === 'lost') {
    return {
      score: 0,
      details: 'Oportunidad cerrada / no adjudicada.',
      factors: [{ factor: 'Cierre no exitoso o descartado', impact: '0%', isPositive: false }],
    };
  }

  let score = settings.baseScore;
  const factors: { factor: string; impact: string; isPositive: boolean }[] = [];

  const getRule = (id: string) => settings.rules.find((r) => r.id === id);

  // Factor 1: Especialidad técnica en transporte por cable
  const ruleCore = getRule('rule-core');
  if (ruleCore && ruleCore.enabled) {
    const cableLower = (opp.cableType || '').toLowerCase();
    if (
      cableLower.includes('telef') ||
      cableLower.includes('metrocable') ||
      cableLower.includes('monocable') ||
      cableLower.includes('bicable') ||
      cableLower.includes('cable') ||
      cableLower.includes('tranvia') ||
      cableLower.includes('funicular')
    ) {
      score += ruleCore.weight;
      factors.push({
        factor: 'Especialidad Core Inteckno (STC / Teleféricos)',
        impact: `${ruleCore.weight > 0 ? '+' : ''}${ruleCore.weight}%`,
        isPositive: ruleCore.weight >= 0,
      });
    } else {
      score += 2;
      factors.push({
        factor: 'Sector industrial general afín',
        impact: '+2%',
        isPositive: true,
      });
    }
  }

  // Factor 2: Geografía y Presencia territorial
  const countryLower = (opp.country || '').toLowerCase();
  const ruleCol = getRule('rule-colombia');
  const ruleLatam = getRule('rule-latam');

  if (
    countryLower.includes('colombia') ||
    countryLower.includes('co') ||
    countryLower.includes('medell') ||
    countryLower.includes('bogot')
  ) {
    if (ruleCol && ruleCol.enabled) {
      score += ruleCol.weight;
      factors.push({
        factor: 'Sede central e infraestructura propia en Colombia',
        impact: `${ruleCol.weight > 0 ? '+' : ''}${ruleCol.weight}%`,
        isPositive: ruleCol.weight >= 0,
      });
    }
  } else if (
    countryLower.includes('mex') ||
    countryLower.includes('méx') ||
    countryLower.includes('ecuador') ||
    countryLower.includes('chile') ||
    countryLower.includes('peru') ||
    countryLower.includes('perú') ||
    countryLower.includes('bolivia')
  ) {
    if (ruleLatam && ruleLatam.enabled) {
      score += ruleLatam.weight;
      factors.push({
        factor: 'Operatividad demostrada en corredor LATAM',
        impact: `${ruleLatam.weight > 0 ? '+' : ''}${ruleLatam.weight}%`,
        isPositive: ruleLatam.weight >= 0,
      });
    }
  }

  // Factor 3: Rango de Valor Comercial vs Benchmark
  const ruleBudget = getRule('rule-optimal-budget');
  if (ruleBudget && ruleBudget.enabled) {
    // Normalizar a USD considerando si el valor fue ingresado en COP
    let rawVal = opp.estimatedValue || opp.estimatedValueUSD || 0;
    let valUSD = rawVal;
    if (opp.currency === 'COP' || rawVal > 1000000) {
      // Convertir a USD usando TRM centralizada
      valUSD = rawVal / getStoredTRM();
    } else if (opp.currency === 'EUR') {
      valUSD = rawVal * 1.08;
    }

    if (valUSD >= 30000 && valUSD <= 400000) {
      score += ruleBudget.weight;
      factors.push({
        factor: 'Rango óptimo de adjudicación Inteckno ($30k - $400k USD)',
        impact: `${ruleBudget.weight > 0 ? '+' : ''}${ruleBudget.weight}%`,
        isPositive: ruleBudget.weight >= 0,
      });
    } else if (valUSD > 400000) {
      const halfWeight = Math.round(ruleBudget.weight * 0.7);
      score += halfWeight;
      factors.push({
        factor: 'Macro-proyecto de alto impacto (> $400k USD)',
        impact: `+${halfWeight}%`,
        isPositive: true,
      });
    } else if (valUSD > 0) {
      score += 4;
      factors.push({
        factor: 'Servicio técnico especializado puntual (< $30k USD)',
        impact: '+4%',
        isPositive: true,
      });
    }
  }

  // Factor 4: Fuente del Prospecto
  const ruleSource = getRule('rule-formal-source');
  if (ruleSource && ruleSource.enabled) {
    const sourceLower = (opp.leadSource || '').toLowerCase();
    if (sourceLower.includes('secop') || sourceLower.includes('licit') || sourceLower.includes('compranet')) {
      score += ruleSource.weight;
      factors.push({
        factor: 'Licitación pública formal con pliegos definidos',
        impact: `+${ruleSource.weight}%`,
        isPositive: true,
      });
    } else if (sourceLower.includes('recurrente') || sourceLower.includes('cliente')) {
      score += ruleSource.weight;
      factors.push({
        factor: 'Cliente recurrente con historial comercial previo',
        impact: `+${ruleSource.weight}%`,
        isPositive: true,
      });
    } else if (sourceLower.includes('referid') || sourceLower.includes('direct')) {
      const halfWeight = Math.round(ruleSource.weight * 0.6);
      score += halfWeight;
      factors.push({
        factor: 'Contacto directo o recomendación técnica del sector',
        impact: `+${halfWeight}%`,
        isPositive: true,
      });
    }
  }

  // Factor 5: Mapa de Decisión / Stakeholders
  const ruleStakeholders = getRule('rule-stakeholder-decisor');
  if (ruleStakeholders && ruleStakeholders.enabled) {
    const hasDecisor = (opp.stakeholders || []).some(
      (s) =>
        s.role.toLowerCase().includes('decisor') ||
        s.role.toLowerCase().includes('director') ||
        s.role.toLowerCase().includes('gerente')
    );
    const hasTechnical = (opp.stakeholders || []).some(
      (s) =>
        s.role.toLowerCase().includes('técnico') ||
        s.role.toLowerCase().includes('mantenimiento') ||
        s.role.toLowerCase().includes('ingeniero')
    );

    if (hasDecisor && hasTechnical) {
      score += ruleStakeholders.weight;
      factors.push({
        factor: 'Mapa de decisión completo (Decisor y Líder Técnico vinculados)',
        impact: `+${ruleStakeholders.weight}%`,
        isPositive: true,
      });
    } else if (hasDecisor) {
      const partialWeight = Math.round(ruleStakeholders.weight * 0.7);
      score += partialWeight;
      factors.push({
        factor: 'Tomador de decisión económico identificado',
        impact: `+${partialWeight}%`,
        isPositive: true,
      });
    } else if ((opp.stakeholders || []).length === 0) {
      score -= 5;
      factors.push({
        factor: 'Riesgo: Sin mapa de tomadores de decisión identificado',
        impact: '-5%',
        isPositive: false,
      });
    }
  }

  // Factor 6: Madurez en el Pipeline
  const ruleStage = getRule('rule-stage-progress');
  if (ruleStage && ruleStage.enabled) {
    if (opp.stage === 'under_review' || opp.stage === 'economic_proposal') {
      score += ruleStage.weight;
      factors.push({
        factor: 'Fase avanzada de evaluación técnico-económica',
        impact: `+${ruleStage.weight}%`,
        isPositive: true,
      });
    } else if (opp.stage === 'technical_proposal') {
      const halfWeight = Math.round(ruleStage.weight * 0.5);
      score += halfWeight;
      factors.push({
        factor: 'Propuesta técnica en estructuración',
        impact: `+${halfWeight}%`,
        isPositive: true,
      });
    }
  }

  // Factor 7: Envejecimiento / Actividad Reciente
  const ruleWarning = getRule('rule-inactivity-warning');
  const ruleCritical = getRule('rule-inactivity-critical');

  const lastDate = opp.lastActivityAt || opp.createdAt;
  if (lastDate) {
    const diffMs = Date.now() - new Date(lastDate).getTime();
    const diffDays = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));

    if (diffDays > 45 && ruleCritical && ruleCritical.enabled) {
      score += ruleCritical.weight; // weight is negative
      factors.push({
        factor: `Estancamiento severo (${diffDays} días sin gestión comercial)`,
        impact: `${ruleCritical.weight}%`,
        isPositive: false,
      });
    } else if (diffDays > 15 && ruleWarning && ruleWarning.enabled) {
      score += ruleWarning.weight; // weight is negative
      factors.push({
        factor: `Alerta: ${diffDays} días sin seguimiento registrado`,
        impact: `${ruleWarning.weight}%`,
        isPositive: false,
      });
    } else if (diffDays <= 15) {
      score += 4;
      factors.push({
        factor: 'Seguimiento comercial activo y reciente (< 15 días)',
        impact: '+4%',
        isPositive: true,
      });
    }
  }

  score = Math.min(95, Math.max(10, score));

  let details = '';
  if (score >= 70) {
    details = 'Probabilidad alta de cierre favorable. Inteckno cuenta con ventaja técnica comparativa y alineación con los requerimientos del operador.';
  } else if (score >= 40) {
    details = 'Probabilidad moderada. Requiere acelerar el seguimiento con los tomadores de decisión o presentar cotización competitiva.';
  } else {
    details = 'Alerta de riesgo comercial. Oportunidad estancada o fuera del alcance prioritario que requiere reactivación urgente o reclasificación.';
  }

  return { score, details, factors };
}

