/**
 * Helpers puros de normalización, mapeo y estado inicial limpio para Talento Humano (hrSlice)
 * Extraído en Fase 9A (F9A-3) para mantener hrSlice.ts < 600 líneas y eliminar datos mock.
 */

import {
  GRANULAR_COLLECTIONS,
  upsertGranularDoc,
} from '../../services/granularRepositories';
import { unmarkEntityAsDeletedPermanent } from '../../services/firestoreSyncService';
import { reportSyncError } from '../../services/syncErrorReporter';
import { INITIAL_JOB_POSITIONS } from '../../config/jobPositionsCatalog';
import type {
  EmployeeRecord,
  JobPosition,
  User,
} from '../../../types';

export function sanitizeHrPayload<T>(payload: T): T {
  return JSON.parse(JSON.stringify(payload)) as T;
}

export function resolveUserRoleFromTitle(title: string): User['role'] {
  const t = (title || '').toLowerCase();
  if (t.includes('sistemas') || t.includes('ti') || t.includes('cloud')) return 'admin_sistemas';
  if (t.includes('gerente general') || t.includes('director general')) return 'gerente_general';
  if (t.includes('gerente administrativa') || t.includes('financier')) return 'gerente_administrativa';
  if (t.includes('lider') && (t.includes('proyecto') || t.includes('tecnico') || t.includes('técnico'))) return 'lider_proyectos';
  if (t.includes('lider') && (t.includes('ingenier') || t.includes('mecanic') || t.includes('mecánic'))) return 'lider_ingenieria';
  if (t.includes('sst') || t.includes('hseq') || t.includes('seguridad')) return 'hseq';
  if (t.includes('talento') || t.includes('rrhh') || t.includes('humano')) return 'coord_talento_humano';
  if (t.includes('compra') || t.includes('logistica') || t.includes('logística') || t.includes('almacen') || t.includes('almacén')) return 'coord_compras';
  if (t.includes('comercial') || t.includes('negocio') || t.includes('licitacion')) return 'coord_comercial';
  if (t.includes('administrativ') || t.includes('contable')) return 'auxiliar_administrativo';
  if (t.includes('ingenier') || t.includes('residente')) return 'ingeniero_proyectos';
  return 'tecnico_stc';
}

export function ensureJobPositionForRole(
  roleTitle: string,
  department?: string,
  baseSalaryCOP?: number,
  currentPositions: JobPosition[] = []
): { jobPosition: JobPosition; updatedPositions: JobPosition[]; wasCreated: boolean } {
  const cleanTitle = (roleTitle || 'Especialista Técnico STC').trim();
  const cleanDept = (department || 'Ingeniería y Proyectos').trim();
  const titleLower = cleanTitle.toLowerCase();

  const existing = currentPositions.find(
    (p) =>
      p.title?.trim().toLowerCase() === titleLower ||
      p.code?.trim().toLowerCase() === titleLower ||
      p.id?.trim().toLowerCase() === titleLower
  );

  if (existing) {
    if (baseSalaryCOP && baseSalaryCOP > 0 && (!existing.salaryRange || typeof existing.salaryRange !== 'object' || !existing.salaryRange.min)) {
      const enriched: JobPosition = {
        ...existing,
        department: existing.department || cleanDept,
        salaryRange: {
          min: baseSalaryCOP,
          max: Math.round(baseSalaryCOP * 1.25),
          currency: 'COP',
          isConfidential: true,
        },
      };
      return {
        jobPosition: enriched,
        updatedPositions: currentPositions.map((p) => (p.id === existing.id ? enriched : p)),
        wasCreated: false,
      };
    }
    return { jobPosition: existing, updatedPositions: currentPositions, wasCreated: false };
  }

  const matchedTemplate = INITIAL_JOB_POSITIONS.find(
    (t) =>
      t.title.toLowerCase() === titleLower ||
      titleLower.includes(t.title.toLowerCase()) ||
      t.title.toLowerCase().includes(titleLower) ||
      (titleLower.includes('ingeniero residente') && t.title.toLowerCase().includes('ingeniero'))
  );

  const initials = cleanTitle
    .split(/[\s\(\)\/\-]+/)
    .filter((w) => w.length > 1 && !['de', 'en', 'el', 'la', 'los', 'las', 'y', 'del', 'para'].includes(w.toLowerCase()))
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 4) || 'STC';

  const generatedCode = `ITK-CAR-${initials}`;
  const generatedId = `POS-${cleanTitle.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 22)}`;
  const minSal = baseSalaryCOP && baseSalaryCOP > 0
    ? baseSalaryCOP
    : typeof matchedTemplate?.salaryRange === 'object' && matchedTemplate.salaryRange
    ? matchedTemplate.salaryRange.min
    : 0;
  const maxSal = baseSalaryCOP && baseSalaryCOP > 0
    ? Math.round(baseSalaryCOP * 1.25)
    : typeof matchedTemplate?.salaryRange === 'object' && matchedTemplate.salaryRange
    ? matchedTemplate.salaryRange.max
    : 0;

  const newPos: JobPosition = {
    id: generatedId,
    code: generatedCode,
    title: cleanTitle,
    department: cleanDept || matchedTemplate?.department || 'Ingeniería y Proyectos',
    purpose:
      matchedTemplate?.purpose ||
      `Planificar, ejecutar y supervisar las actividades técnicas y operativas del cargo ${cleanTitle} en ${cleanDept}.`,
    responsibilities: matchedTemplate?.responsibilities || [
      `Ejecutar y liderar las labores asignadas al rol de ${cleanTitle}.`,
      'Cumplir estrictamente los protocolos de seguridad en alturas (Res. 4272) y lineamientos HSEQ.',
    ],
    academicRequirements: matchedTemplate?.academicRequirements || [
      'Formación profesional, tecnológica o técnica certificada afín al área de desempeño.',
    ],
    experienceRequired: matchedTemplate?.experienceRequired || 'Experiencia certificada acorde al perfil del cargo.',
    technicalSkills: matchedTemplate?.technicalSkills || [
      'Normatividad técnica de sistemas de transporte por cable (EN 1709 / EN 12927)',
      'Gestión operativa y trazabilidad en ERP Inteckno',
    ],
    softSkills: matchedTemplate?.softSkills || [
      'Trabajo en equipo y comunicación asertiva en campo',
      'Rigurosidad técnica y compromiso con la seguridad',
    ],
    workConditions: matchedTemplate?.workConditions || [
      'Operación en sede técnica y/o proyectos STC nacionales e internacionales.',
    ],
    salaryRange: {
      min: minSal,
      max: maxSal,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: new Date().toISOString().split('T')[0],
    updatedAt: new Date().toISOString().split('T')[0],
  };

  unmarkEntityAsDeletedPermanent([generatedId, generatedCode]);

  const updatedPositions = [...currentPositions, newPos];
  upsertGranularDoc(
    GRANULAR_COLLECTIONS.jobPositions,
    sanitizeHrPayload({ ...newPos, id: newPos.id || generatedId }),
    'erp_hr'
  ).catch((err) => reportSyncError('hrSlice', err));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('inteckno:job-positions-updated'));
  }

  return { jobPosition: newPos, updatedPositions, wasCreated: true };
}

export function buildUserFromEmployee(
  emp: EmployeeRecord,
  jobPosition?: JobPosition,
  existingUser?: User
): User {
  const cleanName = (emp.name || emp.fullName || existingUser?.name || 'Colaborador Inteckno').trim();
  const initials = cleanName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('') || 'IT';

  const generatedEmail =
    emp.email ||
    existingUser?.email ||
    `${cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.|\.$/g, '')}@inteckno.com`;

  const resolvedRole = existingUser?.role || resolveUserRoleFromTitle(emp.role || emp.position || jobPosition?.title || '');
  const resolvedRoleLabel = emp.role || emp.position || jobPosition?.title || existingUser?.roleLabel || 'Especialista STC';
  const resolvedDept = emp.department || jobPosition?.department || existingUser?.department || 'Ingeniería y Proyectos';
  const isHeightValid = emp.heightCertStatus === 'vigente';
  const isEmpActive = (emp as { status?: string }).status !== 'inactivo';

  return {
    ...(existingUser || {}),
    id: existingUser?.id || emp.userId || emp.id,
    employeeId: emp.employeeId || emp.id,
    name: cleanName,
    email: generatedEmail,
    role: resolvedRole,
    roleLabel: resolvedRoleLabel,
    position: resolvedRoleLabel,
    department: resolvedDept,
    avatar: existingUser?.avatar || initials,
    avatarColor: existingUser?.avatarColor || '#00668F',
    isActive: isEmpActive ? (existingUser?.isActive ?? true) : false,
    accountStatus: isEmpActive ? (existingUser?.accountStatus || 'activa') : 'suspendida',
    nationalId: emp.documentId || existingUser?.nationalId || '',
    phone: emp.phone || emp.emergencyPhone || existingUser?.phone || '',
    city: emp.city || existingUser?.city || '',
    emergencyContactName: emp.emergencyContact || existingUser?.emergencyContactName || '',
    emergencyContactPhone: emp.emergencyPhone || existingUser?.emergencyContactPhone || '',
    hseqStatus: isHeightValid ? 'valid' : 'expired',
    hseqExpiresAt: emp.heightCertExpiry || existingUser?.hseqExpiresAt || '',
    canWorkHeights: isHeightValid,
    jobPositionId: jobPosition?.id || emp.jobPositionId || existingUser?.jobPositionId,
    jobPosition: jobPosition || existingUser?.jobPosition,
    competencies: emp.competencyIds || existingUser?.competencies || [],
    competencyIds: emp.competencyIds || existingUser?.competencyIds || [],
  };
}

/** Estado inicial limpio desde usuarios reales sin salarios, cédulas ni teléfonos ficticios. */
export function buildInitialEmployeesFromUsers(usersList: User[]): EmployeeRecord[] {
  const todayIso = new Date().toISOString().slice(0, 10);
  return (usersList || []).map((u) => {
    const salaryFromJob =
      u.jobPosition?.salaryRange && typeof u.jobPosition.salaryRange === 'object'
        ? Number(u.jobPosition.salaryRange.min) || 0
        : 0;
    const expiry = u.hseqExpiresAt || '';
    const isExpired = u.hseqStatus === 'expired' || (Boolean(expiry) && expiry < todayIso);
    const empIdCode = u.employeeId || `EMP-${u.id}`;

    return {
      id: u.id,
      employeeId: empIdCode,
      userId: u.id,
      jobPositionId: u.jobPositionId,
      competencyIds: u.competencyIds || [],
      name: u.name,
      fullName: u.name,
      documentId: u.nationalId || '',
      role: u.roleLabel || u.role,
      position: u.roleLabel || u.role,
      department: u.department || 'Operaciones STC',
      hireDate: '',
      baseSalaryCOP: salaryFromJob,
      monthlyBaseSalary: salaryFromJob,
      city: u.city || '',
      email: u.email,
      phone: u.phone || '',
      heightCertExpiry: expiry,
      heightCertStatus: isExpired ? 'vencido' : 'vigente',
      medicalExamExpiry: expiry,
      medicalExamStatus: isExpired ? 'vencido' : 'vigente',
      vacationDaysAvailable: 0,
      emergencyContact: u.emergencyContactName || '',
      emergencyPhone: u.emergencyContactPhone || '',
    };
  });
}
