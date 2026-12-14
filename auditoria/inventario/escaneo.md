# Escaneo automático — 2026-12-14

Rutas: src/modules/inventory · Archivos de código: 31

> Cada resultado es un **candidato**. Clasifícalo en el dictamen como falla real (con ID) o falso positivo (con razón). Este escaneo no ve lógica ni conexiones entre módulos.

## Resumen

| Categoría | Severidad sugerida | Resultados |
|---|---|---|
| Colecciones legacy en inglés | CRÍTICO | 7 |
| collection()/doc() con nombre escrito a mano | ALTO | 0 |
| Claves en inglés en archivos que escriben a Firestore | CRÍTICO | 4 |
| Campos transitorios que podrían llegar a Firestore | ALTO | 0 |
| Datos guardados en el navegador | CRÍTICO | 0 |
| Base64 / DataURL | CRÍTICO | 3 |
| catch vacío o que solo hace console | ALTO | 9 |
| onSnapshot (revisar limpieza) | ALTO | 1 |
| Subidas a Storage | ALTO | 0 |
| Subida sin contentType cerca | ALTO | 0 |
| setDoc sin merge (puede pisar campos) | ALTO | 0 |
| Inventario de escrituras a Firestore | INFO | 1 |
| set de estado seguido de enviar (envía el valor viejo) | CRÍTICO | 1 |
| Lectura de colección completa | MENOR | 0 |
| any / ts-ignore / eslint-disable | MENOR | 128 |
| Posibles datos mock, fijos o pendientes | ALTO | 4 |
| Clases visuales prohibidas (Atomic Dark Mode) | MENOR | 402 |
| Colores fuera de la paleta oficial | MENOR | 392 |
| Emojis | MENOR | 12 |
| Texto N/A | MENOR | 2 |
| Formateo de números/dinero fuera de formatCOP | MENOR | 16 |
| new Date("AAAA-MM-DD") (corre un día en Colombia) | ALTO | 0 |
| console.log olvidados | MENOR | 0 |
| Archivos de más de 400 líneas | INFO | 15 |

## Colecciones legacy en inglés (7)

> Toda colección debe salir de COLECCIONES_V3. Confirma si la línea lee/escribe Firestore.

- `src/modules/inventory/components/InventoryProductFormModal.tsx:264: catalogKey="warehouses"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:36: const catalogWarehouses = useModuleCatalog('inventario', 'warehouses');`
- `src/modules/inventory/InventoryModule.tsx:194: const catalogWarehouses = useModuleCatalog('inventario', 'warehouses');`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:43: const catalogWarehouses = useModuleCatalog('inventario', 'warehouses');`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:113: const u1 = subscribeGranularCollection<Warehouse>('warehouses', (list) => {`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:119: const u3 = subscribeGranularCollection<OemImportShipment>('import_shipments', setShipments);`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:207: await saveGranularRecord('import_shipments', rec, currentUser?.name, 'REGISTRAR_LANDED_COST');`

## Claves en inglés en archivos que escriben a Firestore (4)

> Confirma si la clave llega al documento (serializador/objeto enviado) o es solo modelo interno de UI que el serializador traduce.

- `src/modules/inventory/components/InventorySettingsTab.tsx:102: [updatedAt → updated, at]       updatedAt: new Date().toISOString(),`
- `src/modules/inventory/components/InventorySettingsTab.tsx:103: [updatedBy → updated, by]       updatedBy: actorName,`
- `src/modules/inventory/components/InventorySettingsTab.tsx:116: [code → code]         code: id,`
- `src/modules/inventory/components/InventorySettingsTab.tsx:117: [name → name]         name: newWhName.trim(),`

## Base64 / DataURL (3)

> Ningún binario en Firestore; todo a Storage.

- `src/modules/inventory/components/BiometricSignatureModal.tsx:120: const dataUrl = canvas.toDataURL('image/png');`
- `src/modules/inventory/components/BomExtractorModal.tsx:51: reader.readAsDataURL(file);`
- `src/modules/inventory/components/NameplateVisionModal.tsx:51: reader.readAsDataURL(file);`

## catch vacío o que solo hace console (9)

> El usuario debe ver el error y la carga debe terminar.

- `src/modules/inventory/components/BomExtractorModal.tsx:62: catch (err) { console.warn('Error extrayendo BOM:', err); }`
- `src/modules/inventory/components/ClearInventoryModal.tsx:53: catch (error) { console.error('Error al vaciar inventario:', error); }`
- `src/modules/inventory/components/NameplateVisionModal.tsx:62: catch (err) { console.warn('Error en escaneo de placa:', err); }`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:169: await videoRef.current.play().catch(() => {});`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:104: catch { // AudioContext bloqueado o no disponible }`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:120: catch (e) { // Ignorar si ya estaba detenido }`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:190: catch (zxErr) { console.warn('[ZXing Scanner] Inicialización del lector:', zxErr); }`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:221: catch (e) { console.warn('Error al alternar linterna:', e); }`
- `src/modules/inventory/useInventoryCatalogActions.ts:124: ).catch((err) => console.warn('Error generando respaldo previo:', err));`

## onSnapshot (revisar limpieza) (1)

> Cada listener debe llamar unsubscribe en el cleanup del useEffect.

- `src/modules/inventory/components/InventorySettingsTab.tsx:68: unsubCfg = onSnapshot(doc(db, COLECCIONES_V3.configuracionErp, 'inventario_catalogos'), (snap) => {`

## Inventario de escrituras a Firestore (1)

> Úsalo para trazar cada flujo de guardado y revisar atomicidad (transacción/lote).

- `src/modules/inventory/components/InventorySettingsTab.tsx:100: await setDoc(doc(db, COLECCIONES_V3.configuracionErp, 'inventario_catalogos'), {`

## set de estado seguido de enviar (envía el valor viejo) (1)

> setX(...) no actualiza la variable en la misma función: lo que se envía es el estado anterior. Confirma qué variable se envía.

- `src/modules/inventory/components/InventoryProductFormModal.tsx:84: setUploading(false);  →  } } onSubmit(e);`

## any / ts-ignore / eslint-disable (128)

> Puede esconder desajustes con lo que llega de Firestore.

- `src/modules/inventory/components/BiometricSignatureModal.tsx:38: doc: (e as any).nationalId || (e as any).cedula || (e as any).documentNumber || '',`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:47: doc: (u as any).nationalId || (u as any).cedula || (u as any).documentNumber || '',`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:241: const emp: any = (employees || []).find(`
- `src/modules/inventory/components/BomExtractorModal.tsx:21: onCreateRequisition?: (reqData: any) => void;`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:110: const unsub = subscribeGranularCollection<any>(COLECCIONES_V3.saldosInventario, setSaldosBodega);`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:15: availableDispatchProjectItems: any[];`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:27: updateDispatchItem: (id: string, field: keyof RemissionItem, value: any) => void;`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:238: value={(item as any).itemType || (prod?.category?.toLowerCase().includes('herramienta') || prod?.category?.toLowerCase().includes('instrumento') ? 'herramienta' : 'consumible')}`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:239: onChange={(val) => updateDispatchItem(item.id, 'itemType' as any, val)}`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:40: function normalizeHeader(str: any): string {`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:48: function cleanNumericValue(val: any): number {`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:103: } catch (err: any) {`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:116: const rawJson: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:47: (r as any).estado !== 'cerrada' &&`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:48: !(r as any).reingresoCompletado`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:10: function formatKardexDate(mov: any): string {`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:40: navigateWithContext: (module: any, action: string, data?: any) => void;`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:58: const unsub = subscribeGranularCollection<any>(COLECCIONES_V3.movimientosKardex, (rows) => {`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:64: const unsubWh = subscribeGranularCollection<any>(COLECCIONES_V3.bodegas, setWarehouses);`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:6: detailModalProduct: any | null;`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:9: updateProduct: (id: string, updates: any) => void;`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:23: (r: any) =>`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:25: r.items?.some((it: any) => it.productId === detailModalProduct.id && it.qtyDispatched > (it.qtyReturned || 0))`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:50: activeRems.map((r: any) => (`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:74: updateProduct(detailModalProduct.id, { attachments: updated } as any);`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:83: detailModalProduct.attachments.map((att: any) => (`
- `src/modules/inventory/components/InventoryModalsSection.tsx:23: users: any[];`
- `src/modules/inventory/components/InventoryModalsSection.tsx:27: catalogCategories: any[];`
- `src/modules/inventory/components/InventoryModalsSection.tsx:28: catalogUnits: any[];`
- `src/modules/inventory/components/InventoryModalsSection.tsx:29: catalogWarehouses: any[];`
- `src/modules/inventory/components/InventoryModalsSection.tsx:30: catalogShelves: any[];`
- `src/modules/inventory/components/InventoryModalsSection.tsx:42: setSignatureData: (sig: any) => void;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:45: getPersonCedula: (user: any) => string;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:48: setReturnSignatureData: (sig: any) => void;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:58: createRequisition: (req: any) => void;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:83: receivePurchaseOrderPartial: (orderId: string, itemReceipts: any) => any;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:84: detailModalProduct: any | null;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:86: updateProduct: (id: string, updates: any) => void;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:94: setActiveTab: (tab: any) => void;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:95: updateDispatchItem: (id: string, field: keyof RemissionItem, value: any) => void;`
- `src/modules/inventory/components/InventoryModalsSection.tsx:254: items: req.items.map((it: any) => ({`
- `src/modules/inventory/components/InventoryModalsSection.tsx:359: ((p as any).barcode && (p as any).barcode.toLowerCase() === clean) ||`
- `src/modules/inventory/components/InventoryModalsSection.tsx:452: const pathOrUrl = (productToDelete as any).storagePath || (productToDelete as any).urlArchivo;`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:38: catalogCategories: any[];`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:39: catalogUnits: any[];`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:40: catalogWarehouses: any[];`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:41: catalogShelves: any[];`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:66: const pending = (prodForm as any)._pendingFile as File | undefined;`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:70: const previousPathOrUrl = (prodForm as any).storagePath || (prodForm as any).urlArchivo;`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:76: ...(prev as any),`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:359: <span>{(prodForm as any)._pendingFile ? 'Listo: ${(prodForm as any)._pendingFile.name}' : 'Seleccionar PDF / Foto'}</span>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:366: if (f) setProdForm({ ...(prodForm as any), _pendingFile: f });`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:370: {(prodForm as any)._pendingFile && (`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:373: onClick={() => setProdForm({ ...(prodForm as any), _pendingFile: null })}`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:190: {((remission as any).urlArchivo || (remission as any).soporteUrl) && (`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:194: <span>{(remission as any).nombreArchivo || 'Documento de soporte'}</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:197: href={(remission as any).urlArchivo || (remission as any).soporteUrl}`
- `src/modules/inventory/components/InventoryReturnTab.tsx:85: (r as any).estado !== 'cerrada' &&`
- `src/modules/inventory/components/InventoryReturnTab.tsx:86: (r as any).estado !== 'reingresada' &&`
- `src/modules/inventory/components/InventoryReturnTab.tsx:87: (r as any).estado !== 'liquidada' &&`
- `src/modules/inventory/components/InventoryReturnTab.tsx:88: !(r as any).reingresoCompletado`
- `src/modules/inventory/components/InventoryReturnTab.tsx:214: let cond: any = 'bueno';`
- `src/modules/inventory/components/InventoryReturnTab.tsx:280: <span className={'inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${(item as any).itemType === 'consumible' ? 'bg-amber-50 text-amber-700  ' : 'bg-blue-50 text-[#006`
- `src/modules/inventory/components/InventoryReturnTab.tsx:281: {(item as any).itemType === 'consumible' ? '📦 Consumible (Retorno opcional)' : '🔧 Herramienta (Retorno obligatorio)'}`
- `src/modules/inventory/components/InventoryReturnTab.tsx:441: (r as any).estado === 'cerrada' ||`
- `src/modules/inventory/components/InventoryReturnTab.tsx:442: (r as any).reingresoCompletado`
- `src/modules/inventory/components/InventoryReturnTab.tsx:455: (r as any).estado === 'cerrada' ||`
- `src/modules/inventory/components/InventoryReturnTab.tsx:456: (r as any).reingresoCompletado`
- `src/modules/inventory/components/InventoryReturnTab.tsx:461: {rem.returnRemissionNumber || (rem as any).numeroActaReingreso || 'REM-IN-${rem.id.slice(-4)}'}`
- `src/modules/inventory/components/InventoryReturnTab.tsx:467: {rem.actualReturnDate || (rem as any).fechaCierre?.slice(0, 10) || rem.departureDate}`
- `src/modules/inventory/components/InventorySettingsTab.tsx:44: catalogWarehouses.forEach((cw: any) => {`
- `src/modules/inventory/components/InventorySettingsTab.tsx:48: firestoreWarehouses.forEach((fw: any) => {`
- `src/modules/inventory/components/InventorySettingsTab.tsx:64: const unsubWh = subscribeGranularCollection<any>(COLECCIONES_V3.bodegas, setFirestoreWarehouses);`
- `src/modules/inventory/components/InventorySettingsTab.tsx:75: ? catalogCategories.map((c: any) => c.label || c.value)`
- `src/modules/inventory/components/InventorySettingsTab.tsx:80: ? catalogUnits.map((u: any) => u.label || u.value)`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:290: onChange={(val) => setDestinacion(val as any)}`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:217: {((sol as any).urlArchivo || (sol as any).soporteUrl) && (`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:220: href={(sol as any).urlArchivo || (sol as any).soporteUrl}`
- `src/modules/inventory/components/NameplateVisionModal.tsx:23: onSelectProductOrEquipment?: (item: any) => void;`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:91: const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:199: const capabilities: any = track.getCapabilities ? track.getCapabilities() : {};`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:204: } catch (err: any) {`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:217: await (track as any).applyConstraints({`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:41: const sku = (scannedItem as any).sku || (scannedItem as any).code;`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:139: <span className="font-mono font-bold text-[#00668F]">{(scannedItem as any).sku}</span>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:141: <span className="text-[#94A3B8]">Disponible: {(scannedItem as any).availableStock} {(scannedItem as any).unit || 'unid'}</span>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:160: max={(scannedItem as any).availableStock || 9999}`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:193: <span className="font-mono font-bold text-[#00668F]">{(scannedItem as any).sku}</span>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:195: <span className="text-[#94A3B8]">Stock Actual: {(scannedItem as any).realStock} {(scannedItem as any).unit || 'unid'}</span>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:255: Trazabilidad / Kardex: {(scannedItem as any).sku}`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:50: {(scannedItem as any).sku || (scannedItem as any).code}`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:55: {(scannedItem as any).isCriticalSpare && (`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:68: {(scannedItem as any).locationName || 'Bodega Central'} • Estante: {(scannedItem as any).shelf || 'General'}`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:77: {(scannedItem as any).realStock !== undefined ? (scannedItem as any).realStock : 1}{' '}`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:78: <span className="text-xs font-normal text-[#94A3B8]">{(scannedItem as any).unit || 'unid'}</span>`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:86: ((scannedItem as any).availableStock || 0) <= ((scannedItem as any).minStock || 0)`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:91: {(scannedItem as any).availableStock !== undefined ? (scannedItem as any).availableStock : 1}{' '}`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:92: <span className="text-xs font-normal text-[#94A3B8]">{(scannedItem as any).unit || 'unid'}</span>`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:99: {formatCOP((scannedItem as any).costPriceCOP || 0)}`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:106: ${Number((scannedItem as any).costPriceUSD || 0).toLocaleString()} USD`
- `src/modules/inventory/components/ProductDetailModal.tsx:487: {((product as any).urlArchivo || (product as any).imageUrl) && (`
- `src/modules/inventory/components/ProductDetailModal.tsx:489: href={(product as any).urlArchivo || (product as any).imageUrl}`
- `src/modules/inventory/hooks/useInventoryCatalogFilters.ts:115: let valA: any = (a as any)[colSort.col] ?? '';`
- `src/modules/inventory/hooks/useInventoryCatalogFilters.ts:116: let valB: any = (b as any)[colSort.col] ?? '';`
- `src/modules/inventory/InventoryModule.tsx:24: const getPersonCedula = (user: any): string => {`
- `src/modules/inventory/InventoryModule.tsx:86: setActiveTab(initialTab as any);`
- `src/modules/inventory/InventoryModule.tsx:156: const handleTrmUpdate = (e: any) => {`
- `src/modules/inventory/InventoryModule.tsx:310: onTabChange={(tab) => setActiveTab(tab as any)}`
- `src/modules/inventory/InventoryModule.tsx:369: const maxStock = (p as any).maxStock || (p.minStock || 1) * 2;`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:58: catalogWarehouses.forEach((cw: any) => {`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:67: firestoreWarehouses.forEach((fw: any) => {`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:363: {(w as any).tipo || (w as any).categoria || (w as any).clasificacion || w.type || 'Bodega'}`
- `src/modules/inventory/useInventoryCatalogActions.ts:11: currentUser: any;`
- `src/modules/inventory/useInventoryCatalogActions.ts:15: createProduct: (p: any) => void;`
- `src/modules/inventory/useInventoryCatalogActions.ts:16: updateProduct: (id: string, updates: any) => void;`
- `src/modules/inventory/useInventoryCatalogActions.ts:17: recordInventoryAuditLog: (log: any) => Promise<any>;`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:11: users: any[];`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:21: navigationContext: any;`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:23: setActiveTab: (tab: any) => void;`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:27: createDispatchRemission: (rem: any) => void;`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:28: processReturnRemission: (id: string, items: any[], notes: string, date: string, sig: any) => void;`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:60: const items = (((proj as any)?.projectItems || (proj as any)?.items || []) as any[]);`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:61: const formatted = items.map((it: any) => ({`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:117: .map((it: any, idx: number) => {`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:162: .map((it: any, idx: number) => {`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:168: const receiptMatch = receiptsPayload.find((r: any) => r.sku === it.sku);`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:264: const updateDispatchItem = (id: string, field: string, value: any) => {`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:368: } catch (err: any) {`

## Posibles datos mock, fijos o pendientes (4)

> Arreglos fijos de bodegas/proveedores/áreas o IDs como wh-1 deberían venir de Firestore.

- `src/modules/inventory/components/ClearInventoryModal.tsx:190: Confirmo que deseo vaciar todo el catálogo de artículos y entiendo que esta acción no se puede deshacer.`
- `src/modules/inventory/components/ClearInventoryModal.tsx:249: <span>Confirmar y Vaciar Todo</span>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:370: <p className="font-bold text-xs">Carga Limpia (Reemplazar Todo)</p>`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:32: const WAREHOUSE_TYPES: WarehouseType[] = [`

## Clases visuales prohibidas (Atomic Dark Mode) (402)

> Sin border/ring/divide/shadow ni clases de modo claro.

- `src/modules/inventory/components/AllocationQrModal.tsx:120: <div className="w-full max-w-md bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden max-h-[90vh] flex flex-col overflow-y-auto animate-in zoom-in-95 duration-150">`
- `src/modules/inventory/components/AllocationQrModal.tsx:128: <h3 className="text-sm font-bold text-gray-900">QR de Asignación por Proyecto</h3>`
- `src/modules/inventory/components/AllocationQrModal.tsx:129: <p className="text-[11px] text-gray-500">Cruce de Andén y Material Reservado</p>`
- `src/modules/inventory/components/AllocationQrModal.tsx:135: className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"`
- `src/modules/inventory/components/AllocationQrModal.tsx:144: <div className="p-2.5 bg-[#1E222B] rounded-xl shadow-xs   inline-block">`
- `src/modules/inventory/components/AllocationQrModal.tsx:156: <p className="font-bold text-gray-800 text-xs mt-0.5 max-w-xs">{product.name}</p>`
- `src/modules/inventory/components/AllocationQrModal.tsx:161: <span className="text-[10px] text-gray-400 block font-medium">Proyecto Asignado</span>`
- `src/modules/inventory/components/AllocationQrModal.tsx:163: <p className="text-[10px] text-gray-500 truncate">{projectName}</p>`
- `src/modules/inventory/components/AllocationQrModal.tsx:166: <span className="text-[10px] text-gray-400 block font-medium">Lote y Trazabilidad</span>`
- `src/modules/inventory/components/AllocationQrModal.tsx:167: <span className="font-bold text-gray-800">{batchNumber}</span>`
- `src/modules/inventory/components/AllocationQrModal.tsx:187: <div className="flex items-center justify-between px-5 py-3.5 bg-gray-50  ">`
- `src/modules/inventory/components/AllocationQrModal.tsx:191: className="px-4 py-2 rounded-xl text-gray-600 font-bold hover:bg-gray-200/60 cursor-pointer"`
- `src/modules/inventory/components/AllocationQrModal.tsx:199: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold flex items-center gap-1.5 shadow-md cursor-pointer"`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:132: <div className="w-full max-w-lg bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden max-h-[90vh] flex flex-col overflow-y-auto animate-in zoom-in-95 duration-150">`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:140: <h3 className="text-sm font-bold text-gray-900">{title}</h3>`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:141: <p className="text-[11px] text-gray-500">{subtitle}</p>`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:147: className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:157: <label className="font-bold text-gray-700 block mb-1">Responsable de la entrega</label>`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:173: <label className="font-bold text-gray-700 block mb-1">Documento de Identidad (C.C.)</label>`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:187: <label className="font-bold text-gray-700 flex items-center gap-1.5">`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:220: <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-gray-300 font-medium text-xs">`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:225: <p className="text-[10px] text-gray-400 mt-1 italic">`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:232: <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-gray-50  ">`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:236: className="px-4 py-2 rounded-xl text-gray-600 font-bold hover:bg-gray-200/60 cursor-pointer"`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:267: className={'px-5 py-2 rounded-xl text-white font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer ${`
- `src/modules/inventory/components/BomExtractorModal.tsx:98: <div className="w-full max-w-3xl bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">`
- `src/modules/inventory/components/BomExtractorModal.tsx:106: <h3 className="text-sm font-bold text-gray-900">`
- `src/modules/inventory/components/BomExtractorModal.tsx:109: <p className="text-[11px] text-gray-500">`
- `src/modules/inventory/components/BomExtractorModal.tsx:117: className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"`
- `src/modules/inventory/components/BomExtractorModal.tsx:128: <p className="font-bold text-gray-700 text-sm">`
- `src/modules/inventory/components/BomExtractorModal.tsx:131: <p className="text-gray-400 text-xs mt-1">`
- `src/modules/inventory/components/BomExtractorModal.tsx:138: className="mt-3 text-xs text-gray-600 cursor-pointer file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file: file:bg-[#00668F] file:text-white file:font-bold file:cursor-pointer"`
- `src/modules/inventory/components/BomExtractorModal.tsx:152: className="px-6 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold inline-flex items-center gap-2 shadow-md cursor-pointer"`
- `src/modules/inventory/components/BomExtractorModal.tsx:163: <p className="font-bold text-gray-800 text-sm">`
- `src/modules/inventory/components/BomExtractorModal.tsx:166: <p className="text-gray-400 text-xs max-w-sm">`
- `src/modules/inventory/components/BomExtractorModal.tsx:183: <span className="text-[10px] text-gray-400 block font-medium">Ítems Extraídos</span>`
- `src/modules/inventory/components/BomExtractorModal.tsx:184: <span className="font-black text-lg text-gray-900">{bomResult.totalItems}</span>`
- `src/modules/inventory/components/BomExtractorModal.tsx:200: <div className="bg-[#161920] p-2.5 font-bold text-gray-600 text-[11px] grid grid-cols-12 gap-2">`
- `src/modules/inventory/components/BomExtractorModal.tsx:208: <div className="divide-y divide-gray-100 max-h-60 overflow-y-auto">`
- `src/modules/inventory/components/BomExtractorModal.tsx:213: <span className="text-gray-800 font-medium truncate block">{item.name}</span>`
- `src/modules/inventory/components/BomExtractorModal.tsx:215: <div className="col-span-2 text-center font-bold text-gray-700">`
- `src/modules/inventory/components/BomExtractorModal.tsx:218: <div className="col-span-2 text-center font-mono text-gray-600">`
- `src/modules/inventory/components/BomExtractorModal.tsx:232: <div className="col-span-2 text-right font-mono font-bold text-gray-900">`
- `src/modules/inventory/components/BomExtractorModal.tsx:251: <div className="flex items-center justify-between px-5 py-3.5 bg-gray-50  ">`
- `src/modules/inventory/components/BomExtractorModal.tsx:255: className="px-4 py-2 rounded-xl text-gray-600 font-bold hover:bg-gray-200/60 cursor-pointer"`
- `src/modules/inventory/components/BomExtractorModal.tsx:264: className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1.5 shadow-md cursor-pointer"`
- `src/modules/inventory/components/ClearInventoryModal.tsx:69: <div className="w-full max-w-lg bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">`
- `src/modules/inventory/components/ClearInventoryModal.tsx:117: <div className="space-y-2 text-slate-200 leading-relaxed bg-[#161920] p-3.5 rounded-xl  ">`
- `src/modules/inventory/components/ClearInventoryModal.tsx:187: className="mt-0.5 w-4 h-4 rounded text-rose-600  focus:ring-rose-500 cursor-pointer"`
- `src/modules/inventory/components/ClearInventoryModal.tsx:235: className={'px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-all ${`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:117: <div className="bg-[#1E222B] rounded-2xl p-8 sm:p-12    text-center flex flex-col items-center justify-center max-w-xl mx-auto my-6 space-y-4 shadow-2xs animate-in fade-in duration`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:118: <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-xs">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:131: className="px-5 py-2.5 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm active:scale-95 transition-all"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:139: className="px-4 py-2.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-all"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:151: <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:153: <span className="text-xs font-normal text-gray-500">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:157: <p className="text-xs text-gray-500">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:184: <Search className="absolute left-3 top-2.5 text-gray-400" size={15} />`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:216: <span className="text-xs font-semibold text-gray-500 flex items-center gap-1 shrink-0">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:275: <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-[#1E222B] text-gray-900 shadow-2xs">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:282: <span className="text-[10px] px-2 py-0.5 rounded-md bg-gray-200 text-gray-700 font-semibold capitalize">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:297: <h4 className="font-semibold text-gray-900 text-sm mt-1">{p.name}</h4>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:306: <button onClick={() => onSelectDetail(p)} title="Ver Ficha Completa del Artículo" className="p-2 rounded-xl text-sky-700 hover:text-sky-800 bg-[#1E222B] transition-colors cursor-po`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:309: <button onClick={() => onOpenQr(p)} title="Generar Etiqueta QR de Asignación por Proyecto" className="p-2 rounded-xl text-amber-600 hover:text-amber-700 bg-[#1E222B] transition-col`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:312: <button onClick={() => onOpenEdit(p)} title="Editar Ficha del Artículo" className="p-2 rounded-xl text-gray-500 hover:text-[#00668F] bg-[#1E222B] transition-colors cursor-pointer s`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:315: <button onClick={() => onRequestDelete(p)} title="Eliminar este artículo" className="p-2 rounded-xl text-gray-500 hover:text-rose-600 bg-[#1E222B] transition-colors cursor-pointer `
- `src/modules/inventory/components/InventoryCatalogTab.tsx:318: <button onClick={() => onQuickDispatch(p)} title="Despachar este artículo" className="p-2 rounded-xl text-emerald-700 hover:text-emerald-800 bg-[#1E222B] transition-colors cursor-p`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:324: <div className="grid grid-cols-2 gap-2 text-xs bg-[#1E222B] p-2.5 rounded-lg shadow-2xs">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:326: <span className="text-[10px] text-gray-400 block font-medium">Stock Disponible:</span>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:335: <span className="text-[10px] text-gray-500 font-bold">{p.unit}</span>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:337: <span className="text-[9px] text-gray-500 block mt-0.5" title="Físico: cantidad real en bodega | Res: unidades reservadas para proyectos">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:342: <span className="text-[10px] text-gray-400 block font-medium">Estado Stock:</span>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:354: <span className="text-[9px] text-gray-400 block mt-0.5">Mínimo: {p.minStock} {p.unit}</span>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:357: <span className="text-[10px] text-gray-400 block font-medium">Ubicación:</span>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:358: <span className="font-mono font-bold text-gray-900 text-xs block mt-0.5">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:367: <span className="text-[10px] text-gray-400 block font-medium">Valor Unitario:</span>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:369: <span className="text-gray-400 font-mono text-[10px] block">≈ {formatUSD(p.costPriceUSD)} USD</span>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:373: {p.observations && <p className="text-[11px] text-gray-500 italic px-1 line-clamp-2">{p.observations}</p>}`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:431: <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:61: className="absolute left-0 top-full mt-1 w-56 bg-[#1E222B]   rounded-xl shadow-xl z-50 p-2.5 text-xs font-normal text-left"`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:72: className="text-left px-2 py-1 rounded hover:bg-[#262B38] flex items-center justify-between font-medium text-slate-200"`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:75: <span className="text-[10px] text-slate-400 font-bold">↑</span>`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:83: className="text-left px-2 py-1 rounded hover:bg-[#262B38] flex items-center justify-between font-medium text-slate-200"`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:86: <span className="text-[10px] text-slate-400 font-bold">↓</span>`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:105: <label key={val} className="flex items-center gap-2 px-1 py-0.5 hover:bg-[#161920] rounded cursor-pointer text-slate-200">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:209: <div className="hidden md:block rounded-xl overflow-hidden bg-[#1E222B] w-full max-w-full min-w-0   shadow-2xs">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:230: <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:284: <span className="text-[10px] text-gray-400 font-medium pr-1">{p.unit}</span>`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:286: <div className="text-[9px] text-gray-500 mt-0.5" title="Físico: existencia en almacén | Res: apartado para proyectos activos">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:289: <div className="text-[8px] text-slate-400">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:297: <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-gray-100 text-gray-800">{p.unit}</span>`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:301: <span className="font-mono font-bold text-gray-900 bg-[#262B38] px-2 py-0.5 rounded-md inline-block">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:308: {p.purchaseYear && <div className="text-[10px] text-gray-400 mt-0.5 font-mono">Año: {p.purchaseYear}</div>}`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:312: <div className="font-mono font-bold text-gray-900 text-xs">{formatCOP(p.costPriceCOP)}</div>`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:313: <div className="text-[10px] text-gray-400 font-mono">≈ {formatUSD(p.costPriceUSD)} USD</div>`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:347: <button onClick={() => onSelectDetail(p)} title="Ver Ficha Técnica y Detalle Maestro" className="p-1.5 rounded-lg text-gray-400 hover:text-sky-700 hover:bg-sky-50 transition-colors`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:350: <button title="Solicitar Baja por Retazo, Merma o Daño" onClick={() => onOpenWriteOff(p)} className="p-1.5 rounded-lg text-gray-400 hover:text-rose-700 hover:bg-rose-50 transition-`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:356: <button onClick={() => onOpenQr(p)} title="Generar Etiqueta QR" className="p-1.5 rounded-lg text-gray-400 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:359: <button onClick={() => onOpenEdit(p)} title="Editar Ficha del Artículo" className="p-1.5 rounded-lg text-gray-400 hover:text-[#00668F] hover:bg-sky-50 transition-colors cursor-poin`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:362: <button onClick={() => onQuickDispatch(p)} title="Despachar a frente de obra" className="p-1.5 rounded-lg text-gray-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:395: <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-[#161920]   rounded-b-xl text-xs text-gray-600">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:397: Mostrando <span className="font-bold text-gray-900">{(currentPage - 1) * itemsPerPage + 1}</span> a{' '}`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:398: <span className="font-bold text-gray-900">{Math.min(currentPage * itemsPerPage, filteredTotal)}</span> de{' '}`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:399: <span className="font-bold text-gray-900">{filteredTotal}</span> artículos`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:405: className="px-3 py-1.5 rounded-lg   bg-[#1E222B] font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:409: <span className="font-semibold text-gray-800">Página {currentPage} de {totalPages}</span>`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:413: className="px-3 py-1.5 rounded-lg   bg-[#1E222B] font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:78: <span className="text-xs text-gray-400 font-mono">REM-OUT-2026</span>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:80: <h3 className="text-xl font-black text-gray-900 mt-1">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:83: <p className="text-xs text-gray-500">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:127: <label className="block text-[11px] font-bold text-slate-200 mb-1">Tipo de Salida *</label>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:172: <label className="block font-bold text-gray-700 mb-1">Fecha de Salida</label>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:183: <label className="block font-bold text-gray-700 mb-1">Fecha Estimada de Retorno</label>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:197: <h4 className="font-black text-sm text-gray-900">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:200: <p className="text-[11px] text-gray-400">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:231: <div key={item.id} className="bg-[#1E222B] p-3.5 rounded-2xl shadow-xs space-y-3">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:309: <label className="text-[10px] font-bold text-slate-200 block mb-1">Costo Aprobado COP</label>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:322: <span className="block text-[9px] text-slate-400 text-right mt-0.5">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:329: <span className="text-[10px] text-slate-400 font-bold uppercase">Subtotal Imputado</span>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:339: <div className="hidden md:block rounded-2xl overflow-hidden bg-[#1E222B] shadow-2xs w-full max-w-full min-w-0">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:342: <div className="grid grid-cols-12 bg-[#161920] p-2.5 font-bold text-gray-600 text-[11px] items-center">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:351: <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:392: <div className="col-span-1 text-center font-mono font-bold text-gray-700">{item.unit}</div>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:418: <span className="block text-[9px] text-slate-400 text-right mt-0.5">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:423: <div className="col-span-2 text-right font-mono font-bold text-gray-900 text-xs">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:451: <label className="block font-bold text-gray-700 mb-1">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:469: <span className="font-bold text-gray-900 block text-xs">Firma del Responsable de lo que sale</span>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:470: <p className="text-[11px] text-gray-500">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:492: className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#323846] hover:bg-[#323846] text-slate-200 cursor-pointer"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:501: className="px-3.5 py-2 rounded-xl bg-[#1E222B] hover:bg-sky-50 text-[#00668F]   text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:548: className="px-5 py-2.5 rounded-xl   text-gray-600 font-bold hover:bg-gray-50 cursor-pointer"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:554: className="px-6 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-black shadow-md transition-all cursor-pointer flex items-center gap-2"`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:271: <div className="w-full max-w-2xl bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:283: <p className="text-[11px] text-slate-300">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:404: <p className="font-bold text-slate-200 flex items-center justify-between text-[11px]">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:412: <thead className="bg-[#262B38] text-slate-200 font-bold   sticky top-0 text-[10px]">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:427: <tbody className="divide-y divide-slate-100 bg-[#1E222B]">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:474: className={'px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-all ${`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:40: <div className="w-full bg-[#1E222B] rounded-2xl p-4 shadow-2xs   space-y-3.5">`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:65: <Search size={14} className="absolute left-3 top-3 text-slate-400" />`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:117: <tbody className="divide-y divide-slate-100 text-slate-200">`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:125: <div className="text-[10px] text-slate-400">`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:162: <span className="text-slate-400">{log.previousStock}</span>`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:163: <span className="text-slate-300 mx-1">→</span>`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:199: <td colSpan={6} className="p-8 text-center text-slate-400">`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:62: <div className="bg-[#1E222B] rounded-2xl p-4 sm:p-5   shadow-2xs space-y-4">`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:77: className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:106: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:179: <span className="font-mono text-[10px] text-gray-500">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:203: <span className="text-[10px] text-gray-400 block font-medium">Proyecto STC:</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:217: <span className="font-semibold text-gray-900 truncate block">{rem.projectCode}</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:226: <span className="text-[10px] text-gray-400 block font-medium">Técnico Responsable:</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:227: <span className="font-medium text-gray-800 truncate block">{rem.responsibleTechnicianName}</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:230: <span className="text-[10px] text-gray-400 block font-medium">Fecha Salida:</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:231: <span className="text-gray-600 block">{rem.departureDate}</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:234: <span className="text-[10px] text-gray-400 block font-medium">Fecha Retorno:</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:235: <span className="text-gray-600 block">{rem.actualReturnDate || rem.expectedReturnDate}</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:240: <span className="text-gray-500 text-[11px] font-medium">Costo Consumido:</span>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:241: <span className="font-mono font-bold text-gray-900">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:264: <tbody className="divide-y divide-gray-100 text-gray-700">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:273: <td className="p-3 font-mono text-gray-600">{rem.returnRemissionNumber || 'Pendiente'}</td>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:274: <td className="p-3 font-semibold text-gray-900">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:303: <td className="p-3 font-medium text-gray-800">{rem.responsibleTechnicianName}</td>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:304: <td className="p-3 text-gray-500">{rem.departureDate}</td>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:305: <td className="p-3 text-gray-500">{rem.actualReturnDate || rem.expectedReturnDate}</td>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:431: <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:30: <div className="bg-[#1E222B] rounded-2xl shadow-2xl   max-w-lg w-full overflow-hidden">`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:34: <p className="text-[11px] text-slate-300 font-mono">SKU: {detailModalProduct.sku}</p>`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:39: className="text-slate-300 hover:text-white text-sm font-bold cursor-pointer"`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:51: <div key={r.id} className="text-slate-200 py-0.5">`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:60: <span className="font-bold text-slate-200 flex items-center gap-1.5">`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:86: <span className="text-[10px] text-slate-400 font-mono">{att.date}</span>`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:90: <div className="text-slate-400 italic py-2 text-center    rounded-lg">`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:97: <div className="w-full max-w-xl bg-[#1E222B] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-xs">`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:92: <div className="w-full max-w-xl bg-[#1E222B] rounded-t-[28px] sm:rounded-2xl shadow-2xl   max-h-[88vh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:98: <h3 className="text-base font-bold text-gray-900">`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:109: className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:118: className="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-200/60 text-sm font-bold cursor-pointer"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:129: <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Código de Referencia (SKU)</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:135: className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 font-bold focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:152: <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Descripción del Artículo</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:159: className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:176: <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Stock Disponible</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:189: className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 font-bold text-center focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:193: <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Stock Mínimo</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:200: className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 text-center focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:229: className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-900 font-bold focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:233: <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center text-xs">`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:250: className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-800 font-bold focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:282: <span className="text-xs font-bold text-gray-700 uppercase block">`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:287: <label className="font-bold text-gray-700 mb-1 flex items-center text-xs">Estado Físico / Materia</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:309: <label className="font-bold text-gray-700 mb-1 flex items-center text-xs">Fecha de Compra</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:314: className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-800 text-xs focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:319: <label className="font-bold text-gray-700 flex items-center text-xs">`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:339: className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-800 text-xs focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:346: <label className="font-bold text-gray-700 mb-1 flex items-center text-xs">Hoja de Seguridad (MSDS / Link)</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:352: className="w-full p-2.5 rounded-xl bg-[#1E222B]   text-gray-800 text-xs focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:356: <label className="font-bold text-slate-300 mb-1 flex items-center text-xs">Foto / Ficha Técnica PDF</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:395: <label className="font-bold text-gray-700 mb-1 min-h-[22px] flex items-center">Observaciones</label>`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:401: className="w-full p-2.5 rounded-xl bg-[#262B38] text-gray-800 focus:bg-[#1E222B] focus:outline-hidden"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:406: <div className="flex items-center justify-end gap-2 px-5 py-3 bg-gray-50   shrink-0">`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:410: className="px-4 py-2 rounded-xl text-gray-600 font-bold hover:bg-gray-200/70 cursor-pointer"`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:18: <div className="w-full max-w-3xl bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 text-xs">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:43: className="p-1.5 rounded-lg text-slate-400 hover:text-[#94A3B8] hover:bg-[#262B38] cursor-pointer"`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:92: <tbody className="divide-y divide-slate-100 text-slate-200">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:97: <span className="text-[10px] font-mono text-slate-400 block">{it.sku}</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:103: <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#262B38] text-slate-200 capitalize">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:122: <p className="text-slate-200 text-[11px] leading-relaxed">{remission.notes}</p>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:128: <p className="text-slate-200 text-[11px] leading-relaxed">{remission.returnNotes}</p>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:156: <p className="text-[11px] text-slate-400 italic py-3 text-center">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:181: <p className="text-[11px] text-slate-400 italic py-3 text-center">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:53: <span className="text-xs text-gray-400 font-mono">REM-IN-2026</span>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:66: <label className="block font-bold text-gray-700 text-xs">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:102: <label className="block font-bold text-gray-700 text-xs">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:133: <h4 className="font-black text-sm text-gray-900">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:159: <div key={item.id} className="bg-[#1E222B] p-4 rounded-2xl shadow-xs space-y-3">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:163: <span className="text-[10px] text-slate-400 font-mono block mt-0.5">{item.sku}</span>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:165: <span className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#262B38] text-slate-200">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:231: <span className="text-[10px] text-slate-400 font-medium">Costo Imputable:</span>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:240: <div className="hidden md:block rounded-2xl overflow-hidden bg-[#1E222B] shadow-2xs w-full max-w-full min-w-0">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:243: <div className="grid grid-cols-12 bg-[#161920] p-2.5 font-bold text-gray-600 text-[11px]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:264: <div className="divide-y divide-gray-100">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:278: <div className="font-bold text-gray-900">{item.name}</div>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:279: <div className="text-[10px] text-gray-400 font-mono">{item.sku}</div>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:285: <div className="col-span-1 text-center font-bold text-gray-700">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:387: className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#323846] hover:bg-[#323846] text-slate-200 cursor-pointer"`
- `src/modules/inventory/components/InventoryReturnTab.tsx:396: className="px-3.5 py-2 rounded-xl bg-[#1E222B] hover:bg-sky-50 text-[#00668F]   text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"`
- `src/modules/inventory/components/InventoryReturnTab.tsx:407: className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-2xs transition-all cursor-pointer flex items-center gap-2"`
- `src/modules/inventory/components/InventoryReturnTab.tsx:436: <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:168: <div className="bg-[#1E222B] w-full max-w-xl rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:219: <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 text-xs text-gray-800">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:223: <label className="block text-xs font-bold text-gray-700 mb-1">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:249: <span className="text-[11px] font-bold text-gray-500 uppercase block">Tramo Físico Identificado:</span>`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:251: <span className="font-mono font-bold text-gray-900 text-sm">{tramo.idTramo}</span>`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:261: <label className="block text-xs font-bold text-gray-700 mb-1">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:281: <label className="block text-xs font-bold text-gray-700 mb-1">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:303: <label className="block text-xs font-bold text-gray-700 mb-1">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:313: className="w-full p-2.5   rounded-xl font-bold bg-[#1E222B] focus:outline-hidden focus:ring-2 focus:ring-[#00668F]"`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:319: <label className="block text-xs font-bold text-gray-700 mb-1">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:326: className="w-full p-2.5   bg-gray-100 rounded-xl font-mono font-bold text-gray-600 cursor-not-allowed"`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:349: <span className="text-[10px] text-gray-500 mt-1 block">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:357: <label className="block text-xs font-bold text-gray-700 mb-1">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:388: <label className="block text-xs font-bold text-slate-300 mb-1">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:402: <label className="block text-xs font-bold text-slate-300 mb-1">`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:435: className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold transition-colors cursor-pointer"`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:442: className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm disabled:opacity-50"`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:104: <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:110: className="w-full pl-9 pr-3 py-2 text-xs   rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#00668F]"`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:147: className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-x`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:157: <Scissors size={32} className="mx-auto text-slate-300 mb-2" />`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:158: <h4 className="font-bold text-slate-200 text-sm">No hay solicitudes de baja registradas</h4>`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:159: <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:168: className="bg-[#1E222B] rounded-2xl   p-4 hover:shadow-xs transition-shadow flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:172: <span className="font-mono font-bold text-gray-900 bg-[#262B38] px-2 py-0.5 rounded text-[11px]">`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:257: className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-[#323846] disabled:cursor-not-allowed text-white font-bold text-xs transition-colors cursor-pointe`
- `src/modules/inventory/components/NameplateVisionModal.tsx:71: <div className="w-full max-w-2xl bg-[#1E222B] rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:79: <h3 className="text-sm font-bold text-gray-900">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:82: <p className="text-[11px] text-gray-500">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:90: className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 cursor-pointer"`
- `src/modules/inventory/components/NameplateVisionModal.tsx:105: className="max-h-48 mx-auto rounded-xl object-contain shadow-xs  "`
- `src/modules/inventory/components/NameplateVisionModal.tsx:123: <p className="font-bold text-gray-700 text-sm">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:126: <p className="text-gray-400 text-xs">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:149: className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold inline-flex items-center gap-2 shadow-md cursor-pointer"`
- `src/modules/inventory/components/NameplateVisionModal.tsx:160: <p className="font-bold text-gray-800 text-sm">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:163: <p className="text-gray-400 text-xs max-w-sm">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:181: <span className="text-[10px] text-gray-400 block font-medium">Serial Extraído</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:182: <span className="font-mono font-bold text-gray-900">{visionResult.serialNumber}</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:185: <span className="text-[10px] text-gray-400 block font-medium">Fabricante</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:186: <span className="font-bold text-gray-900">{visionResult.manufacturer}</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:189: <span className="text-[10px] text-gray-400 block font-medium">Código / Modelo</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:190: <span className="font-mono text-gray-800">{visionResult.modelCode}</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:193: <span className="text-[10px] text-gray-400 block font-medium">Confianza IA</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:199: <div className="p-2.5 bg-[#1E222B] rounded-xl   text-gray-700">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:200: <span className="font-bold text-gray-900 block mb-0.5">Especificaciones Detectadas:</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:212: <span className="font-mono font-bold text-xs text-gray-900">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:221: <span className="text-[10px] text-gray-500 block">Vencimiento Calibración</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:222: <span className="font-mono font-bold text-xs text-gray-800">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:233: <h4 className="font-bold text-gray-900 text-xs">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:236: <div className="divide-y divide-gray-100   rounded-xl overflow-hidden">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:241: <span className="font-bold text-gray-800">{twin.name}</span>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:242: <p className="text-[10px] text-gray-500 mt-0.5">{twin.compatibilityReason}</p>`
- `src/modules/inventory/components/NameplateVisionModal.tsx:254: <div className="flex items-center justify-end px-5 py-3.5 bg-gray-50  ">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:258: className="px-4 py-2 rounded-xl text-gray-600 font-bold hover:bg-gray-200/60 cursor-pointer"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:323: <div className="bg-[#1E222B] rounded-2xl   p-4 sm:p-5 shadow-xs">`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:343: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:367: className="p-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-slate-200 text-xs font-bold transition-all   cursor-pointer"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:387: <div className="mt-4 relative max-w-lg mx-auto bg-[#161920] rounded-2xl overflow-hidden  ] shadow-lg">`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:428: <ScanLine size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:434: className="w-full pl-10 pr-4 py-2.5 rounded-xl   text-xs font-mono font-bold text-[#F8FAFC] placeholder-slate-400 focus:outline-hidden focus:] focus:ring-1 focus:ring-[#00668F]"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:439: className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:449: <span className="text-[11px] font-bold text-slate-400 mr-1">Referencias frecuentes:</span>`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:459: className="px-2.5 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-slate-200 text-[11px] font-mono font-semibold transition-colors cursor-pointer"`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:127: <div className="bg-[#1E222B] w-full max-w-md rounded-2xl shadow-2xl   p-5 space-y-4">`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:133: <button type="button" onClick={() => setIsDispatchModalOpen(false)} className="text-slate-400 hover:text-[#94A3B8] cursor-pointer">`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:145: <label className="block text-xs font-bold text-slate-200 mb-1">Proyecto de Destino:</label>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:156: <label className="block text-xs font-bold text-slate-200 mb-1">Cantidad a Despachar:</label>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:171: <button type="button" onClick={handleExecuteDispatch} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs curs`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:181: <div className="bg-[#1E222B] w-full max-w-md rounded-2xl shadow-2xl   p-5 space-y-4">`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:187: <button type="button" onClick={() => setIsQuickEntryModalOpen(false)} className="text-slate-400 hover:text-[#94A3B8] cursor-pointer">`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:199: <label className="block text-xs font-bold text-slate-200 mb-1">Cantidad a Ingresar:</label>`

…y 102 más (sube --max para verlos).

## Colores fuera de la paleta oficial (392)

> Confirma si es un color de estado definido centralmente.

- `src/modules/inventory/components/AllocationQrModal.tsx:124: <div className="p-2 rounded-xl bg-amber-50 text-[#F39200]">`
- `src/modules/inventory/components/AllocationQrModal.tsx:153: <span className="font-mono font-black text-sm text-[#00668F] block">`
- `src/modules/inventory/components/AllocationQrModal.tsx:162: <span className="font-bold text-[#00668F]">{projectCode}</span>`
- `src/modules/inventory/components/AllocationQrModal.tsx:175: <div className="p-3 bg-[#161920] rounded-xl   text-[11px] text-[#94A3B8] space-y-1">`
- `src/modules/inventory/components/AllocationQrModal.tsx:176: <div className="font-bold flex items-center gap-1.5 text-[#F8FAFC]">`
- `src/modules/inventory/components/AllocationQrModal.tsx:177: <Tag size={13} className="text-[#00668F]" />`
- `src/modules/inventory/components/AllocationQrModal.tsx:199: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold flex items-center gap-1.5 shadow-md cursor-pointer"`
- `src/modules/inventory/components/AllocationQrModal.tsx:199: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold flex items-center gap-1.5 shadow-md cursor-pointer"`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:82: ctx.strokeStyle = '#005273';`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:136: <div className="p-2 rounded-xl bg-sky-50 text-[#00668F]">`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:269: ? 'bg-[#00668F] hover:bg-[#005073]'`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:269: ? 'bg-[#00668F] hover:bg-[#005073]'`
- `src/modules/inventory/components/BomExtractorModal.tsx:102: <div className="p-2 rounded-xl bg-sky-50 text-[#00668F]">`
- `src/modules/inventory/components/BomExtractorModal.tsx:127: <UploadCloud size={32} className="mx-auto text-[#00668F] mb-2" />`
- `src/modules/inventory/components/BomExtractorModal.tsx:138: className="mt-3 text-xs text-gray-600 cursor-pointer file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file: file:bg-[#00668F] file:text-white file:font-bold file:cursor-pointer"`
- `src/modules/inventory/components/BomExtractorModal.tsx:152: className="px-6 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold inline-flex items-center gap-2 shadow-md cursor-pointer"`
- `src/modules/inventory/components/BomExtractorModal.tsx:152: className="px-6 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold inline-flex items-center gap-2 shadow-md cursor-pointer"`
- `src/modules/inventory/components/BomExtractorModal.tsx:191: <span className="text-[10px] text-[#00668F] block font-medium">Costo Total Estimado</span>`
- `src/modules/inventory/components/BomExtractorModal.tsx:192: <span className="font-black text-lg text-[#00668F]">`
- `src/modules/inventory/components/BomExtractorModal.tsx:212: <span className="font-mono font-bold text-[#00668F] block">{item.skuSuggested}</span>`
- `src/modules/inventory/components/ClearInventoryModal.tsx:118: <p className="font-semibold text-[#F8FAFC]">`
- `src/modules/inventory/components/ClearInventoryModal.tsx:121: <ul className="list-disc pl-4 space-y-1 text-[#94A3B8]">`
- `src/modules/inventory/components/ClearInventoryModal.tsx:154: <li key={rem.id} className="px-2 py-1 rounded bg-[#161920] text-[#F8FAFC] flex justify-between">`
- `src/modules/inventory/components/ClearInventoryModal.tsx:156: <span className="text-[#94A3B8]">{rem.departureDate || ''}</span>`
- `src/modules/inventory/components/ClearInventoryModal.tsx:189: <span className="text-[#F8FAFC] font-medium">`
- `src/modules/inventory/components/ClearInventoryModal.tsx:196: <label className="block font-bold text-[#F8FAFC]">`
- `src/modules/inventory/components/ClearInventoryModal.tsx:208: : ' bg-[#1E222B] text-[#F8FAFC] focus:'`
- `src/modules/inventory/components/ClearInventoryModal.tsx:227: className="px-4 py-2 rounded-xl text-[#94A3B8] font-bold hover:bg-[#323846] text-xs cursor-pointer transition-colors disabled:opacity-50"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:122: <h4 className="text-base font-bold text-[#F8FAFC]">Catálogo de Inventario Vacío</h4>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:123: <p className="text-xs text-[#94A3B8] max-w-md mx-auto leading-relaxed">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:131: className="px-5 py-2.5 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm active:scale-95 transition-all"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:131: className="px-5 py-2.5 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-sm active:scale-95 transition-all"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:164: className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#323640] text-xs font-bold text-[#B0B7C3] shrink-0 "`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:164: className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#323640] text-xs font-bold text-[#B0B7C3] shrink-0 "`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:167: <DollarSign size={13} className="text-[#6EE7B7]" />`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:168: <span>TRM Hoy: <strong className="text-[#6EE7B7] font-mono">${formatTRM(currentTRM)}</strong></span>`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:176: className="p-1 hover:bg-[#3E4350] rounded-md text-[#B0B7C3] hover:text-[#FFFFFF] transition-colors cursor-pointer "`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:176: className="p-1 hover:bg-[#3E4350] rounded-md text-[#B0B7C3] hover:text-[#FFFFFF] transition-colors cursor-pointer "`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:176: className="p-1 hover:bg-[#3E4350] rounded-md text-[#B0B7C3] hover:text-[#FFFFFF] transition-colors cursor-pointer "`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:196: className="px-3.5 py-2 rounded-xl bg-[#19679E] hover:bg-[#1E78B8] text-white text-xs font-bold shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer "`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:196: className="px-3.5 py-2 rounded-xl bg-[#19679E] hover:bg-[#1E78B8] text-white text-xs font-bold shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer "`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:205: className="px-3.5 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-xs font-bold shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:227: ? 'bg-[#00668F] text-white shadow-xs'`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:239: <span className="text-[#94A3B8] font-medium">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:250: className="px-2.5 py-1 rounded-lg bg-sky-50 text-[#00668F] hover:bg-sky-100 transition-colors flex items-center gap-1 cursor-pointer font-bold text-[11px]"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:258: <div className="text-[11px] font-semibold text-[#94A3B8] shrink-0">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:259: Mostrando <strong className="text-[#F8FAFC]">{filteredProducts.length}</strong> de {products.length} artículos`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:278: <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-50 text-[#00668F]">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:312: <button onClick={() => onOpenEdit(p)} title="Editar Ficha del Artículo" className="p-2 rounded-xl text-gray-500 hover:text-[#00668F] bg-[#1E222B] transition-colors cursor-pointer s`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:408: <h4 className="text-xs font-bold text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:414: className="text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:414: className="text-xs text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:421: <thead className="bg-[#262B38] text-[#F8FAFC] font-bold text-[11px]">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:431: <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:434: <td colSpan={6} className="p-3 text-center text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:444: <td className="p-2 text-right font-mono text-[#94A3B8]">{Number(s.cantidadReservada ?? 0)}</td>`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:52: isActive ? 'text-[#00668F] font-black' : 'text-slate-400'`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:96: className="w-full px-2 py-1 text-xs   rounded-lg mb-2 focus:outline-hidden text-[#F8FAFC]"`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:116: className="rounded  text-[#00668F]"`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:134: className="text-[10px] bg-[#00668F] text-white px-2 py-0.5 rounded font-bold"`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:213: <tr className="bg-[#161920] text-[#94A3B8] font-bold text-[11px]">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:230: <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:238: <td className="p-3 font-mono font-bold text-[#F8FAFC] whitespace-nowrap">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:244: <td className="p-3 font-semibold text-[#F8FAFC] max-w-xs">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:253: <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 text-[9px] font-semibold text-[#94A3B8] bg-[#262B38] px-1.5 py-0.5 rounded capitali`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:271: <span className="whitespace-nowrap inline-flex items-center justify-center leading-none shrink-0 px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-50 text-[#00668F]">`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:280: className="px-2 py-1 text-center font-black text-xs rounded-lg bg-[#1E222B] text-[#F8FAFC]  "`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:353: <button onClick={() => onOpenTraceability(p)} className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#00668F] hover:bg-blue-50 transition-colors cursor-pointer" title="Ver Trazabil`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:353: <button onClick={() => onOpenTraceability(p)} className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#00668F] hover:bg-blue-50 transition-colors cursor-pointer" title="Ver Trazabil`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:359: <button onClick={() => onOpenEdit(p)} title="Editar Ficha del Artículo" className="p-1.5 rounded-lg text-gray-400 hover:text-[#00668F] hover:bg-sky-50 transition-colors cursor-poin`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:370: className="px-2 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-[10px] font-bold transition-colors cursor-pointer"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:75: <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#00668F]/10 text-[#00668F]">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:75: <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#00668F]/10 text-[#00668F]">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:131: { key: 'herramienta', label: 'Herramientas', activeCls: 'bg-[#00668F] text-white ]' },`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:132: { key: 'consumible', label: 'Consumibles', activeCls: 'bg-[#D97706] text-white ]' },`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:219: className="px-3.5 py-1.5 rounded-xl bg-sky-50 text-[#00668F] font-bold hover:bg-sky-100 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:235: <label className="text-[10px] font-bold text-[#94A3B8] block">Repuesto o Artículo</label>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:251: className="text-[10px] font-bold text-[#00668F] hover:underline inline-flex items-center gap-1 cursor-pointer"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:277: inputClassName="w-full h-11 px-3 text-xs rounded-xl bg-[#262B38] font-semibold text-[#F8FAFC]"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:294: <label className="text-[10px] font-bold text-[#00668F] block mb-1">Cant. a Despachar</label>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:304: <span className="text-xs font-bold text-[#94A3B8] shrink-0">{item.unit}</span>`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:330: <span className="font-mono font-black text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:385: className="p-2.5 rounded-xl bg-[#262B38] hover:bg-sky-50 text-[#94A3B8] hover:text-[#00668F] transition-colors shrink-0 cursor-pointer"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:385: className="p-2.5 rounded-xl bg-[#262B38] hover:bg-sky-50 text-[#94A3B8] hover:text-[#00668F] transition-colors shrink-0 cursor-pointer"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:465: <div className="p-2 rounded-xl bg-sky-100 text-[#00668F]">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:501: className="px-3.5 py-2 rounded-xl bg-[#1E222B] hover:bg-sky-50 text-[#00668F]   text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:511: <label className="block text-[11px] font-bold text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:515: <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-xs font-bold cursor-pointer transition-colors">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:529: <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#262B38] text-[11px] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:554: className="px-6 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-black shadow-md transition-all cursor-pointer flex items-center gap-2"`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:554: className="px-6 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-black shadow-md transition-all cursor-pointer flex items-center gap-2"`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:274: <div className="flex items-center justify-between px-5 py-4 bg-[#003650] text-white shrink-0">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:318: <p className="font-bold text-[#F8FAFC] text-sm">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:321: <p className="text-[#94A3B8] text-[11px]">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:352: <label className="font-bold text-[#F8FAFC] block">Modo de Importación:</label>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:358: ? '] bg-sky-50/50 text-[#003650]'`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:359: : ' bg-[#1E222B] text-[#94A3B8] hover:bg-[#161920]'`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:367: className="mt-0.5 text-[#00668F]"`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:371: <p className="text-[10px] text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:381: ? '] bg-sky-50/50 text-[#003650]'`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:382: : ' bg-[#1E222B] text-[#94A3B8] hover:bg-[#161920]'`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:390: className="mt-0.5 text-[#00668F]"`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:394: <p className="text-[10px] text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:430: <td className="p-2 font-mono font-bold text-[#F8FAFC] whitespace-nowrap">{it.sku}</td>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:431: <td className="p-2 font-medium text-[#F8FAFC] max-w-xs truncate" title={it.name}>{it.name}</td>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:437: <td className="p-2 text-center font-mono text-[#94A3B8] whitespace-nowrap">{it.unit}</td>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:439: <td className="p-2 text-[#94A3B8] whitespace-nowrap">{it.shelf}</td>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:440: <td className="p-2 text-center font-mono text-[#94A3B8] whitespace-nowrap">{it.totalEntradas}</td>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:441: <td className="p-2 text-center font-mono text-[#94A3B8] whitespace-nowrap">{it.totalSalidas}</td>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:442: <td className="p-2 text-right font-mono text-[#F8FAFC] font-semibold whitespace-nowrap">`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:445: <td className="p-2 text-center font-mono text-[#94A3B8] whitespace-nowrap">{it.purchaseYear || '-'}</td>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:446: <td className="p-2 text-[#94A3B8] max-w-xs truncate text-[10px]" title={it.observations}>`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:466: className="px-4 py-2 rounded-xl text-[#94A3B8] font-bold hover:bg-[#323846] text-xs cursor-pointer transition-colors"`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:476: ? 'bg-[#003650] hover:bg-[#00283c] text-white active:scale-95'`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:476: ? 'bg-[#003650] hover:bg-[#00283c] text-white active:scale-95'`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:43: <h4 className="font-bold text-sm text-[#F8FAFC]">Historial Detallado de Movimientos</h4>`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:44: <p className="text-[#94A3B8] text-[11px]">Control cronológico por código, responsable y origen</p>`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:71: className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#161920]   text-[#F8FAFC] text-xs focus:bg-[#1E222B] focus:outline-hidden focus:]"`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:99: inputClassName="p-2 rounded-xl bg-[#161920]   text-[#F8FAFC] text-xs font-semibold focus:outline-hidden"`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:107: <thead className="bg-[#161920] text-[#94A3B8] font-bold text-[11px] sticky top-0 z-10  ">`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:122: <div className="font-mono text-[10px] text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:135: <div className="font-bold text-[#F8FAFC]">{log.productName}</div>`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:136: <div className="text-[10px] font-mono text-[#00668F]">{log.productSku}</div>`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:137: <div className="text-[10px] text-[#94A3B8] mt-0.5 truncate max-w-[200px]" title={log.reason}>`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:164: <span className="font-bold text-[#F8FAFC]">{log.newStock}</span>`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:168: <div className="font-bold text-[#F8FAFC] text-[11px]">`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:172: <span className="text-[9px] px-1.5 py-0.5 bg-[#262B38] text-[#94A3B8] rounded font-mono">`
- `src/modules/inventory/components/InventoryForensicsTab.tsx:185: : 'bg-sky-50 text-[#00668F]  '`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:65: <span className="text-[10px] font-bold uppercase tracking-wider text-[#00668F] block">`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:68: <h2 className="text-xl font-black text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:86: className="px-3.5 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:106: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:106: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:153: : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:176: activeTab === 'dispatch' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:186: activeTab === 'return' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:196: activeTab === 'logistics' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:211: activeTab === 'writeoffs' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:221: activeTab === 'barcode' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'`
- `src/modules/inventory/components/InventoryHeaderBar.tsx:231: activeTab === 'audit' ? 'bg-[#0284C7] text-white' : 'bg-[#161920] text-[#94A3B8] hover:bg-[#262B38]'`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:157: <h3 className="text-lg font-bold text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:160: <p className="text-xs text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:175: <span className="font-mono font-bold text-xs text-[#00668F]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:211: className="font-semibold text-[#00668F] hover:underline flex items-center gap-1 group text-xs text-left"`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:272: <td className="p-3 font-mono font-bold text-[#00668F]">{rem.remissionNumber}</td>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:287: className="font-bold text-[#00668F] hover:underline flex items-center gap-1 group text-xs cursor-pointer"`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:323: <td className="p-3 text-right font-mono font-bold text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:349: <h3 className="text-base font-bold text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:352: <p className="text-xs text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:367: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Producto / Documento</label>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:373: className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] placeholder-[#94A3B8]/60"`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:373: className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] placeholder-[#94A3B8]/60"`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:397: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Desde</label>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:402: className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:406: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Hasta</label>`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:411: className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:418: <thead className="bg-[#262B38] text-[#F8FAFC] font-bold text-[11px]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:431: <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:434: <td colSpan={9} className="p-4 text-center text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:452: <td className="p-2.5 font-mono text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:46: <div className="font-bold text-[#003650] mb-1">Trazabilidad / Ubicación Actual:</div>`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:63: <label className="px-3 py-1.5 rounded-lg bg-[#00668F] hover:bg-[#005073] text-white font-bold cursor-pointer text-[11px]">`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:63: <label className="px-3 py-1.5 rounded-lg bg-[#00668F] hover:bg-[#005073] text-white font-bold cursor-pointer text-[11px]">`
- `src/modules/inventory/components/InventoryItemTraceabilityModal.tsx:85: <span className="font-semibold text-[#F8FAFC] truncate">{att.name}</span>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:104: <h3 className="text-sm font-bold text-[#F8FAFC]">Toma Física / Conteo Cíclico (NIIF NIC 2)</h3>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:105: <p className="text-[11px] text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:113: className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#262B38] cursor-pointer"`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:113: className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#262B38] cursor-pointer"`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:154: <span className="block text-[10px] text-[#94A3B8]">Stock en Sistema</span>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:155: <span className="font-mono font-bold text-sm text-[#F8FAFC]">{stockSistema}</span>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:158: <label className="block text-[10px] text-[#94A3B8] mb-0.5">Conteo Físico Real</label>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:166: className="w-full px-2 py-1 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono font-bold"`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:170: <span className="block text-[10px] text-[#94A3B8]">Diferencia (+/-)</span>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:173: diferencia > 0 ? 'text-emerald-400' : diferencia < 0 ? 'text-rose-400' : 'text-[#94A3B8]'`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:180: <span className="block text-[10px] text-[#94A3B8]">Impacto Valorizado</span>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:197: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Responsable del Conteo</label>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:203: className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:209: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Observaciones</label>`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:215: className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] placeholder-[#94A3B8]/60"`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:215: className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] placeholder-[#94A3B8]/60"`
- `src/modules/inventory/components/InventoryPhysicalCountModal.tsx:223: className="px-4 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] font-bold cursor-pointer"`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:95: <span className="text-[10px] font-bold text-[#00668F] uppercase tracking-wider block">`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:112: <Settings size={13} className="text-[#00668F]" />`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:358: <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-xs font-bold cursor-pointer">`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:417: className="px-5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-bold cursor-pointer disabled:opacity-50"`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:21: <div className="p-2 rounded-xl bg-[#262B38] text-[#00668F]  ">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:26: <h3 className="text-sm font-bold text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:35: <p className="text-[11px] text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:43: className="p-1.5 rounded-lg text-slate-400 hover:text-[#94A3B8] hover:bg-[#262B38] cursor-pointer"`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:52: <span className="text-[10px] text-[#94A3B8] block font-medium">Técnico Responsable</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:53: <span className="font-bold text-[#F8FAFC] block truncate mt-0.5">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:55: <span className="text-[10px] font-mono text-[#00668F]">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:61: <span className="text-[10px] text-[#94A3B8] block font-medium">Fecha de Salida</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:62: <span className="font-bold text-[#F8FAFC] block mt-0.5">{remission.departureDate}</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:65: <span className="text-[10px] text-[#94A3B8] block font-medium">Fecha Retorno</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:66: <span className="font-bold text-[#F8FAFC] block mt-0.5">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:71: <span className="text-[10px] text-[#94A3B8] block font-medium">Costo Consumido</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:72: <span className="font-bold font-mono text-[#00668F] block mt-0.5">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:79: <h4 className="font-bold text-[#F8FAFC] text-xs">Artículos Despachados y Conciliación:</h4>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:96: <span className="font-bold text-[#F8FAFC] block">{it.name}</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:107: <td className="p-2.5 text-right font-mono font-bold text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:121: <span className="text-[10px] text-[#94A3B8] font-bold block mb-1">Notas de Despacho:</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:127: <span className="text-[10px] text-[#94A3B8] font-bold block mb-1">Notas de Reingreso:</span>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:135: <h4 className="font-bold text-[#F8FAFC] text-xs">Firmas Digitales Estampadas:</h4>`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:138: <span className="text-[11px] font-bold text-[#F8FAFC] flex items-center gap-1.5">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:149: <div className="text-[10px] text-[#94A3B8] text-center">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:163: <span className="text-[11px] font-bold text-[#F8FAFC] flex items-center gap-1.5">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:174: <div className="text-[10px] text-[#94A3B8] text-center">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:192: <div className="text-[11px] text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:193: <span className="font-bold text-[#F8FAFC] block">Acta de Remisión / Soporte Adjunto</span>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:55: <h3 className="text-xl font-black text-[#F8FAFC] mt-1">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:58: <p className="text-xs text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:162: <h5 className="font-bold text-[#F8FAFC] text-xs">{item.name}</h5>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:172: <label className="text-[10px] font-bold text-[#00668F] block mb-1">Cant. Retornada</label>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:190: <span className="text-[10px] font-bold text-[#94A3B8] block mb-1">Diferencia</span>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:205: <label className="text-[10px] font-bold text-[#94A3B8] block mb-1">Estado al Regreso</label>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:226: inputClassName="w-full h-10 px-3 text-xs rounded-xl bg-[#262B38] font-semibold text-[#F8FAFC]"`
- `src/modules/inventory/components/InventoryReturnTab.tsx:232: <span className="text-xs font-black font-mono text-[#F8FAFC]">{formatCOP(costCOP)}</span>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:246: <div className="col-span-2 text-center font-black text-[#00668F]">Cant. Retornada</div>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:253: <div className="text-xs text-[#003650]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:280: <span className={'inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${(item as any).itemType === 'consumible' ? 'bg-amber-50 text-amber-700  ' : 'bg-blue-50 text-[#006`
- `src/modules/inventory/components/InventoryReturnTab.tsx:316: <div className="col-span-2 text-right font-mono font-black text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:350: <label className="block font-bold text-[#94A3B8] mb-1">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:364: <div className="p-2 rounded-xl bg-[#262B38] text-[#00668F]  ">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:368: <h5 className="font-bold text-[#F8FAFC] text-xs">Firma Digital de Recepción y Reingreso</h5>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:369: <p className="text-[11px] text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:396: className="px-3.5 py-2 rounded-xl bg-[#1E222B] hover:bg-sky-50 text-[#00668F]   text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"`
- `src/modules/inventory/components/InventoryReturnTab.tsx:415: <p className="text-xs text-[#94A3B8] py-6 text-center">No hay remisiones seleccionadas.</p>`
- `src/modules/inventory/components/InventoryReturnTab.tsx:420: <h4 className="text-sm font-bold text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:425: <thead className="bg-[#262B38] text-[#94A3B8] font-bold text-[11px]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:436: <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:445: <td colSpan={7} className="p-4 text-center text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryReturnTab.tsx:466: <td className="p-2.5 font-mono text-[#94A3B8]">`
- `src/modules/inventory/components/InventorySettingsTab.tsx:152: <h3 className="text-base font-bold text-[#F8FAFC]">Configuración y Catálogos de Inventario</h3>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:153: <p className="text-[11px] text-[#94A3B8]">`
- `src/modules/inventory/components/InventorySettingsTab.tsx:161: <div className="flex items-center gap-2 text-[#F8FAFC] font-bold">`
- `src/modules/inventory/components/InventorySettingsTab.tsx:167: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Nombre de Bodega</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:173: className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:177: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Responsable</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:183: className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:187: <label className="flex items-center gap-1.5 text-[#94A3B8] cursor-pointer pb-2">`
- `src/modules/inventory/components/InventorySettingsTab.tsx:209: <span className="font-bold text-[#F8FAFC]">{w.name}</span>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:210: <span className="text-[#94A3B8] ml-2">({w.responsable || 'Sin responsable'})</span>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:233: <label className="block text-xs font-bold text-[#F8FAFC]">Categorías de Productos</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:240: className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:256: <span key={c} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventorySettingsTab.tsx:271: <label className="block text-xs font-bold text-[#F8FAFC]">Unidades de Medida</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:278: className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:294: <span key={u} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventorySettingsTab.tsx:309: <label className="block text-xs font-bold text-[#F8FAFC]">Motivos de Baja y Ajuste</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:316: className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:332: <span key={m} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#262B38] text-[#F8FAFC]">`
- `src/modules/inventory/components/InventorySettingsTab.tsx:349: <span className="block text-xs font-bold text-[#F8FAFC]">Parámetros Globales de Inventario</span>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:352: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Días Alerta Calibración</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:357: className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:361: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Prefijo Remisiones</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:366: className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:370: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Prefijo Bajas</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:375: className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventorySettingsTab.tsx:379: <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Prefijo Ajustes</label>`
- `src/modules/inventory/components/InventorySettingsTab.tsx:384: className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:313: className="w-full p-2.5   rounded-xl font-bold bg-[#1E222B] focus:outline-hidden focus:ring-2 focus:ring-[#00668F]"`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:406: <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-xs font-bold cursor-pointer">`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:110: className="w-full pl-9 pr-3 py-2 text-xs   rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#00668F]"`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:156: <div className="bg-[#1E222B] rounded-2xl   p-8 text-center text-[#94A3B8]">`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:188: <span className="text-[11px] font-semibold text-[#94A3B8] flex items-center gap-1">`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:193: <div className="font-bold text-[#F8FAFC] text-sm">`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:194: {sol.productName} <span className="font-mono text-xs text-[#94A3B8]">({sol.productSku})</span>`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:197: <div className="flex items-center gap-4 text-[#94A3B8] flex-wrap text-[11px]">`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:199: Cantidad: <strong className="text-[#F8FAFC]">{sol.cantidad} {sol.unidad}</strong>`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:209: Impacto: <strong className="text-[#F8FAFC] font-mono">{formatCOP(sol.valorEstimadoCOP)}</strong>`
- `src/modules/inventory/components/InventoryWriteOffsTab.tsx:213: <p className="text-[#94A3B8] italic bg-[#161920] p-2 rounded-lg mt-1">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:108: <label className="text-xs font-bold text-[#00668F] hover:underline cursor-pointer">`
- `src/modules/inventory/components/NameplateVisionModal.tsx:240: <span className="font-mono font-bold text-[#00668F] text-xs mr-2">{twin.sku}</span>`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:326: <h3 className="text-lg font-bold text-[#F8FAFC] flex items-center gap-2 flex-wrap">`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:327: <Barcode className="text-[#00668F]" size={22} />`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:333: <p className="text-xs text-[#94A3B8] mt-0.5">`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:343: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:343: className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 cursor-pointer"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:406: <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_8px_#f43f5e] animate-pulse" />`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:434: className="w-full pl-10 pr-4 py-2.5 rounded-xl   text-xs font-mono font-bold text-[#F8FAFC] placeholder-slate-400 focus:outline-hidden focus:] focus:ring-1 focus:ring-[#00668F]"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:434: className="w-full pl-10 pr-4 py-2.5 rounded-xl   text-xs font-mono font-bold text-[#F8FAFC] placeholder-slate-400 focus:outline-hidden focus:] focus:ring-1 focus:ring-[#00668F]"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:439: className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:439: className="px-5 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer flex items-center gap-1.5"`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:131: <h4 className="font-bold text-sm text-[#F8FAFC]">Despachar a Proyecto STC</h4>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:133: <button type="button" onClick={() => setIsDispatchModalOpen(false)} className="text-slate-400 hover:text-[#94A3B8] cursor-pointer">`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:139: <span className="font-mono font-bold text-[#00668F]">{(scannedItem as any).sku}</span>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:140: <p className="font-bold text-[#F8FAFC]">{scannedItem.name}</p>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:141: <span className="text-[#94A3B8]">Disponible: {(scannedItem as any).availableStock} {(scannedItem as any).unit || 'unid'}</span>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:168: <button type="button" onClick={() => setIsDispatchModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-[#94A3B8] hover:bg-[#262B38] cursor-pointer">`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:184: <PlusCircle size={18} className="text-[#00668F]" />`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:185: <h4 className="font-bold text-sm text-[#F8FAFC]">Entrada Rápida a Bodega</h4>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:187: <button type="button" onClick={() => setIsQuickEntryModalOpen(false)} className="text-slate-400 hover:text-[#94A3B8] cursor-pointer">`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:193: <span className="font-mono font-bold text-[#00668F]">{(scannedItem as any).sku}</span>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:194: <p className="font-bold text-[#F8FAFC]">{scannedItem.name}</p>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:195: <span className="text-[#94A3B8]">Stock Actual: {(scannedItem as any).realStock} {(scannedItem as any).unit || 'unid'}</span>`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:237: <button type="button" onClick={() => setIsQuickEntryModalOpen(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-[#94A3B8] hover:bg-[#262B38] cursor-pointer">`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:240: <button type="button" onClick={handleExecuteQuickEntry} className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs cursor`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:240: <button type="button" onClick={handleExecuteQuickEntry} className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs cursor`
- `src/modules/inventory/components/OpticalScannerActionModals.tsx:253: <History size={18} className="text-[#00668F]" />`

…y 92 más (sube --max para verlos).

## Emojis (12)

> Solo iconos de Lucide React.

- `src/modules/inventory/components/BiometricSignatureModal.tsx:252: 🟢 Vigencia HSEQ al día para {emp.fullName}`
- `src/modules/inventory/components/BiometricSignatureModal.tsx:258: 🔴 Alerta HSEQ: {emp.fullName} tiene vencido: {expiredItems.join(', ')}`
- `src/modules/inventory/components/InventoryCatalogTab.tsx:346: ⚠️ STOCK BAJO`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:327: ? '🟠 < 2 meses'`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:329: ? '🔴 < 1 mes'`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:330: : '🟢 Vigente'}`
- `src/modules/inventory/components/InventoryReturnTab.tsx:209: itemState.condition === 'regular' ? '⚠️ Requiere Mantenimiento' :`
- `src/modules/inventory/components/InventoryReturnTab.tsx:210: itemState.condition === 'danado' ? '❌ Dañado' :`
- `src/modules/inventory/components/InventoryReturnTab.tsx:211: '📦 Consumido en Obra'`
- `src/modules/inventory/components/InventoryReturnTab.tsx:223: options={['✓ Buen Estado', '⚠️ Requiere Mantenimiento', '❌ Dañado', '📦 Consumido en Obra']}`
- `src/modules/inventory/components/InventoryReturnTab.tsx:281: {(item as any).itemType === 'consumible' ? '📦 Consumible (Retorno opcional)' : '🔧 Herramienta (Retorno obligatorio)'}`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:297: setScanMessage('⚠️ Código "${code}" no registrado en el inventario ni en herramientas STC.');`

## Texto N/A (2)

> No mostrar N/A si hay un dato calculable.

- `src/modules/inventory/components/ProductDetailModal.tsx:351: {product.totalEntradas !== undefined ? '${product.totalEntradas} ${product.unit}' : 'N/A'}`
- `src/modules/inventory/components/ProductDetailModal.tsx:360: {product.totalSalidas !== undefined ? '${product.totalSalidas} ${product.unit}' : 'N/A'}`

## Formateo de números/dinero fuera de formatCOP (16)

> Las cifras en pesos usan formatCOP.

- `src/modules/inventory/components/BomExtractorModal.tsx:193: ${bomResult.totalEstimatedCostUSD.toLocaleString()} USD`
- `src/modules/inventory/components/BomExtractorModal.tsx:233: ${item.totalCostUSD.toLocaleString()}`
- `src/modules/inventory/components/ClearInventoryModal.tsx:110: {productsCount.toLocaleString('es-CO')} artículos`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:323: Sugerido: ${(prod?.costPriceCOP || 0).toLocaleString()} COP`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:331: ${((item.qtyDispatched || 1) * (item.approvedCostCOP !== undefined ? item.approvedCostCOP : (item.unitCostCOP || 0))).toLocaleString()} COP`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:419: Sugerido: ${(prod?.costPriceCOP || 0).toLocaleString()} COP`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:424: ${((item.qtyDispatched || 1) * effectiveCostCOP).toLocaleString()} COP`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:342: Se identificaron <strong className="font-mono text-emerald-950 font-black text-sm">{parsedItems.length.toLocaleString('es-CO')} artículos</strong> listos para el ERP.`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:443: ${it.costPriceCOP.toLocaleString('es-CO')}`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:28: return dateObj.toLocaleString('es-CO', {`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:242: ${rem.totalConsumedValueUSD.toLocaleString()} USD`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:73: ${(remission.totalConsumedValueUSD || 0).toLocaleString()} USD`
- `src/modules/inventory/components/InventoryRemissionDetailModal.tsx:108: ${((it.qtyConsumed || 0) * (it.unitCostUSD || 0)).toLocaleString()} USD`
- `src/modules/inventory/components/OpticalScannerDetectedCard.tsx:106: ${Number((scannedItem as any).costPriceUSD || 0).toLocaleString()} USD`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:127: const usd = prod.costPriceUSD || Number((cop / (currentTRM || getStoredTRM())).toFixed(2));`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:172: const usd = it.unitPriceUSD || prod?.costPriceUSD || Number((cop / (currentTRM || getStoredTRM())).toFixed(2));`

## Archivos de más de 400 líneas (15)

> Candidatos a dividir por trabajo (no por tamaño) o a recortar con criterio ponytail.

- `src/modules/inventory/components/InventoryCatalogTab.tsx:1: 461 líneas`
- `src/modules/inventory/components/InventoryCatalogTable.tsx:1: 423 líneas`
- `src/modules/inventory/components/InventoryDispatchTab.tsx:1: 563 líneas`
- `src/modules/inventory/components/InventoryExcelUploadModal.tsx:1: 498 líneas`
- `src/modules/inventory/components/InventoryHistoryTab.tsx:1: 486 líneas`
- `src/modules/inventory/components/InventoryModalsSection.tsx:1: 464 líneas`
- `src/modules/inventory/components/InventoryProductFormModal.tsx:1: 427 líneas`
- `src/modules/inventory/components/InventoryReturnTab.tsx:1: 486 líneas`
- `src/modules/inventory/components/InventorySettingsTab.tsx:1: 412 líneas`
- `src/modules/inventory/components/InventoryWriteOffModal.tsx:1: 462 líneas`
- `src/modules/inventory/components/OpticalBarcodeScannerTab.tsx:1: 516 líneas`
- `src/modules/inventory/components/ProductDetailModal.tsx:1: 531 líneas`
- `src/modules/inventory/InventoryModule.tsx:1: 675 líneas`
- `src/modules/inventory/Sprint14LogisticsPanel.tsx:1: 598 líneas`
- `src/modules/inventory/useInventoryDispatchAndReturns.ts:1: 525 líneas`
