# INV-003 — Toma física recibe warehouses=[] vacío y valida contra stock global
**Estado:** CERRADO
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** 58134c834dc22849da2f7cced797112f06aceaa0 · **Fecha:** 2026-12-14
**Depende de:** INV-001

## Qué está mal
1. `src/modules/inventory/InventoryModule.tsx:555` pasa `warehouses={[]}` fijo a `InventoryPhysicalCountModal`.
2. `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:127-129` muestra únicamente `BOD-01 — Bodega Principal` al recibir arreglo vacío.
3. `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:53` calcula `stockSistema` usando `selectedProduct?.availableStock ?? selectedProduct?.realStock` (global) en lugar del saldo real de la bodega seleccionada en `COLECCIONES_V3.saldosInventario`.

## Causa raíz
No se conectaron las bodegas reales de `COLECCIONES_V3.bodegas` ni los saldos por bodega de `COLECCIONES_V3.saldosInventario` al modal de toma física.

## Cambio requerido
1. Pasar la lista real de bodegas desde `COLECCIONES_V3.bodegas` a `InventoryPhysicalCountModal`.
2. Consultar el saldo real en `COLECCIONES_V3.saldosInventario` para `${bodegaId}__${sku}` al calcular `stockSistema`.

## No tocar
- `registerPhysicalCountAdjustmentAtomic` si ya asienta correctamente en Kardex.

## Migración de datos
No aplica.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "warehouses={\[\]}" -- src/modules/inventory/` no devuelve nada.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** 5af515d · **Desplegado:** pendiente (al finalizar el lote de tickets)
**Causa raíz corregida:** `InventoryModule.tsx` pasaba `warehouses={[]}` a `InventoryPhysicalCountModal`, y este último calculaba `stockSistema` contra el stock global del producto. Se suscribió `COLECCIONES_V3.bodegas` en `InventoryModule.tsx` y `COLECCIONES_V3.saldosInventario` en `InventoryPhysicalCountModal.tsx` para consultar el saldo real de `${bodegaId}__${sku}`.
**Archivos cambiados:** `src/modules/inventory/InventoryModule.tsx` (+17 −1), `src/modules/inventory/components/InventoryPhysicalCountModal.tsx` (+18 −3).
**Lugares que usaban lo cambiado y se ajustaron:** `InventoryPhysicalCountModal` en `InventoryModule.tsx`.
**Test añadido:** no aplica.
**Migración:** no aplica.
**Criterios de aceptación:**
- [x] `git grep -n "warehouses={\[\]}" -- src/modules/inventory/` — 0 coincidencias.
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.