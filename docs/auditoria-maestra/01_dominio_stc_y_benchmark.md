# FASE 1: Investigación de Dominio STC y Benchmarking de Software Empresarial

**Proyecto:** Auditoría Exhaustiva y Arquitectura Maestra Objetivo ("To-Be") — Inteckno ERP  
**Empresa Analizada:** INTECKNO S.A.S. (`https://inteckno.com/`)  
**Fecha:** Noviembre 2026  
**Rol:** Arquitecto Principal de Software Empresarial (ERP / EAM / CMMS) y Consultor Senior en Transformación Digital  

---

## 1. Resumen Ejecutivo de la Fase 1

INTECKNO S.A.S. no es una empresa de servicios genérica ni una constructora tradicional. Opera un modelo de negocio híbrido de alta criticidad técnica y regulatoria que combina cuatro mundos simultáneos:
1. **Ingeniería y Consultoría Especializada (ETO / Engineering Services):** estudios de prefactibilidad, factibilidad, diagnósticos y transferencia de conocimiento.
2. **Proyectos Electromecánicos EPC / Montaje y Repotenciación:** montaje de sistemas nuevos, modernizaciones integrales, repotenciación de estaciones motrices/retorno, adecuaciones estructurales y recorte/empalme de cables.
3. **Mantenimiento Especializado e Inspecciones Predictivas (EAM / Field Service):** mantenimiento preventivo, correctivo y modificativo, ensayos no destructivos (NDT / MRT) e inspecciones bajo normativa europea (UNE-EN 1709 / EN 12927) para sistemas urbanos, turísticos e industriales.
4. **Manufactura a Medida y Comercialización Técnica:** diseño y fabricación de herramientas especiales para STC y homologación, fabricación y venta de repuestos críticos para reducir la dependencia tecnológica de OEMs europeos (Doppelmayr, Leitner, Poma).

Un software que trate a Inteckno únicamente como "gestor de proyectos básicos con hoja de gastos" falla estructuralmente. Al cruzar el portafolio real de Inteckno con los estándares de clase mundial (**IFS Cloud, SAP S/4HANA, Odoo Enterprise, IBM Maximo, SAP PM, Fracttal, Procore, Primavera P6 y SINCO ERP**) y el marco normativo aplicable (**EN 12929 / 12927 / 1709, ANSI B77.1, ISO 9001/14001/45001/17025, Decreto 1072/2015, Res. 0312/2019, Res. 4272/2021, Decreto 1076/2015, CST Art. 230**), queda claro que la plataforma objetivo debe operar como un **ecosistema unificado ERP + Proyectos/Obra + EAM/CMMS + HSEQ + Supply Chain + Talento Técnico + EDMS**, con **bloqueos duros de seguridad y cumplimiento** antes de ejecutar cualquier trabajo en campo.

---

## 2. Radiografía del Dominio de Negocio de Inteckno S.A.S.

### 2.1 Identidad Corporativa y Huella Geográfica
* **Razón social y sede:** INTECKNO S.A.S., con sede principal en Medellín, Colombia (ecosistema pionero del Metrocable en Latinoamérica).
* **Presencia internacional:** Operación activa y presencia comercial/técnica en **Colombia**, **Bolivia** (sucursal establecida, p. ej., proyectos en Mi Teleférico / La Paz) y **República Dominicana** (INTECKNO Dominicana, p. ej., Santo Domingo y Puerto Plata), además de experiencia regional en otros países de Latinoamérica (como Argentina).
* **Implicación arquitectónica:** El ERP no puede ser mono-país ni mono-moneda. Debe soportar nativamente **multi-compañía / multi-sucursal, multi-moneda (COP, USD, EUR, BOB, DOP), TRM histórica por transacción y regímenes tributarios parametrizables por país** (IVA, retenciones en la fuente, ICA, impuestos a importaciones y facturación electrónica local).

### 2.2 Portafolio Real de Servicios (7 Líneas de Negocio)
De acuerdo con el portafolio público verificado en `inteckno.com`, Inteckno estructura su oferta técnica en siete líneas que demandan flujos operativos distintos dentro del ERP:

| # | Línea de Servicio | Alcance Técnico Real | Naturaleza Operativa en Software |
| :--- | :--- | :--- | :--- |
| 1 | **Consultoría Especializada** | Estudios de prefactibilidad y factibilidad, análisis topográficos, evaluación de tecnologías de cable, estimación CAPEX/OPEX, viabilidad técnica-económica-financiera, estructuración de O&M. | Gestión por entregables/fases de ingeniería, control estricto de horas de ingenieros senior, control documental de memorias e informes. |
| 2 | **Implementación de Proyectos** | Acompañamiento en diseño, modernización parcial/integral, ampliación de capacidad, puesta en marcha, supervisión e interventoría electromecánica. | Proyectos EPC/ETO con EDT/WBS, hitos contractuales, control de cambios/otrosíes, actas de avance, gestión de subcontratistas y comisionamiento. |
| 3 | **Mantenimiento y Montaje en Sistemas** | Mantenimiento preventivo, correctivo y modificativo; montaje de componentes electromecánicos; **recorte y renovación de empalmes de cables portador-tractores**; retenida de cables; mantenimiento de balancines; retorqueo de estaciones y pilonas; cambio de guarniciones y rodamientos de volantes; reductores; redes neumáticas; sistemas de izaje y certificación de puntos de anclaje. | EAM/CMMS + Field Service: Órdenes de Trabajo (OT), árbol de activos STC, cuadrillas certificadas en alturas, permisos de trabajo de alto riesgo, control de torque/calibración, repuestos y herramientas especiales. |
| 4 | **Inspecciones y Mantenimiento Predictivo** | Diagnósticos avanzados del estado de equipos y componentes críticos, inspecciones reglamentarias (p. ej., UNE-EN 1709), ensayos no destructivos (**NDT / MRT** magnético de cables, inspección visual VT, ultrasonido/tintes). | Planes de inspección periódica, captura de mediciones e historial de tendencias, emisión de informes técnicos certificados con trazabilidad de instrumentos calibrados. |
| 5 | **Proyectos Especiales de Herramientas y Equipos** | Conceptualización, ingeniería de detalle, fabricación a la medida e implementación de herramientas y dispositivos especiales para optimizar seguridad, operación y mantenimiento en STC. | **Engineer-to-Order (ETO):** ingeniería + lista de materiales (BOM) + órdenes de fabricación/maquinado (interno o tercerizado) + pruebas de carga/certificación + entrega al cliente o flota propia. |
| 6 | **Homologación, Fabricación y Venta de Repuestos** | Evaluación técnica/funcional de repuestos críticos, análisis de materiales, dimensiones y tolerancias, ensayos de calidad, documentación de equivalencia frente a OEM y suministro para reducir tiempos de parada y dependencia tecnológica. | Ingeniería de producto + control de calidad + fichas técnicas/certificados de material + compras/maquila + inventario técnico serializado/loteado + venta B2B. |
| 7 | **Formación y Transferencia de Conocimiento** | Programas de capacitación teórica/práctica en operación, mantenimientos rutinarios/especiales y entendimiento de sistemas electromecánicos. | Gestión de programas académicos/técnicos, cohortes, asistencia, evaluaciones, emisión de certificados de competencia y facturación de servicios de formación. |

### 2.3 Proyectos Emblemáticos y Tipología de Clientes
Los proyectos ejecutados por Inteckno ilustran el nivel de exigencia de sus clientes y contratos:
* **Transporte Masivo Urbano (Sector Público / Mixto / Concesiones):**
  * *Metro de Medellín (Colombia):* mantenimiento electromecánico y modificativo en Líneas K, J, L, M, H y P (chumaceras de tracción, repotenciación a poleas de 4 canales, conexiones en pilonas, redes neumáticas, izaje, puntos de anclaje).
  * *Teleférico de Santo Domingo — Línea 1 (Rep. Dominicana):* asistencia técnica, supervisión de O&M y formación de operadores.
  * *Teleférico de La Paz — Línea Plateada (Bolivia):* recorte y renovación de empalme de cable portador-tractor.
* **Sistemas Turísticos y Parques:**
  * *Teleférico de Puerto Plata (Rep. Dominicana):* diagnóstico, repotenciación integral y pruebas de rehabilitación.
  * *Estudios y diseños:* Teleférico Línea Café (Sección 2), Telesilla Princesita, Teleférico Cerro San Jacinto.
* **Sector Energético e Industrial:**
  * *Funiculares Hidroeléctrica San Carlos (Colombia):* renovación eléctrica y de control, armarios de potencia, repotenciación y alimentación eléctrica en vehículos.

**Implicación comercial y contractual:** Inteckno contrata frecuentemente con **entidades públicas o operadores regulados** (licitaciones estatales / SECOP en Colombia o equivalentes internacionales). Esto exige obligatoriamente en el software:
* Gestión formal de **licitaciones/pliegos**, análisis de **APU (Análisis de Precios Unitarios)** y AIU (Administración, Imprevistos y Utilidad).
* Control de **pólizas de seguros y garantías** (seriedad de la oferta, buen manejo del anticipo, cumplimiento, estabilidad de obra/calidad del servicio, salarios y prestaciones sociales, responsabilidad civil extracontractual) con alertas automáticas de vencimiento y ajuste ante otrosíes.
* **Actas de avance / cortes de obra** con amortización proporcional de anticipos y retenciones en garantía (*retegarantía*).

---

## 3. Ecosistema Normativo, Regulatorio y Técnico del Sector STC

En sistemas de transporte por cable para pasajeros o carga industrial, un error de mantenimiento, un instrumento descalibrado o un técnico sin certificación vigente en alturas no es un problema administrativo: **es un riesgo de fatalidad, responsabilidad penal y pérdida de licencia operativa del cliente**. Un software empresarial para Inteckno debe modelar el cumplimiento normativo como reglas del sistema, no como archivos PDF guardados en una carpeta suelta.

### 3.1 Normativa Técnica Internacional de Transporte por Cable
En Colombia, el **Ministerio de Transporte** (Decreto 1079 de 2015) y la **Superintendencia de Transporte (Supertransporte)** regulan e inspeccionan los sistemas de transporte por cable, exigiendo cumplimiento de estándares internacionales reconocidos (principalmente las normas europeas armonizadas bajo el **Reglamento (UE) 2016/424** y, en sistemas de origen norteamericano, **ANSI B77.1**):

| Norma | Objeto Técnico | Qué exige del Software Empresarial (ERP/EAM/EDMS) |
| :--- | :--- | :--- |
| **EN 12929** | Disposiciones generales de diseño, trazado, gálibos, cruces y seguridad global. | Control documental de memorias de cálculo, planos as-built, matrices de cumplimiento y control de cambios de ingeniería (MOC). |
| **EN 12927** | **Cables de acero** (portadores, tractores, portador-tractores): selección, almacenamiento, empalmes, mantenimiento, criterios de rechazo y **ensayo magnético MRT**. | **Gestión de activos lineales por progresiva/metro** del cable: ficha técnica de bobina, fecha de montaje, longitud acumulada, historial de recortes y empalmes (quién empalmó, longitud de empalme, fecha), registro de hilos rotos por tramo, pérdida de área metálica (LMA) y fallas locales (LF) de ensayos MRT/VT. |
| **EN 1709** | Examen previo a la puesta en servicio, mantenimiento e inspección periódica. | Planes maestros de inspección reglamentaria, listas de chequeo obligatorias pre-puesta en servicio, trazabilidad de hallazgos, bloqueo de cierre de OT sin evidencia de prueba funcional. |
| **EN 13223** | Accionamientos y dispositivos de frenado (freno de servicio, emergencia, retención). | Registro de pruebas de frenado, tiempos de respuesta, desgaste de guarniciones/pastillas y calibración de presiones hidráulicas/neumáticas. |
| **EN 13107** | Obras civiles (cimentaciones, pilonas/torres, estabilidad de taludes, estaciones). | Control de torqueo de pernos estructurales, inspecciones de fisuras/corrosión por pilona, certificación de puntos de anclaje e izaje. |
| **EN 12397** | Explotación (operación, manuales, emergencias, rescate en línea, bitácoras). | Bitácoras operativas, registro de simulacros/planes de rescate en línea y validación de competencias de operadores/técnicos. |
| **EN 1908 / EN 13796** | Dispositivos de tensión y vehículos/pinzas (desembragables y fijas). | Trazabilidad serializada de pinzas (ensayos NDT por lote/serial, ciclos de apertura/cierre, fuerza de apriete, mantenimiento de mordazas y resortes). |
| **ANSI B77.1 & ASNT** | Estándar norteamericano de ropeways y calificación de personal NDT (Nivel I, II, III). | Control de vigencia de certificaciones ASNT/ISO 9712 del inspector que firma los reportes MRT, UT, MT o PT. |

### 3.2 Calidad y Control Metrológico (ISO 9001 Cláusula 7.1.5 e ISO/IEC 17025)
Inteckno ejecuta trabajos de altísima precisión (retorqueo estructural y de pinzas, alineación de volantes y poleas, medición de tensiones hidráulicas, pruebas eléctricas, ensayos NDT).
* **ISO 9001:2015 — Cláusula 7.1.5 (Recursos de seguimiento y medición):** exige mantener un maestro de instrumentos críticos, identificar su estado de calibración, calibrarlos periódicamente frente a patrones trazables al SI y **evaluar retrospectivamente la validez de las mediciones anteriores si un equipo se detecta fuera de calibración**.
* **ISO/IEC 17025:2017 (y acreditación ONAC en Colombia):** exige que los certificados de calibración provengan de laboratorios acreditados, registrando incertidumbre, rango, tolerancia permitida y resultados **"As-Found / As-Left"** (cómo llegó y cómo quedó el instrumento).
* **Regla de negocio obligatoria en el ERP:** Un torquímetro hidráulico, un equipo MRT, una celda de carga o un manómetro patrón con **calibración vencida o "Fuera de Tolerancia"** debe quedar **bloqueado automáticamente** en el módulo de herramientas para préstamo en almacén y en los checklists de OTs, además de disparar una alerta de análisis de impacto sobre las OTs donde se usó desde la última calibración válida.

### 3.3 Gestión Ambiental (ISO 14001:2015 y Decreto 1076 de 2015 en Colombia)
Los montajes y mantenimientos de STC generan impactos ambientales directos en entornos urbanos, reservas forestales/parques y cuencas hídricas (p. ej. mantenimiento de pilonas en laderas o centrales hidroeléctricas):
* **Residuos Peligrosos (RESPEL — Decreto 1076/2015):** generación obligatoria de inventarios, almacenamiento temporal rotulado, hojas de seguridad (MSDS/FDS) y **manifiestos de disposición final con gestores ambientales autorizados** para aceites dieléctricos/reductores usados, grasas sintéticas/grafitadas de cable, estopas y EPP contaminados con hidrocarburos, solventes, baterías y tarros de pintura epóxica.
* **Control de consumos y matriz de aspectos e impactos:** registro por proyecto/frente de consumo de combustible (plantas eléctricas portátiles, vehículos, motocompresores), agua, energía, manejo de derrames y plan de contingencia ambiental.

### 3.4 SG-SST, Trabajo en Alturas y Separación Legal Dotación vs. EPP (Colombia)
* **Decreto 1072 de 2015 y Resolución 0312 de 2019 (Estándares Mínimos SG-SST) + ISO 45001:** exigen Matriz de Peligros y Riesgos (GTC 45), gestión de incidentes/accidentes con investigación de causas raíz, exámenes médicos ocupacionales (ingreso, periódicos, retiro y **énfasis en trabajo en alturas / espacios confinados**), inspecciones preoperacionales y reporte de actos/condiciones inseguras.
* **Resolución 4272 de 2021 (Trabajo en Alturas > 2,0 m):** es la norma crítica del día a día en Inteckno (pilonas de hasta 40–60 metros, cubiertas de estaciones, trabajo sobre línea/vehículos). Exige:
  * Roles vigentes y certificados: **Trabajador Autorizado** (reentrenamiento anual), **Coordinador de Trabajo en Alturas**, y socorristas/brigada para el **Plan de Rescate** específico por sitio.
  * **Permiso de Trabajo en Alturas** + **ATS/ART** (Análisis de Trabajo Seguro) + **Inspección preoperacional de equipos contra caídas** (arnés, eslingas, líneas de vida, mosquetones, anclajes certificados anualmente).
  * **Regla dura del software:** El sistema debe **impedir asignar** a un técnico a una OT de pilona/estación si su curso de alturas, examen médico ocupacional de alturas o seguridad social (EPS/ARL/AFP) está vencido, y **impedir despachar** un arnés cuya inspección anual esté caducada o que haya sufrido una detención de caída (retiro obligatorio).
* **Separación Legal Obligatoria: Dotación (CST Art. 230) vs. EPP (Decreto 1072/2015 y Ley 9/1979):**
  * **Dotación:** prestación social en especie (1 par de calzado + 1 vestido de labor) obligatoria 3 veces al año (**30 de abril, 31 de agosto y 20 de diciembre**) exclusivamente para trabajadores con salario $\le 2\text{ SMMLV}$ y antigüedad $> 3$ meses. No descontable.
  * **EPP (Elementos de Protección Personal):** obligatorios y gratuitos para **todo trabajador expuesto al riesgo** sin importar salario ni antigüedad (cascos con barbuquejo para alturas, guantes anticorte/dieléctricos/químicos, botas dieléctricas/puntera, gafas, protección auditiva/respiratoria, arneses). Tienen vida útil, criterio de reposición por deterioro/cambio, control de tallas y **acta de entrega firmada digital o físicamente**. Confundirlos en el mismo bolsillo contable o logístico genera incumplimientos laborales y auditorías fallidas ante el Ministerio del Trabajo y ARL.

---

## 4. Benchmarking Comparativo con Software de Clase Mundial

Ningún ERP genérico resuelve por sí solo todo el espectro de Inteckno sin configuración sectorial. Por ello, el estándar de referencia debe construirse tomando lo mejor de tres categorías complementarias:

### 4.1 ERPs Modulares (SAP S/4HANA, Odoo Enterprise, IFS Cloud)

| Dimensión | IFS Cloud (Referente #1 para el ADN Inteckno) | SAP S/4HANA (EPPM / MM / PP / FI-CO) | Odoo Enterprise |
| :--- | :--- | :--- | :--- |
| **Modelo Arquitectónico** | **Modelo unificado nativo Proyecto + ETO + EAM + Field Service** sobre una sola base de datos. | Núcleo contable/financiero hiperestructurado (FI/CO) conectado a módulos funcionales profundos (PS, MM, PM, QM). | Suite modular ágil (Python/PostgreSQL) enfocada en PYME/Mid-market con rápida personalización. |
| **Ingeniería a la Orden (ETO) y Cambios** | **Líder:** cuando cambia un plano o especificación (ECO), actualiza automáticamente la BOM del proyecto, requisiciones de compra y costos estimados sin romper el presupuesto. | Muy potente mediante *Engineering Control Center* y *Variant Configuration (LO-VC)*, pero con altísima complejidad de parametrización. | Básico (MTO/MRP estándar). Revisiones de ingeniería complejas requieren desarrollos a medida. |
| **Proyectos EPC y Finanzas** | Control nativo de EDT/WBS, subcontratos, valor ganado (EVM), hitos de facturación y margen proyectado (EAC). | Estándar global Tier-1 para multi-compañía, multi-moneda, reconocimientos de ingreso (NIIF 15 / PoC) y control presupuestal estricto (*Budget Availability Control*). | Bueno para proyectos simples; débil nativamente en actas de obra con amortización de anticipos, retenciones y subcontratos EPC. |
| **Conexión Proyecto → Activo/Servicio** | **Cierra el ciclo completo:** un equipo/herramienta diseñado y fabricado en un proyecto pasa directamente a ser un activo serializado con plan de mantenimiento en campo. | Posible integrando PS con PM/CS (Customer Service), pero con alta fricción entre áreas funcionales. | Desconexión nativa entre el módulo de Fabricación/Proyectos y un EAM robusto de campo. |
| **Lección clave para Inteckno** | **Adoptar su arquitectura conceptual:** una sola columna vertebral donde Proyectos, Fabricación de Herramientas/Repuestos y Servicios EAM comparten inventario, personal, finanzas y activos. | **Adoptar su gobernanza financiera:** bloqueo automático de compras sin disponibilidad presupuestal, imputación estricta a centros de costo/elementos PEP (WBS) y trazabilidad contable inmutable. | **Adoptar su UX y agilidad:** flujos intuitivos, vistas Kanban/Gantt limpias, portal ligero y baja fricción para adopción en campo. |

### 4.2 EAM / CMMS Especializados (IBM Maximo MAS, SAP PM, Fracttal One)

| Dimensión | IBM Maximo Application Suite (MAS) | SAP PM (Plant Maintenance) | Fracttal One |
| :--- | :--- | :--- | :--- |
| **Taxonomía y Activos Lineales** | **Referente absoluto:** soporta **Linear Asset Management (LAM)** para modelar cables continuos, vanos entre pilonas y defectos por coordenada lineal, además de jerarquías padre-hijo (Sistema → Estación → Accionamiento → Reductor). | Robusto mediante *Functional Locations* y *Equipment*, con extensión LAM para activos lineales (pero de configuración pesada). | Enfoque en activos discretos por árbol de ubicación; muy ágil de configurar pero limitado para referencia lineal continua de cables. |
| **Contadores y Triggers** | Múltiples medidores por activo (horas motor, ciclos de pinza, toneladas, velocidad viento) con fórmulas condicionales para disparar OTs preventivas. | Puntos de medida y contadores conectados a planes de mantenimiento por ciclos. | Muy amigable para registrar lecturas desde móvil o sensores IoT (*Fracttal Sense*) y disparar preventivos automáticos. |
| **Calibración y Metrología** | Hojas de calibración nativas con valores **As-Found / As-Left**, tolerancias y trazabilidad de patrones. | *Test Equipment Management* integrado con Calidad (SAP QM). | Checklist y planes periódicos básicos; carece de evaluación retrospectiva profunda ISO 17025. |
| **Operación en Campo (Móvil)** | Potente y personalizable (offline), pero curva de aprendizaje alta. | Robusta en procesos, históricamente rígida en UI móvil (mejora con Fiori/Asset Manager). | **Referente en UX móvil:** ejecución rápida de OTs, fotos, firmas, códigos QR/barras y checklists offline. |
| **Lección clave para Inteckno** | **Modelar el cable como activo lineal + estaciones/vehículos como jerarquía técnica**, con hojas de calibración *As-Found/As-Left* para instrumentos críticos. | **Imputación financiera directa de cada OT** (horas hombre + repuestos + servicios externos) al contrato o centro de costo correspondiente. | **Experiencia móvil/offline simple con lectura QR** para que el técnico en pilona o estación ejecute checklists e inspecciones sin papel. |

### 4.3 Gestión de Proyectos, Ingeniería y Obra (Procore, Oracle Primavera P6, SINCO ERP)

| Dimensión | SINCO ERP (Referente LatAm/Colombia) | Procore (Referente de Campo & Documentos) | Oracle Primavera P6 |
| :--- | :--- | :--- | :--- |
| **Presupuestos y APU** | **Referente:** estructura jerárquica Capítulo → Ítem → **APU** (Mano de obra, Materiales, Equipos, Transporte, Subcontratos con rendimientos y desperdicios) que congela la línea base presupuestal. | Presupuesto macro (*Schedule of Values*), depende de integraciones para APUs detallados. | Costos ligados a recursos del cronograma; no calcula APU detallados. |
| **Control Presupuestal en 3 Vías** | **Presupuestado vs. Comprometido (OC/Contratos) vs. Ejecutado (Entradas/Actas/Nómina)**. Impide comprar por encima del presupuesto sin autorización formal. | Muy claro en variaciones y compromisos (*Commitments* + *Change Orders*). | Enfoque en Earned Value (PV, EV, AC), no en control transaccional de compras. |
| **Subcontratistas y Actas** | Control milimétrico de contratos de obra, cortes/actas de avance, **amortización de anticipos, retegarantías, multas y vencimiento de pólizas** integrado a CxP. | Portal colaborativo excelente para certificaciones de pago, RFIs y órdenes de cambio. | Nula gestión financiera/contractual de subcontratistas. |
| **Control Documental e Ingeniería** | SGD administrativo enfocado a soportes legales y contables. | **Líder mundial en obra:** planos con control de revisiones (solo la última vigente visible en campo), **RFIs** (Solicitudes de Información), **Submittals**, bitácora diaria de obra y Punch List. | Limitado a adjuntos sobre actividades del cronograma. |
| **Cronograma y Ruta Crítica** | Control básico de programación financiera/obra. | Cronograma sincronizado con herramientas externas. | **Estándar absoluto:** ruta crítica (CPM), holguras, líneas base múltiples y análisis forense de retrasos (*claims*). |
| **Lección clave para Inteckno** | **Adoptar el rigor financiero LatAm:** APU real, control en 3 vías (Presupuestado/Comprometido/Ejecutado), actas de obra con anticipos/pólizas y cumplimiento tributario local. | **Adoptar su gobierno documental de campo:** versionado estricto de planos (evitar construir con plano obsoleto), RFIs, bitácora diaria de obra con clima/personal/fotos y cierre de *Punch List* para comisionamiento. | **Adoptar la disciplina de EDT/WBS con dependencias y línea base** (fecha planeada vs. real, ruta crítica e impacto de eventos/clima en plazos). |

---

## 5. Mapa de Mejores Prácticas de Industria (Estándar Objetivo de Referencia)

### 5.1 Flujo de Datos de Punta a Punta (End-to-End Closed Loop)
En una empresa de ingeniería STC madura, los datos **nunca se re-digitan** entre áreas; nacen una vez y evolucionan con trazabilidad:

1. **Oportunidad / Licitación (CRM & Tendering):** Se registra la licitación o solicitud del cliente (ej. repotenciación de volante o mantenimiento anual Línea K), checklist de requisitos habilitantes, póliza de seriedad y equipo técnico asignado.
2. **Ingeniería de Costos (APU / Oferta):** Se formula el presupuesto detallado con APUs (rendimientos reales de cuadrillas en alturas, repuestos OEM/homologados, equipos especiales, viáticos, logística internacional, AIU y contingencias). El precio de venta se separa estrictamente del **costo base meta**.
3. **Adjudicación y Contrato:** Al ganar, la oferta aprobada genera automáticamente:
   * El **Contrato** con hitos de facturación, condiciones de anticipo, retenciones y matriz de **pólizas exigidas**.
   * El **Proyecto / Contrato de Mantenimiento** con su **EDT/WBS**, presupuesto línea base congelado por centro de costo y cronograma inicial.
4. **Ingeniería y Control Documental (EDMS):** Se cargan planos, memorias de cálculo, especificaciones y certificados de materiales/cables en estado *En Revisión → Aprobado para Construcción (AFC)*. Toda versión obsoleta queda bloqueada para campo.
5. **Abastecimiento y Logística (Supply Chain):** Las necesidades de la EDT u Órdenes de Trabajo generan **Requisiciones** validadas contra el presupuesto comprometido → Comparativo de cotizaciones de proveedores evaluados → **Orden de Compra** (nacional o importación con seguimiento aduanero/TRM) → Recepción con **Inspección de Calidad** (certificado de material/colada) → Ingreso a Bodega Central o Bodega de Obra/Móvil.
6. **Habilitación Operativa (Gatekeeping HSEQ + Talento + Metrología):** Antes de programar o iniciar ejecución en pilona/estación, el sistema verifica automáticamente:
   * Técnico con seguridad social activa, examen médico vigente y certificado de alturas (Res. 4272) / NDT al día.
   * EPP y dotación entregados y vigentes con acta firmada.
   * Herramientas y equipos de medición asignados con **calibración vigente**.
   * Permiso de trabajo de alto riesgo + ATS/ART aprobados.
7. **Ejecución en Campo y EAM:** Los técnicos registran avance de EDT, **Órdenes de Trabajo**, lecturas de horómetros/contadores, checklists EN 1709/12927, consumo real de repuestos, horas hombre imputadas, bitácora diaria de obra, residuos RESPEL generados y no conformidades (NC) si aparecen desviaciones.
8. **Cierre Técnico, Facturación y Analítica Financiera:** Los avances aprobados y *Punch Lists* cerrados alimentan el **Dosier de Calidad** para el cliente y habilitan automáticamente el **Acta de Obra / Hito de Facturación** (amortizando anticipos y calculando retenciones). Contabilidad y gerencia visualizan en tiempo real: **Presupuestado vs. Comprometido vs. Ejecutado vs. Facturado vs. Recaudado** y margen real (EAC).

### 5.2 Configuraciones Maestras que Nunca Deben Faltar (Cero Hardcoding)
Lo que separa un prototipo de un ERP empresarial es que las reglas cambiantes residen en tablas maestras administrables:
* **Parámetros Tributarios y Cambiarios por País:** monedas, TRM diaria/histórica, tasas de IVA, retenciones (ReteFuente, ReteIVA, ReteICA), reglas de facturación electrónica (Colombia/Bolivia/Rep. Dominicana).
* **Catálogo de Normas y Certificaciones Obligatorias:** tipos de certificado (Alturas Trabajador/Coordinador, Rescate, ASNT NDT, Soldadura AWS, Licencia Conducción, Exámenes Ocupacionales), periodos de vigencia y días de pre-alerta (60/30/15 días).
* **Taxonomía Estándar de Activos STC:** plantillas reutilizables de sistemas (Teleférico monocable desembragable, Teleférico bicable/tricable, Funicular, Telesilla) con subsistemas (Estación Motriz, Estación Retorno, Línea/Pilonas, Cable, Vehículos/Pinzas).
* **Matrices de Aprobación Parametrizables (Workflow Engine):** montos límite por rol para aprobar ofertas, requisiciones, órdenes de compra, cambios de presupuesto (adicionales), permisos de alto riesgo y pagos.
* **Catálogos de EPP y Dotación por Cargo/Riesgo:** perfiles predefinidos (ej. "Técnico Montador de Línea STC" requiere casco con barbuquejo, arnés multipropósito, eslinga doble con absorbedor, guantes vaqueta/anticorte, botas dieléctricas, gafas; periodicidad y tallaje).
* **Catálogo de Aspectos/Impactos y Corrientes RESPEL:** códigos de residuo peligroso, unidad de medida, frecuencia de disposición y gestores autorizados con licencia ambiental vigente.

### 5.3 Automatizaciones y Controles Preventivos Estándar ("Hard Stops")
Un software empresarial robusto no solo reporta errores después de que ocurren; **los previene antes de que pasen**:
1. **Bloqueo presupuestal:** No emitir OC que exceda el rubro presupuestado del proyecto sin flujo de aprobación de desviación o Adicional/Otrosí.
2. **Bloqueo HSEQ en asignación de personal:** Impedir asignar a un trabajador a una actividad/OT de alturas o espacio confinado si sus certificados o aportes ARL están vencidos.
3. **Bloqueo metrológico:** Impedir despachar de almacén o asociar a un informe técnico un instrumento con certificado de calibración vencido.
4. **Bloqueo documental de planos:** Ocultar o marcar con marca de agua roja gigante *"OBSOLETO - NO USAR"* cualquier plano superado por una nueva revisión.
5. **Bloqueo de cierre de OT/Hito sin evidencias:** No permitir cerrar una OT crítica (ej. empalme de cable o retorqueo de balancín) sin checklist firmado, registro fotográfico, serial de herramientas usadas y firma de interventoría/calidad.
6. **Disparo automático de mantenimiento por uso/tiempo:** Al superar $N$ horas de operación o $X$ días desde el último ensayo MRT/inspección EN 1709, crear automáticamente la OT preventiva o alerta al coordinador.
7. **Alertas escalonadas de vencimientos:** Notificaciones progresivas para pólizas contractuales, certificaciones de personal, vencimiento de EPP/dotación, calibraciones y manifiestos RESPEL.

### 5.4 Qué Separa a un Software Improvisado de un Sistema Empresarial Robusto

| Criterio | Software Improvisado / Orgánico | Plataforma Empresarial Robusta STC |
| :--- | :--- | :--- |
| **Estructura de Datos** | Módulos creados como pantallas aisladas según peticiones puntuales; datos duplicados o escritos como texto libre. | Modelo relacional único (Master Data Management): Cliente, Proveedor, Trabajador, Proyecto, Activo STC y Artículo son entidades maestras enlazadas en todo el sistema. |
| **Gobierno y Estados** | Registros editables libremente por cualquiera en cualquier momento; sin flujos de aprobación ni historial. | Máquinas de estado estrictas (*Borrador → En Revisión → Aprobado → En Ejecución → Cerrado*), bloqueo de edición post-aprobación y log de auditoría inmutable (quién, qué valor cambió, cuándo y desde dónde). |
| **Control Financiero** | Solo suma facturas o gastos ya pagados ("espejo retrovisor"). | Control en 3 tiempos (**Presupuestado vs. Comprometido vs. Ejecutado**), EAC en tiempo real, amortización de anticipos, retenciones y multi-moneda real. |
| **Seguridad Industrial y Ambiental** | Inexistente o reducido a subir archivos en una carpeta compartida sin validaciones. | Integrado en la operación: permisos de trabajo, ATS, bloqueos por certificación/calibración vencida, entrega firmada de EPP/dotación y trazabilidad RESPEL. |
| **Mantenimiento y Activos** | Lista plana de tareas o proyectos genéricos sin taxonomía de equipos. | Árbol jerárquico STC + activos lineales (cables), contadores/horómetros, planes preventivos/predictivos (NDT), historial por componente y KPIs reales (MTBF, MTTR, disponibilidad). |
| **Operación en Campo** | Depende 100% de WhatsApp, llamadas y papel para luego digitar en oficina. | Captura directa en campo (móvil/tablet con soporte offline, QR/códigos de barras, fotos, firma digital) con sincronización automática al ERP. |

---

*Fin de la Fase 1. Este documento establece la línea base técnica, normativa y de mejores prácticas contra la cual se auditará el código fuente actual en la Fase 2.*
