# INV-009 — Falta serializador productoFromFirestore en src/core/: productos en español se ven vacíos en la UI
**Estado:** ABIERTO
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
