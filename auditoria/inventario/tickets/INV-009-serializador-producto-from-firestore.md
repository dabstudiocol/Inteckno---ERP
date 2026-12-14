# INV-009 — Falta serializador productoFromFirestore en src/core/: productos en español se ven vacíos en la UI
**Estado:** HECHO POR DEV
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** a0effae · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
En Firestore (`productos/PROD-1796930134012`), el documento existe con claves en español (`nombre: "PRODUCTO PRUEBA 1"`, `categoria: "Repuestos y Componentes"`, `unidad: "unid"`, `costoUnitarioCop: 522956`, `costoUnitarioUsd: 150`, `bodegaNombre: "Almacén Central Medellín"`, `estanteNombre: "Estante A-01"`, `fichaTecnicaUrl`, `msdsUrl`, `fotoUrl`, `certificadoCalibracionUrl`).
Al recargar el ERP, la tabla y el modal de detalle muestran:
- Descripción vacía, Categoría vacía, Unidad `undefined`
- Valor unitario `$ 0` (`$0.00 USD`)
- Ubicación `Sin ubicación`
- Ficha técnica y MSDS `Sin ficha técnica adjunta`

## Causa raíz
`git grep -n "productoFromFirestore\|productosFromFirestore\|costoUnitarioCop" -- src/core/` devuelve **0 resultados**.
Al leer `COLECCIONES_V3.productos` en `firestoreSyncService.ts` / `erpStore.tsx`, los documentos con claves en español no se mapean a las propiedades del tipo `Product` (`name`, `category`, `unit`, `costPriceCOP`, `costPriceUSD`, `locationName`, `shelf`, `technicalDataSheetUrl`, `safetyDataSheetUrl`, `photoUrl`, `calibrationCertificateUrl`, `purchaseDate`, `calibrationExpiry`, etc.).

## Cambio requerido
1. En `src/core/services/spanishSchemaV3.ts` (o `firestoreSyncService.ts`), implementar `productoFromFirestore(raw)` y `productoToFirestore(prod)` mapeando bidireccionalmente todas las claves en español ↔ `Product` (incluyendo adjuntos `*Url` y `*StoragePath`).
2. Aplicar `productoFromFirestore` al cargar `COLECCIONES_V3.productos` en `firestoreSyncService.ts` / `erpStore.tsx`.

## No tocar
- Documentos existentes en Firestore `productos` (ya están en español).

## Migración de datos
No aplica (los datos en Firestore ya están en español).

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "productoFromFirestore" -- src/core/` devuelve la función y su uso al cargar `productos`.
- [ ] `git grep -n "costoUnitarioCop" -- src/core/` devuelve el mapeo hacia `costPriceCOP`.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.

---
## Verificación del Auditor (REABIERTO)
- **Fecha:** 2026-12-14 · **Commit:** `55ad461`
- **Qué sigue fallando:** En `src/core/services/spanishSchemaV3.ts:1012-1014` y `:1031`, `productoFromFirestore` no lee las claves reales de Firestore `stockFisico`, `stockDisponible`, `stockReservado` ni `vigenciaCalibracion` (solo busca `cantidadReal`, `cantidadDisponible`, `cantidadReservada`, `venceCalibracion`). Resultado: el stock disponible y físico aparecen en `0` en la tabla y el detalle.
- **Cambio requerido:** Agregar `raw.stockFisico` a `realStock`, `raw.stockDisponible` a `availableStock`, `raw.stockReservado` a `reservedStock` y `raw.vigenciaCalibracion` a `calibrationExpiry` (y alinear `productoToFirestore` si aplica).


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** 9c83e60 (sobre 55ad461) · **Desplegado:** sí, hosting:inteckno (`https://inteckno.web.app`)
**Causa raíz corregida:** `loadAllModulesFromCloud` y `subscribeToCloudInventory` en `firestoreSyncService.ts` leían `productos` sin mapear las claves en español (`nombre`, `categoria`, `unidad`, `costoUnitarioCop`, `costoUnitarioUsd`, `bodegaNombre`, `estanteNombre`, `fichaTecnicaUrl`, `msdsUrl`, `fotoUrl`, `certificadoCalibracionUrl`, etc.) hacia `Product`. Se agregaron `productoFromFirestore` y `productoToFirestore` en `spanishSchemaV3.ts` y se conectaron en lectura (`firestoreSyncService.ts`) y escritura (`firestoreSyncService.ts` y `granularRepositories.ts`).
**Archivos cambiados:** `src/core/services/spanishSchemaV3.ts` (+66 −1), `src/core/services/firestoreSyncService.ts` (+5 −4), `src/core/services/granularRepositories.ts` (+2 −1).
**Lugares que usaban lo cambiado y se ajustaron:** `loadAllModulesFromCloud`, `syncInventoryToCloud` y `subscribeToCloudInventory` en `firestoreSyncService.ts`; `writeBatchItems` en `granularRepositories.ts`.
**Test añadido:** no aplica.
**Migración:** no aplica para `productos` (los datos ya están en español). Para INV-007 e INV-008, al ejecutar `--dry-run` falló porque `firebase-admin` no está instalado en `package.json` (`ERR_MODULE_NOT_FOUND: Cannot find package 'firebase-admin'`).
**Criterios de aceptación:**
- [x] `git grep -n "productoFromFirestore" -- src/core/` — devuelve la función en `spanishSchemaV3.ts` y su uso en `firestoreSyncService.ts` (líneas 867 y 1232).
- [x] `git grep -n "costoUnitarioCop" -- src/core/` — devuelve el mapeo hacia `costPriceCOP` en `spanishSchemaV3.ts` (líneas 984 y 1014).
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.