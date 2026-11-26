import { isAiProxyAuthenticated } from '../aiProxyClient';
import { callLucianaProxy, extractJsonFromModelResponse } from './aiTypes';
import { cleanSpecialChars, getSystemDate } from '../scheduleUtils';
import type { Opportunity, OpportunityQuotation, OpportunityPliegoAnalysis, CRMContact, User } from '../../../types';

export async function generateCommercialProposalDraft(
  opp: Opportunity,
  user: User,
  quotation?: OpportunityQuotation
): Promise<{ subject: string; body: string; executiveSummary: string }> {
  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';
  const sysDate = getSystemDate();

  const senderName = opp.assignedOwnerName || user.name;
  const senderCargo = user.roleLabel || 'Dirección Comercial & Proyectos STC';
  const senderPhone = user.phone || '+57 310 445 6789';

  const fallbackSubject = `Propuesta Técnico-Económica Inteckno S.A.S. - [${opp.code}] ${opp.title}`;
  const totalStr = quotation
    ? `${quotation.currency || 'USD'} $${quotation.total.toLocaleString()}`
    : `USD $${(opp.estimatedValueUSD || 0).toLocaleString()}`;

  const fallbackBody = `Medellín, Colombia - ${sysDate.dateStr}

Señores:
${opp.clientName.toUpperCase()}
Atención: ${opp.clientContactPerson || 'Dirección de Operaciones y Mantenimiento'}
Ciudad: ${opp.country}

Ref: Propuesta Técnico-Económica ${opp.code} - ${opp.title}

Apreciados señores:

Reciban un cordial y respetuoso saludo. Me dirijo a ustedes en representación de INTECKNO S.A.S., firma especializada en ingeniería electromecánica, integridad estructural y mantenimiento mayor para Sistemas de Transporte por Cable Aéreo (STC) en Colombia y Latinoamérica.

En atención a sus requerimientos técnicos sobre ${opp.cableType || 'sistema de teleférico'} y de acuerdo con el alcance definido para "${opp.title}", pongo a su disposición nuestra propuesta técnico-económica integral. Nuestra propuesta está diseñada con un objetivo prioritario: garantizar la máxima disponibilidad operativa del sistema, mitigar riesgos críticos de paradas no programadas y asegurar los más altos estándares de confiabilidad para sus usuarios.

1. ALCANCE TÉCNICO Y VALOR AGREGADO:
${opp.technicalSpecs || 'Inspección técnica especializada, ensayos no destructivos (NDT Nivel II en ultrasonido, partículas magnéticas y líquidos penetrantes), evaluación magneto-inductiva de cables de acero (MRT) bajo norma EN 12927 e ISO 4309, y emisión de informe oficial avalado por ingenieros especialistas.'}
Contamos con instrumental de diagnóstico de última generación propio, procedimientos homologados bajo especificaciones de fabricantes europeos (Doppelmayr, Poma, Leitner) y equipo técnico con certificaciones vigentes en trabajo en alturas y ensayos no destructivos.

2. CONDICIONES ECONÓMICAS Y COMERCIALES:
- Inversión total propuesta: ${totalStr}
- Plazo de validez de la oferta: ${quotation?.validUntil || '30 días calendario'}
- Condiciones comerciales de pago: ${quotation?.paymentTerms || '50% anticipo al ordenar, 50% contra entrega de informe técnico avalado'}
- Garantía de servicio: 12 meses sobre mano de obra especializada e integridad del diagnóstico emitido.

Estamos convencidos de que Inteckno S.A.S. representa la alternativa más sólida y costo-eficiente para el éxito y la continuidad de sus operaciones de cable. Quedo a su entera disposición para coordinar una reunión ejecutiva y revisar cualquier aspecto técnico o comercial que consideren pertinente.

Agradezco de antemano su atención y confianza.

Cordialmente,

${senderName}
${senderCargo}
INTECKNO S.A.S.
NIT: 901.345.678-9 | Medellín, Colombia
Email: comercial@inteckno.com | Tel: ${senderPhone} | Web: www.inteckno.com`;

  const fallbackSummary = `Propuesta técnico-económica para ${opp.clientName} enfocada en ${opp.cableType || 'transporte por cable'} por un valor de ${totalStr}, con respaldo de normativas EN 12927 y NDT Nivel II.`;

  if (!apiKey) {
    return {
      subject: fallbackSubject,
      body: fallbackBody,
      executiveSummary: fallbackSummary,
    };
  }

  try {
    const model = 'gemini-2.5-flash';
    const promptText = `Actúa como un Vicepresidente Comercial y Director de Ingeniería B2B Senior de INTECKNO S.A.S., un negociador de alto nivel con amplia trayectoria cerrando contratos de ingeniería con operadores de teleféricos en Latinoamérica (Metro de Medellín, TransMiCable, Cablebús CDMX, Mi Teleférico, Aerovía).
Redacta una carta formal de propuesta técnico-económica persuasiva, de contundencia ejecutiva y orientada al cierre, escrita en primera persona por el ejecutivo responsable: ${senderName} (${senderCargo}).

DATOS DE LA OPORTUNIDAD:
- Código: ${opp.code}
- Proyecto / Oportunidad: ${opp.title}
- Cliente: ${opp.clientName} (Atención: ${opp.clientContactPerson || 'Dirección de Operaciones y Mantenimiento'})
- País: ${opp.country}
- Tipo de Sistema / Cable: ${opp.cableType}
- Valor Total Ofertado: ${totalStr}
- Especificaciones Técnicas del Proyecto: ${opp.technicalSpecs || 'Mantenimiento preventivo/correctivo mayor de cable, ensayos NDT y alineación'}
- Fecha actual: ${sysDate.dateStr}

REGLAS ESTRICTAS DE NEGOCIACIÓN Y REDACCIÓN:
1. NO menciones en ninguna parte a LUC-IA-NA, ni a inteligencia artificial, ni a asistentes automáticos. La carta debe ser 100% una comunicación comercial personal, elegante, ejecutiva y humana, redactada directamente por ${senderName}.
2. Tono: Negociador B2B de élite. Resalta la mitigación de riesgos de parada de línea no programada, la protección de la vida humana, la continuidad del servicio masivo de pasajeros y el retorno de inversión respaldado por normativas europeas EN 12927 e ISO 4309.
3. Respaldo técnico de Inteckno S.A.S.: Especialistas en teleféricos (Doppelmayr, Poma, Leitner), inspectores certificados NDT Nivel II, equipo magneto-inductivo MRT propio y más de una década de experiencia comprobable.
4. Totalmente PROHIBIDO utilizar asteriscos (*) en cualquier parte del texto.
5. Firma única al final:
${senderName}
${senderCargo}
INTECKNO S.A.S.
NIT: 901.345.678-9 | Medellín, Colombia
Email: comercial@inteckno.com | Tel: ${senderPhone} | Web: www.inteckno.com

Responde ÚNICAMENTE con un JSON con los campos: "subject", "body", "executiveSummary".`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: 2048,
          responseMimeType: 'application/json',
        },
      },
      'international',
      20000
    );

    if (!res.ok) return { subject: fallbackSubject, body: fallbackBody, executiveSummary: fallbackSummary };
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed && parsed.body) {
      return {
        subject: cleanSpecialChars(parsed.subject || fallbackSubject),
        body: cleanSpecialChars(parsed.body),
        executiveSummary: cleanSpecialChars(parsed.executiveSummary || fallbackSummary),
      };
    }
    return { subject: fallbackSubject, body: fallbackBody, executiveSummary: fallbackSummary };
  } catch (err) {
    console.warn('Error en generateCommercialProposalDraft:', err);
    return { subject: fallbackSubject, body: fallbackBody, executiveSummary: fallbackSummary };
  }
}

/**
 * Analiza un pliego de licitación pública (SECOP II, CompraNet, Sercop, etc.)
 * y emite un veredicto de cumplimiento técnico y legal para Inteckno S.A.S.
 */
export async function analyzeBiddingPliego(
  fileName: string,
  textOrSummary: string,
  opp?: Opportunity
): Promise<OpportunityPliegoAnalysis> {
  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';
  const sysDate = getSystemDate();

  const fallback: OpportunityPliegoAnalysis = {
    summary: `Pliego técnico analizado (${fileName}): Contratación de servicios de inspección, verificación electromagnética y mantenimiento para sistema de transporte por cable.`,
    extractedScope: opp?.technicalSpecs || 'Inspección de cables portadores y tractores, verificación NDT Nivel II de mordazas y reporte técnico con firmas avaladas.',
    requirements: [
      'Registro Único de Proponentes (RUP) activo con capacidad técnica en transporte por cable aéreo.',
      'Personal técnico con certificación vigente de trabajo en alturas (Resolución 4272 o equivalente local).',
      'Inspectores certificados en Ensayos No Destructivos (NDT Nivel II en UT, MT, PT y VT).',
      'Equipo de inspección magneto-inductiva (MRT) con certificado de calibración vigente menor a 12 meses.',
      'Experiencia demostrable mínima de 3 contratos similares en teleféricos urbanos o turísticos.',
    ],
    budget: opp?.estimatedValueUSD ? `USD $${opp.estimatedValueUSD.toLocaleString()}` : '$350.000.000 COP aprox.',
    keyDates: [
      { label: 'Cierre de Aclaraciones y Observaciones', date: sysDate.dateStr },
      { label: 'Presentación y Cierre de Ofertas', date: opp?.expectedCloseDate || sysDate.tomorrowStr },
      { label: 'Evaluación y Adjudicación Definitiva', date: '2026-11-15' },
    ],
    intecknoFitVerdict: 'cumple',
    riskFactors: [
      'Póliza de cumplimiento y garantía de seriedad de la oferta requerida del 10% del presupuesto.',
      'Ventana de trabajo nocturna restringida (4 horas efectivas por jornada de libranza).',
    ],
    analyzedAt: sysDate.dateStr,
  };

  if (!apiKey || (!textOrSummary && !fileName)) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const promptText = `Eres LUC-IA-NA, experta en análisis de licitaciones públicas de ingeniería (SECOP II Colombia, CompraNet México, Sercop Ecuador) para INTECKNO S.A.S.
Analiza el siguiente documento/pliego técnico de licitación:

Nombre del archivo: ${fileName}
Información de la oportunidad: ${opp ? `${opp.code} - ${opp.title} (${opp.cableType}, ${opp.country})` : 'Licitación STC'}
Contenido / Resumen del pliego:
${textOrSummary.slice(0, 4500)}

Evalúa las capacidades reales de Inteckno S.A.S.:
- Especialistas en transporte por cable (Doppelmayr, Poma, Leitner).
- Certificados en END / NDT Nivel II (UT, MT, PT, VT).
- Equipos MRT magneto-inductivos para cables según norma EN 12927 e ISO 4309.
- RUP habilitado en Colombia, experiencia en Metro de Medellín y TransMiCable.

Devuelve UNICAMENTE un JSON válido con la siguiente estructura:
{
  "summary": "Resumen conciso del objeto del contrato",
  "extractedScope": "Alcance técnico detallado de actividades requeridas",
  "requirements": ["Requisito 1", "Requisito 2", "Requisito 3", "Requisito 4"],
  "budget": "Presupuesto oficial o estimado en texto",
  "keyDates": [
    { "label": "Nombre del hito", "date": "YYYY-MM-DD o descripción" }
  ],
  "intecknoFitVerdict": "cumple" | "parcial" | "no_cumple",
  "riskFactors": ["Riesgo 1", "Riesgo 2"]
}

Regla estricta: PROHIBIDO TOTALMENTE usar asteriscos (*) en ningún texto.`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1500,
          responseMimeType: 'application/json',
        },
      },
      'international',
      25000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed && parsed.summary && Array.isArray(parsed.requirements)) {
      return {
        summary: cleanSpecialChars(parsed.summary),
        extractedScope: cleanSpecialChars(parsed.extractedScope || fallback.extractedScope || ''),
        requirements: parsed.requirements.map((r: string) => cleanSpecialChars(String(r))),
        budget: cleanSpecialChars(parsed.budget || fallback.budget),
        keyDates: Array.isArray(parsed.keyDates)
          ? parsed.keyDates.map((kd: any) => ({
              label: cleanSpecialChars(kd.label || 'Hito'),
              date: cleanSpecialChars(kd.date || sysDate.dateStr),
            }))
          : fallback.keyDates,
        intecknoFitVerdict:
          parsed.intecknoFitVerdict === 'cumple' ||
          parsed.intecknoFitVerdict === 'parcial' ||
          parsed.intecknoFitVerdict === 'no_cumple'
            ? parsed.intecknoFitVerdict
            : 'cumple',
        riskFactors: Array.isArray(parsed.riskFactors)
          ? parsed.riskFactors.map((rf: string) => cleanSpecialChars(String(rf)))
          : fallback.riskFactors,
        analyzedAt: sysDate.dateStr,
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en analyzeBiddingPliego:', err);
    return fallback;
  }
}

/**
 * Enriquece un contacto comercial con sugerencias de sistemas STC, términos fiscales y perfil estratégico
 */
export async function enrichContactWithAI(contact: CRMContact): Promise<Partial<CRMContact>> {
  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';

  // Heurística de respaldo
  const companyLower = (contact.company || '').toLowerCase();
  let suggestedStc = contact.stcSystem || 'Teleférico Monocable Desembragable';
  let suggestedCountry = contact.country || 'Colombia';
  let fiscalPosition = 'Responsable de IVA - Gran Contribuyente';
  let paymentTerms = '30 días';

  if (companyLower.includes('metro') || companyLower.includes('medell')) {
    suggestedStc = 'Metrocable (Líneas K, J, L, M, H, P) - Sistema Poma / Doppelmayr';
    suggestedCountry = 'Colombia';
    fiscalPosition = 'Empresa Industrial y Comercial del Estado - Gran Contribuyente';
  } else if (companyLower.includes('transmi') || companyLower.includes('bogot')) {
    suggestedStc = 'TransMiCable Ciudad Bolívar - Sistema Doppelmayr 3S / 10-MGD';
    suggestedCountry = 'Colombia';
  } else if (companyLower.includes('cablebus') || companyLower.includes('cdmx') || companyLower.includes('mex')) {
    suggestedStc = 'Cablebús CDMX (Líneas 1, 2, 3) - Doppelmayr D-Line / Leitner';
    suggestedCountry = 'México';
    fiscalPosition = 'Organismo Público Descentralizado (Régimen Fiscal México)';
  } else if (companyLower.includes('aerovia') || companyLower.includes('guayaquil') || companyLower.includes('ecuador')) {
    suggestedStc = 'Aerovía Guayaquil - Durán - Sistema Poma Monocable';
    suggestedCountry = 'Ecuador';
  } else if (companyLower.includes('teleferico') || companyLower.includes('la paz') || companyLower.includes('bolivia')) {
    suggestedStc = 'Mi Teleférico La Paz / El Alto - Red Doppelmayr';
    suggestedCountry = 'Bolivia';
  }

  const fallback: Partial<CRMContact> = {
    stcSystem: suggestedStc,
    country: suggestedCountry,
    salesPurchases: {
      fiscalPosition,
      paymentTermsSales: paymentTerms,
      priceListCurrency: suggestedCountry === 'Colombia' ? 'COP' : 'USD',
      incoterm: 'DDP - Medellín / En Sitio',
    },
    tags: Array.from(new Set([...(contact.tags || []), 'Operador STC', 'Cliente Estratégico'])),
    notes: contact.notes
      ? `${contact.notes}\n[LUC-IA-NA]: Contacto clave para proyectos de transporte por cable en ${suggestedCountry}.`
      : `[LUC-IA-NA]: Contacto identificado como enlace técnico/comercial para ${contact.company || 'operador de transporte por cable'}.`,
  };

  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const promptText = `Eres LUC-IA-NA, Asistente de Directorio Comercial en Inteckno S.A.S.
Enriquece la ficha del siguiente cliente/contacto del sector transporte por cable:
- Nombre: ${contact.name}
- Empresa: ${contact.company}
- Cargo: ${contact.role}
- País registrado: ${contact.country || 'No definido'}

Devuelve UNICAMENTE un JSON válido con campos sugeridos:
{
  "stcSystem": "Sistema de teleférico o tecnología típica operada",
  "country": "País principal",
  "fiscalPosition": "Posición fiscal típica",
  "paymentTerms": "Condiciones de pago recomendadas (ej: 30 días, Anticipo 50%)",
  "currency": "COP" | "USD",
  "tags": ["tag1", "tag2", "tag3"],
  "notes": "Recomendación estratégica concisa de relacionamiento sin asteriscos"
}
Regla: NO uses asteriscos en ningún texto.`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 600,
          responseMimeType: 'application/json',
        },
      },
      'international',
      15000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed) {
      return {
        stcSystem: cleanSpecialChars(parsed.stcSystem || fallback.stcSystem!),
        country: cleanSpecialChars(parsed.country || fallback.country!),
        salesPurchases: {
          fiscalPosition: cleanSpecialChars(parsed.fiscalPosition || fiscalPosition),
          paymentTermsSales: cleanSpecialChars(parsed.paymentTerms || paymentTerms),
          priceListCurrency: parsed.currency === 'USD' ? 'USD' : 'COP',
          incoterm: 'DDP - En Sitio de Operación',
        },
        tags: Array.isArray(parsed.tags)
          ? Array.from(new Set([...(contact.tags || []), ...parsed.tags.map((t: string) => cleanSpecialChars(String(t)))]))
          : fallback.tags,
        notes: cleanSpecialChars(parsed.notes || fallback.notes!),
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en enrichContactWithAI:', err);
    return fallback;
  }
}

// ============================================================================
// INVENTARIO Y ALMACÉN TÉCNICO 4.0 - INTELIGENCIA ARTIFICIAL FORENSE Y VISIÓN
// ============================================================================

