# INV-012 — Reemplazar window.prompt en Bajas y QC por modales del sistema
**Estado:** ABIERTO
**Severidad:** ALTO
**Módulo:** inventario · **Detectado en commit:** 388c872 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
1. `src/modules/inventory/components/InventoryWriteOffsTab.tsx:76`: usa `window.prompt(...)` para pedir el motivo de rechazo de una baja.
2. `src/modules/inventory/Sprint14LogisticsPanel.tsx:271`: usa `window.prompt(...)` para pedir la referencia al liberar cuarentena QC.
3. `src/modules/inventory/components/InventoryWriteOffModal.tsx:219`: mantiene `text-gray-800` sobre fondo oscuro.

## Causa raíz
Se usaron diálogos nativos del navegador (`window.prompt`) en lugar de modales React en Atomic Dark Mode.

## Cambio requerido (no destructivo)
1. En `InventoryWriteOffsTab.tsx`, reemplazar `window.prompt` por un modal controlado en Atomic Dark Mode con campo obligatorio para el motivo de rechazo.
2. En `Sprint14LogisticsPanel.tsx`, reemplazar `window.prompt` por un modal controlado en Atomic Dark Mode para ingresar la referencia de liberación QC.
3. En `InventoryWriteOffModal.tsx:219`, cambiar `text-gray-800` por `text-[#F8FAFC]`.

## Qué no tocar y riesgo de regresión
- No alterar la lógica de segregación de funciones (SoD) en `InventoryWriteOffsTab.tsx` ni el asiento en Kardex al liberar QC.

## Migración de datos
No aplica.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "window.prompt" -- src/modules/inventory/` no devuelve nada.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.
