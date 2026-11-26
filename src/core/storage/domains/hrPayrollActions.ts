/**
 * Acciones de Nómina Electrónica, Liquidación de Contratos y Movilidad Internacional
 * Persistencia granular en Firestore (payroll_runs, contract_settlements, international_assignments).
 */

import {
  GRANULAR_COLLECTIONS,
  upsertGranularDoc,
} from '../../services/granularRepositories';
import { syncModuleToCloud, syncUserToCloud } from '../../services/firestoreSyncService';
import { reportSyncError } from '../../services/syncErrorReporter';
import { sanitizeHrPayload } from './hrSliceHelpers';
import type { ErpSliceDeps } from '../erpStoreTypes';
import type { User } from '../../../types';
import type {
  ContractSettlementRecord,
  InternationalAssignmentRecord,
  PayrollRunRecord,
} from '../../../types/hrPayroll';

export function createHrPayrollActions(deps: ErpSliceDeps) {
  const savePayrollRun = (run: PayrollRunRecord): PayrollRunRecord => {
    const clean = sanitizeHrPayload(run);
    deps.setState((prev) => {
      const current = prev.payrollRuns || [];
      const exists = current.some((r) => r.id === clean.id);
      const next = exists
        ? current.map((r) => (r.id === clean.id ? clean : r))
        : [clean, ...current];
      return { ...prev, payrollRuns: next };
    });
    upsertGranularDoc(
      GRANULAR_COLLECTIONS.payrollRuns,
      clean,
      deps.getState().currentUser?.id || 'erp_hr'
    ).catch((err) => reportSyncError('hrPayrollActions', err));
    deps.notify('success', 'Nómina Guardada', `Liquidación de ${clean.employeeName} (${clean.periodMonth}) registrada.`);
    return clean;
  };

  const approvePayrollRun = (id: string, approverName: string): void => {
    let updatedRecord: PayrollRunRecord | null = null;
    deps.setState((prev) => {
      const next = (prev.payrollRuns || []).map((r) => {
        if (r.id !== id) return r;
        updatedRecord = sanitizeHrPayload({
          ...r,
          status: 'aprobada' as const,
          approvedBy: approverName,
          approvedAt: new Date().toISOString(),
        });
        return updatedRecord;
      });
      return { ...prev, payrollRuns: next };
    });
    if (updatedRecord) {
      upsertGranularDoc(
        GRANULAR_COLLECTIONS.payrollRuns,
        updatedRecord,
        deps.getState().currentUser?.id || 'erp_hr'
      ).catch((err) => reportSyncError('hrPayrollActions', err));
      deps.notify('success', 'Nómina Aprobada', 'La planilla de nómina fue aprobada.');
    }
  };

  const saveContractSettlement = (settlement: ContractSettlementRecord): ContractSettlementRecord => {
    const clean = sanitizeHrPayload(settlement);
    deps.setState((prev) => {
      const current = prev.contractSettlements || [];
      const exists = current.some((s) => s.id === clean.id);
      const next = exists
        ? current.map((s) => (s.id === clean.id ? clean : s))
        : [clean, ...current];
      return { ...prev, contractSettlements: next };
    });
    upsertGranularDoc(
      GRANULAR_COLLECTIONS.contractSettlements,
      clean,
      deps.getState().currentUser?.id || 'erp_hr'
    ).catch((err) => reportSyncError('hrPayrollActions', err));
    deps.notify('success', 'Liquidación Guardada', `Liquidación contractual de ${clean.employeeName} guardada.`);
    return clean;
  };

  const approveContractSettlement = (id: string, approverName: string): void => {
    let updatedRecord: ContractSettlementRecord | null = null;
    deps.setState((prev) => {
      const next = (prev.contractSettlements || []).map((s) => {
        if (s.id !== id) return s;
        updatedRecord = sanitizeHrPayload({
          ...s,
          status: 'aprobada' as const,
          approvedBy: approverName,
          approvedAt: new Date().toISOString(),
        });
        return updatedRecord;
      });
      return { ...prev, contractSettlements: next };
    });
    if (updatedRecord) {
      upsertGranularDoc(
        GRANULAR_COLLECTIONS.contractSettlements,
        updatedRecord,
        deps.getState().currentUser?.id || 'erp_hr'
      ).catch((err) => reportSyncError('hrPayrollActions', err));
      deps.notify('success', 'Liquidación Aprobada', 'La liquidación contractual fue aprobada.');
    }
  };

  const saveInternationalAssignment = (
    assignment: InternationalAssignmentRecord
  ): InternationalAssignmentRecord => {
    const clean = sanitizeHrPayload(assignment);
    deps.setState((prev) => {
      const current = prev.internationalAssignments || [];
      const exists = current.some((a) => a.id === clean.id);
      const next = exists
        ? current.map((a) => (a.id === clean.id ? clean : a))
        : [clean, ...current];
      return { ...prev, internationalAssignments: next };
    });
    upsertGranularDoc(
      GRANULAR_COLLECTIONS.internationalAssignments,
      clean,
      deps.getState().currentUser?.id || 'erp_hr'
    ).catch((err) => reportSyncError('hrPayrollActions', err));
    deps.notify(
      'success',
      'Asignación Internacional Guardada',
      `Movilidad de ${clean.employeeName} a ${clean.destinationCountry} registrada.`
    );
    return clean;
  };

  const assignJobPosition = (posId: string, employeeOrUserId: string) => {
    deps.setState((prev) => {
      const targetPos = prev.jobPositions.find((p) => p.id === posId || p.code === posId);
      if (!targetPos) return prev;

      const targetEmp = prev.employees.find(
        (e) =>
          e.id === employeeOrUserId ||
          e.userId === employeeOrUserId ||
          e.employeeId === employeeOrUserId ||
          (typeof employeeOrUserId === 'string' && employeeOrUserId.startsWith(e.name))
      );
      const targetUser = prev.users.find(
        (u) => u.id === employeeOrUserId || (targetEmp?.userId && u.id === targetEmp.userId) || (targetEmp?.id && u.employeeId === targetEmp.id)
      );

      const nextEmployees = prev.employees.map((e) => {
        const isMatch =
          e.id === employeeOrUserId ||
          (targetEmp && e.id === targetEmp.id) ||
          (targetUser && (e.userId === targetUser.id || e.id === targetUser.employeeId));
        if (!isMatch) return e;
        return {
          ...e,
          role: targetPos.title,
          position: targetPos.title,
          department: targetPos.department || e.department,
          jobPositionId: targetPos.id,
        };
      });

      let syncedUser: User | null = null;
      const nextUsers = prev.users.map((u) => {
        const isMatch =
          u.id === employeeOrUserId ||
          (targetUser && u.id === targetUser.id) ||
          (targetEmp && (u.id === targetEmp.userId || u.employeeId === targetEmp.id));
        if (!isMatch) return u;
        const updatedU: User = {
          ...u,
          roleLabel: targetPos.title,
          position: targetPos.title,
          department: targetPos.department || u.department,
          jobPositionId: targetPos.id,
          jobPosition: targetPos,
        };
        syncedUser = updatedU;
        return updatedU;
      });

      if (syncedUser) {
        syncUserToCloud(syncedUser).catch((err) => reportSyncError('hrSlice', err));
      }

      syncModuleToCloud('hr', {
        employees: nextEmployees,
        novelties: prev.novelties || [],
        sstInspections: prev.sstInspections || [],
        jobPositions: prev.jobPositions || [],
        candidates: prev.candidates || [],
      }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));

      return { ...prev, employees: nextEmployees, users: nextUsers };
    });
    deps.notify('success', 'Cargo Asignado', 'El empleado ha sido vinculado al cargo oficial.');
  };

  const unassignJobPosition = (employeeOrUserId: string) => {
    deps.setState((prev) => {
      const targetEmp = prev.employees.find(
        (e) =>
          e.id === employeeOrUserId ||
          e.userId === employeeOrUserId ||
          e.employeeId === employeeOrUserId ||
          (typeof employeeOrUserId === 'string' && employeeOrUserId.startsWith(e.name))
      );
      const targetUser = prev.users.find(
        (u) => u.id === employeeOrUserId || (targetEmp?.userId && u.id === targetEmp.userId) || (targetEmp?.id && u.employeeId === targetEmp.id)
      );

      const nextEmployees = prev.employees.map((e) => {
        const isMatch =
          e.id === employeeOrUserId ||
          (targetEmp && e.id === targetEmp.id) ||
          (targetUser && (e.userId === targetUser.id || e.id === targetUser.employeeId));
        if (!isMatch) return e;
        return {
          ...e,
          role: 'Sin cargo asignado',
          position: 'Sin cargo asignado',
          jobPositionId: undefined,
        };
      });

      let syncedUser: User | null = null;
      const nextUsers = prev.users.map((u) => {
        const isMatch =
          u.id === employeeOrUserId ||
          (targetUser && u.id === targetUser.id) ||
          (targetEmp && (u.id === targetEmp.userId || u.employeeId === targetEmp.id));
        if (!isMatch) return u;
        const updatedU: User = {
          ...u,
          roleLabel: 'Sin cargo asignado',
          position: 'Sin cargo asignado',
          jobPositionId: undefined,
          jobPosition: undefined,
        };
        syncedUser = updatedU;
        return updatedU;
      });

      if (syncedUser) {
        syncUserToCloud(syncedUser).catch((err) => reportSyncError('hrSlice', err));
      }

      syncModuleToCloud('hr', {
        employees: nextEmployees,
        novelties: prev.novelties || [],
        sstInspections: prev.sstInspections || [],
        jobPositions: prev.jobPositions || [],
        candidates: prev.candidates || [],
      }, prev.currentUser?.id).catch((err) => reportSyncError('hrSlice', err));

      return { ...prev, employees: nextEmployees, users: nextUsers };
    });
    deps.notify('info', 'Asignación Removida', 'El empleado fue desvinculado del cargo.');
  };

  return {
    savePayrollRun,
    approvePayrollRun,
    saveContractSettlement,
    approveContractSettlement,
    saveInternationalAssignment,
    assignJobPosition,
    unassignJobPosition,
  };
}
