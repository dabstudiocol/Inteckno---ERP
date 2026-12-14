# INV-004 — Remisión de salida no valida stock disponible ni filas vacías
**Estado:** CERRADO
**Severidad:** ALTO
**Módulo:** inventario · **Detectado en commit:** 58134c834dc22849da2f7cced797112f06aceaa0 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
En `src/modules/inventory/useInventoryDispatchAndReturns.ts:297-361`, `handleCreateDispatch` no valida:
1. Que cada fila en `dispatchItems` tenga un `productId` válido (puede enviar filas vacías).
2. Que `qtyDispatched > 0` y `qtyDispatched <= availableStock` del producto.

## Causa raíz
Faltan compuertas de validación antes de llamar a `createDispatchRemission` (línea 374).

## Cambio requerido
1. En `handleCreateDispatch`, validar que todos los ítems tengan `productId` no vacío, `qtyDispatched > 0` y `qtyDispatched <= (prod?.availableStock ?? prod?.realStock ?? 0)`, notificando con `notify('urgent', ...)` y retornando si falla.

## No tocar
- Validaciones metrológicas existentes (líneas 318-361).

## Migración de datos
No aplica.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `handleCreateDispatch` bloquea remisiones con filas sin producto o cantidad superior al stock disponible.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** 91284a7 · **Desplegado:** pendiente (al finalizar el lote de tickets)
**Causa raíz corregida:** `handleCreateDispatch` en `useInventoryDispatchAndReturns.ts` no validaba que cada fila tuviera `productId` válido, `qtyDispatched > 0` ni `qtyDispatched <= availableStock`. Se agregaron las tres compuertas con `notify('urgent', ...)` antes de las validaciones metrológicas.
**Archivos cambiados:** `src/modules/inventory/useInventoryDispatchAndReturns.ts` (+13).
**Lugares que usaban lo cambiado y se ajustaron:** ninguno adicional.
**Test añadido:** no aplica.
**Migración:** no aplica.
**Criterios de aceptación:**
- [x] `handleCreateDispatch` bloquea remisiones con filas sin producto, cantidad <= 0 o cantidad superior al stock disponible.
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.