# FASE 3: Arquitectura Maestra Objetivo ("To-Be") y Caza de Puntos Ciegos

**Objetivo:** Diseñar la arquitectura funcional, operativa y técnica integral de la **Plataforma Empresarial Objetivo ("To-Be") de INTECKNO S.A.S.** (ERP + Proyectos EPC + Manufactura ETO + EAM/CMMS + HSEQ/SGI + Supply Chain + Talento Técnico + EDMS + BI), eliminando módulos isla, garantizando cumplimiento normativo STC/Colombia/LatAm y revelando los "puntos ciegos" críticos que las empresas de ingeniería suelen olvidar hasta que sufren sobrecostos, paradas o sanciones.

**Fecha:** Noviembre 2026  

---

## 0. Principios Rectores de la Arquitectura Objetivo ("To-Be")

1. **Modelo Único Centrado en Proyecto, Activo STC y Trabajador (Cero Islas):** Toda transacción nace en un punto y propaga impactos deterministas al resto del sistema sin re-digitación.
2. **Compuertas Duras de Cumplimiento (*Hard Gates*):** La seguridad en alturas (Res. 4272), la metrología (ISO 17025), la vigencia de planos (AFC vs. Obsoleto) y el control presupuestal son **validaciones bloqueantes en el flujo**, no reportes posteriores.
3. **Preparado para Migrar Empresa Real en Marcha:** Todo módulo contempla carga de saldos iniciales e históricos (consecutivos iniciales, costos históricos de proyectos en curso, saldos de vacaciones acumulados, cartera/CxP abierta, horas acumuladas de cables/activos y fechas previas de calibración/dotación).
4. **Multi-País, Multi-Moneda y Multi-Sucursal Nativo:** Operación simultánea en Colombia (COP / DIAN), Bolivia (BOB / SIN) y República Dominicana (DOP-USD / DGII), con TRM histórica por transacción y conversión consolidada gerencial.
5. **Persistencia Granular Cloud-First + Offline-First Real:** Colecciones granulares en Firestore (fin a los mega-documentos de 1 MiB), transacciones atómicas, concurrencia optimista (`_version`) y cola Outbox en IndexedDB para trabajo en pilonas/montaña sin cobertura.

---

## DOMINIO 1: Comercial, Licitaciones, Contratos y Presupuestación de Ingeniería

### 1.1 Submódulo: CRM B2B/B2G & Radar de Licitaciones
* **Propósito de negocio:** Centralizar la captura y maduración de oportunidades privadas (parques, hidroeléctricas, operadores) y licitaciones públicas (SECOP II, Bolivia SICOES, Rep. Dominicana DGCP), evitando perder procesos por plazos vencidos o requisitos habilitantes incompletos.
* **Entidades y campos críticos:**
  * `TenderOpportunity`: `id`, `code`, `sourcePlatform`, `procurementProcessId`, `entityName`, `clientId`, `country`, `currency`, `serviceFamily`, `stcSystemType`, `estimatedValue`, `publicationDate`, `siteVisitDate`, `clarificationDeadline`, `submissionDeadline`, `stage`, `winProbabilityPct`, `bidManagerId`, `technicalLeadId`, `consortiumPct`, `isJointVenture`, `rupRequirements[]`, `financialIndicesRequired` (liquidez, endeudamiento, K de contratación), `status` (`identificada` | `go_no_go` | `en_estudio` | `ofertada` | `en_evaluacion` | `adjudicada` | `no_adjudicada` | `desierta`), `lossReason`.
* **Flujo y máquina de estados:** `Identificada` → `Evaluación Go/No-Go` (requiere check de capacidad técnica, K residual RUP y cupo de pólizas) → `En Estudio/APU` → `Revisión Técnica y Gerencial` → `Ofertada` → `Adjudicada` / `Perdida` / `Desierta`. *Bloqueo:* No pasa a `Ofertada` sin pliego analizado, matriz de riesgos, APU aprobado y visto bueno según umbral de margen mínimo.
* **Conexiones:** Entrada desde API pública SECOP II / portales; Salida hacia Presupuestación APU, Calendario (visita de obra y cierre), Solicitud de Póliza de Seriedad (Finanzas) y al adjudicar → Contrato + Proyecto.
* **Alertas:** Recordatorios automáticos 15/7/3/1 días antes de visita técnica, observaciones al pliego y cierre de presentación.
* **Configuraciones granulares:** Etapas parametrizables, pesos del scoring Go/No-Go, motivos de pérdida estandarizados, topes de margen mínimo por línea de servicio.
* **Puntos ciegos detectados:**
  1. **Control de Cupo RUP / Capacidad Residual de Contratación (Colombia):** Las empresas ganan o pierden licitaciones estatales por no llevar la resta en tiempo real de contratos vigentes sobre su K de contratación.
  2. **Gestión de Consorcios / Uniones Temporales (UT):** Necesidad de registrar porcentaje de participación, socio líder, cuentas bancarias independientes y facturación proporcional.
  3. **Bitácora de Adendas y Preguntas/Respuestas (Q&A) al Pliego:** Si cambia un ítem o fecha por adenda oficial, debe alertar de inmediato al ingeniero presupuestador.

### 1.2 Submódulo: Presupuestación de Ingeniería (APU, AIU & Exportación Incoterms)
* **Propósito de negocio:** Reemplazar hojas de Excel propensas a error por un motor técnico de costos reales basado en **Análisis de Precios Unitarios (APU)**, rendimientos de cuadrillas STC, costos OEM de importación, AIU y márgenes protegidos.
* **Entidades y campos críticos:**
  * `OfferEstimate`: `id`, `opportunityId`, `version` (`v1`, `v2`, `Final`), `currency`, `trmBaseline`, `validityDays`, `aiuConfig` (`adminPct`, `imprevistosPct`, `utilidadPct`, `ivaSobreUtilidad`), `directCostTotal`, `indirectCostTotal`, `offerPriceTotal`, `expectedMarginPct`, `status` (`borrador` | `revision_tecnica` | `aprobada_gerencia` | `enviada_cliente` | `congelada_contrato`).
  * `ApuLineItem`: `id`, `chapter`, `itemCode`, `description`, `unit`, `quantity`, `wastePct` (desperdicio), `laborComponents[]` (cargo, tarifa/h con factor prestacional, rendimiento h/und), `materialComponents[]` (SKU/repuesto, costo unitario, flete), `equipmentComponents[]` (equipo MRT/grúa/winche, tarifa día/hora), `subcontractComponents[]`, `unitDirectCost`, `unitSalePrice`.
* **Conexiones:** Lee salarios reales de Talento Humano, últimos costos/cotizaciones de Compras e Inventario, y tarifas de Calculadora Internacional (Incoterms 2020 + aranceles); al adjudicar, congela la **Línea Base de Costos (`costBudgetBaseline`)** separada del **Precio Contractual (`contractPrice`)**.
* **Puntos ciegos detectados:**
  1. **Costos Ocultos de Parada Nocturna y Logística de Montaña:** Recargos nocturnos/dominicales (STC urbanos operan de día y se mantienen de noche), tiempos improductivos por viento >40 km/h o lluvia, y transporte vertical/mulas/helicóptero en zonas remotas.
  2. **Congelamiento Inmutable de Versiones de Oferta:** Saber exactamente qué versión de APU se entregó al cliente ante un reclamo o negociación meses después.

### 1.3 Submódulo: Contratos, Otrosíes y Control de Pólizas/Garantías
* **Propósito de negocio:** Administrar las obligaciones legales, financieras y de seguros una vez ganado el negocio, evitando multas por pólizas vencidas o incumplimiento de garantías post-entrega.
* **Entidades y campos críticos:**
  * `Contract`: `id`, `contractNumber`, `opportunityId`, `projectId`, `clientId`, `modality` (`precio_global` | `precios_unitarios` | `administracion_delegada` | `bolsa_horas` | `sla_mantenimiento`), `signedDate`, `startDate`, `endDate`, `contractValue`, `currency`, `advancePaymentPct`, `advanceAmortizationRule`, `retentionGuaranteePct` (retegarantía), `retentionReleaseCondition`, `penaltyClauses` (multas por atraso/disponibilidad), `status` (`en_legalizacion` | `vigente` | `suspendido` | `en_liquidacion` | `liquidado`).
  * `ContractPolicy` (Pólizas): `id`, `contractId`, `policyNumber`, `insurer`, `coverageType` (`seriedad` | `buen_manejo_anticipo` | `cumplimiento` | `salarios_prestaciones` | `estabilidad_obra` | `calidad_servicio` | `rce_extracontractual`), `insuredAmount`, `startDate`, `expiryDate`, `beneficiary`, `pdfUrl`, `status` (`vigente` | `por_vencer` | `vencida` | `requiere_ampliacion`).
* **Automatizaciones:** Cuando se aprueba un **Otrosí / Orden de Cambio** en tiempo o monto, el sistema **marca automáticamente las pólizas vigentes como `requiere_ampliacion`** y dispara alerta a Administración/Legal y Calendario. Alertas 60/30/15 días antes de vencimiento.
* **Puntos ciegos detectados:**
  1. **Vigencia de Póliza de Estabilidad y Salarios POST-Cierre:** La póliza de salarios suele exigirse por 3 años después de liquidar el contrato y la de estabilidad hasta 5 años; si no se rastrean tras cerrar el proyecto, quedan desatendidas.
  2. **Acta de Liquidación Bilateral:** Sin acta de liquidación cerrada no se puede liberar formalmente la retegarantía ni cerrar cuentas por cobrar retenidas.

---

## DOMINIO 2: Gestión de Proyectos, Montajes, Obras STC y Manufactura/Homologación ETO

### 2.1 Submódulo: Portafolio, EDT/WBS, Cronograma y Ruta Crítica
* **Propósito de negocio:** Planificar y controlar la ejecución física y temporal de proyectos de ingeniería, montaje, consultoría y modernización bajo estándares PMI/Primavera.
* **Entidades y campos críticos:** `Project`, `ProjectBaseline` (Línea Base 0, 1, N congeladas), `WBSTask` (`wbsCode`, `parentTaskId`, `costAccountCode`, `plannedStart`, `plannedEnd`, `actualStart`, `actualEnd`, `baselineStart`, `baselineEnd`, `plannedHours`, `earnedMethod` [% físico | hitos | unidades], `predecessors[]` con lag/lead, `assignedCrewIds[]`, `isCriticalPath`, `totalFloatDays`).
* **Conexiones:** Recibe EDT inicial desde la estructura de capítulos de la Oferta/APU; alimenta Requisiciones, Programación de Cuadrillas, Timesheets y Valor Ganado (EV).
* **Puntos ciegos detectados:**
  1. **Histograma de Carga de Recursos Críticos:** Detectar si un mismo Empalmador Certificado o un único equipo MRT está asignado al 100% en Medellín y La Paz en la misma semana.
  2. **Control de Ventanas Operativas (Paradas Programadas):** En sistemas urbanos como Metrocable, las intervenciones mayores ocurren en ventanas de 4–5 horas nocturnas o días de parada semestral; el cronograma debe soportar calendarios de trabajo por turnos especiales.

### 2.2 Submódulo: Bitácora Digital de Obra (Libro de Obra) y Actas de Avance
* **Propósito de negocio:** Reemplazar el cuaderno de obra físico por una bitácora legalmente trazable ante interventorías y clientes, y vincular el avance físico medido con la facturación contractual.
* **Entidades y campos críticos:**
  * `SiteDailyLog` (Bitácora): `id`, `projectId`, `date`, `frontLocation` (ej. Pilona 4, Estación Retorno), `weather` (viento km/h, lluvia, tormenta eléctrica), `standbyHoursWeather` (horas perdidas por clima — clave para reclamos de prórroga!), `crewPresent[]`, `equipmentOnSite[]`, `activitiesExecuted`, `hseqSummary`, `instructionsFromInterventoria`, `photosGeotagged[]`, `residentSignature`, `interventoriaSignature`, `status` (`borrador` | `firmado_residente` | `visado_interventoria`).
  * `ProgressCertificate` (Acta de Corte/Avance): `id`, `projectId`, `periodFrom`, `periodTo`, `lines[]` (`contractItemId`, `contractQty`, `previousQty`, `currentQty`, `accumulatedQty`, `unitPrice`, `currentAmount`), `grossAmount`, `advanceAmortization`, `retentionAmount`, `netBillableAmount`, `status`.
* **Conexiones:** Las actas aprobadas generan automáticamente la solicitud de factura en Facturación/Cartera (activando el contador de 48h). Las horas perdidas por clima/fuerza mayor documentan extensiones de plazo en Órdenes de Cambio.
* **Puntos ciegos detectados:**
  1. **Registro de Lucro Cesante / Standby por Causas del Cliente o Clima:** Sin registro diario firmado del tiempo detenido por viento o falta de liberación de línea por el cliente, es imposible cobrar standby o justificar prórrogas sin multa.

### 2.3 Submódulo: Control Presupuestal en 3 Vías, Cambios (Otrosíes) y Subcontratistas
* **Propósito de negocio:** Evitar desviaciones financieras silenciosas comparando en tiempo real **Presupuestado (Baseline + Otrosíes aprobados) vs. Comprometido (OC + Contratos Subcontratistas + Remisiones abiertas) vs. Ejecutado (Recepciones + Gastos + Nómina + Actas subcontratistas)**.
* **Entidades y campos críticos:** `BudgetLedgerEntry`, `ChangeOrder` (`propuesta` → `evaluacion_impacto_costo_tiempo` → `aprobada_interna` → `aprobada_cliente` → `integrada_presupuesto`), `Subcontract` (`subcontractorId`, `scope`, `unitRates[]`, `policies[]`, `retentionPct`, `advancePct`), `SubcontractPayApp` (corte de subcontratista).
* **Hard Stops:** Bloqueo de emisión de OC o contrato de subcontratista si excede el saldo disponible del rubro (`Presupuestado - Comprometido - Ejecutado`), exigiendo orden de cambio o traslado presupuestal aprobado. Bloqueo de pago a subcontratista si no adjunta **planilla PILA pagada del mes y certificado de paz y salvo de su personal**.

### 2.4 Submódulo: Manufactura a Medida ETO, Homologación de Repuestos y Formación Técnica
*(Basado en líneas reales de negocio de Inteckno en `inteckno.com`)*
* **Propósito de negocio:** Gobernar los proyectos internos/externos donde Inteckno **diseña y fabrica herramientas especiales** o **homologa/fabrica repuestos** y dicta **programas de formación técnica**.
* **Entidades y campos críticos:**
  * `EngineeringManufacturingOrder` (EMO / ETO): `id`, `projectId`, `targetProductId`, `drawingCodeRevision`, `bomLines[]` (materia prima, tratamientos térmicos, mecanizado CNC), `routingSteps[]` (corte, torneado, soldadura, ensayo NDT, pintura), `externalMachiningPoIds[]`, `fatTestProtocolId`, `serialNumberProduced`, `unitCostActual`, `destination` (`venta_cliente` | `flota_herramientas_inteckno`).
  * `PartHomologationDossier`: `id`, `oemBrand`, `oemPartNumber`, `intecknoSku`, `materialSpec`, `hardnessTest`, `dimensionalReportUrl`, `compatibilityStatus` (`en_analisis` | `prototipo_en_prueba` | `homologado_aprobado` | `rechazado`).
  * `TrainingCohort`: `id`, `projectId`, `courseCatalogId`, `instructorId`, `modality`, `hours`, `syllabus`, `attendees[]` (`name`, `docId`, `company`, `attendancePct`, `theoryScore`, `practicalScore`, `passed`, `certificateCode`, `qrVerificationHash`).
* **Conexiones:** Al cerrar una EMO, ingresa el producto/herramienta serializada al Inventario/Activos con su costo real de fabricación y su protocolo de pruebas FAT. Los certificados de formación emitidos tienen código QR verificable y vencimiento si aplica reentrenamiento.

---

## DOMINIO 3: Ingeniería, Diseño y Control Documental (EDMS)

### 3.1 Submódulo: Control de Planos, Revisiones e Inmutabilidad en Campo
* **Propósito de negocio:** Garantizar que en oficina, taller y montaña **nadie trabaje con un plano o especificación desactualizada**.
* **Entidades y campos críticos:** `EngineeringDocument` (`docCode` único normalizado ej. `ITK-MK-PL-004`, `discipline` [Mecánica, Estructural, Eléctrica, Control, Civil, END], `projectId`, `assetId`, `currentRevision`, `lifecycleState`: `en_elaboracion` | `en_revision_interna` | `emitido_para_revision_cliente` | `AFC_aprobado_construccion` | `as_built` | `obsoleto`, `isLatestApproved`, `fileHashSha256`, `storagePath`, `sharepointSyncId`, `watermarkedViewUrl`).
* **Flujo y bloqueo:** Al aprobar una nueva revisión (`Rev C` → `AFC`), la revisión anterior (`Rev B`) pasa automáticamente a `obsoleto`. En la vista móvil/campo **solo se muestran documentos en estado `AFC` o `as_built`**; si alguien abre un enlace a una revisión antigua, aparece bloqueo/marca de agua roja *"DOCUMENTO OBSOLETO — VER REV C"*.

### 3.2 Submódulo: RFIs, Submittals, Transmittals y Trazabilidad de Materiales
* **Entidades y campos críticos:**
  * `RFI` (Request for Information): `rfiNumber`, `projectId`, `subject`, `question`, `impactCost`, `impactSchedule`, `assignedTo`, `dueDate`, `officialAnswer`, `status` (`abierto` | `en_analisis` | `respondido` | `cerrado`).
  * `Transmittal`: `transmittalNumber`, `direction` (`saliente_cliente` | `entrante`), `documentIdsWithRev[]`, `recipient`, `sentAt`, `acknowledgedAt`, `ackReceiptUrl`.
  * `MaterialCertificate` (EN 10204 3.1 / 3.2): `certNumber`, `heatNumber` (número de colada), `standard`, `linkedSku`, `linkedBatch`, `linkedProjectId`, `pdfUrl`.
* **Puntos ciegos detectados:**
  1. **Compilador Automático del Dossier de Calidad Final:** Al terminar un montaje o mantenimiento mayor, armar el Dossier PDF (Planos As-Built + Certificados de Colada + Reportes NDT/MRT + Protocolos de Torque + Certificados de Calibración de instrumentos usados + Liberación QC) suele tomar semanas manuales. El EDMS debe generar el índice y paquete ZIP/PDF consolidado en un clic.

---

## DOMINIO 4: Gestión de Activos y Mantenimiento Especializado STC (EAM / CMMS)

### 4.1 Submódulo: Taxonomía Jerárquica STC y Activos Lineales (Cables)
* **Propósito de negocio:** Modelar técnicamente la infraestructura de transporte por cable propia y de los clientes atendidos por Inteckno para acumular historial técnico, fallas recurrentes y trazabilidad normativa (EN 12927 / EN 1709).
* **Entidades y campos críticos:**
  * `AssetNode` (Árbol Jerárquico): `id`, `assetCode`, `name`, `ownerType` (`cliente_stc` | `propio_inteckno`), `clientId`, `parentAssetId` (Sistema → Línea → Estación Motriz/Retorno → Accionamiento/Reductor/Volante/Frenos → Pilona N° X / Balancín → Vehículo/Pinza), `assetCategory`, `oemBrand`, `model`, `serialNumber`, `criticality` (`A_critico_seguridad` | `B_operacional` | `C_auxiliar`), `installDate`, `status` (`operativo` | `en_mantenimiento` | `fuera_servicio` | `desincorporado`), `meters[]` (horómetro, ciclos de pinza, km recorridos).
  * `LinearCableAsset` (Activo Lineal para Cables): `id`, `assetNodeId`, `cableType` (`portador_tractor` | `tractor` | `portador` | `tension`), `construction` (ej. 6x36 WS + alma sólida/polipropileno), `diameterMm`, `nominalLengthMeters`, `currentLengthMeters`, `manufacturer`, `reelNumber`, `installDate`, `splices[]` (`spliceDate`, `spliceLengthM`, `locationProgressivaM`, `splicerTechId`, `cutMetersRemoved`), `mrtInspections[]` (`date`, `equipmentUsedId`, `inspectorId`, `maxLmaPct`, `brokenWiresCount`, `criticalZonesLinearMarkers[]`, `nextMandatoryMrtDate`, `verdict`).
* **Puntos ciegos detectados:**
  1. **Control de Recortes de Cable por Estiramiento Permanente:** Todo cable nuevo o empalmado sufre elongación y requiere recortes programados; registrar cada recorte, longitud retirada y nueva posición del empalme es vital para la seguridad y vida útil remanente.
  2. **Trazabilidad Serializada de Pinzas Desembragables:** Las pinzas rotan entre cabinas y bancos de ensayo NDT; deben rastrearse por serial individual (ciclos acumulados, último ensayo de líquidos penetrantes/partículas magnéticas, cambio de resortes/mordazas), no solo por número de cabina.

### 4.2 Submódulo: Planes de Mantenimiento, Órdenes de Trabajo (OT) y Confiabilidad
* **Propósito de negocio:** Planificar, ejecutar y costear intervenciones preventivas, predictivas, correctivas y emergencias STC, midiendo confiabilidad real (MTBF / MTTR / Disponibilidad).
* **Entidades y campos críticos:**
  * `MaintenancePlan`: `id`, `assetNodeId`, `triggerType` (`calendario` | `horometro_ciclos` | `condicion_ndt`), `frequencyDays` | `frequencyHours`, `standardRef` (ej. EN 1709 / OEM), `checklistTemplateId`, `estimatedDurationHours`, `requiredSparesBom[]`, `requiredCerts[]`.
  * `WorkOrder` (OT): `id`, `woNumber`, `woType` (`preventiva` | `correctiva` | `predictiva_ndt` | `modificativa` | `emergencia_stc`), `priority`, `projectId` (contrato), `assetNodeId`, `linearProgressivaRange`, `plannedStart`, `actualStart`, `actualEnd`, `downtimeHours`, `failureModeCode`, `failureCauseCode`, `remedyCode` (catálogo ISO 14224 adaptado a STC), `assignedTechIds[]`, `aroPermitId`, `checklistResponses[]`, `partsConsumed[]`, `toolsUsed[]` (con serial y calibración vigente!), `laborHoursCost`, `partsCost`, `externalCost`, `clientSignOff`, `status` (`solicitada` | `planificada` | `esperando_repuestos` | `bloqueada_hseq` | `lista_ejecucion` | `en_proceso` | `esperando_qc` | `cerrada`).
* **Conexiones:** Las OTs consumen repuestos vía Almacén, imputan horas vía Timesheets, exigen Permiso ARO en HSEQ y alimentan facturación de contratos de mantenimiento / SLA.

### 4.3 Submódulo: Metrología y Calibración ISO 9001 (7.1.5) & ISO/IEC 17025
* **Propósito de negocio:** Garantizar la validez metrológica de todos los equipos de medición, torqueo y ensayos NDT.
* **Entidades y campos críticos:** `MetrologicalInstrument` (`assetCode`, `serialNumber`, `brand`, `model`, `measurementRange`, `resolution`, `allowedTolerance`, `calibrationIntervalDays`, `lastCalibDate`, `nextCalibDate`, `labName`, `labAccreditationCode` [ONAC/ILAC], `certNumber`, `certPdfUrl`, `asFoundStatus` (`dentro_tolerancia` | `fuera_tolerancia`), `asLeftStatus`, `measurementUncertainty`, `status` (`calibrado_apto` | `por_vencer` | `vencido_bloqueado` | `en_calibracion` | `fuera_tolerancia_cuarentena`)).
* **Hard Stops & Automatización Crítica:**
  1. **Bloqueo total de despacho y checklist:** Si `nextCalibDate < hoy` o `status !== 'calibrado_apto'`, el Almacén **no puede despacharlo** y la OT **no puede registrarlo** como instrumento de medición.
  2. **Análisis de Impacto Retroactivo (Cláusula 7.1.5.2 ISO 9001):** Si un instrumento regresa de calibración con `asFoundStatus === 'fuera_tolerancia'`, el sistema lista automáticamente todas las OTs e informes técnicos donde ese serial se usó desde su calibración anterior y crea una **No Conformidad automática** para evaluar re-inspección.

---

## DOMINIO 5: Cadena de Suministro, Compras, Importaciones, Multi-Bodega y Dotación/EPP

### 5.1 Submódulo: Ciclo P2P (SOLPED → Cotizaciones → OC → Importaciones → QC → CxP)
* **Flujo y estados:**
  1. **SOLPED (`Requisition`):** Nace desde EDT, OT o reposición de stock mínimo. *Paso obligatorio:* consulta primero stock disponible en bodegas; si existe en Bodega Central o Proyecto sin reserva, propone **Reserva / Traslado** antes de generar compra.
  2. **Licitación de Compra (`RFQ` + `QuoteComparison`):** Para montos > umbral configurable exige mínimo 3 cotizaciones PDF comparadas en precios, plazo, garantía y forma de pago.
  3. **Orden de Compra (`PurchaseOrder`):** Valida homologación legal/técnica del proveedor y disponibilidad presupuestal del proyecto (`Presupuestado - Comprometido`). Motor de aprobación multinivel parametrizable (Líder Proyecto → Compras → Gerencia General > USD $2.000).
  4. **Seguimiento de Importaciones & *Landed Cost*:** Para compras OEM internacionales (Europa/EE.UU.), registra Incoterm, BL/AWB, puerto/aeropuerto, agente aduanero, arancel, IVA importación, flete local y **prorratea el costo real puesto en bodega** sobre el valor unitario de cada SKU ingresado.
  5. **Recepción + Compuerta QC:** Al recibir físicamente, los repuestos críticos y equipos de medición ingresan primero a bodega `CUARENTENA` hasta que Calidad/Ingeniería valide certificado 3.1 / calibración real de laboratorio (eliminando la auto-aprobación falsa).
  6. **Evaluación de Proveedores:** Score automático post-recepción (OTIF entrega a tiempo, % conformidad QC, soporte garantías). Bloqueo de compra si proveedor tiene RUT desactualizado o evaluación crítica.

### 5.2 Submódulo: Multi-Bodega Transaccional, Herramientas y Activos de Bodega
* **Entidades y campos críticos:**
  * `Warehouse`: `id`, `code`, `name`, `type` (`central` | `taller` | `proyecto_obra` | `movil_vehiculo` | `cuarentena` | `respel`), `country`, `custodianUserId`, `projectId`.
  * `StockBalance` (saldo por bodega + SKU + lote/serial): `warehouseId`, `productId`, `qtyOnHand`, `qtyReserved`, `qtyAvailable`, `avgUnitCostCOP`.
  * `WarehouseTransfer`: `id`, `originWarehouseId`, `destinationWarehouseId`, `items[]`, `carrierName`, `status` (`solicitado` | `en_transito` | `recibido_conforme` | `recibido_con_novedad`).
* **Herramientas en Custodia:** Hoja de vida por serial, préstamo vinculado a técnico + OT/Proyecto, checklist fotográfico de entrega/devolución, control de kits END (consumibles se descargan al costo, instrumentos retornan), y flujo formal de bajas/reposición por daño o pérdida.

### 5.3 Submódulo Dedicado: Inventario y Entrega de Dotación (CST Art. 230) y EPP (Decreto 1072)
*(Módulo crítico hoy inexistente, indispensable para operación legal y SST en Colombia)*
* **Propósito de negocio:** Separar jurídica, contable y operativamente la **Dotación Legal** de los **Elementos de Protección Personal (EPP)**, garantizando entregas oportunas, control de tallas, vida útil y actas firmadas irrefutables ante Ministerio del Trabajo y ARL.
* **Entidades y campos críticos:**
  * `WorkerSizingProfile`: `employeeId`, `shirtSize`, `pantSize`, `overallSize`, `bootSize`, `gloveSize`, `harnessSize`, `isEligibleForLegalDotacion` (calculado automáticamente: salario $\le 2\text{ SMMLV}$ y antigüedad $> 3$ meses).
  * `PpeDotacionCatalogRule`: `itemType` (`DOTACION_LEGAL` | `EPP_ALTURAS` | `EPP_ELECTRICO` | `EPP_GENERAL`), `sku`, `applicableJobPositions[]`, `usefulLifeDays` (ej. casco 730 días, arnés inspección anual / vida útil máx. 5 años fabricante, guantes 30 días), `legalCycleDates` (para dotación: `04-30`, `08-31`, `12-20`).
  * `PpeDeliveryAct` (Acta de Entrega/Reposición/Devolución): `id`, `actNumber`, `employeeId`, `deliveryType` (`dotacion_cuatrimestral` | `epp_inicial` | `epp_reposicion_desgaste` | `epp_reposicion_dano` | `devolucion_retiro`), `warehouseId`, `items[]` (`sku`, `serialNumber` [obligatorio en arnés/eslinga/casco], `size`, `qty`, `unitCost`, `expiryDate`, `oldItemReturnedSerial`), `deliveredByUserId`, `employeeDigitalSignature`, `photoUrl`, `status` (`firmada` | `pendiente_firma`).
* **Automatizaciones y alertas:**
  1. Generación automática de lista de compras y entregas de dotación 30 días antes del **30 de abril, 31 de agosto y 20 de diciembre** filtrando automáticamente elegibles ($\le 2$ SMMLV).
  2. Alerta de vencimiento de vida útil de EPP críticos (ej. arnés o casco próximo a caducar o con falla en inspección preoperacional → orden de reposición y bloqueo de uso del serial retirado).
  3. Descargo contable diferenciado: Dotación a gasto de prestaciones sociales / RRHH; EPP al centro de costo del proyecto u operación SST.
* **Puntos ciegos detectados:**
  1. **Retiro inmediato tras detención de caída:** Un arnés o eslinga que sufrió una detención de caída o impacto debe pasar a estado `BAJA_OBLIGATORIA_DESTRUCCION` con corte físico/foto para que nadie lo vuelva a usar jamás.
  2. **Paz y Salvo de Almacén al Retiro del Trabajador:** Talento Humano no puede cerrar liquidación final de contrato sin verificar que el empleado devolvió herramientas, credenciales y EPP retornables asignados.

---

## DOMINIO 6: HSEQ / Sistema de Gestión Integrado (SGI)

### 6.1 Gestión Ambiental (ISO 14001 / Decreto 1076 de 2015 — RESPEL)
* **Propósito de negocio:** Eliminar el punto ciego ambiental asegurando trazabilidad legal de residuos peligrosos (grasas de cable, aceites de reductores, solventes, estopas y EPP contaminados), consumos y prevención de sanciones ambientales en obras y sistemas STC.
* **Entidades y campos críticos:**
  * `EnvironmentalAspectImpactMatrix`: `id`, `projectId`, `activity`, `aspect` (generación RESPEL, ruido, derrame hidrocarburos, consumo combustible), `impact`, `significanceScore`, `controlMeasures[]`.
  * `RespelRecord` (Generación y Disposición): `id`, `projectId`, `warehouseId`, `wasteStreamCode` (clasificación Decreto 1076 / Corriente Y/A ej. Y8 aceites minerales, Y9 emulsiones, A4090), `description` (ej. Grasa sintética Nyrosten usada de empalme, estopas con Varsol), `physicalState`, `weightKg`, `packagingType` (caneca rotulada, bolsa roja), `safetyDataSheetUrl`, `generationDate`, `storageEntryDate`, `disposalAuthorizedManagerId` (gestor con licencia ambiental vigente verificada!), `manifestNumber`, `manifestPdfUrl`, `disposalCertificateUrl`, `status` (`generado_en_frente` | `acopiado_bodega` | `entregado_gestor` | `certificado_dispuesto`).
  * `EnvironmentalConsumptionLog`: `projectId`, `period`, `fuelLiters`, `electricityKwh`, `waterM3`, `carbonFootprintKgCo2e`.
  * `EnvironmentalIncident`: derrames, fugas, hallazgos autoridad ambiental, plan de contingencia ejecutado.
* **Automatizaciones y alertas:** Alerta si un residuo peligroso supera el tiempo máximo de almacenamiento temporal (ej. 12 meses según norma o menor según proyecto) o si la licencia ambiental del gestor autorizado está vencida (**bloqueo de entrega al gestor**).

### 6.2 Seguridad y Salud en el Trabajo (SG-SST: ISO 45001, Res. 0312, Res. 4272)
* **Propósito de negocio:** Prevenir accidentes fatales en trabajos de alto riesgo (alturas en pilonas/cables, rescate en línea, LOTO eléctrico/mecánico) con validación en tiempo real antes de autorizar la tarea.
* **Entidades y campos críticos:**
  * `WorkPermit` (Permiso de Alto Riesgo): `permitNumber`, `projectId`, `workOrderId`, `permitTypes[]` (`alturas`, `loto_energia_cero`, `espacio_confinado`, `caliente`, `izaje_critico`, `rescate_linea`), `locationTowerOrStation`, `maxHeightMeters`, `anemometerWindKmh`, `atsHazardSteps[]` (peligro, riesgo, control), `rescuePlanDocId`, `authorizedWorkers[]` (validados automáticamente!), `coordinatorId` (Coordinador Trabajo en Alturas certificado), `lotoLocksApplied[]` (código candado/tarjeta y equipo bloqueado), `preOpEquipmentChecks[]` (serial de arnés/eslinga validado), `validFrom`, `validTo` (máx. 1 turno/jornada), `signatures[]`, `status` (`borrador` | `validando_hseq` | `aprobado_activo` | `suspendido_clima` | `cerrado`).
  * `SafetyIncident`: `type` (`accidente_trabajo` | `incidente` | `casi_accidente` | `acto_condicion_insegura`), `severity`, `affectedWorkerId`, `daysLost`, `furatFiled`, `rootCauseAnalysis` (5 Porqués / Espina Pescado), `linkedCapaIds[]`.
  * `HazardMatrixGtc45` & `SstAnnualPlan` (seguimiento de estándares mínimos Res. 0312/2019).
* **Hard Stops:** El sistema **rechaza agregar** al permiso a cualquier trabajador con curso de alturas vencido, examen médico vencido o PILA inactiva, o si el viento registrado supera 40 km/h (o límite OEM del sistema STC), o si falta un Coordinador de Alturas firmado distinto al ejecutor.

### 6.3 Gestión de Calidad (ISO 9001:2015)
* **Entidades y campos críticos:**
  * `NonConformity` (NC): `ncNumber`, `source` (`obra_ot` | `recepcion_compras` | `metrologia_fuera_tolerancia` | `auditoria_interna` | `reclamo_cliente`), `projectId`, `workOrderId`, `supplierId`, `description`, `severity`, `immediateContainmentAction`, `status` (`abierta` | `en_analisis` | `con_capa` | `verificacion_eficacia` | `cerrada`).
  * `CapaAction`: `ncId`, `type` (`correctiva` | `preventiva` | `mejora`), `rootCause`, `actionPlan`, `responsibleId`, `dueDate`, `evidenceUrl`, `effectivenessVerifiedBy`, `effectivenessResult`.
  * `CommissioningPunchList`: lista de pendientes de entrega técnica con clasificación (`A_bloquea_entrega` | `B_post_entrega`).

---

## DOMINIO 7: Talento Humano y Operación en Campo

### 7.1 Submódulo: Expediente Técnico Único, Profesiograma y Certificaciones con Vigencias
* **Propósito de negocio:** Centralizar la hoja de vida laboral, médica, técnica y dotacional de cada colaborador, asegurando que nadie salga a campo sin habilitación vigente.
* **Entidades y campos críticos:**
  * `EmployeeMaster`: datos personales, contacto emergencia, tipo sangre, tipo contrato, salario base, fecha ingreso, cargo (`jobPositionId`), centro de costo base, tallas dotación/EPP, EPS/ARL (riesgo V)/AFP/Caja, cuenta bancaria, estado laboral (`activo` | `incapacidad` | `vacaciones` | `retirado`), historial salarial.
  * `WorkerCertification`: `id`, `employeeId`, `certCatalogId` (`ALTURAS_AUTORIZADO`, `ALTURAS_COORDINADOR`, `RESCATE_VERTICAL`, `ASNT_MRT_N2`, `ASNT_UT_N2`, `SOLDADURA_AWS`, `CONDUCCION_C2`, `EXAMEN_MEDICO_ALTURAS`, `LOTO_ELECTRICO`, `PRIMEROS_AUXILIOS`), `issuerEntity`, `certCode`, `issueDate`, `expiryDate`, `pdfUrl`, `status` (`vigente` | `por_vencer` | `vencida`).
* **Automatizaciones:** Alertas escalonadas a RRHH, SST y al trabajador a los **60, 30, 15 y 0 días** del vencimiento; al llegar a 0 días, el estado pasa a `vencida` y activa el bloqueo HSEQ en Programación de Cuadrillas y Permisos de Trabajo.

### 7.2 Submódulo: Programación de Cuadrillas, Turnos, Timesheets, Vacaciones y Nómina
* **Programación de Cuadrillas (`CrewDispatchBoard`):** Tablero calendario semanal/mensual por técnico vs. proyecto/OT, con validación en tiempo real de: (1) certificaciones HSEQ vigentes para el sitio, (2) no traslape con otro proyecto o vacaciones/incapacidades aprobadas, (3) descanso obligatorio tras turnos nocturnos.
* **Vacaciones y Ausentismo:** Causación automática (15 días hábiles/año en Colombia = 1.25 días/mes desde fecha de ingreso) + **saldo inicial migrado configurable** por empleado (`initialBalanceDays` + `cutoffDate`). Flujo: Solicitud → V.B. Líder de Proyecto (verifica relevo) → Aprobación RRHH → Descuento de saldo y bloqueo en cuadrilla.
* **Timesheets:** Imputación a Proyecto + ÍTEM + EDT/OT, con validación de jornada máxima, captura GPS + foto/firma si es en sitio remoto, segregación Maker-Checker estricta (prohibido auto-aprobar) y cruce contra Permiso ARO si la tarea incluye alturas.
* **Nómina Técnica y Seguridad Social:** Cálculo de devengados (básico, horas extras/recargos desde timesheets aprobados, auxilio transporte, viáticos no salariales vs salariales), deducciones (salud 4%, pensión 4%, FSP, retención Art. 383, libranzas/descuentos autorizados), provisiones (prima, cesantías, intereses, vacaciones) y aportes patronales (ARL Riesgo V, Caja, SENA/ICBF según exoneración Art. 114-1 E.T.), generando colillas PDF y archivo de dispersión bancaria + soporte para Nómina Electrónica.

### 7.3 Submódulo: Anticipos de Viaje, Viáticos y Legalización de Gastos de Campo
* **Propósito de negocio:** Cerrar el flujo financiero de las comisiones de viaje en Colombia, Bolivia y Rep. Dominicana.
* **Flujo y estados:**
  1. `TravelAdvanceRequest` (Solicitud de Anticipo): vinculada a Proyecto/OT, país/ciudad, días estimados, **topes parametrizados por categoría** (hotel, alimentación, transporte). Aprobación Líder + Tesorería → Desembolso registrado.
  2. `ExpenseSettlement` (Legalización): el técnico sube comprobantes en campo (con OCR IA + foto), el sistema calcula IVA/retenciones, valida topes, compara contra el anticipo entregado y calcula **Saldo Neto** (a reintegrar a Inteckno o a reembolsar al trabajador).
  3. **Hard Stop:** Bloqueo configurable de nuevos anticipos si el trabajador tiene legalizaciones vencidas hace más de $N$ días tras su regreso.
* **Cajas Menores (`PettyCashFund`):** Fondos asignados a custodio (Sede Medellín, Bolivia, Rep. Dominicana o Frente de Obra), consecutivos de recibos provisionales, alerta automática de reposición al llegar al 70% de consumo y acta de arqueo periódico firmada.

---

## DOMINIO 8: Financiero, Costos Analíticos, Tributario y Control Gerencial

### 8.1 Submódulo: Contabilidad Analítica, Cartera (CxC) y Cuentas por Pagar (CxP)
* **Centros de Costo Multidimensionales:** Toda transacción financiera lleva etiqueta obligatoria de `CentroCosto` (Proyecto / Contrato EAM / Sede-País / Administración) + `Línea de Negocio` + `Ítem Contractual`.
* **Cuentas por Cobrar (Cartera EPC):** Gestión completa de anticipos recibidos de clientes (pasivo diferido que se amortiza factura a factura), facturación por hitos/actas (con contador de 48h), **control de Retegarantía retenida por el cliente** con fecha estimada de liberación, Notas Crédito/Débito, aplicación de retenciones practicadas por el cliente (ReteFuente, ReteIVA, ReteICA) y gestión de cobro por edades (`Por vencer`, `1-30`, `31-60`, `61-90`, `+90 días`).
* **Cuentas por Pagar (CxP):** Conciliación automática *3-Way Match* (`OC` + `Recepción Almacén/Acta Subcontrato` + `Factura Proveedor`), verificación RADIAN (eventos 030/032/034 en Colombia para deducibilidad fiscal), cálculo automático de retenciones a practicar según perfil tributario del proveedor (RUT) y programación de lotes de pago semanal en Tesorería.
* **Flujo de Caja Proyectado (30/60/90 días):** Cruce en tiempo real de vencimientos de CxC esperados + hitos próximos a facturar vs. CxP aprobadas + compromisos de OC + nómina estimada + impuestos.

### 8.2 Submódulo: Cumplimiento Tributario Multi-País e Integración Fiscal Real
* **Arquitectura correcta:** Reemplazar la simulación en `localStorage` por una capa backend (`Cloud Functions` / adaptadores fiscales):
  * **Colombia (DIAN):** Integración vía API con Proveedor Tecnológico autorizado (o software propio certificado) para emisión real de **Factura Electrónica (UBL 2.1 + CUFE SHA-384 + firma XAdES-BES)**, **Documento Soporte en Adquisiciones con No Obligados**, **Nómina Electrónica** y recepción/emisión de **Eventos RADIAN (030, 032, 034)**.
  * **Bolivia (SIN) y Rep. Dominicana (DGII):** Registro estructurado de facturas locales con sus campos fiscales obligatorios (NIT/CUF en Bolivia; RNC/NCF/e-CF e ITBIS en Rep. Dominicana) y conversión contable a COP con TRM histórica del día de la operación.

### 8.3 Submódulo: Tableros BI Gerenciales (Single Source of Truth)
* **Cuadro de Mando Integral por Perfil:**
  1. **Gerencia General / Financiera:** EBITDA real, Flujo de Caja 30/60/90d, Cartera vencida + Retegarantías, Margen real proyectado por proyecto (`EAC = max(AC + Comprometido, PV)`), Backlog contratado vs. Pipeline ponderado.
  2. **Dirección de Operaciones / Proyectos:** Curvas S (PV vs. EV vs. AC), proyectos en alerta CPI/SPI < 0.90, ocupación de cuadrillas vs. capacidad instalada, órdenes de cambio pendientes.
  3. **Mantenimiento EAM & Calidad:** MTBF, MTTR, Disponibilidad de sistemas STC atendidos, % OTs ejecutadas a tiempo, equipos con calibración vencida, NC/CAPA abiertas.
  4. **HSEQ & Talento:** Índice de frecuencia/severidad de accidentalidad, % cumplimiento Estándares Mínimos Res. 0312, personal habilitado vs. bloqueado en alturas, residuos RESPEL pendientes de certificado de disposición, cumplimiento de entregas de dotación/EPP.

---

## DOMINIO 9: Núcleo Transversal (Arquitectura Técnica, Gobernanza, UX y Automatización)

### 9.1 Arquitectura de Datos Desacoplada (Adiós Mega-Documentos `erp_modules/*`)
* **Modelo Firestore Granular ("To-Be"):**
  * Colecciones raíz por entidad maestra: `users/{uid}`, `employees/{empId}`, `clients_suppliers/{partnerId}`, `products/{skuId}`, `warehouses/{whId}`, `stock_balances/{whId_skuId}`, `assets/{assetId}`, `contracts/{contractId}`, `projects/{projectId}`, `work_orders/{woId}`, `purchase_orders/{poId}`, `requisitions/{reqId}`, `invoices/{invId}`, `expenses/{expId}`, `respel_records/{respelId}`, `ppe_deliveries/{actId}`, `non_conformities/{ncId}`, `audit_logs/{logId}` (inmutable).
  * Subcolecciones por proyecto o activo de alto volumen: `projects/{id}/wbs_tasks`, `projects/{id}/cost_ledger`, `projects/{id}/daily_logs`, `projects/{id}/hseq_permits`, `projects/{id}/documents`, `assets/{id}/cable_inspections`.
  * Concurrencia optimista (`_version` incremental) y transacciones atómicas (`runTransaction`) para consecutivos (`OC-2026-0045`, `OT-2026-0112`, `REM-0089`), saldos de inventario y saldos de anticipos/vacaciones.

### 9.2 Seguridad Zero-Trust, Autenticación Real y RBAC Granular
* **Firebase Auth Real + Custom Claims:** Eliminar contraseñas en Firestore y en el bundle. Login con email/password (o SSO Microsoft 365 Entra ID), envío de token JWT verificado en `firestore.rules` (`request.auth != null`) y en Cloud Functions.
* **Matriz RBAC Centralizada en Firestore (`rbac_policies/{roleId}`):** Aplicada tanto en **UI (ocultar/deshabilitar)** como en **Rutas/Acciones** y **Firestore Rules / Backend**. Niveles por módulo + acción (`ver`, `crear`, `editar`, `aprobar`, `anular`, `exportar`) + alcance (`propios`, `proyectos_asignados`, `sede_pais`, `todos`).

### 9.3 Motor de Flujos de Aprobación, Consecutivos, Migración y Auditoría
* **Workflow Engine Parametrizable:** Reglas configurables desde interfaz de Administración (sin tocar código): *"Si OC >= USD 2.000 → requiere aprobación de Gerencia General; si ausencia de aprobador → delegar a suplente designado"*.
* **Asistente de Migración / Saldos Iniciales:** Pantalla controlada para arrancar operación real de Inteckno cargando: consecutivos iniciales (ej. empezar en `OC-2026-412`), saldos de inventario físico inicial, costos acumulados previos al ERP en proyectos en curso, saldos de vacaciones acumulados por empleado, facturas abiertas de cartera/CxP y fechas de última calibración/dotación.
* **Audit Trail Inmutable:** Todo `create`, `update` sensible o `delete/anular` registra automáticamente en `audit_logs` (solo escritura desde servicio controlado o Cloud Function, prohibido editar/borrar): usuario, rol, timestamp servidor, módulo, entidad, diff campo por campo (`antes` → `después`) y justificación.

### 9.4 Estrategia Móvil / Offline-First para Campo (Pilonas y Montaña)
* **PWA Real con Service Worker + IndexedDB Outbox:** Permitir al técnico en una pilona sin señal consultar planos `AFC` cacheados, diligenciar Permiso ARO + ATS, ejecutar checklist de OT, escanear QR de herramientas/EPP, capturar firma del cliente/supervisor y tomar fotos comprimidas localmente.
* Al recuperar conectividad, sincroniza automáticamente en orden de causalidad (primero maestros/permisos, luego consumos/fotos a Cloud Storage y cierre de OT), resolviendo conflictos sin perder evidencia.

### 9.5 Integraciones y Proxy Seguro de IA
* **Cero API Keys en Navegador:** Toda llamada a Gemini (LUC-IA-NA, lectura de facturas/RUT, análisis de pliegos) pasa por Cloud Functions (`aiApi`) autenticadas con el JWT del usuario Firebase, registrando auditoría de consumo y aplicando enmascaramiento PII.
* **Conectores Oficiales:** SharePoint / Microsoft 365 Graph API (con tokens en backend/OAuth PKCE seguro), Proveedor Tecnológico DIAN, SECOP II (`datos.gov.co`), Banco de la República / TRM oficial diaria automática.

---

## 10. Mapa Consolidado de "Puntos Ciegos" Críticos Revelados (Resumen Gerencial)

Estas son las capacidades de alto impacto que rara vez se piden al inicio, pero que protegen financieramente y legalmente a Inteckno:

1. **Separación Legal Dotación (CST Art. 230) vs. EPP (SG-SST) + Retiro post-caída de arneses.**
2. **Gestión Ambiental RESPEL (Decreto 1076) para grasas/aceites de cables, estopas y licencias de gestores.**
3. **Evaluación Retroactiva de Impacto en Calibraciones (ISO 9001 Cláusula 7.1.5.2):** qué OTs se afectaron si un torquímetro o equipo MRT se detecta descalibrado.
4. **Activo Lineal para Cables (EN 12927):** trazabilidad de recortes, progresivas de empalme y hallazgos MRT por metro lineal.
5. **Trazabilidad Serializada de Pinzas y Certificados de Colada EN 10204 3.1** para repuestos críticos/homologados.
6. **Control de Cupo RUP / K Residual, Consorcios y Ampliación Automática de Pólizas ante Otrosíes.**
7. **Verificación de PILA pagada de Subcontratistas** como requisito bloqueante para liberar sus actas de pago (responsabilidad solidaria laboral en Colombia).
8. **Standby Climático en Bitácora de Obra** (viento >40 km/h, tormentas) como soporte probatorio para prórrogas sin multas.
9. **Prorrateo de Costos de Importación (*Landed Cost*)** para repuestos OEM europeos (aranceles, fletes, aduana al costo real del SKU).
10. **Flujo Completo de Anticipos de Viaje → Legalización → Bloqueo de nuevos anticipos por mora** en comisiones nacionales e internacionales.
11. **Retegarantías y Amortización de Anticipos de Clientes** hasta la liquidación bilateral y vencimiento de estabilidad de obra.
12. **Asistente de Saldos Iniciales y Consecutivos de Migración** para trasladar la empresa real desde Excel/papel sin perder historia ni romper numeración contable.

---

*Fin de la Fase 3. En la Fase 4 se construirá la Matriz de Brechas (As-Is vs. To-Be), los diagramas integrados de flujo de datos y el Roadmap de Implementación priorizado.*
