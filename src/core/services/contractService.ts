/**
 * SERVICIO DE GESTIÓN FORMAL DE CONTRATOS, PÓLIZAS, OTROSÍES Y CUPO RUP (SPRINT 1.1)
 * - Persistencia granular en `contracts/{contractId}` y `erp_config/rup_profile` + `erp_config/tender_addendums_log`.
 * - Cálculo de alertas de vencimiento de pólizas a 60 / 30 / 15 días.
 * - Disparo automático de `requiere_ampliacion` sobre pólizas vigentes al aprobar Otrosíes en plazo o valor.
 * - Cálculo de Cupo RUP / K Residual de Contratación ponderado por % participación en Consorcios/UT.
 */

import { doc, getDoc, setDoc, Unsubscribe } from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';
import {
  loadGranularCollection,
  subscribeToGranularCollection,
  upsertGranularDoc,
  deleteGranularDoc,
} from './granularRepositories';
import { recordAuditEvent } from './auditService';
import {
  Contract,
  ContractAddendum,
  ContractModality,
  ContractPolicy,
  ContractPolicyType,
  RupProfile,
  TenderAddendumLog,
} from '../../types';

export const CONTRACTS_COLLECTION = 'contracts';

export const CONTRACT_MODALITY_LABELS: Record<ContractModality, string> = {
  global: 'Precio Global Fijo',
  precios_unitarios: 'Precios Unitarios (APU)',
  administracion_delegada: 'Administración Delegada',
  bolsa_horas: 'Bolsa de Horas',
  sla_mantenimiento: 'SLA Mantenimiento',
};

export const POLICY_TYPE_LABELS: Record<ContractPolicyType, string> = {
  seriedad: 'Seriedad de la Oferta',
  buen_manejo_anticipo: 'Buen Manejo y Correcta Inversión del Anticipo',
  cumplimiento: 'Cumplimiento del Contrato',
  salarios_prestaciones: 'Salarios y Prestaciones Sociales',
  estabilidad_obra: 'Estabilidad y Calidad de Obra',
  calidad_servicio: 'Calidad del Servicio',
  rce: 'Responsabilidad Civil Extracontractual (RCE)',
};

export const DEFAULT_RUP_PROFILE: RupProfile = {
  id: 'rup_profile',
  rupNumber: '',
  rupRenewalDate: '',
  kMaxContractingCOP: 0,
  unspscCodes: [],
};

export async function loadContractsFromCloud(): Promise<Contract[]> {
  return loadGranularCollection<Contract>(CONTRACTS_COLLECTION, 1000);
}

export function subscribeToContractsCloud(
  onUpdate: (contracts: Contract[]) => void
): Unsubscribe | null {
  return subscribeToGranularCollection<Contract>(CONTRACTS_COLLECTION, onUpdate, {
    maxDocs: 1000,
  });
}

export async function saveContractToCloud(contract: Contract, actorId?: string): Promise<boolean> {
  return upsertGranularDoc(CONTRACTS_COLLECTION, contract, actorId);
}

export async function deleteContractFromCloud(contractId: string): Promise<boolean> {
  return deleteGranularDoc(CONTRACTS_COLLECTION, contractId);
}

export async function loadRupProfileFromCloud(): Promise<RupProfile> {
  const db = getFirebaseDb();
  if (!db) return DEFAULT_RUP_PROFILE;
  try {
    const snap = await getDoc(doc(db, 'erp_config', 'rup_profile'));
    if (snap.exists()) {
      return { ...DEFAULT_RUP_PROFILE, ...(snap.data() as Partial<RupProfile>) };
    }
  } catch (err) {
    console.warn('[ContractService] Error leyendo RUP:', err);
  }
  return DEFAULT_RUP_PROFILE;
}

export async function saveRupProfileToCloud(
  profile: RupProfile,
  actorId: string,
  actorName: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  try {
    const payload = {
      ...profile,
      id: 'rup_profile',
      updatedAt: new Date().toISOString(),
      updatedBy: actorId,
    };
    await setDoc(doc(db, 'erp_config', 'rup_profile'), JSON.parse(JSON.stringify(payload)), {
      merge: true,
    });
    recordAuditEvent({
      action: 'po_approved',
      module: 'compras',
      performedByUserId: actorId,
      performedByName: actorName,
      targetEntityId: 'rup_profile',
      details: `Actualización Cupo RUP: K Máximo $${Number(profile.kMaxContractingCOP || 0).toLocaleString('es-CO')} COP`,
    }).catch(() => {});
    return true;
  } catch (err) {
    console.error('[ContractService] Error guardando RUP:', err);
    return false;
  }
}

export async function loadTenderAddendumsFromCloud(): Promise<TenderAddendumLog[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDoc(doc(db, 'erp_config', 'tender_addendums_log'));
    if (snap.exists() && Array.isArray(snap.data()?.items)) {
      return snap.data()!.items as TenderAddendumLog[];
    }
  } catch {}
  return [];
}

export async function saveTenderAddendumsToCloud(
  items: TenderAddendumLog[],
  actorId: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  try {
    await setDoc(
      doc(db, 'erp_config', 'tender_addendums_log'),
      JSON.parse(
        JSON.stringify({
          id: 'tender_addendums_log',
          items: items.slice(0, 300),
          updatedAt: new Date().toISOString(),
          updatedBy: actorId,
        })
      ),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Evalúa alerta 60 / 30 / 15 días sobre una póliza contractual.
 * Preserva explícitamente `requiere_ampliacion` cuando fue marcada por Otrosí.
 */
export function evaluatePolicyAlert(
  policy: ContractPolicy,
  refDateStr: string = new Date().toISOString().split('T')[0]
): {
  daysRemaining: number;
  alertTier: 'vencida' | 'critica_15d' | 'media_30d' | 'temprana_60d' | 'ok' | 'requiere_ampliacion';
  effectiveStatus: ContractPolicy['status'];
} {
  const refMs = new Date(`${refDateStr}T00:00:00`).getTime();
  const expMs = new Date(`${policy.expiryDate}T00:00:00`).getTime();
  const daysRemaining = Number.isFinite(expMs)
    ? Math.ceil((expMs - refMs) / (1000 * 60 * 60 * 24))
    : 999;

  if (policy.status === 'requiere_ampliacion') {
    return { daysRemaining, alertTier: 'requiere_ampliacion', effectiveStatus: 'requiere_ampliacion' };
  }
  if (daysRemaining <= 0) {
    return { daysRemaining, alertTier: 'vencida', effectiveStatus: 'vencida' };
  }
  if (daysRemaining <= 15) {
    return { daysRemaining, alertTier: 'critica_15d', effectiveStatus: 'por_vencer' };
  }
  if (daysRemaining <= 30) {
    return { daysRemaining, alertTier: 'media_30d', effectiveStatus: 'por_vencer' };
  }
  if (daysRemaining <= 60) {
    return { daysRemaining, alertTier: 'temprana_60d', effectiveStatus: 'por_vencer' };
  }
  return { daysRemaining, alertTier: 'ok', effectiveStatus: 'vigente' };
}

/**
 * Aprueba un Otrosí / Orden de Cambio en valor o plazo:
 * - Actualiza valor y/o fecha fin del contrato.
 * - Marca automáticamente todas las pólizas vigentes/por vencer como `requiere_ampliacion`.
 */
export function applyContractAddendumWithPolicyAlert(params: {
  contract: Contract;
  addendum: ContractAddendum;
}): { updatedContract: Contract; affectedPoliciesCount: number } {
  const { contract, addendum } = params;
  const changesValue = Number(addendum.valueDeltaCOP) !== 0;
  const changesDate = Boolean(addendum.newEndDate && addendum.newEndDate > contract.endDate);
  const triggersPolicyExpansion = changesValue || changesDate;

  let affectedPoliciesCount = 0;
  const nextPolicies: ContractPolicy[] = (contract.policies || []).map((pol) => {
    if (!triggersPolicyExpansion || pol.status === 'vencida') return pol;
    affectedPoliciesCount += 1;
    const reasonParts: string[] = [];
    if (changesValue) {
      reasonParts.push(`Valor +$${Number(addendum.valueDeltaCOP).toLocaleString('es-CO')} COP`);
    }
    if (changesDate && addendum.newEndDate) {
      reasonParts.push(`Plazo hasta ${addendum.newEndDate}`);
    }
    return {
      ...pol,
      status: 'requiere_ampliacion',
      requiresExpansionReason: `Otrosí ${addendum.code}: ${reasonParts.join(' • ')}`,
    };
  });

  const updatedContract: Contract = {
    ...contract,
    contractValueCOP: Math.max(0, (Number(contract.contractValueCOP) || 0) + (Number(addendum.valueDeltaCOP) || 0)),
    endDate: changesDate && addendum.newEndDate ? addendum.newEndDate : contract.endDate,
    policies: nextPolicies,
    addendums: [addendum, ...(contract.addendums || [])],
    updatedAt: new Date().toISOString(),
  };

  return { updatedContract, affectedPoliciesCount };
}

/**
 * Calcula Cupo RUP / K Residual de Contratación ponderando participación en Consorcios/UT.
 */
export function computeRupResidualSummary(rup: RupProfile, contracts: Contract[]): {
  kMaxCOP: number;
  committedCOP: number;
  kResidualCOP: number;
  utilizationPct: number;
} {
  const kMaxCOP = Math.max(0, Number(rup.kMaxContractingCOP) || 0);
  const committedCOP = contracts
    .filter((c) => c.status === 'activo' || c.status === 'suspendido')
    .reduce((sum, c) => {
      const share = c.isConsortium
        ? Math.min(100, Math.max(0, Number(c.intecknoParticipationPct) || 100)) / 100
        : 1;
      return sum + (Number(c.contractValueCOP) || 0) * share;
    }, 0);

  const kResidualCOP = Math.max(0, kMaxCOP - committedCOP);
  const utilizationPct = kMaxCOP > 0 ? Math.min(100, Math.round((committedCOP / kMaxCOP) * 100)) : 0;

  return { kMaxCOP, committedCOP, kResidualCOP, utilizationPct };
}
