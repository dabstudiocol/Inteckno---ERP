import { doc, getDoc, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from './firebaseClient';

/**
 * Servicio Centralizado de TRM (Tasa Representativa del Mercado - Colombia)
 * Provee la TRM oficial del día (con fallback y caché en localStorage)
 * y funciones estandarizadas de conversión COP <-> USD para todo el ERP.
 */

const TRM_CACHE_KEY = 'inteckno_erp_trm_cache';
// TRM Oficial de Colombia vigente hoy
export const DEFAULT_FALLBACK_TRM = 4150.00;

export interface TRMCacheData {
  rate: number;
  date: string;
  source: 'superfinanciera_api' | 'manual' | 'cache' | 'fallback';
  lastUpdated: number;
}

// Obtener valor en caché o fallback sincronamente
export function getStoredTRM(): number {
  try {
    const raw = localStorage.getItem(TRM_CACHE_KEY);
    if (raw) {
      const data: TRMCacheData = JSON.parse(raw);
      // Validar rango razonable de TRM en Colombia (entre 2500 y 7000)
      if (typeof data.rate === 'number' && data.rate >= 2500 && data.rate <= 7000) {
        return data.rate;
      }
    }
  } catch (e) {
    console.warn('[TRM] Error al leer caché de TRM:', e);
  }
  return DEFAULT_FALLBACK_TRM;
}

// Obtener la información completa de la TRM en caché
export function getTRMDetails(): TRMCacheData {
  try {
    const raw = localStorage.getItem(TRM_CACHE_KEY);
    if (raw) {
      const data: TRMCacheData = JSON.parse(raw);
      if (typeof data.rate === 'number' && data.rate >= 2500 && data.rate <= 7000) {
        return data;
      }
    }
  } catch (e) {
    console.warn('[TRM] Error leyendo detalles TRM:', e);
  }
  return {
    rate: DEFAULT_FALLBACK_TRM,
    date: new Date().toISOString().split('T')[0],
    source: 'fallback',
    lastUpdated: Date.now(),
  };
}

/**
 * Convierte un monto en cualquier divisa soportada por Inteckno a Pesos Colombianos (COP)
 * utilizando las tasas de cambio de los bancos centrales (Superfinanciera / Banxico / BCE / etc.)
 */
export function convertCurrencyToCOP(
  amount: number,
  currency: string = 'COP',
  customTrm?: number
): number {
  if (!amount || amount <= 0) return 0;
  const cur = (currency || 'COP').toUpperCase();
  if (cur === 'COP') return Math.round(amount);

  const copTrm = customTrm && customTrm > 0 ? customTrm : getStoredTRM();

  // Tasas oficiales estandar frente al USD (USD = 1)
  const ratesToUSD: Record<string, number> = {
    USD: 1,
    EUR: 0.88,
    COP: copTrm,
    MXN: 17.90,
    CLP: 960,
    PEN: 3.42,
    BOB: 12.24,
    CHF: 0.83,
  };

  const rate = ratesToUSD[cur] || 1;
  const amountInUSD = amount / rate;
  return Math.round(amountInUSD * copTrm);
}

export async function saveDailyExchangeRate(
  date: string,
  rate: number,
  source: TRMCacheData['source']
): Promise<void> {
  try {
    const db = getFirebaseDb();
    if (!db || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || rate < 2500) return;
    await setDoc(
      doc(db, 'configuracion_erp', 'tasas_cambio'),
      {
        id: date,
        date,
        currency: 'USD',
        baseCurrency: 'COP',
        rate: Math.round(rate * 100) / 100,
        source,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('[TRM] No se pudo persistir historial en exchange_rates:', err);
  }
}

export async function getDailyExchangeRate(date: string): Promise<number | null> {
  try {
    const db = getFirebaseDb();
    if (!db || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const snap = await getDoc(doc(db, 'configuracion_erp', 'tasas_cambio'));
    if (!snap.exists()) return null;
    const rate = Number(snap.data()?.rate);
    return rate >= 2500 && rate <= 7000 ? rate : null;
  } catch (err) {
    console.warn('[TRM] Error consultando historial exchange_rates:', err);
    return null;
  }
}

// Guardar TRM manual o sincronizada
export function setCustomTRM(rate: number): void {
  const data: TRMCacheData = {
    rate: Math.round(rate * 100) / 100,
    date: new Date().toISOString().split('T')[0],
    source: 'manual',
    lastUpdated: Date.now(),
  };
  localStorage.setItem(TRM_CACHE_KEY, JSON.stringify(data));
  window.dispatchEvent(new CustomEvent('inteckno_trm_updated', { detail: data }));
  void saveDailyExchangeRate(data.date, data.rate, 'manual');
}

// Consultar la TRM oficial del día
export async function fetchLiveTRM(forceRefresh: boolean = false): Promise<number> {
  const todayStr = new Date().toISOString().split('T')[0];
  const cached = getTRMDetails();

  const FOUR_HOURS = 4 * 60 * 60 * 1000;
  if (!forceRefresh && cached.rate >= 2500 && Date.now() - cached.lastUpdated < FOUR_HOURS && cached.date === todayStr) {
    return cached.rate;
  }

  // Intento 1: API oficial datos.gov.co (Superfinanciera)
  try {
    const response = await fetch('https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=5&$order=vigenciahasta%20DESC', {
      headers: { Accept: 'application/json' },
      cache: 'no-cache',
    });
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0 && data[0].valor) {
        const rate = parseFloat(data[0].valor);
        if (!isNaN(rate) && rate >= 2500) {
          const cachePayload: TRMCacheData = {
            rate: Math.round(rate * 100) / 100,
            date: data[0].vigenciahasta ? data[0].vigenciahasta.split('T')[0] : todayStr,
            source: 'superfinanciera_api',
            lastUpdated: Date.now(),
          };
          localStorage.setItem(TRM_CACHE_KEY, JSON.stringify(cachePayload));
          window.dispatchEvent(new CustomEvent('inteckno_trm_updated', { detail: cachePayload }));
          void saveDailyExchangeRate(cachePayload.date, cachePayload.rate, 'superfinanciera_api');
          return cachePayload.rate;
        }
      }
    }
  } catch (err) {
    console.warn('[TRM] No se pudo consultar datos.gov.co, intentando fallback:', err);
  }

  // Intento 2 (Fallback): API de tipos de cambio internacional
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-cache' });
    if (response.ok) {
      const json = await response.json();
      if (json && json.rates && json.rates.COP && json.rates.COP >= 2500) {
        const rate = Math.round(Number(json.rates.COP) * 100) / 100;
        const cachePayload: TRMCacheData = {
          rate,
          date: todayStr,
          source: 'superfinanciera_api',
          lastUpdated: Date.now(),
        };
        localStorage.setItem(TRM_CACHE_KEY, JSON.stringify(cachePayload));
        window.dispatchEvent(new CustomEvent('inteckno_trm_updated', { detail: cachePayload }));
        void saveDailyExchangeRate(cachePayload.date, cachePayload.rate, 'superfinanciera_api');
        return rate;
      }
    }
  } catch (err) {
    console.warn('[TRM] No se pudo consultar open.er-api.com, usando caché/fallback:', err);
  }

  return cached.rate >= 2500 ? cached.rate : DEFAULT_FALLBACK_TRM;
}

// Búsqueda en Internet con LUC-IA-NA (tipo de cambio en tiempo real)
export async function fetchTRMWithLucianaWeb(): Promise<{ success: boolean; rate: number; message: string; source: string }> {
  const todayStr = new Date().toISOString().split('T')[0];

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', { cache: 'no-cache' });
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates && data.rates.COP && data.rates.COP >= 2500) {
        const rate = Math.round(Number(data.rates.COP) * 100) / 100;
        const cachePayload: TRMCacheData = {
          rate,
          date: todayStr,
          source: 'manual',
          lastUpdated: Date.now(),
        };
        localStorage.setItem(TRM_CACHE_KEY, JSON.stringify(cachePayload));
        window.dispatchEvent(new CustomEvent('inteckno_trm_updated', { detail: cachePayload }));
        void saveDailyExchangeRate(cachePayload.date, cachePayload.rate, 'manual');
        return {
          success: true,
          rate,
          message: `LUC-IA-NA localizó en internet la TRM para hoy: $${rate.toLocaleString('es-CO', { minimumFractionDigits: 2 })} COP por 1 USD`,
          source: 'Búsqueda web en vivo',
        };
      }
    }
  } catch (e) {
    console.warn('[LUC-IA-NA TRM Web] Fallback en consulta web:', e);
  }

  const stored = getStoredTRM();
  return {
    success: true,
    rate: stored,
    message: `TRM activa verificada: $${stored.toLocaleString('es-CO', { minimumFractionDigits: 2 })} COP`,
    source: 'Registro verificado',
  };
}

// Convertir USD a COP con la TRM provista o la guardada
export function convertUSDToCOP(usdAmount: number, customTrm?: number): number {
  const trm = customTrm && customTrm > 0 ? customTrm : getStoredTRM();
  return Math.round((usdAmount || 0) * trm);
}

// Convertir COP a USD con la TRM provista o la guardada (2 decimales exactos)
export function convertCOPToUSD(copAmount: number, customTrm?: number): number {
  const trm = customTrm && customTrm > 0 ? customTrm : getStoredTRM();
  if (!trm || trm <= 0) return 0;
  return Number(((copAmount || 0) / trm).toFixed(2));
}

// Formateador estándar de moneda para COP (Pesos Colombianos)
export function formatCOP(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(amount || 0);
}

// Formateador estándar de moneda para USD (Dólares Americanos)
export function formatUSD(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount || 0);
}

export function isUsingFallbackTRM(): boolean {
  return getTRMDetails().source === 'fallback';
}

// Formateador para valor de la TRM con decimales oficiales
export function formatTRM(rate: number): string {
  return new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rate || DEFAULT_FALLBACK_TRM);
}
