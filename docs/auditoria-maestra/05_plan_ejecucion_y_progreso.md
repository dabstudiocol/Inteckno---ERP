# Plan Maestro de Ejecución y Progreso ("SSOT Tracker") — Inteckno ERP

**Fuente Única de Verdad (SSOT):**
* [01_dominio_stc_y_benchmark.md](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/docs/auditoria-maestra/01_dominio_stc_y_benchmark.md)
* [02_auditoria_as_is.md](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/docs/auditoria-maestra/02_auditoria_as_is.md)
* [03_arquitectura_maestra_to_be.md](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/docs/auditoria-maestra/03_arquitectura_maestra_to_be.md)
* [04_gap_analysis_y_roadmap.md](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/docs/auditoria-maestra/04_gap_analysis_y_roadmap.md)

**Rama de Trabajo Inicial:** `feat/plan-mejora-fase-0`  
**Línea Base Verificada (2026-11-20):**
* `npx tsc --noEmit`: `0` errores (`EXIT=0`)
* `npm run build` (`tsc -b && vite build`): exitoso (`EXIT=0`, built in 2.51s)
* `functions/` (`npm run build` / `tsc`): exitoso (`EXIT=0`)

---

## Tabla Resumen de Progreso Global

| Fase | Sprints | Estado | Progreso |
| :--- | :--- | :--- | :---: |
| **FASE 0: Cimientos, Seguridad Zero-Trust y Datos Granulares** | `0.0` – `0.5` | COMPLETADA | 6 / 6 Sprints |
| **FASE 1: Core Operativo y Financiero Conectado** | `1.1` – `1.6` | EN PROGRESO (`1.1` completado) | 1 / 6 Sprints |
| **FASE 2: Dotación/EPP, HSEQ, EAM/CMMS, Metrología y EDMS/ETO** | `2.1` – `2.6` | PENDIENTE | 0 / 6 Sprints |
| **FASE 3: Campo Offline PWA, Fiscal Real DIAN y BI Gerencial** | `3.1` – `3.4` | PENDIENTE | 0 / 4 Sprints |

---

## FASE 0: Cimientos, Seguridad Zero-Trust, Datos Granulares y Estabilización

### SPRINT 0.0 — Línea Base y Tracker Maestro *(Solo Documentación y Git)*
* [x] Verificar estado de Git y crear rama dedicada `feat/plan-mejora-fase-0` desde `master` sin perder cambios previos.
* [x] Ejecutar línea base de `npx tsc --noEmit`, `npm run build` y `functions` `npm run build` (todos `EXIT=0`).
* [x] Crear `docs/auditoria-maestra/05_plan_ejecucion_y_progreso.md` con el inventario completo de Sprints de Fases 0, 1, 2 y 3.
* **Despliegue:** NO aplica (Sprint de documentación).
* **Archivos creados/modificados:** `docs/auditoria-maestra/05_plan_ejecucion_y_progreso.md`.
* **Build:** `tsc` (`0` errores) | `vite build` (`OK`) | `functions tsc` (`OK`).

### SPRINT 0.1 — Reparación de Bugs Críticos y Limpieza Operativa Inmediata
* [x] Corregir `src/core/services/projectFinancialEngine.ts`: `EAC = Math.max(actualCostAC + committedCostCOP, plannedCostPV)` y corregir cálculo de `EV`/`CPI` usando presupuesto base de costo (BAC/PV) separado del valor contractual (precio venta).
* [x] Corregir `src/modules/dashboard/DashboardModule.tsx`: leer tareas WBS reales desde `state.tasks` filtrado por `projectId` en lugar de `(p as any).wbsTasks || []`.
* [x] Corregir `src/core/services/procurementOperationsService.ts`: eliminar la auto-generación falsa de certificados (`CAL-...` / `isCalibrated: true`); ingresar instrumentos en estado `pendiente_verificacion_metrologica` / cuarentena hasta cargar certificado real (y bloqueo metrológico en `loanEquipment`).
* [x] Corregir `src/modules/projects/components/tabs/TabCuadrilla.tsx`: unificar `'aprobada'` vs `'aprobado'` y lectura de `staffAssignments` en validación de ausencias/novedades aprobadas.
* [x] Corregir `src/modules/projects/components/tabs/TabHseqOffline.tsx`: eliminar pre-asignación `heightCertStatus: 'vigente'` y `supervisorApproved: true`; validar `heightCertExpiry` y `medicalExamExpiry` reales del trabajador y exigir aprobación explícita del coordinador.
* [x] Eliminar fallbacks quemados de TRM (`4150` / `4200`) centralizando lectura desde `trmService.ts` con indicador visual en `AppShell.tsx` y `DashboardModule.tsx` cuando se usa TRM de referencia (`isUsingFallbackTRM()`).
* [x] Corregir preselecciones por defecto en `InventoryModule.tsx`, `InventoryWriteOffModal.tsx` y `TimesheetModule.tsx` (sin `projects[0]`, `users[0]` ni `hours = 8` quemado).
* [x] Retirar `codigo-barras` como módulo aislado del menú lateral (`src/core/auth/rbac.ts`, `src/components/layout/AppShell.tsx` y `src/App.tsx`), manteniéndolo únicamente como modal transversal (`QuickBarcodeScannerModal`).
* **Archivos modificados:** `src/types/index.ts`, `src/core/services/trmService.ts`, `src/core/services/projectFinancialEngine.ts`, `src/core/services/procurementOperationsService.ts`, `src/core/storage/erpStore.tsx`, `src/core/auth/rbac.ts`, `src/App.tsx`, `src/components/layout/AppShell.tsx`, `src/modules/dashboard/DashboardModule.tsx`, `src/modules/projects/components/tabs/TabCuadrilla.tsx`, `src/modules/projects/components/tabs/TabHseqOffline.tsx`, `src/modules/inventory/InventoryModule.tsx`, `src/modules/inventory/components/InventoryWriteOffModal.tsx`, `src/modules/timesheet/TimesheetModule.tsx`, `src/modules/commercial/CrmModule.tsx`, `src/modules/international/services/costCalculatorEngine.ts`, `src/modules/international/components/InternationalCalculator.tsx`, `src/modules/international/services/opportunityScannerService.ts`, `src/modules/international/services/exchangeRateService.ts`, `src/core/services/lucianaService.ts`.
* **Build:** `tsc -p tsconfig.app.json --noEmit` (`0` errores) | `npm run build` (`OK`, 2.33s).
* **Despliegue:** `firebase deploy --only hosting:inteckno`.

### SPRINT 0.2 — Seguridad Zero-Trust: Firebase Auth Real, RBAC Centralizado y `firestore.rules`
* [x] Implementar autenticación real con Firebase Auth (`signInWithEmailAndPassword`, persistencia de sesión vía `onAuthStateChanged`, `signOut`, cambio de contraseña vía reautenticación, envío de correo de recuperación `sendPasswordResetEmail` y aprovisionamiento por instancia secundaria sin cerrar sesión admin) en `firebaseClient.ts`, `LoginView.tsx`, `UserProfileModule.tsx`, `UserManagementModule.tsx` y `erpStore.tsx`.
* [x] Eliminar contraseñas quemadas (`Bruno0129$`, `Inteckno2026*`) en `src/seed/intecknoData.ts`, `erpStore.tsx`, `UserProfileModule.tsx` y `UserManagementModule.tsx`; eliminar `switchUser()` y `login()` sin autenticación; eliminar el campo `password` de `User`, `users/` en Firestore y `syncUserToCloud()`.
* [x] Alinear la lista completa de 24 roles entre `src/core/auth/rbac.ts` y `firestore.rules` (`isValidRole`, `isValidUser`, `isValidUserRoleByEmail`, `isValidRbacPolicy`), agregando índice `user_roles_by_email/{email}` para usuarios con ID corporativo `USR-xx`.
* [x] Migrar matriz RBAC personalizable (`rbac_policies/{roleId}`) y lectura/escritura de `audit_logs` desde `localStorage` hacia Cloud Firestore con listeners en tiempo real; registrar `audit_logs` en `user_login`, `user_logout`, `password_reset`, `user_created` y cambios RBAC.
* [x] Aplicar permisos granulares RBAC reales (`none` | `read` | `write` | `admin` + principio de menor privilegio) de forma reactiva (`useRbacSync`) en `src/App.tsx`, `src/components/layout/AppShell.tsx` (filtrado dinámico de menú/hubs e indicador Solo Lectura) y acciones administrativas de `UserManagementModule.tsx`.
* [x] Endurecer `firestore.rules` bajo modelo Zero-Trust (`isAuthenticated()`, eliminación de `allow read/write: if true`, eliminación de `|| true` en `timesheets`, regla válida para `stc_projects/{projectId}/hseq_permits/{permitId}`, inmutabilidad estricta en `audit_logs` y `erp_kardex`, prohibición explícita de campo `password` en `users/*`), validado con `firebase deploy --only firestore:rules --dry-run` (`EXIT=0`).
* [x] Documentar guía operativa de bootstrap de usuarios iniciales en Firebase Auth ([GUIA_BOOTSTRAP_FIREBASE_AUTH.md](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/docs/auditoria-maestra/GUIA_BOOTSTRAP_FIREBASE_AUTH.md)).
* **Archivos creados/modificados:** `firestore.rules`, `src/types/index.ts`, `src/core/services/firebaseClient.ts`, `src/core/services/auditService.ts`, `src/core/services/firestoreSyncService.ts`, `src/core/auth/rbac.ts`, `src/seed/intecknoData.ts`, `src/core/storage/erpStore.tsx`, `src/components/auth/LoginView.tsx`, `src/modules/inteckno/UserProfileModule.tsx`, `src/modules/inteckno/UserManagementModule.tsx`, `src/App.tsx`, `src/components/layout/AppShell.tsx`, `docs/auditoria-maestra/GUIA_BOOTSTRAP_FIREBASE_AUTH.md`, `docs/auditoria-maestra/05_plan_ejecucion_y_progreso.md`.
* **Build:** `npx tsc -p tsconfig.app.json --noEmit` (`0` errores) | `npm run build` (`OK`, 1.82s) | `firebase deploy --only firestore:rules --dry-run` (`OK`).
* **Despliegue tras aprobar:** NO auto-desplegado (requiere bootstrap previo de Email/Password + usuario `sistemas@inteckno.com` en Firebase Console y ejecución sincronizada de `firebase deploy --only hosting:inteckno,firestore:rules`).

### SPRINT 0.3 — Proxy Seguro de IA en Cloud Functions
* [x] Crear endpoints autenticados con Firebase Auth JWT (`Authorization: Bearer <ID Token>`) en `functions/src/` (`/api/v1/ai/gemini/health` y `/api/v1/ai/gemini/generate`) mediante `firebaseJwtAuth.ts` y `geminiProxyRoutes.ts`, integrados en `functions/src/index.ts` con Secret Manager `GEMINI_API_KEY` y CORS `Authorization`.
* [x] Crear cliente único [`aiProxyClient.ts`](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/src/core/services/aiProxyClient.ts) (con proxy `/api/v1/ai` en `vite.config.ts`) y migrar `geminiChatService.ts`, `aiDocumentService.ts`, `aiVisionExpenseService.ts`, `aiCalendarService.ts`, `dianRutParserService.ts`, `internationalAiService.ts`, `opportunityScannerService.ts` y `lucianaService.ts` (más vistas/modales de configuración UI) para consumir el proxy de `functions/` sin API keys expuestas en el cliente ni en `localStorage`.
* [x] Implementar y verificar enmascaramiento PII (`piiMaskingService.ts`), limitación por minuto (30 req/min), cuota diaria atómica por rol en Firestore (`ai_quotas/{uid_YYYY-MM-DD}`) y trazabilidad inmutable de tokens/latencia en `ai_audit_log`.
* **Archivos creados/modificados:** `functions/src/services/piiMaskingService.ts`, `functions/src/middleware/firebaseJwtAuth.ts`, `functions/src/routes/geminiProxyRoutes.ts`, `functions/src/index.ts`, `vite.config.ts`, `src/core/services/aiProxyClient.ts`, `src/core/services/geminiChatService.ts`, `src/core/services/aiVisionExpenseService.ts`, `src/core/services/aiDocumentService.ts`, `src/core/services/aiCalendarService.ts`, `src/core/services/lucianaService.ts`, `src/modules/billing/services/dianRutParserService.ts`, `src/modules/international/services/internationalAiService.ts`, `src/modules/international/services/opportunityScannerService.ts`, `src/components/common/UniversalModuleConfigModal.tsx`, `src/modules/expenses/ExpensesConfigModal.tsx`, `src/modules/expenses/ExpensesModule.tsx`, `src/modules/inteckno/ConversacionesModule.tsx`, `src/modules/international/components/InternationalCalculator.tsx`, `src/modules/international/components/AiDataSourceInspector.tsx`, `docs/auditoria-maestra/05_plan_ejecucion_y_progreso.md`.
* **Build:** `tsc -p tsconfig.app.json --noEmit` (`0` errores) | `vite build` (`OK`, 1.78s) | `functions tsc` (`OK`, `0` errores).
* **Despliegue tras aprobar:** NO auto-desplegado (requiere configurar secreto `GEMINI_API_KEY` en Secret Manager y ejecutar `firebase deploy --only functions,hosting:inteckno`).

### SPRINT 0.4 — Desmantelamiento de Mega-Documentos `erp_modules/*` y Eliminación de `localStorage`
* [x] Diseñar e implementar capa de repositorios granulares en Firestore ([`granularRepositories.ts`](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/src/core/services/granularRepositories.ts): colecciones raíz por entidad maestra + subcolecciones `projects/{id}/deliverables`, `training_attendees` y `wbs_tasks` según `03_arquitectura_maestra_to_be.md` §9.1).
* [x] Implementar control de concurrencia optimista (`_version`, `updateGranularWithOptimisticLock`) y transacciones atómicas (`runTransaction` en `counters/{counterKey}` vía `getNextAtomicConsecutive` para `PO/OC`, `REQ/SOLPED`, `REM`, `DDR`, `DSE`, `NIE` y `atomicStockTransaction` para stock/kardex).
* [x] Unificar el doble almacenamiento de inventario (`erp_inventory/chunk_*` vs `erp_products`) hacia el modelo único `erp_products` con Kardex inmutable `erp_kardex` tanto en cliente (`firestoreSyncService.ts`) como en Cloud Functions (`functions/src/services/erpDataService.ts`).
* [x] Migrar submódulos atrapados en `localStorage` hacia Firestore: DIAN FEV/RADIAN (`dian_invoices`), Documento Soporte (`dian_support_documents`), Nómina Electrónica (`dian_payroll`), estructura de carpetas y config SharePoint/M365 de `DocumentosModule` (`document_folders`, `erp_config`), `CargosModule` (`job_positions`, `candidates`), Radar de Licitaciones (`erp_system/radar_opportunities`, `deleted_radar_opps`) y scoring (`erp_config/deal_score_settings`).
* [x] Migrar `TabDocumentosEntregables` y `TabAsistentesCapacitacion` fuera de `project.dynamicData` hacia subcolecciones sincronizadas `projects/{id}/deliverables` y `projects/{id}/training_attendees`.
* [x] Desacoplar progresivamente el monolito `erpStore.tsx` hacia slices (`src/core/storage/slices/cloudGranularSync.ts` y `persistenceCache.ts` IndexedDB-only sin `localStorage.setItem('ITK_ERP_STATE_V2')`) + propagación de `deleteGranularDoc` en borrados de entidades.
* [x] Construir utilidad idempotente de migración (`migrateLegacyMegaDocsToGranular` con respaldo preventivo automático en `erp_backups` y bandera `erp_config/granular_migration_v1`), reglas Zero-Trust (`firestore.rules`) e índices (`firestore.indexes.json`).
* **Archivos creados/modificados:** `src/core/services/granularRepositories.ts`, `src/core/storage/slices/cloudGranularSync.ts`, `src/core/storage/slices/persistenceCache.ts`, `src/core/services/firestoreSyncService.ts`, `src/core/storage/erpStore.tsx`, `src/modules/billing/services/dianElectronicBillingGateway.ts`, `src/modules/billing/components/DianRadianManager.tsx`, `src/modules/billing/services/dianSupportDocumentService.ts`, `src/modules/billing/components/DianSupportDocumentManager.tsx`, `src/modules/hr/services/dianPayrollService.ts`, `src/modules/billing/components/DianPayrollManager.tsx`, `src/modules/inteckno/DocumentosModule.tsx`, `src/modules/inteckno/CargosModule.tsx`, `src/modules/projects/components/tabs/TabDocumentosEntregables.tsx`, `src/modules/projects/components/tabs/TabAsistentesCapacitacion.tsx`, `src/modules/inteckno/ConversacionesModule.tsx`, `src/core/services/lucianaService.ts`, `src/modules/international/services/opportunityScannerService.ts`, `src/modules/international/components/GlobalOpportunityRadar.tsx`, `functions/src/services/erpDataService.ts`, `firestore.rules`, `firestore.indexes.json`, `docs/auditoria-maestra/05_plan_ejecucion_y_progreso.md`.
* **Build:** `npx tsc --noEmit` (`0` errores) | `npm run build` (`OK`, 2.29s) | `functions npm run build` (`OK`, `0` errores) | `firebase deploy --only firestore:rules --dry-run` (`OK`).
* **Despliegue tras aprobar:** NO auto-desplegado; entregar comandos (`firestore:rules`, `firestore:indexes`, `functions`, `hosting:inteckno`) y plan de ejecución de migración automática idempotente al primer arranque autenticado.

### SPRINT 0.5 — Asistente de Migración de Empresa Real, Saldos Iniciales y Retiro de `SEED_*`
* [x] Desacoplar `src/seed/intecknoData.ts` y `src/seed/officialSuppliersData.ts` del arranque productivo por defecto (`erpStore.tsx`, `RequisitionDetailModal.tsx`), moviendo `src/seed/*` a carga dinámica diferida (`loadDemoSandboxSeeds`) únicamente bajo confirmación explícita de `admin_sistemas` en Sandbox.
* [x] Implementar el **Asistente de Arranque y Saldos Iniciales** ([`openingBalancesService.ts`](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/src/core/services/openingBalancesService.ts) y [`OpeningBalancesWizardModule.tsx`](file:///C:/Users/david/OneDrive/Documents/inteckno-erp/src/modules/inteckno/OpeningBalancesWizardModule.tsx), conectado vía RBAC en `rbac.ts`, `App.tsx` y acceso rápido en `UserManagementModule.tsx`):
  * [x] Consecutivos iniciales por tipo de documento (`OC`, `SOLPED`, `REM`, `FACT`, `DDR`, `OT`, `DSE`, `NIE`) en `counters/{key}`.
  * [x] Stock físico inicial y costo promedio por SKU/bodega con asiento inmutable de apertura en `erp_kardex`.
  * [x] Costos históricos acumulados de proyectos en curso (con fecha de corte y respaldo previo automático).
  * [x] Saldos iniciales de vacaciones por colaborador a fecha de corte + última fecha de entrega de dotación legal (CST Art. 230) y EPP.
  * [x] Cartera abierta (CxC → `milestones`) y Cuentas por Pagar (CxP → `purchase_orders`) iniciales.
  * [x] Fechas previas de última calibración de instrumentos (`equipment`) con verificación real de vencimiento (cuarentena si vencido).
* **Archivos creados/modificados:** `src/types/index.ts`, `src/core/services/openingBalancesService.ts`, `src/modules/inteckno/OpeningBalancesWizardModule.tsx`, `src/core/storage/erpStore.tsx`, `src/modules/procurement/components/RequisitionDetailModal.tsx`, `src/core/auth/rbac.ts`, `src/App.tsx`, `src/modules/inteckno/UserManagementModule.tsx`, `docs/auditoria-maestra/05_plan_ejecucion_y_progreso.md`.
* **Build:** `npx tsc --noEmit` (`0` errores) | `npm run build` (`OK`, 1.55s; `intecknoData` separado en chunk lazy).
* **Despliegue:** `firebase deploy --only hosting:inteckno`.

---

## FASE 1: Core Operativo y Financiero Conectado (Cero Módulos Isla)

### SPRINT 1.1 — Gestión Formal de Contratos, Pólizas/Garantías y RUP/Consorcios
* [x] Implementar entidad maestra `Contract` (`src/types/index.ts`, `contractService.ts`, `ContractsAndRupSection.tsx` en `CrmModule.tsx`; modalidad: global, precios unitarios, administración delegada, bolsa de horas, SLA mantenimiento; anticipos, retegarantías, multas) persistida en `contracts/{contractId}` con reglas Zero-Trust en `firestore.rules`.
* [x] Implementar gestión de `ContractPolicy` (seriedad, buen manejo de anticipo, cumplimiento, salarios y prestaciones, estabilidad de obra, calidad del servicio, RCE) con alertas 60/30/15 días y enlace directo a Calendario (`calendar_events`).
* [x] Disparar alerta automática `requiere_ampliacion` sobre pólizas vigentes cada vez que se apruebe un Otrosí/Orden de Cambio en plazo o valor (`applyContractAddendumWithPolicyAlert`).
* [x] Añadir control de **Cupo RUP / K Residual de Contratación** (`erp_config/rup_profile`), Consorcios/Uniones Temporales (% participación) y bitácora de adendas/Q&A en licitaciones (`erp_config/tender_addendums_log`).
* **Archivos creados/modificados:** `src/types/index.ts`, `src/core/services/contractService.ts`, `src/modules/commercial/ContractsAndRupSection.tsx`, `src/modules/commercial/CrmModule.tsx`, `firestore.rules`, `docs/auditoria-maestra/05_plan_ejecucion_y_progreso.md`.
* **Build:** `npx tsc --noEmit` (`0` errores) | `npm run build` (`OK`, 2.92s) | `firebase deploy --only firestore:rules --dry-run` (`OK`).
* **Despliegue tras aprobar:** NO auto-desplegado (incluye nueva regla `contracts/{contractId}` en `firestore.rules`). Ejecutar `firebase deploy --only firestore:rules,hosting:inteckno`.

### SPRINT 1.2 — Motor de Presupuestación APU/AIU, Stage Gates CRM y Conexión Exportación
* [x] Construir **Motor de APU (Análisis de Precios Unitarios)**: Capítulos → Ítems → Rendimientos de mano de obra (con factor prestacional real) + materiales + equipos/herramientas + subcontratos + desperdicio + AIU.
* [x] Separar estrictamente **Costo Base Meta (`costBudgetBaseline`)** de **Precio de Venta Contractual (`contractPrice`)** al adjudicar oportunidad (`AwardOpportunityModal`), congelando versiones inmutables de cotización.
* [x] Conectar directamente `InternationalCalculator` (Incoterms 2020 + HS Code) → `OpportunityQuotation` / Solicitud de Compra OEM.
* [x] Implementar **Stage Gates** obligatorios y scoring Go/No-Go parametrizable en `CrmModule`.

### SPRINT 1.3 — Control Presupuestal en 3 Vías, Bitácora Digital de Obra, Actas y Subcontratistas
* [ ] Implementar **Control Presupuestal en 3 Vías** (`Presupuestado vs. Comprometido vs. Ejecutado`) con bloqueo de emisión de OC/Subcontrato por exceso de rubro sin Otrosí o traslado aprobado.
* [ ] Evolucionar DDR en `TabDashboard` hacia **Bitácora Digital de Obra** con fotos georreferenciadas, registro probatorio de *standby* climático/viento >40 km/h y visado/firma de interventoría.
* [ ] Implementar **Actas de Corte/Avance (`ProgressCertificate`)** por cantidades ejecutadas conectadas automáticamente a Facturación (contador 48h).
* [ ] Construir gestión de **Subcontratistas**: minutas, cortes de obra, amortización de anticipos, retegarantía y **bloqueo de pago sin planilla PILA vigente**.
* [ ] Ampliar `TabWbsGantt`: múltiples Líneas Base congeladas e histograma de carga/capacidad de recursos críticos + checklist obligatorio de cierre de proyecto.

### SPRINT 1.4 — Multi-Bodega Transaccional, Traslados, Importaciones *Landed Cost* y Compuerta QC
* [ ] Implementar entidades `Warehouse` y `StockBalance` por bodega (`Central`, `Taller`, `Proyecto/Obra`, `Móvil/Camioneta`, `Cuarentena`, `RESPEL`) y documentos formales de **Traslado entre Bodegas** (`solicitado` → `en_transito` → `recibido`).
* [ ] Implementar flujo **Check-Stock-First** en `RequisitionsModule` (reservar/trasladar stock libre antes de comprar) y mínimo de cotizaciones parametrizable en `QuoteComparisonModal`.
* [ ] Implementar seguimiento de **Importaciones OEM** (BL/AWB, aduana, aranceles, flete local) con cálculo y prorrateo automático de **Landed Cost** al costo unitario de entrada del SKU.
* [ ] Implementar **Compuerta QC / Cuarentena** en recepción (`WarehouseReceiptModal`) exigiendo certificado 3.1 / calibración antes de liberar stock, más **Evaluación Periódica de Proveedores (OTIF / Calidad)**.

### SPRINT 1.5 — Anticipos de Viaje, Cajas Menores con Arqueo, Cartera EPC y Flujo de Caja 30/60/90d
* [ ] Implementar flujo completo **Solicitud de Anticipo de Viaje → Desembolso → Legalización (OCR/foto) → Reintegro/Reembolso**, con topes por país/ciudad y bloqueo configurable por legalizaciones en mora.
* [ ] Evolucionar `TabPettyCash` hacia **Fondos de Caja Menor** con custodio, tope, consecutivos de recibos, arqueos periódicos firmados y solicitud automática de reposición.
* [ ] Ampliar `BillingModule`: amortización de anticipos recibidos, **control de Retegarantías** por contrato, Notas Crédito/Débito, retenciones fiscales por país y gestión de cobro por edades.
* [ ] Construir tablero de **Tesorería y Flujo de Caja Proyectado 30/60/90 días** (CxC + hitos por facturar vs. CxP 3-way match + OC comprometidas + nómina).

### SPRINT 1.6 — Talento Humano Operativo, Multi-Certificaciones, Cuadrillas y Nómina PILA
* [ ] Implementar **Gestor Multi-Certificación STC** por trabajador (`WorkerCertification`: Alturas Autorizado/Coordinador, Rescate, ASNT I/II/III, AWS, LOTO, Exámenes con énfasis alturas, Conducción) con PDF y alertas 60/30/15/0 días.
* [ ] Implementar **Causación Automática de Vacaciones** (1.25 días/mes desde fecha ingreso + saldo inicial migrado) y bloqueo de traslapes en aprobaciones.
* [ ] Construir **Tablero de Programación de Cuadrillas y Turnos** (incluso ventanas nocturnas STC) validando certificaciones vigentes, ausencias y cero traslapes.
* [ ] Endurecer `TimesheetModule`: tope de jornada legal, bloqueo de traslapes horarios, Maker-Checker estricto y cruce contra permiso ARO cuando aplique alturas.
* [ ] Completar motor de **Nómina Técnica**: devengados desde timesheets aprobados, aportes PILA (Salud, Pensión, ARL V, Caja/SENA/ICBF), FSP, retención Art. 383, provisiones y colillas PDF.

---

## FASE 2: Dotación/EPP, HSEQ/SGI, EAM/CMMS, Metrología y EDMS/ETO

### SPRINT 2.1 — Módulo Dedicado de Inventario y Entrega de Dotación (CST Art. 230) y EPP
* [ ] Crear perfiles de tallaje por trabajador (`WorkerSizingProfile`) y cálculo automático de elegibilidad para Dotación Legal ($\le 2\text{ SMMLV}$ y antigüedad $> 3$ meses).
* [ ] Implementar catálogo separado **Dotación Legal vs. EPP** con matrices sugeridas por cargo/riesgo (`CargosModule`) y vida útil por elemento.
* [ ] Implementar actas digitales firmadas de entrega, reposición y devolución (`PpeDeliveryAct`), con serial obligatorio en equipos contra caídas y control de stock en bodega.
* [ ] Activar alertas automáticas 30 días antes del **30 de abril, 31 de agosto y 20 de diciembre** (Dotación), alertas de vencimiento de vida útil EPP, **baja/destrucción obligatoria de arnés tras detención de caída** y **Paz y Salvo de almacén** al retiro del empleado.

### SPRINT 2.2 — Gestión Ambiental SGI (ISO 14001 / Decreto 1076 de 2015 — RESPEL)
* [ ] Implementar **Matriz de Aspectos e Impactos Ambientales** por proyecto/frente de obra.
* [ ] Implementar módulo completo **RESPEL** (grasas sintéticas/grafitadas de cable, aceites de reductores, solventes, estopas y EPP contaminados): corrientes Y/A, peso, acopio temporal rotulado, hojas FDS, alerta de tiempo máximo de almacenamiento.
* [ ] Implementar maestro de **Gestores Ambientales Autorizados** con validación bloqueante de licencia ambiental vigente, carga de **manifiestos de transporte y certificados de disposición final**.
* [ ] Implementar registro de **Consumos Ambientales** (combustible, agua, energía, huella de carbono) e **Incidentes/Derrames Ambientales**.

### SPRINT 2.3 — SG-SST Integral (Res. 4272/2021, GTC 45, Res. 1401, Res. 0312) y Calidad ISO 9001
* [ ] Evolucionar permisos ARO a **Permisos de Trabajo de Alto Riesgo** completos (Alturas >2m, Rescate en Línea, LOTO energía cero, Espacios Confinados, Caliente, Izaje crítico) con ATS/ART digital e inspección preoperacional serializada de equipos contra caídas y anemómetro (<40 km/h).
* [ ] Activar **Hard Gate HSEQ**: bloqueo automático al asignar personal o abrir permiso si alturas, examen médico o PILA están vencidos, o si falta Coordinador de Alturas distinto al ejecutor.
* [ ] Implementar **Matriz de Peligros GTC 45**, **Investigación de Incidentes/Accidentes (Res. 1401)** con causas raíz e índices IF/IS, y tablero de cumplimiento **Estándares Mínimos Res. 0312/2019**.
* [ ] Implementar módulo de **Calidad ISO 9001**: **No Conformidades (NC)**, flujo **CAPA** con verificación de eficacia, auditorías internas y **Punch List** de comisionamiento (`A_bloquea_entrega` vs `B`).

### SPRINT 2.4 — EAM / CMMS Especializado STC (Árbol de Activos, Cables Lineales y OTs)
* [ ] Implementar **Taxonomía Jerárquica de Activos STC** (Cliente → Sistema/Línea → Estaciones Motriz/Retorno → Accionamiento/Volante/Reductor/Frenos → Pilonas/Balancines → Vehículos/Pinzas serializadas).
* [ ] Implementar **Motor de Activos Lineales (LAM) para Cables (EN 12927)**: ficha técnica de bobina/instalación, progresivas/tramos entre pilonas, historial de recortes y empalmes, hilos rotos y hallazgos LMA/LF de ensayos MRT.
* [ ] Implementar **Planes de Mantenimiento Preventivo/Predictivo (EN 1709)** disparados por calendario, **horómetros/contadores** o condición NDT.
* [ ] Implementar ciclo completo de **Órdenes de Trabajo (OT)** (preventiva, correctiva, modificativa, NDT, emergencia STC <12h) con consumo de repuestos, horas hombre, herramientas usadas, fallas ISO 14224 y cálculo automático de **MTBF, MTTR y Disponibilidad %**.

### SPRINT 2.5 — Metrología y Calibración ISO 9001 (7.1.5) & ISO/IEC 17025
* [ ] Construir maestro unificado de **Instrumentos Metrológicos** (`MetrologicalInstrument`) con rango, tolerancia, laboratorio acreditado (ONAC/ILAC), certificado PDF y registros **As-Found / As-Left** + incertidumbre.
* [ ] Activar **Bloqueo Metrológico Automático**: impedir despacho en almacén y selección en checklists de OT si el instrumento está vencido, en calibración o fuera de tolerancia.
* [ ] Implementar **Análisis Retrospectivo de Impacto (Cláusula 7.1.5.2)**: cuando un instrumento regrese `fuera_tolerancia`, listar automáticamente todas las OTs e informes firmados con ese serial desde la calibración previa y abrir NC automática.

### SPRINT 2.6 — EDMS de Ingeniería, Manufactura ETO/Homologación y Formación Técnica
* [ ] Evolucionar `DocumentosModule` a **EDMS de Ingeniería**: control estricto de revisiones (`Rev A` → `AFC` → `As-Built` → `Obsoleto`), **bloqueo y marca de agua roja de planos obsoletos en campo**.
* [ ] Implementar flujos de **RFIs (Solicitudes de Información)**, **Submittals / Transmittals** con acuse de recibo y maestro de **Certificados de Calidad/Colada (EN 10204 3.1/3.2)**.
* [ ] Implementar **Compilador Automático de Dossier de Calidad** por proyecto/OT (índice + paquete de entregables, certificados 3.1, reportes NDT, protocolos de torque y calibraciones).
* [ ] Implementar submódulo **Manufactura ETO & Homologación de Repuestos** (BOM de herramienta especial, órdenes de fabricación/maquila, pruebas FAT, dossier de equivalencia OEM) y ampliar **Formación Técnica** con certificados PDF y QR verificable.

---

## FASE 3: Campo Offline PWA, Integración Fiscal Real y BI Gerencial

### SPRINT 3.1 — PWA Offline-First Completa para Pilonas y Montaña
* [ ] Configurar Service Worker PWA + caché inteligente de planos `AFC` y catálogos esenciales para trabajo sin señal en pilonas/zonas remotas.
* [ ] Extender cola Outbox en IndexedDB a: **Órdenes de Trabajo (OT)**, **Permisos ARO/ATS**, **Bitácora Diaria de Obra**, **Remisiones QR** y fotos comprimidas, con sincronización ordenada y resolución de conflictos al reconectar.

### SPRINT 3.2 — Integración Fiscal Real en Backend (DIAN UBL 2.1 / RADIAN / SIN / DGII)
* [ ] Reemplazar simulación `localStorage` y hashing simple por adaptadores backend en `functions/` hacia Proveedor Tecnológico autorizado DIAN (Factura Electrónica UBL 2.1 con CUFE SHA-384, eventos RADIAN 030/032/034, Documento Soporte y Nómina Electrónica).
* [ ] Habilitar validaciones tributarias estructuradas para sucursales en **Bolivia (SIN)** y **República Dominicana (DGII)** con trazabilidad XML/PDF en Cloud Storage.

### SPRINT 3.3 — Tableros BI Gerenciales Multidimensionales y Alertas Predictivas
* [ ] Construir cuadros de mando ejecutivos segmentados por dirección: **Finanzas/EBITDA/Cashflow**, **Operaciones/EVM/Capacidad**, **EAM/Confiabilidad STC (MTBF/MTTR/Disponibilidad)** y **HSEQ/Ambiental/Talento (IF/IS, Res. 0312, RESPEL, EPP)**.
* [ ] Implementar alertas gerenciales inteligentes vía proxy Cloud Functions IA (riesgo de sobrecosto temprano, cuellos de botella de personal certificado, riesgo de liquidez).

### SPRINT 3.4 — Expansión Futura (Telemetría IoT/PLC & Conector Contable Externo)
* [ ] Evaluar e implementar conectores de ingesta de horómetros/ciclos desde SCADA/PLC hacia EAM en contratos de operación/mantenimiento SLA.
* [ ] Evaluar e implementar exportación/API estructurada de pólizas y comprobantes contables NIIF hacia software contable externo si la revisoría fiscal lo requiere.

---

## Registro Cronológico de Ejecución
* **2026-11-20 — Sprint 0.0 completado:** Rama `feat/plan-mejora-fase-0` creada desde `master`; línea base `tsc --noEmit` (`0` errores), `vite build` (`OK`) y `functions tsc` (`OK`) verificados; tracker maestro `05_plan_ejecucion_y_progreso.md` creado.
* **2026-11-20 — Sprint 0.1 completado:** Corregidos bugs críticos de EVM/EAC/CPI, lectura WBS en Dashboard, cuarentena metrológica en recepción/préstamo, validación de ausencias en `TabCuadrilla`, compuerta HSEQ real en `TabHseqOffline`, centralización TRM con alerta de referencia, limpieza de preselecciones en Inventario/Timesheets y retiro de `codigo-barras` como módulo aislado; `tsc` (`0` errores) y `vite build` (`OK`, 2.33s) verificados.
* **2026-11-20 — Sprint 0.2 completado:** Implementada autenticación real Firebase Auth + eliminación de contraseñas quemadas + `firestore.rules` Zero-Trust + RBAC/Audit en Firestore; desplegado en vivo (`hosting:inteckno` y `firestore:rules`).
* **2026-11-20 — Sprint 0.3 completado:** Implementado Proxy Seguro de IA en Cloud Functions (`aiApi`) con verificación JWT Firebase Auth, enmascaramiento PII, cuotas diarias `ai_quotas`, `ai_audit_log` y secreto `GEMINI_API_KEY` en Secret Manager; desplegado en vivo (`functions` y `hosting:inteckno`).
* **2026-11-20 — Sprint 0.4 completado:** Desmantelamiento de mega-documentos `erp_modules/*` hacia repositorios granulares (`granularRepositories.ts`) y slices (`cloudGranularSync.ts`, `persistenceCache.ts`), concurrencia optimista `_version`, consecutivos atómicos `runTransaction` (`counters/{key}`), unificación de inventario a `erp_products`, migración de DIAN/Documentos/Cargos/Tabs dinámicos/Radar fuera de `localStorage`, reglas Zero-Trust para colecciones granulares e índices actualizados; `tsc` (`0`), `vite build` (2.29s), `functions` (`0`) y `firestore:rules --dry-run` aprobados.
* **2026-11-20 — Sprint 0.5 completado (Cierre de Fase 0):** Desacoplo completo de `src/seed/*` del bundle de arranque (chunk diferido bajo demanda `loadDemoSandboxSeeds`) y construcción del Asistente de Arranque & Saldos Iniciales (`OpeningBalancesWizardModule.tsx` + `openingBalancesService.ts`) para consecutivos, inventario inicial/Kardex, costos históricos en proyectos, vacaciones y última dotación/EPP, cartera CxC/CxP y calibraciones metrológicas; `tsc` (`0`) y `vite build` (1.55s) aprobados.
* **2026-11-20 — Sprint 1.1 completado:** Implementada gestión formal de Contratos, Pólizas (alertas 60/30/15d y Calendario), Otrosíes con disparo automático `requiere_ampliacion`, Consorcios/UT, Cupo RUP / K Residual y bitácora de Adendas/Q&A en `CrmModule` + reglas `contracts/{contractId}` en `firestore.rules`; `tsc` (`0`), `vite build` (2.92s) y `firestore:rules --dry-run` aprobados.
