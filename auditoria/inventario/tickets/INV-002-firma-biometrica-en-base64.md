# INV-002 — Firma biométrica guardada como Base64 DataURL en Firestore
**Estado:** CERRADO
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** 58134c834dc22849da2f7cced797112f06aceaa0 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
En `src/modules/inventory/components/BiometricSignatureModal.tsx:120-122`:
`const dataUrl = canvas.toDataURL('image/png');`
Se pasa el Base64 directamente como `signatureUrl` y se persiste en el documento de remisión en Firestore.

## Causa raíz
El modal de firma no sube la imagen PNG a Firebase Storage (`uploadInventoryDocument` / `uploadBytes`) antes de retornar la URL de descarga.

## Cambio requerido
1. En `BiometricSignatureModal.tsx:116-128`, convertir el canvas a `Blob` (`canvas.toBlob`), subirlo a Firebase Storage bajo `remisiones/firmas/` usando `uploadInventoryDocument` (con `contentType: 'image/png'`), y retornar la URL de descarga (`urlArchivo`) y `storagePath`.

## No tocar
- El flujo de dibujo en canvas (`startDrawing`, `draw`, `clearCanvas`).

## Migración de datos
No aplica para firmas nuevas; opcionalmente limpiar `data:image/` en remisiones históricas.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] `git grep -n "toDataURL" -- src/modules/inventory/components/BiometricSignatureModal.tsx` no devuelve nada (o no se persiste en Firestore).
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.


## Reporte del Dev
**Fecha:** 2026-12-14 · **Commit:** 015c0ac · **Desplegado:** pendiente (al finalizar el lote de tickets)
**Causa raíz corregida:** `BiometricSignatureModal.tsx` convertía el canvas a `toDataURL('image/png')` y pasaba el Base64 directamente a `onSave`. Ahora convierte el canvas a `Blob`/`File`, lo sube a Firebase Storage en `remisiones/firmas/` mediante `uploadInventoryDocument` y retorna `urlArchivo` + `storagePath` (con manejo visible de error y estado `isSaving`).
**Archivos cambiados:** `src/modules/inventory/components/BiometricSignatureModal.tsx` (+25 −11).
**Lugares que usaban lo cambiado y se ajustaron:** ninguno adicional (`storagePath` se agregó como campo opcional en `onSave`).
**Test añadido:** no aplica.
**Migración:** no aplica.
**Criterios de aceptación:**
- [x] `git grep -n "toDataURL" -- src/modules/inventory/components/BiometricSignatureModal.tsx` — 0 coincidencias.
- [x] `npx tsc --noEmit` y `npm run build` terminan con código 0.