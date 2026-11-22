# Certificado Técnico de Arquitectura Cloud, Inmutabilidad y Retención de Datos (10–20 Años)

**Empresa:** Inteckno S.A.S.  
**Plataforma:** Inteckno ERP (`https://inteckno.web.app`)  
**Dirigido a:** Gerencia General y Gerencia Administrativa / Financiera  
**Fecha:** 2026-11-22  

---

## 1. ¿Dónde viven los datos de la empresa? (Cero `localhost` / Cero `localStorage`)
* **100% en Google Cloud Firestore:** Toda la información operativa, contable, fiscal, de inventario, HSEQ, contratos, talento humano y auditoría se almacena en **Cloud Firestore** (infraestructura empresarial de Google Cloud Platform).
* **Seguridad de infraestructura:** Replicación automática multi-zona, cifrado en tránsito (**TLS 1.3**) y cifrado en reposo (**AES-256**) administrado por Google Cloud.
* **Auditoría de almacenamiento local:** Verificado en código fuente (`src/`) que **0%** de los datos de negocio se guardan en `localStorage` o `sessionStorage`.

---

## 2. Política de Protección contra Borrado (3 Niveles en Servidor)
Las reglas de seguridad en el servidor (`firestore.rules`) impiden el borrado físico según la criticidad legal y financiera del documento:

### Nivel 1 — Registros Inmutables / Solo Anulables (`allow delete: if false;` en `firestore.rules`)
Ningún usuario (ni siquiera `admin_sistemas`) puede eliminar físicamente estos registros. Ante un error, solo se permite **Anulación** con motivo obligatorio y registro en `audit_logs`:
* **Fiscales y Contables:** `dian_invoices`, `dian_support_documents`, `dian_payroll`, `credit_debit_notes`, `purchase_orders`, `expenses`, `travel_advances`, `petty_cash_funds`, `milestones`, `erp_kardex`.
* **Contractuales y Operativos Legales:** `contracts`, `projects`, `work_orders`, `ddrs`, `remissions`, `timesheets`.
* **HSEQ, Ambiental, Metrología y Auditoría:** `work_permits`, `respel_records`, `ppe_deliveries`, `non_conformities`, `capa_actions`, `metrology_calibrations`, `audit_logs`, `erp_backups`, `ai_audit_log`.

### Nivel 2 — Borrado Lógico / Archivado Seguro (`Soft Delete`)
Para catálogos y maestros operativos (`erp_products`, `clients_suppliers`, `employees`, `warehouses`, `assets`, `equipment`, `opportunities`, `contacts`, `tasks`, `documents`, `job_positions`, `candidates`):
* Se marca `{ isDeleted: true, status: 'archivado', deletedAt, deletedBy, deleteReason }` mediante `softDeleteGranularDoc` con trazabilidad en `audit_logs`, conservando el documento intacto para auditoría o restauración.

### Nivel 3 — Eliminación Física Restringida
* Permitida únicamente para borradores temporales sin impacto (`todos`, `calendar_events` personales).

---

## 3. Estrategia de Backups y Retención a 10–20 Años (DIAN Art. 632 E.T. y Normativa SST)
1. **PITR (Point-in-Time Recovery) en Firestore:** Permite recuperar la base de datos minuto a minuto ante cualquier error humano.
2. **Backups Programados Inmutables (Cloud Scheduler → Cloud Storage Archive/Coldline + Bucket Lock WORM):** Exportaciones automáticas diarias/mensuales/anuales hacia un bucket de Google Cloud Storage con retención bloqueada a 10–20 años.
3. **Cero Secuestro de Datos (No Vendor Lock-in):** Exportación inmediata en formatos estándar (`JSON`, `CSV`, `Excel`) para revisoría fiscal, contador o DIAN.

---

## 4. Comandos `gcloud` para Activar PITR y Export Programado en Producción
```powershell
# 1. Activar Point-in-Time Recovery (PITR) en Firestore
gcloud firestore databases update --database="(default)" --enable-pitr --project=inteckno-erp

# 2. Crear Bucket de Respaldo Histórico con retención bloqueada (ej. 10 años = 315360000s)
gcloud storage buckets create gs://inteckno-erp-backups-archive --location=us-central1 --default-storage-class=ARCHIVE --retention-period=315360000s --project=inteckno-erp

# 3. Exportación manual inmediata de respaldo completo
gcloud firestore export gs://inteckno-erp-backups-archive/manual-$(Get-Date -Format yyyyMMdd) --project=inteckno-erp
```
