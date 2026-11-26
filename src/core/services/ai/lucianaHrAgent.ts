import { isAiProxyAuthenticated } from '../aiProxyClient';
import { callLucianaProxy, extractJsonFromModelResponse } from './aiTypes';
import { cleanSpecialChars } from '../scheduleUtils';
import type { User, JobPosition, EmployeeCertification, LucianaImprovementPlan, JobApplicationCandidate } from '../../../types';

export async function diagnoseJobReadinessWithLuciana(
  user: User,
  jobPosition: JobPosition
): Promise<LucianaImprovementPlan> {
  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';

  // 1. Unificar todas las habilidades y competencias del colaborador
  const reqSkills = Array.from(
    new Set([
      ...(jobPosition.technicalSkills || []),
      ...(jobPosition.technicalSkillsRequired || []),
    ])
  );
  const reqSoftSkills = Array.from(
    new Set([
      ...(jobPosition.softSkills || []),
      ...(jobPosition.softSkillsRequired || []),
    ])
  );

  const userComps = (user.competencies || []).map((c) => c.toLowerCase());
  const verified = (user.verifiedSkills || []).map((s) => s.name.toLowerCase());
  const profSkills = (user.professionalProfile?.practicalSkills || []).map((s) => s.toLowerCase());
  const profSoft = (user.professionalProfile?.softSkills || []).map((s) => s.toLowerCase());
  const allUserTechSkills = Array.from(new Set([...userComps, ...verified, ...profSkills]));
  const allUserSoftSkills = Array.from(new Set([...userComps, ...profSoft]));

  // Matching técnico
  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  reqSkills.forEach((req) => {
    const reqLower = req.toLowerCase();
    const isMatched = allUserTechSkills.some((u) => {
      const uLower = u.toLowerCase();
      return (
        uLower.includes(reqLower) ||
        reqLower.includes(uLower) ||
        uLower.split(' ').some((w) => w.length > 4 && reqLower.includes(w))
      );
    });
    if (isMatched) {
      matchedSkills.push(req);
    } else {
      missingSkills.push(req);
    }
  });

  // Matching de habilidades blandas
  const matchedSoft: string[] = [];
  reqSoftSkills.forEach((req) => {
    const reqLower = req.toLowerCase();
    const isMatched = allUserSoftSkills.some((u) => {
      const uLower = u.toLowerCase();
      return uLower.includes(reqLower) || reqLower.includes(uLower);
    });
    if (isMatched) matchedSoft.push(req);
  });

  // Cálculo DETERMINISTA de puntuación base (0 - 100)
  // - Habilidades técnicas requeridas: 45%
  // - Competencias blandas: 15%
  // - Experiencia y trayectoria: 20%
  // - Requisitos académicos y certificaciones: 20%
  const techRatio = reqSkills.length > 0 ? matchedSkills.length / reqSkills.length : 0.85;
  const softRatio = reqSoftSkills.length > 0 ? matchedSoft.length / reqSoftSkills.length : 0.8;
  const expCount = (user.professionalProfile?.experience || []).length;
  const expRatio = Math.min(1, Math.max(0.5, expCount >= 3 ? 1.0 : expCount >= 1 ? 0.8 : 0.65));
  const certCount = (user.certifications || user.professionalProfile?.certifications || []).length;
  const eduCount = (user.professionalProfile?.education || []).length;
  const qualRatio = Math.min(1, Math.max(0.6, (certCount > 0 ? 0.5 : 0.3) + (eduCount > 0 ? 0.5 : 0.3)));

  const calculatedBaseScore = Math.round(
    techRatio * 45 + softRatio * 15 + expRatio * 20 + qualRatio * 20
  );
  // Limitar entre 50 y 98 para realismo y coherencia
  const deterministicScore = Math.min(98, Math.max(50, calculatedBaseScore));

  // Fallback determinista adaptado al departamento
  const deptLower = (jobPosition.department || user.department || '').toLowerCase();
  const isFinanceOrAdmin = deptLower.includes('administrat') || deptLower.includes('financ') || deptLower.includes('contab');
  const isSupplyOrLogistics = deptLower.includes('compra') || deptLower.includes('almac') || deptLower.includes('logstic') || deptLower.includes('suministr');
  const isIT = deptLower.includes('sistema') || deptLower.includes('tecnolog');
  const isHSEQ = deptLower.includes('hseq') || deptLower.includes('sst') || deptLower.includes('ambiental');

  const defaultGaps = missingSkills.length > 0
    ? missingSkills.slice(0, 4)
    : isFinanceOrAdmin
    ? ['Optimización de conciliaciones NIIF y control presupuestal ERP', 'Modelos avanzados de proyecciones de flujo de caja']
    : isSupplyOrLogistics
    ? ['Negociación estratégica con proveedores internacionales', 'Optimización de stock de seguridad y rotación de repuestos']
    : isIT
    ? ['Hardening y gobierno de identidades en Azure AD / Firebase', 'Automatización de pipelines CI/CD y monitoreo de APIs']
    : isHSEQ
    ? ['Actualización en la Resolución 4272 de trabajo en alturas', 'Investigación de incidentes con método árbol de causas']
    : ['Profundización en normativas europeas EN 1709 y EN 12927 para cables STC', 'Gestión de protocolos de parada técnica'];

  const defaultCourses = isFinanceOrAdmin
    ? [
        'Diplomado en Finanzas Corporativas y Gestión de Costos Industriales',
        'Normas Internacionales de Información Financiera (NIIF Plenas)',
        'Excel Financiero Avanzado y Dashboards Power BI',
      ]
    : isSupplyOrLogistics
    ? [
        'Cadena de Suministro y Gestión de Inventarios en Empresas de Infraestructura',
        'Negociación de Compras Técnicas y Comercio Exterior (Incoterms 2020)',
        'Auditoría y Control de Bodegas Industriales',
      ]
    : isIT
    ? [
        'Arquitectura Cloud Serverless y Bases de Datos NoSQL',
        'Ciberseguridad y Cumplimiento ISO 27001 para Plataformas Web',
        'Desarrollo Frontend React Avanzado y APIs RESTful',
      ]
    : isHSEQ
    ? [
        'Coordinador de Trabajo Seguro en Alturas (Resolución 4272)',
        'Auditor Interno en Sistemas Integrados de Gestión ISO 45001 e ISO 14001',
        'Planes de Emergencia y Rescate Técnico en Estructuras',
      ]
    : [
        'Certificación Internacional NDT/END Nivel II en Defectoscopía Magnética',
        'Protocolos Avanzados de Trabajo Seguro en Alturas Res. 4272',
        'Alineación Láser y Metrología Dinámica en Balancines Doppelmayr y Poma',
      ];

  const fallback: LucianaImprovementPlan = {
    readinessScore: deterministicScore,
    technicalGaps: defaultGaps,
    recommendedCourses: defaultCourses,
    promotionalPath: {
      nextRoleTitle: isFinanceOrAdmin
        ? 'Líder de Control Financiero y Gestión Administrativa'
        : isSupplyOrLogistics
        ? 'Coordinador de Cadena de Suministro y Abastecimiento'
        : isIT
        ? 'Arquitecto de Soluciones Cloud & Seguridad TI'
        : isHSEQ
        ? 'Líder Integral HSEQ de Proyectos'
        : 'Supervisor Técnico STC',
      missingRequirements: [
        'Liderazgo de proyectos estratégicos en el área',
        'Certificación de especialización profesional vigente',
        'Auditoría y liquidación de indicadores clave en el ERP',
      ],
    },
    summary: cleanSpecialChars(
      `Diagnóstico completado para el cargo de ${jobPosition.title}. Nivel de adecuación actual: ${deterministicScore}%. Cuentas con sólidas bases en ${matchedSkills.slice(0, 2).join(' y ') || 'las funciones principales del área'}. Desarrollando ${defaultGaps.slice(0, 2).join(' y ')}, consolidarás el 100% de cumplimiento para liderar iniciativas de alto impacto en Inteckno S.A.S.`
    ),
    generatedAt: new Date().toISOString().split('T')[0],
  };

  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const promptText = `Actúa como LUC-IA-NA, Mentora Organizacional y de Talento Humano en Inteckno S.A.S.
Realiza un diagnóstico estructurado y objetivo de adecuación al cargo oficial para el colaborador:
- Colaborador: ${user.name}
- Rol actual: ${user.roleLabel} (${user.department})
- Competencias registradas: ${(user.competencies || []).join(', ')}
- Habilidades verificadas: ${(user.verifiedSkills || []).map((s) => `${s.name} (${s.level})`).join(', ') || 'En proceso'}
- Experiencias previas: ${(user.professionalProfile?.experience || []).map((e) => `${e.role} en ${e.company}`).join('; ') || 'Trayectoria interna'}
- Formación: ${(user.professionalProfile?.education || []).map((e) => e.degree).join(', ') || 'No especificada'}
- Autorizado trabajo en alturas: ${user.canWorkHeights ? 'Sí' : 'No'}

Ficha de Cargo Oficial ITK (${jobPosition.title}):
- Código: ${jobPosition.code}
- Departamento: ${jobPosition.department}
- Propósito: ${jobPosition.purpose}
- Habilidades técnicas requeridas: ${reqSkills.join(', ')}
- Competencias blandas requeridas: ${reqSoftSkills.join(', ')}
- Requisitos académicos: ${(jobPosition.academicRequirements || []).join(', ')}
- Experiencia requerida: ${jobPosition.experienceRequired}

CALIFICACIÓN MATEMÁTICA BASE CALCULADA: ${deterministicScore}%
Debes utilizar EXACTAMENTE ${deterministicScore} como "readinessScore" (o un valor en el rango estricto ${Math.max(50, deterministicScore - 2)} a ${Math.min(98, deterministicScore + 2)}), asegurando consistencia matemática sin variaciones arbitrarias.

Instrucciones Críticas:
1. Adapta tu vocabulario y recomendaciones al área real del colaborador (${jobPosition.department}): Si es administrativa/financiera habla de DIAN, NIIF, presupuestos; si es logística de inventarios y compras; si es TI de nube y seguridad; si es técnica/STC de teleféricos y normativas EN.
2. Identifica entre 2 y 4 brechas técnicas prioritarias (technicalGaps).
3. Recomienda de 2 a 3 cursos de actualización profesional acordes al cargo.
4. Plantea la ruta promocional (nextRoleTitle y missingRequirements).
5. Redacta un summary profesional, motivador y formal (máximo 85 palabras).
6. PROHIBIDO TOTALMENTE usar asteriscos (*).
7. Devuelve ÚNICAMENTE este JSON:
{
  "readinessScore": ${deterministicScore},
  "technicalGaps": string[],
  "recommendedCourses": string[],
  "promotionalPath": {
    "nextRoleTitle": string,
    "missingRequirements": string[]
  },
  "summary": string
}`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.0, maxOutputTokens: 750, responseMimeType: 'application/json' },
      },
      'hr',
      15000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed) {
      // Garantizar que la puntuación no fluctúe aleatoriamente
      const finalScore = typeof parsed.readinessScore === 'number'
        ? Math.min(98, Math.max(50, Math.round(parsed.readinessScore)))
        : deterministicScore;

      return {
        readinessScore: Math.abs(finalScore - deterministicScore) <= 3 ? finalScore : deterministicScore,
        technicalGaps: (parsed.technicalGaps && parsed.technicalGaps.length > 0 ? parsed.technicalGaps : fallback.technicalGaps).map(cleanSpecialChars),
        recommendedCourses: (parsed.recommendedCourses && parsed.recommendedCourses.length > 0 ? parsed.recommendedCourses : fallback.recommendedCourses).map(cleanSpecialChars),
        promotionalPath: {
          nextRoleTitle: cleanSpecialChars(parsed.promotionalPath?.nextRoleTitle || fallback.promotionalPath!.nextRoleTitle),
          missingRequirements: (parsed.promotionalPath?.missingRequirements && parsed.promotionalPath.missingRequirements.length > 0 ? parsed.promotionalPath.missingRequirements : fallback.promotionalPath!.missingRequirements).map(cleanSpecialChars),
        },
        summary: cleanSpecialChars(parsed.summary || fallback.summary),
        generatedAt: new Date().toISOString().split('T')[0],
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en diagnoseJobReadinessWithLuciana:', err);
    return fallback;
  }
}

export async function suggestLinkedInProfileSkillsWithLuciana(
  user: User,
  linkedInUrl?: string
): Promise<{ skills: string[]; headlineSuggestion: string; suggestedCourses: string[] }> {
  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';

  const fallback = {
    skills: [
      'Sistemas de Transporte por Cable Aéreo (STC)',
      'Ensayos No Destructivos (END / NDT Nivel II)',
      'Inspección Magneto-Inductiva de Cables (MRT)',
      'Trabajo Seguro en Alturas (Resolución 4272)',
      'Protocolos LOTO y Seguridad Operacional',
      'Mantenimiento Mayor de Pinzas Desembragables',
      'Alineación y Torque en Pilonas y Balancines',
    ],
    headlineSuggestion: `${user.roleLabel} | Especialista en Sistemas de Transporte por Cable STC & Ensayos END | Inteckno S.A.S.`,
    suggestedCourses: [
      'Norma Europea EN 12927: Requisitos de Seguridad en Cables de Instalaciones de Transporte por Cable',
      'Certificación ISO 9712 en Métodos Electromagnéticos',
      'Gestión de Proyectos de Infraestructura y Mantenimiento Industrial',
    ],
  };

  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const promptText = `Eres LUC-IA-NA en Inteckno S.A.S.
Genera sugerencias profesionales de optimización de perfil de LinkedIn para:
- Nombre: ${user.name}
- Cargo: ${user.roleLabel} (${user.department})
- Competencias: ${(user.competencies || []).join(', ')}
- LinkedIn: ${linkedInUrl || 'Sin enlazar'}

Instrucciones:
1. Sugiere 6 a 8 habilidades técnicas y operativas clave para la industria de teleféricos y transporte por cable.
2. Sugiere un titular (headline) profesional de alto impacto para LinkedIn.
3. Sugiere 3 certificaciones o cursos recomendados.
4. NUNCA uses asteriscos.
5. Devuelve ÚNICAMENTE un JSON con:
{
  "skills": string[],
  "headlineSuggestion": string,
  "suggestedCourses": string[]
}`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 450, responseMimeType: 'application/json' },
      },
      'hr',
      12000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed && Array.isArray(parsed.skills)) {
      return {
        skills: parsed.skills.map(cleanSpecialChars),
        headlineSuggestion: cleanSpecialChars(parsed.headlineSuggestion || fallback.headlineSuggestion),
        suggestedCourses: (parsed.suggestedCourses || fallback.suggestedCourses).map(cleanSpecialChars),
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en suggestLinkedInProfileSkillsWithLuciana:', err);
    return fallback;
  }
}

export async function generateJobOfferWithLuciana(job: JobPosition): Promise<string> {
  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';
  const salaryText =
    typeof job.salaryRange === 'object' && job.salaryRange
      ? `${job.salaryRange.currency} $${job.salaryRange.min.toLocaleString()} - $${job.salaryRange.max.toLocaleString()} (${job.salaryRange.isConfidential ? 'Banda reservada' : 'Visible'})`
      : typeof job.salaryRange === 'string'
      ? job.salaryRange
      : 'A convenir segun escala salarial ITK';

  const fallback = `CONVOCATORIA LABORAL OFICIAL - INTECKNO S.A.S.
Cargo: ${job.title} (${job.code})
Departamento: ${job.department || 'Ingenieria y Operaciones STC'}

1. PROPOSITO DE LA POSICION:
${job.purpose}

2. RESPONSABILIDADES PRINCIPALES:
${(job.responsibilities || []).map((r) => `• ${r}`).join('\n')}

3. PERFIL REQUERIDO Y REQUISITOS:
• Formacion: ${(job.academicRequirements || []).join(' / ')}
• Experiencia: ${job.experienceRequired}
• Habilidades Tecnicas Clave: ${(job.technicalSkills || job.technicalSkillsRequired || []).join(', ')}
• Competencias Blandas: ${(job.softSkills || job.softSkillsRequired || []).join(', ')}
• Condiciones Operativas: ${(job.workConditions || []).join(', ')}

4. BENEFICIOS Y CONDICIONES:
• Vinculacion directa con Inteckno S.A.S.
• Desarrollo profesional en proyectos de transporte por cable aereo (telefericos).
• Remuneracion: ${salaryText}

¿Cumples con el perfil? Envia tu hoja de vida indicando en el asunto "${job.code} - ${job.title}" al correo: seleccion@inteckno.com o postulate a traves de nuestro portal de empleo.`;

  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const promptText = `Eres LUC-IA-NA, Asistente de Talento Humano en Inteckno S.A.S., empresa lider en transporte por cable (telefericos).
Redacta una oferta laboral de alto impacto, profesional y atractiva para publicar en LinkedIn Jobs y redes profesionales.
Ficha del Cargo:
- Titulo: ${job.title} (${job.code})
- Proposito: ${job.purpose}
- Responsabilidades: ${(job.responsibilities || []).join(', ')}
- Requisitos Academicos: ${(job.academicRequirements || []).join(', ')}
- Experiencia: ${job.experienceRequired}
- Habilidades Tecnicas: ${(job.technicalSkills || job.technicalSkillsRequired || []).join(', ')}
- Competencias Blandas: ${(job.softSkills || job.softSkillsRequired || []).join(', ')}
- Condiciones: ${(job.workConditions || []).join(', ')}
- Remuneracion: ${salaryText}

Reglas:
1. NO USES ASTERISCOS EN ABSOLUTO. Usa mayusculas, guiones o saltos de linea para estructurar.
2. Destaca el valor de integrarse al equipo tecnico de telefericos de Inteckno S.A.S.
3. Incluye correo de postulacion: talento@inteckno.com y asunto sugerido.`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 900 },
      },
      'hr',
      15000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return rawAnswer ? cleanSpecialChars(rawAnswer) : fallback;
  } catch (err) {
    console.warn('Error en generateJobOfferWithLuciana:', err);
    return fallback;
  }
}

export async function analyzeCandidateCvWithLuciana(
  job: JobPosition,
  cvText: string,
  candidateName: string
): Promise<NonNullable<JobApplicationCandidate['aiAnalysis']>> {
  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';

  const techSkills = (job.technicalSkills || job.technicalSkillsRequired || []).map((s) => s.toLowerCase());
  const cvLower = cvText.toLowerCase();
  const matched = techSkills.filter((t) => cvLower.includes(t.slice(0, Math.min(t.length, 6))));
  const missing = techSkills.filter((t) => !cvLower.includes(t.slice(0, Math.min(t.length, 6))));

  const scoreRaw = Math.round(Number(matched.length) / Math.max(1, techSkills.length) / 0.0125) + 30;
  const score = Math.min(95, Math.max(40, scoreRaw));
  const recommendation: 'entrevistar' | 'reserva' | 'descartar' =
    score >= 75 ? 'entrevistar' : score >= 55 ? 'reserva' : 'descartar';

  const fallback: NonNullable<JobApplicationCandidate['aiAnalysis']> = {
    compatibilityScore: score,
    strengths:
      matched.length > 0
        ? matched.slice(0, 4).map((m) => `Competencia afín detectada: ${m}`)
        : ['Afinidad con el sector tecnico o experiencia previa en mantenimiento'],
    gaps:
      missing.length > 0
        ? missing.slice(0, 4).map((m) => `Requiere verificacion o capacitacion en: ${m}`)
        : ['Requiere validacion presencial de protocolos en alturas'],
    recommendation,
    analyzedAt: new Date().toISOString().split('T')[0],
  };

  if (!apiKey) return fallback;

  try {
    const model = 'gemini-2.5-flash';
    const promptText = `Eres LUC-IA-NA, experta en seleccion tecnica para transporte por cable en Inteckno S.A.S.
Analiza la siguiente Hoja de Vida para el cargo de: ${job.title} (${job.code}).
Requisitos del Cargo:
- Proposito: ${job.purpose}
- Habilidades Tecnicas: ${(job.technicalSkills || job.technicalSkillsRequired || []).join(', ')}
- Requisitos Academicos: ${(job.academicRequirements || []).join(', ')}
- Experiencia: ${job.experienceRequired}
- Condiciones: ${(job.workConditions || []).join(', ')}

Candidato: ${candidateName}
Contenido del CV / Perfil:
${cvText.slice(0, 3500)}

Evalua rigurosamente y responde UNICAMENTE con un JSON valido con esta estructura:
{
  "compatibilityScore": number,
  "strengths": string[],
  "gaps": string[],
  "recommendation": "entrevistar" | "reserva" | "descartar"
}
Regla estricta: NO uses asteriscos en ningun valor.`;

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 600, responseMimeType: 'application/json' },
      },
      'hr',
      15000
    );

    if (!res.ok) return fallback;
    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (parsed && typeof parsed.compatibilityScore === 'number') {
      return {
        compatibilityScore: Math.min(100, Math.max(0, Math.round(parsed.compatibilityScore))),
        strengths: (parsed.strengths || fallback.strengths).map(cleanSpecialChars),
        gaps: (parsed.gaps || fallback.gaps).map(cleanSpecialChars),
        recommendation: ['entrevistar', 'reserva', 'descartar'].includes(parsed.recommendation)
          ? parsed.recommendation
          : fallback.recommendation,
        analyzedAt: new Date().toISOString().split('T')[0],
      };
    }
    return fallback;
  } catch (err) {
    console.warn('Error en analyzeCandidateCvWithLuciana:', err);
    return fallback;
  }
}
export interface ExtractedCvData {
  name?: string;
  headline?: string;
  phone?: string;
  email?: string;
  city?: string;
  summary?: string;
  education?: string;
  educationList: Array<{
    id: string;
    degree: string;
    institution: string;
    fieldOfStudy?: string;
    level?: string;
    graduationYear?: string;
  }>;
  experienceYears?: string;
  previousCompanies: string[];
  experienceList: Array<{
    id: string;
    role: string;
    company: string;
    city?: string;
    startDate: string;
    endDate?: string;
    isCurrent?: boolean;
    description?: string;
  }>;
  technicalSkills: string[];
  softSkills: string[];
  certifications: Array<{
    name: string;
    issuer: string;
    issueDate?: string;
    expiryDate?: string;
  }>;
  languages: Array<{
    id: string;
    language: string;
    level: string;
  }>;
}

export async function autoCompleteUserProfileFromCvWithLuciana(
  cvText?: string,
  linkedInUrl?: string,
  fileData?: { base64Data: string; mimeType: string; fileName?: string }
): Promise<ExtractedCvData> {
  const hasText = Boolean(cvText && cvText.trim().length > 10);
  const hasFile = Boolean(fileData && fileData.base64Data);

  if (!hasText && !hasFile) {
    throw new Error(
      'No se encontró contenido suficiente para procesar. Por favor sube tu hoja de vida en PDF / Imagen o pega el texto copiado de tu perfil de LinkedIn.'
    );
  }

  const apiKey = isAiProxyAuthenticated() ? 'proxy-session' : '';
  if (!apiKey) {
    throw new Error('No se encontró la clave de API de Google Gemini para procesar el documento.');
  }

  try {
    const model = 'gemini-2.5-flash';
    const systemPrompt = `Eres LUC-IA-NA, Asistente de Gestión de Talento Humano y Perfil Profesional de Inteckno S.A.S.
Tu misión es extraer con 100% de exactitud y fidelidad la información auténtica del profesional a partir del documento o texto suministrado (CV / Hoja de Vida o Perfil de LinkedIn).

REGLAS CRÍTICAS E INNEGOCIABLES:
1. TRADUCCIÓN OBLIGATORIA A ESPAÑOL: Si el documento o perfil de LinkedIn contiene texto, cargos, descripciones, resúmenes, títulos universitarios, certificaciones o habilidades en INGLÉS u otro idioma, DEBES TRADUCIRLOS estricta y profesionalmente al ESPAÑOL. Todos los campos de texto devueltos deben estar 100% en español (salvo nombres propios de empresas, marcas registradas o siglas estándar de la industria).
2. Extrae SOLAMENTE los datos verdaderos que aparezcan explícitamente en el contenido. PROHIBIDO inventar empresas, cargos, fechas, certificaciones o profesiones que no existan en el documento.
3. Este perfil puede ser de CUALQUIER disciplina o área (Administrativa, Contabilidad, Compras, Almacén, Comercial, HSEQ / SST, Operativa, Mantenimiento, Ingeniería, Dirección, etc.). NO asumas por defecto que pertenece a ingeniería electromecánica ni a transporte por cable si el texto no lo indica.
4. Si algún dato no aparece en el documento, déjalo como null o arreglo vacío [].
5. En 'technicalSkills', extrae conocimientos aplicados, herramientas de software, normativas o técnicas que la persona realmente domina, traducidas al español.
6. En 'softSkills', extrae competencias interpersonales y de liderazgo demostradas, en español.
7. En 'educationList', extrae títulos, instituciones y años, traducidos al español.
8. En 'experienceList', extrae cada cargo desempeñado, la empresa, fechas o años, y descripción de responsabilidades en español fluido y profesional.
9. En 'languages', extrae idiomas y niveles si están indicados.
10. PROHIBIDO terminantemente incluir asteriscos en ningún valor de la respuesta JSON.

Devuelve UNICAMENTE un JSON válido con esta estructura exacta:
{
  "name": string o null,
  "headline": string o null,
  "email": string o null,
  "phone": string o null,
  "city": string o null,
  "summary": string o null,
  "education": string o null,
  "educationList": [
    {
      "degree": string,
      "institution": string,
      "fieldOfStudy": string,
      "level": string,
      "graduationYear": string
    }
  ],
  "experienceYears": string o null,
  "previousCompanies": string[],
  "experienceList": [
    {
      "role": string,
      "company": string,
      "city": string,
      "startDate": string,
      "endDate": string,
      "isCurrent": boolean,
      "description": string
    }
  ],
  "technicalSkills": string[],
  "softSkills": string[],
  "certifications": [
    {
      "name": string,
      "issuer": string,
      "issueDate": "YYYY-MM-DD",
      "expiryDate": "YYYY-MM-DD"
    }
  ],
  "languages": [
    {
      "language": string,
      "level": string
    }
  ]
}`;

    const parts: any[] = [];

    if (hasFile && fileData) {
      parts.push({
        inlineData: {
          mimeType: fileData.mimeType,
          data: fileData.base64Data,
        },
      });
    }

    let instructionText = systemPrompt;
    if (linkedInUrl) {
      instructionText += `\n\nEnlace de LinkedIn referenciado: ${linkedInUrl}`;
    }
    if (hasText && cvText) {
      instructionText += `\n\nTexto provisto del CV o perfil:\n${cvText.slice(0, 10000)}`;
    }
    parts.push({ text: instructionText });

    const res = await callLucianaProxy(
      model,
      {
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 2500,
          responseMimeType: 'application/json',
        },
      },
      'hr',
      30000
    );

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Error en API Gemini: ${res.status} ${errBody.slice(0, 120)}`);
    }

    const data = await res.json();
    const rawAnswer = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = extractJsonFromModelResponse(rawAnswer);

    if (!parsed) {
      throw new Error('LUC-IA-NA no pudo estructurar la información del documento.');
    }

    const educationList = Array.isArray(parsed.educationList)
      ? parsed.educationList.map((e: any, idx: number) => ({
          id: `EDU-${Date.now()}-${idx}`,
          degree: cleanSpecialChars(e.degree || 'Título profesional'),
          institution: cleanSpecialChars(e.institution || 'Institución educativa'),
          fieldOfStudy: e.fieldOfStudy ? cleanSpecialChars(e.fieldOfStudy) : undefined,
          level: e.level ? cleanSpecialChars(e.level) : 'Profesional',
          graduationYear: e.graduationYear ? cleanSpecialChars(e.graduationYear) : '',
        }))
      : [];

    const experienceList = Array.isArray(parsed.experienceList)
      ? parsed.experienceList.map((x: any, idx: number) => ({
          id: `EXP-${Date.now()}-${idx}`,
          role: cleanSpecialChars(x.role || 'Cargo desempeñado'),
          company: cleanSpecialChars(x.company || 'Empresa'),
          city: x.city ? cleanSpecialChars(x.city) : undefined,
          startDate: x.startDate ? cleanSpecialChars(x.startDate) : '',
          endDate: x.endDate ? cleanSpecialChars(x.endDate) : (x.isCurrent ? 'Actualidad' : ''),
          isCurrent: Boolean(x.isCurrent),
          description: x.description ? cleanSpecialChars(x.description) : '',
        }))
      : [];

    const languages = Array.isArray(parsed.languages)
      ? parsed.languages.map((l: any, idx: number) => ({
          id: `LANG-${Date.now()}-${idx}`,
          language: cleanSpecialChars(l.language || 'Idioma'),
          level: cleanSpecialChars(l.level || 'Intermedio'),
        }))
      : [];

    const technicalSkills = Array.isArray(parsed.technicalSkills)
      ? parsed.technicalSkills.map((s: string) => cleanSpecialChars(String(s))).filter(Boolean)
      : [];

    const softSkills = Array.isArray(parsed.softSkills)
      ? parsed.softSkills.map((s: string) => cleanSpecialChars(String(s))).filter(Boolean)
      : [];

    const previousCompanies = Array.isArray(parsed.previousCompanies)
      ? parsed.previousCompanies.map((c: string) => cleanSpecialChars(String(c))).filter(Boolean)
      : experienceList.map((x: any) => x.company);

    const certifications = Array.isArray(parsed.certifications)
      ? parsed.certifications.map((c: any) => ({
          name: cleanSpecialChars(c.name || 'Certificación'),
          issuer: cleanSpecialChars(c.issuer || 'Entidad Certificadora'),
          issueDate: c.issueDate || '2024-01-01',
          expiryDate: c.expiryDate || '2027-01-01',
        }))
      : [];

    return {
      name: parsed.name ? cleanSpecialChars(parsed.name) : undefined,
      headline: parsed.headline ? cleanSpecialChars(parsed.headline) : undefined,
      phone: parsed.phone ? cleanSpecialChars(parsed.phone) : undefined,
      email: parsed.email ? cleanSpecialChars(parsed.email) : undefined,
      city: parsed.city ? cleanSpecialChars(parsed.city) : undefined,
      summary: parsed.summary ? cleanSpecialChars(parsed.summary) : undefined,
      education: parsed.education ? cleanSpecialChars(parsed.education) : educationList[0]?.degree,
      educationList,
      experienceYears: parsed.experienceYears ? cleanSpecialChars(parsed.experienceYears) : `${experienceList.length} experiencias registradas`,
      previousCompanies,
      experienceList,
      technicalSkills,
      softSkills,
      certifications,
      languages,
    };
  } catch (err: any) {
    console.warn('Error en autoCompleteUserProfileFromCvWithLuciana:', err);
    throw err;
  }
}

// 7. Generador de Borrador de Ficha de Cargo Oficial (8 Pilares ITK) con LUC-IA-NA
