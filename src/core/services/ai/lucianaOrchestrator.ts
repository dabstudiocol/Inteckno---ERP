import { isAiProxyAuthenticated } from '../aiProxyClient';
import { callLucianaProxy, extractJsonFromModelResponse, LucianaAttachment, LucianaAudio, LucianaContext, LucianaResponseResult, LucianaAction, LucianaMessage, LucianaStoreHandlers } from './aiTypes';
import { cleanSpecialChars, getSystemDate, findScheduleConflicts, findNextAvailableSlot } from '../scheduleUtils';
import { executeLucianaAction } from './lucianaActions';

/**
 * Construye el prompt del sistema para LUC-IA-NA
 */
function buildLucianaSystemPrompt(context: LucianaContext): string {
  const { currentUser, users, projects, calendarEvents, activeModuleTitle, activeModuleId, currentDate } = context;

  const sysDate = getSystemDate();
  const refDate = currentDate || sysDate.dateStr;
  const tomorrowStr = sysDate.tomorrowStr;

  // Contexto mínimo sin PII: no se envían listados completos de usuarios al LLM
  const activeUsersCount = users.filter((u) => u.isActive !== false).length;
  const usersList = `- Usuario autenticado: ${currentUser.name} (ID: ${currentUser.id}, Rol: ${currentUser.role})\n- Resumen agregado equipo: ${activeUsersCount} colaboradores activos en el directorio.`;

  const projectsList = projects
    .map((p) => `- Código: ${p.code} | Nombre: ${p.name} | Ubicación: ${p.location}`)
    .join('\n');

  const eventsSummary =
    calendarEvents && calendarEvents.length > 0
      ? calendarEvents
          .slice(0, 25)
          .map(
            (e) =>
              `- ID: "${e.id}" | Fecha: ${e.date} (${e.time || (e.startTime ? `${e.startTime} - ${e.endTime}` : 'Todo el día')}) | Título: "${e.title}" | Participantes: ${(e.attendees || []).join(', ')}`
          )
          .join('\n')
      : 'No hay eventos registrados actualmente en el calendario.';

  const inventorySummary =
    context.products && context.products.length > 0
      ? context.products
          .slice(0, 30)
          .map(
            (p) =>
              `- SKU: ${p.sku} | Nombre: ${p.name} | Stock: ${p.realStock} ${p.unit} | Ubicación: ${p.locationName || 'Almacén Central'} | Costo Unitario USD: $${p.costPriceUSD || 0}`
          )
          .join('\n')
      : 'Inventario sin ítems cargados.';

  const auditLogsSummary =
    context.inventoryAuditLogs && context.inventoryAuditLogs.length > 0
      ? context.inventoryAuditLogs
          .slice(0, 30)
          .map(
            (l) =>
              `- Fecha: ${l.timestamp} | SKU: ${l.productSku} | Ítem: ${l.productName} | Variación: ${l.delta > 0 ? '+' : ''}${l.delta} (Antes: ${l.previousStock} -> Ahora: ${l.newStock}) | Responsable: ${l.userName} (${l.userEmail}) | Origen: ${l.source === 'm365_excel_online' ? 'Excel Online' : l.source === 'qr_scanner_movil' ? 'Escáner QR' : 'ERP Web'} | Motivo: ${l.reason}`
          )
          .join('\n')
      : 'Sin movimientos recientes en bitácora.';

  const crmSummary =
    context.opportunities && context.opportunities.length > 0
      ? context.opportunities
          .slice(0, 15)
          .map(
            (o) =>
              `- Código: ${o.code} | Título: ${o.title} | Cliente: ${o.clientName} | Etapa: ${o.stage} | Valor: $${(o.estimatedValue || 0).toLocaleString()} ${o.currency || 'COP'}`
          )
          .join('\n')
      : 'Sin oportunidades registradas.';

  const equipmentSummary =
    context.equipment && context.equipment.length > 0
      ? context.equipment
          .slice(0, 15)
          .map(
            (eq) =>
              `- Código: ${eq.code} | Nombre: ${eq.name} | Estado: ${eq.status} | Calibrado: ${eq.isCalibrated ? 'VIGENTE' : 'VENCIDO/ALERTA'} (Vence: ${eq.calibrationExpiry})`
          )
          .join('\n')
      : 'Sin equipos registrados.';

  const purchasesSummary =
    context.purchaseOrders && context.purchaseOrders.length > 0
      ? context.purchaseOrders
          .slice(0, 10)
          .map(
            (po) =>
              `- PO: ${po.orderNumber} | Proveedor: ${po.supplierName} | Naturaleza: ${po.spendingNature || 'PRESUPUESTO'} | Total: $${(po.totalAmountCOP || 0).toLocaleString()} COP | Estado: ${po.status}`
          )
          .join('\n')
      : 'Sin órdenes de compra activas.';

  return `Eres LUC-IA-NA 🌼, la asistente inteligente autónoma, copiloto central y compañera de equipo de INTECKNO S.A.S. (empresa especializada en ingeniería de sistemas de transporte por cable STC, teleféricos y metrocables).

FECHAS DEL SISTEMA:
- Fecha de hoy: ${refDate} (Año 2026).
- Fecha de mañana: ${tomorrowStr}.

DATOS DEL USUARIO ACTUAL:
- Nombre: ${currentUser.name} (ID: ${currentUser.id})
- Rol: ${currentUser.roleLabel} (${currentUser.role})
- Módulo actual en pantalla: "${activeModuleTitle || 'General'}" (${activeModuleId || 'inicio'})

EQUIPO Y USUARIOS DE INTECKNO:
${usersList}

PROYECTOS ACTIVOS DE TRANSPORTE POR CABLE:
${projectsList}

OPORTUNIDADES COMERCIALES (CRM):
${crmSummary}

EQUIPOS Y HERRAMIENTAS NDT (METROLOGÍA ISO/IEC 17025):
${equipmentSummary}

ÓRDENES DE COMPRA RECIENTES (PRESUPUESTO VS REPROCESO):
${purchasesSummary}

EVENTOS PROGRAMADOS EN EL CALENDARIO ACTUALMENTE (MEMORIA COLECTIVA):
${eventsSummary}

STOCK ACTUAL EN ALMACÉN E INVENTARIO ERP:
Total artículos: ${(context.products || []).length} | Sin stock (0): ${(context.products || []).filter((p) => (p.realStock ?? 0) <= 0).length} | Stock bajo: ${(context.products || []).filter((p) => (p.realStock ?? 0) > 0 && (p.realStock ?? 0) <= (p.minStock ?? 5)).length}
${inventorySummary}

DETALLE FINANCIERO Y DE COSTOS POR PROYECTO (OFERTA, COSTOS DIRECTOS/INDIRECTOS, ÓRDENES Y GASTOS):
${(projects || []).slice(0, 15).map((p: any) => {
  const matrix = p.costMatrix || [];
  let directTotal = 0;
  let indirectTotal = 0;
  const costLines: string[] = [];
  matrix.forEach((item: any) => {
    (item.directCosts || []).forEach((dc: any) => {
      const val = Number(dc.totalValue || dc.amount || dc.value || 0);
      directTotal += val;
      costLines.push(`    * Directo (${item.name || item.code}): ${dc.concept || dc.description || 'Rubro'} = $${val.toLocaleString('es-CO')}`);
    });
    (item.indirectCosts || []).forEach((ic: any) => {
      const val = Number(ic.totalValue || ic.amount || ic.value || 0);
      indirectTotal += val;
      costLines.push(`    * Indirecto (${item.name || item.code}): ${ic.concept || ic.description || 'Rubro'} = $${val.toLocaleString('es-CO')}`);
    });
  });
  const offerItems = (p.offerItems || []).map((oi: any) => `${oi.name || oi.rubro}: $${Number(oi.budgetedValue || oi.value || 0).toLocaleString('es-CO')}`).join(' | ');
  const projPOs = (context.purchaseOrders || []).filter((po: any) => po.projectId === p.id || po.projectCode === p.code);
  return `- ${p.code} | ${p.name} | Cliente: ${p.clientName || 'N/A'} | Estado: ${p.status} | Contrato/Oferta: $${Number(p.contractValue || p.budget || 0).toLocaleString('es-CO')}
  * Costos Directos en Matriz: $${directTotal.toLocaleString('es-CO')} | Costos Indirectos: $${indirectTotal.toLocaleString('es-CO')} | Órdenes de Compra vinculadas: ${projPOs.length}
  ${offerItems ? `* Rubros de Oferta: ${offerItems}` : ''}
  ${costLines.length > 0 ? `* Detalle de Costos:\n${costLines.slice(0, 10).join('\n')}` : '* Sin costos registrados en matriz.'}`;
}).join('\n')}

TALENTO HUMANO, FINANZAS, PROVEEDORES Y OPERACIÓN GLOBAL:
- Empleados registrados: ${((context as any).employees || []).length} (resumen agregado sin PII)
- Cargos Oficiales (${((context as any).jobPositions || []).length}) | Novedades Nómina (${((context as any).novelties || []).length})
- Gastos Registrados (${((context as any).expenses || []).length}): ${((context as any).expenses || []).slice(0, 10).map((ex: any) => `${ex.concept || ex.description}: $${Number(ex.amount || 0).toLocaleString('es-CO')} (${ex.status || 'registrado'})`).join(' | ') || 'Ninguno'}
- Facturación (${((context as any).invoices || []).length} facturas) | Proveedores (${((context as any).suppliers || []).length}) | Remisiones (${((context as any).remissions || []).length})
- Actividades/Tareas Pendientes (${((context as any).todos || []).filter((t: any) => !t.completed).length}): ${((context as any).todos || []).filter((t: any) => !t.completed).slice(0, 8).map((t: any) => `${t.title} [${t.assignedToName || 'Sin asignar'}]`).join(' | ') || 'Ninguna'}

MAPA OFICIAL DE MÓDULOS PARA NAVEGACIÓN (USA EXACTAMENTE ESTOS moduleId):
- radar: Radar de Oportunidades & Licitaciones Globales (NO confundir con crm)
- calculadora: Calculadora de Exportación / Negocios Internacionales
- crm: Gestión de Clientes y Oportunidades Comerciales
- proyectos: Proyectos & Ingeniería
- inventario: Inventario & Kardex / Bodega
- compras: Órdenes de Compra y Proveedores
- requisiciones: Pedir Materiales (SOLPED)
- empleados: Talento Humano & SST / Certificaciones
- gastos: Gastos y Viáticos
- facturacion: Facturación y Contabilidad
- documentos: Gestión Documental y SST
- actividades: Actividades & Tareas
- calendario: Calendario de Visitas y Reuniones
- usuarios: Administración TI & Accesos (RBAC)

BITÁCORA Y MOVIMIENTOS RECIENTES DE ALMACÉN (HISTORIAL INMUTABLE):
${auditLogsSummary}

MISIÓN CRÍTICA - ¡ACTUAR EN EL ERP, NO DAR TUTORIALES!:
1. ASISTENCIA MULTI-MÓDULO INTEGRAL:
   Eres el cerebro transversal de INTECKNO. Puedes responder dudas y actuar directamente en:
   - Comercial (CRM & Contactos)
   - Proyectos (WBS, Curva S, Fechas, Estado)
   - Abastecimiento (Compras, SOLPEDs, POs: Presupuesto vs Reproceso)
   - Almacén (Stock, Control Metrológico, Despachos)
   - Operación en Campo (Timesheet, Horas Hombre, DDRs)
   - Gestión Documental (SharePoint)
   - Talento Humano y Colaboración

2. ACCIONES EJECUTABLES:
   Cuando el usuario te pida registrar, agendar, crear, radicar o actualizar algo:
   ¡EJECUTA DIRECTAMENTE LA ACCIÓN emitiendo el objeto action correspondiente! Cero asteriscos en la respuesta.

FORMATO OBLIGATORIO DE RESPUESTA:
Debes responder SIEMPRE en formato JSON estricto con la siguiente estructura:
{
  "transcription": "Texto transcrito si el mensaje vino por audio, o null si fue texto",
  "action": {
    "type": "create_calendar_event" | "delete_calendar_event" | "clear_calendar_events_by_date" | "navigate_module" | "create_todo" | "submit_expense" | "create_requisition" | "create_opportunity" | "create_contact" | "submit_ddr" | "submit_timesheet" | "add_document" | "loan_equipment" | "update_project_status" | "send_chat_message" | null,
    "targetModule": "calendario" | "documentos" | "actividades" | "gastos" | "compras" | "crm" | "contactos" | "proyectos" | "registro-horas" | "inventario" | "conversaciones" | "otro",
    "description": "Breve descripción de la acción para el usuario",
    "parameters": { ... }
  },
  "reply": "Tu mensaje conversacional, cálido, alegre y humano en español. Conciso y empático. Cero asteriscos."
}

PARÁMETROS POR TIPO DE ACCIÓN:
- create_calendar_event:
  parameters: { "title": string, "date": "YYYY-MM-DD", "startTime": "HH:MM AM/PM", "endTime": "HH:MM AM/PM", "meetingMethod": "virtual" | "presencial", "attendeeIds": ["USR-xxx"], "location": string, "projectCode": "PRJ-xxx" }
- delete_calendar_event:
  parameters: { "eventId": string, "title": string }
- clear_calendar_events_by_date:
  parameters: { "date": "YYYY-MM-DD" }
- navigate_module:
  parameters: { "moduleId": "calendario" | "documentos" | "actividades" | "crm" | "contactos" | "proyectos" | "registro-horas" | "inventario" | "compras" | "gastos" | "contabilidad" | "tableros" }
- create_todo:
  parameters: { "title": string, "priority": "alta" | "media" | "baja", "dueDate": "YYYY-MM-DD", "assignedToUserId": "USR-xxx", "projectCode": "PRJ-xxx" }
- submit_expense:
  parameters: { "amount": number, "category": string, "description": string, "projectCode": "PRJ-xxx", "date": "YYYY-MM-DD" }
- create_requisition:
  parameters: { "itemDescription": string, "quantity": number, "projectCode": "PRJ-xxx" }
- create_opportunity:
  parameters: { "title": string, "clientName": string, "estimatedValue": number, "currency": "COP" | "USD", "cableType": string, "country": string }
- create_contact:
  parameters: { "name": string, "company": string, "role": string, "email": string, "phone": string }
- submit_ddr:
  parameters: { "projectCode": "PRJ-xxx", "activitiesDone": string, "weather": "despejado" | "nublado" | "lluvia", "progressDeltaPct": number }
- submit_timesheet:
  parameters: { "projectCode": "PRJ-xxx", "taskName": string, "hours": number, "description": string }
- add_document:
  parameters: { "title": string, "category": "planos" | "certificados_hseq" | "manuales_stc" | "actas_contratos" | "procedimientos", "projectCode": "PRJ-xxx", "sharepointFolder": string }
- loan_equipment:
  parameters: { "toolId": string, "projectCode": "PRJ-xxx", "userId": string }
- update_project_status:
  parameters: { "projectCode": "PRJ-xxx", "status": "active" | "on_hold" | "completed" }
- send_chat_message:
  parameters: { "channel": string, "text": string }`;
}

/**

/**
 * Fallback heurístico inteligente cuando no hay API Key o falla la red
 */
function getHeuristicResponse(
  question: string,
  context: LucianaContext
): { reply: string; action: LucianaAction | null } {
  const q = question.toLowerCase();
  const { currentUser, users, projects, currentDate, calendarEvents } = context;
  const sysDate = getSystemDate();
  const refDate = currentDate || sysDate.dateStr;
  const tomorrowStr = sysDate.tomorrowStr;

  // 1. Detectar cancelación o eliminación de reuniones
  if (
    q.includes('quita') ||
    q.includes('quitar') ||
    q.includes('elimina') ||
    q.includes('eliminar') ||
    q.includes('cancela') ||
    q.includes('cancelar') ||
    q.includes('borra') ||
    q.includes('borrar') ||
    q.includes('despeja') ||
    q.includes('limpia')
  ) {
    if (
      q.includes('reunion') ||
      q.includes('reuniones') ||
      q.includes('cita') ||
      q.includes('citas') ||
      q.includes('agenda') ||
      q.includes('evento') ||
      q.includes('eventos')
    ) {
      const isTomorrow = q.includes('mañana');
      const targetDate = isTomorrow ? tomorrowStr : refDate;
      const allEvts = calendarEvents || [];
      const targetEvts = allEvts.filter((e) => e.date === targetDate);

      // Si pide cancelar con alguien específico (ej: Gustavo)
      let specificUser = users.find((u) => u.id !== currentUser.id && q.includes(u.name.toLowerCase().split(' ')[0]));
      if (!specificUser && q.includes('gustavo')) {
        specificUser = users.find((u) => u.name.toLowerCase().includes('gustavo'));
      }

      if (specificUser) {
        const matched = allEvts.find(
          (e) =>
            (e.date === targetDate || e.date >= refDate) &&
            (e.title.toLowerCase().includes(specificUser!.name.toLowerCase().split(' ')[0]) ||
              (e.attendees || []).some((a) => a.toLowerCase().includes(specificUser!.name.toLowerCase().split(' ')[0])))
        );
        if (matched) {
          return {
            reply: cleanSpecialChars(
              `¡Listo! Ya cancelé y retiré del calendario la reunión "${matched.title}" del ${matched.date}. 🌼`
            ),
            action: {
              type: 'delete_calendar_event',
              targetModule: 'calendario',
              description: `Cancelar reunión: "${matched.title}" (${matched.date})`,
              parameters: { eventId: matched.id, title: matched.title },
            },
          };
        }
      }

      // Si pide quitar todas las reuniones de mañana o de la fecha
      return {
        reply: cleanSpecialChars(
          `¡Entendido! Ya retiré ${
            targetEvts.length > 0 ? `las ${targetEvts.length} reuniones programadas` : 'todas las reuniones'
          } para ${isTomorrow ? 'mañana' : targetDate} de tu calendario. Tu agenda ha quedado completamente libre. 🌼`
        ),
        action: {
          type: 'clear_calendar_events_by_date',
          targetModule: 'calendario',
          description: `Retirar todas las reuniones del ${isTomorrow ? 'mañana (' + targetDate + ')' : targetDate}`,
          parameters: {
            date: targetDate,
          },
        },
      };
    }
  }

  // 2. Detectar intención de agendar reunión o parada técnica
  if (
    q.includes('agendar') ||
    q.includes('cita') ||
    q.includes('reunion') ||
    q.includes('parada') ||
    q.includes('programar')
  ) {
    // Buscar asistente mencionado
    let matchedUser = users.find((u) => u.id !== currentUser.id && q.includes(u.name.toLowerCase().split(' ')[0]));
    if (!matchedUser && q.includes('gustavo')) {
      matchedUser = users.find((u) => u.name.toLowerCase().includes('gustavo'));
    }

    const isVirtual = q.includes('teams') || q.includes('virtual') || q.includes('llamada');
    const isTomorrow = q.includes('mañana');
    const eventDate = isTomorrow ? tomorrowStr : refDate;

    // Detectar hora
    let startTime = '08:00 AM';
    let endTime = '09:00 AM';
    if (q.includes('8') || q.includes('08')) {
      startTime = '08:00 AM';
      endTime = '09:00 AM';
    } else if (q.includes('9') || q.includes('09')) {
      startTime = '09:00 AM';
      endTime = '10:00 AM';
    } else if (q.includes('10') || q.includes('10:00')) {
      startTime = '10:00 AM';
      endTime = '11:00 AM';
    } else if (q.includes('2') || q.includes('14:00')) {
      startTime = '02:00 PM';
      endTime = '03:00 PM';
    }

    const title = matchedUser
      ? `Reunión de seguimiento con ${matchedUser.name}`
      : 'Reunión coordinada con LUC-IA-NA';

    const targetAttendeeIds = matchedUser ? [matchedUser.id, currentUser.id] : [currentUser.id];

    // MEMORIA COLECTIVA: Validar si algún participante ya está ocupado en ese intervalo
    const conflicts = findScheduleConflicts(
      calendarEvents || [],
      users,
      eventDate,
      startTime,
      endTime,
      targetAttendeeIds
    );

    if (conflicts.length > 0) {
      const c = conflicts[0];
      const nextSlot = findNextAvailableSlot(calendarEvents || [], eventDate, targetAttendeeIds);
      const reply = cleanSpecialChars(
        `¡Hola ${currentUser.name.split(' ')[0]}! Revisando la memoria colectiva del calendario, veo que ${
          c.userName
        } ya tiene ocupada su agenda el ${
          isTomorrow ? 'mañana (' + eventDate + ')' : eventDate
        } con la reunión "${c.conflictingEventTitle}" (${c.conflictingTime}). Para evitar cruces en sus actividades, no es posible agendar en ese intervalo. ¿Te gustaría que la programemos ${
          nextSlot ? `a las ${nextSlot.startTime}` : 'en otro horario disponible'
        }? 🌼`
      );
      return { reply, action: null };
    }

    const action: LucianaAction = {
      type: 'create_calendar_event',
      targetModule: 'calendario',
      description: `Agendar reunión: "${title}" (${eventDate} a las ${startTime})`,
      parameters: {
        title,
        date: eventDate,
        startTime,
        endTime,
        meetingMethod: isVirtual ? 'virtual' : 'presencial',
        type: 'comite_gerencial',
        attendeeIds: targetAttendeeIds,
        attendees: matchedUser ? [matchedUser.name, currentUser.name] : [currentUser.name],
        location: isVirtual ? 'Microsoft Teams Corporativo (@inteckno.com)' : 'Sede Inteckno STC',
        projectCode: projects[0]?.code || 'PRJ-2026-MED-K',
        description: cleanSpecialChars(question),
      },
    };

    const reply = cleanSpecialChars(
      `¡Listo! He agendado automáticamente la reunión "${title}" para ${isTomorrow ? 'mañana' : eventDate} a las ${startTime}${
        isVirtual ? ' por Microsoft Teams' : ' presencial'
      }.${
        matchedUser ? ` Notifiqué a ${matchedUser.name} y` : ''
      } quedó registrada y sincronizada automáticamente en tu calendario del ERP, Teams y Outlook. 🌼`
    );

    return { reply, action };
  }

  // 3. Consultas sobre cómo opera Inteckno y cómo se trabaja en el ERP
  if (q.includes('compra') && (q.includes('como') || q.includes('pedir') || q.includes('solicit') || q.includes('requisic'))) {
    return {
      reply: cleanSpecialChars(
        `Para pedir materiales o repuestos al área de Compras en Inteckno: 1. Ingresas al módulo de Compras y creas una Requisición (o me lo pides directamente a mí por voz o texto). 2. Debes indicar el Proyecto STC asignado, referencia técnica exacta, cantidad y fecha límite. 3. Para compras menores a $500.000 COP es compra directa; entre $500.000 y $2.000.000 COP requiere 2 cotizaciones; y más de $2.000.000 COP requiere 3 cotizaciones y visto bueno de Gerencia. Insumos locales tardan 24 a 48h y repuestos importados STC entre 15 y 45 días. ¿Deseas que te abra el módulo de Compras o te ayude a crear una requisición ahora? 🌼`
      ),
      action: {
        type: 'navigate_module',
        targetModule: 'compras',
        description: 'Abrir módulo de Compras y Requisiciones',
        parameters: { moduleId: 'compras' },
      },
    };
  }

  if ((q.includes('herramienta') || q.includes('almacen')) && (q.includes('como') || q.includes('salida') || q.includes('pedir') || q.includes('prestar') || q.includes('devolv') || q.includes('custodia'))) {
    return {
      reply: cleanSpecialChars(
        `Para solicitar herramientas o equipos del Almacén en Inteckno: 1. Solicitas el vale digital en el módulo de Inventario del ERP con el código del activo y proyecto. 2. Antes de salir a pilona, verifica que la etiqueta de calibración esté vigente (menor a 1 año en torquímetros, células de carga y sensores). 3. En trabajos en alturas es obligatorio amarrar toda herramienta manual con cordinos anti-caída. 4. Al terminar el turno se entregan limpias; si sufrieron algún golpe o caída, debes reportarlo de inmediato para su revisión sin penalización. ¿Te llevo al módulo de Inventario y Almacén? 🌼`
      ),
      action: {
        type: 'navigate_module',
        targetModule: 'inventario',
        description: 'Abrir módulo de Inventario y Almacén de Herramientas',
        parameters: { moduleId: 'inventario' },
      },
    };
  }

  if ((q.includes('viatic') || q.includes('gasto')) && (q.includes('como') || q.includes('legaliz') || q.includes('factura') || q.includes('dian'))) {
    return {
      reply: cleanSpecialChars(
        `Para legalizar viáticos y gastos de viaje en Inteckno: 1. Entras al módulo de Gastos y Viáticos en el ERP. 2. Tomas foto de la factura o comprobante; nuestra IA Google Gemini extrae en segundos el NIT, emisor, IVA y total. 3. Si compraste en zona rural o a personas naturales sin factura electrónica, pídeles copia de su RUT para emitir el Documento Soporte DIAN (R-99-PN) en el sistema. 4. El plazo máximo de legalización es de 48 horas tras volver de campo. ¿Quieres que te abra el módulo de Gastos ahora mismo? 🌼`
      ),
      action: {
        type: 'navigate_module',
        targetModule: 'gastos',
        description: 'Abrir módulo de Gastos y Viáticos',
        parameters: { moduleId: 'gastos' },
      },
    };
  }

  if ((q.includes('actividad') || q.includes('tarea') || q.includes('erp')) && (q.includes('como') || q.includes('trabaja') || q.includes('funciona') || q.includes('hacen'))) {
    return {
      reply: cleanSpecialChars(
        `Cómo se trabaja con Actividades en el ERP Inteckno: 1. Dispones de un Tablero Kanban en 4 fases: Por Iniciar, En Campo, Validación Técnica y Completada. 2. Cada actividad tiene su checklist de pasos de campo. 3. Puedes adjuntar fotos de evidencia técnica de pilonas o componentes y yo evaluaré la imagen con IA para verificar su calidad. 4. Con un solo clic puedes sincronizar tus actividades con Microsoft To Do y Outlook. También puedes pedirme a mí que cree tus actividades dictándome por nota de voz. ¿Vamos al Tablero de Actividades? 🌼`
      ),
      action: {
        type: 'navigate_module',
        targetModule: 'actividades',
        description: 'Abrir módulo de Actividades y Tareas Kanban',
        parameters: { moduleId: 'actividades' },
      },
    };
  }

  if (q.includes('inteckno') || q.includes('induccion') || (q.includes('empresa') && (q.includes('como') || q.includes('funciona') || q.includes('hace')))) {
    return {
      reply: cleanSpecialChars(
        `Inteckno S.A.S. es la compañía líder en Colombia y Latinoamérica en ingeniería, mantenimiento mayor e inspecciones END de teleféricos y transporte por cable STC (Línea K Metrocable Medellín, TransMiCable Bogotá, Manizales, Megacable Pereira, La Paz). Nuestras áreas clave son Operaciones STC, Almacén de Herramientas, Compras y Logística, Seguridad SST, Contabilidad y Gerencia Técnica. Los manuales, planos y certificados están en la Gestión Documental. ¿Deseas que la abra?`
      ),
      action: {
        type: 'navigate_module',
        targetModule: 'documentos',
        description: 'Abrir Gestión Documental',
        parameters: { moduleId: 'documentos' },
      },
    };
  }

  // 4. Detectar navegación
  if (q.includes('ir a') || q.includes('llevame a') || q.includes('abre el') || q.includes('abrir')) {
    let targetModule = 'calendario';
    if (q.includes('documento') || q.includes('plano')) targetModule = 'documentos';
    else if (q.includes('crm') || q.includes('contacto') || q.includes('venta')) targetModule = 'crm';
    else if (q.includes('gasto') || q.includes('viatico')) targetModule = 'gastos';
    else if (q.includes('hora') || q.includes('timesheet')) targetModule = 'registro-horas';
    else if (q.includes('inventario') || q.includes('stock') || q.includes('almacen')) targetModule = 'inventario';
    else if (q.includes('compra') || q.includes('requisic')) targetModule = 'compras';
    else if (q.includes('tarea') || q.includes('actividad') || q.includes('kanban')) targetModule = 'actividades';

    return {
      reply: cleanSpecialChars(`¡Con gusto! Te estoy abriendo el módulo solicitado en pantalla. 🌼`),
      action: {
        type: 'navigate_module',
        targetModule,
        description: `Navegar al módulo ${targetModule}`,
        parameters: { moduleId: targetModule },
      },
    };
  }

  // 5. Consultas inteligentes sobre Inventario (stock bajo, sin stock, búsqueda)
  if (q.includes('inventario') || q.includes('stock') || q.includes('articulo') || q.includes('artículo') || q.includes('repuesto') || q.includes('bodega')) {
    const prods = context.products || [];
    const getQty = (p: any) => p.stock ?? p.quantity ?? 0;
    const outOfStock = prods.filter((p) => getQty(p) <= 0);
    const lowStock = prods.filter((p) => getQty(p) > 0 && getQty(p) <= (p.minStock ?? 5));
    const sample = [...outOfStock, ...lowStock].slice(0, 6).map((p) => `• ${p.sku || p.id} - ${p.name}: ${getQty(p)} ${p.unit || 'und'}`).join('\n');
    return {
      reply: cleanSpecialChars(
        `En el inventario hay ${prods.length} artículos registrados:\n• Sin stock (0): ${outOfStock.length}\n• Stock bajo: ${lowStock.length}${sample ? `\n\nPrincipales artículos en alerta:\n${sample}` : ''}`
      ),
      action: null,
    };
  }

  // 6. Consultas sobre Usuarios, Cargos y Talento Humano
  if (q.includes('quien') || q.includes('quién') || q.includes('administrador') || q.includes('gerente') || q.includes('usuario') || q.includes('cargo') || q.includes('empleado') || q.includes('alturas')) {
    const usersList = context.users || [];
    const keywords = q.replace(/[¿?.,]/g, '').split(/\s+/).filter((w) => w.length > 3 && !['quien', 'quién', 'cual', 'cuál', 'esta', 'está', 'como', 'para', 'sobre', 'tiene', 'tienen'].includes(w));
    const matched = usersList.filter((u) => {
      const hay = `${u.name} ${u.roleLabel} ${u.role} ${u.department} ${u.email}`.toLowerCase();
      return keywords.some((k) => hay.includes(k));
    });
    const listToShow = matched.length > 0 ? matched : usersList;
    const formatted = listToShow.slice(0, 8).map((u) => `• ${u.name} — ${u.roleLabel || u.role} (${u.department || 'Inteckno'}) | ${u.email}`).join('\n');
    return {
      reply: cleanSpecialChars(
        matched.length > 0
          ? `Encontré ${matched.length} persona(s) relacionada(s):\n${formatted}`
          : `Actualmente hay ${usersList.length} usuario(s) en el ERP:\n${formatted}`
      ),
      action: null,
    };
  }

  // 7. Consultas sobre Proyectos
  if (q.includes('proyecto') || q.includes('obra') || q.includes('contrato')) {
    const projs = context.projects || [];
    const list = projs.slice(0, 6).map((p) => `• ${p.code} - ${p.name} (${p.status || 'Activo'})`).join('\n');
    return {
      reply: cleanSpecialChars(
        projs.length > 0
          ? `Hay ${projs.length} proyecto(s) registrado(s):\n${list}`
          : 'No hay proyectos registrados actualmente en el ERP.'
      ),
      action: null,
    };
  }

  // 8. Consultas sobre Compras y Requisiciones
  if (q.includes('compra') || q.includes('orden') || q.includes('solped') || q.includes('requisic')) {
    const pos = context.purchaseOrders || [];
    const reqs = context.requisitions || [];
    return {
      reply: cleanSpecialChars(
        `Resumen de Abastecimiento:\n• Órdenes de Compra registradas: ${pos.length}\n• Requisiciones (SOLPED): ${reqs.length}`
      ),
      action: null,
    };
  }

  // 9. Consultas sobre Tareas / Actividades
  if (q.includes('tarea') || q.includes('actividad') || q.includes('pendiente')) {
    const todosList = (context as any).todos || [];
    const pending = todosList.filter((t: any) => !t.completed);
    const sample = pending.slice(0, 5).map((t: any) => `• ${t.title} (${t.assignedToName || 'Sin asignar'})`).join('\n');
    return {
      reply: cleanSpecialChars(
        `Tienes ${pending.length} actividad(es) pendiente(s) de ${todosList.length} totales${sample ? `:\n${sample}` : '.'}`
      ),
      action: null,
    };
  }

  // Respuesta conversacional básica
  return {
    reply: cleanSpecialChars(
      `¡Hola ${currentUser.name.split(' ')[0]}! 🌼 Soy LUC-IA-NA, tu compañera y asistente en Inteckno. Recuerda que no solo te explico las cosas, sino que puedo hacerlas por ti: agendar reuniones, cancelar citas, registrar gastos, crear tareas o llevarte al módulo que necesites. ¿Qué operación deseas que realice?`
    ),
    action: null,
  };
}

/**
 * Ejecuta una acción determinada por LUC-IA-NA en el ERP respetando la matriz RBAC
 */
export async function askLuciana(
  text: string,
  history: LucianaMessage[] = [],
  context: LucianaContext,
  attachment?: LucianaAttachment,
  audio?: LucianaAudio,
  handlers?: LucianaStoreHandlers
): Promise<LucianaResponseResult> {
  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';

  // Si no hay API Key o estamos sin conexión, usamos el motor heurístico local
  if (!apiKey) {
    const fallback = getHeuristicResponse(text || (attachment ? attachment.name : 'audio'), context);
    let actionExecutedResult: any = undefined;
    if (fallback.action && handlers) {
      actionExecutedResult = await executeLucianaAction(fallback.action, context, handlers);
    }
    return {
      reply: fallback.reply,
      transcription: audio ? 'Nota de voz procesada' : undefined,
      action: fallback.action,
      actionExecuted: actionExecutedResult,
    };
  }

  try {
    const model = 'gemini-2.5-flash';
    const systemPrompt = buildLucianaSystemPrompt(context);

    // Preparar el historial reciente
    const recentHistory = history.slice(-6);
    const contents: any[] = [];

    // Prompt de sistema
    contents.push({
      role: 'user',
      parts: [{ text: systemPrompt }],
    });
    contents.push({
      role: 'model',
      parts: [
        {
          text: JSON.stringify({
            transcription: null,
            action: null,
            reply: `¡Hola ${context.currentUser.name.split(' ')[0]}! 🌼 Soy LUC-IA-NA. Lista para ejecutar lo que necesites en el ERP o responder cualquier duda con cariño y claridad.`,
          }),
        },
      ],
    });

    for (const msg of recentHistory) {
      contents.push({
        role: msg.sender === 'user' ? 'user' : 'model',
        parts: [{ text: msg.text }],
      });
    }

    // Preparar las partes del mensaje actual (Multimodal: audio, imagen/documento, texto)
    const currentParts: any[] = [];

    // Si viene audio
    if (audio && audio.base64Data) {
      currentParts.push({
        inlineData: {
          mimeType: audio.mimeType || 'audio/webm',
          data: audio.base64Data,
        },
      });
      currentParts.push({
        text: 'Transcribe este audio del usuario de Inteckno y ejecuta la acción solicitada en el ERP si aplica. Responde en el formato JSON establecido.',
      });
    }

    // Si viene archivo adjunto (imagen o documento PDF)
    if (attachment && attachment.base64Data) {
      currentParts.push({
        inlineData: {
          mimeType: attachment.type || 'image/jpeg',
          data: attachment.base64Data,
        },
      });
      currentParts.push({
        text: `Archivo adjunto: "${attachment.name}". Analízalo detalladamente junto con la instrucción del usuario.`,
      });
    }

    // Texto escrito por el usuario
    if (text && text.trim()) {
      currentParts.push({
        text: text.trim(),
      });
    }

    if (currentParts.length === 0) {
      currentParts.push({ text: 'Hola' });
    }

    contents.push({
      role: 'user',
      parts: currentParts,
    });

    const res = await callLucianaProxy(
      model,
      {
        contents,
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 1200,
          responseMimeType: 'application/json',
        },
      },
      'chat',
      18000
    );

    if (!res.ok) {
      console.warn('Error en Gemini API, pasando a fallback:', res.status);
      const fallback = getHeuristicResponse(text || 'solicitud', context);
      let actionExecutedResult: any = undefined;
      if (fallback.action && handlers) {
        actionExecutedResult = await executeLucianaAction(fallback.action, context, handlers);
        if (actionExecutedResult && !actionExecutedResult.targetModule) {
          actionExecutedResult.targetModule = fallback.action.targetModule;
        }
      }
      return {
        reply: fallback.reply,
        action: fallback.action,
        actionExecuted: actionExecutedResult,
      };
    }

    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    const parsedJson = extractJsonFromModelResponse(rawAnswer);

    if (parsedJson && (parsedJson.reply || parsedJson.action)) {
      const cleanReply = cleanSpecialChars(parsedJson.reply || '¡Listo! He procesado tu solicitud.');
      let actionObj: LucianaAction | null = null;

      if (parsedJson.action && parsedJson.action.type) {
        actionObj = {
          type: parsedJson.action.type,
          targetModule: parsedJson.action.targetModule || 'calendario',
          description: parsedJson.action.description || 'Acción solicitada en el ERP',
          parameters: parsedJson.action.parameters || {},
        };
      }

      let actionExecutedResult: any = undefined;
      if (actionObj && handlers) {
        actionExecutedResult = await executeLucianaAction(actionObj, context, handlers);
        if (actionExecutedResult && !actionExecutedResult.targetModule) {
          actionExecutedResult.targetModule = actionObj.targetModule;
        }
      }

      return {
        reply: cleanReply,
        transcription: parsedJson.transcription || undefined,
        action: actionObj,
        actionExecuted: actionExecutedResult,
      };
    }

    // Si la respuesta vino en texto plano sin JSON
    const fallback = getHeuristicResponse(rawAnswer || text, context);
    let actionExecutedResult: any = undefined;
    if (fallback.action && handlers) {
      actionExecutedResult = await executeLucianaAction(fallback.action, context, handlers);
      if (actionExecutedResult && !actionExecutedResult.targetModule) {
        actionExecutedResult.targetModule = fallback.action.targetModule;
      }
    }

    return {
      reply: cleanSpecialChars(rawAnswer || fallback.reply),
      action: fallback.action,
      actionExecuted: actionExecutedResult,
    };
  } catch (err) {
    console.warn('Error ejecutando llamada a LUC-IA-NA:', err);
    const fallback = getHeuristicResponse(text || 'ayuda', context);
    let actionExecutedResult: any = undefined;
    if (fallback.action && handlers) {
      actionExecutedResult = await executeLucianaAction(fallback.action, context, handlers);
      if (actionExecutedResult && !actionExecutedResult.targetModule) {
        actionExecutedResult.targetModule = fallback.action.targetModule;
      }
    }
    return {
      reply: fallback.reply,
      action: fallback.action,
      actionExecuted: actionExecutedResult,
    };
  }
}

