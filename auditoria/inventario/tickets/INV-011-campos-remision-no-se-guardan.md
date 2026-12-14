# INV-011 — Campos dispatchCategory y returnReason se piden en formularios de Remisión pero nunca se guardan
**Estado:** HECHO POR DEV
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** c2442e3 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
Al trazar los campos de **Remisión de Salida** y **Reingreso** de punta a punta:
1. `dispatchCategory` (`InventoryDispatchTab.tsx:139` → `useInventoryDispatchAndReturns.ts:53`): el usuario selecciona `'herramienta' | 'consumible' | 'mixta'`, pero `handleCreateDispatch` (`useInventoryDispatchAndReturns.ts:387-434`) **no lo incluye** al llamar a `createDispatchRemission`.
2. `returnReason` (`InventoryReturnTab.tsx:258` → `useInventoryDispatchAndReturns.ts:51`): el usuario selecciona el motivo de reingreso, pero `handleProcessReturn` (`useInventoryDispatchAndReturns.ts:460-471`) **no lo envía** a `processReturnRemission`.

## Causa raíz
Ambos estados existen en `useInventoryDispatchAndReturns.ts`, pero se omitieron en los payloads de guardado.

## Cambio requerido (no destructivo)
1. En `useInventoryDispatchAndReturns.ts`, incluir `dispatchCategory` en el payload de `createDispatchRemission` (y persistirlo en `remisionToFirestore` / `remisionFromFirestore` en español, ej. `categoriaDespacho`).
2. En `useInventoryDispatchAndReturns.ts`, incluir `returnReason` en `processReturnRemission` (ej. concatenado o como campo `motivoReingreso` en `remisiones`).

## Qué no tocar y riesgo de regresión
- No romper `remisiones` existentes que no tengan `categoriaDespacho` o `motivoReingreso` (usar valores opcionales en `remisionFromFirestore`).

## Migración de datos
No aplica.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "dispatchCategory" -- src/modules/inventory/useInventoryDispatchAndReturns.ts` muestra su uso dentro de `handleCreateDispatch`.
- [ ] `git grep -n "returnReason" -- src/modules/inventory/useInventoryDispatchAndReturns.ts` muestra su uso dentro de `handleProcessReturn`.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** 345f3d2 · **Desplegado:** sí, hosting:inteckno (`https://inteckno.web.app`)
**Causa raíz corregida:** `handleCreateDispatch` no incluía `dispatchCategory` al llamar `createDispatchRemission` y `handleProcessReturn` no incluía `returnReason` al llamar `processReturnRemission`. Se agregaron ambos en `useInventoryDispatchAndReturns.ts` y su mapeo opcional `categoriaDespacho` / `motivoReingreso` en `remisionToFirestore` / `remisionFromFirestore` (`spanishSchemaV3.ts`).
**Archivos cambiados:** `src/modules/inventory/useInventoryDispatchAndReturns.ts` (+4 −1), `src/core/services/spanishSchemaV3.ts` (+4).
**Lugares que usaban lo cambiado y se ajustaron:** `remisionToFirestore` y `remisionFromFirestore` en `spanishSchemaV3.ts` (con lectura tolerante opcional).
**Test añadido:** no aplica.
**Migración:** no aplica.
**Criterios de aceptación:**
- [x] `git grep -n "dispatchCategory" -- src/modules/inventory/useInventoryDispatchAndReturns.ts` — línea 389 dentro de `handleCreateDispatch`.
- [x] `git grep -n "returnReason" -- src/modules/inventory/useInventoryDispatchAndReturns.ts` — líneas 477-478 dentro de `handleProcessReturn`.
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.