/**
 * SERVICIO DE GESTIÓN FORMAL DE CONTRATOS, PÓLIZAS, OTROSÍES Y CUPO RUP (ESQUEMA V3)
 * - Persistencia 100 % en Firestore V3 (`COLECCIONES_V3.contratos`, `polizas`, `otrosies`, `documentosEdms`, `configuracionErp`).
 * - Cálculo de alertas de vencimiento de pólizas a 60 / 30 / 15 días.
 * - Disparo automático de `requiere_ampliacion` sobre pólizas vigentes al aprobar Otrosíes en plazo o valor.
 * - Cálculo de Cupo RUP / K Residual de Contratación ponderado por % participación en Consorcios/UT.
 */

import { collection, deleteDoc, doc, getDoc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFirebaseDb, getFirebaseStorage } from './firebaseClient';
import { COLECCIONES_V3 } from './spanishSchemaV3';
import {
  loadGranularCollection,
  upsertGranularDoc,
  deleteGranularDoc,
} from './granularRepositories';
import { recordAuditEvent } from './auditService';
import {
  Contract,
  ContractAddendum,
  ContractModality,
  ContractPolicy,
  ContractPolicyType,
  RupProfile,
  TenderAddendumLog,
} from '../../types';

export const CONTRACTS_COLLECTION = COLECCIONES_V3.contratos;

export function formatCopInput(val: number | string | undefined | null): string {
  const num = Number(String(val ?? '').replace(/[^0-9-]/g, '')) || 0;
  if (num === 0) return '';
  return `$ ${num.toLocaleString('es-CO')}`;
}

export function parseCopInput(raw: string): number {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
}

export interface EdmsContractDocument {
  id: string;
  contratoId: string;
  tipo:
    | 'Minuta Contractual'
    | 'Acta de Inicio'
    | 'Carátula Póliza'
    | 'Carátula Póliza de Cumplimiento'
    | 'Carátula Póliza de Salarios'
    | 'Carátula Póliza de Estabilidad'
    | 'Póliza RCE'
    | 'RUT / Cámara de Comercio'
    | 'Otrosí Firmado'
    | 'Acta de Liquidación';
  codigo: string;
  fecha: string;
  estado: 'pendiente' | 'radicado' | 'aprobado' | 'vigente' | 'archivado';
  urlSoporte?: string;
  notas?: string;
  creadoEn: string;
  actualizadoEn: string;
}

export function normalizeContratoFromFirestore(id: string, raw: Record<string, any>): Contract {
  const rawStatus = String(raw.estado || raw.status || 'activo').toLowerCase().trim();
  const statusMap: Record<string, Contract['status']> = {
    borrador: 'borrador',
    en_legalizacion: 'activo',
    activo: 'activo',
    en_ejecucion: 'activo',
    suspendido: 'suspendido',
    liquidado: 'liquidado',
  };
  const status: Contract['status'] = statusMap[rawStatus] || 'activo';
  const valorBase = Number(raw.valorContratado ?? raw.contractValueCOP ?? raw.valorTotal ?? 0);
  const valorVigente = Number(raw.valorVigente ?? valorBase);
  const pctConsorcio = Number(raw.porcentajeConsorcio ?? raw.intecknoParticipationPct ?? 100);

  return {
    ...(raw as any),
    id,
    contractNumber: String(raw.contractNumber || raw.codigo || id),
    title: String(raw.title || raw.objetoContractual || 'Contrato sin objeto'),
    modality: (raw.modality || raw.modalidad || 'global') as ContractModality,
    clientName: String(raw.clientName || raw.terceroNombre || raw.clienteNombre || raw.terceroId || 'Cliente'),
    clientNit: String(raw.clientNit || raw.terceroNit || ''),
    projectId: raw.projectId || raw.proyectoId || undefined,
    projectCode: raw.projectCode || raw.proyectoCodigo || raw.proyectoId || undefined,
    opportunityId: raw.opportunityId || raw.oportunidadId || undefined,
    contractValueCOP: valorVigente,
    advancePercentage: Number(raw.advancePercentage ?? raw.anticipoPct ?? 0),
    retentionPercentage: Number(raw.retentionPercentage ?? raw.retegarantiaPct ?? 0),
    penaltyClausePct: Number(raw.penaltyClausePct ?? 0),
    startDate: String(raw.startDate || raw.fechaInicio || ''),
    endDate: String(raw.fechaFinVigente || raw.endDate || raw.fechaFin || ''),
    status,
    isConsortium: Boolean(raw.isConsortium ?? pctConsorcio < 100),
    intecknoParticipationPct: pctConsorcio,
    policies: Array.isArray(raw.policies) ? raw.policies : [],
    addendums: Array.isArray(raw.addendums) ? raw.addendums : [],
    createdAt: String(raw.createdAt || raw.creadoEn || new Date().toISOString()),
    updatedAt: String(raw.updatedAt || raw.actualizadoEn || new Date().toISOString()),
  };
}

export const CONTRACT_MODALITY_LABELS: Record<ContractModality, string> = {
  global: 'Precio Global Fijo',
  precios_unitarios: 'Precios Unitarios (APU)',
  administracion_delegada: 'Administración Delegada',
  bolsa_horas: 'Bolsa de Horas',
  sla_mantenimiento: 'SLA Mantenimiento',
};

export const POLICY_TYPE_LABELS: Record<ContractPolicyType, string> = {
  seriedad: 'Seriedad de la Oferta',
  buen_manejo_anticipo: 'Buen Manejo y Correcta Inversión del Anticipo',
  cumplimiento: 'Cumplimiento del Contrato',
  salarios_prestaciones: 'Salarios y Prestaciones Sociales',
  estabilidad_obra: 'Estabilidad y Calidad de Obra',
  calidad_servicio: 'Calidad del Servicio',
  rce: 'Responsabilidad Civil Extracontractual (RCE)',
};

export const DEFAULT_RUP_PROFILE: RupProfile = {
  id: 'rup_profile',
  rupNumber: '',
  rupRenewalDate: '',
  kMaxContractingCOP: 0,
  unspscCodes: [],
};

export async function loadContractsFromCloud(): Promise<Contract[]> {
  const rows = await loadGranularCollection<Record<string, any>>(CONTRACTS_COLLECTION, 1000);
  return rows.map((r) => normalizeContratoFromFirestore(String(r.id || r.codigo || ''), r));
}

export function subscribeToContractsCloud(
  onUpdate: (contracts: Contract[]) => void
): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  return onSnapshot(collection(db, COLECCIONES_V3.contratos), (snap) => {
    const list = snap.docs.map((d) => normalizeContratoFromFirestore(d.id, d.data() as Record<string, any>));
    onUpdate(list);
  });
}

export async function saveContractToCloud(contract: Contract, actorId?: string): Promise<boolean> {
  const payload = JSON.parse(
    JSON.stringify({
      ...contract,
      codigo: contract.contractNumber,
      objetoContractual: contract.title,
      modalidad: contract.modality,
      valorContratado: contract.contractValueCOP,
      valorVigente: (contract as any).valorVigente ?? contract.contractValueCOP,
      anticipoPct: contract.advancePercentage,
      retegarantiaPct: contract.retentionPercentage,
      porcentajeConsorcio: contract.intecknoParticipationPct ?? 100,
      fechaInicio: contract.startDate,
      fechaFin: contract.endDate,
      fechaFinVigente: contract.endDate,
      estado: (contract as any).estado || contract.status,
      actualizadoEn: new Date().toISOString(),
    })
  );
  return upsertGranularDoc(CONTRACTS_COLLECTION, payload, actorId);
}

export async function deleteContractFromCloud(contractId: string): Promise<boolean> {
  return deleteGranularDoc(CONTRACTS_COLLECTION, contractId);
}

export function subscribeToPoliciesCloud(onUpdate: (policies: ContractPolicy[]) => void): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  return onSnapshot(collection(db, COLECCIONES_V3.polizas), (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as ContractPolicy));
    onUpdate(list);
  });
}

export async function savePolicyToCloud(policy: ContractPolicy & { contratoId?: string }): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  const clean = JSON.parse(JSON.stringify({ ...policy, actualizadoEn: new Date().toISOString() }));
  await setDoc(doc(db, COLECCIONES_V3.polizas, policy.id), clean, { merge: true });
  return true;
}

export function subscribeToAddendumsCloud(onUpdate: (addendums: ContractAddendum[]) => void): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  return onSnapshot(collection(db, COLECCIONES_V3.otrosies), (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as ContractAddendum));
    onUpdate(list);
  });
}

export async function saveAddendumToCloud(addendum: ContractAddendum & { contratoId?: string }): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  const clean = JSON.parse(JSON.stringify({ ...addendum, actualizadoEn: new Date().toISOString() }));
  await setDoc(doc(db, COLECCIONES_V3.otrosies, addendum.id), clean, { merge: true });
  return true;
}

export function subscribeToEdmsDocsCloud(onUpdate: (docs: EdmsContractDocument[]) => void): Unsubscribe | null {
  const db = getFirebaseDb();
  if (!db) return null;
  return onSnapshot(collection(db, COLECCIONES_V3.documentosEdms), (snap) => {
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) } as EdmsContractDocument));
    onUpdate(list);
  });
}

export async function saveEdmsDocToCloud(edmsDoc: EdmsContractDocument): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  const clean = JSON.parse(JSON.stringify({ ...edmsDoc, actualizadoEn: new Date().toISOString() }));
  await setDoc(doc(db, COLECCIONES_V3.documentosEdms, edmsDoc.id), clean, { merge: true });
  return true;
}

export async function deletePolicyFromCloud(policyId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await deleteDoc(doc(db, COLECCIONES_V3.polizas, policyId));
  return true;
}

export async function deleteAddendumFromCloud(addendumId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await deleteDoc(doc(db, COLECCIONES_V3.otrosies, addendumId));
  return true;
}

export async function deleteEdmsDocFromCloud(docId: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  await deleteDoc(doc(db, COLECCIONES_V3.documentosEdms, docId));
  return true;
}

export async function uploadContractSupportFile(contratoId: string, file: File): Promise<string> {
  const allowedExt = /\.(pdf|png|jpe?g|webp)$/i;
  if (!allowedExt.test(file.name)) {
    throw new Error('Formato no permitido. Solo se aceptan PDF, PNG, JPG, JPEG o WEBP.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('El archivo supera el tamaño máximo de 15 MB.');
  }
  const storage = getFirebaseStorage();
  if (!storage) {
    throw new Error('Firebase Storage no está inicializado.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_');
  const storageRef = ref(storage, `contratos_edms/${contratoId || 'general'}/${Date.now()}_${safeName}`);
  await uploadBytes(storageRef, file);
  return getDownloadURL(storageRef);
}

export async function deleteContractSupportFile(urlSoporte?: string): Promise<void> {
  if (!urlSoporte) return;
  try {
    const storage = getFirebaseStorage();
    if (!storage) return;
    const fileRef = ref(storage, urlSoporte);
    await deleteObject(fileRef);
  } catch (err) {
    console.warn('[ContractService] No se pudo eliminar archivo de Storage:', err);
  }
}

export interface RupFinancialIndicatorsInput {
  activoCorrienteCOP: number;
  pasivoCorrienteCOP: number;
  activoTotalCOP: number;
  pasivoTotalCOP: number;
  patrimonioCOP: number;
  utilidadOperacionalCOP: number;
  gastosInteresesCOP: number;
  utilidadNetaCOP: number;
}

export function calculateRupFinancialIndicators(fin?: Partial<RupFinancialIndicatorsInput> | null) {
  const ac = Number(fin?.activoCorrienteCOP) || 0;
  const pc = Number(fin?.pasivoCorrienteCOP) || 0;
  const at = Number(fin?.activoTotalCOP) || 0;
  const pt = Number(fin?.pasivoTotalCOP) || 0;
  const pat = Number(fin?.patrimonioCOP) || 0;
  const uo = Number(fin?.utilidadOperacionalCOP) || 0;
  const gi = Number(fin?.gastosInteresesCOP) || 0;
  const un = Number(fin?.utilidadNetaCOP) || 0;

  return {
    liquidez: pc > 0 ? Math.round((ac / pc) * 100) / 100 : 0,
    endeudamientoPct: at > 0 ? Math.round((pt / at) * 10000) / 100 : 0,
    coberturaIntereses: gi > 0 ? Math.round((uo / gi) * 100) / 100 : null,
    roePct: pat > 0 ? Math.round((un / pat) * 10000) / 100 : 0,
    roaPct: at > 0 ? Math.round((un / at) * 10000) / 100 : 0,
  };
}

export async function extractLegalDocumentWithAI(
  file: File,
  docKind: 'contrato' | 'poliza' | 'otrosi' | 'adenda'
): Promise<Record<string, any>> {
  const apiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('VITE_GEMINI_API_KEY no configurada en el entorno.');
  }
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.includes(',') ? res.split(',')[1] : res);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });

  const schemas: Record<typeof docKind, string> = {
    contrato: '{"contractNumber":"","objectDescription":"","clientName":"","clientNit":"","baseValueCOP":0,"advancePercentage":0,"retentionPercentage":0,"startDate":"YYYY-MM-DD","endDate":"YYYY-MM-DD","isConsortium":false,"consortiumName":"","consortiumSharePct":100}',
    poliza: '{"policyNumber":"","insurer":"","policyType":"cumplimiento","coveragePercentage":20,"insuredAmountCOP":0,"premiumAmountCOP":0,"issueDate":"YYYY-MM-DD","expiryDate":"YYYY-MM-DD"}',
    otrosi: '{"code":"","title":"","modificationType":"valor","deltaValueCOP":0,"newEndDate":"YYYY-MM-DD"}',
    adenda: '{"code":"","type":"adenda","subject":"","impactSummary":""}',
  };

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: `Extrae los datos del documento legal (${docKind}) y responde ÚNICAMENTE con JSON válido siguiendo exactamente este esquema: ${schemas[docKind]}. Si un campo no aparece, déjalo vacío o en 0.`,
              },
              {
                inlineData: {
                  mimeType: file.type || 'application/pdf',
                  data: base64,
                },
              },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    }
  );
  if (!resp.ok) {
    throw new Error(`Error Gemini (${resp.status})`);
  }
  const json = await resp.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
  return JSON.parse(text);
}

const addMonthsToIso = (isoDate: string, months: number): string => {
  const base = isoDate ? new Date(`${isoDate}T00:00:00`) : new Date();
  if (Number.isNaN(base.getTime())) return new Date().toISOString().split('T')[0];
  base.setMonth(base.getMonth() + months);
  return base.toISOString().split('T')[0];
};

const addYearsToIso = (isoDate: string, years: number): string => addMonthsToIso(isoDate, years * 12);

export function buildStandardPoliciesForContract(contract: Contract): Array<ContractPolicy & { contratoId: string; porcentajeAmparo: number }> {
  const valor = Number((contract as any).valorVigente ?? contract.contractValueCOP) || 0;
  const anticipoPct = Number(contract.advancePercentage) || 0;
  const startDate = contract.startDate || new Date().toISOString().split('T')[0];
  const baseEndDate = contract.endDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
  const defs: Array<{ type: ContractPolicyType; pct: number; amount: number; expiryDate: string; label: string }> = [
    { type: 'cumplimiento', pct: 20, amount: Math.round(valor * 0.2), expiryDate: addMonthsToIso(baseEndDate, 6), label: 'Cumplimiento (20% · +6 meses)' },
    ...(anticipoPct > 0
      ? [{ type: 'buen_manejo_anticipo' as ContractPolicyType, pct: 100, amount: Math.round(valor * (anticipoPct / 100)), expiryDate: addMonthsToIso(baseEndDate, 6), label: `Buen Manejo Anticipo (100% del ${anticipoPct}% · +6 meses)` }]
      : []),
    { type: 'salarios_prestaciones', pct: 10, amount: Math.round(valor * 0.1), expiryDate: addYearsToIso(baseEndDate, 3), label: 'Salarios y Prestaciones (10% · +3 años)' },
    { type: 'estabilidad_obra', pct: 20, amount: Math.round(valor * 0.2), expiryDate: addYearsToIso(baseEndDate, 5), label: 'Estabilidad / Calidad (20% · +5 años)' },
    { type: 'rce', pct: 10, amount: Math.round(valor * 0.1), expiryDate: baseEndDate, label: 'RCE (10% · Ejecución)' },
  ];
  return defs.map((d, idx) => ({
    id: `POL-${contract.contractNumber}-${d.type.toUpperCase().slice(0, 4)}-${idx + 1}`,
    contractId: contract.id,
    contratoId: contract.id,
    policyType: d.type,
    policyNumber: `PEND-${contract.contractNumber}-${idx + 1}`,
    insurerName: 'Por asignar aseguradora',
    insuredAmountCOP: d.amount,
    porcentajeAmparo: d.pct,
    startDate,
    expiryDate: d.expiryDate,
    status: 'pendiente_emision' as any,
    notes: d.label,
  }));
}

export function getSuggestedPolicyExpiryDate(policyType: ContractPolicyType, contractEndDate: string): string {
  const baseEnd = contractEndDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
  if (policyType === 'cumplimiento' || policyType === 'buen_manejo_anticipo') return addMonthsToIso(baseEnd, 6);
  if (policyType === 'salarios_prestaciones') return addYearsToIso(baseEnd, 3);
  if (policyType === 'estabilidad_obra' || policyType === 'calidad_servicio') return addYearsToIso(baseEnd, 5);
  return baseEnd;
}

export function buildInitialEdmsChecklistForContract(contract: Contract): EdmsContractDocument[] {
  const now = new Date().toISOString();
  const fecha = contract.startDate || now.slice(0, 10);
  const tipos: EdmsContractDocument['tipo'][] = [
    'Minuta Contractual',
    'Acta de Inicio',
    'Carátula Póliza de Cumplimiento',
    'Carátula Póliza de Salarios',
    'Carátula Póliza de Estabilidad',
    'Póliza RCE',
    'RUT / Cámara de Comercio',
  ];
  return tipos.map((tipo, idx) => ({
    id: `EDMS-${contract.contractNumber}-${idx + 1}`,
    contratoId: contract.id,
    tipo,
    codigo: `PEND-${contract.contractNumber}-${String(idx + 1).padStart(2, '0')}`,
    fecha,
    estado: 'pendiente',
    creadoEn: now,
    actualizadoEn: now,
  }));
}

export function reconcilePoliciesOnContractEdit(
  prevContract: Contract,
  nextContract: Contract,
  existingPolicies: ContractPolicy[]
): {
  updatedPolicies: Array<ContractPolicy & { contratoId: string }>;
  createdPolicies: Array<ContractPolicy & { contratoId: string; porcentajeAmparo: number }>;
  affectedCount: number;
} {
  const valor = Number((nextContract as any).valorVigente ?? nextContract.contractValueCOP) || 0;
  const prevValor = Number((prevContract as any).valorVigente ?? prevContract.contractValueCOP) || 0;
  const anticipoPct = Number(nextContract.advancePercentage) || 0;
  const endDate = nextContract.endDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];
  const valueIncreased = valor > prevValor;
  const dateExtended = Boolean(endDate && prevContract.endDate && endDate > prevContract.endDate);

  const pctByType: Record<ContractPolicyType, number> = {
    seriedad: 10,
    cumplimiento: 20,
    buen_manejo_anticipo: anticipoPct,
    salarios_prestaciones: 10,
    estabilidad_obra: 20,
    calidad_servicio: 20,
    rce: 10,
  };

  let affectedCount = 0;
  const updatedPolicies: Array<ContractPolicy & { contratoId: string }> = existingPolicies.map((pol) => {
    const pct = Number((pol as any).porcentajeAmparo ?? pctByType[pol.policyType]) || 10;
    if ((pol.status as string) === 'pendiente_emision') {
      affectedCount += 1;
      return {
        ...pol,
        contratoId: nextContract.id,
        insuredAmountCOP: Math.round(valor * (pct / 100)),
        startDate: nextContract.startDate || pol.startDate,
        expiryDate: getSuggestedPolicyExpiryDate(pol.policyType, endDate),
      };
    }
    if (pol.status === 'vigente' && (valueIncreased || dateExtended)) {
      affectedCount += 1;
      return {
        ...pol,
        contratoId: nextContract.id,
        status: 'requiere_ampliacion',
        requiresExpansionReason: `Actualización contractual (${valueIncreased ? 'valor' : ''}${valueIncreased && dateExtended ? ' y ' : ''}${dateExtended ? 'plazo' : ''})`,
      };
    }
    return { ...pol, contratoId: nextContract.id };
  });

  const createdPolicies: Array<ContractPolicy & { contratoId: string; porcentajeAmparo: number }> = [];
  if (anticipoPct > 0 && !existingPolicies.some((p) => p.policyType === 'buen_manejo_anticipo')) {
    createdPolicies.push({
      id: `POL-${nextContract.contractNumber}-ANT-${Date.now().toString().slice(-4)}`,
      contractId: nextContract.id,
      contratoId: nextContract.id,
      policyType: 'buen_manejo_anticipo',
      policyNumber: `PEND-${nextContract.contractNumber}-ANT`,
      insurerName: 'Por asignar aseguradora',
      insuredAmountCOP: Math.round(valor * (anticipoPct / 100)),
      porcentajeAmparo: 100,
      startDate: nextContract.startDate || new Date().toISOString().split('T')[0],
      expiryDate: addMonthsToIso(endDate, 6),
      status: 'pendiente_emision' as any,
      notes: `Buen Manejo Anticipo (100% del ${anticipoPct}% · +6 meses)`,
    });
  }

  return { updatedPolicies, createdPolicies, affectedCount };
}

export function getNextColombiaRupRenewalDate(refDate: Date = new Date()): string {
  const getFifthBusinessDayOfApril = (year: number): string => {
    let businessDays = 0;
    for (let day = 1; day <= 30; day++) {
      const d = new Date(year, 3, day); // Abril = 3
      const dow = d.getDay();
      if (dow !== 0 && dow !== 6) {
        businessDays += 1;
        if (businessDays === 5) {
          return `${year}-04-${String(day).padStart(2, '0')}`;
        }
      }
    }
    return `${year}-04-07`;
  };

  const currentYearDate = getFifthBusinessDayOfApril(refDate.getFullYear());
  const todayIso = refDate.toISOString().split('T')[0];
  if (todayIso <= currentYearDate) return currentYearDate;
  return getFifthBusinessDayOfApril(refDate.getFullYear() + 1);
}

export async function loadRupProfileFromCloud(): Promise<RupProfile> {
  const db = getFirebaseDb();
  if (!db) return DEFAULT_RUP_PROFILE;
  try {
    const snap = await getDoc(doc(db, COLECCIONES_V3.configuracionErp, 'rup_profile'));
    if (snap.exists()) {
      return { ...DEFAULT_RUP_PROFILE, ...(snap.data() as Partial<RupProfile>) };
    }
  } catch (err) {
    console.warn('[ContractService] Error leyendo RUP:', err);
  }
  return DEFAULT_RUP_PROFILE;
}

export async function saveRupProfileToCloud(
  profile: RupProfile,
  actorId: string,
  actorName: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  try {
    const payload = {
      ...profile,
      id: 'rup_profile',
      updatedAt: new Date().toISOString(),
      updatedBy: actorId,
    };
    await setDoc(doc(db, COLECCIONES_V3.configuracionErp, 'rup_profile'), JSON.parse(JSON.stringify(payload)), {
      merge: true,
    });
    recordAuditEvent({
      action: 'po_approved',
      module: 'compras',
      performedByUserId: actorId,
      performedByName: actorName,
      targetEntityId: 'rup_profile',
      details: `Actualización Cupo RUP: K Máximo $${Number(profile.kMaxContractingCOP || 0).toLocaleString('es-CO')} COP`,
    }).catch(() => {});
    return true;
  } catch (err) {
    console.error('[ContractService] Error guardando RUP:', err);
    return false;
  }
}

export async function loadTenderAddendumsFromCloud(): Promise<TenderAddendumLog[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDoc(doc(db, COLECCIONES_V3.configuracionErp, 'tender_addendums_log'));
    if (snap.exists() && Array.isArray(snap.data()?.items)) {
      return snap.data()!.items as TenderAddendumLog[];
    }
  } catch {}
  return [];
}

export async function saveTenderAddendumsToCloud(
  items: TenderAddendumLog[],
  actorId: string
): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  try {
    await setDoc(
      doc(db, COLECCIONES_V3.configuracionErp, 'tender_addendums_log'),
      JSON.parse(
        JSON.stringify({
          id: 'tender_addendums_log',
          items: items.slice(0, 300),
          updatedAt: new Date().toISOString(),
          updatedBy: actorId,
        })
      ),
      { merge: true }
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Evalúa alerta 60 / 30 / 15 días sobre una póliza contractual.
 * Preserva explícitamente `requiere_ampliacion` cuando fue marcada por Otrosí.
 */
export function evaluatePolicyAlert(
  policy: ContractPolicy,
  refDateStr: string = new Date().toISOString().split('T')[0]
): {
  daysRemaining: number;
  alertTier: 'vencida' | 'critica_15d' | 'media_30d' | 'temprana_60d' | 'ok' | 'requiere_ampliacion' | 'pendiente_emision';
  effectiveStatus: ContractPolicy['status'];
} {
  const refMs = new Date(`${refDateStr}T00:00:00`).getTime();
  const expMs = new Date(`${policy.expiryDate}T00:00:00`).getTime();
  const daysRemaining = Number.isFinite(expMs)
    ? Math.ceil((expMs - refMs) / (1000 * 60 * 60 * 24))
    : 999;

  if ((policy.status as string) === 'pendiente_emision') {
    return { daysRemaining, alertTier: 'pendiente_emision', effectiveStatus: 'pendiente_emision' as any };
  }
  if (policy.status === 'requiere_ampliacion') {
    return { daysRemaining, alertTier: 'requiere_ampliacion', effectiveStatus: 'requiere_ampliacion' };
  }
  if (daysRemaining <= 0) {
    return { daysRemaining, alertTier: 'vencida', effectiveStatus: 'vencida' };
  }
  if (daysRemaining <= 15) {
    return { daysRemaining, alertTier: 'critica_15d', effectiveStatus: 'por_vencer' };
  }
  if (daysRemaining <= 30) {
    return { daysRemaining, alertTier: 'media_30d', effectiveStatus: 'por_vencer' };
  }
  if (daysRemaining <= 60) {
    return { daysRemaining, alertTier: 'temprana_60d', effectiveStatus: 'por_vencer' };
  }
  return { daysRemaining, alertTier: 'ok', effectiveStatus: 'vigente' };
}

export function evaluateRupRenewalAlert(
  rupRenewalDate?: string,
  refDateStr: string = new Date().toISOString().split('T')[0]
): { isAlert: boolean; isExpired: boolean; daysRemaining: number | null } {
  if (!rupRenewalDate) return { isAlert: false, isExpired: false, daysRemaining: null };
  const refMs = new Date(`${refDateStr}T00:00:00`).getTime();
  const renMs = new Date(`${rupRenewalDate}T00:00:00`).getTime();
  if (!Number.isFinite(renMs)) return { isAlert: false, isExpired: false, daysRemaining: null };
  const daysRemaining = Math.ceil((renMs - refMs) / (1000 * 60 * 60 * 24));
  return {
    isAlert: daysRemaining <= 60,
    isExpired: daysRemaining <= 0,
    daysRemaining,
  };
}

/**
 * Aprueba un Otrosí / Orden de Cambio en valor o plazo:
 * - Actualiza valor y/o fecha fin del contrato.
 * - Marca automáticamente todas las pólizas vigentes/por vencer como `requiere_ampliacion`.
 */
export function applyContractAddendumWithPolicyAlert(params: {
  contract: Contract;
  addendum: ContractAddendum;
}): { updatedContract: Contract; affectedPoliciesCount: number } {
  const { contract, addendum } = params;
  const changesValue = Number(addendum.valueDeltaCOP) !== 0;
  const changesDate = Boolean(addendum.newEndDate && addendum.newEndDate > contract.endDate);
  const triggersPolicyExpansion = changesValue || changesDate;

  let affectedPoliciesCount = 0;
  const nextPolicies: ContractPolicy[] = (contract.policies || []).map((pol) => {
    if (!triggersPolicyExpansion || pol.status === 'vencida') return pol;
    affectedPoliciesCount += 1;
    const reasonParts: string[] = [];
    if (changesValue) {
      reasonParts.push(`Valor +$${Number(addendum.valueDeltaCOP).toLocaleString('es-CO')} COP`);
    }
    if (changesDate && addendum.newEndDate) {
      reasonParts.push(`Plazo hasta ${addendum.newEndDate}`);
    }
    return {
      ...pol,
      status: 'requiere_ampliacion',
      requiresExpansionReason: `Otrosí ${addendum.code}: ${reasonParts.join(' • ')}`,
    };
  });

  const updatedContract: Contract = {
    ...contract,
    contractValueCOP: Math.max(0, (Number(contract.contractValueCOP) || 0) + (Number(addendum.valueDeltaCOP) || 0)),
    endDate: changesDate && addendum.newEndDate ? addendum.newEndDate : contract.endDate,
    policies: nextPolicies,
    addendums: [addendum, ...(contract.addendums || [])],
    updatedAt: new Date().toISOString(),
  };

  return { updatedContract, affectedPoliciesCount };
}

/**
 * Calcula Cupo RUP / K Residual de Contratación ponderando participación en Consorcios/UT.
 */
export function computeRupResidualSummary(rup: RupProfile, contracts: Contract[]): {
  kMaxCOP: number;
  committedCOP: number;
  kResidualCOP: number;
  utilizationPct: number;
} {
  const kMaxCOP = Math.max(0, Number(rup.kMaxContractingCOP) || 0);
  const committedCOP = contracts
    .filter((c) => {
      const st = String((c as any).estado || c.status || '').toLowerCase();
      return st === 'activo' || st === 'en_ejecucion' || st === 'en_legalizacion' || st === 'suspendido';
    })
    .reduce((sum, c) => {
      const pct = Number((c as any).porcentajeConsorcio ?? c.intecknoParticipationPct ?? 100);
      const share = Math.min(100, Math.max(0, pct)) / 100;
      const valor = Number((c as any).valorVigente ?? c.contractValueCOP) || 0;
      return sum + valor * share;
    }, 0);

  const kResidualCOP = Math.max(0, kMaxCOP - committedCOP);
  const utilizationPct = kMaxCOP > 0 ? Math.min(100, Math.round((committedCOP / kMaxCOP) * 100)) : 0;

  return { kMaxCOP, committedCOP, kResidualCOP, utilizationPct };
}
