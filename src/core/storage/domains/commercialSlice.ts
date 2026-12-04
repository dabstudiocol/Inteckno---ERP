import { doc, deleteDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../services/firebaseClient';
import { COLECCIONES_V3, oportunidadToFirestore } from '../../services/spanishSchemaV3';
import { getStoredTRM } from '../../services/trmService';

const safeLower = (v: unknown): string =>
  typeof v === 'string' ? v.toLowerCase() : v == null ? '' : String(v).toLowerCase();
import { checkThirdPartyCompliance } from '../../services/complianceGateService';
import type { DueDiligenceRecord } from '../../../types/compliance';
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
import { collection, getDocs, query, where } from 'firebase/firestore';
import { sincronizarApuHaciaProyecto, type PresupuestoApu } from '../../services/apuEngine';
import { awardOpportunityAtomic } from '../../services/atomicDomainTransactions';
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
import { templateManagerService } from '../../services/templateManagerService';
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


/**
 * Construye de forma determinista el payload de un Proyecto adjudicado desde una Oportunidad CRM.
 * Garantiza:
 * - Un Proyecto = Un Centro de Costos (`costCenter === code`, sin prefijo `CC-`).
 * - `costMatrix: []` (cero costos reales fabricados).
 * - `Precio != Costo`: nunca copia `contractAmount` ni `unitPrice` de cotización como costo planeado.
 */
export function buildAwardedProjectPayload(params: {
  opp: Opportunity;
  customData?: Partial<Project>;
  existingProjectCount: number;
  projectId?: string;
}): Project {
  const { opp, customData, existingProjectCount } = params;
  const projectSeq = existingProjectCount + 1;
  const currentYear = new Date().getFullYear();
  const regionCode = opp.country === 'México' ? 'CDMX' : opp.country === 'Bolivia' ? 'LPZ' : 'MED';
  const projectCode =
    customData?.code?.trim().toUpperCase() ||
    `PRJ-${currentYear}-${regionCode}-${String(projectSeq).padStart(2, '0')}`;
  const projectId = params.projectId || `PRJ-${Date.now()}`;

  const rawCostCenter = customData?.costCenter?.trim().toUpperCase();
  const normalizedCostCenter = rawCostCenter ? rawCostCenter.replace(/^CC-/, '') : projectCode;

  const offerBudgetObj =
    customData?.offerBudget && !Array.isArray(customData.offerBudget)
      ? customData.offerBudget
      : undefined;
  const plannedCostBaseline =
    offerBudgetObj?.totalBudgetedCost ??
    customData?.costBudgetBaseline ??
    customData?.budgetPV ??
    0;

  return {
    id: projectId,
    code: projectCode,
    name: customData?.name || opp.title,
    clientId: customData?.clientId || opp.clientId,
    opportunityId: opp.id,
    clientName: customData?.clientName || opp.clientName,
    lineOfBusiness:
      (customData?.lineOfBusiness as any) ||
      (safeLower(opp.title).includes('overhaul') ? 'Mantenimiento' : 'Montaje'),
    serviceType: customData?.serviceType || opp.cableType,
    status: 'kickoff',
    startDate: customData?.startDate || new Date().toISOString().split('T')[0],
    endDate: customData?.endDate || opp.expectedCloseDate,
    location: customData?.location || `${opp.country} (En sitio)`,
    costCenter: normalizedCostCenter === projectCode ? projectCode : normalizedCostCenter,
    budgetPV: plannedCostBaseline,
    costBudgetBaseline: plannedCostBaseline,
    actualCostAC: 0,
    committedCostPO: 0,
    earnedValueEV: 0,
    spi: 1.0,
    cpi: 1.0,
    cv: 0,
    totalInvoiced: 0,
    totalPaid: 0,
    projectLeaderId: customData?.projectLeaderId || '',
    projectLeaderName: customData?.projectLeaderName || '',
    supervisorId: customData?.supervisorId || customData?.projectLeaderId || '',
    supervisorName: customData?.supervisorName || customData?.projectLeaderName || '',
    assignedTeamIds:
      customData?.assignedTeamIds || (customData?.projectLeaderId ? [customData.projectLeaderId] : []),
    templateReused: Boolean(customData?.templateName),
    templateName: customData?.templateName || '',
    closedDossierSigned: false,
    liquidationSigned: false,
    lessonLearnedDone: false,
    clientNit: customData?.clientNit || opp.clientNit || opp.clientTaxId,
    clientCountry: customData?.clientCountry || opp.country,
    commercialContact: customData?.commercialContact,
    technicalContact: customData?.technicalContact,
    projectCategory: customData?.projectCategory,
    contractAmount: customData?.contractAmount,
    contractPrice: customData?.contractPrice ?? customData?.contractAmount,
    frozenQuotationVersion: customData?.frozenQuotationVersion,
    currency: customData?.currency || opp.currency || 'COP',
    billingMethod: customData?.billingMethod || 'fixed_price',
    paymentMilestones: customData?.paymentMilestones || opp.paymentMilestones,
    applicableRates: customData?.applicableRates,
    quoteCode: (customData as any)?.quoteCode || opp.quotations?.[0]?.code || '',
    contractCode: (customData as any)?.contractCode || '',
    costMatrix: [],
    offerBudget: (customData as any)?.offerBudget,
    projectItems:
      customData?.projectItems ||
      (((opp.quotations?.[0]?.items || (opp as any).items || []) as any[]).length > 0
        ? ((opp.quotations?.[0]?.items || (opp as any).items || []) as any[]).map((it: any, idx: number) => ({
            id: `item-${Date.now()}-${idx + 1}`,
            code: it.code || `ITEM ${String(idx + 1).padStart(2, '0')}`,
            name: it.name || it.description || `Alcance Contractual ${idx + 1}`,
            budgetPlanned: Number(it.budgetPlanned ?? 0),
            status: 'activo' as const,
            createdAt: new Date().toISOString(),
          }))
        : []),
  };
}

export function createCommercialActions(deps: ErpSliceDeps) {
  const deleteOpportunity =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      const target = deps.getState().opportunities.find((o) => o.id === id);
      if (target && deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'delete',
          collection: 'opportunities',
          entityName: `Oportunidad ${target.code}`,
          description: `Eliminación de cotización ${target.code} (${target.title})`,
          previousData: target,
        });
      }
      const db = getFirebaseDb();
      if (db) {
        deleteDoc(doc(db, COLECCIONES_V3.oportunidades, id)).catch((err) => reportSyncError('commercialSlice', err));
        deleteDoc(doc(db, 'opportunities', id)).catch(() => {});
        // Borrado en cascada de documentos por codigo/code + presupuestos APU, propuestas y contratos huérfanos vinculados
        void (async () => {
          try {
            const activeProjects = deps.getState().projects || [];
            const oppCode = target?.code || (target as any)?.codigo || '';
            const codeQueries = [
              getDocs(query(collection(db, COLECCIONES_V3.oportunidades), where('id', '==', id))),
              getDocs(query(collection(db, COLECCIONES_V3.oportunidades), where('codigo', '==', id))),
              ...(oppCode
                ? [
                    getDocs(query(collection(db, COLECCIONES_V3.oportunidades), where('codigo', '==', oppCode))),
                    getDocs(query(collection(db, COLECCIONES_V3.oportunidades), where('code', '==', oppCode))),
                  ]
                : []),
            ];
            const [apuSnap, propSnap, ctrSnap, ...codeSnaps] = await Promise.all([
              getDocs(query(collection(db, COLECCIONES_V3.presupuestosApu), where('oportunidadId', '==', id))),
              getDocs(query(collection(db, COLECCIONES_V3.propuestasComerciales), where('oportunidadId', '==', id))),
              getDocs(query(collection(db, COLECCIONES_V3.contratos), where('oportunidadId', '==', id))),
              ...codeQueries,
            ]);
            await Promise.all([
              ...codeSnaps.flatMap((s) => s.docs.map((d) => deleteDoc(d.ref))),
              ...apuSnap.docs.map((d) => deleteDoc(d.ref)),
              ...propSnap.docs.map((d) => deleteDoc(d.ref)),
              ...ctrSnap.docs
                .filter((d) => {
                  const pId = d.data()?.proyectoId;
                  return !pId || !activeProjects.some((p) => p.id === pId || p.code === pId);
                })
                .map((d) => deleteDoc(d.ref)),
            ]);
          } catch (err) {
            reportSyncError('commercialSlice', err);
          }
        })();
      }
      deps.setState((prev) => ({
        ...prev,
        opportunities: prev.opportunities.filter((o) => o.id !== id),
        // Eliminación en cascada de contactos creados exclusivamente por esta oportunidad para evitar contactos huérfanos
        contacts: prev.contacts.filter((c) => {
          const shouldRemove =
            c.opportunityId === id ||
            Boolean(target?.code && c.opportunityCode === target.code) ||
            Boolean(target?.code && c.notes?.includes(`desde la oportunidad ${target.code}`));
          if (shouldRemove) {
            deleteGranularDoc(GRANULAR_COLLECTIONS.contacts, c.id).catch((err) => reportSyncError('commercialSlice', err));
            return false;
          }
          return true;
        }),
      }));
      deps.notify('info', 'Oportunidad Eliminada', 'La cotización/oportunidad y sus contactos temporales vinculados han sido retirados.');
  };

  const deleteContact =
    (id: string) => {
      markEntityAsDeletedPermanent([id]);
      const target = deps.getState().contacts.find((c) => c.id === id);
      if (target && deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'delete',
          collection: 'contacts',
          entityName: `Contacto ${target.name}`,
          description: `Eliminación del contacto ${target.name} (${target.company})`,
          previousData: target,
        });
      }
      deleteGranularDoc(COLECCIONES_V3.terceros, id).catch((err) => reportSyncError('commercialSlice', err));
      if (GRANULAR_COLLECTIONS.contacts !== COLECCIONES_V3.terceros) {
        deleteGranularDoc(GRANULAR_COLLECTIONS.contacts, id).catch(() => {});
      }
      deleteGranularDoc('crm_contacts', id).catch(() => {});
      deleteGranularDoc('contacts', id).catch(() => {});
      deps.setState((prev) => ({
        ...prev,
        contacts: prev.contacts.filter((c) => c.id !== id),
      }));
      deps.notify('info', 'Contacto Eliminado', 'El cliente/contacto ha sido retirado del CRM.');
  };


  const createOpportunity =
    (oppData: Omit<Opportunity, 'id' | 'code' | 'createdAt'>): Opportunity => {
      const code = `OPP-2026-${String(deps.getState().opportunities.length + 1).padStart(3, '0')}`;
      const newOpp: Opportunity = {
        ...oppData,
        id: `OPO-${Date.now()}`,
        code,
        createdAt: new Date().toISOString().split('T')[0],
      };

      // Si se ingresó cliente y no existe en contactos, agregar automáticamente
      const clientName = oppData.clientName?.trim();
      const clientEmail = oppData.clientEmail?.trim();
      const clientPhone = oppData.clientPhone?.trim();

      const contactExists = deps.getState().contacts.some(
        (c) =>
          (clientEmail && safeLower(c.email) === safeLower(clientEmail)) ||
          safeLower(c.company) === safeLower(clientName)
      );

      let newContact: CRMContact | null = null;
      if (!contactExists && clientName) {
        newContact = {
          id: `CNT-${Date.now()}`,
          name: oppData.clientContactPerson?.trim() || clientName,
          company: clientName,
          role: 'Contacto Comercial / Operador STC',
          email: clientEmail || '',
          phone: clientPhone || '',
          stcSystem: oppData.cableType || 'Sistema Teleférico',
          country: oppData.country || 'Colombia',
          opportunityId: newOpp.id,
          opportunityCode: code,
          notes: `Registrado automáticamente desde la oportunidad ${code}: ${oppData.title}`,
        };
        newOpp.contactId = newContact.id;
      }

      deps.setState((prev) => ({
        ...prev,
        opportunities: [newOpp, ...prev.opportunities],
        contacts: newContact ? [newContact, ...prev.contacts] : prev.contacts,
      }));

      upsertGranularDoc(
        COLECCIONES_V3.oportunidades,
        { ...oportunidadToFirestore(newOpp), id: newOpp.id },
        deps.getState().currentUser?.id
      ).catch((err) => {
        console.error('[createOpportunity] Error persistiendo oportunidad en Firestore:', err);
      });
      if (newContact) {
        upsertGranularDoc(COLECCIONES_V3.terceros, newContact, deps.getState().currentUser?.id).catch((err) => {
          console.error('[createOpportunity] Error persistiendo contacto en Firestore:', err);
        });
      }

      deps.notify(
        'success',
        'Oportunidad Creada',
        `${code}: ${oppData.title} registrada en el pipeline${newContact ? ' y cliente añadido a Contactos.' : '.'}`
      );
      return newOpp;
  };

  const awardOpportunity =
    (
      oppId: string,
      customData?: Partial<Project>,
      options?: { dueDiligenceRecords?: DueDiligenceRecord[] }
    ): { success: boolean; projectId?: string; projectCode?: string } => {
      const opp = deps.getState().opportunities.find((o) => o.id === oppId);
      if (!opp) return { success: false };

      if (options?.dueDiligenceRecords) {
        const clientId = customData?.clientId || opp.clientId || '';
        const clientNit = (customData?.clientNit || opp.clientNit || opp.clientTaxId || '').trim();
        const matched = options.dueDiligenceRecords.find(
          (r) =>
            (clientId && (r.entityId === clientId || r.entityDocument === clientId)) ||
            (clientNit && (r.entityId === clientNit || r.entityDocument === clientNit))
        );
        const keyToVerify = matched?.entityId || clientId || clientNit;
        const gate = checkThirdPartyCompliance(keyToVerify, options.dueDiligenceRecords);
        if (!gate.allowed) {
          deps.notify(
            'urgent',
            'Bloqueo SAGRILAFT / PTEE',
            gate.reason || 'La contraparte no cuenta con Debida Diligencia APROBADA y vigente.'
          );
          return { success: false };
        }
      }

      const newProject = buildAwardedProjectPayload({
        opp,
        customData,
        existingProjectCount: deps.getState().projects.length,
      });
      const projectId = newProject.id;
      const projectCode = newProject.code;

      // Crear Hitos de Facturación a partir de los hitos comerciales pactados o hito inicial contractual
      const milestonesToUse = customData?.paymentMilestones || opp.paymentMilestones;
      const initialContractCOP = newProject.contractAmount || newProject.budgetPV || 0;
      let initialMilestones: BillingMilestone[] = [];
      if (milestonesToUse && milestonesToUse.length > 0) {
        initialMilestones = milestonesToUse.map((m, idx) => ({
          id: m.id || `M-${Date.now()}-${idx + 1}`,
          projectId,
          projectCode,
          projectName: newProject.name,
          clientId: newProject.clientId,
          clientNit: newProject.clientNit,
          clientName: newProject.clientName,
          milestoneIndex: idx + 1,
          title: m.name || `Hito ${idx + 1}: Facturación contractual`,
          percentage: m.percentage,
          amountCOP: m.amount,
          amountUSD: Math.round(m.amount / (getStoredTRM())),
          dueDate: newProject.endDate,
          acceptanceActSigned: false,
          invoiceIssued: m.status === 'invoiced' || m.status === 'paid',
          isPaid: m.status === 'paid',
        }));
      } else if (initialContractCOP > 0) {
        initialMilestones = [
          {
            id: `M-${Date.now()}-1`,
            projectId,
            projectCode,
            projectName: newProject.name,
            clientId: newProject.clientId,
            clientNit: newProject.clientNit,
            clientName: newProject.clientName,
            milestoneIndex: 1,
            title: `Hito 1: Facturación contractual - ${newProject.name}`,
            percentage: 100,
            amountCOP: initialContractCOP,
            amountUSD: Math.round(initialContractCOP / (getStoredTRM())),
            dueDate: newProject.endDate,
            acceptanceActSigned: false,
            invoiceIssued: false,
            isPaid: false,
          },
        ];
      }

      const initialBillingItems: ProjectBillingItem[] = initialMilestones.map((m) => {
        const cop = m.amountCOP || 0;
        const taxRate = getProjectTaxRate(newProject.location || (newProject as any).clientCountry).rate;
        const iva = Math.round(cop * taxRate);
        return {
          id: m.id,
          itemCode: `HITO-${m.milestoneIndex}`,
          invoiceDate: m.dueDate || new Date().toISOString().split('T')[0],
          invoiceNumber: m.invoiceNumber || `FAC-PEND-${m.milestoneIndex}`,
          subtotal: cop,
          ivaAmount: iva,
          grandTotal: cop + iva,
          observations: `Hito comercial: ${m.title} (${m.percentage}%)`,
          milestoneName: m.title,
          milestonePercentage: m.percentage,
          dueDate: m.dueDate,
          status: m.isPaid ? 'paid' : m.invoiceIssued ? 'invoiced' : 'pending',
          acceptanceActSigned: m.acceptanceActSigned,
        };
      });
      newProject.billingItems = customData?.billingItems || initialBillingItems;

      // Inyectar Estructura WBS únicamente si el usuario seleccionó explícitamente una Plantilla Maestra Inteckno
      const allTemplates = templateManagerService.getWbsTemplates();
      const targetFamilyName = (customData?.templateName || '').trim();
      const matchedTpl = targetFamilyName
        ? allTemplates.find((t) =>
            safeLower(t.title).includes(safeLower(targetFamilyName)) ||
            safeLower(targetFamilyName).includes(safeLower(t.title))
          )
        : undefined;

      const standardTasks: WBSTask[] = (matchedTpl?.tasks && matchedTpl.tasks.length > 0)
        ? matchedTpl.tasks.map((t, idx) => ({
            id: `TASK-${Date.now()}-${idx + 1}`,
            projectId,
            code: t.code,
            name: t.name,
            plannedHours: t.plannedHours || 0,
            actualHours: 0,
            progressPct: 0,
            isCriticalPath: t.isCriticalPath ?? true,
            predecessors: t.predecessors || [],
            status: 'pending',
            assignedToName: t.assignedRole || newProject.supervisorName || '',
          }))
        : [];

      deps.setState((prev) => ({
        ...prev,
        // Preservar la oportunidad en el CRM con stage 'awarded' y enlace al proyecto
        opportunities: prev.opportunities.map((o) =>
          o.id === oppId
            ? {
                ...o,
                stage: 'awarded' as const,
                awardedProjectId: projectId,
              }
            : o
        ),
        projects: [newProject, ...prev.projects],
        tasks: [...standardTasks, ...prev.tasks],
        milestones: [...initialMilestones, ...prev.milestones],
        activeModuleId: 'proyectos',
      }));

      // Transacción Atómica T1: Oportunidad -> Contrato + Proyecto + WBS + Costos + Hitos + Audit Logs
      const actor = deps.getState().currentUser;
      const matchedDdId = options?.dueDiligenceRecords?.find(
        (r) =>
          (newProject.clientId && (r.entityId === newProject.clientId || r.entityDocument === newProject.clientId)) ||
          (newProject.clientNit && (r.entityId === newProject.clientNit || r.entityDocument === newProject.clientNit))
      )?.id;

      // Sincronizar automáticamente Presupuesto APU/AIU -> Consolidado de Oferta y Carpetas ITEM & Costos
      const db = getFirebaseDb();
      if (db) {
        void (async () => {
          try {
            const apuSnap = await getDocs(
              query(collection(db, COLECCIONES_V3.presupuestosApu), where('oportunidadId', '==', oppId))
            );
            if (!apuSnap.empty) {
              const apuDoc = apuSnap.docs[0];
              const apuData = { id: apuDoc.id, ...(apuDoc.data() as any) } as PresupuestoApu;
              const synced = await sincronizarApuHaciaProyecto(projectId, opp, apuData);
              deps.setState((prev) => ({
                ...prev,
                projects: prev.projects.map((p) =>
                  p.id === projectId
                    ? {
                        ...p,
                        budgetPV: synced.proyectoPatch.budgetPV,
                        contractAmount: synced.proyectoPatch.contractAmount,
                        leaderId: synced.proyectoPatch.leaderId || (p as any).leaderId,
                        leaderName: synced.proyectoPatch.leaderName || (p as any).leaderName,
                        offerBudget: synced.offerBudget as any,
                        projectItems: synced.projectItems as any,
                        costMatrix: synced.costMatrix as any,
                      }
                    : p
                ),
              }));
            }
          } catch {
            // Silencioso si no hay APU previo
          }
        })();
      }

      awardOpportunityAtomic({
        opportunityId: oppId,
        project: newProject as unknown as Record<string, unknown> & { id: string; code?: string; name: string; budgetPV?: number; contractAmount?: number },
        wbsTasks: standardTasks as unknown as Array<Record<string, unknown> & { id: string; plannedHours?: number }>,
        costItems: ((newProject as any).costMatrix || []).map((ci: any, idx: number) => ({
          ...ci,
          id: ci.id || `ci-${projectId}-${idx + 1}`,
          itemCode: ci.itemCode || ci.code || `ITEM-${idx + 1}`,
          costType: ci.costType === 'indirecto' ? 'indirecto' : 'directo',
          plannedTotal: Number(ci.plannedTotal || ci.budgetedCost || 0),
        })),
        milestones: initialMilestones as unknown as Array<Record<string, unknown> & { id: string }>,
        dueDiligenceDocId: matchedDdId,
        actorId: actor?.id || 'system',
        actorName: actor?.name || 'Sistema Inteckno',
      })
        .then((res) => {
          if (!res.ok) {
            reportSyncError('commercialSlice:T1', new Error(res.userMessage));
            return;
          }
          if (res.data.projectCode && res.data.projectCode !== projectCode) {
            deps.setState((prev) => ({
              ...prev,
              projects: prev.projects.map((p) =>
                p.id === projectId
                  ? { ...p, code: res.data.projectCode, costCenter: res.data.projectCode }
                  : p
              ),
              milestones: prev.milestones.map((m) =>
                m.projectId === projectId ? { ...m, projectCode: res.data.projectCode } : m
              ),
            }));
          }
        })
        .catch((err) => reportSyncError('commercialSlice:T1', err));

      // Agente Guardián: Respaldo continuo al adjudicar proyecto (Regla 14)
      createSystemBackup(
        'projects',
        `Adjudicación de oportunidad comercial: Creación de proyecto ${projectCode} (${newProject.name})`,
        newProject,
        deps.getState().currentUser?.id,
        deps.getState().currentUser?.name || 'Sistema Inteckno'
      ).catch((err) => reportSyncError('commercialSlice', err));

      deps.notify(
        'success',
        '¡Oportunidad Adjudicada!',
        `Se creó automáticamente el proyecto ${projectCode} (${newProject.name}) con su traza contractual completa.`
      );

      return { success: true, projectId, projectCode };
  };

  const createContact =
    (contactData: Omit<CRMContact, 'id'>) => {
      const newContact: CRMContact = {
        ...contactData,
        id: `CNT-${Date.now()}`,
      };
      if (deps.getState().currentUser) {
        undoRedoService.recordAction({
          userId: deps.getState().currentUser.id,
          userName: deps.getState().currentUser.name,
          actionType: 'create',
          collection: 'contacts',
          entityName: `Contacto ${newContact.name}`,
          description: `Creación del contacto ${newContact.name} (${newContact.company})`,
          newData: newContact,
        });
      }
      deps.setState((prev) => ({
        ...prev,
        contacts: [newContact, ...prev.contacts],
      }));
      deps.notify('success', 'Contacto Creado', `${contactData.name} (${contactData.company}) guardado.`);
  };

  // ============================================================================
  // PROYECTOS & WBS
  // ============================================================================

  const updateOpportunity = (id: string, data: Partial<Opportunity>) => {
    let updatedOpp: Opportunity | undefined;
    deps.setState((prev) => ({
      ...prev,
      opportunities: prev.opportunities.map((o) => {
        if (o.id === id || o.code === id || (o as any).codigo === id) {
          updatedOpp = { ...o, ...data };
          return updatedOpp;
        }
        return o;
      }),
    }));
    if (updatedOpp) {
      upsertGranularDoc(
        COLECCIONES_V3.oportunidades,
        { ...oportunidadToFirestore(updatedOpp), id: updatedOpp.id },
        deps.getState().currentUser?.id
      ).catch((err) => reportSyncError('commercialSlice', err));
    }
    deps.notify('success', 'Oportunidad Actualizada', 'Datos comerciales guardados.');
  };


  const updateContact = (id: string, data: Partial<CRMContact>) => {
    deps.setState((prev) => ({
      ...prev,
      contacts: prev.contacts.map((c) => (c.id === id ? { ...c, ...data } : c)),
    }));
    deps.notify('success', 'Contacto Actualizado', 'Ficha de contacto modificada.');
  };

  return { deleteOpportunity, deleteContact, createOpportunity, awardOpportunity, createContact, updateOpportunity, updateContact };
}
