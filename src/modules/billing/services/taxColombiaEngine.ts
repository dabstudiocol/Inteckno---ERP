/**
 * Motor Puro Tributario Colombia (UVT, Cuantías Mínimas, AIU Art. 462-1 E.T., Exógena DIAN y Certificados)
 * Sin dependencias de React, Firebase ni Math.random(); sin propiedades undefined.
 */
import type { JournalEntry } from '../../../types/accounting';

export const UVT_BY_YEAR: Record<number, number> = {
  2024: 47065,
  2025: 49799,
  2026: 52374,
};

export const UVT_MIN_THRESHOLDS = {
  servicios: 4, // 4 UVT
  compras: 27, // 27 UVT
  transporte: 4, // 4 UVT
  honorarios: 0, // Sin cuantía mínima (aplica desde $1)
} as const;

export type TaxThresholdCategory = keyof typeof UVT_MIN_THRESHOLDS;

export function getUvtValue(year: number = 2026): number {
  if (UVT_BY_YEAR[year]) return UVT_BY_YEAR[year];
  const years = Object.keys(UVT_BY_YEAR).map(Number).sort((a, b) => b - a);
  return UVT_BY_YEAR[years[0]] || 49799;
}

export function checkMinimumWithholdingThreshold(
  subtotalCOP: number,
  category: TaxThresholdCategory,
  year: number = 2026
): { applies: boolean; uvtValue: number; minUvt: number; minAmountCOP: number } {
  const uvtValue = getUvtValue(year);
  const minUvt = UVT_MIN_THRESHOLDS[category];
  const minAmountCOP = Math.round(minUvt * uvtValue);
  return {
    applies: subtotalCOP >= minAmountCOP,
    uvtValue,
    minUvt,
    minAmountCOP,
  };
}

export interface AiuCalculationResult {
  baseCostCOP: number;
  adminPct: number;
  unforeseenPct: number;
  utilityPct: number;
  adminAmountCOP: number;
  unforeseenAmountCOP: number;
  utilityAmountCOP: number;
  totalAiuCOP: number;
  subtotalContractCOP: number;
  ivaBaseCOP: number; // Art. 462-1 E.T.: IVA grava únicamente la Utilidad (U)
  ivaRate: number;
  ivaAmountCOP: number;
  grandTotalCOP: number;
}

/**
 * Cálculo legal de AIU (Art. 462-1 E.T. Colombia):
 * El IVA del 19% grava ÚNICAMENTE el componente de Utilidad (U).
 */
export function calculateAiuBreakdown(
  baseCostCOP: number,
  adminPct: number,
  unforeseenPct: number,
  utilityPct: number,
  ivaRate: number = 0.19
): AiuCalculationResult {
  const base = Math.max(0, Math.round(baseCostCOP || 0));
  const aPct = Math.max(0, Number(adminPct || 0));
  const iPct = Math.max(0, Number(unforeseenPct || 0));
  const uPct = Math.max(0, Number(utilityPct || 0));

  const adminAmountCOP = Math.round(base * (aPct / 100));
  const unforeseenAmountCOP = Math.round(base * (iPct / 100));
  const utilityAmountCOP = Math.round(base * (uPct / 100));
  const totalAiuCOP = adminAmountCOP + unforeseenAmountCOP + utilityAmountCOP;
  const subtotalContractCOP = base + totalAiuCOP;
  const ivaBaseCOP = utilityAmountCOP;
  const ivaAmountCOP = Math.round(ivaBaseCOP * ivaRate);

  return {
    baseCostCOP: base,
    adminPct: aPct,
    unforeseenPct: iPct,
    utilityPct: uPct,
    adminAmountCOP,
    unforeseenAmountCOP,
    utilityAmountCOP,
    totalAiuCOP,
    subtotalContractCOP,
    ivaBaseCOP,
    ivaRate,
    ivaAmountCOP,
    grandTotalCOP: subtotalContractCOP + ivaAmountCOP,
  };
}

export interface ExogenaThirdPartyRow {
  formatCode: '1001' | '1003' | '1005' | '1006' | '1007' | '1008' | '1009';
  thirdPartyNit: string;
  thirdPartyName: string;
  baseAmountCOP: number;
  taxOrWithholdingCOP: number;
  accountCodes: string[];
}

function filterEntriesByYear(entries: JournalEntry[], year: number): JournalEntry[] {
  const prefix = `${year}-`;
  return (entries || []).filter((e) => e.status === 'contabilizado' && (e.date || '').startsWith(prefix));
}

function accumulateByNit(
  entries: JournalEntry[],
  year: number,
  formatCode: ExogenaThirdPartyRow['formatCode'],
  predicate: (accountCode: string) => 'base' | 'tax' | null
): ExogenaThirdPartyRow[] {
  const map = new Map<string, ExogenaThirdPartyRow>();
  for (const entry of filterEntriesByYear(entries, year)) {
    for (const line of entry.lines || []) {
      const role = predicate(line.accountCode);
      if (!role) continue;
      const nit = (line.thirdPartyNit || '222222222').trim();
      const name = (line.thirdPartyName || 'CUANTÍAS MENORES / SIN TERCERO').trim();
      const amount = Math.abs(line.debitCOP - line.creditCOP);
      const current = map.get(nit) || {
        formatCode,
        thirdPartyNit: nit,
        thirdPartyName: name,
        baseAmountCOP: 0,
        taxOrWithholdingCOP: 0,
        accountCodes: [],
      };
      if (role === 'base') current.baseAmountCOP += amount;
      else current.taxOrWithholdingCOP += amount;
      if (!current.accountCodes.includes(line.accountCode)) {
        current.accountCodes.push(line.accountCode);
      }
      map.set(nit, current);
    }
  }
  return Array.from(map.values()).sort((a, b) => b.baseAmountCOP - a.baseAmountCOP);
}

/** Formato 1001: Pagos o abonos en cuenta y retenciones practicadas */
export function buildExogena1001(entries: JournalEntry[], year: number): ExogenaThirdPartyRow[] {
  return accumulateByNit(entries, year, '1001', (code) => {
    if (code.startsWith('5') || code.startsWith('6') || code.startsWith('7')) return 'base';
    if (code.startsWith('2365') || code.startsWith('2367') || code.startsWith('2368')) return 'tax';
    return null;
  });
}

/** Formato 1003: Retenciones en la fuente que le practicaron a Inteckno */
export function buildExogena1003(entries: JournalEntry[], year: number): ExogenaThirdPartyRow[] {
  return accumulateByNit(entries, year, '1003', (code) => {
    if (code.startsWith('1355')) return 'tax';
    if (code.startsWith('41')) return 'base';
    return null;
  });
}

/** Formatos 1005 a 1009 consolidados desde journal_entries */
export function buildExogena1005to1009(entries: JournalEntry[], year: number) {
  return {
    f1005_ivaDescontable: accumulateByNit(entries, year, '1005', (c) => (c === '240802' ? 'tax' : null)),
    f1006_ivaGenerado: accumulateByNit(entries, year, '1006', (c) => (c === '240801' ? 'tax' : null)),
    f1007_ingresos: accumulateByNit(entries, year, '1007', (c) => (c.startsWith('4') ? 'base' : null)),
    f1008_saldosCxC: accumulateByNit(entries, year, '1008', (c) => (c.startsWith('1305') ? 'base' : null)),
    f1009_saldosCxP: accumulateByNit(entries, year, '1009', (c) => (c.startsWith('22') || c.startsWith('2335') ? 'base' : null)),
  };
}

export interface WithholdingCertificate {
  year: number;
  thirdPartyNit: string;
  thirdPartyName: string;
  reteFuenteCOP: number;
  reteIvaCOP: number;
  reteIcaCOP: number;
  totalWithheldCOP: number;
  entryCount: number;
}

export function buildWithholdingCertificate(
  entries: JournalEntry[],
  thirdPartyNit: string,
  year: number
): WithholdingCertificate {
  const cleanNit = thirdPartyNit.trim();
  let thirdPartyName = cleanNit;
  let reteFuenteCOP = 0;
  let reteIvaCOP = 0;
  let reteIcaCOP = 0;
  const entryIds = new Set<string>();

  for (const entry of filterEntriesByYear(entries, year)) {
    for (const line of entry.lines || []) {
      if ((line.thirdPartyNit || '').trim() !== cleanNit) continue;
      if (line.thirdPartyName) thirdPartyName = line.thirdPartyName;
      const netCredit = line.creditCOP - line.debitCOP;
      if (line.accountCode.startsWith('2365')) {
        reteFuenteCOP += netCredit;
        entryIds.add(entry.id);
      } else if (line.accountCode.startsWith('2367')) {
        reteIvaCOP += netCredit;
        entryIds.add(entry.id);
      } else if (line.accountCode.startsWith('2368')) {
        reteIcaCOP += netCredit;
        entryIds.add(entry.id);
      }
    }
  }

  return {
    year,
    thirdPartyNit: cleanNit,
    thirdPartyName,
    reteFuenteCOP,
    reteIvaCOP,
    reteIcaCOP,
    totalWithheldCOP: reteFuenteCOP + reteIvaCOP + reteIcaCOP,
    entryCount: entryIds.size,
  };
}
