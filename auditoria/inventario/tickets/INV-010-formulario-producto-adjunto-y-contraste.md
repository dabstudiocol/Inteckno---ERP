# INV-010 — Formulario de producto no sube adjunto pendiente y tiene texto oscuro sobre fondo oscuro
**Estado:** ABIERTO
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
