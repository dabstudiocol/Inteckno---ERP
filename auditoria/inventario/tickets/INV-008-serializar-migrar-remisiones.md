# INV-008 — Serializar y migrar a español los documentos de remisiones
**Estado:** HECHO POR DEV
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** c9ec087 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
El muestreo real en Firestore (`remisiones`) muestra que los documentos (`REM-...`) tienen sus claves en inglés (`notes`, `recipientSignedAt`, `itemCode`, `expectedReturnDate`, `returnSignerDoc`, `type`, `returnSignerName`, `responsibleTechnicianName`, `projectCode`, `totalConsumedValueCOP`, `remissionNumber`, `departureDate`, `createdAt`).

## Causa raíz
`createDispatchRemission` / `processReturnRemission` persisten los objetos de remisión con claves en inglés sin serializador `*ToFirestore` en español.

## Cambio requerido
1. Agregar serializador `*ToFirestore` y `*FromFirestore` para `remisiones` traduciendo las claves a español (`numeroRemision`, `tipo`, `fechaSalida`, `fechaRetornoEsperada`, `proyectoCodigo`, `itemCodigo`, `responsableNombre`, `notas`, `firmaEntregaFecha`, `firmaRetornoNombre`, `firmaRetornoDocumento`, `valorConsumidoTotalCOP`, `creadoEn`), manteniendo lectura tolerante de documentos previos.
2. Crear script de migración con `--dry-run` por defecto para normalizar los documentos existentes en `remisiones`.

## No tocar
- Validaciones de stock y bloqueo metrológico en `useInventoryDispatchAndReturns.ts`.

## Migración de datos
Renombrar claves en inglés a español en `remisiones` usando script con `--dry-run` por defecto.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] Nuevos registros en `remisiones` se guardan con claves en español.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** a6ec803 · **Desplegado:** sí, hosting (`https://inteckno.web.app`)
**Causa raíz corregida:** Las remisiones se guardaban y leían en `remisiones` con claves en inglés sin serializador V3. Se agregaron `remisionToFirestore` y `remisionFromFirestore` en `spanishSchemaV3.ts` (lectura tolerante de ambos formatos) y se conectaron en `granularRepositories.ts` y `firestoreSyncService.ts`.
**Archivos cambiados:** `src/core/services/spanishSchemaV3.ts` (+88 −1), `src/core/services/firestoreSyncService.ts` (+2 −2), `src/core/services/granularRepositories.ts` (+2 −1), `scripts/migraciones/2026-12-14-INV-008-remisiones.mjs` (+51).
**Lugares que usaban lo cambiado y se ajustaron:** `writeBatchItems` en `granularRepositories.ts` y `loadAllModulesFromCloud` en `firestoreSyncService.ts`.
**Test añadido:** no aplica.
**Migración:** script creado en `scripts/migraciones/2026-12-14-INV-008-remisiones.mjs` (`--dry-run` por defecto; pendiente de autorización del usuario para ejecutar `--execute` en producción).
**Criterios de aceptación:**
- [x] Nuevos registros en `remisiones` se guardan con claves en español (`remisionToFirestore`).
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.