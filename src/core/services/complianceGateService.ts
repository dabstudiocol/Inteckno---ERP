import type {
  ArcoRequestType,
  DueDiligenceRecord,
  RestrictiveListCheck,
  RestrictiveListName,
} from '../../types/compliance';

export interface ComplianceGateResult {
  allowed: boolean;
  reason?: string;
  record?: DueDiligenceRecord;
}

export interface SanctionsScreeningQuery {
  entityName: string;
  entityDocument: string;
  lists: RestrictiveListName[];
  actorName: string;
  notes?: string;
  evidenceRef?: string;
}

export interface SanctionsScreeningProvider {
  readonly providerName: string;
  runScreening(query: SanctionsScreeningQuery): Promise<RestrictiveListCheck[]>;
}

export class ManualAuditedScreeningProvider implements SanctionsScreeningProvider {
  readonly providerName = 'ManualAuditedScreening';

  async runScreening(query: SanctionsScreeningQuery): Promise<RestrictiveListCheck[]> {
    const now = new Date().toISOString();
    return query.lists.map((listName) => ({
      listName,
      checkedAt: now,
      checkedBy: query.actorName,
      hasMatch: false,
      notes: query.notes || `Consulta manual auditada para ${query.entityName} (${query.entityDocument})`,
      evidenceRef: query.evidenceRef,
    }));
  }
}

/**
 * Calcula la fecha límite legal en días hábiles según Ley 1581 de 2012:
 * - consulta: 10 días hábiles
 * - rectificacion / supresion / revocatoria: 15 días hábiles
 */
export function calculateArcoDeadline(receivedAtIso: string, requestType: ArcoRequestType): string {
  const businessDays = requestType === 'consulta' ? 10 : 15;
  const base = new Date(receivedAtIso);
  if (Number.isNaN(base.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  const cursor = new Date(base.getTime());
  let added = 0;
  while (added < businessDays) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      added += 1;
    }
  }
  return cursor.toISOString().slice(0, 10);
}

/**
 * Contrato transversal de compuerta SAGRILAFT/PTEE para CRM (AUD-03) y Compras (AUD-05).
 * Exige estado APROBADO y fecha de vigencia (expiresAt) no vencida.
 */
export function checkThirdPartyCompliance(
  entityId: string,
  records: DueDiligenceRecord[],
  now: Date = new Date()
): ComplianceGateResult {
  const cleanId = (entityId || '').trim();
  if (!cleanId) {
    return { allowed: false, reason: 'Identificador de contraparte vacío.' };
  }

  const matching = (records || []).filter(
    (r) => r.entityId === cleanId || r.entityDocument === cleanId
  );

  if (matching.length === 0) {
    return {
      allowed: false,
      reason: 'Contraparte sin registro de Debida Diligencia SAGRILAFT/PTEE.',
    };
  }

  const latest = [...matching].sort((a, b) =>
    (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '')
  )[0];

  if (latest.status !== 'APROBADO') {
    return {
      allowed: false,
      reason: `Debida Diligencia en estado "${latest.status}". Requiere estado APROBADO por Oficial de Cumplimiento.`,
      record: latest,
    };
  }

  if (!latest.expiresAt) {
    return {
      allowed: false,
      reason: 'La Debida Diligencia aprobada no tiene fecha de vigencia (expiresAt) definida.',
      record: latest,
    };
  }

  const expiry = new Date(latest.expiresAt);
  if (Number.isNaN(expiry.getTime()) || expiry.getTime() < now.getTime()) {
    return {
      allowed: false,
      reason: `Debida Diligencia vencida el ${latest.expiresAt.slice(0, 10)}. Requiere renovación.`,
      record: latest,
    };
  }

  return { allowed: true, record: latest };
}
