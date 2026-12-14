# INV-013 — Parámetros de Configuración de Inventario (prefijos y días de alerta) no se consumen en ningún módulo
**Estado:** ABIERTO
**Severidad:** ALTO
**Módulo:** inventario · **Detectado en commit:** 3356353 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
En `src/modules/inventory/components/InventorySettingsTab.tsx:19-22,355-383`, el usuario configura `diasAlertaCalibracion`, `prefijoRemisiones`, `prefijoBajas` y `prefijoAjustes`, pero `git grep` en todo `src/` confirma que **ningún otro archivo del ERP los lee**. Son campos decorativos que no tienen efecto real al crear remisiones, bajas, ajustes ni alertas de calibración.

## Causa raíz
`configuracion_erp/inventario_catalogos` se guarda en `InventorySettingsTab.tsx`, pero los generadores de consecutivos y alertas usan prefijos y días fijos en código.

## Cambio requerido (no destructivo)
1. Crear un hook/helper compartido (ej. `useInventoryConfig()`) que lea `configuracion_erp/inventario_catalogos` con fallback a `DEFAULT_CONFIG`.
2. Consumir `prefijoRemisiones` en `remissionsActions.ts`, `prefijoBajas` en `InventoryWriteOffModal.tsx`, `prefijoAjustes` en `bloqueB2Repositories.ts` (`registerPhysicalCountAdjustmentAtomic`), y `diasAlertaCalibracion` en `calibrationUtils.ts` / `InventoryCatalogTable.tsx`.

## Qué no tocar y riesgo de regresión
- Mantener compatibilidad con documentos existentes que ya tienen prefijos anteriores (`REM-`, `BAJ-`, `AJU-FIS-`).

## Migración de datos
No aplica.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "prefijoRemisiones\|prefijoBajas\|prefijoAjustes\|diasAlertaCalibracion" -- src/` devuelve usos reales fuera de `InventorySettingsTab.tsx`.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.
