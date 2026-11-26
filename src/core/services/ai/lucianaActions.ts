import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../firebaseClient';
import { getStoredTRM } from '../trmService';
import { canUserAccessModule } from '../../auth/rbac';
import { getM365Config, isM365TokenExpired, syncEventToMicrosoftGraph, getOutlookWebComposeUrl, generateTeamsLink } from '../m365Sync';
import type { CalendarEvent, TodoItem, ExpenseEntry, InternalRequisition, Product, DocumentItem } from '../../../types';
import type { LucianaAction, LucianaContext, LucianaStoreHandlers } from './aiTypes';
import { cleanSpecialChars, getSystemDate, findScheduleConflicts, findNextAvailableSlot } from '../scheduleUtils';

export async function executeLucianaAction(
  action: LucianaAction,
  context: LucianaContext,
  handlers: LucianaStoreHandlers
): Promise<{
  success: boolean;
  targetModule: string;
  description: string;
  errorReason?: string;
  data?: any;
  m365Synced?: boolean;
  teamsMeetingUrl?: string;
  outlookWebLink?: string;
  outlookWebComposeUrl?: string;
}> {
  const { currentUser, projects } = context;

  // 1. Verificación de permisos RBAC
  const hasAccess = canUserAccessModule(currentUser.role, action.targetModule);
  if (!hasAccess) {
    return {
      success: false,
      targetModule: action.targetModule,
      description: action.description,
      errorReason: `Tu rol actual (${currentUser.roleLabel}) no tiene permisos asignados para realizar acciones en el módulo de ${action.targetModule}.`,
    };
  }

  try {
    switch (action.type) {
      case 'create_calendar_event': {
        const p = action.parameters;
        const prj = projects.find((prj) => prj.code === p.projectCode) || projects[0];

        const isVirtual = p.meetingMethod === 'virtual';
        const teamsUrl = isVirtual ? p.teamsMeetingUrl || generateTeamsLink() : undefined;
        const startTime = p.startTime || '08:00 AM';
        const endTime = p.endTime || '09:00 AM';

        // VALIDACIÓN DE MEMORIA COLECTIVA / CRUCE DE HORARIOS
        const attendeeIds = p.attendeeIds || [currentUser.id];
        const allEvts = context.calendarEvents || [];
        const conflicts = findScheduleConflicts(
          allEvts,
          context.users,
          p.date,
          startTime,
          endTime,
          attendeeIds,
          p.isOvernight
        );

        if (conflicts.length > 0) {
          const firstConf = conflicts[0];
          return {
            success: false,
            targetModule: 'calendario',
            description: `Conflicto detectado: ${firstConf.userName} ya tiene "${firstConf.conflictingEventTitle}" (${firstConf.conflictingTime})`,
            errorReason: `Memoria colectiva STC: ${firstConf.userName} ya se encuentra ocupado(a) en ese periodo de tiempo con la reunión "${firstConf.conflictingEventTitle}" (${firstConf.conflictingTime}). No se pueden agendar reuniones solapadas.`,
          };
        }

        const timeStr = `${startTime} - ${endTime}${p.isOvernight ? ' (+1 día nocturno)' : ''}`;

        const fullEvt: CalendarEvent = {
          id: `EVT-${Date.now()}`,
          title: cleanSpecialChars(p.title || 'Reunión acordada con LUC-IA-NA'),
          date: p.date,
          time: timeStr,
          startTime: p.startTime || '08:00 AM',
          endTime: p.endTime || '09:00 AM',
          type: p.type || 'comite_gerencial',
          isOvernight: !!p.isOvernight,
          location: isVirtual
            ? 'Microsoft Teams Corporativo (@inteckno.com)'
            : p.location || 'Sede Inteckno STC',
          projectCode: prj?.code || 'PRJ-2026-MED-K',
          projectName: prj?.name || 'Proyecto STC',
          creatorId: currentUser.id,
          attendeeIds: p.attendeeIds || [currentUser.id],
          attendees: p.attendeeNames || [currentUser.name],
          meetingMethod: isVirtual ? 'virtual' : 'presencial',
          teamsMeetingUrl: teamsUrl,
          reminderMinutes: 15,
          description: cleanSpecialChars(p.description || 'Agendado automáticamente por LUC-IA-NA'),
          syncStatus: 'local_only',
          lastSyncedAt: new Date().toISOString(),
        };

        // Comprobar sincronización con Microsoft 365
        const m365Config = getM365Config();
        let m365Synced = false;
        let outlookWebLink: string | undefined = undefined;
        let syncNotice = '';

        if (m365Config.accessToken && !isM365TokenExpired()) {
          try {
            const graphResult = await syncEventToMicrosoftGraph(fullEvt, context.users);
            if (graphResult.success) {
              m365Synced = true;
              fullEvt.syncStatus = 'synced_m365';
              fullEvt.m365EventId = graphResult.m365EventId;
              if (graphResult.teamsMeetingUrl) {
                fullEvt.teamsMeetingUrl = graphResult.teamsMeetingUrl;
              }
              outlookWebLink = graphResult.outlookWebLink;
              syncNotice = ' Sincronizado en tiempo real con Microsoft Teams y Outlook.';
            }
          } catch (err) {
            console.warn('Error sincronizando con Microsoft Graph:', err);
          }
        }

        handlers.createCalendarEvent(fullEvt);

        const outlookWebComposeUrl = getOutlookWebComposeUrl(fullEvt, context.users);

        return {
          success: true,
          targetModule: 'calendario',
          description: `Evento "${fullEvt.title}" agendado en el ERP para el ${fullEvt.date} (${fullEvt.startTime}).${syncNotice}`,
          data: fullEvt,
          m365Synced,
          teamsMeetingUrl: fullEvt.teamsMeetingUrl,
          outlookWebLink,
          outlookWebComposeUrl,
        };
      }

      case 'delete_calendar_event': {
        const eventId = action.parameters.eventId;
        const eventTitle = action.parameters.title;
        const allEvts = context.calendarEvents || [];
        const found =
          allEvts.find((e) => e.id === eventId) ||
          (eventTitle
            ? allEvts.find((e) => e.title.toLowerCase().includes(eventTitle.toLowerCase()))
            : undefined);

        if (found) {
          handlers.deleteCalendarEvent(found.id);
          return {
            success: true,
            targetModule: 'calendario',
            description: `Se retiró del calendario la reunión "${found.title}" (${found.date})`,
            data: found,
          };
        } else if (eventId) {
          handlers.deleteCalendarEvent(eventId);
          return {
            success: true,
            targetModule: 'calendario',
            description: `Se retiró el evento del calendario`,
          };
        }
        return {
          success: false,
          targetModule: 'calendario',
          description: `No se encontró la reunión indicada para eliminar`,
        };
      }

      case 'clear_calendar_events_by_date': {
        const sysDate = getSystemDate();
        const targetDate = action.parameters.date || sysDate.tomorrowStr;
        const allEvts = context.calendarEvents || [];
        const matchingEvts = allEvts.filter((e) => e.date === targetDate);

        if (matchingEvts.length > 0) {
          matchingEvts.forEach((e) => {
            handlers.deleteCalendarEvent(e.id);
          });
          return {
            success: true,
            targetModule: 'calendario',
            description: `Se cancelaron y retiraron ${matchingEvts.length} reunión(es) del ${targetDate}`,
            data: matchingEvts,
          };
        }

        return {
          success: true,
          targetModule: 'calendario',
          description: `Tu agenda del ${targetDate} ya se encuentra completamente libre`,
        };
      }

      case 'navigate_module': {
        const modId = action.parameters.moduleId || action.targetModule;
        handlers.setActiveModule(modId);
        return {
          success: true,
          targetModule: modId,
          description: `Navegación al módulo "${modId}"`,
        };
      }

      case 'create_todo': {
        const p = action.parameters;
        const checklistItems = Array.isArray(p.checklist)
          ? p.checklist.map((item: any, idx: number) => ({
              id: `chk-${Date.now()}-${idx}`,
              text: typeof item === 'string' ? item : item.text || String(item),
              completed: false,
            }))
          : undefined;

        handlers.addTodo(
          cleanSpecialChars(p.title || 'Tarea asignada por LUC-IA-NA'),
          p.priority || 'media',
          p.dueDate || context.currentDate || getSystemDate().dateStr,
          p.assignedToUserId || currentUser.id,
          p.assignedToName || currentUser.name,
          p.projectCode,
          p.notes,
          {
            category: p.category || 'Operativa de Campo',
            checklist: checklistItems,
            generatedByLuciana: true,
            lucianaSourceContext: p.sourceContext || 'Asistente LUC-IA-NA',
            status: 'pendiente',
          }
        );
        return {
          success: true,
          targetModule: 'actividades',
          description: `Tarea "${p.title}" registrada con éxito con desglose técnico`,
        };
      }

      case 'submit_expense': {
        if (handlers.submitExpense) {
          const p = action.parameters;
          const prj = projects.find((pr) => pr.code === p.projectCode) || projects[0];
          handlers.submitExpense({
            date: p.date || context.currentDate || getSystemDate().dateStr,
            category: p.category || 'otros',
            categoryLabel: p.category || 'Otros Gastos',
            costCenter: prj?.costCenter || 'CC-OPERACIONES',
            amount: Number(p.amount) || 0,
            currency: 'COP',
            description: cleanSpecialChars(p.description || 'Gasto registrado por LUC-IA-NA'),
            projectCode: p.projectCode || projects[0]?.code,
            userId: currentUser.id,
            userName: currentUser.name,
          });
          return {
            success: true,
            targetModule: 'gastos',
            description: `Gasto de $${Number(p.amount || 0).toLocaleString('es-CO')} COP registrado para legalización`,
          };
        }
        return { success: false, targetModule: 'gastos', description: 'Operación no soportada en este perfil' };
      }

      case 'create_requisition': {
        if (handlers.createRequisition) {
          const p = action.parameters;
          const res = handlers.createRequisition({
            projectId: projects[0]?.id || 'PRJ-1',
            projectCode: p.projectCode || projects[0]?.code,
            projectName: projects[0]?.name || 'Proyecto STC',
            requestedBy: currentUser.id,
            requestedByName: currentUser.name,
            items: [
              {
                id: `req-item-${Date.now()}`,
                description: cleanSpecialChars(p.itemDescription || 'Material técnico STC'),
                quantity: Number(p.quantity) || 1,
                unit: 'UND',
                estimatedUnitCostCOP: 0,
                estimatedUnitCostUSD: 0,
              },
            ],
            notes: 'Requisición generada por LUC-IA-NA',
          });
          return {
            success: true,
            targetModule: 'compras',
            description: `Requisición interna creada exitosamente`,
            data: res,
          };
        }
        return { success: false, targetModule: 'compras', description: 'Operación no soportada' };
      }

      case 'send_chat_message': {
        if (handlers.addChatMessage) {
          const p = action.parameters;
          handlers.addChatMessage(p.channel || 'general', cleanSpecialChars(p.text || ''));
          return {
            success: true,
            targetModule: 'conversaciones',
            description: `Mensaje enviado al canal ${p.channel || 'general'}`,
          };
        }
        return { success: false, targetModule: 'conversaciones', description: 'Operación no soportada' };
      }

      case 'create_opportunity': {
        if (handlers.createOpportunity) {
          const p = action.parameters;
          const currency = p.currency || 'COP';
          const estVal = Number(p.estimatedValue) || 45000000;
          const oppData = {
            title: cleanSpecialChars(p.title || 'Nueva Oportunidad STC'),
            clientId: p.clientId || `CLI-${Date.now()}`,
            clientName: cleanSpecialChars(p.clientName || 'Cliente Prospecto STC'),
            clientContactPerson: p.clientContactPerson || '',
            clientEmail: p.clientEmail || '',
            clientPhone: p.clientPhone || '',
            cableType: p.cableType || 'Cable Portador / Tractor STC',
            country: p.country || 'Colombia',
            currency,
            estimatedValue: estVal,
            estimatedValueUSD: currency === 'COP' ? Math.round(estVal / getStoredTRM()) : estVal,
            probabilityPct: Number(p.probabilityPct) || 70,
            stage: p.stage || 'propuesta_tecnica_economica',
            expectedCloseDate: p.expectedCloseDate || getSystemDate().tomorrowStr,
            technicalSpecs: p.technicalSpecs || 'Estructurado con asistencia de LUC-IA-NA',
            assignedOwnerId: currentUser.id,
            assignedOwnerName: currentUser.name,
          };
          const created = handlers.createOpportunity(oppData);
          return {
            success: true,
            targetModule: 'crm',
            description: `Oportunidad "${oppData.title}" creada en CRM para ${oppData.clientName} (${oppData.currency} $${oppData.estimatedValue.toLocaleString()})`,
            data: created,
          };
        }
        return { success: false, targetModule: 'crm', description: 'Operación no soportada en este perfil' };
      }

      case 'create_contact': {
        if (handlers.createContact) {
          const p = action.parameters;
          const contactData = {
            name: cleanSpecialChars(p.name || 'Nuevo Contacto'),
            company: cleanSpecialChars(p.company || 'Empresa Operadora STC'),
            role: cleanSpecialChars(p.role || 'Contacto Clave'),
            email: p.email || '',
            phone: p.phone || '',
            country: p.country || 'Colombia',
            notes: cleanSpecialChars(p.notes || 'Registrado por LUC-IA-NA'),
            systemType: p.systemType || 'Teleférico / Metrocable',
          };
          handlers.createContact(contactData);
          return {
            success: true,
            targetModule: 'contactos',
            description: `Contacto "${contactData.name}" (${contactData.company}) guardado en el directorio comercial`,
            data: contactData,
          };
        }
        return { success: false, targetModule: 'contactos', description: 'Operación no soportada' };
      }

      case 'submit_ddr': {
        if (handlers.submitDDR) {
          const p = action.parameters;
          const prj = projects.find((pr) => pr.code === p.projectCode) || projects[0];
          const ddrData = {
            projectId: prj?.id || 'PRJ-1',
            projectCode: prj?.code || 'PRJ-2026-MED-K',
            projectName: prj?.name || 'Proyecto STC',
            date: p.date || context.currentDate || getSystemDate().dateStr,
            reporterId: currentUser.id,
            reporterName: currentUser.name,
            weather: p.weather || 'despejado',
            workHeightsAuthorized: p.workHeightsAuthorized !== false,
            activitiesDone: cleanSpecialChars(p.activitiesDone || 'Inspección técnica y labores en campo'),
            progressDeltaPct: Number(p.progressDeltaPct) || 2,
            teamPresent: Array.isArray(p.teamPresent) ? p.teamPresent : [currentUser.name],
            equipmentUsed: Array.isArray(p.equipmentUsed) ? p.equipmentUsed : ['Cabezal Magnetógrafo MRT', 'Línea de vida'],
            incidentsReported: !!p.incidentsReported,
            incidentNotes: p.incidentNotes || '',
          };
          handlers.submitDDR(ddrData);
          return {
            success: true,
            targetModule: 'proyectos',
            description: `Reporte Diario de Operaciones (DDR) radicado con éxito para ${ddrData.projectName}`,
            data: ddrData,
          };
        }
        return { success: false, targetModule: 'proyectos', description: 'Operación no soportada' };
      }

      case 'submit_timesheet': {
        if (handlers.submitTimesheet) {
          const p = action.parameters;
          const prj = projects.find((pr) => pr.code === p.projectCode) || projects[0];
          const tsData = {
            userId: currentUser.id,
            userName: currentUser.name,
            userRole: currentUser.roleLabel,
            projectId: prj?.id || 'PRJ-1',
            projectCode: prj?.code || 'PRJ-2026-MED-K',
            projectName: prj?.name || 'Proyecto STC',
            taskName: cleanSpecialChars(p.taskName || 'Inspección y Ensayos No Destructivos NDT'),
            date: p.date || context.currentDate || getSystemDate().dateStr,
            hours: Number(p.hours) || 8,
            isBillable: p.isBillable !== false,
            description: cleanSpecialChars(p.description || 'Horas de labor técnica radicadas por LUC-IA-NA'),
          };
          handlers.submitTimesheet(tsData);
          return {
            success: true,
            targetModule: 'registro-horas',
            description: `${tsData.hours} horas radicadas para ${tsData.userName} en ${tsData.projectCode}`,
            data: tsData,
          };
        }
        return { success: false, targetModule: 'registro-horas', description: 'Operación no soportada' };
      }

      case 'add_document': {
        if (handlers.addDocument) {
          const p = action.parameters;
          const prj = projects.find((pr) => pr.code === p.projectCode) || projects[0];
          const docData = {
            code: `DOC-${Date.now().toString().slice(-4)}`,
            title: cleanSpecialChars(p.title || 'Documento Técnico STC'),
            category: p.category || 'procedimientos',
            categoryLabel: p.categoryLabel || 'Procedimientos Técnicos',
            projectCode: prj?.code,
            projectName: prj?.name,
            uploadedBy: currentUser.name,
            fileSize: p.fileSize || '1.2 MB',
            fileType: 'PDF',
            sharepointFolder: p.sharepointFolder || 'Ingeniería y Operaciones',
            description: cleanSpecialChars(p.description || 'Documento registrado por LUC-IA-NA'),
            scope: p.scope || 'empresa',
            department: p.department || 'Operaciones',
          };
          handlers.addDocument(docData);
          return {
            success: true,
            targetModule: 'documentos',
            description: `Documento "${docData.title}" archivado en SharePoint (${docData.sharepointFolder})`,
            data: docData,
          };
        }
        return { success: false, targetModule: 'documentos', description: 'Operación no soportada' };
      }

      case 'loan_equipment': {
        if (handlers.loanEquipment) {
          const p = action.parameters;
          const prj = projects.find((pr) => pr.code === p.projectCode) || projects[0];
          const res = handlers.loanEquipment(p.toolId, prj?.id || projects[0]?.id || 'PRJ-1', p.userId || currentUser.id);
          if (res.success) {
            return {
              success: true,
              targetModule: 'inventario',
              description: `Equipo ${p.toolId} asignado en custodia para ${prj?.name || 'campo'}`,
            };
          }
          return {
            success: false,
            targetModule: 'inventario',
            description: `No se pudo asignar el equipo`,
            errorReason: res.error || 'Equipo no disponible o con bloqueo metrológico',
          };
        }
        return { success: false, targetModule: 'inventario', description: 'Operación no soportada' };
      }

      case 'update_project_status': {
        if (handlers.updateProjectStatus) {
          const p = action.parameters;
          const prj = projects.find((pr) => pr.code === p.projectCode || pr.id === p.projectId);
          if (prj) {
            handlers.updateProjectStatus(prj.id, p.status || 'active');
            return {
              success: true,
              targetModule: 'proyectos',
              description: `Estado del proyecto ${prj.code} actualizado a "${p.status}"`,
              data: { projectId: prj.id, status: p.status },
            };
          }
          return {
            success: false,
            targetModule: 'proyectos',
            description: `No se encontró el proyecto ${p.projectCode || ''}`,
          };
        }
        return { success: false, targetModule: 'proyectos', description: 'Operación no soportada' };
      }

      default:
        return { success: false, targetModule: action.targetModule, description: 'Tipo de acción no reconocido' };
    }
  } catch (err: any) {
    console.error('Error ejecutando acción de LUC-IA-NA:', err);
    return {
      success: false,
      targetModule: action.targetModule,
      description: action.description,
      errorReason: err.message || 'Error al procesar la acción en el ERP',
    };
  }
}

/**
 * Consulta a LUC-IA-NA mediante Google Gemini Multimodal (soporta audio, imágenes, documentos y texto)
 */
