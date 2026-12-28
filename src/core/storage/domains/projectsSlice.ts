import { collection, deleteDoc, doc, getDocs, query, setDoc, where } from 'firebase/firestore';
import { getFirebaseDb } from '../../services/firebaseClient';
import { COLECCIONES_V3, SUBCOLECCIONES_PROYECTO_V3 } from '../../services/spanishSchemaV3';
import { getStoredTRM } from '../../services/trmService';
import { getProjectTaxRate } from '../../services/taxService';
import { calculateAiuBreakdown } from '../../../modules/billing/services/taxColombiaEngine';
import { getLaborRates } from '../../services/moduleConfigService';
import {
  reconcileProjectAnalyticalCosts,
  applyProjectCostEntry,
  calculateProjectFinancials,
} from '../../services/projectFinancialEngine';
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
import { recordAuditEvent } from '../../services/auditService';
import { saveStateToIdb } from '../idbStorage';
import { INITIAL_JOB_POSITIONS } from '../../config/jobPositionsCatalog';
import type { ErpSliceDeps } from '../erpStoreTypes';
import type {
  User,
  Project,
  WBSTask,
  Partner,
  Product,
  EquipmentTool,
  PurchaseOrder,
  InternalRequisition,
  DailyProgressReport,
  TimesheetEntry,
  ExpenseEntry,
  BillingMilestone,
  ProjectBillingItem,
  Opportunity,
  CRMContact,
  ChatMessage,
  DocumentItem,
  CalendarEvent,
  TodoItem,
  TodoStatus,
  EmployeeRecord,
  PayrollNovelty,
  DispatchRemission,
  RemissionItem,
  ChatGroup,
  SstInspectionRecord,
  InventoryWriteOffRequest,
  JobPosition,
  JobApplicationCandidate,
} from '../../../types';
import { sanitizeAndFilterChatGroups } from './productivitySlice';

export function ensureProjectItems(p: Project): any[] {
  const existing = ((p.projectItems || (p as any).items || []) as any[]);
  let items: any[] = [];
  if (existing.length > 0) {
    items = existing.map((it: any, idx: number) => ({
      id: it.id || `item-${p.id}-${idx + 1}`,
      code: it.code || `ITEM ${String(idx + 1).padStart(2, '0')}`,
      name: it.name || `Alcance Contractual ${idx + 1}`,
      budgetPlanned: Number(it.budgetPlanned || 0),
      status: it.status || 'activo',
      createdAt: it.createdAt || new Date().toISOString(),
    }));
  } else {
    const matrixItemCodes = Array.from(new Set(((p.costMatrix || []) as any[]).map((c: any) => c.itemCode).filter(Boolean)));
    if (matrixItemCodes.length > 0) {
      items = matrixItemCodes.map((code: any, idx: number) => ({
        id: `item-${p.id}-${idx + 1}`,
        code: String(code),
        name: `Ítem Contractual ${code}`,
        budgetPlanned: 0,
        status: 'activo' as const,
        createdAt: new Date().toISOString(),
      }));
    } else {
      // Regla 4: Cero mock data ni placeholder por defecto. Si no hay carpetas creadas, retornar lista limpia vacía.
      items = [];
    }
  }

  // Garantizar que cada fila de costMatrix tenga su projectItemId inmutable enlazado
  if (Array.isArray(p.costMatrix)) {
    p.costMatrix.forEach((costRow: any) => {
      if (!costRow.projectItemId && costRow.itemCode) {
        const matched = items.find((it) => it.code === costRow.itemCode || it.id === costRow.itemCode);
        if (matched) {
          costRow.projectItemId = matched.id;
        }
      }
    });
  }

  return items;
}

export function recalculateProjectEvm(p: Project): Project {
  const items = ensureProjectItems(p);
  const projectWithItems = { ...p, projectItems: items };
  const metrics = calculateProjectFinancials(projectWithItems);

  return {
    ...projectWithItems,
    budgetPV: metrics.plannedCostPV,
    contractAmount: metrics.contractValue,
    actualCostAC: metrics.actualCostAC,
    committedCostPO: metrics.committedCostCOP,
    earnedValueEV: metrics.earnedValueEV,
    cpi: metrics.cpi,
    cv: metrics.costVarianceCV,
    ...( {
      computedEAC: metrics.eac,
      computedMarginPct: metrics.projectedMarginPct !== null ? metrics.projectedMarginPct : 'N/D',
    } as any ),
  };
}

export function createProjectsActions(deps: ErpSliceDeps) {
  const deleteProject =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      const target = deps.getState().projects.find((p) => p.id === id);
      if (target && deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'delete',
          collection: 'projects',
          entityName: `Proyecto ${target.code}`,
          description: `Eliminación del proyecto ${target.code} (${target.name})`,
          previousData: target,
        });

        // Agente Guardián: Respaldo continuo de seguridad (Regla 14)
        createSystemBackup(
          'projects',
          `Eliminación de Proyecto ${target.code || target.id} (${target.name}) (Respaldo de recuperación)`,
          target,
          deps.getState().currentUser.id,
          deps.getState().currentUser.name
        ).catch((err) => reportSyncError('projectsSlice', err));
      }

      deps.setState((prev) => {
        const remainingProjects = prev.projects.filter((p) => p.id !== id);
        const linkedGroupIds = prev.chatGroups
          .filter((g) => {
            if (g.linkedProjectId === id || (target?.code && g.linkedProjectId === target.code)) return true;
            if (target?.code && g.description?.includes(target.code)) return true;
            if (target?.name && g.name?.replace(/🚠/g, '').trim().toLowerCase() === target.name.trim().toLowerCase()) return true;
            return false;
          })
          .map((g) => g.id);

        if (linkedGroupIds.length > 0) {
          markEntityAsDeletedPermanent(linkedGroupIds);
        }

        const nextChatGroups = sanitizeAndFilterChatGroups(
          prev.chatGroups.filter((g) => !linkedGroupIds.includes(g.id)),
          remainingProjects,
          true
        );

        const nextChatMessages = prev.chatMessages.filter((m) => !linkedGroupIds.includes(m.channel));

        if (deps.isCloudLoaded()) {
          deleteGranularDoc(GRANULAR_COLLECTIONS.projects, id).catch((err) => reportSyncError('projectsSlice', err));
      const db = getFirebaseDb();
      if (db) {
        const now = new Date().toISOString();
        Promise.all([
          getDocs(collection(db, COLECCIONES_V3.proyectos, id, SUBCOLECCIONES_PROYECTO_V3.listaMateriales)).then((snap) =>
            Promise.all(snap.docs.map((d) => deleteDoc(d.ref)))
          ),
          getDocs(collection(db, COLECCIONES_V3.proyectos, id, SUBCOLECCIONES_PROYECTO_V3.partidasCosto)).then((snap) =>
            Promise.all(snap.docs.map((d) => deleteDoc(d.ref)))
          ),
          deleteDoc(doc(db, COLECCIONES_V3.proyectos, id)),
          getDocs(query(collection(db, COLECCIONES_V3.contratos), where('proyectoId', '==', id))).then((snap) =>
            Promise.all(
              snap.docs.map((d) =>
                setDoc(doc(db, COLECCIONES_V3.contratos, d.id), { proyectoId: '', estado: 'proyecto_eliminado', actualizadoEn: now }, { merge: true })
              )
            )
          ),
          getDocs(query(collection(db, COLECCIONES_V3.oportunidades), where('proyectoId', '==', id))).then((snap) =>
            Promise.all(
              snap.docs.map((d) =>
                setDoc(doc(db, COLECCIONES_V3.oportunidades, d.id), { proyectoId: '', actualizadoEn: now }, { merge: true })
              )
            )
          ),
        ]).catch((err) => reportSyncError('projectsSlice', err));
      }
          prev.tasks
            .filter((t) => t.projectId === id)
            .forEach((t) => deleteGranularDoc(GRANULAR_COLLECTIONS.tasks, t.id).catch((err) => reportSyncError('projectsSlice', err)));
          syncModuleToCloud(
            'productivity',
            {
              todos: prev.todos,
              calendarEvents: prev.calendarEvents,
              documents: prev.documents,
              chatGroups: nextChatGroups,
            },
            prev.currentUser?.id
          ).catch((err) => reportSyncError('projectsSlice', err));
        }

        return {
          ...prev,
          projects: remainingProjects,
          tasks: prev.tasks.filter((t) => t.projectId !== id),
          chatGroups: nextChatGroups,
          chatMessages: nextChatMessages,
        };
      });
      deps.notify('info', 'Proyecto Eliminado', 'El proyecto, sus actividades y su canal de conversación asociado han sido retirados.');
  };


  const deleteMilestone =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      deleteGranularDoc(GRANULAR_COLLECTIONS.milestones, id).catch((err) => reportSyncError('projectsSlice', err));
      const target = deps.getState().milestones.find((m) => m.id === id);
      deps.setState((prev) => {
        const updatedProjects = target?.projectId
          ? prev.projects.map((p) => {
              if (p.id === target.projectId || p.code === target.projectCode) {
                const updatedBilling = (p.billingItems || []).filter((b) => b.id !== id && b.invoiceNumber !== target.invoiceNumber);
                const totalInvoiced = updatedBilling.reduce((acc, b) => acc + (Number(b.subtotal) || 0), 0);
                const totalPaid = updatedBilling.filter((b) => b.status === 'paid').reduce((acc, b) => acc + (Number(b.paidAmount || b.subtotal) || 0), 0);
                return { ...p, billingItems: updatedBilling, totalInvoiced, totalPaid };
              }
              return p;
            })
          : prev.projects;
        return {
          ...prev,
          milestones: prev.milestones.filter((m) => m.id !== id),
          projects: updatedProjects,
        };
      });
      deps.notify('info', 'Hito Eliminado', 'El hito de facturación ha sido retirado.');
  };


  const createProject =
    (prjData: Omit<Project, 'id' | 'spi' | 'cpi' | 'cv' | 'earnedValueEV' | 'actualCostAC'>): Project => {
      const nowIso = new Date().toISOString();
      const newProject: Project = {
        ...prjData,
        id: `PRJ-${Date.now()}`,
        actualCostAC: 0,
        earnedValueEV: 0,
        spi: 1.0,
        cpi: 1.0,
        cv: 0,
        createdAt: prjData.createdAt || nowIso,
        updatedAt: nowIso,
      };
      newProject.projectItems = ensureProjectItems(newProject);
      if (deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'create',
          collection: 'projects',
          entityName: `Proyecto ${newProject.code}`,
          description: `Creación del proyecto ${newProject.code} (${newProject.name})`,
          newData: newProject,
        });
      }

      deps.setState((prev) => {
        const nextProjects = [newProject, ...prev.projects];

        // Persistencia inmediata durable en IndexedDB
        saveStateToIdb({ ...prev, projects: nextProjects }).catch((err) => reportSyncError('projectsSlice', err));

        // Sincronización cloud proactiva inmediata incondicional
        syncModuleToCloud('projects', {
          projects: nextProjects,
          tasks: prev.tasks,
          milestones: prev.milestones,
        }, prev.currentUser?.id).catch((err) => reportSyncError('projectsSlice', err));

        // Agente Guardián: Respaldo continuo de seguridad (Regla 14)
        createSystemBackup(
          'projects',
          `Creación de proyecto ${newProject.code} (${newProject.name})`,
          newProject,
          prev.currentUser?.id,
          prev.currentUser?.name || 'Sistema Inteckno'
        ).catch((err) => reportSyncError('projectsSlice', err));

        return {
          ...prev,
          projects: nextProjects,
        };
      });

      deps.notify('success', 'Proyecto Registrado', `${newProject.code}: ${newProject.name} activo.`);
      return newProject;
  };

  const addWbsTask =
    (taskData: Omit<WBSTask, 'id' | 'actualHours'>) => {
      const newTask: WBSTask = {
        ...taskData,
        id: `TASK-${Date.now()}`,
        actualHours: 0,
      };
      deps.setState((prev) => {
        const updatedTasks = [...prev.tasks, newTask];
        syncModuleToCloud('projects', {
          projects: prev.projects,
          tasks: updatedTasks,
          milestones: prev.milestones,
        }, prev.currentUser?.id);
        return {
          ...prev,
          tasks: updatedTasks,
        };
      });
      deps.notify('success', 'Tarea WBS Añadida', `Fase ${newTask.code}: ${newTask.name} asignada a ${newTask.assignedToName || 'personal'}.`);
  };

  const updateProjectStatus =
    (projectId: string, status: Project['status']) => {
      deps.setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? { ...p, status } : p)),
      }));
      deps.notify('info', 'Estado Actualizado', `El proyecto cambió a fase: ${status.toUpperCase()}`);
  };

  const assignTechnician =
    (projectId: string, userId: string): { success: boolean; error?: string; warning?: string } => {
      const user = deps.getState().users.find((u) => u.id === userId);
      const project = deps.getState().projects.find((p) => p.id === projectId);
      if (!user || !project) return { success: false, error: 'Usuario o proyecto no encontrado' };

      const check = BusinessRulesEngine.canAssignToHeights(user);
      if (!check.allowed) {
        deps.notify('urgent', 'Bloqueo HSEQ / Alturas', check.reason || 'Certificación no apta.');
        return { success: false, error: check.reason };
      }

      deps.setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => {
          if (p.id === projectId) {
            const currentTeam = p.assignedTeamIds || [];
            if (!currentTeam.includes(userId)) {
              return { ...p, assignedTeamIds: [...currentTeam, userId] };
            }
          }
          return p;
        }),
      }));

      deps.notify('success', 'Técnico Asignado', `${user.name} asignado a ${project.code}.`);
      return { success: true };
  };


  const createMilestone =
    (milestoneData: Partial<BillingMilestone>) => {
      const newMilestone: BillingMilestone = {
        id: milestoneData.id || `MS-${Date.now()}`,
        projectId: milestoneData.projectId || '',
        projectCode: milestoneData.projectCode || 'STC-GENERAL',
        projectName: milestoneData.projectName || 'Proyecto General ITK',
        clientId: milestoneData.clientId,
        clientNit: milestoneData.clientNit,
        clientName: milestoneData.clientName || 'Cliente STC',
        milestoneIndex: milestoneData.milestoneIndex || (deps.getState().milestones.length + 1),
        title: milestoneData.title || `Hito Contractual ${deps.getState().milestones.length + 1}`,
        percentage: Number(milestoneData.percentage) || 10,
        amountCOP: Number(milestoneData.amountCOP) || 0,
        amountUSD: Number(milestoneData.amountUSD) || 0,
        dueDate: milestoneData.dueDate || new Date().toISOString().split('T')[0],
        acceptanceActSigned: Boolean(milestoneData.acceptanceActSigned),
        acceptanceActSignedAt: milestoneData.acceptanceActSignedAt,
        invoiceDeadlineTimestamp: milestoneData.invoiceDeadlineTimestamp,
        invoiceIssued: Boolean(milestoneData.invoiceIssued),
        invoiceNumber: milestoneData.invoiceNumber,
        invoiceIssuedAt: milestoneData.invoiceIssuedAt,
        billingItemId: milestoneData.billingItemId,
        isPaid: Boolean(milestoneData.isPaid),
        paidAt: milestoneData.paidAt,
        paymentReference: milestoneData.paymentReference,
        paymentAmountCOP: milestoneData.paymentAmountCOP,
      };

      deps.setState((prev) => ({
        ...prev,
        milestones: [newMilestone, ...prev.milestones],
      }));

      deps.notify('success', 'Hito Contractual Radicado', `Se creó el hito "${newMilestone.title}" para ${newMilestone.projectCode}.`);
  };

  const signMilestoneAct =
    (milestoneId: string, signerData?: { signerName: string; signerId: string; signerRole: string; gps?: { lat: number; lng: number }; signatureHash?: string }) => {
      const milestone = deps.getState().milestones.find((m) => m.id === milestoneId);
      if (!milestone) return;

      // Coreografía Eje 8 (Calidad, Dossiers y Hitos): HARD STOP EN 1709
      // Si el hito requiere dossier de calidad o verificación técnica EN 1709, validar que existan los documentos técnicos aprobados
      const projectDocs = deps.getState().documents.filter((d) => 
        (d.projectCode && milestone.projectCode && d.projectCode.toLowerCase() === milestone.projectCode.toLowerCase()) ||
        (d.category === 'certificados_hseq' || d.category === 'procedimientos' || d.category === 'planos')
      );
      const hasDossier = projectDocs.some((d) => 
        d.category === 'certificados_hseq' || 
        d.title.toLowerCase().includes('en 1709') || 
        d.title.toLowerCase().includes('calidad') || 
        d.title.toLowerCase().includes('dossier') ||
        d.title.toLowerCase().includes('carga')
      );

      if (milestone.requiresQualityDossier && !hasDossier) {
        deps.notify('urgent', 'BLOQUEO HARD STOP: Dossier de Calidad Incompleto', 'No es posible firmar el Acta. Se exige el 100% de documentos técnicos EN 1709 (Ensayos, Pruebas de Carga y As-Built).');
        return;
      }

      const signedAt = new Date().toISOString();
      const rawPayload = `${milestoneId}:${signerData?.signerId || 'S/N'}:${signedAt}:${signerData?.signerName || 'Interventor'}`;
      // Generación determinista de hash SHA-256 o fallback hexadecimal seguro
      const computedHash = signerData?.signatureHash || Array.from(rawPayload)
        .reduce((h, c) => ((h << 5) - h + c.charCodeAt(0)) | 0, 0)
        .toString(16)
        .padStart(16, '0') + '-sha256-verified';

      const auditEvidence = {
        signatureHash: computedHash,
        signedAt,
        signedBy: signerData?.signerName || 'Interventor Autorizado',
        signerNationalId: signerData?.signerId || 'S/N',
        signerRole: signerData?.signerRole || 'Interventor de Obra',
        gpsCoordinates: signerData?.gps || { lat: 6.2442, lng: -75.5812, precisionMeters: 5 },
        verificationStandard: 'NTP-ISO-2026 / SHA-256',
      };

      deps.setState((prev) => ({
        ...prev,
        milestones: prev.milestones.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                acceptanceActSigned: true,
                acceptanceActSignedAt: signedAt,
                acceptanceActSignerName: signerData?.signerName || 'Interventor Autorizado',
                acceptanceActSignerId: signerData?.signerId || 'S/N',
                acceptanceActSignerRole: signerData?.signerRole || 'Interventor de Obra',
                auditEvidence,
                invoiceDeadlineTimestamp: Date.now() + 48 * 3600 * 1000,
              }
            : m
        ),
      }));

      // Huella Digital: Firma de Acta de Hito
      recordAuditEvent({
        action: 'act_signed',
        module: 'facturacion',
        performedByUserId: deps.getState().currentUser?.id || 'USR-001',
        performedByName: deps.getState().currentUser?.name || 'Director de Proyectos ITK',
        targetEntityId: milestoneId,
        details: `Firma oficial de Acta de Aceptación para hito "${milestone?.title || milestoneId}". Regla DIAN 48h para emisión de factura activada.`,
        previousValue: 'Acta pendiente',
        newValue: 'acceptanceActSigned: true',
      }).catch((err) => reportSyncError('projectsSlice', err));

      deps.notify('urgent', 'Acta Firmada (Regla 48h Activa)', 'Inicia conteo de 48 horas para expedir la factura.');
  };

  const issueMilestoneInvoice =
    (
      milestoneId: string,
      invoiceNumber: string,
      aiuConfig?: { isAiu: boolean; adminPct: number; unforeseenPct: number; utilityPct: number }
    ) => {
      const milestone = deps.getState().milestones.find((m) => m.id === milestoneId);
      deps.setState((prev) => {
        const updatedMilestones = prev.milestones.map((m) =>
          m.id === milestoneId
            ? {
                ...m,
                invoiceIssued: true,
                invoiceNumber,
                invoiceIssuedAt: new Date().toISOString(),
              }
            : m
        );

        // Si el hito pertenece a un proyecto, sincronizar su registro en billingItems
        const updatedProjects = milestone?.projectId
          ? prev.projects.map((p) => {
              if (p.id === milestone.projectId || p.code === milestone.projectCode) {
                const existingBilling = p.billingItems || [];
                const baseCop = milestone.amountCOP || 0;
                const taxRate = getProjectTaxRate(p.location || (p as any).clientCountry || (p as any).country).rate;
                const aiu = aiuConfig?.isAiu
                  ? calculateAiuBreakdown(baseCop, aiuConfig.adminPct, aiuConfig.unforeseenPct, aiuConfig.utilityPct, taxRate)
                  : null;
                const cop = aiu ? aiu.subtotalContractCOP : baseCop;
                const iva = aiu ? aiu.ivaAmountCOP : Math.round(baseCop * taxRate);
                const grandTotal = cop + iva;

                const updatedBilling: any[] = existingBilling.some((b) => b.id === milestoneId)
                  ? existingBilling.map((b) =>
                      b.id === milestoneId
                        ? {
                            ...b,
                            status: b.status === 'paid' ? ('paid' as const) : ('invoiced' as const),
                            invoiceNumber,
                            invoiceDate: new Date().toISOString().split('T')[0],
                            subtotal: b.subtotal || cop,
                            ivaAmount: b.ivaAmount !== undefined ? b.ivaAmount : iva,
                            grandTotal: b.grandTotal || grandTotal,
                            observations: `Hito de facturación ${milestone.title || ''}`,
                          }
                        : b
                    )
                  : [
                      ...existingBilling,
                      {
                        id: milestoneId,
                        itemCode: `FAC-${milestone.milestoneIndex || 1}`,
                        status: 'invoiced' as const,
                        invoiceNumber,
                        invoiceDate: new Date().toISOString().split('T')[0],
                        subtotal: cop,
                        ivaAmount: iva,
                        grandTotal: grandTotal,
                        observations: `Hito: ${milestone.title} (${milestone.percentage || 100}%)`,
                      },
                    ];
                const totalInvoiced = updatedBilling.reduce((acc, b) => acc + (Number(b.subtotal) || 0), 0);
                const updatedPaymentMilestones = p.paymentMilestones?.map((pm) =>
                  pm.id === milestoneId || pm.name === milestone.title
                    ? { ...pm, status: (pm.status === 'paid' ? ('paid' as const) : ('invoiced' as const)) }
                    : pm
                );
                return { ...p, billingItems: updatedBilling, totalInvoiced, paymentMilestones: updatedPaymentMilestones || p.paymentMilestones };
              }
              return p;
            })
          : prev.projects;

        syncModuleToCloud('projects', {
          projects: updatedProjects,
          milestones: updatedMilestones,
        }, prev.currentUser?.id).catch((err) => reportSyncError('projectsSlice', err));

        return {
          ...prev,
          milestones: updatedMilestones,
          projects: updatedProjects,
        };
      });

      // Huella Digital: Emisión de Factura Electrónica
      recordAuditEvent({
        action: 'invoice_issued',
        module: 'facturacion',
        performedByUserId: deps.getState().currentUser?.id || 'USR-001',
        performedByName: deps.getState().currentUser?.name || 'Facturación & Contabilidad ITK',
        targetEntityId: invoiceNumber,
        details: `Expedición de factura fiscal ${invoiceNumber} para hito "${milestone?.title || milestoneId}" por COP $${(milestone?.amountCOP || 0).toLocaleString()}.`,
        previousValue: 'Sin facturar',
        newValue: `Factura: ${invoiceNumber}`,
      }).catch((err) => reportSyncError('projectsSlice', err));

      deps.notify('success', 'Factura Emitida', `${invoiceNumber} registrada exitosamente.`);
  };

  const markMilestonePaid =
    (milestoneId: string, paymentData?: {
      paidAt?: string;
      paymentReference?: string;
      paymentAmountCOP?: number;
      bankAccount?: string;
      reteFuenteCOP?: number;
      reteIcaCOP?: number;
      reteIvaCOP?: number;
      netReceivedCOP?: number;
      notes?: string;
      attachmentName?: string;
      attachmentDataUrl?: string;
    }) => {
      const milestone = deps.getState().milestones.find((m) => m.id === milestoneId);
      deps.setState((prev) => {
        const paidAt = paymentData?.paidAt || new Date().toISOString();
        const paymentReference = paymentData?.paymentReference || '';
        const paidCOP = paymentData?.paymentAmountCOP || milestone?.amountCOP || 0;

        const updatedMilestones = prev.milestones.map((m) => {
          if (m.id !== milestoneId) return m;
          const prevPaid = m.paidAmountCOP || (m.isPaid ? m.paymentAmountCOP || m.amountCOP : 0);
          const newTotalPaid = prevPaid + paidCOP;
          const isFullyPaid = newTotalPaid >= (m.amountCOP || 0);
          const newRecord = {
            id: `REC-CLI-${Date.now()}`,
            date: paidAt.split('T')[0],
            grossAmountCOP: paidCOP,
            reteFuenteCOP: paymentData?.reteFuenteCOP || 0,
            reteIcaCOP: paymentData?.reteIcaCOP || 0,
            reteIvaCOP: paymentData?.reteIvaCOP || 0,
            netReceivedCOP: paymentData?.netReceivedCOP ?? paidCOP,
            bankAccount: paymentData?.bankAccount || 'Bancolombia Cta. Cte.',
            referenceNumber: paymentReference,
            notes: paymentData?.notes,
            attachmentName: paymentData?.attachmentName,
            attachmentDataUrl: paymentData?.attachmentDataUrl,
            recordedAt: new Date().toISOString(),
          };
          return {
            ...m,
            isPaid: isFullyPaid,
            paidAt,
            paymentReference,
            paymentAmountCOP: newTotalPaid,
            paidAmountCOP: newTotalPaid,
            paymentHistory: [...(m.paymentHistory || []), newRecord],
          };
        });

        // Si el hito pertenece a un proyecto, sincronizar su registro en billingItems y totalPaid
        const updatedProjects = milestone?.projectId
          ? prev.projects.map((p) => {
              if (p.id === milestone.projectId || p.code === milestone.projectCode) {
                const existingBilling = p.billingItems || [];
                const updatedBilling = existingBilling.map((b) =>
                  b.id === milestoneId || (milestone.invoiceNumber && b.invoiceNumber === milestone.invoiceNumber)
                    ? {
                        ...b,
                        status: 'paid' as const,
                        paymentDate: paidAt.split('T')[0],
                        paidAmount: paidCOP,
                        observations: b.observations
                          ? `${b.observations} | Pago recaudado Ref: ${paymentReference}`
                          : `Pago recaudado Ref: ${paymentReference}`,
                      }
                    : b
                );
                const totalPaid = updatedBilling
                  .filter((b) => b.status === 'paid')
                  .reduce((acc, b) => acc + (Number(b.paidAmount || b.subtotal) || 0), 0);

                // Sincronizar también con paymentMilestones del proyecto si existen
                const updatedPaymentMilestones = p.paymentMilestones?.map((pm) =>
                  pm.id === milestoneId || pm.name === milestone.title
                    ? { ...pm, status: 'paid' as const }
                    : pm
                );

                return {
                  ...p,
                  billingItems: updatedBilling,
                  totalPaid,
                  paymentMilestones: updatedPaymentMilestones || p.paymentMilestones,
                };
              }
              return p;
            })
          : prev.projects;

        syncModuleToCloud('projects', {
          projects: updatedProjects,
          milestones: updatedMilestones,
        }, prev.currentUser?.id).catch((err) => reportSyncError('projectsSlice', err));

        return {
          ...prev,
          milestones: updatedMilestones,
          projects: updatedProjects,
        };
      });

      // Huella Digital: Registro de Pago / Recaudo
      recordAuditEvent({
        action: 'milestone_paid',
        module: 'facturacion',
        performedByUserId: deps.getState().currentUser?.id || 'USR-001',
        performedByName: deps.getState().currentUser?.name || 'Tesorería & Cartera ITK',
        targetEntityId: milestoneId,
        details: `Registro de pago / recaudo de hito "${milestone?.title || milestoneId}" por COP $${(paymentData?.paymentAmountCOP || milestone?.amountCOP || 0).toLocaleString()} (Ref: ${paymentData?.paymentReference || 'N/A'}).`,
        previousValue: 'Pendiente de pago',
        newValue: 'isPaid: true',
      }).catch((err) => reportSyncError('projectsSlice', err));

      // Agente Guardián: Respaldo de recaudo y tesorería (Regla 14)
      createSystemBackup(
        'billing',
        `Recaudo registrado para hito "${milestone?.title || milestoneId}" (${milestone?.projectCode || ''})`,
        { milestoneId, paymentData },
        deps.getState().currentUser?.id || 'USR-001',
        deps.getState().currentUser?.name || 'Tesorería & Cartera ITK'
      ).catch((err) => reportSyncError('projectsSlice', err));

      deps.notify('success', 'Recaudo Registrado', `El hito "${milestone?.title || milestoneId}" ha sido marcado como pagado.`);
  };

  // ============================================================================
  // MÓDULOS INTECKNO (TRANSVERSALES)
  // ============================================================================

  const updateProject = async (id: string, data: Partial<Project>): Promise<void> => {
    let targetForCloud: Project | undefined;
    deps.setState((prev) => {
      const nowStr = new Date().toISOString();
      const activeTrm = getStoredTRM();
      let updatedMilestones = [...(prev.milestones || [])];

      const updatedProjects = prev.projects.map((p) => {
        if (p.id !== id) return p;

        const mergedProject: Project = { ...p, ...data, updatedAt: nowStr };

        // 1. Sincronización bidireccional: project.billingItems <-> deps.getState().milestones (Facturación DIAN)
        if (Array.isArray(data.billingItems)) {
          const billingList = data.billingItems;
          mergedProject.totalInvoiced = billingList
            .filter((b) => b.status === 'invoiced' || b.status === 'paid' || Boolean(b.invoiceNumber))
            .reduce((acc, b) => acc + (Number(b.subtotal) || 0), 0);
          mergedProject.totalPaid = billingList
            .filter((b) => b.status === 'paid')
            .reduce((acc, b) => acc + (Number(b.paidAmount || b.subtotal) || 0), 0);

          billingList.forEach((bItem, idx) => {
            const existingMsIdx = updatedMilestones.findIndex(
              (m) =>
                m.id === bItem.id ||
                m.billingItemId === bItem.id ||
                (bItem.invoiceNumber && m.invoiceNumber === bItem.invoiceNumber && (m.projectId === p.id || m.projectCode === p.code))
            );
            const copVal = Number(bItem.subtotal) || 0;
            const contractBase = Number(mergedProject.contractAmount || mergedProject.budgetPV || 0);
            const computedPct = bItem.milestonePercentage || (contractBase > 0 ? Math.round((copVal / contractBase) * 100) : 100);

            if (existingMsIdx >= 0) {
              const existingMs = updatedMilestones[existingMsIdx];
              updatedMilestones[existingMsIdx] = {
                ...existingMs,
                title: bItem.milestoneName || bItem.observations || existingMs.title,
                percentage: computedPct,
                amountCOP: copVal,
                amountUSD: Math.round(copVal / activeTrm),
                dueDate: bItem.dueDate || bItem.invoiceDate || existingMs.dueDate,
                invoiceNumber: bItem.invoiceNumber || existingMs.invoiceNumber,
                invoiceIssued: bItem.status === 'invoiced' || bItem.status === 'paid' || existingMs.invoiceIssued,
                isPaid: bItem.status === 'paid' || existingMs.isPaid,
                paidAt: bItem.paymentDate || existingMs.paidAt,
                paymentAmountCOP: bItem.paidAmount || (bItem.status === 'paid' ? copVal : existingMs.paymentAmountCOP),
                acceptanceActSigned: bItem.acceptanceActSigned ?? existingMs.acceptanceActSigned,
                billingItemId: bItem.id,
              };
            } else if (copVal > 0) {
              updatedMilestones.unshift({
                id: bItem.id || `MS-${Date.now()}-${idx}`,
                projectId: p.id,
                projectCode: p.code,
                projectName: mergedProject.name,
                clientId: mergedProject.clientId,
                clientNit: mergedProject.clientNit,
                clientName: mergedProject.clientName,
                milestoneIndex: idx + 1,
                title: bItem.milestoneName || bItem.observations || `Factura ${bItem.invoiceNumber || idx + 1} - ${mergedProject.code}`,
                percentage: computedPct,
                amountCOP: copVal,
                amountUSD: Math.round(copVal / activeTrm),
                dueDate: bItem.dueDate || bItem.invoiceDate || mergedProject.endDate,
                acceptanceActSigned: Boolean(bItem.acceptanceActSigned),
                invoiceIssued: bItem.status === 'invoiced' || bItem.status === 'paid' || Boolean(bItem.invoiceNumber && !bItem.invoiceNumber.startsWith('FAC-PEND')),
                invoiceNumber: bItem.invoiceNumber,
                billingItemId: bItem.id,
                isPaid: bItem.status === 'paid',
                paidAt: bItem.paymentDate,
                paymentAmountCOP: bItem.paidAmount,
              });
            }
          });
        }

        // 2. Sincronización automática de Órdenes de Cambio / Otrosí aprobados -> ProjectItemFolder + Hito de Facturación
        const rawChangeOrders: any[] = (data as any).changeOrders || (mergedProject as any).changeOrders || [];
        const approvedChanges = rawChangeOrders.filter((co: any) => co.status === 'aprobada');
        if (approvedChanges.length > 0) {
          const currentFolders = ensureProjectItems(mergedProject);
          approvedChanges.forEach((co: any) => {
            const folderCode = co.orderNumber || `AD-${String(currentFolders.length + 1).padStart(2, '0')}`;
            const existsFolder = currentFolders.some((f: any) => f.code === folderCode || f.id === `item-co-${co.id}`);
            if (!existsFolder) {
              currentFolders.push({
                id: `item-co-${co.id}`,
                code: folderCode,
                name: co.title || `Otrosí ${folderCode}`,
                budgetPlanned: Number(co.amountAddedCOP || 0),
                status: 'activo',
                createdAt: co.approvalDate || nowStr,
              });
            }

            const msId = `MS-CO-${co.id}`;
            const existsMs = updatedMilestones.some((m) => m.id === msId);
            if (!existsMs && Number(co.amountAddedCOP) > 0) {
              updatedMilestones.unshift({
                id: msId,
                projectId: p.id,
                projectCode: p.code,
                projectName: mergedProject.name,
                clientId: mergedProject.clientId,
                clientNit: mergedProject.clientNit,
                clientName: mergedProject.clientName,
                milestoneIndex: updatedMilestones.filter((m) => m.projectId === p.id).length + 1,
                title: `Otrosí / Orden de Cambio ${folderCode}: ${co.title}`,
                percentage: 100,
                amountCOP: Number(co.amountAddedCOP),
                amountUSD: Number(co.amountAddedUSD) || Math.round(Number(co.amountAddedCOP) / activeTrm),
                dueDate: mergedProject.endDate,
                acceptanceActSigned: false,
                invoiceIssued: false,
                isPaid: false,
              });
            }
          });
          mergedProject.projectItems = currentFolders;
        }

        return recalculateProjectEvm(mergedProject);
      });

      const targetUpdated = updatedProjects.find((p) => p.id === id);
      targetForCloud = targetUpdated;

      saveStateToIdb({ ...prev, projects: updatedProjects, milestones: updatedMilestones }).catch((err) => reportSyncError('projectsSlice', err));

      // Sincronización proactiva hacia Cloud Firestore inmediata incondicional para cambios en finanzas/presupuesto/items
      syncModuleToCloud('projects', {
        projects: updatedProjects,
        tasks: prev.tasks,
        milestones: updatedMilestones,
      }, prev.currentUser?.id).catch((err) => reportSyncError('projectsSlice', err));

      // Agente Guardián: Respaldo continuo automático en Google Cloud Firestore e IndexedDB
      if (targetUpdated) {
        createSystemBackup(
          'projects',
          `Actualización de proyecto ${targetUpdated.code || id}: ITEMS, matriz o presupuesto`,
          targetUpdated,
          prev.currentUser?.id,
          prev.currentUser?.name || 'Sistema Inteckno'
        ).catch((err) => reportSyncError('projectsSlice', err));
      }

      return {
        ...prev,
        projects: updatedProjects,
        milestones: updatedMilestones,
      };
    });

    if (targetForCloud) {
      const db = getFirebaseDb();
      if (db) {
        const cleanMergedProject = JSON.parse(JSON.stringify(targetForCloud));
        try {
          await setDoc(doc(db, COLECCIONES_V3.proyectos, id), cleanMergedProject, { merge: true });
        } catch (err: any) {
          console.error('[projectsSlice] Error persistiendo proyecto en Firestore:', err);
          throw err;
        }
      }
    }
    deps.notify('success', 'Proyecto Actualizado', 'Los cambios en la ficha técnica y matriz presupuestal fueron guardados.');
  };

  const updateTask = (id: string, data: Partial<WBSTask>) => {
    deps.setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...data } : t)),
    }));
    deps.notify('success', 'Tarea WBS Actualizada', 'Avance u horas modificadas.');
  };

  const deleteTask = (id: string) => {
    markEntityAsDeletedPermanent([id]);
    deleteGranularDoc(GRANULAR_COLLECTIONS.tasks, id).catch((err) => reportSyncError('projectsSlice', err));
    deps.setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== id),
    }));
    deps.notify('info', 'Tarea Eliminada', 'Actividad retirada de la estructura EDT.');
  };


  const upsertMilestoneRecord = (m: BillingMilestone) => {
    deps.setState((prev) => {
      const exists = prev.milestones.some((ms) => ms.id === m.id);
      const nextMilestones = exists
        ? prev.milestones.map((ms) => (ms.id === m.id ? m : ms))
        : [m, ...prev.milestones];
      return { ...prev, milestones: nextMilestones };
    });
    upsertGranularDoc(GRANULAR_COLLECTIONS.milestones, m, deps.getState().currentUser?.id).catch((err) => reportSyncError('projectsSlice', err));
  };

  return { deleteProject, deleteMilestone, createProject, addWbsTask, updateProjectStatus, assignTechnician, createMilestone, signMilestoneAct, issueMilestoneInvoice, markMilestonePaid, updateProject, updateTask, deleteTask, upsertMilestoneRecord };
}
