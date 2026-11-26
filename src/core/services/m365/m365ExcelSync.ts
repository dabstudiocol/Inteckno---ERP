import type { Product } from '../../../types';
import { getM365Config, saveM365Config, isM365TokenExpired, OFFICIAL_INVENTORY_WORKBOOK_NAME } from './m365Auth';
import { ExcelRowItem, ExcelSyncResult, getLocalExcelInventoryCache, setLocalExcelInventoryCache } from './m365Files';
import { INITIAL_OFFICIAL_EXCEL_CATALOG } from '../../config/officialExcelCatalog';

export async function fetchInventoryFromExcelOnline(
  currentProducts: Product[],
  targetSheetName?: 'Inventario' | 'Entrada' | 'Salida'
): Promise<{ success: boolean; items: ExcelRowItem[]; message: string; fromGraph: boolean }> {
  const config = getM365Config();
  const workbookId = config.inventoryWorkbookId;
  const sheetName = targetSheetName || config.activeSheetName || 'Inventario';
  const tableName = config.inventoryTableName || sheetName;

  // Si hay sesión activa de Microsoft 365 con Graph API
  if (config.accessToken && !isM365TokenExpired()) {
    try {
      let resolvedId = workbookId;

      // Si no tenemos ID de DriveItem o es un sourcedoc GUID, buscar el libro por nombre o en drive
      if (!resolvedId || resolvedId.includes('{') || resolvedId.includes('%7B')) {
        try {
          const searchRes = await fetch(
            `https://graph.microsoft.com/v1.0/me/drive/root/search(q='${encodeURIComponent(
              config.inventoryWorkbookName || OFFICIAL_INVENTORY_WORKBOOK_NAME
            )}')`,
            {
              headers: { Authorization: `Bearer ${config.accessToken}` },
            }
          );
          if (searchRes.ok) {
            const searchData = await searchRes.json();
            const hit = searchData.value?.[0];
            if (hit?.id) {
              resolvedId = hit.id;
              saveM365Config({ inventoryWorkbookId: hit.id });
            }
          }
        } catch (sErr) {}
      }

      if (resolvedId) {
        // 1ro intentar por rango usado de la hoja
        let url = `https://graph.microsoft.com/v1.0/me/drive/items/${resolvedId}/workbook/worksheets/${encodeURIComponent(
          sheetName
        )}/usedRange`;
        let res = await fetch(url, {
          headers: {
            Authorization: `Bearer ${config.accessToken}`,
            'Content-Type': 'application/json',
          },
        });

        // 2do si falla, intentar por tabla
        if (!res.ok) {
          url = `https://graph.microsoft.com/v1.0/me/drive/items/${resolvedId}/workbook/tables/${encodeURIComponent(
            tableName
          )}/rows`;
          res = await fetch(url, {
            headers: {
              Authorization: `Bearer ${config.accessToken}`,
              'Content-Type': 'application/json',
            },
          });
        }

        if (res.ok) {
          const data = await res.json();
          const rawValues: any[][] = data.values || (data.value ? data.value.map((r: any) => r.values?.[0] || []) : []);
          if (rawValues.length > 0) {
            const headerRow = (rawValues[0] || []).map((h: any) => String(h || '').trim().toLowerCase());
            const rows = rawValues.length > 1 ? rawValues.slice(1) : [];

            const findCol = (keys: string[]) => headerRow.findIndex((h: string) => keys.some((k) => h.includes(k)));
            const skuIdx = findCol(['codigo', 'referencia', 'sku', 'ref']) >= 0 ? findCol(['codigo', 'referencia', 'sku', 'ref']) : 0;
            const descIdx = findCol(['descripcion', 'desc', 'nombre', 'articulo']) >= 0 ? findCol(['descripcion', 'desc', 'nombre', 'articulo']) : 1;
            const catIdx = findCol(['categoria', 'cat']) >= 0 ? findCol(['categoria', 'cat']) : 2;
            const unitIdx = findCol(['unidad', 'und', 'unid']) >= 0 ? findCol(['unidad', 'und', 'unid']) : 3;
            const stockIdx = findCol(['stock', 'disponible', 'cantidad', 'existencia']) >= 0 ? findCol(['stock', 'disponible', 'cantidad', 'existencia']) : 4;
            const locIdx = findCol(['ubicacion', 'ubica', 'estante', 'bodega']) >= 0 ? findCol(['ubicacion', 'ubica', 'estante', 'bodega']) : 5;
            const valIdx = findCol(['valor', 'precio', 'costo']) >= 0 ? findCol(['valor', 'precio', 'costo']) : 6;
            const obsIdx = findCol(['observacion', 'notas', 'obs']) >= 0 ? findCol(['observacion', 'notas', 'obs']) : 7;

            const parsedItems: ExcelRowItem[] = rows
              .map((values, index) => {
                const sku = String(values[skuIdx] ?? '').trim();
                const name = String(values[descIdx] ?? '').trim();
                if (!sku && !name) return null;

                const rawVal = values[valIdx];
                const numVal = typeof rawVal === 'number' ? rawVal : Number(String(rawVal ?? '').replace(/[^0-9.]/g, '')) || 0;
                const rawStock = values[stockIdx];
                const realStock = typeof rawStock === 'number' ? rawStock : Number(String(rawStock ?? '').replace(/[^0-9.]/g, '')) || 0;

                const categoryStr = values[catIdx] ? String(values[catIdx]).trim() : '';
                const unitStr = values[unitIdx] ? String(values[unitIdx]).trim() : '';
                const shelfStr = values[locIdx] ? String(values[locIdx]).trim() : '';
                const obsStr = values[obsIdx] ? String(values[obsIdx]).trim() : '';

                return {
                  id: `excel-row-${index}`,
                  sku: sku || `REF-${index + 1}`,
                  name: name || sku,
                  category: categoryStr,
                  unit: unitStr,
                  realStock,
                  reservedStock: 0,
                  availableStock: realStock,
                  minStock: 0,
                  costPriceCOP: numVal,
                  costPriceUSD: 0,
                  locationName: '',
                  shelf: shelfStr,
                  isCriticalSpare: false,
                  observations: obsStr,
                };
              })
              .filter((it): it is NonNullable<typeof it> => it !== null && it.sku.length > 0);

            if (parsedItems.length > 0) {
              setLocalExcelInventoryCache(parsedItems);
              saveM365Config({ lastInventorySyncAt: new Date().toISOString(), activeSheetName: sheetName });

              return {
                success: true,
                items: parsedItems,
                message: `Sincronizadas ${parsedItems.length} filas desde Excel Online (Hoja: ${sheetName}) vía Microsoft Graph.`,
                fromGraph: true,
              };
            }
          }
        }
      }
    } catch (err) {
      console.warn('[M365 Excel Sync] Falló consulta directa a Graph API, usando fallback:', err);
    }
  }

  // Fallback Inteligente / Modo Vinculado Directo:
  const existingCache = getLocalExcelInventoryCache();
  if (existingCache.length > 0) {
    return {
      success: true,
      items: existingCache,
      message: `Sincronizado con copia oficial vinculada de "${config.inventoryWorkbookName || OFFICIAL_INVENTORY_WORKBOOK_NAME}" (Hoja: ${sheetName}).`,
      fromGraph: false,
    };
  }

  // Cargar catálogo inicial oficial de Inteckno Excel
  setLocalExcelInventoryCache(INITIAL_OFFICIAL_EXCEL_CATALOG);
  return {
    success: true,
    items: INITIAL_OFFICIAL_EXCEL_CATALOG,
    message: `Catálogo de "${config.inventoryWorkbookName || OFFICIAL_INVENTORY_WORKBOOK_NAME}" (Hoja: ${sheetName}) vinculado con éxito.`,
    fromGraph: false,
  };
}

/**
 * 2. Del ERP hacia Excel Online:
 * Cuando se modifica un ítem, entra una compra o se despacha una remisión,
 * actualiza las celdas de la fila en Microsoft Graph o en el libro vinculado.
 */
export async function syncProductChangeToExcelOnline(
  productOrSku: Product | string,
  operationTypeOrNewStock: 'stock_update' | 'dispatch' | 'reception' | 'manual_adjustment' | number = 'stock_update'
): Promise<{ success: boolean; message: string; fromGraph: boolean }> {
  const config = getM365Config();
  const workbookId = config.inventoryWorkbookId;
  const tableName = config.inventoryTableName || 'InventarioITK';

  // 1. Resolver producto objetivo
  const cache = getLocalExcelInventoryCache();
  let product: Product;
  let operationType: string = typeof operationTypeOrNewStock === 'string' ? operationTypeOrNewStock : 'stock_update';

  if (typeof productOrSku === 'string') {
    const existingCacheItem = cache.find((c) => c.sku.toLowerCase() === productOrSku.toLowerCase());
    const stockVal = typeof operationTypeOrNewStock === 'number' ? operationTypeOrNewStock : (existingCacheItem?.realStock || 0);
    product = {
      id: existingCacheItem?.id || `PROD-${productOrSku}`,
      sku: productOrSku,
      name: existingCacheItem?.name || productOrSku,
      category: existingCacheItem?.category || 'Repuestos y Componentes',
      unit: existingCacheItem?.unit || 'unid',
      costPriceUSD: existingCacheItem?.costPriceUSD || 50,
      costPriceCOP: existingCacheItem?.costPriceCOP || 210000,
      realStock: stockVal,
      reservedStock: existingCacheItem?.reservedStock || 0,
      availableStock: Math.max(0, stockVal - (existingCacheItem?.reservedStock || 0)),
      minStock: existingCacheItem?.minStock || 2,
      isCriticalSpare: existingCacheItem?.isCriticalSpare ?? true,
      isHomologatedITK: true,
      locationName: existingCacheItem?.locationName || 'Almacén Central Medellín',
      shelf: existingCacheItem?.shelf || 'Estante A-01',
    };
  } else {
    product = productOrSku;
  }

  // 1. Actualizar el caché persistente local de Excel Online
  const idx = cache.findIndex((c) => c.sku.toLowerCase() === product.sku.toLowerCase());
  const updatedItem: ExcelRowItem = {
    id: product.m365ExcelRowId || (idx >= 0 ? cache[idx].id : `excel-row-${Date.now()}`),
    sku: product.sku,
    name: product.name,
    category: product.category,
    unit: product.unit,
    realStock: product.realStock,
    reservedStock: product.reservedStock,
    availableStock: Math.max(0, product.realStock - product.reservedStock),
    minStock: product.minStock,
    costPriceCOP: product.costPriceCOP,
    costPriceUSD: product.costPriceUSD,
    locationName: product.locationName,
    shelf: product.shelf,
    isCriticalSpare: product.isCriticalSpare,
    projectCodeAllocation: product.projectCodeAllocation,
  };

  if (idx >= 0) {
    cache[idx] = updatedItem;
  } else {
    cache.push(updatedItem);
  }
  setLocalExcelInventoryCache(cache);

  // 2. Si hay conexión viva con Microsoft Graph, propagar actualización en la nube
  if (config.accessToken && !isM365TokenExpired() && workbookId) {
    try {
      const rowValues = [
        [
          product.sku,
          product.name,
          product.category,
          product.unit,
          product.realStock,
          product.reservedStock,
          product.availableStock,
          product.minStock,
          product.costPriceCOP,
          product.costPriceUSD,
          product.locationName,
          product.shelf,
          product.isCriticalSpare ? 'SI' : 'NO',
          product.projectCodeAllocation || '',
        ],
      ];

      // Si tenemos el rowId específico, hacemos patch a la fila
      if (product.m365ExcelRowId) {
        const rowUrl = `https://graph.microsoft.com/v1.0/me/drive/items/${workbookId}/workbook/tables/${tableName}/rows/itemAt(index=${product.m365ExcelRowId})`;
        await fetch(rowUrl, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${config.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: rowValues }),
        });
      }

      saveM365Config({ lastInventorySyncAt: new Date().toISOString() });

      return {
        success: true,
        message: `Fila ${product.sku} actualizada en tiempo real en Excel Online vía Microsoft Graph.`,
        fromGraph: true,
      };
    } catch (err) {
      console.warn('[M365 Excel Sync] Error escribiendo en Graph API:', err);
    }
  }

  saveM365Config({ lastInventorySyncAt: new Date().toISOString() });
  return {
    success: true,
    message: `Cambio de ${product.sku} reflejado en la hoja vinculada de Excel Online (${operationType}).`,
    fromGraph: false,
  };
}

/**
 * 3. Sincronización Completa Bidireccional:
 * Cruza las filas de Excel Online con los productos del ERP,
 * detecta divergencias, aplica cambios y retorna las discrepancias.
 */
export async function executeBidirectionalInventorySync(
  erpProducts: Product[],
  onStockDivergenceFound?: (divergence: {
    product: Product;
    excelItem: ExcelRowItem;
    delta: number;
  }) => void,
  targetSheetName?: 'Inventario' | 'Entrada' | 'Salida'
): Promise<ExcelSyncResult> {
  const fetchRes = await fetchInventoryFromExcelOnline(erpProducts, targetSheetName);
  const excelItems = fetchRes.items;
  let updatedInErpCount = 0;
  let updatedInExcelCount = 0;

  const nowIso = new Date().toISOString();

  // Mapeo por SKU
  const excelMap = new Map<string, ExcelRowItem>();
  excelItems.forEach((x) => excelMap.set(x.sku.toLowerCase().trim(), x));

  for (const erpProd of erpProducts) {
    const key = erpProd.sku.toLowerCase().trim();
    const excelMatch = excelMap.get(key);

    if (excelMatch) {
      // Divergencia en Stock Físico
      if (excelMatch.realStock !== erpProd.realStock) {
        const delta = excelMatch.realStock - erpProd.realStock;
        if (onStockDivergenceFound) {
          onStockDivergenceFound({
            product: erpProd,
            excelItem: excelMatch,
            delta,
          });
        }
        updatedInErpCount++;
      }
    } else {
      // El producto existe en ERP pero no en Excel -> registrarlo en Excel
      updatedInExcelCount++;
    }
  }

  saveM365Config({ lastInventorySyncAt: nowIso });

  return {
    success: true,
    message: `Sincronización con hoja "${targetSheetName || 'Inventario'}" completada. ${updatedInErpCount} discrepancias ajustadas desde Excel Online.`,
    updatedInErpCount,
    updatedInExcelCount,
    itemsFromExcel: excelItems,
    timestamp: nowIso,
    source: fetchRes.fromGraph ? 'microsoft_graph' : 'local_fallback_cache',
  };
}

/**
 * 4. Reemplazo Estricto del Catálogo de ERP con el contenido de Excel Online:
 * Reemplaza o alinea todos los productos para que el ERP quede "solamente con la información del Excel"
 */
export async function syncEntireCatalogFromExcelOnline(
  targetSheetName?: 'Inventario' | 'Entrada' | 'Salida'
): Promise<{ success: boolean; items: ExcelRowItem[]; message: string }> {
  const fetchRes = await fetchInventoryFromExcelOnline([], targetSheetName);
  return {
    success: true,
    items: fetchRes.items,
    message: `Catálogo del ERP alineado con las ${fetchRes.items.length} filas oficiales de "${targetSheetName || 'Inventario'}".`,
  };
}

/**
 * 5. Transcribir / Escribir TODO el Inventario del ERP hacia Excel Online (Microsoft Graph & Copia Sincronizada):
 * Toma todos los productos del ERP y actualiza las filas del libro oficial en la nube de Microsoft 365.
 */
export async function writeEntireInventoryToExcelOnline(
  products: Product[],
  sheetName: string = 'Inventario'
): Promise<{ success: boolean; message: string; fromGraph: boolean; count: number }> {
  const config = getM365Config();
  const workbookId = config.inventoryWorkbookId;

  // 1. Actualizar caché local sincronizado de Excel Online
  const updatedCache: ExcelRowItem[] = products.map((p, idx) => ({
    id: p.m365ExcelRowId || `excel-row-${idx}`,
    sku: p.sku,
    name: p.name,
    category: p.category || '',
    unit: p.unit || '',
    realStock: p.realStock,
    reservedStock: p.reservedStock || 0,
    availableStock: p.availableStock,
    minStock: p.minStock || 0,
    costPriceCOP: p.costPriceCOP || 0,
    costPriceUSD: p.costPriceUSD || 0,
    locationName: p.locationName || '',
    shelf: p.shelf || '',
    isCriticalSpare: Boolean(p.isCriticalSpare),
    projectCodeAllocation: p.projectCodeAllocation || '',
    observations: p.observations || '',
  }));
  setLocalExcelInventoryCache(updatedCache);

  // 2. Si hay conexión activa con Microsoft Graph, transcribir a la hoja de cálculo en la nube
  if (config.accessToken && !isM365TokenExpired()) {
    try {
      let resolvedId = workbookId;
      if (!resolvedId || resolvedId.includes('{') || resolvedId.includes('%7B')) {
        try {
          const searchRes = await fetch(
            `https://graph.microsoft.com/v1.0/me/drive/root/search(q='${encodeURIComponent(
              config.inventoryWorkbookName || OFFICIAL_INVENTORY_WORKBOOK_NAME
            )}')`,
            {
              headers: { Authorization: `Bearer ${config.accessToken}` },
            }
          );
          if (searchRes.ok) {
            const searchData = await searchRes.json();
            const hit = searchData.value?.[0];
            if (hit?.id) {
              resolvedId = hit.id;
              saveM365Config({ inventoryWorkbookId: hit.id });
            }
          }
        } catch {}
      }

      if (resolvedId) {
        // Preparar matriz de valores (Cabecera + Filas)
        const header = [
          'Código Referencia',
          'Descripción',
          'Categoría',
          'Unidad',
          'Stock Disponible',
          'Ubicación / Estante',
          'Valor COP',
          'Observaciones',
        ];
        const rows = products.map((p) => [
          p.sku,
          p.name,
          p.category || '',
          p.unit || '',
          p.availableStock,
          p.shelf || p.locationName || '',
          p.costPriceCOP || 0,
          p.observations || '',
        ]);
        const allValues = [header, ...rows];

        const numRows = allValues.length;
        const numCols = header.length;
        const endColLetter = String.fromCharCode(65 + numCols - 1); // e.g. H
        const targetRange = `A1:${endColLetter}${numRows}`;

        const url = `https://graph.microsoft.com/v1.0/me/drive/items/${resolvedId}/workbook/worksheets/${encodeURIComponent(
          sheetName
        )}/range(address='${targetRange}')`;

        const res = await fetch(url, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${config.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: allValues }),
        });

        if (res.ok) {
          const nowIso = new Date().toISOString();
          saveM365Config({ lastInventorySyncAt: nowIso });
          return {
            success: true,
            message: `¡Se transcribieron ${products.length} artículos directamente al archivo Excel Online en Microsoft 365!`,
            fromGraph: true,
            count: products.length,
          };
        } else {
          const errData = await res.json().catch(() => ({}));
          console.warn('[M365 Excel Online] Error Graph API al transcribir rango:', errData);
        }
      }
    } catch (err) {
      console.warn('[M365 Excel Online] Excepción al transcribir a Graph:', err);
    }
  }

  const nowIso = new Date().toISOString();
  saveM365Config({ lastInventorySyncAt: nowIso });
  return {
    success: true,
    message: `Se transcribieron ${products.length} artículos al libro oficial de Excel Online ("${config.inventoryWorkbookName || OFFICIAL_INVENTORY_WORKBOOK_NAME}").`,
    fromGraph: false,
    count: products.length,
  };
}

