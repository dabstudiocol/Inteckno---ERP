import type { CalendarEvent, User } from '../../types';

export function cleanSpecialChars(text: string): string {
  if (!text) return '';
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/\*/g, '')
    .trim();
}

/**
 * Obtiene la fecha oficial del sistema (dinámica en tiempo real)
 */
export function getSystemDate(): {
  now: Date;
  year: number;
  monthIndex: number;
  dateStr: string;
  tomorrowStr: string;
} {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const date = now.getDate();
  const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(date).padStart(2, '0')}`;

  const tom = new Date(now);
  tom.setDate(tom.getDate() + 1);
  const tomYear = tom.getFullYear();
  const tomMonth = tom.getMonth();
  const tomDate = tom.getDate();
  const tomorrowStr = `${tomYear}-${String(tomMonth + 1).padStart(2, '0')}-${String(tomDate).padStart(2, '0')}`;

  return { now, year, monthIndex: month, dateStr, tomorrowStr };
}

/**
 * Convierte un formato de hora (ej: "08:00 AM", "8:30 pm", "14:00") a minutos desde medianoche
 */
export function parseTimeToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)?/i);
  if (!match) return 0;
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const period = match[3]?.toUpperCase();
  if (period === 'PM' && h < 12) h += 12;
  if (period === 'AM' && h === 12) h = 0;
  return h * 60 + m;
}

export interface ScheduleConflict {
  userId: string;
  userName: string;
  conflictingEventTitle: string;
  conflictingTime: string;
  conflictingDate: string;
  startTime: string;
  endTime: string;
}

/**
 * Valida la memoria colectiva del calendario evitando cruces de horario para cualquier usuario.
 * Detecta solapamiento entre intervalos [startA, endA) y [startB, endB).
 */
export function findScheduleConflicts(
  calendarEvents: CalendarEvent[],
  users: User[],
  date: string,
  startTime: string,
  endTime: string,
  attendeeIds: string[],
  isOvernight?: boolean,
  excludeEventId?: string
): ScheduleConflict[] {
  const startMins = parseTimeToMinutes(startTime);
  let endMins = parseTimeToMinutes(endTime);
  if (isOvernight || endMins <= startMins) {
    endMins = endMins <= startMins ? startMins + 60 : endMins + 24 * 60;
  }

  const conflicts: ScheduleConflict[] = [];

  for (const evt of calendarEvents) {
    if (excludeEventId && evt.id === excludeEventId) continue;
    if (evt.date !== date) continue;

    // Verificar si algún participante coincide (como invitado o como creador)
    const overlappingAttendees = attendeeIds.filter(
      (id) => (evt.attendeeIds && evt.attendeeIds.includes(id)) || evt.creatorId === id
    );
    if (overlappingAttendees.length === 0) continue;

    const evtStartMins = evt.startTime
      ? parseTimeToMinutes(evt.startTime)
      : parseTimeToMinutes(evt.time?.split('-')[0] || '');
    let evtEndMins = evt.endTime
      ? parseTimeToMinutes(evt.endTime)
      : parseTimeToMinutes(evt.time?.split('-')[1] || '');

    if (evt.isOvernight || evtEndMins <= evtStartMins) {
      evtEndMins = evtEndMins <= evtStartMins ? evtStartMins + 60 : evtEndMins + 24 * 60;
    }

    // Interval overlap: [startMins, endMins) and [evtStartMins, evtEndMins)
    const isOverlapping = startMins < evtEndMins && evtStartMins < endMins;

    if (isOverlapping) {
      for (const attId of overlappingAttendees) {
        const u = users.find((usr) => usr.id === attId);
        conflicts.push({
          userId: attId,
          userName: u ? u.name : 'Usuario',
          conflictingEventTitle: evt.title,
          conflictingTime: evt.time || `${evt.startTime || ''} - ${evt.endTime || ''}`,
          conflictingDate: evt.date,
          startTime: evt.startTime || '',
          endTime: evt.endTime || '',
        });
      }
    }
  }

  return conflicts;
}

/**
 * Busca el siguiente horario libre en esa fecha para los asistentes seleccionados
 */
export function findNextAvailableSlot(
  calendarEvents: CalendarEvent[],
  date: string,
  attendeeIds: string[]
): { startTime: string; endTime: string } | null {
  const candidateSlots = [
    { startTime: '10:00 AM', endTime: '11:00 AM' },
    { startTime: '11:00 AM', endTime: '12:00 PM' },
    { startTime: '02:00 PM', endTime: '03:00 PM' },
    { startTime: '03:00 PM', endTime: '04:00 PM' },
    { startTime: '04:00 PM', endTime: '05:00 PM' },
    { startTime: '08:00 AM', endTime: '09:00 AM' },
    { startTime: '09:00 AM', endTime: '10:00 AM' },
  ];

  for (const slot of candidateSlots) {
    const conflicts = findScheduleConflicts(
      calendarEvents,
      [],
      date,
      slot.startTime,
      slot.endTime,
      attendeeIds
    );
    if (conflicts.length === 0) {
      return slot;
    }
  }
  return null;
}
