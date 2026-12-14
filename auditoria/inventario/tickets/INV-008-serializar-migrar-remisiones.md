# INV-008 — Serializar y migrar a español los documentos de remisiones
**Estado:** ABIERTO
**Severidad:** CRÍTICO
**Módulo:** inventario · **Detectado en commit:** c9ec087 · **Fecha:** 2026-12-14
**Depende de:** ninguno

## Qué está mal
El muestreo real en Firestore (`remisiones`) muestra que los documentos (`REM-...`) tienen sus claves en inglés (`notes`, `recipientSignedAt`, `itemCode`, `expectedReturnDate`, `returnSignerDoc`, `type`, `returnSignerName`, `responsibleTechnicianName`, `projectCode`, `totalConsumedValueCOP`, `remissionNumber`, `departureDate`, `createdAt`).

## Causa raíz
`createDispatchRemission` / `processReturnRemission` persisten los objetos de remisión con claves en inglés sin serializador `*ToFirestore` en español.

## Cambio requerido
1. Agregar serializador `*ToFirestore` y `*FromFirestore` para `remisiones` traduciendo las claves a español (`numeroRemision`, `tipo`, `fechaSalida`, `fechaRetornoEsperada`, `proyectoCodigo`, `itemCodigo`, `responsableNombre`, `notas`, `firmaEntregaFecha`, `firmaRetornoNombre`, `firmaRetornoDocumento`, `valorConsumidoTotalCOP`, `creadoEn`), manteniendo lectura tolerante de documentos previos.
2. Crear script de migración con `--dry-run` por defecto para normalizar los documentos existentes en `remisiones`.

## No tocar
- Validaciones de stock y bloqueo metrológico en `useInventoryDispatchAndReturns.ts`.

## Migración de datos
Renombrar claves en inglés a español en `remisiones` usando script con `--dry-run` por defecto.

## Criterios de aceptación (el auditor correrá exactamente esto)
- [ ] Nuevos registros en `remisiones` se guardan con claves en español.
- [ ] `npx tsc --noEmit` y `npm run build` terminan con código 0.
