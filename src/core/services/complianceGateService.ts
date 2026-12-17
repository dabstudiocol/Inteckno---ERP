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

function getEmilianiMonday(year: number, monthIndex: number, day: number): string {
  const d = new Date(Date.UTC(year, monthIndex, day));
  const dow = d.getUTCDay();
  if (dow !== 1) {
    const diff = (8 - dow) % 7;
    d.setUTCDate(d.getUTCDate() + diff);
  }
  return d.toISOString().slice(0, 10);
}

function isColombianHoliday(d: Date): boolean {
  const y = d.getUTCFullYear();
  const iso = d.toISOString().slice(0, 10);
  const fixed = [
    `${y}-01-01`,
    `${y}-05-01`,
    `${y}-07-20`,
    `${y}-08-07`,
    `${y}-12-08`,
    `${y}-12-25`,
  ];
  if (fixed.includes(iso)) return true;
  const emiliani = [
    getEmilianiMonday(y, 0, 6),   // Reyes Magos
    getEmilianiMonday(y, 2, 19),  // San José
    getEmilianiMonday(y, 5, 29),  // San Pedro y San Pablo
    getEmilianiMonday(y, 7, 15),  // Asunción
    getEmilianiMonday(y, 9, 12),  // Día de la Raza
    getEmilianiMonday(y, 10, 1),  // Todos los Santos
    getEmilianiMonday(y, 10, 11), // Independencia de Cartagena
  ];
  return emiliani.includes(iso);
}

export function isSupplierTechHomologated(supplier?: any): boolean {
  if (!supplier) return false;
  return Boolean(
    supplier.technicalApproved ||
    supplier.isHomologatedTechnical ||
    supplier.homologationStatus === 'HOMOLOGADO'
  );
}

export function isSupplierHomologated(supplier?: any): boolean {
  if (!supplier) return false;
  const legalOk = Boolean(supplier.legalApproved || supplier.isHomologatedLegal || supplier.homologationStatus === 'HOMOLOGADO');
  const techOk = isSupplierTechHomologated(supplier);
  return legalOk && techOk;
}

export function verificarCumplimientoTercero(
  nit: string,
  records: DueDiligenceRecord[],
  supplier?: any
): { permitido: boolean; estado: string; motivo?: string; diasRestantes?: number } {
  if (supplier?.homologationStatus === 'PROSPECTO') {
    return {
      permitido: false,
      estado: 'PROSPECTO',
      motivo: 'Proveedor en estado Prospecto: debe homologarse antes de operar.',
    };
  }
  const supports = supplier?.supports;
  if (supports) {
    const today = new Date().toISOString().slice(0, 10);
    const labels: Record<string, string> = {
      rut: 'RUT',
      camaraComercio: 'Cámara de Comercio',
      certBancaria: 'Certificación Bancaria',
      sgsstIso: 'SG-SST / ISO',
    };
    for (const [k, label] of Object.entries(labels)) {
      const exp = supports[k]?.expiryDate;
      if (exp && exp < today) {
        return {
          permitido: false,
          estado: 'SOPORTE_VENCIDO',
          motivo: `Soporte vencido: ${label} (${exp}).`,
        };
      }
    }
  }
  const norm = (nit || '').trim().toLowerCase();
  if (!norm) {
    return { permitido: false, estado: 'Sin Expediente', motivo: 'NIT / Documento del tercero no especificado.' };
  }
  const rec = records.find(
    (r) => r.status !== 'HISTORICO' && (r.entityDocument || '').trim().toLowerCase() === norm
  );
  if (!rec) {
    return { permitido: false, estado: 'Sin Expediente', motivo: 'El tercero no tiene expediente SAGRILAFT/PTEE.' };
  }
  if (rec.status === 'RECHAZADO') {
    return {
      permitido: false,
      estado: 'RECHAZADO',
      motivo: rec.rejectionReason ? `Expediente rechazado: ${rec.rejectionReason}` : 'Expediente SAGRILAFT/PTEE rechazado.',
    };
  }
  if (rec.status === 'EN_REVISION' || rec.status === 'PENDIENTE' || rec.status === 'EN_VERIFICACION') {
    return { permitido: false, estado: rec.status, motivo: 'Expediente SAGRILAFT/PTEE pendiente de aprobación.' };
  }
  if (rec.status === 'VENCIDO' || rec.status === 'ALERTA') {
    return { permitido: false, estado: rec.status, motivo: 'Expediente SAGRILAFT/PTEE vencido o en alerta.' };
  }
  if (rec.expiresAt) {
    const days = Math.ceil((new Date(rec.expiresAt).getTime() - Date.now()) / 86400000);
    if (days <= 0) {
      return { permitido: false, estado: 'VENCIDO', motivo: 'Expediente SAGRILAFT/PTEE vencido.', diasRestantes: days };
    }
    return { permitido: true, estado: 'APROBADO', diasRestantes: days };
  }
  return { permitido: true, estado: 'APROBADO' };
}

/**
 * Calcula la fecha límite legal en días hábiles según Ley 1581 de 2012:
 * - consulta: 10 días hábiles
 * - rectificacion / supresion / revocatoria: 15 días hábiles
 * Cuenta desde el día hábil siguiente excluyendo sábados, domingos y festivos de Colombia.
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
    if (day !== 0 && day !== 6 && !isColombianHoliday(cursor)) {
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
