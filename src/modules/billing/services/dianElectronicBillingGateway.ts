/**
 * PASARELA DE FACTURACIÓN ELECTRÓNICA DIAN (FEV UBL 2.1) Y SISTEMA RADIAN
 * Implementa la Resolución DIAN 000042/2020 y 000085/2022 (Registro de Facturas como Título Valor).
 * Persistencia Cloud-First en colección granular `dian_invoices` de Google Cloud Firestore.
 */

import { Unsubscribe } from 'firebase/firestore';
import { DianElectronicInvoice } from '../../../types';
import {
  GRANULAR_COLLECTIONS,
  loadGranularCollection,
  subscribeToGranularCollection,
  upsertGranularDoc,
  deleteGranularDoc,
  syncGranularCollection,
} from '../../../core/services/granularRepositories';

const LEGACY_RADIAN_INVOICES_STORAGE_KEY = 'inteckno_dian_radian_invoices_v1';

let inMemoryRadianInvoices: DianElectronicInvoice[] = [];
let legacyMigrated = false;

function normalizeInvoiceForCloud(inv: DianElectronicInvoice): DianElectronicInvoice {
  return {
    ...inv,
    id: inv.id,
    customerNit: (inv as any).customerNit || inv.issuerNit || 'N/A',
    customerName: inv.customerName || 'Tercero',
    dianStatus: inv.dianStatus || 'en_proceso',
    total: Number(inv.total) || 0,
    subtotal: Number(inv.subtotal) || 0,
    taxAmount: Number(inv.taxAmount) || 0,
  };
}

function importLegacyStorageOnce(): void {
  if (legacyMigrated) return;
  legacyMigrated = true;
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(LEGACY_RADIAN_INVOICES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const normalized = parsed.map(normalizeInvoiceForCloud);
        inMemoryRadianInvoices = normalized;
        syncGranularCollection(GRANULAR_COLLECTIONS.dianInvoices, normalized, 'migration_dian_radian').catch(() => {});
      }
      localStorage.removeItem(LEGACY_RADIAN_INVOICES_STORAGE_KEY);
    }
  } catch {
    // Ignorar errores de parseo en almacenamiento heredado
  }
}

export type DianTransmissionMode = 'borrador_sin_transmision' | 'proveedor_tecnologico';

export interface DianProviderConfig {
  mode: DianTransmissionMode;
  providerName?: string;
  cloudFunctionEndpoint?: string;
}

export interface DianProviderAdapter {
  readonly mode: DianTransmissionMode;
  computeShaHash(seed: string): Promise<string>;
  transmitInvoice(
    invoice: DianElectronicInvoice,
    config?: DianProviderConfig
  ): Promise<{ mode: DianTransmissionMode; cufe: string; transmitted: boolean; statusNote: string }>;
}

function deterministicFallbackHex(seed: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const blocks: string[] = [];
  for (let k = 0; k < 8; k++) {
    const mixed = Math.imul(h1 ^ (k * 0x45d9f3b), 0x27d4eb2d) ^ Math.imul(h2 + k, 0x165667b1);
    blocks.push((mixed >>> 0).toString(16).padStart(8, '0'));
  }
  return blocks.join('');
}

export async function computeDeterministicWebCryptoHash(seed: string): Promise<string> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(seed);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return deterministicFallbackHex(seed);
}

export const defaultDianProviderAdapter: DianProviderAdapter = {
  mode: 'borrador_sin_transmision',
  async computeShaHash(seed: string): Promise<string> {
    return computeDeterministicWebCryptoHash(seed);
  },
  async transmitInvoice(
    invoice: DianElectronicInvoice,
    config?: DianProviderConfig
  ) {
    const cufe = await computeDeterministicWebCryptoHash(
      `${invoice.id}|${invoice.prefix}-${invoice.number}|${invoice.issueDate}|${invoice.total}|${invoice.customerNit}`
    );
    if (config?.mode === 'proveedor_tecnologico' && config.cloudFunctionEndpoint) {
      return {
        mode: 'proveedor_tecnologico',
        cufe,
        transmitted: false,
        statusNote: `Puerto listo para transmisión vía ${config.providerName || 'PT configurado'}`,
      };
    }
    return {
      mode: 'borrador_sin_transmision',
      cufe,
      transmitted: false,
      statusNote: 'Modo borrador_sin_transmision (sin Proveedor Tecnológico configurado)',
    };
  },
};

// Función determinista para calcular CUFE (Código Único de Factura Electrónica)
export function generateCufe(
  invoiceNumber: string,
  issueDate: string,
  issueTime: string,
  valFac: number,
  valIva: number,
  valTotal: number,
  nitEmisor: string,
  nitAdquiriente: string,
  claveTecnica: string = 'fc8eac422eba16e22ffd8c6f94b3f40a6e38162c'
): string {
  const seed = `${invoiceNumber}${issueDate}${issueTime}${valFac.toFixed(2)}01${valIva.toFixed(2)}040.00030.00${valTotal.toFixed(2)}${nitEmisor}${nitAdquiriente}${claveTecnica}1`;
  return deterministicFallbackHex(seed).slice(0, 64);
}

export class DianElectronicBillingGateway {
  public static getRadianInvoices(): DianElectronicInvoice[] {
    importLegacyStorageOnce();
    return [...inMemoryRadianInvoices];
  }

  public static async loadRadianInvoicesAsync(): Promise<DianElectronicInvoice[]> {
    importLegacyStorageOnce();
    const cloud = await loadGranularCollection<DianElectronicInvoice>(
      GRANULAR_COLLECTIONS.dianInvoices,
      1000
    );
    if (cloud && cloud.length > 0) {
      inMemoryRadianInvoices = cloud;
    }
    return [...inMemoryRadianInvoices];
  }

  public static subscribeRadianInvoices(
    onUpdate: (invoices: DianElectronicInvoice[]) => void
  ): Unsubscribe | null {
    importLegacyStorageOnce();
    this.loadRadianInvoicesAsync().then(onUpdate).catch(() => {});
    return subscribeToGranularCollection<DianElectronicInvoice>(
      GRANULAR_COLLECTIONS.dianInvoices,
      (items) => {
        inMemoryRadianInvoices = items;
        onUpdate(items);
      },
      { maxDocs: 1000 }
    );
  }

  public static async saveRadianInvoices(invoices: DianElectronicInvoice[]): Promise<void> {
    const normalized = invoices.map(normalizeInvoiceForCloud);
    inMemoryRadianInvoices = normalized;
    await syncGranularCollection(GRANULAR_COLLECTIONS.dianInvoices, normalized, 'dian_gateway');
  }

  public static async registerRadianEvent(
    invoiceId: string,
    eventCode: '030' | '032' | '034'
  ): Promise<DianElectronicInvoice> {
    if (inMemoryRadianInvoices.length === 0) {
      await this.loadRadianInvoicesAsync();
    }
    const invoices = this.getRadianInvoices();
    const invoiceIndex = invoices.findIndex((i) => i.id === invoiceId);

    if (invoiceIndex === -1) {
      throw new Error(`Factura con id ${invoiceId} no encontrada`);
    }

    const invoice = invoices[invoiceIndex];
    const now = new Date();
    const formattedDate = `${now.toISOString().split('T')[0]} ${now.toTimeString().split(' ')[0]}`;
    const cudeDigest = await defaultDianProviderAdapter.computeShaHash(
      `${invoice.id}|${eventCode}|${invoice.prefix}-${invoice.number}|${formattedDate}`
    );
    const generatedCude = `CUDE-${eventCode}-${cudeDigest.slice(0, 12).toUpperCase()}-DRAFT`;

    const currentRadian = invoice.radianEvents || {};

    const updatedRadian = {
      ...currentRadian,
      ...(eventCode === '030'
        ? { acuseRecibo: { registered: true, date: formattedDate, cude: generatedCude } }
        : eventCode === '032'
        ? { reciboBienesServicios: { registered: true, date: formattedDate, cude: generatedCude } }
        : { aceptacionExpresa: { registered: true, date: formattedDate, cude: generatedCude } }),
    };

    const updatedInvoice = normalizeInvoiceForCloud({
      ...invoice,
      radianEvents: updatedRadian,
    });

    invoices[invoiceIndex] = updatedInvoice;
    inMemoryRadianInvoices = invoices;
    await upsertGranularDoc(GRANULAR_COLLECTIONS.dianInvoices, updatedInvoice, 'dian_radian');
    return updatedInvoice;
  }

  public static checkDeductibilityStatus(invoice: DianElectronicInvoice): {
    isDeductible: boolean;
    statusLabel: string;
    has030: boolean;
    has032: boolean;
    has034: boolean;
  } {
    const events = invoice.radianEvents || {};
    const has030 = !!events.acuseRecibo?.registered;
    const has032 = !!events.reciboBienesServicios?.registered;
    const has034 = !!events.aceptacionExpresa?.registered;

    const isDeductible = has030 && has032;

    let statusLabel = 'No Deducible (Faltan Eventos)';
    if (has030 && has032 && has034) {
      statusLabel = '100% Blindada y Deducible (Título Valor)';
    } else if (has030 && has032) {
      statusLabel = 'Deducible Provisional (Falta Aceptación)';
    }

    return {
      isDeductible,
      statusLabel,
      has030,
      has032,
      has034,
    };
  }

  public static async deleteRadianInvoice(invoiceId: string): Promise<DianElectronicInvoice[]> {
    const filtered = inMemoryRadianInvoices.filter((inv) => inv.id !== invoiceId);
    inMemoryRadianInvoices = filtered;
    await deleteGranularDoc(GRANULAR_COLLECTIONS.dianInvoices, invoiceId);
    return filtered;
  }
}
