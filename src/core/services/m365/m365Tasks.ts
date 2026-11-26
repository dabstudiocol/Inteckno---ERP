import type { DocumentItem, TodoItem } from '../../../types';
import { getM365Config, isM365TokenExpired } from './m365Auth';

export function getOfficeOnlineUrl(webUrl?: string): string {
  if (!webUrl) return '#';
  // Si ya es una URL de SharePoint/OneDrive, Graph ya provee webUrl que abre directamente en Office Online
  return webUrl;
}

/**
 * Genera el enlace deeplink para redactar un correo de alerta en Outlook Web
 */
export function getOutlookDocumentAlertUrl(doc: DocumentItem, recipientEmail?: string): string {
  const baseUrl = 'https://outlook.office.com/mail/deeplink/compose';
  const params = new URLSearchParams();

  const recipient = recipientEmail || 'hseq@inteckno.com;operaciones@inteckno.com';
  params.append('to', recipient);
  
  const expirationText = doc.aiExtraction?.expirationDate || 'Fecha próxima';
  const statusLabel = doc.status === 'vencido' ? '¡VENCIDO!' : 'POR VENCER';
  params.append('subject', `[ALERTA HSEQ/MNT] Documento ${statusLabel}: ${doc.title} (${doc.code})`);

  let body = `Estimado equipo técnico de INTECKNO,\n\n`;
  body += `Se genera esta alerta preventiva sobre el siguiente documento técnico/normativo:\n\n`;
  body += `• Documento: ${doc.title}\n`;
  body += `• Código: ${doc.code}\n`;
  body += `• Categoría: ${doc.categoryLabel || doc.category}\n`;
  body += `• Fecha de Vencimiento: ${expirationText}\n`;
  if (doc.aiExtraction?.issuingEntity) {
    body += `• Emisor / Fabricante: ${doc.aiExtraction.issuingEntity}\n`;
  }
  if (doc.aiExtraction?.locationTower) {
    body += `• Ubicación / Pilona: ${doc.aiExtraction.locationTower}\n`;
  }
  if (doc.projectCode) {
    body += `• Proyecto Vinculado: ${doc.projectCode} - ${doc.projectName || ''}\n`;
  }
  if (doc.sharepointWebUrl || doc.sharepointUrl) {
    body += `\nEnlace en SharePoint / OneDrive: ${doc.sharepointWebUrl || doc.sharepointUrl}\n`;
  }
  body += `\nPor favor gestionar de inmediato la renovación, recalibración o actualización correspondiente para no afectar la operatividad en campo.\n\n`;
  body += `Gestión Documental Híbrida - INTECKNO ERP (Microsoft 365 + Google AI Studio)`;

  params.append('body', body);

  return `${baseUrl}?${params.toString()}`;
}

/**
 * Genera el enlace deeplink para enviar mensaje directo o a canal en Microsoft Teams
 */
export function getTeamsDocumentAlertUrl(doc: DocumentItem): string {
  const expirationText = doc.aiExtraction?.expirationDate || 'Fecha próxima';
  const statusLabel = doc.status === 'vencido' ? '🚨 VENCIDO' : '⚠️ POR VENCER';
  const msg = encodeURIComponent(
    `[INTECKNO ERP - ALERTA ECM] ${statusLabel}: El documento ${doc.title} (${doc.code}) vence el ${expirationText}. Requiere revisión del equipo técnico/HSEQ.`
  );
  return `https://teams.microsoft.com/l/chat/0/0?message=${msg}`;
}

/**
 * Retorna la URL directa de Microsoft To Do en la Web
 */
export function getMicrosoftToDoWebUrl(): string {
  return 'https://to-do.office.com/tasks/';
}

/**
 * Genera el enlace deeplink de Microsoft Teams para notificar la asignación de una tarea
 */
export function getTeamsTodoAlertUrl(todo: TodoItem, recipientEmail?: string): string {
  const priorityPrefix = todo.priority === 'alta' ? '🔴 [URGENTE / ALTA PRIORIDAD] ' : '📋 ';
  const recipient = recipientEmail ? `users=${encodeURIComponent(recipientEmail)}&` : '';
  const bodyText =
    `${priorityPrefix}Nueva Actividad Asignada en Inteckno ERP:\n` +
    `• Tarea: ${todo.title}\n` +
    `• Responsable: ${todo.assignedToName || 'Equipo'}\n` +
    `• Fecha Límite: ${todo.dueDate}\n` +
    `• Proyecto: ${todo.projectCode || 'Transversal'}\n` +
    (todo.notes ? `• Observaciones: ${todo.notes}\n` : '') +
    (todo.checklist && todo.checklist.length > 0 ? `• Subtareas: ${todo.checklist.length} pasos de verificación técnica\n` : '') +
    `\nPuedes revisar los detalles y evidencias en el ERP: https://inteckno.web.app`;

  return `https://teams.microsoft.com/l/chat/0/0?${recipient}message=${encodeURIComponent(bodyText)}`;
}

/**
 * Genera el enlace deeplink para redactar un correo en Outlook Web sobre la asignación de la tarea
 */
export function getOutlookTodoAlertUrl(todo: TodoItem, recipientEmail?: string): string {
  const baseUrl = 'https://outlook.office.com/mail/deeplink/compose';
  const params = new URLSearchParams();

  if (recipientEmail) {
    params.append('to', recipientEmail);
  }

  const priorityLabel = todo.priority === 'alta' ? '[URGENTE]' : '[COMPROMISO]';
  params.append('subject', `${priorityLabel} Asignación de Tarea: ${todo.title} (${todo.projectCode || 'Inteckno ERP'})`);

  let body = `Estimado(a) ${todo.assignedToName || 'compañero(a)'},\n\n`;
  body += `Se te ha asignado el siguiente compromiso técnico en Inteckno ERP:\n\n`;
  body += `• Actividad: ${todo.title}\n`;
  body += `• Prioridad: ${todo.priority.toUpperCase()}\n`;
  body += `• Fecha Límite: ${todo.dueDate}\n`;
  if (todo.projectCode) {
    body += `• Proyecto Vinculado: ${todo.projectCode}\n`;
  }
  if (todo.category) {
    body += `• Categoría: ${todo.category}\n`;
  }
  if (todo.notes) {
    body += `• Instrucciones: ${todo.notes}\n`;
  }
  if (todo.checklist && todo.checklist.length > 0) {
    body += `\nChecklist de Verificación Técnica:\n`;
    todo.checklist.forEach((item, idx) => {
      body += `  ${idx + 1}. [${item.completed ? 'X' : ' '}] ${item.text}\n`;
    });
  }
  body += `\nPuedes reportar avances y evidencias fotográficas desde campo en el ERP:\n`;
  body += `https://inteckno.web.app\n\n`;
  body += `Gestión de Actividades Operativas - Inteckno S.A.S. (Línea K, TransMiCable, STC)`;

  params.append('body', body);

  return `${baseUrl}?${params.toString()}`;
}

/**
 * Sincroniza una tarea de Inteckno ERP directamente en Microsoft To Do vía Microsoft Graph API
 */
export async function syncTodoToMicrosoftToDo(
  todo: TodoItem
): Promise<{ success: boolean; m365TaskId?: string; message: string }> {
  const config = getM365Config();
  if (!config.accessToken || isM365TokenExpired()) {
    return {
      success: false,
      message: 'No hay sesión activa con Microsoft 365. Por favor conecta tu cuenta corporativa.',
    };
  }

  try {
    // 1. Obtener las listas de Microsoft To Do del usuario
    const listsRes = await fetch('https://graph.microsoft.com/v1.0/me/todo/lists', {
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
      },
    });

    if (!listsRes.ok) {
      if (listsRes.status === 401) {
        return {
          success: false,
          message: 'Tu token de Microsoft 365 ha caducado. Vuelve a iniciar sesión con tu cuenta corporativa.',
        };
      }
      throw new Error(`Error ${listsRes.status} al consultar listas de Microsoft To Do`);
    }

    const listsData = await listsRes.json();
    const lists: any[] = listsData.value || [];

    // Buscar lista especializada "Inteckno ERP" o usar la lista por defecto
    let targetList = lists.find(
      (l) => l.displayName?.toLowerCase().includes('inteckno') || l.wellknownListName === 'defaultList'
    );

    if (!targetList && lists.length > 0) {
      targetList = lists[0];
    }

    if (!targetList) {
      // Crear la lista si no existe
      const createListRes = await fetch('https://graph.microsoft.com/v1.0/me/todo/lists', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          displayName: 'Inteckno ERP - Compromisos',
        }),
      });

      if (createListRes.ok) {
        targetList = await createListRes.json();
      }
    }

    const listId = targetList?.id;
    if (!listId) {
      throw new Error('No se pudo identificar una lista en Microsoft To Do');
    }

    // 2. Preparar el payload de la tarea para Microsoft To Do
    const checklistSummary = todo.checklist && todo.checklist.length > 0
      ? `\n\nChecklist de campo:\n` + todo.checklist.map((c, i) => `${i + 1}. [${c.completed ? 'X' : ' '}] ${c.text}`).join('\n')
      : '';

    const taskPayload = {
      title: todo.title,
      importance: todo.priority === 'alta' ? 'high' : todo.priority === 'media' ? 'normal' : 'low',
      status: todo.completed || todo.status === 'completada' ? 'completed' : 'notStarted',
      dueDateTime: {
        dateTime: `${todo.dueDate}T18:00:00`,
        timeZone: 'America/Bogota',
      },
      body: {
        content: `Proyecto: ${todo.projectCode || 'Transversal'}\nResponsable: ${todo.assignedToName || 'Inteckno'}\nCategoría: ${todo.category || 'Operativa'}\n${todo.notes || ''}${checklistSummary}`,
        contentType: 'text',
      },
    };

    const taskRes = await fetch(`https://graph.microsoft.com/v1.0/me/todo/lists/${listId}/tasks`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(taskPayload),
    });

    if (!taskRes.ok) {
      throw new Error(`Error ${taskRes.status} al crear tarea en Microsoft To Do`);
    }

    const createdTask = await taskRes.json();

    // 3. Si hay subtareas en el checklist, añadirlas como checklistItems en Microsoft To Do
    if (todo.checklist && todo.checklist.length > 0 && createdTask.id) {
      try {
        for (const item of todo.checklist) {
          await fetch(
            `https://graph.microsoft.com/v1.0/me/todo/lists/${listId}/tasks/${createdTask.id}/checklistItems`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${config.accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                displayName: item.text,
                isChecked: item.completed,
              }),
            }
          );
        }
      } catch (err) {
        console.warn('Advertencia agregando subtareas a Microsoft To Do:', err);
      }
    }

    return {
      success: true,
      m365TaskId: createdTask.id,
      message: '¡Tarea y subtareas sincronizadas exitosamente con Microsoft To Do!',
    };
  } catch (err: any) {
    console.error('Error sincronizando con Microsoft To Do:', err);
    return {
      success: false,
      message: err.message || 'Error de conexión con Microsoft Graph al sincronizar tarea',
    };
  }
}

// -------------------------------------------------------------
// MICROSOFT ENTRA ID / AZURE AD: DIRECTORIO Y PROVISIONING TI
// -------------------------------------------------------------

