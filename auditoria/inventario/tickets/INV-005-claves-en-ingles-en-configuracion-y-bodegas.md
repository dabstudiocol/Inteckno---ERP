# INV-005 — Claves en inglés escritas a Firestore en configuración y bodegas
**Estado:** CERRADO
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** 58134c834dc22849da2f7cced797112f06aceaa0 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
En `src/modules/inventory/components/InventorySettingsTab.tsx`:
- Líneas 100-104: `setDoc(doc(db, COLECCIONES_V3.configuracionErp, 'inventario_catalogos'), { ...next, updatedAt: ..., updatedBy: ... })` escribe `updatedAt` y `updatedBy` en inglés.
- Líneas 113-121: `saveGranularRecord(COLECCIONES_V3.bodegas, { id, code: id, name: newWhName.trim(), ... })` escribe `code` y `name` en inglés.

## Causa raíz
No se usaron claves en español (`actualizadoEn`, `actualizadoPor`, `codigo`, `nombre`) al persistir en Firestore.

## Cambio requerido
1. Reemplazar `updatedAt` / `updatedBy` por `actualizadoEn` / `actualizadoPor`.
2. Reemplazar `code` / `name` por `codigo` / `nombre` al guardar en `COLECCIONES_V3.bodegas` (manteniendo lectura tolerante si existen documentos previos).

## No tocar
- Estructura de `DEFAULT_CONFIG`.

## Migración de datos
Normalizar documentos existentes en `bodegas` y `configuracion_erp/inventario_catalogos` con script `--dry-run`.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "updatedAt\|updatedBy" -- src/modules/inventory/components/InventorySettingsTab.tsx` no devuelve nada.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** 9777027 · **Desplegado:** pendiente (al finalizar el lote de tickets)
**Causa raíz corregida:** En `InventorySettingsTab.tsx`, `persistConfig` escribía `updatedAt`/`updatedBy` y `handleAddWarehouse` escribía `code`/`name` en lugar de `actualizadoEn`/`actualizadoPor` y `codigo`/`nombre`. Se actualizaron las escrituras y se mantuvo lectura tolerante (`fw.codigo || fw.code || fw.id`, `fw.nombre || fw.name`).
**Archivos cambiados:** `src/modules/inventory/components/InventorySettingsTab.tsx` (+6 −6).
**Lugares que usaban lo cambiado y se ajustaron:** lectura de `firestoreWarehouses` en `InventorySettingsTab.tsx`.
**Test añadido:** no aplica.
**Migración:** no ejecutada aún (requiere confirmación antes de modificar documentos existentes en producción).
**Criterios de aceptación:**
- [x] `git grep -n "updatedAt\|updatedBy" -- src/modules/inventory/components/InventorySettingsTab.tsx` — 0 coincidencias.
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.