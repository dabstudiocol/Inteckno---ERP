# Inventario — Módulo Inventario
Commit: 58134c834dc22849da2f7cced797112f06aceaa0 · Fecha: 2026-12-14

**Conteos:** 31 archivos · 8 pestañas (`unified`, `dispatch`, `return`, `logistics`, `history`, `barcode`, `audit`, `writeoffs`) · 6 formularios principales · 8 colecciones Firestore · 1 carpeta Storage (`remisiones/`) · 5 conexiones con otros módulos

## Archivos
| # | Archivo | Líneas | Qué hace |
|---|---------|--------|----------|
| 1 | `src/modules/inventory/InventoryModule.tsx` | 674 | Contenedor principal y pestañas |
| 2 | `src/modules/inventory/Sprint14LogisticsPanel.tsx` | 597 | Bodegas, traslados, importaciones OEM, QC/OTIF |
| 3 | `src/modules/inventory/useInventoryCatalogActions.ts` | 260 | CRUD productos, importación Excel, vaciado |
| 4 | `src/modules/inventory/useInventoryDispatchAndReturns.ts` | 524 | Flujo de remisiones de salida y reingreso |
| 5 | `src/modules/inventory/components/InventorySettingsTab.tsx` | 411 | Configuración de bodegas y catálogos |
| 6 | `src/modules/inventory/components/InventoryPhysicalCountModal.tsx` | 239 | Toma física y ajuste en Kardex |
| 7 | `src/modules/inventory/components/BiometricSignatureModal.tsx` | 297 | Captura de firma biométrica en canvas |
| 8-31 | Resto de componentes en `src/modules/inventory/components/` y `hooks/` | — | Catálogo, tablas, escáner óptico, bajas, detalle, modales |

## Pantallas, pestañas y submódulos
| # | Ruta / pestaña | Componente (archivo) | Qué muestra |
|---|----------------|----------------------|-------------|
| 1 | `unified` | `InventoryCatalogTab.tsx` | Catálogo general de productos y existencias |
| 2 | `dispatch` | `InventoryDispatchTab.tsx` | Formulario de remisión de salida a proyecto |
| 3 | `return` | `InventoryReturnTab.tsx` | Formulario de reingreso de material |
| 4 | `logistics` | `Sprint14LogisticsPanel.tsx` | Bodegas, traslados, importaciones, QC/OTIF |
| 5 | `history` | `InventoryHistoryTab.tsx` | Historial de remisiones |
| 6 | `barcode` | `OpticalBarcodeScannerTab.tsx` | Escáner óptico de códigos de barras/QR |
| 7 | `audit` | `InventoryForensicsTab.tsx` | Registro forense / Kardex |
| 8 | `writeoffs` | `InventoryWriteOffsTab.tsx` | Bajas y mermas de inventario |

## Datos
| Colección / carpeta Storage | Lee | Escribe | Desde (`archivo:línea`) |
|-----------------------------|-----|---------|-------------------------|
| `productos` (`COLECCIONES_V3.productos`) | Sí | Sí | `erpStore.tsx` / `firestoreSyncService.ts` |
| `bodegas` (`COLECCIONES_V3.bodegas`) | Sí | Sí | `InventorySettingsTab.tsx:64,113` |
| `warehouses` (LEGACY INGLÉS) | Sí | No | `Sprint14LogisticsPanel.tsx:113` |
| `stock_balances` (LEGACY INGLÉS) | Sí | No | `useInventoryCatalogActions.ts:94` |
| `metrology_calibrations` (LEGACY INGLÉS) | Sí | No | `useInventoryCatalogActions.ts:88` |
| `import_shipments` (LEGACY INGLÉS) | Sí | Sí | `Sprint14LogisticsPanel.tsx:119,207` |
| `traslados_bodega` (`COLECCIONES_V3.trasladosBodega`) | Sí | Sí | `Sprint14LogisticsPanel.tsx:118,139` |
| `configuracion_erp/inventario_catalogos` | Sí | Sí | `InventorySettingsTab.tsx:68,100` |
| Storage `remisiones/{remKey}` | No | Sí | `useInventoryDispatchAndReturns.ts:367` |
