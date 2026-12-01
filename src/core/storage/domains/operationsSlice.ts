import { convertCurrencyToCOP } from '../../services/trmService';
import { postJournalEntryToCloud } from '../../../modules/billing/services/accountingRepository';
import { getLaborRates } from '../../services/moduleConfigService';
import { reconcileProjectAnalyticalCosts, applyProjectCostEntry } from '../../services/projectFinancialEngine';
import { domainEventBus } from '../../events/eventBus';
import { createSystemBackup } from '../../services/backupService';
import { undoRedoService } from '../../services/undoRedoService';
import {
  GRANULAR_COLLECTIONS,
  deleteGranularDoc,
  getNextAtomicConsecutive,
  upsertGranularDoc,
} from '../../services/granularRepositories';
import { markEntityAsDeletedPermanent } from '../../services/firestoreSyncService';
import { reportSyncError } from '../../services/syncErrorReporter';
import { recordAuditEvent } from '../../services/auditService';
import { approveTimesheetAtomic, approveExpenseAtomic } from '../../services/atomicDomainTransactions';
import { createRemissionsActions } from './remissionsActions';
import type { ErpSliceDeps } from '../erpStoreTypes';
import type {
  DailyProgressReport,
  TimesheetEntry,
  ExpenseEntry,
} from '../../../types';


export function createOperationsActions(deps: ErpSliceDeps) {
  const deleteExpense =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      deleteGranularDoc(GRANULAR_COLLECTIONS.expenses, id).catch((err) => reportSyncError('operationsSlice', err));
      const target = deps.getState().expenses.find((e) => e.id === id);
      if (target && deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'delete',
          collection: 'expenses',
          entityName: `Gasto: ${target.description || target.category || target.id}`,
          description: `Eliminación de comprobante de gasto por ${target.amount?.toLocaleString()} COP`,
          previousData: target,
        });

        // Agente Guardián: Respaldo continuo de seguridad (Regla 14)
        createSystemBackup(
          'expenses',
          `Eliminación de comprobante de gasto (${target.description || target.category || target.id}) por ${target.amount?.toLocaleString()} ${target.currency}`,
          target,
          deps.getState().currentUser.id,
          deps.getState().currentUser.name
        ).catch((err) => reportSyncError('operationsSlice', err));
      }
      deps.setState((prev) => {
        let updatedProjects = prev.projects;
        if (target && (target.projectId || target.projectCode) && (target.status === 'approved' || target.status === 'legalized')) {
          const costCOP = convertCurrencyToCOP(target.amount || 0, target.currency);

          updatedProjects = prev.projects.map((prj) => {
            if (prj.id === target.projectId || prj.code === target.projectCode) {
              const newAC = Math.max(0, (prj.actualCostAC || 0) - costCOP);
              const newCV = (prj.earnedValueEV || 0) - newAC;
              const newCPI = newAC > 0 ? Number(((prj.earnedValueEV || 0) / newAC).toFixed(2)) : prj.cpi;
              const existingMatrix: any[] = (prj as any).costMatrix || [];
              const updatedMatrix = existingMatrix
                .map((item) => {
                  if (target.costMatrixItemId && item.id === target.costMatrixItemId) {
                    const newTotal = Math.max(0, (item.actualTotal || 0) - costCOP);
                    return {
                      ...item,
                      actualTotal: newTotal,
                      variance: (item.plannedTotal || 0) - newTotal,
                    };
                  }
                  return item;
                })
                .filter((item) => item.id !== `cost-exp-${target.id}`);

              return {
                ...prj,
                actualCostAC: newAC,
                cv: newCV,
                cpi: newCPI,
                costMatrix: updatedMatrix,
              };
            }
            return prj;
          });
        }

        return {
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== id),
          projects: updatedProjects,
        };
      });
      deps.notify('info', 'Gasto Eliminado', 'El comprobante de gasto ha sido retirado y sus costos reversados.');
  };

  const deleteTimesheet =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      const target = deps.getState().timesheets.find((t) => t.id === id);
      if (target && deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'delete',
          collection: 'timesheets',
          entityName: `Horas en ${target.projectCode}`,
          description: `Eliminación de ${target.hours}h de trabajo`,
          previousData: target,
        });
      }
      deps.setState((prev) => {
        let updatedProjects = prev.projects;
        let updatedTasks = prev.tasks;

        // Rollback de horas en la tarea WBS si aplica
        if (target?.taskId) {
          updatedTasks = prev.tasks.map((task) => {
            if (task.id === target.taskId) {
              const newActualHours = Math.max(0, (task.actualHours || 0) - (target.hours || 0));
              const progressPct = task.plannedHours > 0
                ? Math.min(100, Math.round((newActualHours / task.plannedHours) * 100))
                : task.progressPct;
              return { ...task, actualHours: newActualHours, progressPct };
            }
            return task;
          });
        }

        // Rollback de costo si la hoja de horas ya había sido aprobada
        if (target && target.status === 'approved' && (target.projectId || target.projectCode)) {
          updatedProjects = prev.projects.map((prj) => {
            if (prj.id === target.projectId || prj.code === target.projectCode) {
              const existingMatrix: any[] = (prj as any).costMatrix || [];
              const matchedCostItem = existingMatrix.find(
                (item) => item.id === `cost-ts-${target.id}` || (item.concept && item.concept.includes(`cost-ts-${target.id}`))
              );
              const laborCOP = (target.hours || 0) * (target.hourlyRateCOP || 0) || (matchedCostItem?.actualTotal || 0);
              const newAC = Math.max(0, (prj.actualCostAC || 0) - laborCOP);
              const newCV = (prj.earnedValueEV || 0) - newAC;
              const newCPI = newAC > 0 ? Number(((prj.earnedValueEV || 0) / newAC).toFixed(2)) : prj.cpi;
              const updatedMatrix = existingMatrix.filter(
                (item) => item.id !== `cost-ts-${target.id}` && !item.concept?.includes(`cost-ts-${target.id}`)
              );
              const existingTs = (prj as any).timesheetEntries || [];
              const updatedTs = existingTs.filter((ts: any) => ts.id !== target.id);

              return {
                ...prj,
                actualCostAC: newAC,
                cv: newCV,
                cpi: newCPI,
                costMatrix: updatedMatrix,
                timesheetEntries: updatedTs,
              };
            }
            return prj;
          });
        }

        return {
          ...prev,
          timesheets: prev.timesheets.map((t) =>
            t.id === id
              ? {
                  ...t,
                  isDeleted: true,
                  deletedAt: new Date().toISOString(),
                  deletedBy: prev.currentUser?.id || 'USR-SYSTEM',
                }
              : t
          ),
          tasks: updatedTasks,
          projects: updatedProjects,
        };
      });
      deps.notify('info', 'Horas Eliminadas', 'El registro de horas de trabajo ha sido retirado.');
  };

  const deleteDDR =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      deleteGranularDoc(GRANULAR_COLLECTIONS.ddrs, id).catch((err) => reportSyncError('operationsSlice', err));
      deps.setState((prev) => ({
        ...prev,
        ddrs: prev.ddrs.filter((d) => d.id !== id),
      }));
      deps.notify('info', 'Reporte Diario Eliminado', 'El reporte DDR ha sido retirado.');
  };


  const submitDDR =
    (ddrData: Omit<DailyProgressReport, 'id' | 'reportNumber' | 'approvedByLeader'>) => {
      const ddrId = `DDR-${crypto.randomUUID()}`;
      const reportNumber = `DDR-${new Date().getFullYear()}-${ddrId.slice(-6).toUpperCase()}`;

      const hasAnomaly = Boolean(ddrData.anomalyDetected || ddrData.incidentsReported || (ddrData.incidentNotes && ddrData.incidentNotes.trim().length > 0));

      const newDdr: DailyProgressReport = {
        ...ddrData,
        id: ddrId,
        reportNumber,
        approvedByLeader: false,
        anomalyDetected: hasAnomaly,
      };

      if (ddrData.weather === 'tormenta_electrica') {
        deps.notify('warning', 'Alerta Climatológica STC', 'Labores en alturas suspendidas por tormenta eléctrica.');
      } else if (hasAnomaly) {
        deps.notify('urgent', 'Alerta Operativa en Campo', `${reportNumber}: Se reportó una anomalía operativa. Requiere revisión de Ingeniería.`);
      } else {
        deps.notify('success', 'DDR Enviado', `Reporte ${reportNumber} radicado. En espera de visto bueno del Ingeniero.`);
      }

      deps.setState((prev) => ({
        ...prev,
        ddrs: [newDdr, ...prev.ddrs],
      }));

      // Asignación atómica transaccional en servidor (`counters/DDR`) para evitar colisiones simultáneas
      getNextAtomicConsecutive({
        counterKey: 'DDR',
        prefix: 'DDR',
        padLength: 3,
        includeYear: true,
        actorId: ddrData.reporterId || 'system',
      })
        .then(({ formattedCode }) => {
          const finalDdr = { ...newDdr, reportNumber: formattedCode };
          deps.setState((prev) => ({
            ...prev,
            ddrs: prev.ddrs.map((d) => (d.id === ddrId ? { ...d, reportNumber: formattedCode } : d)),
          }));
          upsertGranularDoc(GRANULAR_COLLECTIONS.ddrs, finalDdr, ddrData.reporterId || 'system').catch((err) => reportSyncError('operationsSlice', err));
        })
        .catch((err) => reportSyncError('operationsSlice', err));
  };

  const approveDDR =
    (id: string) => {
      deps.setState((prev) => ({
        ...prev,
        ddrs: prev.ddrs.map((d) => (d.id === id ? { ...d, approvedByLeader: true, approvedAt: new Date().toISOString() } : d)),
      }));
      deps.notify('success', 'DDR Aprobado', 'El reporte diario fue aprobado por la dirección del proyecto.');
  };

  // ============================================================================
  // REGISTRO DE HORAS (TIMESHEETS)
  // ============================================================================
  const submitTimesheet =
    (entry: Omit<TimesheetEntry, 'id' | 'status'>) => {
      const newEntry: TimesheetEntry = {
        ...entry,
        id: `TS-${crypto.randomUUID()}`,
        status: 'submitted',
      };
      if (deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'create',
          collection: 'timesheets',
          entityName: `Horas en ${entry.projectCode} (${entry.hours}h)`,
          description: `Radicación de ${entry.hours}h de trabajo en ${entry.projectCode}`,
          newData: newEntry,
        });
      }
      deps.setState((prev) => ({
        ...prev,
        timesheets: [newEntry, ...prev.timesheets],
      }));
      deps.notify('success', 'Horas Registradas', `Se radicaron ${entry.hours} horas en el proyecto ${entry.projectCode}.`);
  };

  const approveTimesheet =
    (id: string) => {
      const stateBefore = deps.getState();
      const targetTsBefore = stateBefore.timesheets.find((t) => t.id === id);
      const actor = stateBefore.currentUser;
      if (!targetTsBefore || targetTsBefore.status === 'approved') return;
      if (!actor?.id) {
        deps.notify('urgent', 'Sesión Requerida', 'Debe iniciar sesión con un usuario autenticado para aprobar horas.');
        return;
      }
      if (targetTsBefore.userId && targetTsBefore.userId === actor.id && actor.role !== 'admin_sistemas' && actor.role !== 'gerente_general') {
        deps.notify('urgent', 'Segregación de Funciones (Maker-Checker)', 'No puedes aprobar tus propias horas radicadas.');
        return;
      }

      let computedHourlyRateCOP = targetTsBefore.hourlyRateCOP || 0;
      let computedLaborCOP = targetTsBefore.totalCostCOP || 0;

      deps.setState((prev) => {
        const targetTs = prev.timesheets.find((t) => t.id === id);
        if (!targetTs) return prev;
        if (targetTs.status === 'approved') return prev;

        // Buscar tarifa real del colaborador en la base de datos de Talento Humano
        const employeeRecord = prev.employees.find(
          (e) => e.id === targetTs.userId || e.name.toLowerCase() === targetTs.userName?.toLowerCase()
        );

        // Costo hora empleador: salario base x factor prestacional (Ley 2101/2021: 42 h/sem = 210 h/mes)
        const laborRates = getLaborRates();
        const LABOR_BURDEN_FACTOR = laborRates.factorPrestacional;
        const MONTHLY_LEGAL_HOURS = laborRates.divisorMensual;
        let hourlyRateCOP = targetTs.hourlyRateCOP || 0;
        if (!hourlyRateCOP && employeeRecord?.baseSalaryCOP && employeeRecord.baseSalaryCOP > 0) {
          hourlyRateCOP = Math.round((employeeRecord.baseSalaryCOP * LABOR_BURDEN_FACTOR) / MONTHLY_LEGAL_HOURS);
        }
        computedHourlyRateCOP = hourlyRateCOP;
        computedLaborCOP = targetTs.totalCostCOP || ((targetTs.hours || 0) * hourlyRateCOP);

        // FASE 3: Desacoplamiento de Hojas de Horas hacia applyProjectCostEntry
        const updatedProjects = prev.projects.map((prj) => {
          if (prj.id === targetTs.projectId || prj.code === targetTs.projectCode) {
            const laborCOP = targetTs.totalCostCOP || ((targetTs.hours || 0) * hourlyRateCOP);
            const res = applyProjectCostEntry(prj, {
              originType: 'TIMESHEET',
              originId: targetTs.id,
              originLineId: targetTs.taskId || 'TS-LINE-01',
              entryNature: 'ACTUAL',
              itemCode: targetTs.itemCode,
              projectItemId: targetTs.costMatrixItemId,
              category: 'mano_obra_itk',
              concept: `Mano de Obra ITK - ${targetTs.userName || 'Técnico'} (${targetTs.hours}h @ ${hourlyRateCOP.toLocaleString('es-CO')}/h - ${targetTs.taskName || 'Labores'})`,
              unit: 'Horas',
              quantity: targetTs.hours || 0,
              unitCostCOP: hourlyRateCOP,
              totalCostCOP: laborCOP,
              costType: 'directo',
              date: targetTs.date || new Date().toISOString().split('T')[0],
              observations: `Radicado desde módulo de Registro de Horas. Aprobado por supervisión.`,
            });

            // Sincronizar entrada en project.timesheetEntries
            const existingTimesheets: any[] = (res.project as any).timesheetEntries || [];
            const fromProjectTab = targetTs.origin === 'proyecto';
            const updatedTsEntries = fromProjectTab
              ? existingTimesheets
              : [
                  {
                    id: targetTs.id,
                    projectId: prj.id,
                    taskId: targetTs.taskId || '',
                    taskName: targetTs.taskName || '',
                    taskCode: '',
                    userId: targetTs.userId,
                    userName: targetTs.userName,
                    userRole: targetTs.userRole,
                    date: targetTs.date,
                    hours: targetTs.hours || 0,
                    isEndTask: false,
                    isCertValid: true,
                    workDescription: targetTs.description || '',
                    status: 'aprobado',
                    createdAt: new Date().toISOString(),
                  },
                  ...existingTimesheets,
                ];

            return {
              ...res.project,
              timesheetEntries: updatedTsEntries,
            };
          }
          return prj;
        });

        // Actualizar horas reales y progreso en la Tarea WBS vinculada (si existe)
        const updatedTasks = prev.tasks.map((t) => {
          const isSameProject = t.projectId === targetTs.projectId;
          const matchesTask =
            t.id === targetTs.taskId ||
            t.code === targetTs.taskId ||
            (targetTs.taskName && (t.name.toLowerCase() === targetTs.taskName.toLowerCase() || targetTs.taskName.includes(t.code)));
          if (isSameProject && matchesTask && targetTs.origin !== 'proyecto') {
            const newActualHours = (t.actualHours || 0) + (targetTs.hours || 0);
            const newProgress = t.plannedHours > 0
              ? Math.min(100, Math.round((newActualHours / t.plannedHours) * 100))
              : t.progressPct;
            return {
              ...t,
              actualHours: newActualHours,
              progressPct: Math.max(t.progressPct || 0, newProgress),
              status: newProgress >= 100 ? ('completed' as const) : ('in_progress' as const),
            };
          }
          return t;
        });

        return {
          ...prev,
          timesheets: prev.timesheets.map((t) => (t.id === id ? { ...t, status: 'approved', hourlyRateCOP } : t)),
          projects: updatedProjects,
          tasks: updatedTasks,
        };
      });
      // Transacción Atómica T5 (Timesheet): timesheets + wbs_tasks + cost_items + project.aggregates + audit_logs
      approveTimesheetAtomic({
        timesheetId: id,
        projectId: targetTsBefore.projectId,
        taskId: targetTsBefore.taskId,
        hours: targetTsBefore.hours || 0,
        hourlyRateCOP: computedHourlyRateCOP,
        totalCostCOP: computedLaborCOP,
        workerUserId: targetTsBefore.userId,
        workerName: targetTsBefore.userName,
        date: targetTsBefore.date,
        approverId: actor.id,
        approverName: actor.name,
      })
        .then((res) => {
          if (!res.ok) reportSyncError('operationsSlice:T5Timesheet', new Error(res.userMessage));
        })
        .catch((err) => reportSyncError('operationsSlice:T5Timesheet', err));

      // Publicación en EventBus persistente de dominio
      const targetTs = deps.getState().timesheets.find((t) => t.id === id);
      if (targetTs) {
        domainEventBus.publish({
          type: 'TIMESHEET_SUBMITTED',
          payload: {
            timesheetId: targetTs.id,
            userId: targetTs.userId,
            hours: targetTs.hours || 0,
          },
        }, {
          actorId: deps.getState().currentUser?.id || 'USR-SYSTEM',
          correlationId: `CORR-TS-${targetTs.id}`,
          eventId: `evt-ts-appr-${targetTs.id}`,
        }).catch((err) => reportSyncError('operationsSlice', err));
      }

      deps.notify('success', 'Horas Aprobadas y Costo Imputado', 'Registro de horas validado y liquidado en la matriz del proyecto.');
  };

  const rejectTimesheet =
    (id: string, reason: string) => {
      deps.setState((prev) => ({
        ...prev,
        timesheets: prev.timesheets.map((t) => (t.id === id ? { ...t, status: 'rejected', rejectionReason: reason } : t)),
      }));
      deps.notify('warning', 'Horas Devueltas', `El registro fue devuelto: ${reason}`);
  };

  // ============================================================================
  // ABASTECIMIENTO & COMPRAS
  // ============================================================================

  const { setAllRemissions, createDispatchRemission, processReturnRemission } =
    createRemissionsActions(deps);

  const submitExpense =
    (entry: Omit<ExpenseEntry, 'id' | 'status'>) => {
      const expId = `EXP-${crypto.randomUUID()}`;
      const newEntry: ExpenseEntry = {
        ...entry,
        id: expId,
        status: 'pending',
      };
      deps.setState((prev) => ({
        ...prev,
        expenses: [newEntry, ...prev.expenses],
      }));

      // Huella Digital: Registro de Gasto Operativo
      recordAuditEvent({
        action: 'expense_created',
        module: 'gastos',
        performedByUserId: deps.getState().currentUser?.id || 'USR-001',
        performedByName: deps.getState().currentUser?.name || 'Colaborador ITK',
        targetEntityId: expId,
        details: `Radicación de gasto ${entry.category || 'Operativo'} por ${entry.currency} $${(entry.amount || 0).toLocaleString()} (Concepto: ${entry.description || 'Gasto'}).`,
        newValue: `${entry.currency} $${(entry.amount || 0).toLocaleString()} | Estado: pending`,
      }).catch((err) => reportSyncError('operationsSlice', err));

      if (deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'create',
          collection: 'expenses',
          entityName: `Gasto: ${entry.description || entry.category || 'Operativo'}`,
          description: `Registro de gasto por ${entry.currency} $${(entry.amount || 0).toLocaleString()}`,
          newData: newEntry,
        });
      }

      deps.notify('success', 'Gasto Reportado', `Se radicó el comprobante por ${entry.currency} $${entry.amount.toLocaleString()}.`);
  };

  const approveExpense =
    (id: string) => {
      const exp = deps.getState().expenses.find((e) => e.id === id);
      const currentActor = deps.getState().currentUser;
      if (!currentActor?.id) {
        deps.notify('urgent', 'Sesión Requerida', 'Debe iniciar sesión con un usuario autenticado para legalizar gastos.');
        return;
      }
      if (exp && exp.userId === currentActor.id && currentActor.role !== 'gerente_general') {
        deps.notify('urgent', 'Violación SoD', 'Quien radicó el gasto no puede auto-legalizarlo.');
        return;
      }

      const approverId = currentActor.id;
      const approverName = currentActor.name;
      const amountCOPForTx = exp ? convertCurrencyToCOP(exp.amount || 0, exp.currency) : 0;

      deps.setState((prev) => {
        const targetExp = prev.expenses.find((e) => e.id === id);
        if (!targetExp) return prev;
        if (targetExp.status === 'approved') return prev;
        let updatedProjects = prev.projects;

        // Si el gasto está imputado a un Proyecto y no es una recarga/depósito de caja, inyectar en la Matriz de Costos del Proyecto
        if (targetExp && (targetExp.projectId || targetExp.projectCode) && targetExp.movementType !== 'deposito') {
          const amountCOP = convertCurrencyToCOP(targetExp.amount || 0, targetExp.currency);

          const mappedCategory = (
            ['viaticos_alimentacion', 'tiquetes_transporte', 'alojamiento', 'transporte_urbano'].includes(targetExp.category) ? 'viaticos_transporte' :
            ['materiales_urgentes', 'materiales_obra'].includes(targetExp.category) ? 'repuestos_fabricacion' :
            targetExp.category === 'herramientas' ? 'consumibles_taller' :
            targetExp.category === 'servicios_tecnicos' ? 'subcontratos_gruas' : 'imprevistos_contingencia'
          ) as any;

          // FASE 2: Desacoplamiento de Gastos hacia applyProjectCostEntry
          // Registra ACTUAL con idempotencia inmutable basada en originId: targetExp.id
          updatedProjects = prev.projects.map((prj) => {
            if (prj.id === targetExp.projectId || prj.code === targetExp.projectCode) {
              const res = applyProjectCostEntry(prj, {
                originType: 'EXPENSE',
                originId: targetExp.id,
                originLineId: targetExp.invoiceNumber || 'EXP-LINE-01',
                entryNature: 'ACTUAL',
                itemCode: targetExp.itemCode,
                projectItemId: targetExp.costMatrixItemId,
                category: mappedCategory,
                concept: `${targetExp.isPettyCash ? '[Caja Menor] ' : '[Gasto Legalizado] '}${targetExp.description}${targetExp.supplierName ? ` - ${targetExp.supplierName}` : ''}`,
                unit: 'Global',
                quantity: 1,
                unitCostCOP: amountCOP,
                totalCostCOP: amountCOP,
                costType: 'directo',
                date: targetExp.date || new Date().toISOString().split('T')[0],
                invoiceNumber: targetExp.invoiceNumber || '',
                observations: `Radicado por ${targetExp.userName}. Aprobado por contabilidad (${approverName}).`,
              });
              return res.project;
            }
            return prj;
          });
        }

        return {
          ...prev,
          expenses: prev.expenses.map((e) => (e.id === id ? {
            ...e,
            status: 'approved',
            approvedBy: approverId,
            approvedByName: approverName,
            approvedAt: new Date().toISOString(),
            costMatrixInjected: true,
          } : e)),
          projects: updatedProjects,
        };
      });

      // Transacción Atómica T5 (Expense): expenses + cost_items + project.aggregates + audit_logs + validación período contable
      approveExpenseAtomic({
        expenseId: id,
        projectId: exp?.projectId,
        amountCOP: exp?.movementType === 'deposito' ? 0 : amountCOPForTx,
        submitterUserId: exp?.userId,
        submitterName: exp?.userName,
        description: exp?.description,
        date: exp?.date,
        approverId,
        approverName,
      })
        .then((res) => {
          if (!res.ok) reportSyncError('operationsSlice:T5Expense', new Error(res.userMessage));
        })
        .catch((err) => reportSyncError('operationsSlice:T5Expense', err));

      if (exp && exp.movementType !== 'deposito') {
        const expCop = convertCurrencyToCOP(exp.amount || 0, exp.currency);
        if (expCop > 0) {
          const expDate = exp.date || new Date().toISOString().split('T')[0];
          const isProject = Boolean(exp.projectId || exp.projectCode);
          postJournalEntryToCloud(
            {
              entryNumber: `GAS-${exp.invoiceNumber || exp.id}`,
              date: expDate,
              description: `Legalización Gasto ${exp.description || exp.category}`,
              originType: 'EXPENSE',
              originId: exp.id,
              idempotencyKey: `EXPENSE:${exp.id}`,
              projectId: exp.projectId,
              costCenter: exp.projectCode,
              createdBy: approverId,
              lines: [
                {
                  lineNumber: 1,
                  accountCode: isProject ? '613505' : '519525',
                  accountName: isProject ? 'Costo Directo Operación Proyectos STC y END' : 'Gastos Generales de Operación',
                  debitCOP: expCop,
                  creditCOP: 0,
                  description: exp.description || 'Gasto legalizado',
                  thirdPartyNit: exp.supplierTaxId || '',
                  thirdPartyName: exp.supplierName || exp.userName,
                  projectId: exp.projectId,
                  costCenter: exp.projectCode,
                },
                {
                  lineNumber: 2,
                  accountCode: exp.isPettyCash ? '110510' : '220505',
                  accountName: exp.isPettyCash ? 'Cajas Menores' : 'Proveedores Nacionales',
                  debitCOP: 0,
                  creditCOP: expCop,
                  description: `Contrapartida gasto ${exp.id}`,
                  thirdPartyNit: exp.supplierTaxId || '',
                  thirdPartyName: exp.supplierName || exp.userName,
                  projectId: exp.projectId,
                  costCenter: exp.projectCode,
                },
              ],
            },
            approverId
          ).catch((err) => reportSyncError('operationsSlice', err));
        }
      }

      deps.notify('success', 'Gasto Aprobado e Imputado', 'Se legalizó el desembolso y se actualizó la matriz de costos del proyecto.');
  };

  return { deleteExpense, deleteTimesheet, deleteDDR, submitDDR, approveDDR, submitTimesheet, approveTimesheet, rejectTimesheet, setAllRemissions, createDispatchRemission, processReturnRemission, submitExpense, approveExpense };
}
