import { doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';
import { COLECCIONES_V3 } from './spanishSchemaV3';
import { INTECKNO_PORTFOLIO } from '../config/portfolioCatalog';

export interface DynamicTechField {
  id: string;
  etiqueta: string;
  tipo: 'text' | 'number' | 'select' | 'date';
  unidad?: string;
  opciones?: string[];
  requerido: boolean;
}

export interface DynamicServiceItem {
  id: string;
  nombre: string;
  activo: boolean;
  camposTecnicos: DynamicTechField[];
}

export interface DynamicServiceCategory {
  id: string;
  nombre: string;
  activo: boolean;
  servicios: DynamicServiceItem[];
}

const CATALOG_DOC_ID = 'catalogo_servicios_proyectos';

function buildDefaultCatalog(): DynamicServiceCategory[] {
  return INTECKNO_PORTFOLIO.map((cat, idx) => ({
    id: `cat_${idx + 1}`,
    nombre: cat.category,
    activo: true,
    servicios: cat.services.map((srv, sIdx) => ({
      id: `srv_${idx + 1}_${sIdx + 1}`,
      nombre: srv,
      activo: true,
      camposTecnicos: [],
    })),
  }));
}

export async function loadProjectServiceCatalog(): Promise<DynamicServiceCategory[]> {
  try {
    const ref = doc(getFirestore(), COLECCIONES_V3.configuracionErp, CATALOG_DOC_ID);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      if (Array.isArray(data?.categorias) && data.categorias.length > 0) {
        return data.categorias as DynamicServiceCategory[];
      }
    }
  } catch (err) {
    console.warn('[projectServiceCatalog] Error leyendo catálogo desde Firestore:', err);
  }
  return buildDefaultCatalog();
}

export async function saveProjectServiceCatalog(categorias: DynamicServiceCategory[]): Promise<void> {
  const ref = doc(getFirestore(), COLECCIONES_V3.configuracionErp, CATALOG_DOC_ID);
  const payload = JSON.parse(
    JSON.stringify({
      categorias,
      updatedAt: new Date().toISOString(),
    })
  );
  await setDoc(ref, payload, { merge: true });
}
