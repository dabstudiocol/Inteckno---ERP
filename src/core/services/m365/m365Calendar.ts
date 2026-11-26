import type { CalendarEvent, User } from '../../../types';
import { getM365Config, isM365TokenExpired } from './m365Auth';

export function convertTimeToIso(dateStr: string, timeStr?: string, isNextDay: boolean = false): string {
  let targetDate = dateStr;
  if (isNextDay) {
    try {
      const d = new Date(`${dateStr}T12:00:00`);
      d.setDate(d.getDate() + 1);
      targetDate = d.toISOString().split('T')[0];
    } catch {}
  }

  if (!timeStr) return `${targetDate}T08:00:00`;
  try {
    const parts = timeStr.trim().split(' ');
    if (parts.length === 2) {
      const [hhmm, period] = parts;
      const [hStr, mStr] = hhmm.split(':');
      let h = parseInt(hStr, 10);
      const m = parseInt(mStr, 10) || 0;
      if (period.toUpperCase() === 'PM' && h < 12) h += 12;
      if (period.toUpperCase() === 'AM' && h === 12) h = 0;
      const padH = String(h).padStart(2, '0');
      const padM = String(m).padStart(2, '0');
      return `${targetDate}T${padH}:${padM}:00`;
    } else if (timeStr.includes(':')) {
      const [hStr, mStr] = timeStr.split(':');
      const padH = String(parseInt(hStr, 10)).padStart(2, '0');
      const padM = String(parseInt(mStr, 10) || 0).padStart(2, '0');
      return `${targetDate}T${padH}:${padM}:00`;
    }
  } catch (e) {}
  return `${targetDate}T08:00:00`;
}

/**
 * Genera el enlace deeplink optimizado para Outlook Web (Microsoft 365)
 */
export function getOutlookWebComposeUrl(event: CalendarEvent, allUsers?: User[]): string {
  const baseUrl = 'https://outlook.office.com/calendar/deeplink/compose';
  const params = new URLSearchParams();
  params.append('path', '/calendar/action/compose');
  params.append('rru', 'addevent');
  params.append('subject', event.title);

  const startIso = convertTimeToIso(event.date, event.startTime);
  let endIso = convertTimeToIso(event.date, event.endTime || event.startTime, !!event.isOvernight);

  // Asegurar que endIso no sea menor o igual que startIso si no es overnight
  if (!event.isOvernight && endIso <= startIso) {
    const startDate = new Date(startIso);
    startDate.setHours(startDate.getHours() + 1);
    const padH = String(startDate.getHours()).padStart(2, '0');
    const padM = String(startDate.getMinutes()).padStart(2, '0');
    endIso = `${event.date}T${padH}:${padM}:00`;
  }

  params.append('startdt', startIso);
  params.append('enddt', endIso);

  const location =
    event.meetingMethod === 'virtual'
      ? event.teamsMeetingUrl || 'Microsoft Teams Online (@inteckno.com)'
      : event.location || 'Sede Inteckno STC';
  params.append('location', location);

  let body = event.description || '';
  if (event.meetingMethod === 'virtual' && event.teamsMeetingUrl) {
    body += `\n\nReunión Microsoft Teams (En línea):\n${event.teamsMeetingUrl}`;
  }
  if (event.isOvernight) {
    body += '\n\n🌙 ATENCIÓN: Ventana operativa nocturna STC (finaliza en la madrugada del día siguiente).';
  }
  body += '\n\nEvento coordinado desde INTECKNO ERP (Licencia Microsoft 365 Web)';
  params.append('body', body);

  if (allUsers && event.attendeeIds && event.attendeeIds.length > 0) {
    const attendeeEmails = allUsers
      .filter((u) => event.attendeeIds?.includes(u.id))
      .map((u) => u.email)
      .filter(Boolean);
    if (attendeeEmails.length > 0) {
      params.append('to', attendeeEmails.join(';'));
    }
  }

  return `${baseUrl}?${params.toString()}`;
}

/**
 * Genera y descarga el archivo estándar .ics compatible con Outlook y Teams
 */
export function downloadIcsFile(event: CalendarEvent): void {
  const dateCompact = event.date.replace(/-/g, '');
  const uid = `${event.id || 'evt'}-${Date.now()}@inteckno.com`;
  const summary = event.title;
  const description = `${event.description || ''}${
    event.isOvernight ? '\\n🌙 Ventana nocturna STC' : ''
  }\\nModalidad: ${
    event.meetingMethod === 'virtual' ? 'Microsoft Teams' : 'Presencial'
  }${event.teamsMeetingUrl ? '\\nEnlace Teams: ' + event.teamsMeetingUrl : ''}`;
  const location =
    event.meetingMethod === 'virtual'
      ? event.teamsMeetingUrl || 'Microsoft Teams Corporativo'
      : event.location || 'Sede Inteckno STC';

  const startIso = convertTimeToIso(event.date, event.startTime);
  let endIso = convertTimeToIso(event.date, event.endTime || event.startTime, !!event.isOvernight);
  if (!event.isOvernight && endIso <= startIso) {
    const d = new Date(startIso);
    d.setHours(d.getHours() + 1);
    endIso = `${event.date}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;
  }

  const startHourStr = startIso.split('T')[1].replace(/:/g, '');
  const endHourStr = endIso.split('T')[1].replace(/:/g, '');
  const endDateCompact = endIso.split('T')[0].replace(/-/g, '');

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Inteckno STC//ERP Calendario Corporativo//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:REQUEST',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dateCompact}T${startHourStr}Z`,
    `DTSTART:${dateCompact}T${startHourStr}`,
    `DTEND:${endDateCompact}T${endHourStr}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${location}`,
    `ORGANIZER;CN=Inteckno Corp:mailto:sistemas@inteckno.com`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([icsLines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.title.replace(/[^a-zA-Z0-9]/g, '_')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

export interface GraphSyncResult {
  success: boolean;
  message: string;
  data?: any;
  m365EventId?: string;
  teamsMeetingUrl?: string;
  outlookWebLink?: string;
}

/**
 * Enviar o sincronizar evento directamente a Microsoft Graph API
 * Genera enlace de Microsoft Teams y convoca a todos los asistentes en Outlook
 */
export async function syncEventToMicrosoftGraph(
  event: CalendarEvent,
  allUsers?: User[]
): Promise<GraphSyncResult> {
  const config = getM365Config();
  if (!config.accessToken) {
    return {
      success: false,
      message: 'No hay token de sesión activo de Microsoft 365. Conéctate con el botón "Sincronizar con Outlook".',
    };
  }

  const startIso = convertTimeToIso(event.date, event.startTime);
  let endIso = convertTimeToIso(event.date, event.endTime || event.startTime, !!event.isOvernight);
  if (!event.isOvernight && endIso <= startIso) {
    const d = new Date(startIso);
    d.setHours(d.getHours() + 1);
    endIso = `${event.date}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`;
  }

  const attendeeEmails = (allUsers || [])
    .filter((u) => event.attendeeIds?.includes(u.id))
    .map((u) => ({
      emailAddress: { address: u.email, name: u.name },
      type: 'required',
    }));

  const payload: any = {
    subject: event.title,
    body: {
      contentType: 'HTML',
      content: `<p>${event.description || event.title}</p>${
        event.isOvernight ? '<p><strong>🌙 Ventana Operativa Nocturna STC</strong></p>' : ''
      }<p><em>Coordinado desde INTECKNO ERP (Agenda de Operaciones)</em></p>`,
    },
    start: {
      dateTime: startIso,
      timeZone: 'America/Bogota',
    },
    end: {
      dateTime: endIso,
      timeZone: 'America/Bogota',
    },
    location: {
      displayName:
        event.meetingMethod === 'virtual'
          ? 'Microsoft Teams Corporativo'
          : event.location || 'Sede Inteckno STC',
    },
    attendees: attendeeEmails,
  };

  if (event.meetingMethod === 'virtual') {
    payload.isOnlineMeeting = true;
    payload.onlineMeetingProvider = 'teamsForBusiness';
  }

  try {
    const isUpdate = !!event.m365EventId;
    const url = isUpdate
      ? `https://graph.microsoft.com/v1.0/me/events/${event.m365EventId}`
      : 'https://graph.microsoft.com/v1.0/me/events';
    const method = isUpdate ? 'PATCH' : 'POST';

    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      return {
        success: false,
        message: errData.error?.message || `Error HTTP ${res.status} al sincronizar con Microsoft Graph`,
      };
    }

    const data = await res.json();
    const teamsMeetingUrl = data.onlineMeeting?.joinUrl || (data.isOnlineMeeting ? data.webLink : undefined);
    const m365EventId = data.id || event.m365EventId;
    const outlookWebLink = data.webLink;

    return {
      success: true,
      message: '¡Evento y citación sincronizados en Outlook y Microsoft Teams!',
      data,
      m365EventId,
      teamsMeetingUrl,
      outlookWebLink,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Error de conexión con los servidores de Microsoft Graph',
    };
  }
}

/**
 * Elimina o cancela un evento en el calendario de Microsoft 365
 */
export async function deleteEventFromMicrosoftGraph(
  m365EventId: string
): Promise<{ success: boolean; message: string }> {
  const config = getM365Config();
  if (!config.accessToken) {
    return { success: false, message: 'No hay token activo de Microsoft 365.' };
  }

  try {
    const res = await fetch(`https://graph.microsoft.com/v1.0/me/events/${m365EventId}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
      },
    });

    if (res.ok || res.status === 204) {
      return { success: true, message: 'Evento cancelado en Outlook y Microsoft Teams.' };
    }
    const err = await res.json().catch(() => ({}));
    return { success: false, message: err.error?.message || `Error HTTP ${res.status}` };
  } catch (err: any) {
    return { success: false, message: err.message || 'Error al eliminar en Microsoft Graph' };
  }
}

/**
 * Consulta y descarga los eventos del calendario real de Outlook del usuario desde Microsoft Graph API
 * Permite reflejar la disponibilidad real del usuario en el ERP
 */
export async function pullOutlookCalendarEvents(
  startDateStr: string,
  endDateStr: string
): Promise<{ success: boolean; message: string; events: CalendarEvent[] }> {
  const config = getM365Config();
  if (!config.accessToken) {
    return {
      success: false,
      message: 'No hay sesión activa de Microsoft 365. Conéctate primero.',
      events: [],
    };
  }

  try {
    const startIso = `${startDateStr}T00:00:00Z`;
    const endIso = `${endDateStr}T23:59:59Z`;

    const url = `https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=${encodeURIComponent(
      startIso
    )}&endDateTime=${encodeURIComponent(endIso)}&$top=100&$select=id,subject,bodyPreview,start,end,location,isOnlineMeeting,onlineMeeting,webLink,attendees`;

    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
        Prefer: 'outlook.timezone="America/Bogota"',
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        success: false,
        message: err.error?.message || `Error HTTP ${res.status} al consultar calendario en Microsoft Graph`,
        events: [],
      };
    }

    const data = await res.json();
    const rawEvents = data.value || [];

    const mappedEvents: CalendarEvent[] = rawEvents.map((item: any) => {
      const startDt = item.start?.dateTime || '';
      const endDt = item.end?.dateTime || '';
      const datePart = startDt.includes('T') ? startDt.split('T')[0] : startDateStr;

      const formatTime = (isoString: string) => {
        if (!isoString.includes('T')) return '08:00 AM';
        const timePart = isoString.split('T')[1].slice(0, 5);
        const [hStr, mStr] = timePart.split(':');
        let h = parseInt(hStr, 10);
        const period = h >= 12 ? 'PM' : 'AM';
        if (h > 12) h -= 12;
        if (h === 0) h = 12;
        return `${String(h).padStart(2, '0')}:${mStr} ${period}`;
      };

      const startTimeFormatted = formatTime(startDt);
      const endTimeFormatted = formatTime(endDt);

      const isVirtual = item.isOnlineMeeting || !!item.onlineMeeting?.joinUrl;
      const teamsUrl = item.onlineMeeting?.joinUrl || (isVirtual ? item.webLink : undefined);

      const attendeeNames = (item.attendees || [])
        .map((a: any) => a.emailAddress?.name || a.emailAddress?.address || '')
        .filter(Boolean);

      return {
        id: `m365-${item.id}`,
        m365EventId: item.id,
        title: item.subject || 'Reunión en Outlook',
        date: datePart,
        time: startTimeFormatted,
        startTime: startTimeFormatted,
        endTime: endTimeFormatted,
        type: 'comite_gerencial',
        location: item.location?.displayName || (isVirtual ? 'Microsoft Teams' : 'Sede Corporativa'),
        description: item.bodyPreview || 'Evento sincronizado desde Outlook / Teams.',
        meetingMethod: isVirtual ? 'virtual' : 'presencial',
        teamsMeetingUrl: teamsUrl,
        attendees: attendeeNames.length > 0 ? attendeeNames : ['Usuario Outlook'],
        isExternalOutlook: true,
        syncStatus: 'synced_m365',
        lastSyncedAt: new Date().toISOString(),
        outlookWebLink: item.webLink,
      };
    });

    return {
      success: true,
      message: `¡Sincronización exitosa! Se consultaron ${mappedEvents.length} eventos desde Outlook.`,
      events: mappedEvents,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Error de conexión con Microsoft Graph',
      events: [],
    };
  }
}

/**
 * Genera URL de Office for the Web / Office Online para edición colaborativa
 */
