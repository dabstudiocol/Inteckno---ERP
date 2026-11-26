/**
 * SERVICIO DE NÓMINA ELECTRÓNICA DIAN (DNE - Documento Soporte de Pago de Nómina Electrónica)
 * Conforme a la Resolución DIAN 000013 de 2021.
 * Persistencia Cloud-First en colección granular `dian_payroll` + consecutivo atómico `NIE`.
 */

import { Unsubscribe } from 'firebase/firestore';
import { DianPayrollDocument } from '../../../types';
import { INTECKNO_COMPANY_INFO } from '../../../core/config/intecknoCompanyInfo';
import { computeDeterministicWebCryptoHash } from '../../billing/services/dianElectronicBillingGateway';
import {
  GRANULAR_COLLECTIONS,
  loadGranularCollection,
  subscribeToGranularCollection,
  upsertGranularDoc,
  deleteGranularDoc,
  syncGranularCollection,
  getNextAtomicConsecutive,
} from '../../../core/services/granularRepositories';

const LEGACY_PAYROLL_STORAGE_KEY = 'inteckno_dian_electronic_payroll_v1';

let inMemoryPayrollRecords: DianPayrollDocument[] = [];
let legacyPayrollMigrated = false;

function importLegacyPayrollStorageOnce(): void {
  if (legacyPayrollMigrated) return;
  legacyPayrollMigrated = true;
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(LEGACY_PAYROLL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        inMemoryPayrollRecords = parsed;
        syncGranularCollection(GRANULAR_COLLECTIONS.dianPayroll, parsed, 'migration_dian_payroll').catch(() => {});
      }
      localStorage.removeItem(LEGACY_PAYROLL_STORAGE_KEY);
    }
  } catch {
    // Ignorar error de parseo heredado
  }
}

function buildCuneSeed(
  consecutive: string,
  periodStart: string,
  periodEnd: string,
  totalDevengado: number,
  totalDeduccion: number,
  totalComprobante: number,
  nitEmisor: string,
  numEmpleado: string,
  softwarePin: string = '12345'
): string {
  return `${consecutive}${periodStart}${periodEnd}${totalDevengado.toFixed(2)}${totalDeduccion.toFixed(2)}${totalComprobante.toFixed(2)}${nitEmisor}${numEmpleado}${softwarePin}1`;
}

// Algoritmo asíncrono determinista con WebCrypto (SHA-256)
export async function generateCuneAsync(
  consecutive: string,
  periodStart: string,
  periodEnd: string,
  totalDevengado: number,
  totalDeduccion: number,
  totalComprobante: number,
  nitEmisor: string,
  numEmpleado: string,
  softwarePin: string = '12345'
): Promise<string> {
  const seed = buildCuneSeed(
    consecutive,
    periodStart,
    periodEnd,
    totalDevengado,
    totalDeduccion,
    totalComprobante,
    nitEmisor,
    numEmpleado,
    softwarePin
  );
  return computeDeterministicWebCryptoHash(seed);
}

// Firma síncrona retrocompatible para consumidores legados (DianPayrollManager)
export function generateCune(
  consecutive: string,
  periodStart: string,
  periodEnd: string,
  totalDevengado: number,
  totalDeduccion: number,
  totalComprobante: number,
  nitEmisor: string,
  numEmpleado: string,
  softwarePin: string = '12345'
): string {
  const seed = buildCuneSeed(
    consecutive,
    periodStart,
    periodEnd,
    totalDevengado,
    totalDeduccion,
    totalComprobante,
    nitEmisor,
    numEmpleado,
    softwarePin
  );
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  const blocks: string[] = [];
  for (let k = 0; k < 8; k++) {
    const mixed = Math.imul(h1 ^ (k * 0x45d9f3b), 0x27d4eb2d) ^ Math.imul(h2 + k, 0x165667b1);
    blocks.push((mixed >>> 0).toString(16).padStart(8, '0'));
  }
  return blocks.join('').slice(0, 64);
}

const [INTECKNO_NIT_BASE, INTECKNO_NIT_DV = '5'] = INTECKNO_COMPANY_INFO.nit.split('-');

export class DianPayrollService {
  private static companyNit = INTECKNO_NIT_BASE.replace(/\./g, '');
  private static companyDv = INTECKNO_NIT_DV.trim();
  private static prefix = 'NIE';

  public static getCompanyNitInfo(): { nit: string; dv: string } {
    return { nit: this.companyNit, dv: this.companyDv };
  }

  public static getPayrollRecords(): DianPayrollDocument[] {
    importLegacyPayrollStorageOnce();
    return [...inMemoryPayrollRecords];
  }

  public static async loadPayrollRecordsAsync(): Promise<DianPayrollDocument[]> {
    importLegacyPayrollStorageOnce();
    const cloud = await loadGranularCollection<DianPayrollDocument>(
      GRANULAR_COLLECTIONS.dianPayroll,
      1000
    );
    if (cloud && cloud.length > 0) {
      inMemoryPayrollRecords = cloud.sort((a, b) => (b.consecutive || 0) - (a.consecutive || 0));
    }
    return [...inMemoryPayrollRecords];
  }

  public static subscribePayrollRecords(
    onUpdate: (records: DianPayrollDocument[]) => void
  ): Unsubscribe | null {
    importLegacyPayrollStorageOnce();
    this.loadPayrollRecordsAsync().then(onUpdate).catch(() => {});
    return subscribeToGranularCollection<DianPayrollDocument>(
      GRANULAR_COLLECTIONS.dianPayroll,
      (items) => {
        const sorted = [...items].sort((a, b) => (b.consecutive || 0) - (a.consecutive || 0));
        inMemoryPayrollRecords = sorted;
        onUpdate(sorted);
      },
      { maxDocs: 1000 }
    );
  }

  public static async savePayrollRecords(records: DianPayrollDocument[]): Promise<void> {
    inMemoryPayrollRecords = records;
    await syncGranularCollection(GRANULAR_COLLECTIONS.dianPayroll, records, 'dian_payroll');
  }

  public static async deletePayrollRecord(id: string): Promise<DianPayrollDocument[]> {
    const updated = inMemoryPayrollRecords.filter((r) => r.id !== id);
    inMemoryPayrollRecords = updated;
    await deleteGranularDoc(GRANULAR_COLLECTIONS.dianPayroll, id);
    return updated;
  }

  public static async transmitPayroll(params: {
    periodMonth: string;
    employeeName: string;
    employeeDocumentNumber: string;
    basicSalary: number;
    transportAllowance: number;
    overtimeAndBonuses: number;
    healthDeduction: number;
    pensionDeduction: number;
    otherDeductions: number;
  }): Promise<DianPayrollDocument> {
    const list = this.getPayrollRecords();
    const localMax = list.length > 0 ? Math.max(...list.map((r) => r.consecutive || 0)) : 144;
    const { seqNumber: nextNum } = await getNextAtomicConsecutive({
      counterKey: 'NIE',
      prefix: this.prefix,
      minSeedValue: localMax,
      padLength: 4,
      includeYear: false,
      actorId: 'dian_payroll',
    });
    const fullNumber = `${this.prefix}-${nextNum}`;

    const totalDevengado = params.basicSalary + params.transportAllowance + params.overtimeAndBonuses;
    const totalDeducciones = params.healthDeduction + params.pensionDeduction + params.otherDeductions;
    const netPaid = Math.max(0, totalDevengado - totalDeducciones);

    const cune = await generateCuneAsync(
      fullNumber,
      `${params.periodMonth}-01`,
      `${params.periodMonth}-30`,
      totalDevengado,
      totalDeducciones,
      netPaid,
      this.companyNit,
      params.employeeDocumentNumber
    );

    const now = new Date();
    const settlementDate = now.toISOString().split('T')[0];

    const newRecord: DianPayrollDocument = {
      id: `NIE-${params.periodMonth}-${params.employeeDocumentNumber}`,
      prefix: this.prefix,
      consecutive: nextNum,
      cune,
      periodStart: `${params.periodMonth}-01`,
      periodEnd: `${params.periodMonth}-30`,
      settlementDate,
      employeeId: `EMP-${params.employeeDocumentNumber.slice(-4) || '0000'}`,
      employeeName: params.employeeName,
      employeeDocument: params.employeeDocumentNumber,
      basicSalary: params.basicSalary,
      workedDays: 30,
      transportAllowance: params.transportAllowance,
      overtimeAmount: params.overtimeAndBonuses,
      totalAccrued: totalDevengado,
      healthDeduction: params.healthDeduction,
      pensionDeduction: params.pensionDeduction,
      withholdingTax: params.otherDeductions,
      totalDeductions: totalDeducciones,
      netPaid,
      dianStatus: 'transmitido',
    };

    const updated = [newRecord, ...list];
    inMemoryPayrollRecords = updated;
    await upsertGranularDoc(GRANULAR_COLLECTIONS.dianPayroll, newRecord, 'dian_payroll');
    return newRecord;
  }
}
