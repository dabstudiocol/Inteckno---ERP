# Auditoría de Cableado Real, Reglas y Reorganización UX (Bloque A)

**Fecha:** 2026-11-22  
**Alcance:** Inspección de solo lectura de los módulos creados en Fases 1, 2 y 3 (`ContractsAndRupSection`, `ApuAndGatesSection`, `Sprint13ProjectControls`, `Sprint14LogisticsPanel`, `Sprint15TreasuryPanel`, `Sprint16HrOperationsPanel`, `Sprint21DotationPpePanel`, `Sprint22EnvironmentalPanel`, `Sprint23HseqQualityPanel`, `Sprint24EamCmmsPanel`, `Sprint25MetrologyPanel`, `Sprint26EdmsEtoPanel`, `Sprint33ExecutiveBiPanel`, `offlineOutboxService`, `fiscalAdapterService`, `erpIntegrationsService`).

---

## 1. Verificación de Conexiones End-to-End (¿Real o Isla?)

| Módulo / Servicio | Estado Actual | Evidencia Exacta en Código | Brecha Detectada |
| :--- | :--- | :--- | :--- |
| **`ContractsAndRupSection.tsx`** | **Conectado** | Persiste en Firestore (`contracts/{id}`, `erp_config/rup_profile`) vía `contractService.ts`. | Ninguna crítica; limpiar subtítulos técnicos si aplica. |
| **`ApuAndGatesSection.tsx`** | **Conectado** | Persiste en `opportunities/{id}` (`apuBudget`, `stageGates`, `goNoGo`) vía `updateOpportunity`. | Falta bloquear avance de etapa en `CrmModule` si Stage Gate obligatorio no está marcado. |
| **`Sprint13ProjectControls.tsx`** | **Parcial** | Lee `purchaseOrders`, `costMatrix` y persiste `siteLogs`, `progressCertificates`, `subcontractors`, `wbsBaselines`, `closureChecklist` en `projects/{id}`. | El Control 3 Vías muestra `BLOQUEADO` visualmente, pero `ProcurementModule` no bloquea aún la emisión de OC por exceso de rubro. |
| **`Sprint14LogisticsPanel.tsx`** | **Isla (useState)** | `warehouses`, `transfers`, `shipments`, `qcRecords`, `evals` viven en `useState` local. | No persiste en Firestore ni actualiza `erp_products` / `erp_kardex`. |
| **`Sprint15TreasuryPanel.tsx`** | **Isla (useState)** | `advances`, `funds`, `notes` viven en `useState` local; solo Flujo 30/60/90d lee `projects`, `purchaseOrders`, `employees`. | No persiste anticipos/arqueos/notas en Firestore. |
| **`Sprint16HrOperationsPanel.tsx`** | **Isla (useState)** | `certs` y `vacations` viven en `useState` local; Pre-Nómina PILA sí lee `employees`. | No persiste certificaciones ni vacaciones en `employees/{id}`. |
| **`Sprint21DotationPpePanel.tsx`** | **Isla (useState)** | `profiles` y `acts` viven en `useState` local. | **No descuenta stock** en `erp_products` ni registra salida en `erp_kardex`. |
| **`Sprint22EnvironmentalPanel.tsx`** | **Isla (useState)** | `managers` y `respels` viven en `useState` local. | No persiste en `projects/{id}` ni en colección dedicada. |
| **`Sprint23HseqQualityPanel.tsx`** | **Isla (useState)** | `permits` y `ncs` viven en `useState` local. | No valida contra certificaciones reales de `Sprint16` ni bloquea `TabCuadrilla` / `Sprint24`. |
| **`Sprint24EamCmmsPanel.tsx`** | **Isla (useState)** | `assets`, `cables`, `ots` viven en `useState` local. | No conecta OTs con `TimesheetModule`, repuestos de `InventoryModule` ni `BillingModule`. |
| **`Sprint25MetrologyPanel.tsx`** | **Isla (useState)** | `instruments` vive en `useState` local. | No bloquea despachos en `InventoryModule` ni selección en `Sprint24EamCmmsPanel`. |
| **`Sprint26EdmsEtoPanel.tsx`** | **Isla (useState)** | `docs` y `etos` viven en `useState` local. | No persiste en `documents` ni en `projects/{id}`. |
| **`Sprint33ExecutiveBiPanel.tsx`** | **Conectado (Lectura)** | Lee en tiempo real `projects`, `purchaseOrders`, `employees`, `opportunities`. | Solo lectura; limpiar etiqueta `(Sprint 3.3)`. |
| **`offlineOutboxService.ts`** | **Sin invocar** | `Select-String` en `src/` devolvió **0 coincidencias**. | Sin botón/indicador de cola offline en UI. |
| **`fiscalAdapterService.ts`** | **Sin invocar** | `Select-String` en `src/` devolvió **0 coincidencias**. | Sin botón de validación CUFE/UBL en `BillingModule`. |
| **`erpIntegrationsService.ts`** | **Sin invocar** | `Select-String` en `src/` devolvió **0 coincidencias**. | Sin botón de exportación NIIF CSV en `BillingModule` ni ingesta SCADA en EAM. |

---

## 2. Auditoría de `firestore.rules` e Índices

* **Reglas existentes verificadas en `firestore.rules`:**
  * `contracts/{contractId}` (L1497)
  * `erp_config/{configId}` (L1127)
  * `erp_products/{productId}` (L1107)
  * `erp_kardex/{kardexId}` (L1066)
  * `projects/{projectId}` (L1189) + subcolecciones `deliverables`, `training_attendees`, `wbs_tasks`, `hseq_permits`
  * `opportunities/{oppId}` (L1507)
  * `purchase_orders/{poId}` (L1313)
  * `employees/{empId}` (L1441)
  * `work_orders/{woId}` (L1430)
  * `documents/{docId}` (L1557)
  * `dian_invoices/{invId}` (L1576)
* **Conclusión de permisos:** Las colecciones principales ya cuentan con reglas explícitas en `firestore.rules`. Al cablear los paneles `SprintXX` hacia `projects/{id}`, `employees/{id}`, `erp_products`, `erp_kardex` y `erp_config/{id}`, **no habrá errores `PERMISSION_DENIED`**.

---

## 3. Propuesta de Reorganización UX y Navegación (Bloque B)

1. **Descongestionar `Proyectos → Dashboard` (`TabDashboard.tsx`):**
   * Retirar los 5 paneles apilados al final de `TabDashboard.tsx` y moverlos a pestañas limpias dentro de `ProjectsModule` o a sus módulos naturales:
     * **Controles EPC (3 Vías, Bitácora, Actas, Subcontratistas, Cierre)** → Pestaña propia en `ProjectsModule` (**`Control EPC & Obra`**).
     * **HSEQ & Gestión Ambiental (Res. 4272, ISO 14001/RESPEL, NC/CAPA)** → Pestaña propia en `ProjectsModule` (**`HSEQ & Ambiental`**).
     * **Mantenimiento & Activos STC (EAM/CMMS)** → Pestaña propia en `ProjectsModule` (**`Activos STC & OTs`**).
     * **Control Documental (EDMS & ETO)** → Pestaña propia en `ProjectsModule` (**`EDMS & Manufactura ETO`**).
2. **Limpieza de lenguaje 100% empresarial:**
   * Eliminar toda referencia visible a `(Sprint 1.3)`, `(Sprint 1.4)`, `(Sprint 1.5)`, `(Sprint 1.6)`, `(Sprint 2.1)`–`(Sprint 2.6)` y `(Sprint 3.3)` en los títulos de los paneles.
3. **Cableado real en Bloque B:**
   * Conectar `Sprint21DotationPpePanel` con `erp_products` / `erp_kardex` (descuento real de stock al firmar acta).
   * Conectar `fiscalAdapterService.ts` y `erpIntegrationsService.ts` (Exportar NIIF CSV + Validar CUFE) en `Sprint15TreasuryPanel` / `BillingModule`.
   * Conectar `offlineOutboxService.ts` con indicador/botón de sincronización en `AppShell` o `TabHseqOffline`.
