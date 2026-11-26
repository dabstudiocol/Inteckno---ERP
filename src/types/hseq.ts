/**
 * hseq.ts
 * Tipos estrictos del dominio HSEQ, Calidad (ISO 9001), SST (Res. 0312 / Res. 4272)
 * y Gestión Ambiental (ISO 14001 / RESPEL Dec. 1076) para Inteckno S.A.S.
 * Cero campos clínicos sensibles (Ley 1581 de 2012).
 */

export type MedicalAptitudeConcept =
  | 'APTO'
  | 'APTO_CON_RESTRICCIONES'
  | 'APLAZADO'
  | 'NO_APTO';

export type WorkPermitStatus = 'borrador' | 'activo' | 'cerrado' | 'cancelado' | 'bloqueado';

export interface WorkPermitAptitudeCheck {
  employeeId: string;
  employeeName?: string;
  concept: MedicalAptitudeConcept | 'SIN_REGISTRO';
  validUntil?: string;
  heightCertValid: boolean;
  ok: boolean;
  reason?: string;
}

export interface WorkPermit {
  id: string;
  projectId: string;
  permitNumber: string;
  permitType: string;
  date: string;
  startTime?: string;
  endTime?: string;
  workLocation: string;
  towerNumber?: string;
  heightMeters?: number;
  taskDescription: string;
  executorId: string;
  executorName: string;
  coordinatorId: string;
  coordinatorName: string;
  windKmh: number;
  status: WorkPermitStatus;
  approved: boolean;
  aptitudeChecks: WorkPermitAptitudeCheck[];
  safetyChecklist?: Record<string, boolean>;
  authorizedPersonnel?: Array<{
    employeeId?: string;
    name: string;
    idNumber: string;
    heightCertStatus: 'vigente' | 'vencido';
    signatureCaptured: boolean;
  }>;
  isOfflineDraft?: boolean;
  syncedToFirebase?: boolean;
  syncedAt?: string;
  createdAt?: string | number;
  updatedAt?: string;
  _version?: number;
}

/**
 * Certificado médico ocupacional (Ley 1581 de 2012):
 * Prohibido almacenar diagnosis, clinicalHistory, cie10 o pathology.
 */
export interface MedicalAptitude {
  id: string;
  employeeId: string;
  employeeName: string;
  examType: 'ingreso' | 'periodico' | 'egreso' | 'post_incapacidad' | 'alturas';
  aptitudeConcept: MedicalAptitudeConcept;
  restrictionsSummary?: string;
  issuedAt: string;
  examDate?: string;
  validUntil: string;
  ipsName?: string;
  physicianLicense?: string;
  certificateEdmsId?: string;
  updatedAt?: string;
  _version?: number;
}

export interface WorkerCertification {
  id: string;
  employeeId?: string;
  employeeName: string;
  certificationType: string;
  issuedAt?: string;
  expiresAt: string;
  status?: 'vigente' | 'vencido';
}

export type NonConformitySeverity = 'A_bloquea_entrega' | 'B' | 'mayor' | 'menor' | 'observacion';
export type NonConformityStatus = 'abierta' | 'en_analisis' | 'en_ejecucion' | 'cerrada';

export interface NonConformity {
  id: string;
  projectId?: string;
  title: string;
  description?: string;
  severity: NonConformitySeverity;
  status?: NonConformityStatus;
  openedBy?: string;
  openedAt?: string;
  rootCauseAnalysis?: string;
  capaAction: string;
  sourceInstrumentId?: string;
  closed: boolean;
  verifiedBy?: string;
  closedAt?: string;
  updatedAt?: string;
  _version?: number;
}

export type CapaStatus = 'abierta' | 'en_progreso' | 'ejecutada' | 'eficaz' | 'cerrada';

export interface CapaAction {
  id: string;
  nonConformityId: string;
  actionType: 'correctiva' | 'preventiva' | 'mejora';
  description: string;
  responsibleId: string;
  responsibleName?: string;
  dueDate: string;
  status: CapaStatus;
  verifiedEffective?: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  updatedAt?: string;
  _version?: number;
}

export type HseqIncidentType =
  | 'accidente_trabajo'
  | 'incidente_casi_accidente'
  | 'enfermedad_laboral'
  | 'emergencia_ambiental';

export interface HseqIncident {
  id: string;
  projectId?: string;
  date: string;
  type: HseqIncidentType;
  severity: 'leve' | 'grave' | 'mortal' | 'sin_lesion';
  affectedEmployeeId?: string;
  affectedEmployeeName?: string;
  description: string;
  lostWorkDays: number;
  chargedDays?: number;
  reportedToArl?: boolean;
  furatNumber?: string;
  linkedCapaId?: string;
  investigationClosed?: boolean;
  reportedBy: string;
  updatedAt?: string;
  _version?: number;
}

export interface HseqAudit {
  id: string;
  projectId?: string;
  auditCode: string;
  standard: 'ISO_9001' | 'ISO_14001' | 'ISO_45001' | 'RES_0312' | 'RES_4272';
  scheduledDate: string;
  executedDate?: string;
  leadAuditorId: string;
  leadAuditorName?: string;
  scope: string;
  findingsCount: number;
  compliancePercent: number;
  status: 'programada' | 'en_ejecucion' | 'cerrada';
  updatedAt?: string;
  _version?: number;
}

export type Gtc45RiskLevel = 'I' | 'II' | 'III' | 'IV';

export interface IpervrRow {
  id: string;
  projectId?: string;
  processName: string;
  activityName: string;
  hazardCategory: string;
  hazardDescription: string;
  possibleEffects: string;
  nd: number;
  ne: number;
  np: number;
  nc: number;
  nr: number;
  riskLevel: Gtc45RiskLevel;
  acceptability: 'NO_ACEPTABLE' | 'ACEPTABLE_CON_CONTROL' | 'MEJORABLE' | 'ACEPTABLE';
  existingControls?: string;
  interventionControls: string;
  updatedAt?: string;
  _version?: number;
}

export interface RespelRecord {
  id: string;
  projectId?: string;
  streamCode: string;
  description: string;
  weightKg: number;
  storedSince: string;
  managerId?: string;
  managerName: string;
  manifestRef?: string;
  disposedAt?: string;
  updatedAt?: string;
  _version?: number;
}

export interface EnvironmentalManager {
  id: string;
  name: string;
  licenseNumber: string;
  validUntil: string;
  authorizedStreams?: string[];
  updatedAt?: string;
  _version?: number;
}

export interface EnvironmentalConsumption {
  id: string;
  projectId?: string;
  date: string;
  dieselLiters: number;
  gasolinaLiters: number;
  kwh: number;
  co2Kg: number;
  waterM3?: number;
  notes?: string;
  updatedAt?: string;
  _version?: number;
}

export interface PpeDeliveryAct {
  id: string;
  employeeId?: string;
  employeeName: string;
  category: 'Dotación Legal' | 'EPP';
  itemName: string;
  serial?: string;
  lifeMonths: number;
  deliveredAt: string;
  fallArrestDestroyed?: boolean;
  signatureConfirmed?: boolean;
  updatedAt?: string;
  _version?: number;
}

export interface WorkerSizingProfile {
  id: string;
  employeeId: string;
  employeeName: string;
  shirtSize: string;
  pantsSize: string;
  bootSize: string;
  harnessSize: string;
  salary: number;
  eligibleLegalDotation: boolean;
  updatedAt?: string;
  _version?: number;
}
