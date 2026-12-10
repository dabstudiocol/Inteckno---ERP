import { getStoredTRM } from './trmService';

export interface FxRatesSnapshot {
  ratesToCop: Record<string, number>;
  ratesToUsd: Record<string, number>;
  isLive: boolean;
  updatedAt: string;
}

const FX_CACHE_KEY = 'inteckno_fx_rates_v1';
const FX_CACHE_TTL_MS = 30 * 60 * 1000;

/** Unidades de moneda por 1 USD (respaldo offline). */
export const FALLBACK_UNITS_PER_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.92,
  BOB: 6.91,
  BRL: 5.75,
  PEN: 3.75,
  CLP: 950,
  MXN: 20.1,
  GBP: 0.79,
  CAD: 1.4,
  ARS: 1000,
};

export function buildFallbackSnapshot(usdToCop: number): FxRatesSnapshot {
  const safeTrm = usdToCop > 0 ? usdToCop : 4200;
  const ratesToUsd: Record<string, number> = {
    COP: 1 / safeTrm,
  };
  const ratesToCop: Record<string, number> = {
    COP: 1,
  };

  for (const [code, unitsPerUsd] of Object.entries(FALLBACK_UNITS_PER_USD)) {
    const toUsd = 1 / unitsPerUsd;
    ratesToUsd[code] = toUsd;
    ratesToCop[code] = safeTrm * toUsd;
  }

  return {
    ratesToCop,
    ratesToUsd,
    isLive: false,
    updatedAt: new Date().toISOString(),
  };
}

export function convertAmountWithRates(
  amount: number,
  currency: string,
  snapshot: FxRatesSnapshot
): { copEquivalent: number; usdEquivalent: number; rateToCop: number; rateToUsd: number } {
  const code = (currency || 'COP').toUpperCase();
  const rateToCop = snapshot.ratesToCop[code] ?? (code === 'COP' ? 1 : snapshot.ratesToCop.USD ?? 4200);
  const rateToUsd = snapshot.ratesToUsd[code] ?? (code === 'USD' ? 1 : 1 / (snapshot.ratesToCop.USD || 4200));
  const safeAmount = Number(amount) || 0;
  return {
    copEquivalent: Math.round(safeAmount * rateToCop),
    usdEquivalent: code === 'USD' ? safeAmount : Number((safeAmount * rateToUsd).toFixed(2)),
    rateToCop,
    rateToUsd,
  };
}

export async function fetchLiveRatesToCop(fallbackTrmUsdCop?: number): Promise<FxRatesSnapshot> {
  const fallbackTrm = fallbackTrmUsdCop && fallbackTrmUsdCop > 0 ? fallbackTrmUsdCop : getStoredTRM();

  if (typeof sessionStorage !== 'undefined') {
    try {
      const cachedRaw = sessionStorage.getItem(FX_CACHE_KEY);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as FxRatesSnapshot;
        if (parsed?.updatedAt && Date.now() - new Date(parsed.updatedAt).getTime() < FX_CACHE_TTL_MS) {
          return parsed;
        }
      }
    } catch {
      // Ignorar caché corrupta
    }
  }

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const apiRates = (data?.rates || {}) as Record<string, number>;
    const usdToCop = Number(apiRates.COP) > 0 ? Number(apiRates.COP) : fallbackTrm;

    const ratesToUsd: Record<string, number> = { COP: 1 / usdToCop };
    const ratesToCop: Record<string, number> = { COP: 1 };

    const currencies = new Set([...Object.keys(FALLBACK_UNITS_PER_USD), ...Object.keys(apiRates)]);
    for (const code of currencies) {
      if (code === 'COP') continue;
      const unitsPerUsd = Number(apiRates[code]) > 0 ? Number(apiRates[code]) : FALLBACK_UNITS_PER_USD[code];
      if (!unitsPerUsd || unitsPerUsd <= 0) continue;
      const toUsd = 1 / unitsPerUsd;
      ratesToUsd[code] = toUsd;
      ratesToCop[code] = usdToCop * toUsd;
    }

    const snapshot: FxRatesSnapshot = {
      ratesToCop,
      ratesToUsd,
      isLive: true,
      updatedAt: new Date().toISOString(),
    };

    if (typeof sessionStorage !== 'undefined') {
      try {
        sessionStorage.setItem(FX_CACHE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignorar cuota llena
      }
    }
    return snapshot;
  } catch {
    return buildFallbackSnapshot(fallbackTrm);
  }
}
