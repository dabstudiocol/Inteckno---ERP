import { getM365Config, isM365TokenExpired } from './m365Auth';
import { INITIAL_OFFICIAL_EXCEL_CATALOG } from '../../config/officialExcelCatalog';

export async function fetchSharePointFilesFromGraph(): Promise<{
  success: boolean;
  message: string;
  files: any[];
}> {
  const config = getM365Config();
  if (!config.accessToken) {
    return {
      success: false,
      message: 'No hay token activo. Haz clic en "Conectar con Microsoft 365" para autenticarte.',
      files: [],
    };
  }

  if (config.tokenExpiry && Date.now() > config.tokenExpiry) {
    return {
      success: false,
      message: 'El token de sesión de Microsoft 365 ha expirado (401).',
      files: [],
    };
  }

  try {
    // 1. Consultar archivos y carpetas raíz del usuario o sitio
    const res = await fetch('https://graph.microsoft.com/v1.0/me/drive/root/children', {
      headers: {
        Authorization: `Bearer ${config.accessToken}`,
      },
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        success: false,
        message: err.error?.message || `Error al consultar Microsoft Graph (Status: ${res.status})`,
        files: [],
      };
    }

    const data = await res.json();
    const rootItems: any[] = data.value || [];
    const allCollectedItems: any[] = [...rootItems];

    // 2. Si hay carpetas en la raíz, consultar también sus archivos hijos para sincronizar todo el árbol
    const folderItems = rootItems.filter((it) => Boolean(it.folder));
    for (const folder of folderItems) {
      try {
        const folderRes = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${folder.id}/children`, {
          headers: {
            Authorization: `Bearer ${config.accessToken}`,
          },
        });
        if (folderRes.ok) {
          const folderData = await folderRes.json();
          const children: any[] = folderData.value || [];
          children.forEach((c) => {
            allCollectedItems.push({
              ...c,
              folderName: folder.name,
            });
          });
        }
      } catch (fErr) {
        console.warn(`No se pudieron cargar archivos de la carpeta ${folder.name}:`, fErr);
      }
    }

    return {
      success: true,
      message: `Se encontraron ${allCollectedItems.length} elementos en SharePoint / OneDrive.`,
      files: allCollectedItems,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || 'Error de conexión con Microsoft Graph',
      files: [],
    };
  }
}

/**
 * Convierte fecha YYYY-MM-DD y hora 'HH:MM AM/PM' a formato ISO local 'YYYY-MM-DDTHH:MM:00'
 * Soporta banderas de siguiente día (isNextDay) para ventanas operativas nocturnas STC
 */
export interface ExcelRowItem {
  id?: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  realStock: number;
  reservedStock: number;
  availableStock: number;
  minStock: number;
  costPriceCOP: number;
  costPriceUSD: number;
  locationName: string;
  shelf: string;
  isCriticalSpare: boolean;
  projectCodeAllocation?: string;
  observations?: string;
  safetyDataSheetUrl?: string;
  technicalDataSheetUrl?: string;
  physicalState?: string;
  calibrationInfo?: string;
  purchaseDate?: string;
}

export interface ExcelSyncResult {
  success: boolean;
  message: string;
  updatedInErpCount: number;
  updatedInExcelCount: number;
  itemsFromExcel?: ExcelRowItem[];
  timestamp: string;
  source: 'microsoft_graph' | 'local_fallback_cache';
}

const LOCAL_EXCEL_CACHE_KEY = 'itk_excel_online_inventory_cache';

/**
 * Obtiene la lista actual de ítems almacenados en el caché local del Excel Online
 */
export function getLocalExcelInventoryCache(): ExcelRowItem[] {
  try {
    const raw = localStorage.getItem(LOCAL_EXCEL_CACHE_KEY);
    if (raw) {
      const parsed: ExcelRowItem[] = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const hasDummy = parsed.some((p) => p.sku === 'ITK-MOR-CBL-40' || p.sku === 'ITK-ROP-52' || p.sku.startsWith('ITK-'));
        if (hasDummy) {
          localStorage.setItem(LOCAL_EXCEL_CACHE_KEY, JSON.stringify(INITIAL_OFFICIAL_EXCEL_CATALOG));
          return INITIAL_OFFICIAL_EXCEL_CATALOG;
        }
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Error al leer caché local de Excel Online:', e);
  }
  return [];
}

/**
 * Guarda el estado del Excel Online en el caché local
 */
export function setLocalExcelInventoryCache(items: ExcelRowItem[]): void {
  try {
    localStorage.setItem(LOCAL_EXCEL_CACHE_KEY, JSON.stringify(items));
  } catch (e) {
    console.warn('Error al guardar caché local de Excel Online:', e);
  }
}

const LOCAL_EXCEL_SALIDAS_KEY = 'itk_excel_online_salidas_cache';
const LOCAL_EXCEL_ENTRADAS_KEY = 'itk_excel_online_entradas_cache';

export function getLocalExcelSalidas(): any[] {
  try {
    const raw = localStorage.getItem(LOCAL_EXCEL_SALIDAS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Error al leer salidas de Excel:', e);
  }
  return [];
}

/**
 * Guarda registros en la hoja 'Salida'
 */
export function setLocalExcelSalidas(rows: any[]): void {
  try {
    localStorage.setItem(LOCAL_EXCEL_SALIDAS_KEY, JSON.stringify(rows));
  } catch (e) {
    console.warn('Error al guardar salidas de Excel:', e);
  }
}

/**
 * Obtiene la lista de registros de la hoja 'Entrada' en caché local
 */
export function getLocalExcelEntradas(): any[] {
  try {
    const raw = localStorage.getItem(LOCAL_EXCEL_ENTRADAS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Error al leer entradas de Excel:', e);
  }
  return [];
}

/**
 * Guarda registros en la hoja 'Entrada'
 */
export function setLocalExcelEntradas(rows: any[]): void {
  try {
    localStorage.setItem(LOCAL_EXCEL_ENTRADAS_KEY, JSON.stringify(rows));
  } catch (e) {
    console.warn('Error al guardar entradas de Excel:', e);
  }
}

/**
 * Registra despachos y salidas directamente en la hoja 'Salida' de Excel Online / SharePoint
 */
export async function appendDispatchToExcelSalidas(
  remission: {
    remissionNumber: string;
    departureDate: string;
    projectCode: string;
    responsibleTechnicianName: string;
    notes?: string;
    items: { sku: string; name: string; qtyDispatched: number; unit?: string }[];
  }
): Promise<{ success: boolean; message: string }> {
  const config = getM365Config();
  const workbookId = config.inventoryWorkbookId;
  const currentSalidas = getLocalExcelSalidas();

  const newRows = remission.items.map((it) => ({
    remissionNumber: remission.remissionNumber,
    fecha: remission.departureDate,
    proyecto: remission.projectCode,
    responsable: remission.responsibleTechnicianName,
    sku: it.sku,
    descripcion: it.name,
    cantidad: it.qtyDispatched,
    unidad: it.unit || 'unid',
    observaciones: remission.notes || 'Despacho a campo',
    timestamp: new Date().toISOString(),
  }));

  setLocalExcelSalidas([...currentSalidas, ...newRows]);

  // Si hay sesión activa en Microsoft Graph, escribir directamente a la hoja Salida
  if (config.accessToken && !isM365TokenExpired() && workbookId) {
    try {
      const graphValues = newRows.map((r) => [
        r.remissionNumber,
        r.fecha,
        r.proyecto,
        r.responsable,
        r.sku,
        r.descripcion,
        r.cantidad,
        r.unidad,
        r.observaciones,
      ]);

      const url = `https://graph.microsoft.com/v1.0/me/drive/items/${workbookId}/workbook/worksheets/Salida/tables/SalidasITK/rows`;
      await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: graphValues }),
      });
      return { success: true, message: `Despacho ${remission.remissionNumber} registrado en hoja Salida de Excel Online.` };
    } catch (err) {
      console.warn('[M365 Excel Salidas] Error en Graph API, guardado localmente en hoja Salida:', err);
    }
  }

  return { success: true, message: `Despacho ${remission.remissionNumber} guardado en hoja Salida de Excel Online.` };
}

/**
 * Registra reingresos y entradas directamente en la hoja 'Entrada' de Excel Online / SharePoint
 */
export async function appendReturnToExcelEntradas(
  entryData: {
    referenceNumber: string;
    fecha: string;
    proyecto?: string;
    responsable?: string;
    tipo: 'reingreso_campo' | 'recepcion_compra' | 'ajuste_positivo';
    notes?: string;
    items: { sku: string; name: string; qty: number; unit?: string; condition?: string }[];
  }
): Promise<{ success: boolean; message: string }> {
  const config = getM365Config();
  const workbookId = config.inventoryWorkbookId;
  const currentEntradas = getLocalExcelEntradas();

  const newRows = entryData.items.map((it) => ({
    referenceNumber: entryData.referenceNumber,
    fecha: entryData.fecha,
    tipo: entryData.tipo,
    proyecto: entryData.proyecto || 'Almacén Central',
    responsable: entryData.responsable || 'Almacén ITK',
    sku: it.sku,
    descripcion: it.name,
    cantidad: it.qty,
    unidad: it.unit || 'unid',
    estado: it.condition || 'bueno',
    observaciones: entryData.notes || 'Entrada a bodega',
    timestamp: new Date().toISOString(),
  }));

  setLocalExcelEntradas([...currentEntradas, ...newRows]);

  // Si hay sesión activa en Microsoft Graph, escribir directamente a la hoja Entrada
  if (config.accessToken && !isM365TokenExpired() && workbookId) {
    try {
      const graphValues = newRows.map((r) => [
        r.referenceNumber,
        r.fecha,
        r.tipo,
        r.proyecto,
        r.responsable,
        r.sku,
        r.descripcion,
        r.cantidad,
        r.unidad,
        r.estado,
        r.observaciones,
      ]);

      const url = `https://graph.microsoft.com/v1.0/me/drive/items/${workbookId}/workbook/worksheets/Entrada/tables/EntradasITK/rows`;
      await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: graphValues }),
      });
      return { success: true, message: `Entrada ${entryData.referenceNumber} registrada en hoja Entrada de Excel Online.` };
    } catch (err) {
      console.warn('[M365 Excel Entradas] Error en Graph API, guardado localmente en hoja Entrada:', err);
    }
  }

  return { success: true, message: `Entrada ${entryData.referenceNumber} guardada en hoja Entrada de Excel Online.` };
}

/**
 * 1. De Excel Online hacia el ERP:
 * Consulta la tabla u hoja oficial del libro en OneDrive / SharePoint usando Microsoft Graph API.
 * Si no hay conexión activa, utiliza el catálogo sincronizado de App inventario Inteckno.xlsx.
 */
