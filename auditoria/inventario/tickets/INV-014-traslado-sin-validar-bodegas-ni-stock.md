# INV-014 — Traslado entre bodegas no valida bodega origen != destino ni stock disponible
**Estado:** ABIERTO
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** 3356353 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
En `src/modules/inventory/Sprint14LogisticsPanel.tsx:125-143`, `handleAddTransfer` permite crear un traslado:
1. Con la misma bodega de origen y destino (`trFrom === trTo`).
2. Sin validar que `trFrom` y `trTo` no estén vacíos.
3. Sin validar que exista stock suficiente del `trSku` en la bodega origen (`saldos_inventario/{trFrom}__${trSku}`).

## Causa raíz
`handleAddTransfer` solo valida `if (!trSku.trim() || trQty <= 0) return;` antes de guardar en `COLECCIONES_V3.trasladosBodega`.

## Cambio requerido (no destructivo)
1. Validar `!trFrom || !trTo` y `trFrom === trTo` mostrando `notify('urgent', ...)` y bloqueando el guardado.
2. Consultar el saldo disponible en `saldos_inventario` para `${trFrom}__${trSku}` (o `products` si no hay saldo granular) y bloquear si `trQty > disponible`.

## Qué no tocar y riesgo de regresión
- No alterar `confirmWarehouseTransferAtomic` al recibir el traslado.

## Migración de datos
No aplica.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `handleAddTransfer` bloquea traslados con `trFrom === trTo` o `trQty > disponible`.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.
