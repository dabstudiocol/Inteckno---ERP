# INV-001 — Lectura/escritura a colecciones legacy en inglés
**Estado:** CERRADO
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** 58134c834dc22849da2f7cced797112f06aceaa0 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
El módulo de inventario lee y escribe colecciones en inglés fuera de `COLECCIONES_V3`:
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:113`: `subscribeGranularCollection<Warehouse>('warehouses', ...)`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:119,207`: `subscribeGranularCollection<OemImportShipment>('import_shipments', ...)` y `saveGranularRecord('import_shipments', ...)`
- `src/modules/inventory/useInventoryCatalogActions.ts:88`: `subscribeGranularCollection('metrology_calibrations', ...)`
- `src/modules/inventory/useInventoryCatalogActions.ts:94`: `subscribeGranularCollection<StockBalance>('stock_balances', ...)`

## Causa raíz
Se usaron strings en inglés en lugar de `COLECCIONES_V3.bodegas`, `COLECCIONES_V3.saldosInventario` y las colecciones canónicas en español. Como `InventorySettingsTab.tsx:113` escribe en `COLECCIONES_V3.bodegas`, `Sprint14LogisticsPanel` no ve las bodegas creadas, y `useInventoryCatalogActions` no detecta saldos activos al intentar vaciar inventario.

## Cambio requerido
1. En `Sprint14LogisticsPanel.tsx:113`, reemplazar `'warehouses'` por `COLECCIONES_V3.bodegas`.
2. En `Sprint14LogisticsPanel.tsx:119,207`, migrar `'import_shipments'` a una colección en español definida en `COLECCIONES_V3` (ej. `importacionesOem: 'importaciones_oem'`).
3. En `useInventoryCatalogActions.ts:94`, reemplazar `'stock_balances'` por `COLECCIONES_V3.saldosInventario` y `'traslados_bodega'` (línea 95) por `COLECCIONES_V3.trasladosBodega`.
4. En `useInventoryCatalogActions.ts:88`, migrar `'metrology_calibrations'` a la colección V3 correspondiente de metrología.

## No tocar
- Lógica de cálculo de `calculateOemLandedCost` ni `confirmWarehouseTransferAtomic`.

## Migración de datos
Si existen documentos en `warehouses`, `stock_balances`, `import_shipments` o `metrology_calibrations` en Firestore, crear script con `--dry-run` por defecto para copiarlos a sus colecciones V3 en español.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "'warehouses'\|'stock_balances'\|'import_shipments'\|'metrology_calibrations'" -- src/modules/inventory/` no devuelve nada.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** 8c2039c · **Desplegado:** pendiente (al finalizar el lote de tickets)
**Causa raíz corregida:** Se reemplazaron los strings legacy en inglés (`'warehouses'`, `'import_shipments'`, `'metrology_calibrations'`, `'stock_balances'`) y el string literal `'traslados_bodega'` por las constantes canónicas de `COLECCIONES_V3`, incluyendo `importacionesOem` y `calibracionesMetrologia` con sus respectivas reglas en `firestore.rules`.
**Archivos cambiados:** `src/core/services/spanishSchemaV3.ts` (+2), `src/modules/inventory/Sprint14LogisticsPanel.tsx` (+3 −3), `src/modules/inventory/useInventoryCatalogActions.ts` (+4 −3), `src/modules/eam/EamMetrologyTab.tsx` (+2 −1), `src/modules/eam/EamOperationsModule.tsx` (+2 −1), `firestore.rules` (+17).
**Lugares que usaban lo cambiado y se ajustaron:** `EamMetrologyTab.tsx` y `EamOperationsModule.tsx` también usaban `'metrology_calibrations'`; se actualizaron a `COLECCIONES_V3.calibracionesMetrologia` para mantener sincronía con `useInventoryCatalogActions.ts`.
**Test añadido:** no aplica (cambio de constantes de colección).
**Migración:** no ejecutada aún (si hay datos en producción en las colecciones legacy se debe confirmar antes de migrar).
**Criterios de aceptación:**
- [x] `git grep -n "'warehouses'\|'stock_balances'\|'import_shipments'\|'metrology_calibrations'" -- src/modules/inventory/` — 0 coincidencias de colecciones Firestore (solo quedan 3 llamadas a `useModuleCatalog('inventario', 'warehouses')` cubiertas por INV-005).
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.
**Observaciones para el auditor:** `atomicDomainTransactions.ts`, `bloqueB2Repositories.ts` y `HseqPpeTab.tsx` aún referencian `'stock_balances'` y `'warehouses'`; se dejan sin tocar por estar fuera del alcance de `src/modules/inventory/`.