# FASE 2: Auditoría Profunda del Software Actual ("As-Is")

**Repositorio Auditado:** `C:\Users\david\OneDrive\Documents\inteckno-erp`  
**Modo de Auditoría:** Lectura estática exhaustiva del código fuente (`src/`, `functions/src/`, `firestore.rules`, `package.json`)  
**Fecha:** Noviembre 2026  

---

## 1. Radiografía Técnica y Estructural ("As-Is")

### 1.1 Stack Tecnológico Real
* **Frontend:** React `19.2.8`, TypeScript `~6.0.2`, Vite `8.3.0`, Tailwind CSS `4.3.3` (`@tailwindcss/vite`), `lucide-react`, `recharts`, `xlsx`, `@zxing/browser` / `html5-qrcode`.
* **Persistencia Cliente y Nube:** Firebase JS SDK `12.19.0` (Cloud Firestore con `persistentLocalCache` + `persistentMultipleTabManager` en `src/core/services/firebaseClient.ts`), `IndexedDB` personalizado (`src/core/storage/idbStorage.ts` y `hseqOfflineService.ts`) y uso intensivo de `localStorage` en varios servicios satélite.
* **Estado Global:** Monolito React Context en `src/core/storage/erpStore.tsx` (**8.168 líneas**), que concentra estado de todos los módulos, listeners de Firestore, autenticación en memoria, reconciliación financiera, acciones CRUD y enrutamiento interno.
* **Backend / Serverless (`functions/`):** Cloud Functions 2nd Gen (`firebase-functions/v2/https`) montando una API Express (`aiApi`) en `us-central1` orientada exclusivamente a un **AI Gateway** (`functions/src/routes/aiRoutes.ts`, `aiController.ts`, `erpDataService.ts`) autenticado por `X-API-Key`. **No existe backend de negocio** para autenticación, facturación electrónica DIAN, nómina, flujos de aprobación ni reglas contables transaccionales del usuario final.
* **IA Integrada:** Llamadas directas desde el navegador a `generativelanguage.googleapis.com` (`geminiChatService.ts`, `aiDocumentService.ts`, `aiVisionExpenseService.ts`, `internationalAiService.ts`) usando `VITE_GEMINI_API_KEY` o llave almacenada en `localStorage`.

### 1.2 Arquitectura de Persistencia: Riesgos Críticos de Datos
El sistema presenta una **arquitectura híbrida fragmentada en 4 capas incompatibles**:

1. **Mega-Documentos Monolíticos en `erp_modules/{moduleId}` (`firestoreSyncService.ts`):**
   * Los 6 pilares (`projects`, `procurement`, `operations`, `commercial`, `productivity`, `hr`) se guardan cada uno dentro de **un único documento Firestore** mediante `setDoc(doc(db, 'erp_modules', moduleKey), { ...payload }, { merge: true })` (`erpStore.tsx` líneas 1964-2065).
   * **Fallo 1 — Límite duro de 1 MiB por documento en Firestore:** Al acumular proyectos con `costMatrix`, `projectItems`, `dynamicData.deliverables`, `dailyReports`, órdenes de compra, oportunidades y documentos, cualquier módulo que supere 1 MiB fallará en `setDoc`, siendo capturado silenciosamente con `console.warn` y retornando `false` (`firestoreSyncService.ts` línea 534). El usuario creerá haber guardado cambios que nunca llegaron a la nube.
   * **Fallo 2 — Condición de carrera *Last-Write-Wins* a nivel de módulo completo:** Si el Usuario A crea una Orden de Compra mientras el Usuario B modifica una Requisición o Proveedor, ambos ejecutan `setDoc` sobre `erp_modules/procurement` con el arreglo completo en memoria, sobrescribiéndose mutuamente.
2. **Doble Almacenamiento Desincronizado en Inventario:**
   * `syncInventoryToCloud()` particiona productos en `erp_inventory/meta` + `chunk_0..N` (bloques de 300 ítems), mientras que `atomicStockTransaction()` y `syncSingleProductToCloud()` operan sobre documentos individuales `erp_products/{productId}` (`firestoreSyncService.ts` líneas 726-922). En el arranque, `loadInventoryFromCloud()` prioriza `erp_inventory/meta` y solo cae a `erp_products` si no existen chunks. Si falla la re-generación de chunks tras una transacción atómica, la vista masiva y la vista individual divergen.
3. **Colecciones Huérfanas y Reglas Bloqueadas en `firestore.rules`:**
   * `firestore.rules` define validadores y reglas para `projects`, `stc_projects`, `milestones`, `clients`, `expenses`, `requisitions`, `purchase_orders`, `inventory`, `tasks`, `timesheets`, `remissions`, `ddrs`, `dian_invoices`, `dian_support_documents`, `dian_payroll`, `costMatrices`, `hr_profiles`, `performance_plans`, `fixed_assets`, pero la aplicación frontend prácticamente no escribe en ellas (usa `erp_modules/*`).
   * **Bloqueo silencioso de HSEQ Offline:** `hseqOfflineService.ts` (línea 92) intenta sincronizar permisos ARO a `stc_projects/{projectId}/hseq_permits/{permitId}`, subcolección **no declarada** en `firestore.rules` — cae en la regla por defecto `allow read, write: if false;` (línea 16), por lo que la sincronización en la nube falla siempre.
4. **Módulos Completos Atrapados en `localStorage` (No Multi-Usuario):**
   * Facturación Electrónica y RADIAN (`dianElectronicBillingGateway.ts` línea 10: `inteckno_dian_radian_invoices_v1`), Documento Soporte (`dianSupportDocumentService.ts` línea 50), Nómina Electrónica (`dianPayrollService.ts` línea 44), Matriz de Permisos RBAC (`rbac.ts` línea 325: `itk_custom_rbac_permissions`), Logs de Auditoría de lectura (`auditService.ts` línea 60: `itk_audit_logs`) y estructura de carpetas de Documentos (`DocumentosModule.tsx` líneas 267-286) **se leen o persisten exclusivamente en `localStorage` del navegador local**, rompiendo el principio multi-usuario y causando pérdida de datos al cambiar de dispositivo o limpiar caché.

### 1.3 Seguridad, Autenticación y Gobernanza RBAC ("As-Is")
Se detectan **vulnerabilidades críticas de nivel bloqueante** para un entorno productivo:

1. **Autenticación Simulada 100% en Cliente (`erpStore.tsx` líneas 2261-2333 y `LoginView.tsx`):**
   * `authenticate()` compara texto plano en memoria contra `state.users` y nunca invoca `signInWithEmailAndPassword` de Firebase Auth (`getFirebaseAuth()` en `firebaseClient.ts` no se usa para autenticar sesión).
   * `switchUser(userId)` (`erpStore.tsx` línea 2255) permite cambiar de identidad sin contraseña.
   * **Contraseñas quemadas en código fuente:** `erpStore.tsx` línea 1062 y 2303 contiene literalmente las claves por defecto (`'Bruno0129$'` y `'Inteckno2026*'`), expuestas en el bundle JavaScript público.
2. **Exposición Pública de Base de Datos (`firestore.rules`):**
   * Al no existir sesión real de Firebase Auth (`request.auth == null`), `firestore.rules` dejó abiertas casi todas las colecciones operativas con `allow read: if true;` y `allow write: if ...` o `allow create, update: if true;` (`users`, `erp_modules`, `erp_inventory`, `erp_products`, `erp_kardex`, `erp_backups`, `audit_logs`, `stc_projects`, `tasks`, `remissions`, `ddrs`, `fixed_assets`).
   * Incluso `timesheets` (líneas 469-478) declara un comentario de segregación de funciones Maker-Checker, pero remata la regla con `|| true;`, anulándola por completo.
   * **`syncUserToCloud()` (línea 83) sincroniza el campo `password` en texto plano** dentro de `users/{userId}`, que tiene `allow read: if true;`. Cualquier usuario anónimo en internet puede leer las credenciales y datos personales de toda la nómina.
3. **Desfase Crítico en Roles y Matriz RBAC Desconectada:**
   * `rbac.ts` define 24 roles (incluyendo `auxiliar_tecnico`, `practicante_ingenieria`, `conductor`, `auxiliar_sst`, `gestor_ambiental`, `coord_talento_humano`, `auxiliar_talento_humano`, `coord_administrativo`, `auxiliar_administrativo`), pero `firestore.rules` (`isValidUser`, líneas 118-123) solo acepta 15 roles. Crear/editar en la nube un usuario con los 9 roles restantes viola la regla de validación.
   * `App.tsx` (línea 40) valida acceso usando `canUserAccessModule(role, activeModuleId)` (permiso grueso por Área, no por módulo ni acción). Por ello, `conductor` tiene acceso a `abastecimiento` (`compras` + `inventario`) y `auxiliar_talento_humano` accede a `nomina`.
   * La matriz granular editable en `UserManagementModule` (`saveCustomRbacMatrix`) **no se consulta en `App.tsx` ni en `AppShell.tsx`** y solo vive en `localStorage`.

### 1.4 Navegación, Estructura de Módulos y Datos Semilla
* **`src/App.tsx` y `src/core/auth/rbac.ts`:** 7 pilares (`empresa`, `comercial`, `operaciones`, `abastecimiento`, `talento`, `financiera`, `internacional`) con 26 rutas/módulos mapeados en `App.tsx`.
* **Submódulo aislado en barra lateral:** A pesar del estándar interno que recomienda herramientas como modales, `codigo-barras` sigue registrado como módulo independiente en `ALL_AREAS.abastecimiento` (`rbac.ts` línea 96) y `App.tsx` (línea 183).
* **Semillas pesadas acopladas al bundle (`src/seed/`):** `intecknoData.ts` (4.166 líneas) y `officialSuppliersData.ts` (2.986 líneas) se importan directamente en `erpStore.tsx`. El arranque mezcla datos semilla de `SEED_USERS`, `SEED_PARTNERS`, `SEED_EQUIPMENT`, `SEED_CONTACTS`, `SEED_CHAT_GROUPS` y auto-genera `employees` desde `SEED_USERS` (`buildInitialEmployeesFromUsers`), dificultando distinguir datos reales en producción de constantes iniciales.

---

## 2. Auditoría Macro: Arquitectura, Cohesión y Flujos End-to-End

### 2.1 Mapa Real de Conexiones vs. Islas de Datos
Al inspeccionar `erpStore.tsx`, `domainEventBus` (`eventBus.ts`), `projectFinancialEngine.ts` y los módulos UI, el grado de integración real es desigual:

| Conexión / Flujo | Estado Actual | Evidencia Técnica y Comportamiento Real |
| :--- | :--- | :--- |
| **CRM → Proyecto (`AwardOpportunityModal`)** | `[PARCIALMENTE CONECTADO]` | Arrastra cliente, título, líder y `offerBudget` al crear `Project`, pero **no crea** Contrato formal, matriz de Pólizas, EDT/WBS inicial ni Hitos de Facturación automáticos. |
| **Radar Licitaciones → CRM / Calculadora** | `[PARCIALMENTE CONECTADO]` | Usa `navigateWithContext('crm', ...)` y puede crear oportunidades; la consulta en vivo a SECOP II (`datos.gov.co`) tiene fallback a un catálogo estático quemado en `opportunityScannerService.ts`. |
| **Compras (`PO`) → Inventario + Costos Proyecto** | `[CONECTADO CON VACÍOS]` | `receivePurchaseOrderPartial` ingresa stock, calcula equipos de precisión y actualiza costos del proyecto, pero **auto-fabrica certificados de calibración falsos** (`CAL-...`, `procurementOperationsService.ts` línea 124) sin laboratorio ni PDF real. |
| **Requisiciones (`SOLPED`) → Compras (`PO`)** | `[CONECTADO BÁSICO]` | Permite convertir requisiciones a OC, pero carece de reserva automática de stock en bodega y de control de disponibilidad presupuestal antes de emitir la OC. |
| **Inventario (Remisiones) → Costos Proyecto** | `[CONECTADO]` | `createDispatchRemission` y `processReturnRemission` validan calibración (`checkMetrologyDispatchBlock`) y liquidan consumo neto a `costMatrix`, pero operan sobre catálogo plano sin multi-bodega real transaccional ni seguimiento de bodegas móviles por vehículo. |
| **Horas (`Timesheet`) → Costos Proyecto + Nómina** | `[CONECTADO CON FRICCIÓN]` | Imputa horas aprobadas a `costMatrix` y alimenta la vista de nómina en `TalentoHumanoModule`, pero la liquidación de nómina no genera asientos contables reales ni persiste en Firestore `dian_payroll`. |
| **Hitos (`Projects`) → Actas → Factura DIAN → Cartera** | `[ISLA PARCIAL]` | `BillingModule` gestiona `milestones` en `erp_modules/projects`, pero las pestañas de **RADIAN / FEV, Documento Soporte y Nómina Electrónica DIAN** viven aisladas en `localStorage` y simulan CUDEs con `Math.random()`. |
| **HSEQ Offline → Proyectos → Asignación Personal** | `[ISLA ROTA]` | `TabHseqOffline` guarda en IndexedDB local e intenta subir a `stc_projects/{id}/hseq_permits` (bloqueado por `firestore.rules`). `TabCuadrilla` verifica novedades aprobadas con inconsistencia de género (`'aprobada'` en línea 43 vs `'aprobado'` en línea 335). |
| **Proyectos → Tablero Gerencial (`DashboardModule`)** | `[DESCONEXIÓN SILENCIOSA]` | `DashboardModule.tsx` (líneas 460, 477, 501) llama `calculateProjectFinancials(p, (p as any).wbsTasks || [])`, pero las tareas WBS viven en `state.tasks`, **no en `p.wbsTasks`**, por lo que el tablero siempre calcula avance físico con `tasks = []`. |
| **Documentación de Proyecto (`TabDocumentosEntregables`) → EDMS** | `[SINCRONÍA UNIDIRECCIONAL]` | Al crear un entregable duplica un registro en `addDocument()`, pero al editar o eliminar en `TabDocumentosEntregables` (guardado en `project.dynamicData.deliverables`) no actualiza `state.documents`. |
| **EAM / Mantenimiento STC (Activos, OTs, Cables)** | `[INEXISTENTE]` | Aunque `functions/src/services/erpDataService.ts` menciona claves como `maintenancePlans` y `workOrders` en `MODULE_DOC_MAP`, **no existen módulos ni pantallas** en `src/` para árbol de activos STC, OTs preventivas/correctivas ni seguimiento lineal de cables. |
| **Gestión Ambiental (RESPEL / Consumos) y Dotación/EPP** | `[INEXISTENTE]` | No existe módulo ambiental ni control de entrega/talla/vida útil de dotación y EPP por trabajador. |

### 2.2 Inconsistencias Financieras y Matemáticas Detectadas en Código
1. **Error en fórmula de EAC (`src/core/services/projectFinancialEngine.ts`):**
   * El comentario de la interfaz (línea 32) promete `eac = max(AC + committedCostCOP, plannedCostPV)`, pero la línea 146 implementa `const eac = Math.max(actualCostAC, plannedCostPV);`, **ignorando por completo el costo comprometido** en órdenes de compra y remisiones en campo. Esto infla artificialmente el margen proyectado en proyectos con compras en curso.
2. **Mezcla de Base Costo vs. Base Precio en EVM (`projectFinancialEngine.ts` líneas 129-140):**
   * `earnedValueEV` se calcula sobre `contractValue` (precio de venta al cliente, que incluye utilidad), pero `CPI = earnedValueEV / actualCostAC` divide ese valor comercial contra el costo real. Bajo estándares PMI, EV debe medirse sobre el presupuesto de costo base (BAC/PV); mezclarlo hace parecer rentable un proyecto que ya está consumiendo su margen.
3. **TRM quemada de respaldo:** `projectFinancialEngine.ts` (línea 190) y `DashboardModule.tsx` (línea 57) usan fallback estático `4150` cuando no hay TRM en cache, y `costCalculatorEngine.ts` (línea 121) usa `4200`.
4. **Doble fuente de verdad financiera:** `Project` conserva `budgetPV`, `actualCostAC`, `earnedValueEV` en la raíz, mientras `costMatrix`, `offerBudget`, `billingItems` y `changeOrders` calculan cifras paralelas.

---

## 3. Auditoría Micro: Detalle Funcional por Cada Módulo Existente

### 3.1 Gestión Comercial (`CrmModule`, `AwardOpportunityModal`, `ContactDetailModal`)
* **Entidades y campos faltantes:** `Opportunity` cubre embudo básico, `quotations`, `activities`, `pliegoAnalysis` y `stakeholders`, pero **carece de**: entidad formal de **Contrato**, control de **Pólizas y Garantías** (seriedad, anticipo, cumplimiento, estabilidad, RCE, salarios), requisitos habilitantes RUP/experiencia K, consorcios/UT (% participación) y matriz de riesgos comerciales.
* **Estados y bloqueos:** Pipeline Drag & Drop (`qualification`, `proposal`, `negotiation`, `won`, `lost`) sin compuertas obligatorias (*stage gates*): permite mover una oportunidad a `proposal` sin cotización adjunta o a `won` sin pliego/margen mínimo aprobado por Gerencia.
* **Validaciones y reglas:** `AwardOpportunityModal` obliga a ingresar código del proyecto y divide rubros con porcentajes sugeridos (`SUGGESTED_RUBROS` líneas 29-60), pero permite adjudicar con márgenes negativos o sin validar crédito/NIT del cliente.
* **Catálogos quemados vs. parametrizables:** Las etapas del embudo y los porcentajes sugeridos por familia de servicio están quemados en código (`SUGGESTED_RUBROS`).
* **Automatizaciones y trazabilidad:** Al ganar, crea `Project` con `offerBudget`, pero no agenda automáticamente hitos de cobro en `BillingModule`, pólizas en `CalendarioModule` ni apertura de carpetas en `DocumentosModule`. No guarda historial inmutable de versiones de cotización enviadas al cliente.

### 3.2 Negocios Internacionales (`GlobalOpportunityRadar`, `InternationalCalculator`)
* **Entidades y campos faltantes:** `InternationalCalculationState` modela Incoterms 2020 (EXW a DDP), fletes, seguros, aranceles y riesgos cambiarios, pero no incluye partidas arancelarias (HS Code) reales por país, certificados de origen TLC ni tiempos de tránsito (*lead times*) por puerto/aeropuerto.
* **Radar de Oportunidades (`opportunityScannerService.ts`):** Aunque consulta la API pública de `datos.gov.co` (`p6dx-8zbt.json`) para SECOP II, ante cualquier fallo o fuera de Colombia recurre a un listado estático de oportunidades pre-cargadas y generación asistida por Gemini (con riesgo de alucinación si no se verifica URL fuente).
* **Desconexión:** La simulación de costos de exportación en `InternationalCalculator` **no genera directamente** una `OpportunityQuotation` estructurada ni una Solicitud de Compra de repuestos OEM, obligando a transcribir montos.

### 3.3 Proyectos STC (`ProjectsModule` y sus 10 Pestañas)
* **Vista Maestra y Formulario (`ProjectsModule.tsx`, `ProjectDynamicForm.tsx`):**
  * Soporta esquemas dinámicos por línea de servicio (`STCDynamicData`), vistas tabla/kanban/gantt y código único.
  * **Vacíos críticos:** No existe concepto de **Programa/Portafolio** ni vínculo a **Activos del Cliente** (ej. Línea K - Estación Santo Domingo - Pilona 7). Al cerrar un proyecto (`completed`), no existe checklist obligatorio de cierre (acta final firmada, liquidación de remisiones pendientes en campo, cierre de no conformidades, dosier entregado).
* **`TabWbsGantt.tsx` (2.055 líneas):** Implementa tareas jerárquicas, dependencias (`FC`, `CC`, `FF`, `CF`), ruta crítica automática y botones para disparar requisiciones. **Falta:** líneas base múltiples congeladas (Baseline vs. Actual), asignación de capacidad/horas por recurso en el Gantt (histograma de carga), y vinculación directa con partidas contractuales de cobro (SOV / APU).
* **`TabCostosPresupuesto.tsx` (4.915 líneas):** Es el corazón financiero más trabajado (Consolidado de Oferta, carpetas `ProjectItemFolder`, Costos Directos/Indirectos, IVA por país, split entre proyectos). **Vacíos críticos:** No implementa **APU (Análisis de Precios Unitarios)** reales (rendimientos de cuadrilla × equipo × material); la estructura depende demasiado de edición manual en tablas; no bloquea automáticamente órdenes de compra o gastos que excedan el presupuesto aprobado del ÍTEM sin orden de cambio.
* **`TabCuadrilla.tsx`:** Muestra cruce con novedades de RRHH, pero tiene el **bug `'aprobada'` vs `'aprobado'`** (línea 43 vs 335) y **no bloquea** la asignación de un trabajador si tiene curso de alturas vencido, examen médico vencido o conflicto de programación en otro proyecto simultáneo.
* **`TabSuministrosQC.tsx`:** Muestra repuestos críticos y equipos de inspección con semáforo de calibración, pero es una lista aislada por proyecto (`project.criticalSpares`, `project.inspectionEquipment`) desconectada del maestro real de activos/herramientas de `InventoryModule` / `equipment`. Permite registrar certificados sin validar acreditación ISO 17025 ni evaluación de impacto retroactivo si un equipo se vence.
* **`TabHseqOffline.tsx`:** Modela permisos ARO offline en IndexedDB (alturas, rescate en línea, LOTO, viento < 40 km/h), pero: (1) falla al sincronizar con Firestore por regla faltante en `firestore.rules`; (2) en línea 157/161 preasigna `heightCertStatus: 'vigente'` y `supervisorApproved: true` por defecto en lugar de validarlo contra el expediente real del técnico y exigir firma real del coordinador de alturas; (3) no incluye **ATS/ART detallado**, gestión de incidentes ni permisos ambientales.
* **`TabHojaHoras.tsx`:** Captura GPS de montaña y valida certificación END (Nivel I/II/III), pero **permite auto-aprobación** desde UI si el usuario tiene rol de líder y no cruza contra permiso ARO aprobado del día.
* **`TabOrdenesCambio.tsx`:** Si se digita un número de acta en `clientApprovalActNo`, pasa directo a `aprobada` y suma presupuesto/días sin flujo de aprobación escalonado ni versionado de línea base anterior.
* **`TabDocumentosEntregables.tsx` & `TabAsistentesCapacitacion.tsx`:** Almacenan arrays dentro de `project.dynamicData` usando estado local `useState` inicializado al montar, con riesgo de desincronización si otro usuario actualiza el proyecto en paralelo; `TabAsistentesCapacitacion` no emite PDF de certificados ni vincula a los instructores ni evaluación de eficacia.

### 3.4 Compras y Requisiciones (`ProcurementModule`, `RequisitionsModule`)
* **Requisiciones (`CreateRequisitionModal.tsx`, `RequisitionsModule.tsx`):** Permiten solicitar ítems por proyecto u oficina. **Falta:** verificación automática de stock disponible en bodegas antes de mandar a comprar (flujo *Check Stock First → Reserva o Compra*), y matriz de aprobación multinivel por monto/centro de costo (actualmente solo existe umbral binario GM > USD $2.000).
* **Comparativo de Cotizaciones (`QuoteComparisonModal.tsx`):** Existe vista comparativa, pero no obliga un número mínimo de cotizaciones (ej. ≥ 3 para montos superiores a X SMMLV) ni adjuntar las propuestas PDF de los proveedores antes de adjudicar.
* **Órdenes de Compra (`RegisterPurchaseOrderModal.tsx`):**
  * Valida homologación (`BusinessRulesEngine.validateSupplierHomologation`) y umbral GM > USD $2.000 (`requiresGMApproval`).
  * **Vacíos críticos:** No controla presupuesto comprometido contra el rubro de la EDT/CostMatrix; no maneja **importaciones reales** (orden en fábrica OEM Europa → tracking naviera/aéreo → agencia de aduanas → declaración de importación → liquidación de costo puesto en bodega *landed cost* con aranceles y fletes prorrateados al costo unitario del SKU).
* **Recepción y Cuentas por Pagar (`WarehouseReceiptModal.tsx`, `ProcurementPayablesTab.tsx`):**
  * Incluye noción de *3-way match* y recepciones parciales, pero **sin inspección de calidad formal (QC Gate)** con cuarentena obligatoria para repuestos críticos (certificados EN 10204 3.1 / colada / ensayos) antes de quedar disponibles para despacho.
  * `detectPrecisionEquipmentForCalib()` inventa un número de certificado y marca `isCalibrated: true` al recibir la OC, en vez de exigir recepción en estado `PENDIENTE_VERIFICACION_METROLOGICA` hasta cargar el certificado del proveedor/laboratorio.
* **Proveedores (`Fcpr01SupplierModal.tsx`):** Falta evaluación periódica objetiva de desempeño de proveedores (OTIF entregas a tiempo, tasa de rechazo de calidad, respuesta en garantías) y bloqueo automático por vencimiento de RUT, seguridad social (para contratistas independientes) o pólizas.

### 3.5 Inventario, Bodega y Escáner (`InventoryModule` y subcomponentes)
* **Fortalezas existentes:** `InventorySchema.ts` diseñó conceptos avanzados muy valiosos para Inteckno: segmentos dimensionales de cable (`PhysicalCableSegment`), kitting END, lotes químicos FEFO, conversión de unidades (UoM) y bajas de inventario con aprobación de gerencia (`InventoryWriteOffModal`).
* **Vacíos críticos:**
  * **Sin Multi-Bodega Transaccional Real:** Aunque `locationName` es un catálogo de bodegas, **no existe tabla de saldos por bodega (`stock_por_bodega`)** ni documentos formales de **Traslado entre Bodegas** (Bodega Central Medellín → Bodega Obra → Contenedor Móvil / Camioneta de Cuadrilla) con remisión de tránsito y recepción confirmada. Un SKU solo tiene un número plano `realStock`.
  * **Ausencia total de Dotación y EPP por Trabajador:** No existe asignación personal de EPP/dotación con tallas, fecha de entrega, vida útil, reposición por desgaste/cambio ni actas firmadas por empleado.
  * **Préstamo de Herramientas Limitado:** Las remisiones de despacho/retorno (`remissionOperationsService.ts`) mezclan herramientas y consumibles, pero no manejan hoja de vida individual de la herramienta (horas de uso, mantenimientos de la herramienta, calibraciones históricas *As-Found / As-Left*, multas/descuentos por pérdida injustificada con acta).
  * **Módulo `codigo-barras` redundante:** Sigue expuesto como módulo separado en el menú lateral (`OpticalBarcodeScannerTab`) aunque ya existe `QuickBarcodeScannerModal`.
  * **Preselección errónea en formularios:** `InventoryModule.tsx` línea 345 y 372 preselecciona `projects[0]?.id` y `users[0]?.id` por defecto en el despacho en lugar de iniciar limpio.

### 3.6 Registro de Horas (`TimesheetModule`)
* **Fortalezas:** Soporta modos simple y detallado con factores laborales colombianos (HOD, HED, RN, HEN, DOM, HEDD, HEND) y cálculo salarial parametrizado (Ley 2101 / 210h y factor prestacional).
* **Vacíos críticos:**
  * **Sin control de jornada máxima legal ni traslapes:** Permite registrar 24 horas al día o traslapar dos proyectos en el mismo rango horario sin alerta ni bloqueo.
  * **Desconexión de HSEQ y Turnos:** No verifica si el trabajador estaba en vacaciones/incapacidad aprobada ese día ni si tenía permiso ARO activo para horas de trabajo en alturas.
  * **Preselección por defecto:** `hours` inicia en `8` y `selectedProjectId` en `projects[0]?.id` (líneas 62, 71).
  * **Regla de aprobación débil en frontend:** Aunque `firestore.rules` intentó definir Maker-Checker en `timesheets`, el estado real se guarda en `erp_modules/operations` donde cualquier rol operativo con acceso puede invocar `approveTimesheet` si la UI no lo restringe estrictamente por jerarquía de proyecto.

### 3.7 Gastos, Viáticos y Caja Menor (`ExpensesModule`, `TabPettyCash`)
* **Fortalezas:** Extracción de facturas por visión IA (`aiVisionExpenseService`), legalización fotográfica y pestaña dedicada de Caja Menor.
* **Vacíos críticos:**
  * **Ausencia de flujo de Solicitud de Anticipo de Viaje → Legalización → Cierre/Reintegro:** En proyectos STC en Bolivia, Rep. Dominicana o municipios remotos, los técnicos reciben anticipos antes de viajar. El módulo actual registra gastos ya hechos, pero **no controla anticipos abiertos por trabajador**, saldo a favor/en contra por viaje, topes diarios de viáticos por país/ciudad ni bloqueo de nuevo anticipo si tiene legalizaciones vencidas.
  * **Caja Menor sin arqueo contable:** `TabPettyCash` lista gastos menores pero carece de entidad **Fondo de Caja Menor** con tope asignado, custodio responsable, recibos de caja consecutivos, arqueos periódicos firmados y reembolso automático al alcanzar umbral mínimo.
  * **Imputación fiscal débil:** Falta desglose de retenciones practicadas en caja menor/gastos (ReteFuente, ReteICA) y validación automática contra documentos equivalentes / factura electrónica DIAN.

### 3.8 Facturación, Cartera y DIAN (`BillingModule` y servicios DIAN)
* **Estado real de los submódulos DIAN:**
  * **`DianElectronicBillingGateway` (FEV / RADIAN):** Solo guarda en `localStorage`, genera CUFE con un hash aritmético simple no compatible con SHA-384 oficial de DIAN (`dianElectronicBillingGateway.ts` líneas 13-37) y fabrica eventos RADIAN `030/032/034` con `Math.random()`. **No hay envío XML UBL 2.1, firma XAdES-BES ni conexión SOAP/REST con DIAN o proveedor tecnológico.**
  * **`DianSupportDocumentManager` y `DianPayrollManager`:** Igualmente aislados en `localStorage` sin persistencia en Firestore.
  * **`DianRutParserService`:** Útil para lectura de RUT, pero los clientes/proveedores extraídos no actualizan automáticamente un maestro fiscal centralizado con alertas de actualización de RUT/cámara de comercio.
* **Cartera y Contratos (`BillingModule.tsx`):**
  * Implementa la regla de 48 horas tras acta firmada (`calculateInvoiceCountdown`), pero **no modela**: amortización automática de **anticipos recibidos** del cliente, **retenciones en garantía** (*retegarantía* del 5%–10% que se libera al finalizar estabilidad de obra), **notas crédito/débito** vinculadas a factura, ni **acuerdos de pago / gestión de cobro jurídico** con historial de llamadas y promesas de pago.
  * `actSigningMilestone` permite firmar un acta escribiendo nombre y cédula en texto plano, sin OTP/token de verificación del cliente externo ni envío por correo con sello de tiempo criptográfico.

### 3.9 Talento Humano y SST (`TalentoHumanoModule`, `CargosModule`)
* **Personal (`TalentoHumanoModule.tsx`):**
  * Calcula tarifa hora según Ley 2101 (210h/mes) y factor prestacional configurable (1.52x), y muestra semáforo básico de alturas y examen médico.
  * **Vacíos críticos:**
    * **Sin historial completo de certificaciones STC:** Solo maneja campos simples para alturas y examen médico; no soporta múltiples certificaciones independientes con PDF adjunto y fecha de vencimiento (ej. Trabajador Autorizado Alturas vs. Coordinador de Alturas, Rescate en Línea, ASNT Nivel I/II/III MRT/UT/MT/PT, Soldadura AWS D1.1, Licencia C1/C2, Brigadista, Curso LOTO/Eléctrico RETIE).
    * **Vacaciones rígidas / sin causación automática:** Permite ajustar días manualmente (`adjustingVacEmp`), pero no calcula automáticamente la causación diaria/mensual por fecha de ingreso ni bloquea traslapes de vacaciones entre personal crítico de un mismo proyecto.
    * **Nómina sin motor legal completo:** Carece de liquidación real de aportes PILA (Salud, Pensión, ARL riesgo V para alturas, Caja, SENA/ICBF), fondo de solidaridad pensional, retención en la fuente salarios (Art. 383 ET), incapacidades (EPS desde día 3 al 66.67% vs ARL 100%), liquidación definitiva de contrato y generación de colillas PDF firmables.
    * **SST reducido a encuesta básica:** `sstInspections` se limita a un checklist simple de 6 booleanos + velocidad del viento. Faltan por completo: **Matriz de Peligros GTC 45**, **Investigación de Accidentes/Incidentes (Res. 1401/2007)**, **Copasst / Comité de Convivencia**, **Plan Anual de Trabajo SG-SST (Res. 0312/2019)**, **Matriz de Exámenes Ocupacionales (profesiograma por cargo)**, y **Gestión Ambiental completa**.
* **Cargos (`CargosModule.tsx`, 3.310 líneas):** Muy rico en estructura de 8 pilares y evaluación de CVs con IA, pero desconectado de un profesiograma médico/EPP/certificaciones obligatorias que dispare alertas automáticas al contratar o promover a alguien a ese cargo.

### 3.10 Tableros de Control Gerencial (`DashboardModule`)
* Presenta cascada EBITDA y tabla de proyectos.
* **Vacíos críticos:**
  * **Bug de cálculo WBS (líneas 460, 477, 501):** Lee `(p as any).wbsTasks || []` en vez de filtrar `state.tasks`, mostrando SPI/EV distorsionados frente a `TabDashboard` del proyecto.
  * **KPIs incompletos:** No calcula **flujo de caja proyectado a 30/60/90 días** (CxC vs CxP + Nómina + Anticipos), cartera vencida por edades real desde facturas emitidas multi-moneda, backlog comercial ponderado, utilización/capacidad instalada de cuadrillas (técnicos disponibles vs asignados), ni **indicadores EAM/HSEQ** (Tasa de accidentalidad IF/IS, % cumplimiento calibraciones, disponibilidad de flota de herramientas, % personal bloqueado por HSEQ).

### 3.11 Módulos Transversales (`DocumentosModule`, `CalendarioModule`, `ActividadesModule`, `ConversacionesModule`, `UserManagementModule`, `UserProfileModule`)
* **`DocumentosModule.tsx` (3.341 líneas):** Incluye integración conceptual con Microsoft 365 / SharePoint (`m365Sync.ts`) y control de revisiones (`Rev A`, `Rev B`, `As-Built`, `Obsoleta`). **Vacío crítico:** Las carpetas personalizadas/eliminadas se guardan en `localStorage`, no existe flujo formal de **Transmittal / RFIs / Submittals** con cliente o interventoría, ni compilador automático de **Dossier de Calidad** por proyecto, ni bloqueo estricto que impida descargar/ver en campo un plano `Obsoleto`.
* **`CalendarioModule.tsx` & `ActividadesModule.tsx`:** Bien integrados con `navigateWithContext`, pero no están sincronizados bidireccionalmente con **planes de mantenimiento EAM**, vencimientos de **pólizas**, **calibraciones**, **fechas legales de dotación (30 abr / 31 ago / 20 dic)** ni **programación de paradas técnicas nocturnas de Metrocable/teleféricos**.
* **`ConversacionesModule.tsx` (5.174 líneas):** Chat interno funcional en tiempo real (`chat_messages`), con extracción de tareas vía IA, pero las decisiones técnicas aprobadas por chat no crean trazabilidad vinculante sobre órdenes de cambio, RFIs o bitácoras de obra.
* **`UserManagementModule.tsx` & `UserProfileModule.tsx`:** Como se evidenció en la sección 1.3, gestionan usuarios y permisos sin Firebase Auth real, con contraseñas en texto plano, `auditService` leyendo solo `localStorage` y una matriz RBAC guardada localmente sin efecto real en rutas o botones.

### 3.12 Backend Cloud Functions & AI Gateway (`functions/src/`)
* `functions/src/services/erpDataService.ts` (2.960 líneas) implementa un gateway bien estructurado con idempotencia, HMAC/API Key, enmascaramiento PII y backup previo a escritura para que un agente IA consulte o actúe sobre `erp_modules/*`.
* **Paradoja arquitectónica:** El backend ya tiene mejores prácticas de seguridad (`ai_audit_log`, validación Zod en `aiSchemas.ts`, backups pre-escritura) que el propio frontend de usuarios humanos! Sin embargo, al leer y escribir sobre los mismos mega-documentos `erp_modules/*`, hereda el riesgo de límite 1 MiB y concurrencia, y los endpoints de `Luciana` / chat en el frontend siguen llamando directamente a Gemini con claves expuestas en el cliente en vez de enrutar todo a través de Cloud Functions seguras.

---

## 4. Top 15 Hallazgos Críticos Priorizados ("As-Is")

1. **[CRÍTICO - SEGURIDAD] Autenticación simulada sin Firebase Auth y contraseñas en texto plano:** `users/` público en Firestore (`allow read: if true`) con campo `password` y claves por defecto quemadas en `erpStore.tsx`.
2. **[CRÍTICO - SEGURIDAD] Firestore Rules abiertas (`if true`) en colecciones core:** Cualquier actor externo con el `projectId` público (`inteckno-erp`) puede leer y sobrescribir proyectos, compras, inventario, nómina/empleados y costos.
3. **[CRÍTICO - ARQUITECTURA] Mega-documentos `erp_modules/*` con límite de 1 MiB y colisiones *Last-Write-Wins*:** Alto riesgo de pérdida silenciosa de datos al escalar o trabajar múltiples usuarios en simultáneo.
4. **[CRÍTICO - DATOS] Módulos DIAN, RBAC personalizado y Audit Logs atrapados en `localStorage`:** No son compartidos entre usuarios/dispositivos ni respaldados en la nube.
5. **[CRÍTICO - DOMINIO STC] Inexistencia total de módulo EAM/CMMS:** Sin árbol de activos STC (estaciones, pilonas, volantes, pinzas, cable lineal), órdenes de trabajo (OT), horómetros ni historial por componente.
6. **[CRÍTICO - NORMATIVA] Inexistencia total de Gestión Ambiental (ISO 14001 / RESPEL Decreto 1076):** Sin matriz ambiental, registro de aceites/grasas usadas, manifiestos ni gestores autorizados.
7. **[CRÍTICO - LABORAL/SST] Inexistencia de control de Dotación (CST Art. 230) y EPP por trabajador:** Sin tallas, actas firmadas, vida útil ni alertas de fechas legales obligatorias.
8. **[ALTO - FINANZAS] Bug de EAC y mezcla Costo/Precio en `projectFinancialEngine.ts`:** `EAC` ignora `committedCostCOP` y `EV/CPI` usa valor contractual en lugar de presupuesto de costo base.
9. **[ALTO - CALIDAD/METROLOGÍA] Falsa calibración automática en recepción de compras (`procurementOperationsService.ts`):** Marca herramientas nuevas como calibradas con certificado inventado, violando ISO 17025.
10. **[ALTO - HSEQ] Falla silenciosa de `TabHseqOffline` y bug de género en `TabCuadrilla`:** Subcolección `hseq_permits` bloqueada por `firestore.rules` y validación de incapacidades/vacaciones rota (`'aprobada'` vs `'aprobado'`).
11. **[ALTO - REPORTES] Bug de cálculo WBS en `DashboardModule.tsx`:** Pasa `(p as any).wbsTasks || []` en vez de `state.tasks`, desalineando SPI/EV gerencial frente al detalle de cada proyecto.
12. **[ALTO - LOGÍSTICA] Inventario sin saldos por bodega ni flujos de traslado:** Incapacidad de controlar stock real separado entre Bodega Central, Proyectos, Taller y Camionetas de Cuadrilla, ni *landed cost* de importaciones OEM.
13. **[ALTO - PROYECTOS/OBRA] Ausencia de APU reales, gestión de pólizas y amortización de anticipos/retegarantías:** Impide administrar contratos EPC y licitaciones públicas (SECOP) con rigor de constructora/ingeniería.
14. **[MEDIO - SEGURIDAD/IA] API Keys de Gemini invocadas directamente desde el cliente:** Riesgo de exposición y consumo no controlado de cuota frente a centralización en Cloud Functions.
15. **[MEDIO - GOBERNANZA] Semillas masivas acopladas al código y preselecciones en formularios:** `SEED_*` en `src/seed/` y formularios con valores preseleccionados (`projects[0]`, `users[0]`, `hours=8`) propensos a error humano de imputación.

---

*Fin de la Fase 2. Este diagnóstico técnico y funcional sirve como punto de partida exacto para diseñar la Arquitectura Maestra Objetivo ("To-Be") en la Fase 3.*
