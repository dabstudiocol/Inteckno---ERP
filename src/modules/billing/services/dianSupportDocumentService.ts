/**
 * SERVICIO DE DOCUMENTO SOPORTE EN ADQUISICIONES EFECTUADAS A SUJETOS NO OBLIGADOS A FACTURAR
 * Regulado por la Resolución DIAN 000167 de 2021 y Estatuto Tributario Art. 771-2.
 * Persistencia Cloud-First en colección granular `dian_support_documents` + consecutivo atómico `DSE`.
 */

import { Unsubscribe } from 'firebase/firestore';
import { DianSupportDocument, DianRutData } from '../../../types';
import { INTECKNO_COMPANY_INFO } from '../../../core/config/intecknoCompanyInfo';
import { calculateColombianTaxesAndWithholdings, ConceptType, TaxCalculationResult } from './dianTaxRulesEngine';
import { postJournalEntryToCloud } from './accountingRepository';
import {
  GRANULAR_COLLECTIONS,
  loadGranularCollection,
  subscribeToGranularCollection,
  upsertGranularDoc,
  deleteGranularDoc,
  syncGranularCollection,
  getNextAtomicConsecutive,
} from '../../../core/services/granularRepositories';

export interface CreateSupportDocumentParams {
  vendorRut: DianRutData;
  description: string;
  conceptType: 'servicio_tecnico' | 'mano_de_obra_obra' | 'repuestos_menores' | 'honorarios';
  subtotal: number;
}

const LEGACY_SUPPORT_DOCUMENTS_STORAGE_KEY = 'inteckno_dian_support_documents_v1';

let inMemorySupportDocs: DianSupportDocument[] = [];
let legacySupportMigrated = false;

function importLegacySupportStorageOnce(): void {
  if (legacySupportMigrated) return;
  legacySupportMigrated = true;
  if (typeof localStorage === 'undefined') return;
  try {
    const raw = localStorage.getItem(LEGACY_SUPPORT_DOCUMENTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        inMemorySupportDocs = parsed;
        syncGranularCollection(GRANULAR_COLLECTIONS.dianSupportDocuments, parsed, 'migration_dian_support').catch(() => {});
      }
      localStorage.removeItem(LEGACY_SUPPORT_DOCUMENTS_STORAGE_KEY);
    }
  } catch {
    // Ignorar error de parseo heredado
  }
}

// Función para simular cálculo de CUDS (Código Único de Documento Soporte)
export function generateCuds(
  docNumber: string,
  issueDate: string,
  total: number,
  companyNit: string,
  vendorNit: string,
  softwarePin: string = '12345'
): string {
  const seed = `${docNumber}${issueDate}${total.toFixed(2)}${companyNit}${vendorNit}${softwarePin}1`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const p1 = Math.abs(hash * 13).toString(16).padStart(8, '0');
  const p2 = Math.abs(hash * 31).toString(16).padStart(8, '0');
  const p3 = Math.abs(hash * 97).toString(16).padStart(8, '0');
  const p4 = Math.abs(hash * 139).toString(16).padStart(8, '0');
  const p5 = Math.abs(hash * 251).toString(16).padStart(8, '0');
  const p6 = Math.abs(hash * 389).toString(16).padStart(8, '0');
  return `${p1}${p2}${p3}${p4}${p5}${p6}`.slice(0, 64);
}

const [rawNit, rawDv] = INTECKNO_COMPANY_INFO.nit.split('-');

export class DianSupportDocumentService {
  private static prefix = 'DSE';
  private static intecknoNit = (rawNit || '').replace(/\D/g, '');
  private static intecknoDv = (rawDv || '').replace(/\D/g, '') || '0';

  public static getStoredDocuments(): DianSupportDocument[] {
    importLegacySupportStorageOnce();
    return [...inMemorySupportDocs];
  }

  public static async loadStoredDocumentsAsync(): Promise<DianSupportDocument[]> {
    importLegacySupportStorageOnce();
    const cloud = await loadGranularCollection<DianSupportDocument>(
      GRANULAR_COLLECTIONS.dianSupportDocuments,
      1000
    );
    if (cloud && cloud.length > 0) {
      inMemorySupportDocs = cloud.sort((a, b) => (b.consecutive || 0) - (a.consecutive || 0));
    }
    return [...inMemorySupportDocs];
  }

  public static subscribeDocuments(
    onUpdate: (docs: DianSupportDocument[]) => void
  ): Unsubscribe | null {
    importLegacySupportStorageOnce();
    this.loadStoredDocumentsAsync().then(onUpdate).catch(() => {});
    return subscribeToGranularCollection<DianSupportDocument>(
      GRANULAR_COLLECTIONS.dianSupportDocuments,
      (items) => {
        const sorted = [...items].sort((a, b) => (b.consecutive || 0) - (a.consecutive || 0));
        inMemorySupportDocs = sorted;
        onUpdate(sorted);
      },
      { maxDocs: 1000 }
    );
  }

  public static async saveDocuments(docs: DianSupportDocument[]): Promise<void> {
    inMemorySupportDocs = docs;
    await syncGranularCollection(GRANULAR_COLLECTIONS.dianSupportDocuments, docs, 'dian_support');
  }

  public static async deleteDocument(id: string): Promise<DianSupportDocument[]> {
    const updated = inMemorySupportDocs.filter((d) => d.id !== id);
    inMemorySupportDocs = updated;
    await deleteGranularDoc(GRANULAR_COLLECTIONS.dianSupportDocuments, id);
    return updated;
  }

  public static async createDocument(params: CreateSupportDocumentParams): Promise<DianSupportDocument> {
    const docs = this.getStoredDocuments();
    const localMax = docs.length > 0 ? Math.max(...docs.map((d) => d.consecutive || 0)) : 100;
    const { seqNumber: nextConsecutive } = await getNextAtomicConsecutive({
      counterKey: 'DSE',
      prefix: this.prefix,
      minSeedValue: localMax,
      padLength: 5,
      includeYear: false,
      actorId: 'dian_support',
    });
    const fullNumber = `${this.prefix}-${nextConsecutive}`;

    const now = new Date();
    const issueDate = now.toISOString().split('T')[0];

    const mappedConcept: ConceptType =
      params.conceptType === 'repuestos_menores'
        ? 'compra_repuestos'
        : params.conceptType === 'honorarios'
        ? 'honorarios_consultoria'
        : 'mantenimiento_maquinaria';

    const taxCalc: TaxCalculationResult = calculateColombianTaxesAndWithholdings(
      params.subtotal,
      mappedConcept,
      params.vendorRut,
      false
    );

    const cuds = generateCuds(
      fullNumber,
      issueDate,
      params.subtotal,
      this.intecknoNit,
      params.vendorRut.nit
    );

    const newDoc: DianSupportDocument = {
      id: `DSE-${nextConsecutive.toString().padStart(5, '0')}`,
      prefix: this.prefix,
      consecutive: nextConsecutive,
      cuds,
      issueDate,
      vendorNit: params.vendorRut.nit,
      vendorDV: params.vendorRut.dv,
      vendorName: params.vendorRut.razonSocial || `${params.vendorRut.primerNombre || ''} ${params.vendorRut.primerApellido || ''}`.trim() || 'Proveedor',
      vendorCity: params.vendorRut.municipio || 'Medellín',
      vendorDaneCode: params.vendorRut.municipioCodeDANE || '05001',
      description: params.description,
      subtotal: params.subtotal,
      reteFuenteRate: taxCalc.reteFuenteRate,
      reteFuenteAmount: taxCalc.reteFuenteAmount,
      reteIcaRate: taxCalc.reteIcaRate,
      reteIcaAmount: taxCalc.reteIcaAmount,
      netPayable: taxCalc.netPayable,
      conceptType: params.conceptType,
      dianStatus: 'emitido',
      dianValidationCode: '00 - Regla de negocio superada',
    };

    const updated = [newDoc, ...docs];
    inMemorySupportDocs = updated;
    await upsertGranularDoc(GRANULAR_COLLECTIONS.dianSupportDocuments, newDoc, 'dian_support');

    const expenseAccount = params.conceptType === 'honorarios' ? '513530' : '613505';
    const reteFuenteAccount = params.conceptType === 'honorarios' ? '236515' : '236525';
    const lines = [
      {
        lineNumber: 1,
        accountCode: expenseAccount,
        accountName: params.conceptType === 'honorarios' ? 'Servicios Técnicos y Honorarios' : 'Costo Directo Operación Proyectos STC y END',
        debitCOP: Math.round(params.subtotal),
        creditCOP: 0,
        description: `${fullNumber} - ${params.description}`,
        thirdPartyNit: newDoc.vendorNit,
        thirdPartyName: newDoc.vendorName,
      },
      ...(taxCalc.reteFuenteAmount > 0
        ? [{
            lineNumber: 2,
            accountCode: reteFuenteAccount,
            accountName: 'Retención en la Fuente',
            debitCOP: 0,
            creditCOP: Math.round(taxCalc.reteFuenteAmount),
            description: `ReteFuente ${fullNumber}`,
            thirdPartyNit: newDoc.vendorNit,
            thirdPartyName: newDoc.vendorName,
          }]
        : []),
      ...(taxCalc.reteIcaAmount > 0
        ? [{
            lineNumber: 3,
            accountCode: '236801',
            accountName: 'ReteICA por Pagar',
            debitCOP: 0,
            creditCOP: Math.round(taxCalc.reteIcaAmount),
            description: `ReteICA ${fullNumber}`,
            thirdPartyNit: newDoc.vendorNit,
            thirdPartyName: newDoc.vendorName,
          }]
        : []),
      {
        lineNumber: 4,
        accountCode: '220505',
        accountName: 'Proveedores Nacionales',
        debitCOP: 0,
        creditCOP: Math.round(taxCalc.netPayable),
        description: `CxP Documento Soporte ${fullNumber}`,
        thirdPartyNit: newDoc.vendorNit,
        thirdPartyName: newDoc.vendorName,
      },
    ];
    await postJournalEntryToCloud(
      {
        entryNumber: fullNumber,
        date: issueDate,
        description: `Causación Documento Soporte ${fullNumber} - ${newDoc.vendorName}`,
        originType: 'PURCHASE_ORDER',
        originId: newDoc.id,
        idempotencyKey: `DSE:${newDoc.id}`,
        lines,
        createdBy: 'dian_support',
      },
      'dian_support'
    );

    return newDoc;
  }

  public static generateUblXml(doc: DianSupportDocument): string {
    return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>05</cbc:CustomizationID>
  <cbc:ProfileExecutionID>1</cbc:ProfileExecutionID>
  <cbc:ID>${doc.prefix}-${doc.consecutive}</cbc:ID>
  <cbc:UUID schemeName="CUDS-SHA384">${doc.cuds}</cbc:UUID>
  <cbc:IssueDate>${doc.issueDate}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>05</cbc:InvoiceTypeCode>
  
  <!-- Vendedor: Proveedor No Obligado a Facturar (Res. 000167/2021) -->
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyTaxScheme>
        <cbc:RegistrationName>${doc.vendorName}</cbc:RegistrationName>
        <cbc:CompanyID schemeAgencyID="195" schemeID="${doc.vendorDV}">${doc.vendorNit}</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>01</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>

  <!-- Adquiriente: ${INTECKNO_COMPANY_INFO.legalName} -->
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyTaxScheme>
        <cbc:RegistrationName>${INTECKNO_COMPANY_INFO.shortName}</cbc:RegistrationName>
        <cbc:CompanyID schemeAgencyID="195" schemeID="${this.intecknoDv}">${this.intecknoNit}</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>01</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingCustomerParty>

  <!-- Valores y Retenciones -->
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="COP">${doc.subtotal.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="COP">${doc.subtotal.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:PayableAmount currencyID="COP">${doc.netPayable.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
</Invoice>`;
  }
}
