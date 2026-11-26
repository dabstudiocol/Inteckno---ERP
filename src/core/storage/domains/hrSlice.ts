import { getStoredTRM } from '../../services/trmService';
import { getProjectTaxRate } from '../../services/taxService';
import { getLaborRates } from '../../services/moduleConfigService';
import { reconcileProjectAnalyticalCosts, applyProjectCostEntry } from '../../services/projectFinancialEngine';
import { calculateStockReceipt, detectPrecisionEquipmentForCalib } from '../../services/procurementOperationsService';
import { checkMetrologyDispatchBlock, calculateRemissionReturn, calculateRestockedProducts } from '../../services/remissionOperationsService';
import { BusinessRulesEngine } from '../../rules/businessRules';
import { domainEventBus } from '../../events/eventBus';
import { playNotificationSound } from '../../../utils/sound';
import {
  syncProductChangeToExcelOnline,
  appendDispatchToExcelSalidas,
  appendReturnToExcelEntradas,
} from '../../services/m365Sync';
import { createSystemBackup } from '../../services/backupService';
import { undoRedoService } from '../../services/undoRedoService';
import {
  GRANULAR_COLLECTIONS,
  deleteGranularDoc,
  getNextAtomicConsecutive,
  upsertGranularDoc,
} from '../../services/granularRepositories';
import {
  syncModuleToCloud,
  syncInventoryToCloud,
  syncUserToCloud,
  deleteUserFromCloud,
  markEntityAsDeletedPermanent,
  unmarkEntityAsDeletedPermanent,
  isEntityDeletedPermanent,
} from '../../services/firestoreSyncService';
import { reportSyncError } from '../../services/syncErrorReporter';
import type { ErpSliceDeps } from '../erpStoreTypes';
import {
  resolveUserRoleFromTitle,
  ensureJobPositionForRole,
  buildUserFromEmployee,
  buildInitialEmployeesFromUsers,
} from './hrSliceHelpers';
import { createHrPayrollActions } from './hrPayrollActions';
import type {
  User,
  EmployeeRecord,
  PayrollNovelty,
  SstInspectionRecord,
  JobPosition,
  JobApplicationCandidate,
} from '../../../types';

export {
  resolveUserRoleFromTitle,
  ensureJobPositionForRole,
  buildUserFromEmployee,
  buildInitialEmployeesFromUsers,
};











export function createHrActions(deps: ErpSliceDeps) {
  const deleteEmployee =
    (id: string) => {
      let targetEmp: EmployeeRecord | undefined;
      let targetUser: User | undefined;

      deps.setState((prev) => {
        targetEmp = prev.employees.find((e) => e.id === id);
        targetUser = prev.users.find(
          (u) =>
            u.id === id ||
            u.id === targetEmp?.userId ||
            u.employeeId === id ||
            (targetEmp && u.email && targetEmp.email && u.email.toLowerCase() === targetEmp.email.toLowerCase()) ||
            (targetEmp && u.nationalId && targetEmp.documentId && u.nationalId === targetEmp.documentId)
        );

        const idsToMark = [
          id,
          targetEmp?.userId,
          targetEmp?.employeeId,
          targetEmp?.documentId,
          targetEmp?.email,
          targetUser?.id,
          targetUser?.employeeId,
          targetUser?.email,
          targetUser?.nationalId,
        ].filter(Boolean) as string[];

        markEntityAsDeletedPermanent(idsToMark);

        const nextEmployees = prev.employees.filter((e) => e.id !== id && e.userId !== targetUser?.id);
        const nextUsers = prev.users.filter(
          (u) =>
            u.id !== id &&
            u.id !== targetEmp?.userId &&
            u.employeeId !== id &&
            (!targetUser || u.id !== targetUser.id)
        );

        if (targetUser) {
          deleteUserFromCloud(targetUser.id, targetUser.email).catch((err) => reportSyncError('hrSlice', err));
        }
        deleteGranularDoc(GRANULAR_COLLECTIONS.employees, id).catch((err) => reportSyncError('hrSlice', err));

        syncModuleToCloud('hr', {
          employees: nextEmployees,
          novelties: prev.novelties || [],
          sstInspections: prev.sstInspections || [],
          jobPositions: prev.jobPositions || [],
          candidates: prev.candidates || [],
        }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));

        return {
          ...prev,
          employees: nextEmployees,
          users: nextUsers,
        };
      });
      deps.notify('info', 'Empleado Eliminado', 'El registro de talento humano y su usuario TI han sido retirados.');
  };

  // ============================================================================
  // INTERFAZ 1: CRM Oportunidad Ganada -> Proyecto STC Automático
  // ============================================================================

  const updateEmployee = (id: string, data: Partial<EmployeeRecord>) => {
    deps.setState((prev) => {
      const targetEmp = prev.employees.find((e) => e.id === id);
      const nextEmployees = prev.employees.map((e) => (e.id === id ? { ...e, ...data } : e));

      // Sincronización bidireccional 1:1 con Usuarios del ERP (Certificaciones HSEQ, Cargo, Departamento y Alturas)
      let syncedUser: User | null = null;
      const nextUsers = prev.users.map((u) => {
        const isMatch =
          u.id === id ||
          u.employeeId === id ||
          (targetEmp?.userId && u.id === targetEmp.userId) ||
          (targetEmp?.name && u.name.toLowerCase() === targetEmp.name.toLowerCase());
        if (!isMatch) return u;

        const updatedUser: User = {
          ...u,
          name: data.name || u.name,
          roleLabel: data.role || u.roleLabel,
          department: data.department || u.department,
          nationalId: data.documentId || u.nationalId,
          bloodType: (data as any).bloodType || u.bloodType,
          emergencyContactPhone: data.emergencyPhone || u.emergencyContactPhone,
          hseqExpiresAt: data.heightCertExpiry || u.hseqExpiresAt,
          hseqStatus:
            data.heightCertStatus === 'vigente'
              ? 'valid'
              : data.heightCertStatus === 'vencido'
              ? 'expired'
              : u.hseqStatus,
          canWorkHeights:
            data.heightCertStatus !== undefined ? data.heightCertStatus === 'vigente' : u.canWorkHeights,
          competencies: data.competencyIds || (data as any).competencies || u.competencies,
        };
        syncedUser = updatedUser;
        return updatedUser;
      });

      if (syncedUser) {
        syncUserToCloud(syncedUser).catch((err) => reportSyncError('hrSlice', err));
      }

      // Autocompletar tareas de vinculación/alturas si se actualizó certificación vigente o examen médico
      const hasSstUpdate =
        data.heightCertStatus === 'vigente' ||
        Boolean((data as any).heightsCourseExpiry) ||
        Boolean((data as any).medicalExamExpiry);
      const nextTodos = hasSstUpdate
        ? (prev.todos || []).map((t) => {
            const isOwner =
              t.assignedToUserId === id ||
              (syncedUser && t.assignedToUserId === syncedUser.id) ||
              (targetEmp && t.assignedToName === targetEmp.name);
            const titleLower = (t.title || '').toLowerCase();
            if (!t.completed && isOwner && (titleLower.includes('vinculación') || titleLower.includes('alturas'))) {
              return { ...t, completed: true, status: 'completada' as const };
            }
            return t;
          })
        : prev.todos;

      syncModuleToCloud('hr', {
        employees: nextEmployees,
        novelties: prev.novelties || [],
        sstInspections: prev.sstInspections || [],
        jobPositions: prev.jobPositions || [],
        candidates: prev.candidates || [],
      }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));
      return {
        ...prev,
        employees: nextEmployees,
        users: nextUsers,
        todos: nextTodos,
      };
    });
    deps.notify('success', 'Empleado Actualizado', 'Registro de talento humano, usuarios y SST sincronizados.');
  };

  const createEmployee =
    (empData: Omit<EmployeeRecord, 'id'>) => {
      const newEmpId = `EMP-${Date.now()}`;
      let createdUser: User | null = null;

      deps.setState((prev) => {
        // 1. Asegurar ficha técnica de cargo oficial en jobPositions (8 Pilares)
        const { jobPosition, updatedPositions } = ensureJobPositionForRole(
          empData.role || empData.position || 'Especialista Técnico STC',
          empData.department,
          empData.baseSalaryCOP,
          prev.jobPositions
        );

        const newEmp: EmployeeRecord = {
          ...empData,
          id: newEmpId,
          employeeId: newEmpId,
          userId: newEmpId,
          jobPositionId: jobPosition.id,
        };

        // 2. Crear y sincronizar el usuario TI correspondiente
        const newUser = buildUserFromEmployee(newEmp, jobPosition);
        createdUser = newUser;

        const nextEmployees = [newEmp, ...prev.employees];
        const nextUsers = [...prev.users.filter((u) => u.id !== newUser.id && u.email !== newUser.email), newUser];

        syncModuleToCloud('hr', {
          employees: nextEmployees,
          novelties: prev.novelties || [],
          sstInspections: prev.sstInspections || [],
          jobPositions: updatedPositions,
          candidates: prev.candidates || [],
        }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));

        return {
          ...prev,
          employees: nextEmployees,
          users: nextUsers,
          jobPositions: updatedPositions,
        };
      });

      if (createdUser) {
        syncUserToCloud(createdUser).catch((err) => reportSyncError('hrSlice', err));
      }

      deps.notify('success', 'Empleado y Usuario TI Registrados', `${empData.name} vinculado en Talento Humano, Consola TI y Gestión de Cargos.`);
  };

  const seedEmployeesFromUsers = () => {
    deps.setState((prev) => {
      if (!prev.users || prev.users.length === 0) {
        return prev;
      }
      const initialFromUsers = buildInitialEmployeesFromUsers(prev.users);
      syncModuleToCloud('hr', {
        employees: initialFromUsers,
        novelties: prev.novelties || [],
        sstInspections: prev.sstInspections || [],
        jobPositions: prev.jobPositions || [],
        candidates: prev.candidates || [],
      }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));
      return {
        ...prev,
        employees: initialFromUsers,
      };
    });
    deps.notify('success', 'Directorio de Personal Sincronizado', 'Se actualizaron fichas técnicas desde usuarios reales registrados.');
  };


  const requestPayrollNovelty =
    (noveltyData: Omit<PayrollNovelty, 'id' | 'status' | 'requestedAt'>): { success: boolean; id?: string } => {
      const newNovelty: PayrollNovelty = {
        ...noveltyData,
        id: `NOV-${Date.now()}`,
        status: 'solicitada',
        requestedAt: new Date().toISOString(),
      };

      deps.setState((prev) => {
        const updatedNovelties = [newNovelty, ...(prev.novelties || [])];
        syncModuleToCloud('hr', {
          employees: prev.employees,
          novelties: updatedNovelties,
        }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));
        return {
          ...prev,
          novelties: updatedNovelties,
        };
      });

      deps.notify('success', 'Novedad Registrada', `Solicitud de ${newNovelty.type} radicada para ${newNovelty.employeeName}.`);
      return { success: true, id: newNovelty.id };
  };

  const approvePayrollNovelty =
    (id: string, approverName: string) => {
      let targetNovelty: PayrollNovelty | undefined;
      deps.setState((prev) => {
        const list = prev.novelties || [];
        targetNovelty = list.find((n) => n.id === id);
        if (!targetNovelty) return prev;

        const updatedNovelties = list.map((n) =>
          n.id === id
            ? {
                ...n,
                status: 'aprobada' as const,
                approvedAt: new Date().toISOString(),
                approvedBy: approverName,
              }
            : n
        );

        let updatedEmployees = prev.employees;
        if (targetNovelty.type === 'vacaciones' && targetNovelty.employeeId) {
          const daysToDeduct = Number(targetNovelty.daysCount) || 0;
          updatedEmployees = prev.employees.map((emp) =>
            emp.id === targetNovelty?.employeeId
              ? {
                  ...emp,
                  vacationDaysAvailable: Math.max(0, (emp.vacationDaysAvailable || 0) - daysToDeduct),
                }
              : emp
          );
        }

        syncModuleToCloud('hr', {
          employees: updatedEmployees,
          novelties: updatedNovelties,
        }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));

        return {
          ...prev,
          novelties: updatedNovelties,
          employees: updatedEmployees,
        };
      });

      if (targetNovelty) {
        deps.notify('success', 'Novedad Aprobada', `Se aprobó la novedad de ${(targetNovelty as any).type} para ${(targetNovelty as any).employeeName}.`);
      }
  };

  const rejectPayrollNovelty =
    (id: string, approverName: string, reason?: string) => {
      deps.setState((prev) => {
        const updatedNovelties = (prev.novelties || []).map((n) =>
          n.id === id
            ? {
                ...n,
                status: 'rechazada' as const,
                approvedAt: new Date().toISOString(),
                approvedBy: approverName,
                notes: reason || n.notes,
              }
            : n
        );
        syncModuleToCloud('hr', {
          employees: prev.employees,
          novelties: updatedNovelties,
        }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));
        return {
          ...prev,
          novelties: updatedNovelties,
        };
      });
      deps.notify('info', 'Novedad Rechazada', 'La solicitud ha sido rechazada.');
  };

  const deletePayrollNovelty =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      deleteGranularDoc(GRANULAR_COLLECTIONS.novelties, id).catch((err) => reportSyncError('hrSlice', err));
      deps.setState((prev) => {
        const updatedNovelties = (prev.novelties || []).filter((n) => n.id !== id);
        syncModuleToCloud('hr', {
          employees: prev.employees,
          novelties: updatedNovelties,
        }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));
        return {
          ...prev,
          novelties: updatedNovelties,
        };
      });
      deps.notify('info', 'Novedad Eliminada', 'El registro de novedad fue retirado.');
  };

  // OPERACIONES AVANZADAS: WORK ORDERS, MANUFACTURA Y BANCO DE PRUEBAS
  // BAJAS DE INVENTARIO (KARDEX & GERENCIA)

  const createSstInspection = (insp: Omit<SstInspectionRecord, 'id' | 'createdAt'>): SstInspectionRecord => {
    const newInsp: SstInspectionRecord = {
      ...insp,
      id: `SST-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      createdAt: new Date().toISOString(),
    };
    deps.setState((prev) => ({
      ...prev,
      sstInspections: [newInsp, ...prev.sstInspections],
    }));
    return newInsp;
  };

  const deleteSstInspection = (id: string) => {
    markEntityAsDeletedPermanent([id]);
    deleteGranularDoc(GRANULAR_COLLECTIONS.sstInspections, id).catch((err) => reportSyncError('hrSlice', err));
    deps.setState((prev) => ({
      ...prev,
      sstInspections: prev.sstInspections.filter((i) => i.id !== id),
    }));
  };

  const saveJobPosition = (pos: JobPosition) => {
    deps.setState((prev) => {
      const exists = prev.jobPositions.some((p) => p.id === pos.id || p.code === pos.code);
      const updated = exists
        ? prev.jobPositions.map((p) => (p.id === pos.id || p.code === pos.code ? pos : p))
        : [...prev.jobPositions, pos];
      return {
        ...prev,
        jobPositions: updated,
      };
    });
  };

  const deleteJobPosition = (id: string) => {
    markEntityAsDeletedPermanent([id]);
    deleteGranularDoc(GRANULAR_COLLECTIONS.jobPositions, id).catch((err) => reportSyncError('hrSlice', err));
    deps.setState((prev) => ({
      ...prev,
      jobPositions: prev.jobPositions.filter((p) => p.id !== id),
    }));
  };

  const saveCandidate = (cand: JobApplicationCandidate) => {
    deps.setState((prev) => {
      const exists = prev.candidates.some((c) => c.id === cand.id);
      const updated = exists
        ? prev.candidates.map((c) => (c.id === cand.id ? cand : c))
        : [cand, ...prev.candidates];
      return {
        ...prev,
        candidates: updated,
      };
    });
  };

  const deleteCandidate = (id: string) => {
    deleteGranularDoc(GRANULAR_COLLECTIONS.candidates, id).catch((err) => reportSyncError('hrSlice', err));
    deps.setState((prev) => ({
      ...prev,
      candidates: prev.candidates.filter((c) => c.id !== id),
    }));
  };

  const updateCandidateStage = (id: string, stage: JobApplicationCandidate['stage']) => {
    deps.setState((prev) => ({
      ...prev,
      candidates: prev.candidates.map((c) =>
        c.id === id ? { ...c, stage } : c
      ),
    }));
  };

  const payrollActions = createHrPayrollActions(deps);

  return { deleteEmployee, updateEmployee, createEmployee, seedEmployeesFromUsers, requestPayrollNovelty, approvePayrollNovelty, rejectPayrollNovelty, deletePayrollNovelty, createSstInspection, deleteSstInspection, saveJobPosition, deleteJobPosition, saveCandidate, deleteCandidate, updateCandidateStage, ...payrollActions };
}
