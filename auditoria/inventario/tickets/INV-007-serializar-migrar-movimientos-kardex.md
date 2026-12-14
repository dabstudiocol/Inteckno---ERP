# INV-007 — Serializar y migrar a español los documentos de movimientos_kardex
**Estado:** ABIERTO
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** c9ec087 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
El muestreo real en Firestore (`movimientos_kardex`) muestra que los documentos (`LOG-AUD-...`) tienen sus claves en inglés (`reason`, `productId`, `delta`, `previousStock`, `source`, `userName`, `userId`, `productName`, `productSku`, `projectCode`, `_recordedAt`).

## Causa raíz
`recordInventoryAuditLog` / `bloqueB2Repositories` persiste el objeto `InventoryAuditLog` con claves en inglés sin serializador `*ToFirestore` en español.

## Cambio requerido
1. Agregar serializador `*ToFirestore` y `*FromFirestore` para `movimientos_kardex` traduciendo las claves a español (`motivo`, `productoId`, `variacion`, `stockAnterior`, `stockNuevo`, `origen`, `usuarioNombre`, `usuarioId`, `productoNombre`, `productoSku`, `proyectoCodigo`, `actualizadoEn`), manteniendo lectura tolerante de documentos previos.
2. Crear script de migración con `--dry-run` por defecto para normalizar los documentos existentes en `movimientos_kardex`.

## No tocar
- Lógica de cálculo de saldos en Kardex.

## Migración de datos
Renombrar claves en inglés a español en `movimientos_kardex` usando script con `--dry-run` por defecto.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] Nuevos registros en `movimientos_kardex` se guardan con claves en español.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.
