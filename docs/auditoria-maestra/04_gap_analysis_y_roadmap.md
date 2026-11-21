# FASE 4: Matriz de Brechas (Gap Analysis) y Hoja de Ruta (Roadmap)

**Proyecto:** Auditoría Exhaustiva y Arquitectura Maestra Objetivo ("To-Be") — Inteckno ERP  
**Fecha:** Noviembre 2026  
**Documento Final de Cierre Ejecutivo (Fase 4 de 4)**  

---

## 1. Matriz Comparativa Completa de Brechas (As-Is vs. To-Be)

Leyenda de clasificación:
* **`[EXISTE Y SÓLIDO]`**: Funcionalidad implementada, conectada y alineada con el negocio STC; requiere ajustes menores o mantenimiento.
* **`[EXISTE PERO INCOMPLETO / DESCONECTADO]`**: Existe pantalla o lógica parcial, pero presenta vacíos operativos/contables, bugs, almacenamiento en `localStorage`, ausencia de validaciones duras o desconexión de otros módulos.
* **`[CRÍTICO FALTANTE]`**: Capacidad indispensable para operar una empresa de ingeniería STC cumpliendo la ley y estándares de clase mundial que **no existe** actualmente.
* **`[EXPANSIÓN FUTURA]`**: Capacidad de alto valor estratégico que conviene abordar después de estabilizar el núcleo operativo, financiero y normativo.

### 1.1 Núcleo Transversal, Seguridad, Datos e Integraciones

| Capacidad / Submódulo | Estado | Diagnóstico As-Is | Qué Falta Exactamente para Alcanzar Estándar To-Be |
| :--- | :--- | :--- | :--- |
| **Autenticación y Gestión de Sesión** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Login simulado en memoria (`erpStore.authenticate`) sin Firebase Auth; contraseñas en texto plano en `users/` y claves quemadas en bundle (`Bruno0129$`, `Inteckno2026*`); `switchUser()` sin contraseña. | Implementar **Firebase Auth real** (email/password + M365 Entra ID opcional), eliminar contraseñas de `users/` y del código fuente, usar JWT + Custom Claims y bloqueo por inactividad. |
| **Seguridad Firestore Rules y RBAC** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `firestore.rules` abiertas (`if true`) en colecciones core; 9 roles de `rbac.ts` omitidos en `isValidUser`; matriz RBAC guardada en `localStorage` e ignorada por `App.tsx`. | Cerrar `firestore.rules` bajo modelo **Zero-Trust** (`request.auth != null`), unificar catálogo de roles, persistir políticas RBAC en Firestore (`rbac_policies`) y aplicar permisos granulares por módulo/acción/alcance. |
| **Modelo de Persistencia y Sincronización Cloud** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | 6 mega-documentos en `erp_modules/*` con límite de 1 MiB y colisiones *Last-Write-Wins*; inventario duplicado entre chunks (`erp_inventory`) y docs (`erp_products`); módulos DIAN en `localStorage`. | Migrar a **colecciones granulares por entidad y subcolecciones por proyecto/activo**, implementar concurrencia optimista (`_version`), transacciones atómicas para stock/consecutivos y eliminar persistencia exclusiva en `localStorage`. |
| **Motor de Reglas de Negocio (`BusinessRulesEngine`)** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Reglas base claras (umbral USD 2.000, 48h factura, homologación, HSEQ), pero umbrales quemados y algunas compuertas evadibles desde UI. | Convertir reglas y umbrales en **Workflow Engine parametrizable** desde Administración, ejecutado también en servidor/Cloud Functions y conectado a delegación por ausencia. |
| **Auditoría Inmutable (Audit Trail)** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `auditService.ts` escribe en `audit_logs` pero `getAuditLogs()` solo lee `localStorage` y semillas; solo `UserManagementModule` lo invoca. | Capturar eventos de auditoría en toda mutación financiera, contractual, HSEQ, inventario y nómina con timestamp servidor, diff `antes/después` y consulta directa paginada desde Firestore. |
| **Respaldos Automáticos (`DataGuardian`)** | `[EXISTE Y SÓLIDO]` | `backupService.ts` guarda instantáneas en `erp_backups` e IndexedDB, y `functions` ejecuta backup pre-escritura. | Acotar tamaño de backups por colección granular (evitar límite 1 MiB) y agregar herramienta administrativa de restauración selectiva por entidad. |
| **Migración de Empresa y Saldos Iniciales** | `[CRÍTICO FALTANTE]` | Semillas estáticas (`SEED_*`) mezcladas al arranque; sin asistente para cargar consecutivos, saldos de vacaciones, cartera/CxP o costos históricos de obra. | Construir **Asistente de Arranque y Saldos Iniciales** (consecutivos semilla, stock inicial con costo promedio, saldos de vacaciones con fecha de corte, costos históricos de proyectos en curso, CxC/CxP abiertas) y retirar `SEED_*` del bundle productivo. |
| **Proxy Seguro de IA (Gemini / LUC-IA-NA)** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Existe `functions` `aiApi` seguro, pero frontend sigue llamando directo a `generativelanguage.googleapis.com` con `apiKey` expuesta en cliente. | Enrutar el 100% de llamadas de IA (chat, visión facturas, lectura RUT/pliegos) a través de Cloud Functions autenticadas con JWT del usuario. |
| **Motor de Impuestos Multi-País y TRM** | `[EXISTE Y SÓLIDO]` | `taxService.ts` resuelve IVA/ITBMS/ITBIS por país (`OFFICIAL_COUNTRIES`), y `trmService.ts` gestiona TRM. | Conectar actualización automática diaria de TRM oficial (BanRep / API cambiaria) y eliminar fallbacks quemados (`4150` / `4200`) en motores de cálculo. |
| **Estrategia Móvil / Offline-First de Campo** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | IndexedDB activo y `hseqOfflineService.ts` diseñado para offline, pero la sincronización a `stc_projects/{id}/hseq_permits` falla por `firestore.rules`; sin Service Worker PWA completo. | Habilitar Service Worker PWA para caché de planos `AFC` y formularios de campo, reparar reglas/ruta de sincronización HSEQ y extender cola Outbox a OTs, Bitácora de Obra y Remisiones. |
| **Escáner Óptico QR / Códigos de Barras** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Existe `QuickBarcodeScannerModal.tsx` funcional, pero `codigo-barras` sigue duplicado como submódulo aislado en la barra lateral (`SYSTEM_HUBS`). | Retirar `codigo-barras` de la navegación principal e integrarlo como modal transversal en bodega, despacho/retorno de herramientas, activos STC y entrega de EPP. |

### 1.2 Comercial, Licitaciones, Proyectos STC y Control Documental

| Capacidad / Submódulo | Estado | Diagnóstico As-Is | Qué Falta Exactamente para Alcanzar Estándar To-Be |
| :--- | :--- | :--- | :--- |
| **CRM Pipeline y Contactos** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Pipeline Kanban, actividades, stakeholders, análisis básico de pliego y traslado a proyecto (`AwardOpportunityModal`). | Añadir **stage gates obligatorios**, scoring Go/No-Go parametrizable, **control de cupo RUP / capacidad K**, gestión de **Consorcios/UT** y versionado inmutable de cotizaciones enviadas. |
| **Radar de Licitaciones & Calculadora Exportación** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Consulta pública SECOP II (`datos.gov.co`) + catálogo estático fallback; calculadora Incoterms 2020 sólida (`costCalculatorEngine.ts`). | Conectar resultado de Calculadora directamente a `OpportunityQuotation` y a compras OEM; añadir partidas arancelarias (HS Code), adendas de licitación y monitoreo de portales Bolivia/RD. |
| **Presupuestación por APU y AIU** | `[CRÍTICO FALTANTE]` | `TabCostosPresupuesto` maneja Consolidado de Oferta por rubros macro y `SUGGESTED_RUBROS` con porcentajes fijos en adjudicación; no calcula APUs reales. | Construir **Motor de APU** (capítulos → ítems → rendimientos de cuadrilla × equipo × material × desperdicio + AIU), congelando línea base de costo separada de precio contractual. |
| **Gestión Formal de Contratos y Pólizas** | `[CRÍTICO FALTANTE]` | No existe entidad `Contract` ni control de pólizas/garantías; solo datos básicos dentro de `Project`. | Implementar maestro de **Contratos**, modalidades (global/precios unitarios/SLA), matriz de **Pólizas** con alertas de vencimiento y auto-alerta de ampliación cuando se apruebe un Otrosí. |
| **Proyectos STC, Esquemas Dinámicos y WBS/Gantt** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `ProjectDynamicForm` y `TabWbsGantt` avanzados (dependencias, ruta crítica), pero sin líneas base múltiples ni histograma de capacidad; bug en `DashboardModule` leyendo `p.wbsTasks`. | Corregir consulta de tareas en `DashboardModule`, agregar múltiples Líneas Base congeladas, nivelación de recursos críticos (empalmadores/MRT) y checklist obligatorio de cierre de proyecto. |
| **Motor Financiero EVM y Control en 3 Vías** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `TabCostosPresupuesto` y `projectFinancialEngine.ts` existen, pero **EAC omite `committedCostCOP`**, **CPI mezcla precio contractual vs. costo real** y no hay bloqueo presupuestal antes de comprar. | Corregir fórmula `EAC = max(AC + Comprometido, PV)`, calcular EV sobre base costo (BAC), e implementar **bloqueo presupuestal en 3 vías** (`Presupuestado vs. Comprometido vs. Ejecutado`). |
| **Bitácora Digital de Obra (DDR) y Actas de Avance** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `TabDashboard` tiene DDR básico (clima/cuadrilla/estado), pero sin firma de interventoría, fotos georreferenciadas, horas de *standby* ni cortes de cantidades de obra. | Evolucionar a **Libro de Obra Digital** con evidencia fotográfica, registro de *standby* climático/cliente, firma bilateral y generación automática de **Actas de Corte/Avance**. |
| **Subcontratistas de Obra** | `[CRÍTICO FALTANTE]` | Solo existe un campo categoría `subcontratos` en costos/PO; sin contratos de obra, cortes de avance, retegarantías ni control PILA. | Crear gestión de **Subcontratos**: minutas, cortes de obra, amortización de anticipos, retenciones en garantía y **bloqueo de pago sin planilla PILA vigente**. |
| **Manufactura ETO (Herramientas) y Homologación Repuestos** | `[CRÍTICO FALTANTE]` | Líneas core del portafolio Inteckno sin flujo operativo (sin BOM de fabricación, rutas de taller/maquila ni dossier de homologación OEM). | Implementar módulo ligero **ETO / Taller y Homologación**: órdenes de fabricación/maquila vinculadas a proyecto, ensayos FAT, y dossier técnico de equivalencia OEM. |
| **Formación Técnica a Clientes** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `TabAsistentesCapacitacion` guarda lista básica en `project.dynamicData`. | Mover a entidad propia, añadir control de asistencia/evaluaciones teórico-prácticas, emisión automática de certificados PDF con código QR verificable y vencimientos. |
| **Control Documental de Ingeniería (EDMS)** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `DocumentosModule` y `TabDocumentosEntregables` gestionan archivos y revisiones, pero carpetas personalizadas viven en `localStorage`, sincronía unidireccional y sin bloqueo real en campo de planos obsoletos. | Implementar EDMS con estados estrictos (`AFC` vs. `Obsoleto` bloqueado), flujos de **RFIs / Submittals / Transmittals**, certificados de colada EN 10204 3.1 y **compilador automático de Dossier de Calidad**. |

### 1.3 Activos, Mantenimiento EAM/CMMS, Supply Chain y Dotación/EPP

| Capacidad / Submódulo | Estado | Diagnóstico As-Is | Qué Falta Exactamente para Alcanzar Estándar To-Be |
| :--- | :--- | :--- | :--- |
| **Taxonomía STC y Activos Lineales (Cables)** | `[CRÍTICO FALTANTE]` | No existe árbol jerárquico de sistemas STC ni seguimiento lineal de cables instalados (solo inventario de bobinas/retazos en bodega). | Crear maestro de **Activos STC** (Sistema → Estación → Subsistema → Pilona/Pinza) y **Motor Lineal de Cables (LAM)** con progresivas, historial de recortes, empalmes y ensayos MRT (EN 12927). |
| **Planes Preventivos y Órdenes de Trabajo (OT)** | `[CRÍTICO FALTANTE]` | No existen planes por horómetro/calendario ni Órdenes de Trabajo de mantenimiento (a pesar de figurar llaves vacías en `functions`). | Implementar **CMMS completo**: planes preventivos/predictivos (EN 1709), triggers por horómetros/ciclos, OTs de campo con checklists/consumos/horas, paradas y KPIs **MTBF / MTTR / Disponibilidad**. |
| **Metrología y Calibración (ISO 9001 7.1.5 / 17025)** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `remissionOperationsService` bloquea despacho si herramienta vencida, pero `procurementOperationsService` inventa certificados al recibir OC y `TabSuministrosQC` es una lista aislada. | Eliminar auto-certificación falsa; exigir carga de certificado ONAC/ILAC real antes de liberar de cuarentena, registrar valores **As-Found / As-Left** y crear **análisis de impacto retroactivo** en OTs previas si un equipo falla calibración. |
| **Compras (SOLPED → RFQ → OC → Recepción)** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Flujo sólido con homologación de proveedor y aprobación GM > USD 2.000; comparativo y recepciones parciales existentes. | Añadir validación **Check-Stock-First** antes de comprar, mínimo de cotizaciones configurable, **bloqueo presupuestal**, **compuerta QC/Cuarentena** en recepción y evaluación periódica objetiva (OTIF/Calidad) de proveedores. |
| **Gestión de Importaciones OEM y *Landed Cost*** | `[CRÍTICO FALTANTE]` | Solo calculadora comercial de exportación (`InternationalCalculator`), pero sin seguimiento de importaciones de compra ni nacionalización. | Modelar tracking de importación (FOB/CIF → Aduana/DIAN → Bodega) y **prorrateo real de fletes, aranceles y gastos aduaneros (*Landed Cost*)** al costo unitario del inventario. |
| **Inventario Técnico y Multi-Bodega** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `InventorySchema.ts` modela cables dimensionales, kits END, lotes químicos FEFO, bajas con aprobación y Kardex inmutable; pero stock es un solo número plano sin traslados reales entre bodegas. | Implementar **saldos por bodega (`StockBalance`)**, documentos formales de **Traslado entre Bodegas** (Central ↔ Obra ↔ Camionetas de Cuadrilla) y corregir preselecciones por defecto en formularios de despacho/baja. |
| **Inventario y Entrega de Dotación (CST Art. 230) y EPP** | `[CRÍTICO FALTANTE]` | Inexistente en el sistema actual; no hay perfiles de talla, control de entregas legales ni actas por trabajador. | Construir **módulo dedicado de Dotación y EPP** con separación legal estricta, perfiles por cargo/talla, calendario legal (30 abr/31 ago/20 dic), vida útil, **retiro obligatorio de arnés post-caída**, actas firmadas y paz y salvo al retiro. |

### 1.4 HSEQ, Talento Humano, Finanzas y Tableros BI

| Capacidad / Submódulo | Estado | Diagnóstico As-Is | Qué Falta Exactamente para Alcanzar Estándar To-Be |
| :--- | :--- | :--- | :--- |
| **Gestión Ambiental (ISO 14001 / RESPEL Decreto 1076)** | `[CRÍTICO FALTANTE]` | Ausencia total de módulo ambiental, matriz de aspectos/impactos, control de grasas/aceites usados y manifiestos. | Implementar **Gestión Ambiental SGI**: matriz de aspectos/impactos, trazabilidad completa de **RESPEL** (corrientes Y/A, acopio, licencias de gestores vigentes, manifiestos PDF), consumos de obra e incidentes ambientales. |
| **SG-SST y Permisos de Alto Riesgo (Res. 4272/2021)** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `TabHseqOffline` captura ARO básico (falla al sincronizar a Firestore y preasigna `vigente`/`approved: true`); `TalentoHumanoModule` tiene checklist simple de 6 puntos. | Reparar sincronización offline, **eliminar pre-aprobaciones por defecto**, exigir ATS/ART completo, validar automáticamente certificaciones/médico/PILA de toda la cuadrilla, e incluir **Matriz GTC 45, Investigación de Accidentes (Res. 1401) y Plan Anual Res. 0312**. |
| **Calidad (NC, CAPA, Auditorías, Punch List)** | `[CRÍTICO FALTANTE]` | No existe gestión de No Conformidades, acciones correctivas/preventivas ni *Punch List* de comisionamiento. | Construir módulo de **Calidad ISO 9001**: registro de NC (obra, compras, metrología, cliente), flujo CAPA con causa raíz y verificación de eficacia, y *Punch List* bloqueante para entrega. |
| **Talento Humano, Certificaciones y Programación Cuadrillas** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Expediente básico, cálculo Ley 2101 (210h), `CargosModule` robusto en perfiles IA; pero certificaciones limitadas, vacaciones sin causación automática y bug de género en `TabCuadrilla`. | Crear **Gestor Multi-Certificación STC** (Alturas, Rescate, ASNT I/II/III, AWS, LOTO, Exámenes) con alertas 60/30/15d, corregir bug de ausencias, tablero de programación de cuadrillas sin traslapes ni bloqueos HSEQ, y causación + saldo inicial de vacaciones. |
| **Timesheets y Nómina Técnica** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `TimesheetModule` calcula recargos colombianos; nómina muestra cálculo básico pero sin PILA/retenciones ni persistencia cloud en `dian_payroll`. | Validar tope de jornada legal, evitar auto-aprobación real, cruzar contra permiso ARO del día, completar motor PILA/provisiones/retención Art. 383 y generar colillas PDF. |
| **Gastos, Viáticos, Anticipos y Caja Menor** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Legalización fotográfica con OCR IA y pestaña básica de Caja Menor. | Implementar flujo completo **Solicitud de Anticipo de Viaje → Legalización → Reintegro/Reembolso** con bloqueo por mora, topes por país/ciudad y **Fondos de Caja Menor** con recibos consecutivos y arqueo firmado. |
| **Facturación, Cartera EPC y Cumplimiento DIAN/Local** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | Regla 48h implementada en `BillingModule`; submódulos DIAN/RADIAN/DocSoporte atrapados en `localStorage` con CUDEs simulados (`Math.random()`). | Persistir en Firestore, integrar **API real de Proveedor Tecnológico DIAN** (UBL 2.1 + SHA-384 + RADIAN) y soporte SIN/DGII, añadir **amortización de anticipos, retegarantías, notas crédito** y cobro por edades. |
| **Tesorería, Flujo de Caja y Tableros BI** | `[EXISTE PERO INCOMPLETO / DESCONECTADO]` | `DashboardModule` muestra EBITDA y tabla de proyectos (con bug de lectura de tareas WBS); sin flujo de caja proyectado ni KPIs EAM/HSEQ. | Corregir fuente de tareas WBS y fórmulas EAC/CPI, construir **Flujo de Caja Proyectado 30/60/90 días**, cuentas por pagar programadas y cuadros de mando segmentados (Finanzas, Operaciones, EAM, HSEQ). |
| **Telemetría IoT / Horómetros Automáticos & Integración Contable ERP Externo** | `[EXPANSIÓN FUTURA]` | Sin conectores IoT a PLC de estaciones motrices ni interfaz contable automatizada hacia software contable externo (si aplica). | Ingesta de horómetros/ciclos desde SCADA/PLC hacia EAM para disparar OTs predictivas y exportación/API bidireccional de pólizas contables NIIF. |

---

## 2. Arquitectura de Conexiones (Mapa Integrado "To-Be")

### 2.1 Flujo Maestro End-to-End de Datos (Eliminación Total de Islas)

```mermaid
flowchart LR
  subgraph COM["1. Comercial y Contratos"]
    RAD["Radar Licitaciones (SECOP II / Global)"] --> CRM["CRM Go/No-Go y RUP"]
    CRM --> APU["Presupuesto APU y Export Incoterms"]
    APU --> CONT["Contrato, Pólizas y Otrosíes"]
  end

  subgraph ING["2. Proyectos, ETO y EDMS"]
    CONT --> PRJ["Proyecto STC / EDT y Línea Base"]
    CONT --> ETO["Manufactura ETO / Homologación"]
    PRJ --> EDMS["EDMS Planos AFC, RFIs y Colada 3.1"]
    PRJ --> BIT["Bitácora Obra y Actas de Avance"]
  end

  subgraph SUP["3. Supply Chain y Bodegas"]
    PRJ --> SOL["SOLPED (Check-Stock-First)"]
    EAM_OT --> SOL
    SOL --> PO["OC Nacional / Importación Landed Cost"]
    PO --> QC["Recepción Cuarentena y Compuerta QC"]
    QC --> BOD["Multi-Bodega (Central / Obra / Móvil)"]
    BOD --> EPP["Dotación CST y EPP por Trabajador"]
  end

  subgraph CAM["4. EAM, Talento y HSEQ"]
    CONT --> AST["Activos STC y Cable Lineal EN 12927"]
    AST --> EAM_OT["Órdenes de Trabajo y Planes PM/NDT"]
    TH["Expediente, Certificaciones y Cuadrillas"] --> HSEQ["HSEQ Permisos Alturas/LOTO y RESPEL"]
    MET["Metrología ISO 17025 (Calibración)"] --> EAM_OT
    BOD --> EAM_OT
    HSEQ --> EAM_OT
    EAM_OT --> TS["Timesheets y Viáticos / Anticipos"]
  end

  subgraph FIN["5. Finanzas, Fiscal y BI"]
    PO --> LED["Libro Presupuestal 3 Vías (PV/Comp/AC)"]
    BOD --> LED
    TS --> LED
    TS --> NOM["Nómina Técnica / PILA / DIAN"]
    BIT --> FAC["Facturación 48h, Anticipos y Retegarantía"]
    EAM_OT --> FAC
    PO --> CXP["CxP 3-Way Match y RADIAN"]
    FAC --> BI["Tesorería, Flujo Caja y BI Gerencial"]
    CXP --> BI
    LED --> BI
    NOM --> BI
  end
```

### 2.2 Arquitectura Técnica de Seguridad, Persistencia Granular y Compuertas Duras

```mermaid
flowchart TD
  USR["Usuario Oficina / Técnico Campo (PWA Offline)"] --> AUTH["Firebase Auth Real (JWT + Custom Claims)"]
  AUTH --> RBAC["Matriz RBAC Central (UI + Rutas + Rules)"]
  RBAC --> GW["Cloud Functions API (IA Proxy / DIAN / Aprobaciones / Triggers)"]
  RBAC --> FS["Cloud Firestore (Colecciones Granulares y Subcolecciones)"]

  USR --> IDB["IndexedDB Outbox Offline (Aro / OT / Bitácora / Fotos)"]
  IDB -->|"Sync Automática al Reconectar"| FS

  subgraph GATES["Compuertas Duras Bloqueantes (Hard Gates)"]
    G1["Gate HSEQ: Alturas / Médico / PILA Vigente"]
    G2["Gate Metrología: Calibración Vigente ISO 17025"]
    G3["Gate Ingeniería: Solo Planos AFC (Obsoletos Bloqueados)"]
    G4["Gate Finanzas: Disponibilidad Presupuestal 3 Vías"]
    G5["Gate Calidad: Cuarentena / Cert. 3.1 / Punch List"]
  end

  FS --- GATES
  GW --> AUD["audit_logs Inmutable + Backups Selectivos"]
```

---

## 3. Roadmap de Implementación Priorizado (Para Presentación a Gerencia)

El plan se estructura en **4 fases ejecutables secuencialmente** (estimación orientativa de referencia para un equipo dedicado de arquitectura/desarrollo con entregas incrementales cada 2 semanas):

### FASE 0: Cimientos, Seguridad Zero-Trust, Orden de Datos y Estandarización
* **Objetivo:** Eliminar los riesgos críticos de seguridad, pérdida silenciosa de datos y errores financieros antes de construir nuevos módulos sobre arena movediza.
* **Entregables Técnicos y Funcionales:**
  1. **Seguridad y Auth Real:** Migrar de autenticación simulada a **Firebase Authentication** real; eliminar contraseñas en texto plano de Firestore y del bundle (`erpStore.tsx`); cerrar **`firestore.rules` (Zero-Trust)**; alinear roles entre `rbac.ts` y `firestore.rules`; activar aplicación real de RBAC granular desde Firestore.
  2. **Migración de Persistencia:** Desmantelar los 6 mega-documentos `erp_modules/*` y los almacenes en `localStorage` (DIAN, RBAC, AuditLogs, Carpetas Documentos) migrando a **colecciones granulares** con transacciones atómicas y control de concurrencia optimista (`_version`).
  3. **Reparación de Bugs Críticos y Proxy IA:** Corregir fórmula `EAC` y base costo `EV/CPI` en `projectFinancialEngine.ts`; corregir lectura de `state.tasks` en `DashboardModule.tsx`; eliminar auto-certificación falsa de calibración en `procurementOperationsService.ts`; corregir bug de género en `TabCuadrilla.tsx`; reparar sincronización de `hseqOfflineService.ts`; mover llamadas Gemini a Cloud Functions; retirar `codigo-barras` como módulo isla.
  4. **Asistente de Migración y Saldos Iniciales:** Herramienta para que Inteckno cargue su operación real (consecutivos iniciales, stock físico inicial, saldos de vacaciones a fecha de corte, costos históricos de proyectos activos, CxC/CxP vigentes) sin usar `SEED_*`.
* **Dependencias Técnicas:** Ninguna (es el prerrequisito obligatorio de todo el resto del roadmap).
* **Esfuerzo Relativo:** **XL** (4–6 semanas).
* **Valor Inmediato para Gerencia:** Blindaje jurídico/cibernético de la información corporativa, fin al riesgo de pérdida de datos por límite de 1 MiB, cifras reales de rentabilidad EAC/CPI en tablero gerencial y habilitación real para migrar la operación histórica desde Excel.

---

### FASE 1: Core Operativo y Financiero Conectado (Cero Módulos Isla)
* **Objetivo:** Cerrar de punta a punta el ciclo comercial → proyecto → compras/bodega → gastos/horas → facturación/tesorería con control presupuestal real.
* **Entregables Técnicos y Funcionales:**
  1. **Contratos, Pólizas y Presupuestación APU:** Entidad `Contract` con matriz de pólizas y alertas automáticas por Otrosíes; motor de APU real + AIU con separación estricta Costo Meta vs. Precio; integración directa Calculadora Incoterms → Cotización; control de cupo RUP/consorcios.
  2. **Control Presupuestal en 3 Vías y Subcontratistas:** Bloqueo de OC por disponibilidad presupuestal; Bitácora Digital de Obra (con *standby* climático) y Actas de Avance; gestión de Subcontratistas con retenciones y **bloqueo por planilla PILA**.
  3. **Supply Chain Multi-Bodega e Importaciones:** Saldos reales por bodega (`Central`, `Obra`, `Móvil/Camionetas`, `Cuarentena`) + Traslados en tránsito; flujo *Check-Stock-First* en SOLPED; seguimiento de importaciones OEM con prorrateo de *Landed Cost*; compuerta QC en recepción; evaluación de proveedores.
  4. **Anticipos de Viaje, Caja Menor y Cartera EPC:** Flujo completo de Anticipo de Viaje → Legalización → Bloqueo por mora; Fondos de Caja Menor con arqueo; amortización de anticipos de clientes, retegarantías, notas crédito y **Flujo de Caja Proyectado 30/60/90 días**.
  5. **Talento Operativo:** Causación automática de vacaciones, gestor multi-certificaciones STC con alertas 60/30/15d, tablero de programación de cuadrillas sin traslapes y nómina técnica con PILA/provisiones.
* **Dependencias Técnicas:** Fase 0 completada (colecciones granulares, transacciones atómicas y motor financiero corregido).
* **Esfuerzo Relativo:** **XL** (6–8 semanas).
* **Valor Inmediato para Gerencia:** Control total del dinero (cero compras fuera de presupuesto, cero viáticos sin legalizar, control de pólizas/retegarantías y flujo de caja real a 90 días), reduciendo fugas de margen y retrabajo administrativo.

---

### FASE 2: HSEQ Integral, Dotación/EPP, Activos EAM/CMMS y Control Documental EDMS
* **Objetivo:** Llevar al ERP al estándar de ingeniería STC de clase mundial, cubriendo todos los puntos ciegos normativos, ambientales, de seguridad industrial y mantenimiento especializado.
* **Entregables Técnicos y Funcionales:**
  1. **Dotación Legal (CST Art. 230) y EPP:** Módulo dedicado con tallaje, perfil por cargo, calendario legal (abr/ago/dic), control de vida útil, retiro obligatorio post-caída, actas digitales firmadas y paz y salvo de retiro.
  2. **Gestión Ambiental SGI (ISO 14001 / RESPEL Decreto 1076):** Matriz de aspectos/impactos, trazabilidad completa de grasas, aceites y estopas contaminadas, validación de licencias de gestores autorizados, manifiestos PDF y consumos de obra.
  3. **SG-SST y Calidad ISO 9001:** Permisos de Trabajo (Alturas Res. 4272, LOTO, Rescate) con **bloqueos automáticos por certificaciones/médico/PILA vencidos**, ATS/ART, Matriz GTC 45, Investigación de Accidentes (Res. 1401), No Conformidades + CAPA + *Punch List* de entrega.
  4. **EAM / CMMS Especializado STC & Metrología ISO 17025:** Árbol jerárquico STC + **Activo Lineal (LAM) para cables** (progresivas, recortes, empalmes, MRT), planes preventivos por horómetro/calendario, Órdenes de Trabajo (OT), MTBF/MTTR y **calibración *As-Found / As-Left* con análisis retrospectivo de impacto**.
  5. **EDMS de Ingeniería & ETO/Formación:** Bloqueo en campo de planos obsoletos (solo `AFC`/`As-Built`), RFIs/Submittals/Transmittals, certificados de colada EN 10204 3.1, compilador automático de **Dossier de Calidad**, órdenes de manufactura ETO/homologación y certificados de formación con QR.
* **Dependencias Técnicas:** Fase 0 (base de datos y reglas) y Fase 1 (Multi-bodega, Cuadrillas, Proyectos).
* **Esfuerzo Relativo:** **XL** (6–8 semanas).
* **Valor Inmediato para Gerencia:** Blindaje legal total ante Ministerio del Trabajo, ARL, Supertransporte y autoridades ambientales; prevención activa de accidentes fatales en alturas y fallas metrológicas; trazabilidad técnica completa que diferencia a Inteckno frente a clientes como Metro de Medellín o Mi Teleférico.

---

### FASE 3: Operación Móvil/Offline Avanzada, Cumplimiento Fiscal Automático y BI Gerencial
* **Objetivo:** Consolidar la ejecución sin papel en montaña/pilonas, la automatización tributaria oficial y la inteligencia ejecutiva predictiva.
* **Entregables Técnicos y Funcionales:**
  1. **PWA Offline-First Completa en Campo:** Sincronización inteligente bidireccional para OTs, permisos ARO, bitácora diaria de obra, lectura QR de herramientas/EPP, planos `AFC` cacheados y captura de firma del cliente sin cobertura celular.
  2. **Integración Fiscal Real (DIAN / SIN / DGII):** Conector productivo vía Proveedor Tecnológico autorizado para Facturación Electrónica UBL 2.1, eventos RADIAN reales (030/032/034), Documento Soporte y Nómina Electrónica (reemplazando simulaciones de hashing).
  3. **BI Gerencial Multidimensional:** Tableros ejecutivos de Confiabilidad EAM, Seguridad HSEQ, Capacidad de Cuadrillas y Rentabilidad por Cliente/Sistema/País; alertas predictivas por IA (desviaciones tempranas de costo/plazo y riesgo de liquidez).
  4. **Expansión Futura (Opcional según demanda):** Ingesta IoT/SCADA de horómetros en sistemas STC bajo contrato SLA y conector contable NIIF hacia software tributario externo si el contador lo requiere.
* **Dependencias Técnicas:** Fases 1 y 2 operativas en producción.
* **Esfuerzo Relativo:** **L** (4–6 semanas).
* **Valor Inmediato para Gerencia:** Operación 100% digital en campo sin doble digitación en oficina, cumplimiento tributario automatizado sin errores manuales ante la DIAN y visibilidad estratégica en tiempo real para la expansión internacional.

---

### 3.1 Resumen Ejecutivo de Priorización (Vista Rápida para Toma de Decisiones)

| Fase | Foco Principal | Esfuerzo | Riesgo que Elimina Inmediatamente |
| :--- | :--- | :---: | :--- |
| **Fase 0** | Seguridad, Firestore Granular, Bugfixes Financieros, Migración Saldos | **XL** (4–6 sem) | Brecha de seguridad pública, límite 1 MiB, EAC/CPI erróneos, imposibilidad de migrar empresa real |
| **Fase 1** | Contratos/Pólizas, APU, Control 3 Vías, Multi-Bodega, Anticipos/Cartera | **XL** (6–8 sem) | Sobrecostos ocultos, pólizas/retegarantías olvidadas, descontrol de bodegas y viáticos |
| **Fase 2** | Dotación/EPP, RESPEL Ambiental, SG-SST Alturas, EAM STC, Metrología, EDMS | **XL** (6–8 sem) | Sanciones MinTrabajo/Ambientales, accidentes en alturas, uso de planos obsoletos o equipos descalibrados |
| **Fase 3** | PWA Offline Total Campo, API DIAN Real, BI Gerencial Avanzado | **L** (4–6 sem) | Doble digitación campo→oficina, reprocesos fiscales DIAN, ceguera analítica gerencial |

---

*Fin de la Fase 4 y cierre completo de la Auditoría Maestra ("As-Is" → "To-Be" → Gap Analysis & Roadmap).*
