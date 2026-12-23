// ============================================================================
// INTECKNO ERP - MODELO DE TIPOS RELACIONALES DEL SISTEMA
// Especializado en Sistemas de Transporte por Cable (STC / Teleféricos)
// ============================================================================

import {
  PhysicalCableSegment,
  KitComponentItem,
  UnitConversionRule,
  ChemicalLotFEFO,
  EquipmentCheckEvent,
} from './InventorySchema';
import { CostMatrixItem, ProjectItemFolder, ProjectBillingItem, ProjectOfferBudget, ProjectOfferBudgetItem, StaffAssignment } from './ProjectSchema';

export type {
  PhysicalCableSegment,
  KitComponentItem,
  UnitConversionRule,
  ChemicalLotFEFO,
  EquipmentCheckEvent,
  CostMatrixItem,
  ProjectItemFolder,
  ProjectBillingItem,
  ProjectOfferBudget,
  ProjectOfferBudgetItem,
  StaffAssignment,
};

export type UserRole =
  | 'admin_sistemas'
  | 'gerente_general'
  | 'gerente_administrativa'
  | 'gerente_proyectos'
  | 'lider_proyectos'
  | 'lider_ingenieria'
  | 'ingeniero_proyectos'
  | 'supervisor_tecnico'
  | 'tecnico_stc'
  | 'auxiliar_tecnico'
  | 'coord_comercial'
  | 'coord_compras'
  | 'almacenista'
  | 'coord_talento_humano'
  | 'auxiliar_talento_humano'
  | 'coord_administrativo'
  | 'auxiliar_administrativo'
  | 'hseq'
  | 'auxiliar_sst'
  | 'gestor_ambiental'
  | 'asistente_negocios_internacionales'
  | 'conductor'
  | 'practicante_ingenieria'
  | 'contador_externo'
  | 'oficial_cumplimiento';

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  soundEnabled: boolean;
  toastsEnabled: boolean;
  defaultCurrency: 'COP' | 'USD';
  visualDensity: 'comfortable' | 'compact';
  emailAlerts?: boolean;
  fontSize?: 'normal' | 'large' | 'larger';
  defaultLandingModule?: string;
  dateFormat?: 'DD/MM/YYYY' | 'YYYY-MM-DD';
  confirmBeforeDelete?: boolean;
}

export interface JobSalaryRange {
  min: number;
  max: number;
  currency: 'COP' | 'USD';
  isConfidential: boolean;
}

export interface JobPosition {
  id?: string;
  code: string;
  title: string;
  department?: string;
  purpose: string; // Pilar 1: Proposito del Cargo
  responsibilities: string[]; // Pilar 2: Responsabilidades Clave
  academicRequirements: string[]; // Pilar 3: Requisitos Academicos
  experienceRequired: string; // Pilar 4: Experiencia Requerida
  technicalSkills?: string[]; // Pilar 5: Habilidades Tecnicas
  technicalSkillsRequired?: string[]; // Pilar 5 alias
  softSkills?: string[]; // Pilar 6: Competencias Blandas
  softSkillsRequired?: string[]; // Pilar 6 alias
  workConditions: string[]; // Pilar 7: Condiciones Laborales
  salaryRange?: JobSalaryRange | string; // Pilar 8: Banda Salarial
  status?: 'activo' | 'vacante_abierta' | 'inactivo';
  createdAt?: string;
  updatedAt?: string;
}

export interface JobApplicationCandidate {
  id: string;
  jobPositionId: string;
  candidateName: string;
  candidateEmail: string;
  candidatePhone: string;
  cvFileUrl?: string;
  source: 'linkedin' | 'email' | 'manual_upload';
  aiAnalysis?: {
    compatibilityScore: number;
    strengths: string[];
    gaps: string[];
    recommendation: 'entrevistar' | 'reserva' | 'descartar';
    analyzedAt: string;
  };
  stage: 'nuevo' | 'preseleccionado' | 'entrevista' | 'contratado' | 'descartado';
  createdAt?: string;
}

export interface LucianaImprovementPlan {
  readinessScore: number;
  technicalGaps: string[];
  recommendedCourses?: string[];
  promotionalPath?: {
    nextRoleTitle: string;
    missingRequirements: string[];
  };
  summary: string;
  generatedAt: string;
}

export interface EvaluationScoreCriterion {
  criterion: string;
  category: 'responsabilidad' | 'habilidad' | 'hseq';
  score: number;
  comment?: string;
}

export interface PerformanceEvaluation {
  id: string;
  userId?: string;
  jobPositionId?: string;
  evaluatorId?: string;
  evaluatorName: string;
  type: 'periodo_prueba' | 'semestral' | 'anual';
  date: string;
  scores?: EvaluationScoreCriterion[];
  overallScore?: number;
  score?: number; // legacy alias
  feedback?: string;
  lucianaSummaryNotes?: string;
  employeeComments?: string;
  employeeSignedAt?: string;
  commitments: string[];
  status?: 'aprobado' | 'en_seguimiento' | 'destacado';
}

export interface VerifiedSkill {
  id: string;
  name: string;
  level: 'Básico' | 'Intermedio' | 'Avanzado' | 'Experto';
  category?: 'stc' | 'hseq' | 'gestion' | 'herramientas' | 'software';
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface EmployeeCertification {
  id: string;
  certificationId?: string; // ID relacional del catálogo maestro (ej: CERT-ALT-4272)
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate: string;
  fileUrl?: string;
  status: 'vigente' | 'por_vencer' | 'vencido';
}

export interface DataPrivacyConsent {
  accepted: boolean;
  acceptedAt: string;
  policyVersion: string;
  ipAddress?: string;
}

export interface WorkExperience {
  id: string;
  role: string;
  company: string;
  city?: string;
  startDate: string;
  endDate?: string;
  isCurrent?: boolean;
  description?: string;
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  fieldOfStudy?: string;
  level?: string;
  graduationYear?: string;
}

export interface LanguageItem {
  id: string;
  language: string;
  level: string;
}

export interface ProfessionalProfile {
  headline?: string;
  summary?: string;
  experience: WorkExperience[];
  education: EducationItem[];
  certifications: EmployeeCertification[];
  practicalSkills: string[];
  softSkills: string[];
  languages: LanguageItem[];
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  roleLabel: string;
  position?: string;
  department: string;
  departmentId?: string; // ID relacional del departamento organizacional (ej. DEP-01, DEP-03)
  avatar: string;
  avatarColor: string;
  phone: string;
  birthDate?: string;
  bloodType?: string;
  address?: string;
  city?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  photoUrl?: string;
  isActive?: boolean;
  nationalId?: string; // Cédula o Documento de Identidad
  accountStatus?: 'activa' | 'suspendida' | 'desactivada';
  employeeId?: string; // Vínculo relacional 1:1 con EmployeeRecord en Talento Humano
  jobPositionId?: string; // Referencia al cargo oficial del Módulo de Cargos
  m365AccountSynced?: boolean;
  m365Id?: string;
  lastLoginAt?: string;
  forcePasswordChange?: boolean;
  onboardingCompleted?: boolean;
  inductionPath?: string;
  competencies: string[];
  competencyIds?: string[]; // IDs estandarizados de catálogo (ej. SKILL-001, SKILL-002)
  hseqStatus: 'valid' | 'expired' | 'pending';
  hseqExpiresAt: string;
  canWorkHeights: boolean;
  preferences?: UserPreferences;
  // Ficha de Cargo Oficial ITK & Evaluaciones
  jobPosition?: JobPosition;
  jobReadinessScore?: number;
  lucianaImprovementPlan?: LucianaImprovementPlan;
  performanceEvaluations?: PerformanceEvaluation[];
  verifiedSkills?: VerifiedSkill[];
  certifications?: EmployeeCertification[];
  linkedInUrl?: string;
  professionalProfile?: ProfessionalProfile;
  dataPrivacyConsent?: DataPrivacyConsent;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  module?: 'usuarios' | 'gastos' | 'inventario' | 'compras' | 'facturacion' | 'proyectos' | 'saldos-iniciales';
  action:
    | 'user_login'
    | 'user_logout'
    | 'user_created'
    | 'user_updated'
    | 'role_changed'
    | 'password_reset'
    | 'account_deactivated'
    | 'account_reactivated'
    | 'permission_changed'
    | 'expense_created'
    | 'expense_approved'
    | 'stock_adjusted'
    | 'stock_updated'
    | 'equipment_loaned'
    | 'equipment_returned'
    | 'remission_created'
    | 'remission_processed'
    | 'po_created'
    | 'po_approved'
    | 'act_signed'
    | 'invoice_issued'
    | 'milestone_paid'
    | 'consecutives_opening_balance'
    | 'inventory_opening_balance'
    | 'project_historical_cost_opening'
    | 'employee_opening_balance'
    | 'opening_cxc_created'
    | 'opening_cxp_created'
    | 'equipment_calibration_opening';
  performedByUserId: string;
  performedByName: string;
  targetUserId?: string;
  targetUserName?: string;
  targetEntityId?: string;
  details: string;
  previousValue?: string;
  newValue?: string;
}

export type LineOfBusiness =
  | 'Consultoría'
  | 'Diagnóstico'
  | 'Mantenimiento'
  | 'Diseño'
  | 'Fabricación'
  | 'Montaje'
  | 'Suministro';

export type ProjectStatus =
  | 'active' // En ejecución: El plan ya se puso en marcha y se están realizando las actividades
  | 'in_adjustments' // En ajustes: Se modifica tras encontrar observaciones una vez aprobado o iniciado
  | 'on_hold' // En espera (En pausa): Las actividades se detuvieron temporalmente
  | 'cancelled' // Cancelado: El proyecto se terminó antes de completarse
  | 'completed' // Cerrado / Finalizado: Se completaron los objetivos y se entregaron los resultados
  | 'archived' // Archivado: El proyecto terminó o se canceló, y sus registros se guardan para consulta
  // Compatibilidad legacy
  | 'in_progress'
  | 'prospecting'
  | 'kickoff'
  | 'in_closing'
  | 'closed';

export interface Project {
  id: string;
  historicalCostCOP?: number;
  historicalCostCutoffDate?: string;
  historicalCostNotes?: string;
  code: string; // ej. PRJ-2026-MED-01
  name: string;
  clientId?: string; // ID foráneo de Partner o CRMContact
  opportunityId?: string; // ID foráneo de Opportunity comercial
  clientName: string;
  lineOfBusiness: LineOfBusiness;
  serviceType: string; // ej. Magnetografía de cables, Inspección Anual, Overhaul de Cabinas
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  location: string;
  costCenter: string;
  budgetPV: number; // Planned Value (Valor Planificado)
  actualCostAC: number; // Actual Cost (Costo Real acumulado en COP)
  committedCostPO?: number; // Costo Comprometido en Órdenes de Compra activas
  earnedValueEV: number; // Earned Value (Valor Ganado según avance físico)
  spi: number; // EV / PV (>1 adelantado, <1 retrasado)
  cpi: number | null; // EV / AC (>1 eficiente, <1 sobrecosto). null sin costos ejecutados.
  cv: number; // EV - AC
  totalInvoiced: number;
  totalPaid: number;
  projectLeaderId: string;
  projectLeaderName: string;
  supervisorId: string;
  supervisorName: string;
  assignedTeamIds: string[];
  templateReused: boolean;
  templateName?: string;
  closedDossierSigned: boolean;
  liquidationSigned: boolean;
  lessonLearnedDone: boolean;
  csatScore?: number; // 1 a 100
  kickoffDate?: string;
  opportunityFicheUrl?: string;
  clientNit?: string;
  costBudgetBaseline?: number;
  contractPrice?: number;
  frozenQuotationVersion?: FrozenQuotationVersion;
  siteLogs?: SiteLogEntry[];
  progressCertificates?: ProgressCertificate[];
  subcontractors?: SubcontractorRecord[];
  wbsBaselines?: WbsBaseline[];
  closureChecklist?: { id: string; label: string; completed: boolean }[];
  commercialContact?: {
    name: string;
    email: string;
    phone: string;
  };
  technicalContact?: {
    name: string;
    email: string;
    phone: string;
  };
  projectCategory?: string;
  contractAmount?: number;
  currency?: 'COP' | 'USD' | 'EUR' | 'MXN' | 'CLP' | 'PEN' | 'BOB' | 'CHF';
  trmApplied?: number; // TRM fijada o pactada para el proyecto
  quoteCode?: string; // Código de Cotización Comercial ITK-AAAAMM-XXX
  contractCode?: string; // Código de Contrato / Orden de Compra Cliente
  clientCountry?: string; // País de Ejecución de la Obra / Servicio
  country?: string; // Alias canónico de clientCountry
  progressPercent?: number; // % de avance físico calculado
  timesheetEntries?: any[]; // Entradas de horas vinculadas
  serviceTypeId?: string; // ID foráneo del servicio técnico especializado (ej: SRV-005)
  contractAddendums?: {
    id: string;
    code: string; // ej. AD-ITEM 01, OTRO SI 01
    name: string;
    amount: number;
    date: string;
    description?: string;
  }[];
  advancePaymentAmount?: number; // Valor de anticipo pactado
  advancePaymentPercentage?: number; // % de anticipo
  paymentTermId?: string; // ID foráneo del término de pago del motor financiero (ej: PT-CR-SAT)
  paymentTermsDescription?: string; // Condiciones de pago textuales (resueltas)
  retentionGuaranteePercentage?: number; // Retención de garantía (ej. 5% - 10%)
  billingMethod?: 'fixed_price' | 'time_and_materials';
  paymentMilestones?: {
    id: string;
    name: string;
    percentage: number;
    amount: number;
    status?: 'pending' | 'invoiced' | 'paid';
  }[];
  applicableRates?: string;
  description?: string;
  serviceCategory?: string;
  categoryId?: string;
  serviceId?: string;
  dynamicData?: Record<string, any>;
  costMatrix?: CostMatrixItem[];
  projectItems?: ProjectItemFolder[];
  offerBudget?: ProjectOfferBudget | ProjectOfferBudgetItem[];
  billingItems?: ProjectBillingItem[];
  staffAssignments?: StaffAssignment[];
  updatedAt?: string;
  createdAt?: string;
}

export type DependencyType = 'FC' | 'CC' | 'FF' | 'CF';

export interface TaskPredecessor {
  taskCode: string;
  type: DependencyType; // FC (Fin a Comienzo), CC (Comienzo a Comienzo), FF (Fin a Fin), CF (Comienzo a Fin)
  lagDays?: number; // Días de adelanto o posposición (+ / -)
}

export interface WBSTask {
  id: string;
  projectId: string;
  code: string; // ej: 1.1, 1.1.2
  name: string; // Verbo en infinitivo + objeto técnico
  description?: string;
  plannedHours: number;
  actualHours: number;
  progressPct: number;
  weight?: number;
  isCriticalPath: boolean;
  predecessors: string[]; // Códigos simples para compatibilidad previa
  predecessorLinks?: Array<{ taskCode: string; type: 'FC' | 'CC' | 'FF' | 'CF'; lagDays?: number }>;
  predecessorDetails?: TaskPredecessor[]; // Configuración detallada de predecesores (FC, CC, FF, CF)
  dependencyType?: DependencyType; // Tipo por defecto para predecesores
  lagDays?: number;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  priority?: 'alta' | 'media' | 'baja';
  deliverable?: string; // Entregable clave
  competencyId?: string; // Eje 6: Competencia técnica de catálogo requerida (ej. SKILL-005 MRT)
  assignedToName?: string;
  assignedToUserId?: string;
  itemCode?: string;
  assignedResources?: string[]; // Mano de obra, maquinaria, herramientas especiales
  startDate?: string;
  endDate?: string;
  durationDays?: number;
  isMilestone?: boolean; // Hito de control (duración 0)
  constraintType?: 'lo_antes_posible' | 'fecha_fija' | 'a_partir_de'; // Tipo de restricción temporal en español
  costCenter?: string;
  costEstimate?: number; // Presupuesto estimado en COP
  progressMethod?: 'percent' | 'hours'; // Método de cálculo de avance
  // Atributos de planificación real Inteckno
  stage?: 'inicial' | 'desarrollo' | 'ejecucion' | 'cierre';
  weightPct?: number; // Peso % ponderado en la WBS del proyecto
  executionControlPct?: number; // % de avance real registrado en control semanal
  weeklyPlanning?: Record<string, number>; // Horas o avance programado por semana
  // Atributos de cálculo CPM
  earlyStart?: string;
  earlyFinish?: string;
  lateStart?: string;
  lateFinish?: string;
  totalFloat?: number;
}

export interface DailyProgressReport {
  id: string;
  reportNumber: string; // DDR-2026-001
  projectId: string;
  projectCode: string;
  projectName: string;
  date: string;
  reporterId: string;
  reporterName: string;
  weather: 'despejado' | 'nublado' | 'lluvia' | 'tormenta_electrica';
  workHeightsAuthorized: boolean;
  activitiesDone: string;
  progressDeltaPct: number;
  teamPresent: string[];
  equipmentUsed: string[];
  incidentsReported: boolean;
  incidentNotes?: string;
  approvedByLeader: boolean;
  approvedAt?: string;
  // Coreografía Eje 7: Trazabilidad de Fallas en Campo y Mantenimiento
  anomalyDetected?: boolean;
  anomalyComponent?: string; // Ej. Pilona 4, Balancín de entrada
  anomalySeverity?: 'baja' | 'media' | 'alta' | 'critica';
}

export interface TimesheetEntry {
  id: string;
  userId: string;
  userName: string;
  userRole: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  taskName: string;
  taskId?: string; // Tarea WBS vinculada (si aplica)
  workOrderId?: string; // Orden de Trabajo EAM vinculada (si aplica)
  origin?: 'proyecto' | 'global'; // Evita doble conteo de horas WBS
  itemCode?: string; // ITEM contractual de obra vinculado
  costMatrixItemId?: string; // ID en costMatrix
  hourlyRateCOP?: number; // Tarifa horaria en COP calculada por RRHH
  date: string;
  hours: number;
  isBillable: boolean;
  description: string;
  status: 'draft' | 'submitted' | 'approved' | 'rejected';
  rejectionReason?: string;
  approvedBy?: string; // Checker ID
  approvedByName?: string;
  approvedAt?: string;
  isDeleted?: boolean; // Auditoría Práctica Parte 6: Soft-Delete Obligatorio
  deletedAt?: string;
  deletedBy?: string;
  hoursBreakdown?: {
    hod?: number;
    hed?: number;
    rn?: number;
    hen?: number;
    dom?: number;
    hedd?: number;
    hend?: number;
  };
  totalCostCOP?: number;
}

export type ExpenseCategory =
  | 'viaticos_alimentacion'
  | 'tiquetes_transporte'
  | 'alojamiento'
  | 'materiales_urgentes'
  | 'herramientas'
  | 'gastos_oficina'
  | 'materiales_obra'
  | 'servicios_tecnicos'
  | 'transporte_urbano'
  | 'otros';

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface ExpenseEntry {
  id: string;
  userId: string;
  userName: string;
  projectId?: string;
  projectCode?: string;
  itemCode?: string; // ITEM contractual de obra vinculado
  costMatrixItemId?: string; // ID en costMatrix
  partnerId?: string; // Tercero / Proveedor en Partners
  costCenter: string;
  date: string;
  category: ExpenseCategory;
  categoryLabel: string;
  amount: number;
  currency: 'COP' | 'USD' | 'EUR';
  receiptPhotoUrl?: string;
  description: string;
  status: 'pending' | 'approved' | 'legalized' | 'rejected';
  legalizedAt?: string;
  supplierName?: string;
  supplierTaxId?: string;
  invoiceNumber?: string;
  subtotal?: number;
  discount?: number;
  taxAmount?: number;
  taxPercentage?: number;
  paymentMethod?: string;
  items?: InvoiceLineItem[];
  aiExtracted?: boolean;
  imputationType?: 'proyecto' | 'oficina';
  // Atributos de Caja Menor & Documento Soporte DIAN (Registro de caja de efectivo)
  isPettyCash?: boolean; // Indica si es movimiento de Caja Menor
  pettyCashReceiptNo?: string; // N° Recibo (ej: 0, 1, 2, 3...)
  receivedBy?: string; // Recibido por (ej: SANTIAGO ARBELAEZ, JUAN DAVID CORREA, SEBASTIAN VELEZ)
  chargedTo?: string; // Cobrado a (ej: PAGO EFECTIVO, SALDO INICIAL)
  dianDocType?: 'FE' | 'DS' | 'ticket' | 'ninguno'; // Factura Electrónica o Documento Soporte
  dianDocNumber?: string; // ej. DS-1035, FE-3098, FEVW2564
  movementType?: 'egreso' | 'deposito'; // Egreso o Reembolso/Depósito de saldo
  depositedAmount?: number; // Importe depositado si fue recarga
  withdrawnAmount?: number; // Importe retirado
  observations?: string; // ej: P23-24ITEM27, OFICINA, SST
  // Coreografía Eje 9: Viáticos y Gastos Rápidos
  approvedBy?: string; // ID del aprobador (ej. USR-04 Clemencia García)
  approvedByName?: string; // Nombre del aprobador
  approvedAt?: string; // Timestamp de aprobación contable
  costMatrixInjected?: boolean; // Refleja si ya impactó la matriz de costos
}

export interface Partner {
  id: string;
  type: 'supplier' | 'customer' | 'both';
  taxId: string; // NIT / RUT
  nit?: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  country: string;
  paymentTerms: string;
  isHomologatedLegal: boolean; // Visto bueno Clemencia García
  isHomologatedTechnical: boolean; // Visto bueno Ingeniería
  homologationExpiry?: string;
  ratingScore: number; // 1 a 5 estrellas
  criticality: 'alta' | 'media' | 'baja';
  category?: string;
  // Atributos de Calidad Inteckno (Formato FCPR01 e Identificación de Proveedores)
  specialtyActivity?: string; // Actividad - Especialidad (ej. Suministro platinería, Ensayos END, Metrología)
  contactPerson?: string; // Nombre de Contacto
  contactRole?: string; // Cargo del Contacto
  address?: string; // Dirección física oficial
  mobilePhone?: string; // Celular
  contactDate?: string; // Fecha de contacto inicial
  qualityFormatNo?: string; // ej. FCPR01-23-01
  providerClassification?: string; // Clasificación según auditoría de calidad ITK
}

export interface Product {
  id: string;
  sku: string; // Código de Referencia
  name: string; // Descripción
  category: string; // Categoría
  unit: string; // Unidad: m, cm, ml, pulg, unid, kg, etc.
  costPriceCOP: number;
  costPriceUSD: number;
  realStock: number;
  reservedStock: number;
  availableStock: number;
  minStock: number;
  isCriticalSpare: boolean; // Alerta de stock y certificado obligatorio
  isHomologatedITK: boolean; // Suministros homologados Inteckno
  locationId?: string; // ID relacional de sede física (ej: LOC-CENTRAL)
  locationName: string;
  shelfId?: string; // ID relacional de estante / coordenada (ej: SHLF-03D, SHLF-PATIO)
  shelf: string;
  observations?: string;
  m365ExcelRowId?: string;
  lastSyncedM365At?: string;
  projectCodeAllocation?: string; // Código de proyecto reservado
  safetyDataSheetUrl?: string; // Hoja de seguridad (MSDS/SDS)
  technicalDataSheetUrl?: string; // Ficha técnica
  physicalState?: 'liquido' | 'solido' | 'gas_vapor' | 'otro' | string; // Estado de la materia
  calibrationInfo?: string; // Calibración (vigencia, fecha o requerimiento)
  purchaseDate?: string; // Fecha de compra
  purchaseYear?: string; // Año de compra registrado en Excel oficial
  totalEntradas?: number; // Total acumulado de entradas históricas
  totalSalidas?: number; // Total acumulado de salidas históricas
  providerName?: string;
  serialNumber?: string;

  // Motores Especializados Inteckno S.A.S. (Teleféricos y END/NDT)
  trackingType?: 'SERIALIZADO' | 'AGREGADO';
  warehouseType?: 'BODEGA_PRINCIPAL' | 'TALLER_CENTRAL' | 'VEHICULO_CUADRILLA' | 'ESTACION_MONTAÑA' | 'CUARENTENA';
  assignedVehicleId?: string;
  assignedMountainStation?: string;
  stockFisico?: number;
  stockReservado?: number;
  isDimensional?: boolean;
  segmentosFisicos?: PhysicalCableSegment[];
  isKit?: boolean;
  kitItems?: KitComponentItem[];
  uomConversion?: UnitConversionRule;
  isChemicalEND?: boolean;
  lotesFEFO?: ChemicalLotFEFO[];
  calibracionFechaVencimiento?: string;
  calibracionCertificadoUrl?: string;
  calibracionVigente?: boolean;
  checkEvents?: EquipmentCheckEvent[];
  // Trazabilidad Relacional de Préstamos / Remisiones por ID
  userId?: string; // Técnico custodio actual (ej. USR-18)
  custodianUserId?: string;
  custodianName?: string;
  projectId?: string; // Proyecto destino actual (ej. PRJ-1793367181536)
  remissionId?: string; // Remisión de salida activa (ej. REM-2026-001)
  activeRemissionId?: string;
  loanStatus?: 'AVAILABLE' | 'DISPATCHED_TO_PROJECT' | 'RETURNED' | string;
}

export interface InventoryAuditLog {
  id: string;
  productId: string;
  productSku: string;
  productName: string;
  userId: string;
  userName: string;
  userEmail: string;
  source: 'erp_web' | 'm365_excel_online' | 'qr_scanner_movil';
  previousStock: number;
  newStock: number;
  delta: number;
  reason: string;
  projectCode?: string;
  timestamp: string;
  flaggedAsAnomaly?: boolean;
  anomalyReason?: string;
  anomalySeverity?: 'baja' | 'media' | 'alta' | 'critica';
  notifiedToGM?: boolean;
  // Kardex Transaccional
  movementType?: 'ENTRADA' | 'SALIDA' | 'DEVOLUCION' | 'BAJA' | 'AJUSTE';
  unitCostCOP?: number;
  totalCostCOP?: number;
  remissionId?: string;
  notes?: string;
}

// ----------------------------------------------------------------------------
// REMISIONES DE DESPACHO Y REINGRESO (CUSTODIA EN CAMPO Y CONTROL DE CONSUMO)
// ----------------------------------------------------------------------------
export interface RemissionItem {
  id: string;
  productId: string;
  sku: string;
  name: string;
  category?: string;
  unit: string;
  qtyDispatched: number;
  qtyReturned: number;
  qtyConsumed: number; // qtyDispatched - qtyReturned (se imputa a costo del proyecto)
  unitCostUSD: number;
  unitCostCOP: number;
  suggestedUnitCostCOP?: number; // Costo sugerido según catálogo / inventario promedio
  approvedCostCOP?: number; // Costo revisado, aprobado o modificado por el usuario
  costApprovedBy?: string;
  costApprovedAt?: string;
  imputedToProjectCost?: boolean;
  itemCode?: string; // ITEM Contractual al que se imputa en la matriz de costos del proyecto
  condition?: 'bueno' | 'regular' | 'danado' | 'consumido';
  notes?: string;
}

export type RemissionStatus =
  | 'en_campo'
  | 'retornado_parcial'
  | 'retornado_total'
  | 'liquidado';

export interface DispatchRemission {
  id: string;
  remissionNumber: string; // ej. REM-OUT-2026-001
  returnRemissionNumber?: string; // ej. REM-IN-2026-001
  type: 'salida' | 'reingreso';
  departureDate: string;
  expectedReturnDate: string;
  actualReturnDate?: string;
  userId?: string; // Vínculo relacional explícito al usuario responsable
  responsibleTechnicianId: string;
  responsibleTechnicianName: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  itemCode?: string; // ITEM Contractual al que se imputa el despacho
  status: RemissionStatus;
  items: RemissionItem[];
  totalDispatchedItems: number;
  totalReturnedItems: number;
  totalConsumedValueUSD: number;
  totalConsumedValueCOP: number;
  notes?: string;
  returnNotes?: string;
  barcodeScanned?: boolean;
  recipientSignatureUrl?: string; // Firma digital biométrica en pantalla (Salida)
  recipientSignedAt?: string;
  recipientSignerName?: string;
  recipientSignerDoc?: string;
  returnSignatureUrl?: string; // Firma digital biométrica en pantalla (Reingreso)
  returnSignedAt?: string;
  returnSignerName?: string;
  returnSignerDoc?: string;
}

export interface EquipmentTool {
  id: string;
  code: string; // ej. DMT-MAG-01, UT-KRAUT-02
  name: string;
  serialNumber: string;
  type: 'magnetografo' | 'ultrasonido' | 'dinamometro' | 'estacion_total' | 'herramienta_especial';
  calibrationDate: string;
  calibrationExpiry: string;
  isCalibrated: boolean;
  calibrationCertNumber: string;
  status: 'available' | 'assigned_in_field' | 'maintenance' | 'damaged_pending_compensation' | 'pendiente_verificacion_metrologica';
  assignedProjectId?: string;
  assignedProjectCode?: string;
  assignedUserId?: string;
  assignedUserName?: string;
  loanDate?: string;
  expectedReturnDate?: string;
  // Eje 5: Trazabilidad Metrológica y Depreciación / Costo por uso
  dailyUsageCostCOP?: number; // Tarifa diaria de alquiler interno o depreciación
  nextDueDate?: string; // Próxima calibración o mantenimiento programado
  sstInspectionId?: string; // Última inspección de seguridad HSEQ vinculada
}

export interface PurchaseOrderItem {
  id?: string; // ID único inmutable de la línea de orden de compra
  originLineId?: string; // originLineId estable para idempotencia contable
  productId: string;
  sku: string;
  name: string;
  qty: number; // Para compatibilidad
  orderedQty: number; // Cantidad total requerida / ordenada
  receivedQty: number; // Cantidad recibida físicamente en entregas parciales
  pendingQty?: number; // orderedQty - receivedQty
  unitPriceUSD: number;
  unitPriceCOP: number;
  subtotalUSD: number;
  subtotalCOP: number;
  itemCode?: string;
  costMatrixItemId?: string;
  historicalPriceCOP?: number;
  historicalPriceUSD?: number;
  priceInflationPercent?: number; // > 10% activa warning visual
  priceInflationWarning?: boolean;
  rejectedAlternatives?: string[]; // IDs o SKUs descartados por ingeniería
  spendingNature?: 'PRESUPUESTO' | 'REPROCESO';
}

export type PurchaseOrderStatus =
  | 'draft'
  | 'rfq'
  | 'pending_gm_approval' // Regla: compras > USD 2.000 requieren Visto Bueno de Gustavo Mejía
  | 'approved'
  | 'ordered'
  | 'partial' // Entrega parcial en almacén
  | 'received'
  | 'rejected'
  | 'warranty_return';

export interface PurchaseOrderPaymentRecord {
  id: string;
  date: string;
  grossAmountCOP: number;
  reteFuenteCOP?: number;
  reteIcaCOP?: number;
  reteIvaCOP?: number;
  netPaidCOP: number;
  paymentMethod: 'Transferencia Bancaria' | 'Cheque' | 'Efectivo / Caja Menor' | 'Tarjeta Corporativa' | 'PSE';
  bankAccount: string;
  referenceNumber: string;
  supplierInvoiceNumber: string;
  notes?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  recordedBy?: string;
  recordedAt: string;
}

export interface PurchaseOrderReceiptRecord {
  id: string;
  date: string;
  warehouseCode: string;
  guideNumber: string;
  carrierName?: string;
  receivedBy: string;
  qualityStatus: 'Conforme' | 'Con Novedad / Dañado';
  notes?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  items: {
    sku: string;
    name: string;
    qtyReceivedNow: number;
  }[];
  recordedAt: string;
}

export interface PurchaseOrder {
  id: string;
  orderNumber: string; // PO-2026-001
  supplierId: string;
  supplierName: string;
  supplierHomologated: boolean;
  projectId?: string;
  projectCode?: string;
  date: string;
  currency: 'USD' | 'COP';
  totalAmountUSD: number;
  totalAmountCOP: number;
  status: PurchaseOrderStatus;
  originRequisitionId?: string;
  spendingNature?: 'PRESUPUESTO' | 'REPROCESO';
  gmApproved: boolean;
  gmApprovedBy?: string;
  gmApprovedAt?: string;
  createdByUserId?: string;
  qualityCertificateRequired: boolean;
  qualityCertificateAttached: boolean;
  physicalReceiptDone: boolean;
  technicalQualityInspectionDone: boolean;
  items: PurchaseOrderItem[];
  notes?: string;
  deliveryBatchesCount?: number; // Contador de recepciones parciales
  estimatedArrivalDate?: string; // Fecha estimada de llegada de los items
  isEquipmentPurchase?: boolean; // Eje 5: Herramienta de alta precisión o activo
  equipmentCalibPeriodMonths?: number; // Periodicidad de calibración (ej. 12 meses)
  // Auditoría y Blindaje de Datos (Auditoría Práctica Parte 6: Soft-Delete Obligatorio)
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
  // Logística y Trazabilidad de Transporte
  carrierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  // Calidad y No Conformidades
  qualityCertificateUrl?: string;
  qualityCertificateNumber?: string;
  conformingReceivedQty?: number;
  nonConformingReceivedQty?: number;
  nonConformingReason?: string;
  returnNoteNumber?: string;
  // Finanzas, Anticipos y Cruce de 3 Vías
  advancePaymentPercentage?: number;
  advancePaymentAmountCOP?: number;
  advancePaymentProofUrl?: string;
  paymentStatus?: 'pending' | 'advance_paid' | 'authorized_for_payment' | 'paid';
  threeWayMatchStatus?: 'pending' | 'matched' | 'discrepancy';
  threeWayMatchApprovedAt?: string;
  threeWayMatchApprovedBy?: string;
  fiscalInvoiceNumber?: string;
  fiscalInvoiceNit?: string;
  paymentHistory?: PurchaseOrderPaymentRecord[];
  receiptHistory?: PurchaseOrderReceiptRecord[];
  // Historial de Enmiendas Auditables
  amendments?: {
    id: string;
    date: string;
    user: string;
    reason: string;
    changes: string;
  }[];
  // TRM y Control Cambiario
  budgetProjectTrm?: number;
  currentTrmAtOrder?: number;
  exchangeRateAlert?: boolean;
  exchangeRateOvercostPercent?: number;
  // Blindajes de Ingeniería y Homologación
  isFastTrackEmergency?: boolean;
  drawingVersion?: string;
  // Campos Oficiales de la Matriz Corporativa de Compras (BD COMPRAS)
  solpedNumber?: string; // Número de SOLPED (# de Solicitud de Pedido)
  requesterName?: string; // Solicitante técnico original
  supplierTaxId?: string; // NIT / RUT del proveedor de la orden
  costCategory?: string; // Rubro o categoría de costo (de los 11 rubros oficiales)
  itemCode?: string; // Código del ITEM contractual del proyecto (ej. "ITEM 11", "ITEM 08")
  costMatrixItemId?: string; // ID del rubro específico en la matriz de costos del proyecto
  costType?: 'directo' | 'indirecto'; // Tipo de costo adjudicado por el área de compras
  paymentTerms?: string; // Términos pactados (ej. 30 días F/F)
  paymentTermType?: 'contado' | 'credito' | 'anticipo'; // Condición de pago de la matriz
  paymentDueDate?: string; // Fecha de pago programada
  paidAmountCOP?: number; // Valor efectivamente desembolsado
  deliveryStatus?: 'entregado' | 'pendiente' | 'parcial' | 'en_transito'; // Estado físico de entrega
  deliveryDate?: string; // Fecha real de entrega
  invoiceStatus?: 'ok_factura' | 'pendiente_factura'; // Estado de radicación de factura
  invoiceDate?: string; // Fecha de radicación / ingreso de factura
  weekOfYear?: number; // Semana ISO del año para programación de caja
}

export interface InternalRequisitionItem {
  id?: string;
  productId?: string;
  productSku: string;
  productName: string;
  description?: string;
  measures?: string; // Medidas exactas requeridas por ingeniería
  unit?: string;
  qtyRequested: number;
  qtyApproved?: number;
  inStock?: boolean;
  availableStock?: number;
  qtyToPurchase?: number; // Cantidad faltante que se debe comprar
  unitCostUSD?: number;
  totalCostUSD?: number;
  category?: string; // Rubro o categoría de compras
  itemCode?: string; // ITEM contractual vinculado (ej. ITEM 01)
  costMatrixItemId?: string; // Rubro específico en la matriz de costos
  taskId?: string; // Tarea WBS asociada
  isHomologated?: boolean;
  homologatedWithSku?: string;
  homologatedWithName?: string;
  homologationNotes?: string;
  rejectedAlternatives?: string[]; // SKUs rechazados por el ingeniero para este ítem
  spendingNature?: 'PRESUPUESTO' | 'REPROCESO';
}

// --------------------------------------------------------------------------
// TIPOS NEXT-GEN: BOM DIFFING, SMART RFQ & ALERTA CRÍTICA
// --------------------------------------------------------------------------
export interface BOMDiffChange {
  type: 'added' | 'removed' | 'modified' | 'unchanged';
  sku: string;
  name: string;
  v1Qty?: number;
  v2Qty?: number;
  deltaQty?: number;
  unit?: string;
  notes?: string;
}

export interface BOMDiffResult {
  v1Revision: string;
  v2Revision: string;
  hasDeltas: boolean;
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  changes: BOMDiffChange[];
}

export interface SmartConsolidatedGroup {
  productId: string;
  sku: string;
  name: string;
  totalQtyToPurchase: number;
  unit: string;
  projects: { projectId: string; projectCode: string; qty: number }[];
  suggestedSupplierId?: string;
  suggestedSupplierName?: string;
  estimatedTotalCOP: number;
  estimatedTotalUSD: number;
  volumeDiscountOpportunity: boolean;
}

export interface CriticalBlockAlert {
  id: string;
  targetUserId: string; // ej. Wilson Mejía
  targetUserName: string;
  title: string;
  message: string;
  urgency: 'HIGH' | 'CRITICAL';
  projectCode?: string;
  sku?: string;
  createdAt: string;
  acknowledged: boolean;
  acknowledgedAt?: string;
}

export type RequisitionStatus =
  | 'draft'
  | 'submitted'
  | 'buyer_review'
  | 'pending_approval'
  | 'pending_engineering_approval'
  | 'pending_wilson_approval'
  | 'approved_for_quotation'
  | 'approved'
  | 'fulfilled'
  | 'auto_po_generated'
  | 'rejected';

export interface InternalRequisition {
  id: string;
  reqNumber: string; // REQ-2026-001
  requesterId: string;
  requesterName: string;
  department: string; // ej: 'Diseño Mecánico' | 'Ingeniería Eléctrica'
  engineeringArea?: 'diseno' | 'electrico';
  projectId: string;
  projectCode: string;
  projectName: string;
  itemCode?: string; // ITEM contractual vinculado (ej. ITEM 01)
  costMatrixItemId?: string; // Rubro específico en la matriz de costos
  taskId?: string; // Tarea WBS asociada
  suggestedSupplierId?: string; // Proveedor sugerido (Partner ID)
  suggestedSupplierName?: string; // Nombre del proveedor sugerido
  category?: string; // Rubro o categoría financiera de compra
  justification?: string; // Justificación técnica
  destinationCity?: string; // Ciudad o lugar de entrega
  submissionDate?: string; // Fecha de envío
  neededDate: string; // Fecha estimada que lo necesitan
  priority: 'normal' | 'urgente' | string;
  requisitionType?: string; // Clasificación configurada en el módulo
  spendingNature?: 'PRESUPUESTO' | 'REPROCESO';
  status: RequisitionStatus;
  targetApproverId?: string; // ID del aprobador asignado (Wilson, Clemencia, Gustavo, etc.)
  targetApproverName?: string; // Nombre del aprobador
  items: InternalRequisitionItem[];
  generatedPoId?: string;
  generatedPoNumber?: string;
  buyerReviewedBy?: string;
  buyerReviewedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
  sourceDocumentName?: string;
  createdAt: string;
  // Coreografía Eje 7: Trazabilidad de Fallas en Campo y Mantenimiento
  originDdrId?: string;
  originDdrNumber?: string;
  originDdrReporter?: string;
  originDdrDate?: string;
  originLocation?: string;
  // Auditoría y Blindaje de Datos (Auditoría Práctica Parte 6: Soft-Delete Obligatorio)
  isDeleted?: boolean;
  deletedAt?: string;
  deletedBy?: string;
}

export interface BillingPaymentRecord {
  id: string;
  date: string;
  grossAmountCOP: number;
  reteFuenteCOP?: number;
  reteIcaCOP?: number;
  reteIvaCOP?: number;
  netReceivedCOP: number;
  bankAccount: string;
  referenceNumber: string;
  notes?: string;
  attachmentName?: string;
  attachmentDataUrl?: string;
  recordedAt: string;
}

export interface BillingMilestone {
  id: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  clientId?: string;
  clientNit?: string;
  clientName: string;
  milestoneIndex: number;
  title: string;
  percentage: number;
  amountCOP: number;
  amountUSD: number;
  dueDate: string;
  acceptanceActSigned: boolean;
  acceptanceActSignedAt?: string;
  acceptanceActSignerName?: string;
  acceptanceActSignerId?: string;
  acceptanceActSignerRole?: string;
  invoiceDeadlineTimestamp?: number; // Exactamente +48h desde que se firma el acta
  invoiceIssued: boolean;
  invoiceNumber?: string;
  invoiceIssuedAt?: string;
  billingItemId?: string;
  isPaid: boolean;
  paidAt?: string;
  paymentReference?: string;
  paymentAmountCOP?: number;
  paidAmountCOP?: number;
  paymentHistory?: BillingPaymentRecord[];
  bankAccount?: string;
  paymentVoucher?: string;
  taxDeductionsCOP?: number;
  netPaidAmountCOP?: number;
  paymentNotes?: string;
  // Coreografía Eje 8: Calidad, Dossiers y Hitos (Hard Stop EN 1709)
  requiresQualityDossier?: boolean; // Requiere dossier de calidad EN 1709
  qualityDossierStatus?: 'completo' | 'incompleto';
  requiredDocumentCategories?: string[]; // Ej: ['certificados_hseq', 'procedimientos', 'planos']
  missingDocuments?: string[];
  qualityApproved?: boolean;
  qualityApprovedBy?: string;
  qualityApprovedAt?: string;
}

export interface StockMove {
  id: string;
  date: string;
  productSku: string;
  productName: string;
  type: 'in_purchase' | 'out_project' | 'internal_transfer' | 'adjustment';
  qty: number;
  sourceLocation: string;
  destLocation: string;
  referenceNumber: string; // ej. PO-2026-001 o REQ-2026-002
  projectCode?: string;
  operatorName: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: 'urgent' | 'warning' | 'info' | 'success';
  timestamp: string;
  read: boolean;
  actionUrl?: string;
  module?: string;
  userId?: string;
  targetRole?: string;
  requiresAction?: boolean;
  actionCompleted?: boolean;
  actionType?: string;
  actionPayload?: any;
}

// ============================================================================
// EXTENSIONES DEL DOMINIO PARA LOS 7 PILARES INTECKNO
// ============================================================================

// 1. GESTIÓN COMERCIAL
export type OpportunityStage =
  | 'prospecting'
  | 'qualification'
  | 'technical_proposal'
  | 'economic_proposal'
  | 'under_review'
  | 'awarded'
  | 'lost';

export interface OpportunityActivity {
  id: string;
  type: 'call' | 'email' | 'meeting' | 'note' | 'stage_change' | 'document_sent';
  description: string;
  authorName: string;
  timestamp: string;
  linkedEventId?: string;
}

export interface OpportunityQuotationItem {
  id: string;
  description: string;
  qty: number;
  unitPrice: number;
  currency: 'COP' | 'USD' | 'EUR';
  category?: 'Servicio STC' | 'Ensayos NDT/MRT' | 'Repuesto/Suministro' | 'Logística/Viáticos' | string;
  discountPercent?: number;
}

export interface OpportunityQuotation {
  id: string;
  code: string;
  title: string;
  operationType?: 'nacional' | 'exportacion' | 'importacion';
  items: OpportunityQuotationItem[];
  subtotal: number;
  discountPercent?: number;
  discountAmount?: number;
  logisticsCost?: number; // Flete local o internacional, viáticos en sitio
  customsDutyRate?: number; // Arancel para importación (ej: 0.05, 0.10)
  customsDutyAmount?: number;
  importFees?: number; // Gastos de nacionalización / SIA
  commercialMarginPercent?: number; // Margen o mark-up comercial para importación
  taxRate: number; // IVA (0.19 o 0)
  taxAmount?: number;
  applyReteFuente?: boolean;
  reteFuenteRate?: number; // ej: 0.04
  reteFuenteAmount?: number;
  applyReteIca?: boolean;
  reteIcaRate?: number; // ej: 0.00966
  reteIcaAmount?: number;
  total: number;
  netReceivable?: number; // Neto en caja proyectado tras retenciones
  validUntil: string;
  paymentTerms: string;
  createdAt: string;
  paymentTermType?: 'anticipo_50_50' | 'contado' | 'credito_30' | 'credito_60' | 'credito_90' | 'contra_entrega' | 'personalizado';
  paymentTermSurchargePercent?: number; // Costo financiero diferido (ej: +2.0%, +4.5%)
  paymentTermSurchargeAmount?: number;
  incoterm?: string;
  incotermType?: 'EXW' | 'FCA' | 'FOB' | 'CPT' | 'CIP' | 'CIF' | 'DAP' | 'DPU' | 'DDP' | 'personalizado';
  incotermSurchargePercent?: number;
  incotermSurchargeAmount?: number;
  customsSubheading?: string; // Subpartida arancelaria DIAN (ej: 8431.39.00.00)
  customsAssistedByLuciana?: boolean;
  customsLucianaNotes?: string;
  destinationCity?: string;
  exchangeRateTRM?: number;
  trmSource?: string;
  trmDate?: string;
  warranty?: string;
  currency: 'COP' | 'USD' | 'EUR';
  notes?: string;
}

export interface OpportunityPliegoAnalysis {
  summary: string;
  requirements: string[];
  budget: string;
  keyDates: { label: string; date: string }[];
  intecknoFitVerdict: 'cumple' | 'parcial' | 'no_cumple';
  analyzedAt: string;
  extractedScope?: string;
  riskFactors?: string[];
}

export interface OpportunityStakeholder {
  contactId: string;
  name: string;
  role: 'Decisor' | 'Influenciador Técnico' | 'Comprador' | 'Interventor' | 'Operaciones' | string;
  email?: string;
  phone?: string;
  notes?: string;
}

export interface Opportunity {
  id: string;
  code: string;
  title: string;
  clientId: string;
  clientName: string;
  clientTaxId?: string;
  clientNit?: string;
  contactId?: string;
  clientContactPerson?: string;
  clientEmail?: string;
  clientPhone?: string;
  cableType: string;
  stcSystemId?: string; // ID foráneo de compatibilidad técnica STC
  country: string;
  estimatedValueUSD: number;
  currency?: 'COP' | 'USD' | 'EUR';
  estimatedValue?: number;
  probabilityPct?: number;
  stage: OpportunityStage;
  expectedCloseDate: string;
  technicalSpecs: string;
  assignedOwnerId: string;
  assignedOwnerName: string;
  awardedProjectId?: string;
  paymentMilestones?: {
    id: string;
    name: string;
    percentage: number;
    amount: number;
    status?: 'pending' | 'invoiced' | 'paid';
  }[];
  createdAt: string;
  tags?: string[];
  leadSource?: string;
  // Nuevas extensiones Inteligencia Comercial y Seguimiento
  aiDealScore?: number;
  aiDealScoreDetails?: string;
  aiDealScoreFactors?: { factor: string; impact: string; isPositive?: boolean }[];
  activityLog?: OpportunityActivity[];
  quotations?: OpportunityQuotation[];
  attachedPliegoUrl?: string;
  pliegoRawText?: string;
  pliegoAnalysis?: OpportunityPliegoAnalysis;
  stakeholders?: OpportunityStakeholder[];
  lastActivityAt?: string;
  apuBudget?: ApuBudget;
  stageGates?: StageGateCheck[];
  goNoGo?: GoNoGoAssessment;
}

export interface ContactBankAccount {
  id: string;
  bankName: string;
  accountType: 'Ahorros' | 'Corriente' | 'Moneda Extranjera';
  accountNumber: string;
  holderName: string;
  currency: 'COP' | 'USD' | 'EUR';
}

export interface RelatedContactPerson {
  id: string;
  name: string;
  role: string;
  email: string;
  phone: string;
  isPrimary?: boolean;
}

export interface CRMContact {
  id: string;
  name: string;
  company: string;
  role: string;
  email: string;
  phone: string;
  stcSystemId?: string; // ID foráneo del catálogo maestro de sistemas teleféricos (ej: STC-MGD-10)
  stcSystem: string;
  country: string;
  notes: string;
  opportunityId?: string; // Vínculo relacional con la oportunidad comercial origen
  opportunityCode?: string;

  // Nuevos campos de cabecera y clasificación
  tags?: string[];
  nit?: string;
  dunsId?: string;
  website?: string;

  // Contactos relacionados vinculados
  relatedContacts?: RelatedContactPerson[];
  linkedContactIds?: string[];

  // Ventas y Compras
  salesPurchases?: {
    // VENTAS
    assignedSalespersonId?: string;
    assignedSalespersonName?: string;
    priceListCurrency?: string;
    paymentTermsSales?: string;
    paymentMethodSales?: string;
    incoterm?: string;
    incotermLocation?: string;

    // COMPRAS
    paymentTermsPurchases?: string;
    paymentMethodPurchases?: string;

    // INFORMACIÓN FISCAL
    fiscalPosition?: string;

    // VARIOS
    internalReference?: string;
    industry?: string;
  };

  // Facturación
  billing?: {
    // GENERAL
    bankAccounts?: ContactBankAccount[];
    // FACTURAS CLIENTE
    qrCodePaymentUrl?: string;
    routingId?: string;
  };

  // Notas Internas
  internalNotes?: string;

  // Facturación DIAN
  dianBilling?: {
    responsibilities?: string[];
    fiscalRegime?: 'IVA' | 'No aplica' | 'IC' | 'IVA e IC' | string;
    isLargeTaxpayer?: boolean;
    commercialName?: string;
  };
}

// 2. MÓDULOS INTECKNO (TRANSVERSALES)
export interface ChatGroup {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAt: string;
  members: string[]; // user IDs or user names
  isCustom?: boolean;
  avatarColor?: string;
  isDirect?: boolean;
  directPartnerId?: string;
  linkedProjectId?: string;
  cableSystemName?: string;
  isEmergency?: boolean;
  category?: 'general' | 'proyecto' | 'emergencia' | 'directo' | 'hseq';
}

export interface ChatMessage {
  id: string;
  channel: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  avatarColor: string;
  text: string;
  timestamp: string;
  readBy?: string[];
  replyTo?: {
    id: string;
    senderName: string;
    text: string;
  };
  attachment?: {
    type: 'image' | 'file' | 'audio';
    url: string;
    name: string;
    size?: string;
    duration?: number;
    mimeType?: string;
    base64Data?: string;
  };
  audioData?: {
    base64?: string;
    durationSeconds?: number;
    mimeType?: string;
  };
  transcriptionText?: string;
  aiExtraction?: {
    equipmentComponent?: string; // ej: rodillo, balancín, cable tractor, mordaza, sensor inductivo
    locationTower?: string; // ej: Pilona 4, Estación Motriz, Retorno
    severity?: 'informativo' | 'advertencia' | 'critico';
    summary?: string;
    actionSuggested?: string;
    detectedAt?: string;
  };
  aiAnalysis?: {
    diagnosis: string;
    rootCauses: string[];
    recommendations: string[];
    severity: 'informativo' | 'advertencia' | 'critico';
    analyzedAt: string;
  };
  aiStatus?: 'idle' | 'processing' | 'done' | 'error';
  linkedProjectId?: string;
  linkedTaskUuid?: string;
  isEmergency?: boolean;
  createdAt?: number; // Timestamp Unix ms para validación de los 15 minutos
  isEdited?: boolean;
  editedAt?: string;
  isForwarded?: boolean;
  isPinned?: boolean;
  pinnedAt?: string;
  pinnedBy?: string;
  starredBy?: string[]; // IDs de colaboradores que marcaron como favorito
  isDeleted?: boolean;
  deletedForUserIds?: string[];
}

export interface DocumentItem {
  id: string;
  code: string;
  title: string;
  category: 'planos' | 'certificados_hseq' | 'manuales_stc' | 'actas_contratos' | 'procedimientos' | 'pliegos_licitacion';
  categoryLabel: string;
  projectCode?: string;
  projectName?: string;
  uploadedBy: string;
  date: string;
  fileSize: string;
  fileType: string;
  sharepointUrl?: string;
  sharepointFolder?: string;
  sharepointWebUrl?: string;
  fileUrl?: string;
  version?: string;
  docScope?: 'corporate_edms' | 'engineering_eto';
  docCode?: string;
  isoStatus?: 'Borrador' | 'En Revision' | 'Aprobado' | 'Obsoleto';
  versionNumber?: number;
  trdSeriesId?: string;
  retentionYears?: number;
  disposition?: 'conservacion_total' | 'eliminacion' | 'seleccion';
  confidentiality?: 'publico_interno' | 'restringido_area' | 'confidencial_gerencia';
  allowedRoles?: UserRole[];
  projectId?: string;
  description?: string;
  scope?: 'empresa' | 'personal' | 'compartido';
  department?: 'Operaciones' | 'HSEQ' | 'Comercial' | 'Ingeniería' | 'Administración' | 'Sistemas';
  sharedWith?: string[];
  folderName?: string;
  source?: 'firebase_storage' | 'sharepoint_m365' | 'onedrive' | 'local_upload';
  status?: 'activo' | 'por_vencer' | 'vencido' | 'obsoleto';
  versionHistory?: Array<{
    version: string;
    date: string;
    uploadedBy: string;
    notes?: string;
    fileUrl?: string;
    fileSize?: string;
    sharepointWebUrl?: string;
  }>;
  aiExtraction?: {
    summary: string;
    bullets?: string[];
    extractedMetadata?: Record<string, any>;
    expirationDate?: string;
    issuingEntity?: string;
    confidenceScore?: number;
    processedAt?: string;
    equipmentComponent?: string;
    locationTower?: string;
    keyMetrics?: Array<{
      label: string;
      value: string | number;
      status?: 'ok' | 'alerta' | 'critico' | string;
    }>;
  };
  linkedEntities?: {
    projectId?: string;
    systemId?: string;
    workerId?: string;
    expenseId?: string;
  };
  isFavorite?: boolean;
}

export interface CalendarAttachment {
  id: string;
  name: string;
  size: string;
  type: string;
  url?: string;
}

export interface CalendarReminderToast {
  eventId: string;
  title: string;
  time: string;
  date: string;
  location: string;
  meetingMethod?: 'presencial' | 'virtual';
  teamsMeetingUrl?: string;
  attendees: string[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string;
  startTime?: string;
  endTime?: string;
  type: 'visita_campo' | 'inspeccion_stc' | 'comite_gerencial' | 'entrega_hito' | 'auditoria_hseq' | 'parada_tecnica';
  location: string;
  creatorId?: string;
  attendees: string[];
  attendeeIds?: string[];
  projectCode?: string;
  projectName?: string;
  description?: string;
  meetingMethod?: 'presencial' | 'virtual';
  teamsMeetingUrl?: string;
  reminderMinutes?: number;
  attachments?: CalendarAttachment[];
  isCompanyWide?: boolean;

  // Nuevos campos técnicos y de sincronización M365 / Hitos
  m365EventId?: string;
  isOvernight?: boolean; // Para ventanas operativas nocturnas STC (ej: 22:30 a 04:30)
  linkedProjectId?: string;
  syncStatus?: 'local_only' | 'synced_m365' | 'sync_error';
  lastSyncedAt?: string;
  isExternalOutlook?: boolean; // Evento importado desde Outlook
  outlookWebLink?: string;
  isContractualMilestone?: boolean; // Hito proyectado automáticamente
}

export type TodoStatus = 'pendiente' | 'en_curso' | 'en_revision' | 'completada';

export interface TodoChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface TodoPhotoEvidence {
  id: string;
  url: string;
  uploadedAt: string;
  description?: string;
  aiValidation?: string;
}

export interface TodoItem {
  id: string;
  userId: string;
  assignedToUserId?: string;
  assignedToName?: string;
  title: string;
  priority: 'alta' | 'media' | 'baja';
  dueDate: string;
  completed: boolean;
  status?: TodoStatus;
  category?: string;
  relatedModule?: string;
  projectCode?: string;
  notes?: string;
  checklist?: TodoChecklistItem[];
  photoEvidences?: TodoPhotoEvidence[];
  m365TaskId?: string;
  m365Synced?: boolean;
  generatedByLuciana?: boolean;
  lucianaSourceContext?: string;
  completedAt?: string;
  completedBy?: string;
  calendarEventId?: string;
  createdAt?: string;
  updatedAt?: string;
}

// 3. NEGOCIOS INTERNACIONALES
export interface PricingSimulation {
  cableLengthKm: number;
  towersCount: number;
  cabinQty: number;
  originCountry: 'Francia' | 'Austria' | 'Suiza' | 'China';
  destinationCountry: 'Colombia' | 'México' | 'Bolivia' | 'Ecuador' | 'Chile';
  logisticsMode: 'maritimo' | 'aereo';
  importDutyPct: number;
  baseHardwareCostUSD: number;
  internationalFreightUSD: number;
  insuranceUSD: number;
  customsTaxesUSD: number;
  engineeringLaborUSD: number;
  marginPct: number;
  totalPriceUSD: number;
  profitMarginUSD: number;
}

export interface InternationalLead {
  id: string;
  country: string;
  city: string;
  tenderTitle: string;
  operatorEntity: string;
  budgetEstimatedUSD: number;
  status: 'en_convocatoria' | 'pliegos_borrador' | 'en_evaluacion' | 'cerrada';
  submissionDeadline: string;
  systemType: string;
  sourceUrl: string;
}

// Tipos de Contrato Laboral vigentes en Colombia (CST / Comercial)
export type ColombianContractType =
  | 'termino_indefinido'
  | 'termino_fijo'
  | 'obra_labor'
  | 'medio_tiempo'
  | 'tiempo_parcial_horas'
  | 'prestacion_servicios'
  | 'aprendizaje'
  | 'practicante_universitario'
  | 'ocasional_transitorio';

// 4. TALENTO HUMANO Y SST
export interface EmployeeRecord {
  id: string;
  employeeId?: string; // Código relacional único (ej. EMP-USR-02)
  userId?: string; // Vínculo relacional 1:1 con User.id (ej. USR-02)
  jobPositionId?: string; // Vínculo relacional con JobPosition
  competencyIds?: string[]; // IDs estandarizados de catálogo (ej. SKILL-001)
  name: string;
  fullName?: string;
  documentId: string;
  contractType?: ColombianContractType; // Modalidad contractual en Colombia
  role: string;
  position?: string;
  department: string;
  hireDate: string;
  baseSalaryCOP: number;
  monthlyBaseSalary?: number;
  customHourlyRateCOP?: number; // Tarifa hora manual personalizada (opcional, si se define reemplaza la fórmula)
  customFactorPrestacional?: number; // Factor prestacional personalizado por colaborador (ej. 1.00 sin carga, 1.52 con carga)
  city?: string;
  email?: string;
  phone?: string;
  heightCertExpiry: string;
  heightCertStatus: 'vigente' | 'por_vencer' | 'vencido';
  medicalExamExpiry: string;
  medicalExamStatus: 'vigente' | 'por_vencer' | 'vencido';
  vacationDaysAvailable: number;
  vacationDaysTaken?: number;
  vacationCutoffDate?: string;
  lastDotationDeliveryDate?: string;
  lastEppDeliveryDate?: string;
  vacationAdjustmentHistory?: {
    id: string;
    date: string;
    previousDays: number;
    newDays: number;
    daysTaken?: number;
    cutoffDate?: string;
    reason: string;
  }[];
  emergencyContact: string;
  emergencyPhone: string;
}

export type PayrollNoveltyType = 
  | 'vacaciones' 
  | 'compensatorio' 
  | 'incapacidad_general' 
  | 'incapacidad_laboral' 
  | 'licencia_remunerada' 
  | 'licencia_no_remunerada'
  | 'permiso_medico'
  | 'calamidad'
  | 'dia_familia';

export interface PayrollNovelty {
  id: string;
  employeeId: string;
  employeeName: string;
  documentId: string;
  type: PayrollNoveltyType;
  typeLabel?: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  status: 'solicitada' | 'aprobada' | 'rechazada' | 'disfrutada';
  requestedAt: string;
  approvedAt?: string;
  approvedBy?: string;
  justification: string;
  replacementEmployeeId?: string;
  replacementEmployeeName?: string;
  impactsAvailability: boolean;
  notes?: string;
}

export type LeaveRequest = PayrollNovelty;

// DEFINICIÓN DE ÁREAS Y CONTROL DE ACCESO BASADO EN ROLES (RBAC)
export type AreaId =
  | 'empresa'
  | 'gobierno'
  | 'comercial'
  | 'operaciones'
  | 'abastecimiento'
  | 'talento'
  | 'financiera'
  | 'internacional';

export interface AreaInfo {
  id: AreaId;
  name: string;
  tagline: string;
  accentColor: string;
  bgBadge: string;
  modules: {
    id: string;
    label: string;
    description: string;
  }[];
}

// ============================================================================
// ECOSISTEMA DIAN (COLOMBIA) - TIPOS DE FACTURACIÓN, NÓMINA Y RUT
// ============================================================================

export type DianTaxResponsibilityCode =
  | 'O-13' // Gran Contribuyente
  | 'O-15' // Autorretenedor
  | 'O-23' // Agente de retención IVA
  | 'O-47' // Régimen Simple de Tributación (RST)
  | 'R-99-PN'; // No responsable de IVA (Persona Natural)

export interface DianTaxResponsibility {
  code: DianTaxResponsibilityCode | string;
  name: string;
  description: string;
}

export interface DianEconomicActivity {
  code: string; // Código CIIU (ej. 3312, 7112, 4659)
  description: string;
  type: 'principal' | 'secundaria';
}

export interface DianRutData {
  nit: string;
  dv: string;
  tipoPersona?: 'juridica' | 'natural';
  tipoContribuyente?: string;
  razonSocial: string;
  primerNombre?: string;
  otrosNombres?: string;
  primerApellido?: string;
  segundoApellido?: string;
  nombreComercial?: string;
  direccion: string;
  departamento: string;
  departamentoCodeDANE?: string;
  municipio: string;
  municipioCodeDANE?: string;
  correoFacturacionElectronica?: string;
  emailFacturacion?: string;
  telefono: string;
  actividadPrincipal?: DianEconomicActivity;
  actividadEconomicaPrincipal?: string;
  actividadesSecundarias?: DianEconomicActivity[];
  responsabilidades: DianTaxResponsibility[];
  regimenTributario?: 'ordinario' | 'simple' | 'no_responsable_iva';
  tarifaReteICA?: number; // Ej. 0.007 (7 por mil)
  requiereDocumentoSoporte?: boolean;
  verificadoDian?: boolean;
  fechaVerificacion?: string;
  isObligadoFacturar?: boolean;
  isSimpleRegime?: boolean;
  isAutoretenedor?: boolean;
  isGranContribuyente?: boolean;
}

export interface DianElectronicInvoice {
  id: string;
  prefix: string; // ej. FE, FEV
  number: string;
  cufe: string; // Código Único de Factura Electrónica
  qrCodeUrl: string;
  issueDate: string;
  issueTime: string;
  issuerNit: string;
  customerNit: string;
  customerName: string;
  subtotal: number;
  taxAmount: number;
  total: number;
  dianStatus: 'aprobado' | 'rechazado' | 'en_proceso' | 'contingencia';
  dianMessage: string;
  xmlSignedUrl?: string;
  pdfRepresentationUrl?: string;
  radianEvents?: {
    acuseRecibo?: { registered: boolean; date?: string; cude?: string };
    reciboBienesServicios?: { registered: boolean; date?: string; cude?: string };
    aceptacionExpresa?: { registered: boolean; date?: string; cude?: string };
  };
}

export interface DianSupportDocument {
  id: string;
  prefix: string; // ej. DS, DSE
  consecutive: number;
  cuds: string; // Código Único de Documento Soporte
  issueDate: string;
  vendorNit: string;
  vendorDV: string;
  vendorName: string;
  vendorCity: string;
  vendorDaneCode: string;
  description: string;
  subtotal: number;
  reteFuenteRate: number; // Ej: 0.025 o 0.04
  reteFuenteAmount: number;
  reteIcaRate: number; // Ej: 0.007
  reteIcaAmount: number;
  netPayable: number;
  conceptType: 'servicio_tecnico' | 'mano_de_obra_obra' | 'repuestos_menores' | 'honorarios';
  dianStatus: 'emitido' | 'ajustado' | 'anulado';
  dianValidationCode?: string;
}

export interface DianPayrollDocument {
  id: string;
  prefix: string; // ej. NE
  consecutive: number;
  cune: string; // Código Único de Nómina Electrónica
  periodStart: string;
  periodEnd: string;
  settlementDate: string;
  employeeId: string;
  employeeName: string;
  employeeDocument: string;
  basicSalary: number;
  workedDays: number;
  transportAllowance: number;
  overtimeAmount: number; // Horas extras y recargos
  totalAccrued: number; // Total devengado
  healthDeduction: number; // 4%
  pensionDeduction: number; // 4%
  withholdingTax: number;
  totalDeductions: number; // Total deducciones
  netPaid: number;
  dianStatus: 'transmitido' | 'pendiente' | 'rechazado';
}

export * from './InventorySchema';

export interface SstInspectionRecord {
  id: string;
  code: string;
  date: string;
  projectId: string;
  projectCode: string;
  projectName: string;
  itemCode?: string;
  technicianId: string;
  technicianName: string;
  inspectorName: string;
  windSpeedKmh: number;
  checks: {
    arnes: boolean;
    eslinga: boolean;
    casco: boolean;
    lineaVida: boolean;
    radio: boolean;
    clima: boolean;
  };
  verdict: 'aprobado' | 'rechazado';
  observations?: string;
  createdAt: string;
}

// ============================================================================
// SPRINT 1.1: CONTRATOS FORMALES, PÓLIZAS, OTROSÍES, CONSORCIOS Y CUPO RUP
// ============================================================================
export type ContractModality =
  | 'global'
  | 'precios_unitarios'
  | 'administracion_delegada'
  | 'bolsa_horas'
  | 'sla_mantenimiento';

export type ContractPolicyType =
  | 'seriedad'
  | 'buen_manejo_anticipo'
  | 'cumplimiento'
  | 'salarios_prestaciones'
  | 'estabilidad_obra'
  | 'calidad_servicio'
  | 'rce';

export interface ContractPolicy {
  id: string;
  contractId: string;
  projectId?: string;
  policyType: ContractPolicyType;
  policyNumber: string;
  insurerName: string;
  insuredAmountCOP: number;
  startDate: string;
  expiryDate: string;
  status: 'vigente' | 'por_vencer' | 'vencida' | 'requiere_ampliacion';
  requiresExpansionReason?: string;
  calendarEventId?: string;
  notes?: string;
}

export interface ContractAddendum {
  id: string;
  contractId: string;
  code: string;
  title: string;
  type: 'valor' | 'plazo' | 'ambos' | 'alcance';
  valueDeltaCOP: number;
  newEndDate?: string;
  approvedAt: string;
  approvedBy: string;
  notes?: string;
}

export interface ConsortiumMember {
  partnerName: string;
  nit: string;
  participationPct: number;
  role: 'lider' | 'miembro';
}

export interface Contract {
  id: string;
  contractNumber: string;
  title: string;
  modality: ContractModality;
  clientId?: string;
  clientName: string;
  clientNit?: string;
  projectId?: string;
  projectCode?: string;
  opportunityId?: string;
  currency: 'COP' | 'USD';
  contractValueCOP: number;
  advancePercentage: number;
  retentionPercentage: number;
  penaltyClausePct?: number;
  startDate: string;
  endDate: string;
  status: 'borrador' | 'activo' | 'suspendido' | 'liquidado';
  isConsortium: boolean;
  consortiumName?: string;
  consortiumNit?: string;
  consortiumMembers?: ConsortiumMember[];
  intecknoParticipationPct?: number;
  policies: ContractPolicy[];
  addendums: ContractAddendum[];
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RupProfile {
  id: 'rup_profile';
  rupNumber: string;
  rupRenewalDate: string;
  kMaxContractingCOP: number;
  unspscCodes: string[];
  updatedAt?: string;
  updatedBy?: string;
}

export interface TenderAddendumLog {
  id: string;
  opportunityId: string;
  type: 'adenda' | 'qa_aclaracion';
  code: string;
  date: string;
  title: string;
  summary: string;
  impactOnPriceOrDeadline?: string;
  createdBy: string;
}




// --- SPRINT 1.2: MOTOR APU/AIU, VERSIONES CONGELADAS, STAGE GATES & GO/NO-GO ---

export type ApuResourceType = 'mano_obra' | 'material' | 'equipo' | 'subcontrato';

export interface ApuResourceLine {
  id: string;
  type: ApuResourceType;
  description: string;
  unit: string;
  performance: number; // Rendimiento por unidad de ítem (ej. h/m, und/m)
  unitRate: number; // Tarifa o costo unitario base
  prestacionalFactor?: number; // Factor prestacional real (ej. 1.52 para Colombia)
  wastePct?: number; // % desperdicio (materiales)
  subtotal: number;
}

export interface ApuItem {
  id: string;
  code: string;
  description: string;
  unit: string;
  quantity: number;
  resources: ApuResourceLine[];
  unitDirectCost: number;
  totalDirectCost: number;
}

export interface ApuChapter {
  id: string;
  code: string;
  name: string;
  items: ApuItem[];
  chapterDirectCost: number;
}

export interface AiuConfig {
  adminPct: number; // % Administración
  unforeseenPct: number; // % Imprevistos
  profitPct: number; // % Utilidad
}

export interface FrozenQuotationVersion {
  id: string;
  versionNumber: number;
  frozenAt: string;
  frozenBy: string;
  costBudgetBaseline: number;
  contractPrice: number;
  aiu: AiuConfig;
  chaptersSnapshot: ApuChapter[];
  notes?: string;
}

export interface ApuBudget {
  id: string;
  opportunityId: string;
  currency: 'COP' | 'USD' | 'EUR';
  chapters: ApuChapter[];
  aiu: AiuConfig;
  directCostTotal: number;
  indirectCostTotal: number;
  costBudgetBaseline: number; // Costo Base Meta (sin utilidad)
  contractPrice: number; // Precio de Venta Contractual (con AIU)
  frozenVersions: FrozenQuotationVersion[];
  updatedAt: string;
}

export interface StageGateCheck {
  stage: string;
  gateName: string;
  passed: boolean;
  checkedBy?: string;
  checkedAt?: string;
  notes?: string;
}

export interface GoNoGoCriterion {
  id: string;
  label: string;
  weight: number; // 0..100
  score: number; // 1..5
}

export interface GoNoGoAssessment {
  criteria: GoNoGoCriterion[];
  totalScore: number; // 0..100
  threshold: number; // ej. 70
  decision: 'GO' | 'NO_GO' | 'PENDIENTE';
  evaluatedAt: string;
  evaluatedBy: string;
}

// --- SPRINT 1.3: CONTROL 3 VÍAS, BITÁCORA DIGITAL, ACTAS, SUBCONTRATISTAS & WBS BASELINES ---

export interface SiteLogEntry {
  id: string;
  projectId: string;
  date: string;
  author: string;
  weatherCondition: 'Despejado' | 'Lluvia' | 'Viento Fuerte' | 'Tormenta Eléctrica';
  windSpeedKmh: number;
  isStandbyClaim: boolean; // Automático si windSpeedKmh > 40 o Lluvia/Tormenta Eléctrica
  standbyHours?: number;
  gpsCoords?: string;
  photoUrl?: string;
  interventoriaSigned: boolean;
  interventoriaName?: string;
  interventoriaSignedAt?: string;
  notes: string;
}

export interface ProgressCertificate {
  id: string;
  projectId: string;
  number: string; // ACTA-001
  periodStart: string;
  periodEnd: string;
  grossAmount: number;
  advanceAmortization: number;
  retentionAmount: number;
  netToBill: number;
  status: 'borrador' | 'en_revision' | 'aprobada' | 'facturada' | 'rechazada';
  createdAt: string;
  billingDeadline48h: string;
  invoiceNumber?: string;
  attachmentUrl?: string;
}

export interface SubcontractorCut {
  id: string;
  cutNumber: string;
  date: string;
  grossAmount: number;
  advanceAmortized: number;
  retentionAmount: number;
  netPayable: number;
  status: 'pendiente' | 'pagado' | 'bloqueado_pila';
}

export interface SubcontractorRecord {
  id: string;
  projectId: string;
  supplierId?: string;
  name: string;
  nit: string;
  contractAmount: number;
  advancePaid: number;
  retentionPct: number;
  pilaValidUntil: string; // YYYY-MM-DD
  arlValidUntil?: string;
  heightsCertValidUntil?: string;
  cuts: SubcontractorCut[];
}

export interface WbsBaseline {
  id: string;
  name: string;
  frozenAt: string;
  frozenBy: string;
  tasksCount: number;
  totalPlannedHours: number;
  totalBudgetCOP?: number;
  tasksSnapshot?: Array<{
    id: string;
    name: string;
    estimatedHours?: number;
    startDate?: string;
    endDate?: string;
  }>;
}

// --- SPRINT 1.4: MULTI-BODEGA, TRASLADOS, IMPORTACIONES LANDED COST & COMPUERTA QC ---

export type WarehouseType = 'Central' | 'Taller' | 'Proyecto/Obra' | 'Móvil/Camioneta' | 'Cuarentena' | 'RESPEL';

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  type: WarehouseType;
  location: string;
  active: boolean;
}

export interface StockBalance {
  id: string;
  warehouseId: string;
  sku: string;
  productName: string;
  quantity: number;
  reservedQty: number;
  unitCost: number;
}

export type WarehouseTransferStatus = 'solicitado' | 'en_transito' | 'recibido';

export interface WarehouseTransfer {
  id: string;
  transferNumber: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  sku: string;
  productName: string;
  quantity: number;
  status: WarehouseTransferStatus;
  requestedBy: string;
  createdAt: string;
}

export interface OemImportShipment {
  id: string;
  blOrAwb: string;
  supplierName: string;
  sku: string;
  quantity: number;
  fobTotalUSD: number;
  intlFreightUSD: number;
  insuranceUSD?: number;
  customsTariffCOP: number;
  importVatCOP?: number;
  customsBrokerCOP?: number;
  localFreightCOP: number;
  hsCode?: string;
  trm: number;
  totalLandedCostCOP: number;
  unitLandedCostCOP: number;
  weightedAvgCostCOP?: number;
  createdAt: string;
}

export interface QcQuarantineRecord {
  id: string;
  sku: string;
  productName: string;
  quantity: number;
  cert31OrCalibrationRef: string;
  released: boolean;
  releasedAt?: string;
}

export interface SupplierEvaluation {
  id: string;
  supplierName: string;
  otifPct: number; // On-Time In-Full %
  qualityScore: number; // 1..5
  evaluatedAt: string;
}

export * from './hrPayroll';
