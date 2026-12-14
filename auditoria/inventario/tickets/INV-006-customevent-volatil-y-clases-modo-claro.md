# INV-006 — CustomEvent volátil y clases de modo claro sobre fondo oscuro
**Estado:** CERRADO
**Severidad:** ALTO
**Módulo:** inventario · **Detectado en commit:** 58134c834dc22849da2f7cced797112f06aceaa0 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
1. `src/modules/inventory/InventoryModule.tsx:107`: usa `window.addEventListener('inteckno:open-po-receipt', ...)` (CustomEvent volátil prohibido por la regla 16).
2. `src/modules/inventory/InventoryModule.tsx:653` usa `bg-sky-50` y `src/modules/inventory/components/BiometricSignatureModal.tsx:136-147` usa `bg-sky-50`, `text-gray-900`, `text-gray-500`, `text-gray-400`, `hover:bg-gray-100` sobre fondo oscuro `#161920`, rompiendo el contraste y el estándar Atomic Dark Mode.

## Causa raíz
Quedaron estilos de modo claro y un listener de `CustomEvent` en lugar de usar `navigationContext` de `erpStore`.

## Cambio requerido
1. Eliminar el listener `inteckno:open-po-receipt` y usar únicamente `navigationContext` (`action === 'open_po_receipt'`, ya soportado en `useInventoryDispatchAndReturns.ts:98`).
2. Reemplazar las clases de modo claro por la paleta Atomic Dark Mode (`#161920`, `#1E222B`, `#262B38`, `#F8FAFC`, `#94A3B8`).

## No tocar
- Lógica de `navigationContext` en `useInventoryDispatchAndReturns.ts`.

## Migración de datos
No aplica.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "inteckno:open-po-receipt" -- src/` no devuelve nada.
- [ ] `git grep -n "text-gray-900\|bg-sky-50" -- src/modules/inventory/` no devuelve nada.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** c9ec087 · **Desplegado:** pendiente (al finalizar el lote de tickets)
**Causa raíz corregida:** Se eliminó el listener `window.addEventListener('inteckno:open-po-receipt', ...)` de `InventoryModule.tsx` (ya cubierto por `navigationContext` en `useInventoryDispatchAndReturns.ts`) y se reemplazaron las clases de modo claro (`text-gray-900`, `bg-sky-50`, `text-gray-500`) en `src/modules/inventory/` por la paleta Atomic Dark Mode (`text-[#F8FAFC]`, `bg-[#0284C7]/15`, `text-[#94A3B8]`).
**Archivos cambiados:** 18 archivos en `src/modules/inventory/` (+64 −70).
**Lugares que usaban lo cambiado y se ajustaron:** todos los componentes de `src/modules/inventory/` que tenían `text-gray-900` o `bg-sky-50`.
**Test añadido:** no aplica.
**Migración:** no aplica.
**Criterios de aceptación:**
- [x] `git grep -n "inteckno:open-po-receipt" -- src/` — 0 coincidencias.
- [x] `git grep -n "text-gray-900\|bg-sky-50" -- src/modules/inventory/` — 0 coincidencias.
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.