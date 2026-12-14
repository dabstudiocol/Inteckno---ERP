# INV-010 — Formulario de producto no sube adjunto pendiente y tiene texto oscuro sobre fondo oscuro
**Estado:** HECHO POR DEV
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** 785ca59 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
1. En `src/modules/inventory/components/InventoryProductFormModal.tsx:125`, el `<form>` usa `onSubmit={onSubmit}` en lugar de `handleFormSubmit` (línea 64), por lo que cualquier archivo adjunto en `_pendingFile` **nunca se sube a Storage**.
2. Además, en `handleFormSubmit` (líneas 75-87), se llama a `setProdForm(...)` y acto seguido a `onSubmit(e)`, enviando el estado `prodForm` **anterior** sin la URL ni `storagePath` recién subidos.
3. En las líneas `129` y `135`, usa `text-gray-700` y `text-gray-800` sobre fondo oscuro `bg-[#262B38]`.

## Causa raíz
`handleFormSubmit` quedó desconectado del `<form onSubmit>` y depende de `setProdForm` síncrono antes de enviar.

## Cambio requerido (no destructivo)
1. Conectar `<form onSubmit={handleFormSubmit}>` en `InventoryProductFormModal.tsx:125`.
2. Pasar el objeto actualizado directamente a `onSubmit` (o esperar la actualización) sin depender de `setProdForm` antes de guardar, y limpiar `_pendingFile` antes de persistir en Firestore.
3. Cambiar `text-gray-700` / `text-gray-800` por colores de alto contraste Atomic Dark Mode (`text-[#94A3B8]` / `text-[#F8FAFC]`).

## Qué no tocar y riesgo de regresión
- No romper `handleSaveProduct` en `useInventoryCatalogActions.ts` ni el guardado de `productoToFirestore`.

## Migración de datos
No aplica.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "onSubmit={handleFormSubmit}" -- src/modules/inventory/components/InventoryProductFormModal.tsx` devuelve la línea del `<form>`.
- [ ] `git grep -n "text-gray-700\|text-gray-800" -- src/modules/inventory/components/InventoryProductFormModal.tsx` no devuelve nada.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** a4b6b6e · **Desplegado:** sí, hosting:inteckno (`https://inteckno.web.app`)
**Causa raíz corregida:** `<form>` en `InventoryProductFormModal.tsx` usaba `onSubmit={onSubmit}` en lugar de `onSubmit={handleFormSubmit}`, por lo que `_pendingFile` nunca se subía a Storage, y `handleFormSubmit` dependía de `setProdForm` síncrono antes de llamar `onSubmit`. Se conectó `handleFormSubmit`, se pasó `updatedForm` directamente a `onSubmit(e, updatedForm)` (limpiando `_pendingFile` en `handleSaveProduct`), y se reemplazaron `text-gray-700`/`text-gray-800` por `text-[#94A3B8]`/`text-[#F8FAFC]`.
**Archivos cambiados:** `src/modules/inventory/components/InventoryProductFormModal.tsx` (+29 −26), `src/modules/inventory/useInventoryCatalogActions.ts` (+9 −6), `src/modules/inventory/components/InventoryModalsSection.tsx` (+1 −1).
**Lugares que usaban lo cambiado y se ajustaron:** `InventoryModalsSection.tsx` (firma de `handleSaveProduct`) y `useInventoryCatalogActions.ts` (`handleSaveProduct` acepta `overrideForm?` manteniendo compatibilidad).
**Test añadido:** no aplica.
**Migración:** no aplica.
**Criterios de aceptación:**
- [x] `git grep -n "onSubmit={handleFormSubmit}" -- src/modules/inventory/components/InventoryProductFormModal.tsx` — línea 128 (`<form onSubmit={handleFormSubmit} ...>`).
- [x] `git grep -n "text-gray-700\|text-gray-800" -- src/modules/inventory/components/InventoryProductFormModal.tsx` — 0 coincidencias.
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.