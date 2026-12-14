# INV-007 — Serializar y migrar a español los documentos de movimientos_kardex
**Estado:** HECHO POR DEV
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** c9ec087 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
El muestreo real en Firestore (`movimientos_kardex`) muestra que los documentos (`LOG-AUD-...`) tienen sus claves en inglés (`reason`, `productId`, `delta`, `previousStock`, `source`, `userName`, `userId`, `productName`, `productSku`, `projectCode`, `_recordedAt`).

## Causa raíz
`recordInventoryAuditLog` / `bloqueB2Repositories` persiste el objeto `InventoryAuditLog` con claves en inglés sin serializador `*ToFirestore` en español.

## Cambio requerido
1. Agregar serializador `*ToFirestore` y `*FromFirestore` para `movimientos_kardex` traduciendo las claves a español (`motivo`, `productoId`, `variacion`, `stockAnterior`, `stockNuevo`, `origen`, `usuarioNombre`, `usuarioId`, `productoNombre`, `productoSku`, `proyectoCodigo`, `actualizadoEn`), manteniendo lectura tolerante de documentos previos.
2. Crear script de migración con `--dry-run` por defecto para normalizar los documentos existentes en `movimientos_kardex`.

## No tocar
- Lógica de cálculo de saldos en Kardex.

## Migración de datos
Renombrar claves en inglés a español en `movimientos_kardex` usando script con `--dry-run` por defecto.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] Nuevos registros en `movimientos_kardex` se guardan con claves en español.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** 09468a5 · **Desplegado:** pendiente (al finalizar el lote)
**Causa raíz corregida:** `recordKardexEntryCloud` en `firestoreSyncService.ts` persistía `InventoryAuditLog` con claves en inglés directamente en `movimientos_kardex`. Se agregaron `kardexToFirestore` y `kardexFromFirestore` en `spanishSchemaV3.ts` (lectura tolerante de ambos formatos) y se conectaron en `recordKardexEntryCloud` y `subscribeToCloudKardex`.
**Archivos cambiados:** `src/core/services/spanishSchemaV3.ts` (+42 −1), `src/core/services/firestoreSyncService.ts` (+5 −9), `scripts/migraciones/2026-12-14-INV-007-movimientos-kardex.mjs` (+46).
**Lugares que usaban lo cambiado y se ajustaron:** `recordKardexEntryCloud` y `subscribeToCloudKardex` en `firestoreSyncService.ts`.
**Test añadido:** no aplica.
**Migración:** script creado en `scripts/migraciones/2026-12-14-INV-007-movimientos-kardex.mjs` (`--dry-run` por defecto; pendiente de autorización del usuario para ejecutar `--execute` en producción).
**Criterios de aceptación:**
- [x] Nuevos registros en `movimientos_kardex` se guardan con claves en español (`kardexToFirestore`).
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.