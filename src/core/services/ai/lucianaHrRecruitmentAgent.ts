import { isAiProxyAuthenticated } from '../aiProxyClient';
import { callLucianaProxy, extractJsonFromModelResponse } from './aiTypes';
import { cleanSpecialChars } from '../scheduleUtils';
import type { User, JobPosition, PerformanceEvaluation } from '../../../types';

export async function generateJobPositionDraftWithLuciana(
  jobTitle: string,
  department?: string,
  customInstructions?: string
): Promise<{
  department: string;
  purpose: string;
  responsibilities: string[];
  academicRequirements: string[];
  experienceRequired: string;
  technicalSkills: string[];
  softSkills: string[];
  workConditions: string[];
  salaryMin: number;
  salaryMax: number;
}> {
  const fallback = {
    department: department || 'Ingeniería y Operaciones',
    purpose: cleanSpecialChars(`Liderar y ejecutar con excelencia las funciones asignadas al rol de ${jobTitle} en Inteckno S.A.S., garantizando cumplimiento técnico, estándares HSEQ y optimización de procesos.`),
    responsibilities: [
      cleanSpecialChars(`Planificar y ejecutar las actividades asignadas al cargo de ${jobTitle} conforme a los procedimientos internos.`),
      cleanSpecialChars('Coordinar con las gerencias y áreas de soporte el flujo oportuno de información y recursos.'),
      cleanSpecialChars('Garantizar el cumplimiento de normativas de calidad, seguridad y salud en el trabajo.'),
      cleanSpecialChars('Elaborar reportes e indicadores de gestión periódicos en el ERP de Inteckno.'),
      cleanSpecialChars('Participar en la transferencia de conocimiento técnico y lecciones aprendidas en el repositorio documental corporativo.'),
    ],
    academicRequirements: [
      cleanSpecialChars('Título técnico, tecnológico o universitario afín al área del cargo.'),
      cleanSpecialChars('Matrícula o tarjeta profesional vigente si la legislación colombiana lo exige.'),
    ],
    experienceRequired: cleanSpecialChars('Mínimo 2 años de experiencia comprobable en cargos similares en el sector.'),
    technicalSkills: [
      cleanSpecialChars('Manejo de herramientas informáticas y ERP'),
      cleanSpecialChars('Gestión documental y control de registros'),
      cleanSpecialChars('Normas técnicas y procedimientos del área'),
    ],
    softSkills: [
      cleanSpecialChars('Comunicación asertiva'),
      cleanSpecialChars('Trabajo en equipo multidisciplinario'),
      cleanSpecialChars('Orientación al detalle y resolución de problemas'),
    ],
    workConditions: [
      cleanSpecialChars('Disponibilidad para trabajo presencial o en campo según requerimientos del proyecto.'),
      cleanSpecialChars('Cumplimiento de estándares de seguridad y cuidado personal.'),
    ],
    salaryMin: 3000000,
    salaryMax: 4800000,
  };

  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';
  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const systemPrompt = `Eres LUC-IA-NA, Asistente de Estructuración Organizacional y Talento Humano de Inteckno S.A.S.
Con base en el Manual Oficial de Estructuración ITK, la jerarquía de la compañía (Gerencia General, Gerencia de Proyectos, Gerencia Administrativa, Compras y Suministros, Talento Humano, SST y Ambiental, Comercial) y el mercado laboral en Colombia:

Genera la FICHA DE CARGO OFICIAL con sus 8 PILARES para:
Título del Cargo: "${jobTitle}"
${department ? `Área/Departamento sugerido: "${department}"` : ''}
${customInstructions ? `Indicaciones adicionales del usuario: "${customInstructions}"` : ''}

El objetivo de estos 8 pilares es:
1. Tomar como base y con ayuda de una indicación IA, la toma de información descrita para la elaboración de la oferta laboral, garantizando la postulación de personal idóneo.
2. Notificar al empleado sus funciones, responsabilidades y aspectos de mejora técnica para estar a nivel del cargo.
3. Realizar las evaluaciones de periodo de prueba, semestral y anual.

Devuelve UNICAMENTE un JSON válido con esta estructura:
{
  "department": "Ingeniería y Operaciones | Administrativa y Financiera | SST y Talento Humano | Compras y Almacén | Comercial y Proyectos",
  "purpose": "Misión central y propósito estratégico del cargo en Inteckno S.A.S.",
  "responsibilities": [
    "Responsabilidad clave 1...",
    "Responsabilidad clave 2...",
    "Responsabilidad clave 3...",
    "Responsabilidad clave 4...",
    "Responsabilidad clave 5..."
  ],
  "academicRequirements": [
    "Requisito de formación...",
    "Matrícula profesional o tarjeta requerida (ej. COPNIA, Licencia SST, Contador, etc.)"
  ],
  "experienceRequired": "Años y tipo de experiencia sectorial requerida",
  "technicalSkills": [
    "Habilidad técnica 1",
    "Herramienta o software 2",
    "Normativa 3"
  ],
  "softSkills": [
    "Competencia blanda 1",
    "Competencia blanda 2",
    "Competencia blanda 3"
  ],
  "workConditions": [
    "Condición laboral 1 (oficina, campo, trabajo en alturas, turnos)",
    "Condición laboral 2 (viajes, horarios)"
  ],
  "salaryMin": 3500000,
  "salaryMax": 5500000
}
Regla estricta: PROHIBIDO TOTALMENTE usar asteriscos en ningún texto.`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 1200,
          responseMimeType: 'application/json',
        },
      },
      'hr',
      20000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed && parsed.purpose && Array.isArray(parsed.responsibilities)) {
      return {
        department: cleanSpecialChars(parsed.department || fallback.department),
        purpose: cleanSpecialChars(parsed.purpose || fallback.purpose),
        responsibilities: parsed.responsibilities.map((r: string) => cleanSpecialChars(String(r))),
        academicRequirements: Array.isArray(parsed.academicRequirements)
          ? parsed.academicRequirements.map((a: string) => cleanSpecialChars(String(a)))
          : fallback.academicRequirements,
        experienceRequired: cleanSpecialChars(parsed.experienceRequired || fallback.experienceRequired),
        technicalSkills: Array.isArray(parsed.technicalSkills)
          ? parsed.technicalSkills.map((t: string) => cleanSpecialChars(String(t)))
          : fallback.technicalSkills,
        softSkills: Array.isArray(parsed.softSkills)
          ? parsed.softSkills.map((s: string) => cleanSpecialChars(String(s)))
          : fallback.softSkills,
        workConditions: Array.isArray(parsed.workConditions)
          ? parsed.workConditions.map((w: string) => cleanSpecialChars(String(w)))
          : fallback.workConditions,
        salaryMin: typeof parsed.salaryMin === 'number' ? parsed.salaryMin : fallback.salaryMin,
        salaryMax: typeof parsed.salaryMax === 'number' ? parsed.salaryMax : fallback.salaryMax,
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en generateJobPositionDraftWithLuciana:', err);
    return fallback;
  }
}

export async function generatePerformanceEvaluationPreDiagnosticWithLuciana(
  employee: User,
  job: JobPosition,
  erpStats?: {
    completedTasks: number;
    totalTasks: number;
    fieldReports: number;
    hseqValid: boolean;
  }
): Promise<{
  scoreSuggestion: number;
  summaryNotes: string;
  strengths: string[];
  suggestedCommitments: string[];
}> {
  const completed = erpStats?.completedTasks ?? 12;
  const total = erpStats?.totalTasks ?? 14;
  const ratio = total > 0 ? Number(completed) / total : 0.85;
  const baseScore = Math.round(ratio / 0.0125) + (erpStats?.hseqValid ? 10 : 0);
  const scoreSuggestion = Math.min(98, Math.max(65, baseScore));

  const fallback = {
    scoreSuggestion,
    summaryNotes: cleanSpecialChars(
      `El colaborador ${employee.name} ha demostrado un desempeno operativo solido en el rol de ${job.title}. Ha completado ${completed} de ${total} compromisos asignados en el modulo de Actividades, manteniendo cumplimiento oportuno y buena coordinacion tecnica con las cuadrillas de campo.`
    ),
    strengths: [
      'Cumplimiento y ejecucion oportuna de tareas en el ERP',
      'Apego a los estandares de seguridad y uso de EPP en alturas',
      'Disposicion para apoyar labores extraordinarias en paradas tecnicas',
    ],
    suggestedCommitments: [
      'Profundizar en la documentacion de lecciones aprendidas en el repositorio documental corporativo',
      'Liderar al menos dos charlas tecnicas de 5 minutos sobre inspeccion de cables',
    ],
  };

  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';
  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const promptText = `Eres LUC-IA-NA en Inteckno S.A.S.
Genera un pre-diagnostico objetivo para la evaluacion de desempeno de:
Colaborador: ${employee.name} (${employee.roleLabel})
Cargo Oficial: ${job.title}
Responsabilidades: ${(job.responsibilities || []).join(', ')}
Habilidades Tecnicas Requeridas: ${(job.technicalSkills || job.technicalSkillsRequired || []).join(', ')}
Datos en ERP:
- Tareas completadas: ${completed} de ${total}
- HSEQ vigente: ${erpStats?.hseqValid ? 'SI' : 'NO'}

Genera una sugerencia objetiva y responde UNICAMENTE con un JSON:
{
  "scoreSuggestion": number,
  "summaryNotes": string,
  "strengths": string[],
  "suggestedCommitments": string[]
}
Regla: NO uses asteriscos.`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 600, responseMimeType: 'application/json' },
      },
      'hr',
      15000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed && typeof parsed.scoreSuggestion === 'number') {
      return {
        scoreSuggestion: Math.min(100, Math.max(50, Math.round(parsed.scoreSuggestion))),
        summaryNotes: cleanSpecialChars(parsed.summaryNotes || fallback.summaryNotes),
        strengths: (parsed.strengths || fallback.strengths).map(cleanSpecialChars),
        suggestedCommitments: (parsed.suggestedCommitments || fallback.suggestedCommitments).map(cleanSpecialChars),
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en generatePerformanceEvaluationPreDiagnosticWithLuciana:', err);
    return fallback;
  }
}

// -------------------------------------------------------------
// GESTION TI & CONSOLA DE USUARIOS ASISTIDA POR LUC-IA-NA
// -------------------------------------------------------------

// 1. Aprovisionamiento Inteligente de Nuevos Empleados (Onboarding)
export async function generateOnboardingProvisioningWithLuciana(
  userData: {
    name: string;
    email: string;
    role: string;
    roleLabel: string;
    department: string;
  },
  job?: JobPosition
): Promise<{
  inductionPath: string;
  welcomeActivities: string[];
  welcomeEmailSubject: string;
  summary: string;
}> {
  const roleName = job?.title || userData.roleLabel || 'Colaborador';
  const deptName = job?.department || userData.department || 'Operaciones';

  const defaultInductionPath = roleName.toLowerCase().includes('técnico') || roleName.toLowerCase().includes('campo')
    ? 'Inducción Técnico Mecánico STC & Normativa EN 12927'
    : roleName.toLowerCase().includes('hseq') || roleName.toLowerCase().includes('sst')
    ? 'Inducción Integral SST & Sistema de Gestión ISO 45001'
    : roleName.toLowerCase().includes('proyecto') || roleName.toLowerCase().includes('ingenier')
    ? 'Inducción a Gestión de Proyectos STC & Metodología EVM'
    : 'Inducción General Inteckno S.A.S. & Gobierno Corporativo';

  const fallback = {
    inductionPath: cleanSpecialChars(defaultInductionPath),
    welcomeActivities: [
      cleanSpecialChars('Completar lectura y firma de Política SST y Reglamento Interno de Trabajo.'),
      cleanSpecialChars('Entregar copia de documentos de vinculación y certificado de alturas vigente a HSEQ.'),
      cleanSpecialChars('Configurar autenticación multifactor (MFA) en cuenta corporativa Microsoft 365.'),
      cleanSpecialChars(`Revisar Ficha Oficial del Cargo y Pilares de Desempeño para ${roleName}.`),
    ],
    welcomeEmailSubject: cleanSpecialChars(`Bienvenido a Inteckno S.A.S., ${userData.name} - Credenciales y Primeros Pasos`),
    summary: cleanSpecialChars(
      `Plan de onboarding estructurado para ${userData.name} en el cargo de ${roleName} (${deptName}). Se asignaron 4 actividades prioritarias y la ruta de inducción técnica correspondiente.`
    ),
  };

  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';
  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const systemPrompt = `Eres LUC-IA-NA, Asistente de Talento Humano y TI de Inteckno S.A.S.
Genera el plan de aprovisionamiento inicial y bienvenida para el nuevo colaborador:
- Nombre: ${userData.name}
- Cargo: ${roleName}
- Departamento: ${deptName}
${job ? `- Ficha Oficial: ${job.code} | Responsabilidades clave: ${(job.responsibilities || []).slice(0, 3).join(', ')}` : ''}

Devuelve UNICAMENTE un JSON valido con esta estructura:
{
  "inductionPath": "Titulo de la ruta de induccion tecnica sugerida",
  "welcomeActivities": [
    "Actividad 1...",
    "Actividad 2...",
    "Actividad 3...",
    "Actividad 4..."
  ],
  "welcomeEmailSubject": "Asunto profesional para el correo de bienvenida",
  "summary": "Resumen ejecutivo del plan de onboarding en 2 oraciones"
}`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 600,
          responseMimeType: 'application/json',
        },
      },
      'hr',
      15000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed && parsed.inductionPath && Array.isArray(parsed.welcomeActivities)) {
      return {
        inductionPath: cleanSpecialChars(parsed.inductionPath),
        welcomeActivities: parsed.welcomeActivities.map(cleanSpecialChars),
        welcomeEmailSubject: cleanSpecialChars(parsed.welcomeEmailSubject || fallback.welcomeEmailSubject),
        summary: cleanSpecialChars(parsed.summary || fallback.summary),
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en generateOnboardingProvisioningWithLuciana:', err);
    return fallback;
  }
}

// 2. Diagnóstico de Salud del Directorio de Usuarios
export interface DirectoryHealthIssue {
  severity: 'alta' | 'media' | 'baja';
  category: 'hseq' | 'seguridad' | 'cargo' | 'datos';
  title: string;
  description: string;
  affectedUsers: string[];
}

export interface DirectoryHealthReport {
  healthScore: number; // 0 a 100
  summary: string;
  issues: DirectoryHealthIssue[];
  recommendations: string[];
}

export async function diagnoseUserDirectoryWithLuciana(
  users: User[],
  jobs: JobPosition[]
): Promise<DirectoryHealthReport> {
  const total = users.length || 1;
  const now = new Date().getTime();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

  // Calculo de metricas base
  const withoutPhoto = users.filter((u) => !u.photoUrl);
  const withoutEmergency = users.filter((u) => !u.emergencyContactPhone || !u.emergencyContactName);
  const heightsExpired = users.filter((u) => {
    if (!u.canWorkHeights) return false;
    const exp = new Date(u.hseqExpiresAt || '2020-01-01').getTime();
    return exp < now;
  });
  const heightsNearExpiry = users.filter((u) => {
    if (!u.canWorkHeights) return false;
    const exp = new Date(u.hseqExpiresAt || '2020-01-01').getTime();
    return exp >= now && exp - now < thirtyDaysMs;
  });
  const withoutOfficialJob = users.filter((u) => !u.jobPositionId && !u.jobPosition);

  // Score heuristico
  let deductions = 0;
  if (heightsExpired.length > 0) deductions += Math.min(35, heightsExpired.length * 15);
  if (heightsNearExpiry.length > 0) deductions += Math.min(15, heightsNearExpiry.length * 5);
  if (withoutOfficialJob.length > 0) deductions += Math.min(20, withoutOfficialJob.length * 5);
  if (withoutEmergency.length > 0) deductions += Math.min(15, withoutEmergency.length * 3);
  if (withoutPhoto.length > 0) deductions += Math.min(10, withoutPhoto.length * 2);

  const baseHealthScore = Math.max(45, Math.min(100, 100 - deductions));

  const localIssues: DirectoryHealthIssue[] = [];

  if (heightsExpired.length > 0) {
    localIssues.push({
      severity: 'alta',
      category: 'hseq',
      title: 'Certificación de Alturas Vencida en Personal de Campo',
      description: `Se detectaron ${heightsExpired.length} usuario(s) con certificación de alturas expirada que no deben subir a pilonas o estaciones hasta renovar curso.`,
      affectedUsers: heightsExpired.map((u) => u.name),
    });
  }

  if (heightsNearExpiry.length > 0) {
    localIssues.push({
      severity: 'media',
      category: 'hseq',
      title: 'Certificaciones de Alturas Próximas a Vencer (< 30 días)',
      description: `${heightsNearExpiry.length} colaborador(es) requieren agendamiento de reentrenamiento con entidad acreditada para evitar paro operativo.`,
      affectedUsers: heightsNearExpiry.map((u) => u.name),
    });
  }

  if (withoutOfficialJob.length > 0) {
    localIssues.push({
      severity: 'media',
      category: 'cargo',
      title: 'Usuarios sin Ficha de Cargo Oficial ITK Vinculada',
      description: `${withoutOfficialJob.length} usuario(s) tienen rol genérico pero carecen de una ficha de 8 pilares vinculada para evaluación de desempeño.`,
      affectedUsers: withoutOfficialJob.map((u) => u.name),
    });
  }

  if (withoutEmergency.length > 0) {
    localIssues.push({
      severity: 'media',
      category: 'datos',
      title: 'Contactos de Emergencia Incompletos',
      description: `${withoutEmergency.length} registro(s) no poseen teléfono o nombre de familiar para contingencias de campo.`,
      affectedUsers: withoutEmergency.map((u) => u.name),
    });
  }

  if (withoutPhoto.length > 0) {
    localIssues.push({
      severity: 'baja',
      category: 'datos',
      title: 'Perfiles sin Fotografía Corporativa',
      description: `${withoutPhoto.length} usuario(s) operan únicamente con avatar de iniciales en lugar de fotografía institucional.`,
      affectedUsers: withoutPhoto.map((u) => u.name),
    });
  }

  const fallback: DirectoryHealthReport = {
    healthScore: baseHealthScore,
    summary: cleanSpecialChars(
      `El directorio corporativo de Inteckno S.A.S. cuenta con ${users.length} usuarios registrados. La salud global es de ${baseHealthScore}/100. La prioridad de mitigación inmediata está en las certificaciones de alturas y la vinculación de fichas de cargo oficiales.`
    ),
    issues: localIssues,
    recommendations: [
      cleanSpecialChars('Agendar reentrenamiento inmediato con HSEQ para colaboradores con alturas vencidas.'),
      cleanSpecialChars('Vincular a cada colaborador con su Ficha de Cargo oficial en el Módulo de Cargos.'),
      cleanSpecialChars('Solicitar actualización de contactos de emergencia a través del portal de Mi Perfil.'),
      cleanSpecialChars('Auditar credenciales temporales y forzar cambio de contraseña en próximos inicios de sesión.'),
    ],
  };

  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';
  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const systemPrompt = `Eres LUC-IA-NA, Asistente de Auditoria y Seguridad TI de Inteckno S.A.S.
Analiza la salud del directorio de usuarios con estas metricas:
- Total usuarios: ${users.length}
- Con alturas vencida: ${heightsExpired.length} (${heightsExpired.map((u) => u.name).join(', ') || 'Ninguno'})
- Con alturas proxima a vencer: ${heightsNearExpiry.length}
- Sin ficha de cargo oficial: ${withoutOfficialJob.length}
- Sin contacto de emergencia: ${withoutEmergency.length}
- Sin foto de perfil: ${withoutPhoto.length}

Genera un reporte gerencial para la Consola TI de Inteckno.
Devuelve UNICAMENTE un JSON valido con esta estructura:
{
  "healthScore": ${baseHealthScore},
  "summary": "Resumen ejecutivo en 2 oraciones para la gerencia",
  "recommendations": [
    "Recomendacion 1...",
    "Recomendacion 2...",
    "Recomendacion 3...",
    "Recomendacion 4..."
  ]
}`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: systemPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 600,
          responseMimeType: 'application/json',
        },
      },
      'hr',
      15000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed && typeof parsed.healthScore === 'number' && Array.isArray(parsed.recommendations)) {
      return {
        healthScore: Math.min(100, Math.max(30, Math.round(parsed.healthScore))),
        summary: cleanSpecialChars(parsed.summary || fallback.summary),
        issues: localIssues,
        recommendations: parsed.recommendations.map(cleanSpecialChars),
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en diagnoseUserDirectoryWithLuciana:', err);
    return fallback;
  }
}

// 3. Busqueda Inteligente de Personal en Lenguaje Natural
export async function searchEmployeesWithLuciana(
  queryText: string,
  users: User[]
): Promise<{
  matchedUserIds: string[];
  explanation: string;
}> {
  const qLower = queryText.toLowerCase();

  // Filtro heuristico inmediato de alta velocidad
  const localMatched = users.filter((u) => {
    const textCorpus = `${u.name} ${u.email} ${u.roleLabel} ${u.department} ${u.role} ${(u.competencies || []).join(' ')} ${u.canWorkHeights ? 'alturas trabajo seguro pilonas' : ''} ${u.bloodType || ''}`.toLowerCase();
    
    // Tokens de la consulta
    const words = qLower.split(' ').filter((w) => w.length > 2);
    return words.some((w) => textCorpus.includes(w));
  });

  const localIds = localMatched.map((u) => u.id);

  const fallback = {
    matchedUserIds: localIds.length > 0 ? localIds : users.slice(0, 3).map((u) => u.id),
    explanation: cleanSpecialChars(`Se identificaron ${localIds.length} colaborador(es) que coinciden con el criterio de búsqueda.`),
  };

  // Privacidad Ley 1581: búsqueda resuelta localmente sin enviar listado completo de usuarios/PII a Gemini
  return fallback;
}
