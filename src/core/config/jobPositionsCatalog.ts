import type { JobPosition } from '../../types';
import { isEntityDeletedPermanent } from '../services/firestoreSyncService';

// Fichas Oficiales Iniciales de Cargos Inteckno S.A.S. (8 Pilares)
// Fichas Oficiales de Cargos Inteckno S.A.S. (Estructura de Organigrama Oficial - 8 Pilares)
export const INITIAL_JOB_POSITIONS: JobPosition[] = [
  {
    id: 'POS-GG',
    code: 'ITK-CAR-GG',
    title: 'Gerente General',
    department: 'Dirección General',
    purpose:
      'Definir la visión estratégica, liderar la expansión corporativa, orientar las decisiones técnicas y financieras de alto nivel en transporte por cable e ingeniería especializada, y representar legalmente a Inteckno S.A.S.',
    responsibilities: [
      'Establecer y supervisar el plan estratégico y objetivos corporativos anuales.',
      'Aprobar presupuestos maestros, inversiones de capital y contratos de gran envergadura.',
      'Liderar las relaciones de alto nivel con operadores de transporte masivo, ministerios y aliados internacionales.',
      'Supervisar la rentabilidad operativa y el cumplimiento del gobierno corporativo.',
      'Presidir la junta directiva y comités directivos de la organización.',
    ],
    academicRequirements: [
      'Profesional en Ingeniería (Mecánica, Civil, Eléctrica) o Administración de Empresas.',
      'Posgrado o Maestría (MBA, Gerencia de Proyectos o Dirección Estratégica).',
    ],
    experienceRequired:
      'Mínimo 10 años en cargos directivos y liderazgo de empresas del sector electromecánico o infraestructura.',
    technicalSkills: [
      'Dirección estratégica corporativa y gobernanza empresarial',
      'Evaluación financiera y rentabilidad de proyectos de infraestructura',
      'Normatividad y estándares internacionales de transporte por cable (EN 1709, EN 12927)',
      'Gestión de licitaciones públicas y asociaciones público-privadas',
    ],
    softSkills: [
      'Liderazgo visionario e inspirador',
      'Negociación de alto nivel y diplomacia corporativa',
      'Pensamiento sistémico y toma de decisiones estratégicas',
      'Gestión de crisis y alta resiliencia',
    ],
    workConditions: [
      'Sede corporativa Medellín con disponibilidad para viajes nacionales e internacionales.',
      'Representación institucional ante gremios y autoridades del sector transporte.',
    ],
    salaryRange: {
      min: 15000000,
      max: 25000000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-01',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-IT',
    code: 'ITK-CAR-IT',
    title: 'Administrador de Sistemas & Arquitecto Cloud ERP',
    department: 'Sistemas y Tecnología',
    purpose:
      'Garantizar la disponibilidad 24/7, escalabilidad y ciberseguridad integral de la infraestructura digital de Inteckno S.A.S., administrando el ERP propio en React 19 / Firebase, Microsoft 365 y el cumplimiento ISO 27001 / Habeas Data.',
    responsibilities: [
      'Mantener la arquitectura del ERP Inteckno en la nube de Google Firebase y Vercel.',
      'Monitorear la sincronización con Microsoft Graph API (To Do, Outlook, Teams) y DIAN.',
      'Gestionar las copias de seguridad automáticas, cifrado AES-256 y control de accesos RBAC.',
      'Supervisar el asistente de IA LUC-IA-NA y su conexión con modelos Gemini en tiempo real.',
      'Auditar periódicamente la seguridad informática y el cumplimiento de la Ley 1581 de 2012.',
    ],
    academicRequirements: [
      'Ingeniería de Sistemas, Telemática, Computación o Software.',
      'Certificaciones recomendadas en Cloud (Google Cloud / Azure) y Ciberseguridad.',
    ],
    experienceRequired:
      'Mínimo 3 años administrando plataformas web modernas, bases de datos NoSQL y cloud enterprise.',
    technicalSkills: [
      'React 19, TypeScript, Tailwind CSS y Node.js',
      'Google Cloud Firestore y Firebase Hosting',
      'Integración RESTful APIs y Microsoft Entra ID',
      'Seguridad TLS 1.3 y mitigación OWASP Top 10',
    ],
    softSkills: [
      'Pensamiento analítico estructurado',
      'Capacidad pedagógica para capacitar usuarios',
      'Proactividad y respuesta ante incidentes',
    ],
    workConditions: [
      'Modalidad de trabajo híbrida con base en oficina técnica Medellín.',
      'Disponibilidad remota ante eventuales contingencias del sistema.',
    ],
    salaryRange: {
      min: 5500000,
      max: 8000000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-15',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-GA',
    code: 'ITK-CAR-GA',
    title: 'Gerente Administrativa',
    department: 'Administración y Finanzas',
    purpose:
      'Planificar, dirigir y controlar la gestión financiera, administrativa, contable y de compras de Inteckno S.A.S., asegurando la rentabilidad, optimización de recursos, flujo de caja y cumplimiento legal y tributario.',
    responsibilities: [
      'Supervisar el flujo de caja, tesorería, cartera y facturación electrónica oportuna.',
      'Liderar el control presupuestal de proyectos STC y aprobación de compras mayores a $2.000 USD.',
      'Supervisar las áreas de compras, almacén, talento humano y administración general.',
      'Garantizar el cumplimiento de obligaciones tributarias, cambiarias y laborales con revisoría fiscal.',
      'Presentar informes financieros mensuales y cierres anuales a Gerencia General.',
    ],
    academicRequirements: [
      'Profesional en Administración de Empresas, Contaduría Pública, Economía o Ingeniería Industrial.',
      'Especialización en Finanzas Corporativas, Gerencia Financiera o Alta Gerencia.',
    ],
    experienceRequired:
      'Mínimo 5 años liderando áreas administrativas y financieras en empresas de ingeniería o servicios especializados.',
    technicalSkills: [
      'Control presupuestal, flujo de caja y tesorería',
      'Normas Internacionales de Información Financiera (NIIF)',
      'Legislación tributaria colombiana y facturación electrónica DIAN',
      'Negociación con entidades bancarias y proveedores estratégicos',
    ],
    softSkills: [
      'Liderazgo directivo y trabajo interdisciplinario',
      'Rigurosidad numérica y financiera',
      'Capacidad de negociación y visión estratégica',
      'Integridad ética y transparencia',
    ],
    workConditions: [
      'Sede principal Medellín con jornada laboral presencial/híbrida.',
    ],
    salaryRange: {
      min: 8000000,
      max: 13000000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-05',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-LP',
    code: 'ITK-CAR-LP',
    title: 'Líder Técnico & Líder de Proyectos',
    department: 'Ingeniería y Operaciones',
    purpose:
      'Planificar, dirigir y garantizar la ejecución técnica y financiera de contratos de transporte por cable (Línea K, TransMiCable, etc.), velando por la integridad estructural, seguridad de usuarios y rentabilidad bajo normas EN 1709 y EN 12927.',
    responsibilities: [
      'Gestionar la Estructura de Desglose del Trabajo (EDT/WBS) y el control de hitos operacionales.',
      'Liderar cuadrillas de campo durante montajes, empalmes de cables y pruebas dinámicas de teleféricos.',
      'Supervisar el análisis de defectoscopía electromagnética (MRT) y la emisión de dictámenes técnicos oficiales.',
      'Coordinar comités de obra con las interventorías de empresas operadoras de transporte masivo.',
      'Asegurar el cumplimiento irrestricto de las normas HSEQ y protocolos de trabajo en alturas.',
    ],
    academicRequirements: [
      'Ingeniería Mecánica, Electromecánica, Mecatrónica o Civil con Matrícula Profesional COPNIA vigente.',
      'Deseable especialización en Gerencia de Proyectos (PMP/PMI) o Gestión del Mantenimiento.',
    ],
    experienceRequired:
      'Mínimo 4 años de experiencia liderando proyectos electromecánicos o sistemas de transporte por cable aéreo.',
    technicalSkills: [
      'Cálculo y monitoreo de cables según norma EN 12927 y EN 1709',
      'Defectoscopía Magnética MRT Nivel II',
      'Torquímetro hidráulico de alto tonelaje',
      'Control de costos por Valor Ganado (EVM)',
    ],
    softSkills: [
      'Liderazgo situacional de cuadrillas',
      'Comunicación estratégica con clientes',
      'Toma de decisiones bajo presión',
      'Resolución estructurada de fallas',
    ],
    workConditions: [
      'Disponibilidad total para viajar a frentes de obra nacionales e internacionales.',
      'Aptitud psicofísica certificada para trabajo en alturas > 1.50 metros.',
      'Disponibilidad para turnos nocturnos rotativos durante ventanas de mantenimiento.',
    ],
    salaryRange: {
      min: 6500000,
      max: 9500000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-10',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-LI',
    code: 'ITK-CAR-LI',
    title: 'Líder de Ingeniería & Especialista Mecánico',
    department: 'Ingeniería y Operaciones',
    purpose:
      'Liderar el diseño, cálculo mecánico, modelado CAD/CAE y especificaciones técnicas de componentes de teleférico (poleas, ejes, mordazas, estructuras y balancines), garantizando la integridad estructural y constructibilidad de las soluciones.',
    responsibilities: [
      'Realizar cálculos mecánicos, estructurales y de fatiga bajo normatividad europea EN 1709.',
      'Elaborar y aprobar planos constructivos y de detalle en herramientas CAD 3D.',
      'Definir especificaciones técnicas y tolerancias geométricas para maquinado y fabricación.',
      'Supervisar la fabricación y control de calidad dimensional de repuestos y elementos mecánicos.',
      'Brindar soporte técnico y concepto de ingeniería ante desviaciones o fallas en campo.',
    ],
    academicRequirements: [
      'Profesional en Ingeniería Mecánica o Electromecánica con Matrícula Profesional COPNIA vigente.',
      'Deseable posgrado o diplomado en Diseño Mecánico, Simulación Numérica (FEA) o Soldadura.',
    ],
    experienceRequired:
      'Mínimo 3 años en diseño electromecánico, cálculo estructural de maquinaria o teleféricos.',
    technicalSkills: [
      'Software CAD 3D avanzado (SolidWorks, Inventor o similar)',
      'Análisis de Elementos Finitos (FEA) estático y dinámico',
      'Tolerancias geométricas y dimensionales (GD&T)',
      'Selección de materiales, aceros especiales y tratamientos térmicos',
    ],
    softSkills: [
      'Rigurosidad analítica y precisión',
      'Capacidad de innovación aplicada',
      'Pensamiento estructurado',
      'Trabajo en equipo multidisciplinario',
    ],
    workConditions: [
      'Oficina técnica de diseño con visitas periódicas a talleres de manufactura y frentes de obra.',
    ],
    salaryRange: {
      min: 5500000,
      max: 8000000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-12',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-IP',
    code: 'ITK-CAR-IP',
    title: 'Ingeniero de Proyectos',
    department: 'Ingeniería y Operaciones',
    purpose:
      'Ejecutar y supervisar directamente las actividades de ingeniería, montaje, comisionamiento y pruebas de campo en sistemas de transporte por cable, garantizando el cumplimiento de cronogramas, protocolos técnicos y normas de seguridad.',
    responsibilities: [
      'Supervisar en campo el montaje, alineación y calibración de componentes electromecánicos STC.',
      'Elaborar reportes diarios de avance (DDR) y reportes fotográficos de obra en el ERP Inteckno.',
      'Controlar la ejecución de las actividades del WBS y el consumo de horas-hombre y recursos.',
      'Verificar el cumplimiento de tolerancias, pares de apriete y protocolos de pruebas.',
      'Coordinar con el supervisor técnico la distribución diaria de cuadrillas y tareas.',
    ],
    academicRequirements: [
      'Profesional en Ingeniería Mecánica, Eléctrica, Electromecánica, Mecatrónica o Civil.',
      'Matrícula Profesional COPNIA vigente y curso de trabajo en alturas (Avanzado/Coordinador).',
    ],
    experienceRequired:
      'Mínimo 1 a 2 años en proyectos de ingeniería de campo, montajes industriales o infraestructura.',
    technicalSkills: [
      'Interpretación de planos mecánicos, estructurales e hidráulicos',
      'Manejo de instrumentos de medición de precisión (relojes comparadores, niveles ópticos)',
      'Protocolos de aseguramiento y control de calidad (QA/QC)',
      'Gestión de actividades WBS en ERP Inteckno',
    ],
    softSkills: [
      'Proactividad y alta capacidad de resolución en campo',
      'Comunicación asertiva con cuadrillas y supervisores',
      'Compromiso irrestricto con la seguridad operativa',
      'Orientación a resultados y cumplimiento de hitos',
    ],
    workConditions: [
      'Trabajo en campo en estaciones y pilonas de teleférico en diversos municipios del país.',
      'Ascenso a alturas superiores a 1.50 metros.',
      'Disponibilidad para turnos rotativos y nocturnos durante paradas programadas.',
    ],
    salaryRange: {
      min: 3500000,
      max: 5500000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-15',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-ST',
    code: 'ITK-CAR-ST',
    title: 'Supervisor Técnico de Campo STC',
    department: 'Operaciones de Campo',
    purpose:
      'Coordinar y supervisar de forma presencial las cuadrillas de técnicos y auxiliares en los frentes de obra de teleféricos, asegurando la correcta ejecución de maniobras mecánicas, cumplimiento de procedimientos de bloqueo LOTO y seguridad operacional.',
    responsibilities: [
      'Asignar y dirigir operativamente las cuadrillas de técnicos y auxiliares en cada estación o pilona.',
      'Verificar el torqueado de tornillería crítica y aplicación de marcas de testigo visual.',
      'Coordinar maniobras seguras de izaje con aparejadores y operadores de grúa/winche.',
      'Garantizar la aplicación de bloqueo y etiquetado (LOTO) antes de ingresar a zonas de riesgo.',
      'Validar el diligenciamiento de checklists de campo y permisos de trabajo en alturas.',
    ],
    academicRequirements: [
      'Tecnólogo o Técnico Profesional en Mantenimiento Electromecánico, Mecánica Industrial o afines.',
      'Certificado de Coordinador de Trabajo en Alturas vigente (Resolución 4272 de 2021).',
    ],
    experienceRequired:
      'Mínimo 3 años de experiencia liderando cuadrillas de mantenimiento electromecánico o montajes de teleféricos.',
    technicalSkills: [
      'Maniobras de aparejos e izajes de cargas pesadas',
      'Manejo de torquímetros hidráulicos y neumáticos de alta capacidad',
      'Inspección visual de balancines, poleas y cables',
      'Protocolos LOTO y procedimientos de rescate en alturas',
    ],
    softSkills: [
      'Liderazgo operativo en campo',
      'Autoridad técnica basada en el ejemplo',
      'Comunicación clara y precisa',
      'Enfoque preventivo de cero accidentes',
    ],
    workConditions: [
      'Campo 100% presencial en líneas y estaciones de teleférico.',
      'Trabajo en alturas en torres y pilonas a la intemperie.',
    ],
    salaryRange: {
      min: 3500000,
      max: 5000000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-20',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-TEC',
    code: 'ITK-CAR-TEC',
    title: 'Técnico de Campo STC',
    department: 'Operaciones de Campo',
    purpose:
      'Ejecutar labores técnicas electromecánicas, mantenimientos preventivos y correctivos, desarmes, overhauls de pinzas/cabinas y sustitución de elementos de desgaste en líneas de transporte por cable.',
    responsibilities: [
      'Efectuar torqueado verificado de pernos de balancines, mordazas y anclajes con registro fotográfico.',
      'Inspeccionar visual y dimensionalmente los bandajes de goma de poleas y rodamientos.',
      'Apoyar la instalación y desplazamiento de sensores electromagnéticos MRT para inspección de cables.',
      'Realizar desmonte, limpieza, cambio de casquillos y rearme de pinzas desembragables.',
      'Diligenciar listas de chequeo técnico en el ERP Inteckno.',
    ],
    academicRequirements: [
      'Técnico o Tecnólogo en Electromecánica, Mecánica Industrial, Mantenimiento o Electricidad.',
      'Certificado vigente de Trabajo Seguro en Alturas (Nivel Avanzado).',
    ],
    experienceRequired:
      'Mínimo 1 a 2 años de experiencia práctica en mantenimiento de maquinaria pesada o sistemas de cable aéreo.',
    technicalSkills: [
      'Alineación y reglaje de balancines y poleas STC',
      'Uso de torquímetros de hasta 1200 Nm y llaves de impacto',
      'Lubricación técnica y manejo de grasas especiales para cables y rodamientos',
      'Bloqueo y etiquetado (LOTO)',
    ],
    softSkills: [
      'Disciplina técnica y atención al detalle mecánico',
      'Trabajo en equipo y solidaridad operativa',
      'Resiliencia física y autocuidado en alturas',
    ],
    workConditions: [
      'Exposición a la intemperie en pilonas de teleférico (viento, sol, lluvia y altura).',
      'Disponibilidad para turnos nocturnos durante ventanas operativas.',
    ],
    salaryRange: {
      min: 2500000,
      max: 3800000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-22',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-AT',
    code: 'ITK-CAR-AT',
    title: 'Auxiliar Técnico STC',
    department: 'Operaciones de Campo',
    purpose:
      'Brindar soporte operativo directo en campo a los técnicos y supervisores en maniobras mecánicas, preparación de herramientas, señalización, limpieza técnica y transporte de materiales en los frentes de trabajo de teleférico.',
    responsibilities: [
      'Alistar, trasladar y custodiar herramientas, torquímetros y equipos en los puntos de trabajo.',
      'Apoyar en tareas de limpieza, desengrase y orden y aseo en estaciones y cabinas de teleférico.',
      'Asistir a los técnicos en el pase de herramientas y materiales durante trabajos en pilonas.',
      'Delimitar y señalizar las zonas de trabajo para proteger a usuarios y transeúntes.',
      'Participar activamente en las charlas de 5 minutos y cumplir todas las instrucciones de seguridad.',
    ],
    academicRequirements: [
      'Bachiller Técnico o Formación Técnica básica en áreas industriales o mecánicas.',
      'Certificado de Trabajo Seguro en Alturas vigente.',
    ],
    experienceRequired:
      'Mínimo 6 meses a 1 año en labores operativas, construcción o talleres mecánicos.',
    technicalSkills: [
      'Manejo de herramientas manuales básicas',
      'Normas fundamentales de seguridad industrial',
      'Técnicas básicas de izaje y manejo seguro de cargas manuales',
    ],
    softSkills: [
      'Disposición proactiva para el aprendizaje',
      'Puntualidad, disciplina y responsabilidad',
      'Espíritu de servicio y compañerismo',
    ],
    workConditions: [
      'Trabajo físico en campo a la intemperie.',
      'Uso permanente de Elementos de Protección Personal (EPP).',
    ],
    salaryRange: {
      min: 1800000,
      max: 2600000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-25',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-PRA',
    code: 'ITK-CAR-PRA',
    title: 'Practicante de Ingeniería & Apoyo Técnico',
    department: 'Ingeniería y Proyectos',
    purpose:
      'Apoyar los procesos de ingeniería, documentación técnica, elaboración de dossiers de calidad, levantamiento de planos y seguimiento de actividades operativas bajo la mentoría de ingenieros de proyecto.',
    responsibilities: [
      'Apoyar en la consolidación de dossiers de calidad, certificados de materiales y calibraciones.',
      'Colaborar en el modelado 2D/3D de planos as-built y memorias de cálculo.',
      'Acompañar a los ingenieros de proyecto en visitas de inspección y registro de avances.',
      'Actualizar bitácoras y bases de datos técnicas en el ERP Inteckno.',
    ],
    academicRequirements: [
      'Estudiante activo de últimos semestres de Ingeniería Mecánica, Eléctrica, Electromecánica, Mecatrónica, Industrial o Civil.',
      'Convenio de práctica o contrato de aprendizaje SENA/Universitario.',
    ],
    experienceRequired:
      'No se requiere experiencia laboral previa. Se valoran proyectos formativos y liderazgo académico.',
    technicalSkills: [
      'Software CAD (AutoCAD, SolidWorks)',
      'Microsoft Excel / Office intermedio',
      'Lectura de planos y terminología técnica de ingeniería',
    ],
    softSkills: [
      'Curiosidad técnica y deseo constante de aprender',
      'Organización y método de trabajo',
      'Comunicación clara y respetuosa',
    ],
    workConditions: [
      'Oficina técnica con visitas formativas a frentes de obra bajo supervisión.',
    ],
    salaryRange: {
      min: 1423500,
      max: 1800000,
      currency: 'COP',
      isConfidential: false,
    },
    status: 'activo',
    createdAt: '2026-02-01',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-CC',
    code: 'ITK-CAR-CC',
    title: 'Coordinador Comercial',
    department: 'Gestión Comercial',
    purpose:
      'Liderar la estrategia de ventas, relacionamiento comercial y participación en licitaciones públicas y privadas en el sector de transporte por cable, teleféricos y mantenimiento industrial en Colombia y LATAM.',
    responsibilities: [
      'Prospectar clientes del sector transporte masivo, parques ecológicos y teleféricos urbanos/turísticos.',
      'Estructurar propuestas técnico-económicas detalladas utilizando el cotizador del ERP Inteckno.',
      'Liderar la formulación de pliegos y postulaciones en la plataforma estatal SECOP II.',
      'Realizar seguimiento riguroso al pipeline de ventas en el CRM y coordinar negociaciones comerciales.',
      'Asegurar el cumplimiento de metas de facturación y margen comercial de la empresa.',
    ],
    academicRequirements: [
      'Profesional en Ingeniería, Negocios Internacionales, Administración de Empresas o Mercadeo.',
      'Deseable especialización en Gerencia Comercial, Marketing B2B o Licitaciones.',
    ],
    experienceRequired:
      'Mínimo 3 años en ventas técnicas B2B o gestión de licitaciones de ingeniería/infraestructura.',
    technicalSkills: [
      'Plataforma SECOP II y compras públicas colombianas',
      'Costeo de proyectos electromecánicos y servicios de ingeniería',
      'Manejo de CRM y cálculo de probabilidad de cierre',
      'Técnicas de negociación consultiva B2B',
    ],
    softSkills: [
      'Habilidades persuasivas y excelente oratoria comercial',
      'Orientación al logro y superación de metas',
      'Pensamiento estratégico comercial',
      'Relaciones interpersonales empáticas',
    ],
    workConditions: [
      'Oficina comercial en Medellín con disponibilidad para viajes nacionales e internacionales.',
    ],
    salaryRange: {
      min: 4500000,
      max: 7000000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-08',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-AC',
    code: 'ITK-CAR-AC',
    title: 'Asistente de Negocios Internacionales & Comercial',
    department: 'Negocios Internacionales y ERP',
    purpose:
      'Apoyar la gestión comercial internacional, análisis de importaciones/exportaciones de repuestos y equipos STC bajo Incoterms 2020, cotizaciones multimoneda y optimización de flujos de trabajo en el ERP Inteckno.',
    responsibilities: [
      'Elaborar cotizaciones técnicas y comerciales en USD / COP bajo reglas Incoterms 2020 (FOB, CIF, DAP, DDP).',
      'Coordinar con agentes aduaneros la liquidación de aranceles, fletes marítimos/aéreos y trámites DIAN.',
      'Monitorear la TRM oficial diaria e integrar factores económicos en la calculadora de exportación.',
      'Apoyar la implementación, diseño de procesos BPMN y retroalimentación del ERP Inteckno.',
      'Atender requerimientos comerciales y solicitudes de clientes internacionales en inglés y español.',
    ],
    academicRequirements: [
      'Profesional o estudiante de últimos semestres en Negocios Internacionales, Comercio Exterior o Ingeniería Industrial.',
    ],
    experienceRequired:
      'Mínimo 1 a 2 años en comercio exterior, logística internacional o soporte comercial técnico.',
    technicalSkills: [
      'Incoterms 2020 y liquidación aduanera de importación/exportación',
      'Herramientas ERP y modelado de procesos BPMN',
      'Inglés intermedio a avanzado (B2/C1 profesional)',
      'Manejo financiero de cotizaciones multimoneda (TRM, arancel, IVA)',
    ],
    softSkills: [
      'Capacidad analítica estructurada',
      'Negociación intercultural y proactividad',
      'Atención meticulosa al detalle en contratos y ofertas',
      'Agilidad en adopción de tecnologías digitales',
    ],
    workConditions: [
      'Oficina corporativa Medellín con conexión remota a clientes y proveedores globales.',
    ],
    salaryRange: {
      min: 2800000,
      max: 4200000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-10',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-SST',
    code: 'ITK-CAR-SST',
    title: 'Coordinador de Seguridad, Salud en el Trabajo y Ambiente (SST/HSEQ)',
    department: 'SST y Sostenibilidad',
    purpose:
      'Liderar el Sistema de Gestión de Seguridad y Salud en el Trabajo (SG-SST), asegurando cero accidentes en obras de transporte por cable, certificación del 100% del personal en alturas y cumplimiento de normatividad colombiana e ISO 45001.',
    responsibilities: [
      'Inspeccionar equipos de protección contra caídas (arneses, líneas de vida, conectores, mosquetones).',
      'Aprobar permisos de trabajo en alturas y análisis de trabajo seguro (ATS) previo a cualquier maniobra.',
      'Gestionar los exámenes médicos ocupacionales y la matriz legal de riesgos laborales.',
      'Liderar la investigación de incidentes y formular lecciones aprendidas para el repositorio documental corporativo.',
      'Coordinar programas de vigilancia epidemiológica y capacitaciones periódicas de seguridad.',
    ],
    academicRequirements: [
      'Profesional o Especialista en Seguridad y Salud en el Trabajo con Licencia SST vigente.',
      'Certificado de Coordinador de Trabajo en Alturas (Resolución 4272 de 2021).',
    ],
    experienceRequired:
      'Mínimo 3 años en empresas del sector electromecánico, infraestructura o transporte por cable.',
    technicalSkills: [
      'Resolución 4272 de 2021 (Norma colombiana de protección contra caídas)',
      'Normas ISO 45001 (SST), ISO 9001 (Calidad) e ISO 14001 (Medio Ambiente)',
      'Investigación de accidentes con metodología Árbol de Causas e Ishikawa',
      'Inspección técnica de equipos de rescate y evacuación en teleféricos',
    ],
    softSkills: [
      'Firmeza ética y criterio preventivo indeclinable en campo',
      'Liderazgo pedagógico y empatía en charlas de seguridad',
      'Comunicación asertiva y resolución de conflictos',
    ],
    workConditions: [
      'Recorridos en campo por estaciones, torres y líneas de teleférico.',
      'Inspección física de ascenso a pilonas con equipo de protección personal.',
    ],
    salaryRange: {
      min: 4500000,
      max: 6800000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-18',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-ASST',
    code: 'ITK-CAR-ASST',
    title: 'Auxiliar Técnico SST',
    department: 'SST y Sostenibilidad',
    purpose:
      'Apoyar en campo la verificación de condiciones de seguridad, diligenciamiento de listas de chequeo de EPP, toma de asistencia a charlas de seguridad y monitoreo del cumplimiento de protocolos en las obras de teleférico.',
    responsibilities: [
      'Verificar diariamente el uso completo y correcto de EPP por parte del personal de cuadrilla.',
      'Diligenciar listas de chequeo preoperacionales de equipos de alturas y herramientas.',
      'Tomar registro fotográfico y documental de condiciones seguras e inseguras en obra.',
      'Apoyar la logística de las charlas de seguridad de 5 minutos y registro de firmas.',
      'Monitorear la vigencia del botiquín de primeros auxilios y equipos de respuesta a emergencias.',
    ],
    academicRequirements: [
      'Técnico o Tecnólogo en Seguridad y Salud en el Trabajo con Licencia SST vigente.',
      'Certificado de Trabajo Seguro en Alturas vigente.',
    ],
    experienceRequired:
      'Mínimo 1 año como auxiliar o vigía SST en empresas electromecánicas, de montajes o construcción.',
    technicalSkills: [
      'Listas de chequeo SST y protocolos de inspección visual de arneses',
      'Primeros auxilios básicos y control de emergencias',
      'Manejo del módulo SST en ERP Inteckno',
    ],
    softSkills: [
      'Sentido de observación detallista',
      'Firmeza respetuosa para recordar normas de seguridad',
      'Compromiso con el bienestar de sus compañeros',
    ],
    workConditions: [
      'Presencia continua en frentes de obra, estaciones y torres de teleférico.',
    ],
    salaryRange: {
      min: 2200000,
      max: 3200000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-20',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-GA-EXT',
    code: 'ITK-CAR-GA-EXT',
    title: 'Gestor Ambiental & Sostenibilidad',
    department: 'SST y Sostenibilidad',
    purpose:
      'Diseñar y supervisar la gestión ambiental de los proyectos de Inteckno, velando por la adecuada disposición de aceites usados, descarte de cables y residuos peligrosos (RESPEL) bajo normatividad ambiental colombiana e ISO 14001.',
    responsibilities: [
      'Elaborar e implementar los Planes de Manejo Ambiental (PMA) para proyectos STC.',
      'Gestionar certificados y trazabilidad de disposición final de residuos peligrosos (RESPEL) y aceites dieléctricos.',
      'Realizar auditorías periódicas de cumplimiento ambiental en frentes de trabajo.',
      'Presentar informes ambientales a autoridades ambientales y clientes cuando aplique.',
    ],
    academicRequirements: [
      'Profesional en Ingeniería Ambiental, Sanitaria, Forestal o afines.',
    ],
    experienceRequired:
      'Mínimo 2 a 3 años en gestión ambiental de proyectos industriales o infraestructura.',
    technicalSkills: [
      'Normatividad ambiental colombiana y gestión integral de RESPEL',
      'Norma ISO 14001 para sistemas de gestión ambiental',
      'Planes de contingencia ante derrames de hidrocarburos',
    ],
    softSkills: [
      'Conciencia ecológica y rigor metodológico',
      'Capacidad de redacción técnica de informes',
    ],
    workConditions: [
      'Modalidad híbrida/consultoría con visitas programadas a proyectos.',
    ],
    salaryRange: {
      min: 3000000,
      max: 4800000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-02-10',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-COM',
    code: 'ITK-CAR-COM',
    title: 'Comprador Técnico & Cadena de Suministro',
    department: 'Cadena de Suministro',
    purpose:
      'Gestionar las compras de repuestos especializados para teleférico, materias primas, herramientas de calibración y suministros generales, optimizando costos, tiempos de entrega y homologación de proveedores nacionales e internacionales.',
    responsibilities: [
      'Solicitar, analizar y negociar cotizaciones técnicas con fabricantes nacionales e internacionales (Doppelmayr, Poma, etc.).',
      'Elaborar cuadros comparativos de compras y gestionar aprobaciones de la Gerencia Administrativa.',
      'Emitir y hacer seguimiento a las Órdenes de Compra (OC) en el ERP Inteckno hasta la entrega en almacén.',
      'Homologar y evaluar periódicamente a proveedores y contratistas de servicios.',
      'Coordinar con logística el ingreso y nacionalización de repuestos críticos.',
    ],
    academicRequirements: [
      'Profesional en Ingeniería Industrial, Administración de Empresas, Comercio Exterior o afines.',
    ],
    experienceRequired:
      'Mínimo 2 años en compras técnicas, abastecimiento o comercio exterior en empresas industriales.',
    technicalSkills: [
      'Negociación de compras técnicas y acuerdos marco',
      'Gestión de órdenes de compra e inventario en ERP Inteckno',
      'Incoterms y logística de importación básica',
    ],
    softSkills: [
      'Habilidades de negociación y ahorro de costos',
      'Organización, agilidad y seguimiento a entregas',
      'Integridad y transparencia en contrataciones',
    ],
    workConditions: [
      'Oficina en sede Medellín con visitas ocasionales a proveedores.',
    ],
    salaryRange: {
      min: 3200000,
      max: 4800000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-14',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-ALM',
    code: 'ITK-CAR-ALM',
    title: 'Almacenista & Control de Herramientas STC',
    department: 'Cadena de Suministro',
    purpose:
      'Administrar la bodega central de Inteckno, custodiando repuestos críticos de teleférico, torquímetros, cables patrón y herramientas especializadas mediante control de inventarios, código de barras y trazabilidad serial.',
    responsibilities: [
      'Recibir, verificar físicamente y registrar en el ERP los insumos, repuestos y herramientas.',
      'Emitir remisiones de despacho y controlar el reingreso de herramientas y equipos de obra.',
      'Mantener la custodia, orden y etiquetado con código de barras en las estanterías de bodega.',
      'Controlar los programas de calibración y mantenimiento de torquímetros, sensores MRT y tecles.',
      'Ejecutar conteos cíclicos de inventario y reportar discrepancias a la Gerencia Administrativa.',
    ],
    academicRequirements: [
      'Tecnólogo o Técnico en Gestión Logística, Almacén, Mecánica o áreas afines.',
    ],
    experienceRequired:
      'Mínimo 2 años como almacenista en empresas industriales, talleres electromecánicos o maquinaria.',
    technicalSkills: [
      'Control de inventarios y trazabilidad con código de barras en ERP',
      'Identificación técnica de pernos de alta resistencia, rodamientos y lubricantes',
      'Manejo seguro de equipos de elevación (transpaleta, apilador)',
    ],
    softSkills: [
      'Alto sentido de orden, limpieza y disciplina',
      'Meticulosidad y honestidad comprobada',
      'Capacidad de organización física del espacio',
    ],
    workConditions: [
      'Bodega principal de Inteckno en Medellín.',
    ],
    salaryRange: {
      min: 2200000,
      max: 3200000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-16',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-TH',
    code: 'ITK-CAR-TH',
    title: 'Coordinador de Talento Humano',
    department: 'Talento Humano',
    purpose:
      'Liderar la gestión del talento humano en Inteckno S.A.S., administrando los procesos de atracción de personal técnico especializado, contratación, clima laboral, planes de capacitación y bienestar organizacional.',
    responsibilities: [
      'Gestionar los procesos de selección y evaluación de candidatos técnicos con apoyo de IA en el ERP.',
      'Coordinar la contratación laboral, afiliaciones a seguridad social y archivo de expedientes.',
      'Supervisar la liquidación oportuna de la nómina y prestaciones sociales con la Gerencia Administrativa.',
      'Ejecutar programas de bienestar, clima laboral y desarrollo de competencias técnicas.',
      'Monitorear las evaluaciones de desempeño semestrales y planes de mejora con LUC-IA-NA.',
    ],
    academicRequirements: [
      'Profesional en Psicología, Administración de Empresas, Ingeniería Industrial o Gestión Humana.',
      'Deseable especialización en Gerencia del Talento Humano o Legislación Laboral.',
    ],
    experienceRequired:
      'Mínimo 3 años liderando Talento Humano en empresas de ingeniería, construcción o servicios técnicos.',
    technicalSkills: [
      'Código Sustantivo del Trabajo (CST) colombiano',
      'Atracción de talento técnico especializado y entrevistas por competencias',
      'Liquidación de nómina, PILA y parafiscales',
      'Evaluación 360° y diagnósticos de clima organizacional',
    ],
    softSkills: [
      'Empatía, escucha activa y confidencialidad estricta',
      'Resolución pacífica de controversias laborales',
      'Capacidad de liderazgo pedagógico',
    ],
    workConditions: [
      'Sede corporativa Medellín.',
    ],
    salaryRange: {
      min: 4000000,
      max: 6000000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-15',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-ATH',
    code: 'ITK-CAR-ATH',
    title: 'Auxiliar de Talento Humano',
    department: 'Talento Humano',
    purpose:
      'Apoyar las actividades operativas de talento humano, archivo de hojas de vida, control de asistencia, afiliaciones a seguridad social y logística de eventos de bienestar y capacitaciones.',
    responsibilities: [
      'Tramitar afiliaciones a EPS, ARL, Fondos de Pensiones y Caja de Compensación Familiar.',
      'Mantener actualizadas las carpetas de los colaboradores y el repositorio digital en el ERP.',
      'Consolidar novedades de nómina (horas extras, viáticos legalizados, incapacidades, licencias).',
      'Apoyar la logística de capacitaciones, inducciones corporativas y jornadas de bienestar.',
    ],
    academicRequirements: [
      'Técnico o Tecnólogo en Gestión Humana, Asistencia Administrativa o afines.',
    ],
    experienceRequired:
      'Mínimo 1 año en cargos de apoyo a talento humano o nómina.',
    technicalSkills: [
      'Trámites en plataformas de seguridad social (ARL Sura, EPS, AFP)',
      'Manejo de novedades en ERP módulo Empleados',
      'Manejo intermedio de herramientas ofimáticas',
    ],
    softSkills: [
      'Excelente atención y amabilidad con el personal',
      'Discreción y confidencialidad en el manejo de datos personales',
      'Organización y proactividad',
    ],
    workConditions: [
      'Sede corporativa Medellín.',
    ],
    salaryRange: {
      min: 1800000,
      max: 2600000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-20',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-CADM',
    code: 'ITK-CAR-CADM',
    title: 'Coordinador Administrativo',
    department: 'Administración y Finanzas',
    purpose:
      'Coordinar los servicios generales, mantenimiento de sedes físicas, gestión de suministros de oficina, flota vehicular y logística administrativa interna para garantizar la operación fluida de la compañía.',
    responsibilities: [
      'Supervisar el mantenimiento preventivo y locativo de las sedes de la empresa.',
      'Controlar la asignación, consumo de combustible y mantenimiento de la flota vehicular.',
      'Gestionar los contratos de servicios públicos, vigilancia, aseo e internet corporativo.',
      'Supervisar la administración de correspondencia, archivo físico y suministros de oficina.',
    ],
    academicRequirements: [
      'Profesional o Tecnólogo en Administración de Empresas, Gestión Empresarial o afines.',
    ],
    experienceRequired:
      'Mínimo 2 años coordinando operaciones administrativas, flota o servicios generales.',
    technicalSkills: [
      'Gestión de proveedores de servicios generales y contratos de mantenimiento',
      'Control de costos y presupuestos operativos de sede',
      'Manejo de pólizas y seguros de vehículos y locaciones',
    ],
    softSkills: [
      'Orientación al servicio interno y rápida resolución de incidentes',
      'Habilidad organizativa y de seguimiento',
      'Capacidad de negociación',
    ],
    workConditions: [
      'Sede principal Medellín con desplazamientos locales.',
    ],
    salaryRange: {
      min: 3000000,
      max: 4500000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-18',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-AADM',
    code: 'ITK-CAR-AADM',
    title: 'Auxiliar Administrativo',
    department: 'Administración y Finanzas',
    purpose:
      'Brindar soporte administrativo integral, recepción y radicación de correspondencia, digitación contable básica, control de viáticos y apoyo en facturación y archivo corporativo.',
    responsibilities: [
      'Radicar y escanear facturas de proveedores, cuentas de cobro y documentos tributarios.',
      'Verificar soportes de legalización de gastos y viáticos de cuadrillas de campo en el ERP.',
      'Atender la recepción principal, conmutador telefónico y coordinar envíos de mensajería.',
      'Mantener el archivo documental centralizado conforme a las directrices de calidad.',
    ],
    academicRequirements: [
      'Técnico o Tecnólogo en Asistencia Administrativa, Secretariado o Gestión Documental.',
    ],
    experienceRequired:
      'Mínimo 1 año en labores de apoyo administrativo u oficina.',
    technicalSkills: [
      'Herramientas Microsoft 365 (Word, Excel, Outlook)',
      'Digitación y radicación de facturas en ERP Inteckno',
      'Redacción ejecutiva y gestión de correspondencia',
    ],
    softSkills: [
      'Excelente trato interpersonal y actitud de servicio',
      'Orden, puntualidad y responsabilidad',
      'Discreción con la información administrativa',
    ],
    workConditions: [
      'Sede corporativa Medellín.',
    ],
    salaryRange: {
      min: 1800000,
      max: 2500000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-20',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-COND',
    code: 'ITK-CAR-COND',
    title: 'Conductor de Transporte & Logística de Campo',
    department: 'Operaciones de Campo',
    purpose:
      'Transportar de forma segura, puntual y responsable al personal técnico, herramientas especializadas y equipos a las diferentes estaciones y frentes de obra en el país, velando por el mantenimiento y cuidado del vehículo asignado.',
    responsibilities: [
      'Conducir los vehículos de la compañía cumpliendo estrictamente las normas de tránsito y seguridad vial.',
      'Efectuar la inspección preoperacional diaria del vehículo (frenos, llantas, fluidos, luces, equipo de carretera).',
      'Asegurar y estibar correctamente herramientas pesadas, torquímetros y repuestos en el vehículo.',
      'Llevar la bitácora de kilometraje, combustible, peajes y reportar mantenimientos preventivos necesarios.',
      'Apoyar en tareas básicas de carga y descarga de materiales en los puntos de obra.',
    ],
    academicRequirements: [
      'Bachiller Académico.',
      'Licencia de Conducción Categoría C2 o C3 vigente y sin comparendos pendientes.',
    ],
    experienceRequired:
      'Mínimo 3 años de experiencia en conducción intermunicipal o transporte de cuadrillas en carretera.',
    technicalSkills: [
      'Manejo defensivo certificado',
      'Mecánica básica automotriz',
      'Normatividad del Código Nacional de Tránsito Terrestre',
      'Amarre seguro y estiba de carga',
    ],
    softSkills: [
      'Prudencia al volante y respeto por la vida',
      'Puntualidad y sentido de responsabilidad',
      'Actitud colaborativa con el equipo técnico',
    ],
    workConditions: [
      'Desplazamientos por carreteras del país hacia estaciones y frentes de obra de teleférico.',
      'Disponibilidad para pernoctar en las zonas de proyecto según cronograma.',
    ],
    salaryRange: {
      min: 2000000,
      max: 2800000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-25',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-CONT',
    code: 'ITK-CAR-CONT',
    title: 'Contador Público & Asesor Fiscal Externo',
    department: 'Administración y Finanzas',
    purpose:
      'Asegurar la correcta aplicación de las Normas Internacionales de Información Financiera (NIIF), liquidación y presentación de declaraciones tributarias ante la DIAN, y dictamen de estados financieros con apego a la ley colombiana.',
    responsibilities: [
      'Revisar y dictaminar los estados financieros mensuales y anuales de Inteckno S.A.S.',
      'Liquidar impuestos nacionales (Renta, IVA, Retención en la fuente) y territoriales (ICA).',
      'Asesorar a la Gerencia General y Administrativa en planeación tributaria y operaciones de comercio exterior.',
      'Atender requerimientos e inspecciones de la DIAN y organismos de control fiscal.',
    ],
    academicRequirements: [
      'Contador Público Titulado con Tarjeta Profesional vigente de la Junta Central de Contadores.',
      'Especialización en Derecho Tributario, Auditoría Internacional o NIIF.',
    ],
    experienceRequired:
      'Mínimo 5 años en contabilidad corporativa y asesoría fiscal para empresas de ingeniería o servicios.',
    technicalSkills: [
      'NIIF para PYMES y legislación tributaria colombiana actualizada',
      'Facturación electrónica, nómina electrónica y documentos soporte DIAN',
      'Auditoría y control interno financiero',
    ],
    softSkills: [
      'Integridad ética indeclinable',
      'Rigor analítico y precisión numérica',
      'Comunicación clara de conceptos financieros complejos',
    ],
    workConditions: [
      'Modalidad externa / asesoría periódica y comités mensuales de cierre.',
    ],
    salaryRange: {
      min: 3500000,
      max: 5500000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'activo',
    createdAt: '2026-01-10',
    updatedAt: '2026-10-01',
  },
  {
    id: 'POS-END',
    code: 'ITK-CAR-END',
    title: 'Inspector Técnico de Ensayos No Destructivos END - MRT',
    department: 'Calidad y Diagnóstico',
    purpose:
      'Ejecutar las inspecciones magneto-inductivas (MRT) en cables de tracción y portadores de teleféricos bajo norma EN 12927, diagnosticando pérdida de sección metálica (LMA) y rotura localizada de hilos (LF).',
    responsibilities: [
      'Calibrar sensores electromagnéticos antes de cada jornada de inspección en campo.',
      'Adquirir y procesar las señales magnéticas en el software especializado.',
      'Elaborar el dictamen técnico de descarte de cables según norma europea EN 12927.',
      'Registrar las bitácoras y hallazgos en la Gestión Documental del ERP Inteckno.',
    ],
    academicRequirements: [
      'Tecnólogo o Profesional en Electromecánica, Mecánica o Ensayos No Destructivos.',
      'Certificación Nivel II en Defectoscopía Magnética MRT bajo estándar ASNT / ISO 9712.',
    ],
    experienceRequired:
      'Mínimo 3 años en inspección de cables de acero en minería o teleféricos.',
    technicalSkills: [
      'Norma europea EN 12927 y criterios de descarte',
      'Defectoscopía electromagnética de cables (MRT)',
      'Líquidos penetrantes y ultrasonido industrial',
    ],
    softSkills: [
      'Rigurosidad analítica',
      'Imparcialidad técnica en dictámenes',
    ],
    workConditions: [
      'Ascenso a torres y cabinas de teleférico.',
      'Turnos nocturnos durante paradas técnicas.',
    ],
    salaryRange: {
      min: 3800000,
      max: 5500000,
      currency: 'COP',
      isConfidential: true,
    },
    status: 'vacante_abierta',
    createdAt: '2026-02-01',
    updatedAt: '2026-10-01',
  },
];

// Obtiene el catálogo de cargos oficiales fusionado filtrando los eliminados permanentemente en Firestore
export function getStoredJobPositions(cloudPositions: JobPosition[] = []): JobPosition[] {
  const filteredCloud = (cloudPositions || []).filter(
    (p) => !isEntityDeletedPermanent(p.id) && !isEntityDeletedPermanent(p.code)
  );
  const existingKeys = new Set(
    filteredCloud.map((p) => (p.code || p.id || '').toUpperCase())
  );
  const merged = [...filteredCloud];
  for (const initPos of INITIAL_JOB_POSITIONS) {
    if (isEntityDeletedPermanent(initPos.id) || isEntityDeletedPermanent(initPos.code)) continue;
    const codeKey = (initPos.code || '').toUpperCase();
    const idKey = (initPos.id || '').toUpperCase();
    if (!existingKeys.has(codeKey) && !existingKeys.has(idKey)) {
      merged.push(initPos);
      existingKeys.add(codeKey);
      existingKeys.add(idKey);
    }
  }
  return merged;
}
