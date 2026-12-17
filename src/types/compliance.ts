export type ConsentSubjectType = 'employee' | 'candidate' | 'client' | 'supplier';

export interface PrivacyConsentRecord {
  id: string;
  subjectType: ConsentSubjectType;
  subjectId?: string;
  subjectName: string;
  subjectDocument: string;
  subjectEmail?: string;
  purpose: string;
  channel: 'digital' | 'fisico' | 'portal';
  granted: boolean;
  grantedAt: string;
  revokedAt?: string;
  evidenceUrl?: string;
  urlArchivo?: string;
  storagePath?: string;
  baseDatosRnbd?: string;
  versionPolitica?: string;
  datosSensibles?: boolean;
  finalidades?: string[];
  estado?: 'vigente' | 'revocada_parcial' | 'revocada_total' | 'en_tramite_arco' | 'suprimida' | 'sustituida';
  registradoPor?: string;
  createdAt?: string;
  revocadoPor?: string;
  revocadoAt?: string;
  recordedBy: string;
  updatedAt?: string;
  _version?: number;
}

export type ArcoRequestType = 'consulta' | 'rectificacion' | 'supresion' | 'revocatoria';
export type ArcoRequestStatus =
  | 'radicada'
  | 'en_tramite'
  | 'incompleta_requerida'
  | 'prorrogada'
  | 'respondida'
  | 'desistida'
  | 'rechazada';

export interface ArcoRequestRecord {
  id: string;
  requestType: ArcoRequestType;
  requesterName: string;
  requesterDocument: string;
  requesterEmail: string;
  description: string;
  receivedAt: string;
  legalDeadlineAt: string;
  status: ArcoRequestStatus;
  responseSummary?: string;
  respondedAt?: string;
  assignedTo?: string;
  prorrogaJustificacion?: string;
  fechaProrroga?: string;
  notificadoProrrogaAt?: string;
  sentidoRespuesta?: 'Accedida / Procedente' | 'Parcial' | 'Negada por deber legal / contractual';
  calidadSolicitante?: 'Titular de los datos' | 'Apoderado / Representante' | 'Causahabiente (Heredero)';
  canalEntrada?: string;
  urlArchivo?: string;
  storagePath?: string;
  derechoEspecifico?: 'Acceso' | 'Rectificación' | 'Cancelación' | 'Oposición';
  requeridoAt?: string;
  desistimientoAt?: string;
  titularEncontradoEn?: string[];
  closedBy?: string;
  closedById?: string;
  closedAt?: string;
  updatedAt?: string;
  _version?: number;
}

export type IncidentSeverity = 'baja' | 'media' | 'alta' | 'critica';
export type IncidentStatus = 'abierto' | 'investigacion' | 'notificado_sic' | 'cerrado';

export interface PrivacyIncidentRecord {
  id: string;
  title: string;
  detectedAt: string;
  severity: IncidentSeverity;
  affectedSubjectsCount: number;
  description: string;
  containmentActions: string;
  reportedToSic: boolean;
  sicRadicado?: string;
  sicReportedAt?: string;
  fechaLimiteSic?: string;
  urlArchivo?: string;
  storagePath?: string;
  fechaOcurrencia?: string;
  fechaDeteccion?: string;
  fechaReporteSic?: string;
  baseDatosAfectada?: string;
  tipoIncidente?: string;
  dimensionAfectada?: string[];
  tiposDatosComprometidos?: string[];
  involucraDatosSensibles?: boolean;
  medidasContencion?: string;
  medidasCorrectivas?: string;
  estadoIncidente?: 'en_investigacion' | 'contencion_aplicada' | 'pendiente_sic' | 'reportado_cerrado';
  notificadoTitulares?: boolean;
  fechaNotificacionTitulares?: string;
  terceroInvolucradoId?: string;
  terceroInvolucradoNombre?: string;
  status: IncidentStatus;
  reportedBy: string;
  updatedAt?: string;
  _version?: number;
}

export type CounterpartyType = 'client' | 'supplier' | 'consortium' | 'employee';
export type DueDiligenceStatus = 'PENDIENTE' | 'EN_VERIFICACION' | 'EN_REVISION' | 'APROBADO' | 'RECHAZADO' | 'ALERTA' | 'VENCIDO' | 'HISTORICO';
export type RestrictiveListName = 'OFAC' | 'ONU' | 'PROCURADURIA' | 'CONTRALORIA' | 'POLICIA';

export interface BeneficialOwner {
  name: string;
  idType: string;
  documentType?: string;
  idNumber: string;
  country?: string;
  ownershipPct: number;
  isPep: boolean;
}

export interface RestrictiveListCheck {
  listName: RestrictiveListName;
  checkedAt: string;
  checkedBy: string;
  hasMatch: boolean;
  notes?: string;
  evidenceRef?: string;
}

export interface DueDiligenceRecord {
  id: string;
  entityId: string;
  entityName: string;
  entityDocument: string;
  counterpartyType: CounterpartyType;
  status: DueDiligenceStatus;
  beneficialOwners: BeneficialOwner[];
  originOfFundsDeclared: boolean;
  originOfFundsNotes?: string;
  screeningChecks: RestrictiveListCheck[];
  riskLevel: 'bajo' | 'medio' | 'alto';
  reviewedBy?: string;
  reviewedAt?: string;
  expiresAt?: string;
  rejectionReason?: string;
  tipoDebidaDiligencia?: 'ordinaria' | 'intensificada';
  fechaConsultaListas?: string;
  sinBeneficiariosMayor5?: boolean;
  autorizacionHabeasData?: boolean;
  conflictoInteres?: boolean;
  detalleConflictoInteres?: string;
  esIntermediarioEstado?: boolean;
  rutUrl?: string;
  camaraComercioUrl?: string;
  certificadoListasUrl?: string;
  declaracionOrigenUrl?: string;
  createdBy: string;
  createdAt: string;
  version?: number;
  updatedAt?: string;
  _version?: number;
}

export interface CostCenterAreaRecord {
  id: string;
  code: string;
  name: string;
  leaderId?: string;
  leaderName?: string;
  pucAccount: string;
  monthlyBudget: number;
  executedAmount: number;
  active: boolean;
  isDeleted?: boolean;
  costCenterType?: 'administrativo' | 'operativo' | 'licitacion' | 'proyecto' | 'garantia' | 'investigacion';
  parentId?: string;
  niifClass?: 'clase_1' | 'clase_2' | 'clase_3' | 'clase_4' | 'clase_5' | 'clase_6' | 'clase_7' | 'clase_8' | 'clase_9';
  budgetMode?: 'mensual' | 'trimestral' | 'anual' | 'bolsa_total';
  budgetBase?: 'subtotal' | 'total_iva';
  alertThresholdPct?: number;
  controlRule?: 'advertencia' | 'bloqueo_excepcion' | 'bloqueo_estricto';
  approverId?: string;
  approverName?: string;
  location?: string;
  linkedProjectId?: string;
  startDate?: string;
  endDate?: string;
  maxApprovalAmount?: number;
}
