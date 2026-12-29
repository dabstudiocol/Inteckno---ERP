import React, { useState, useMemo, useEffect } from 'react';
import {
  ShieldAlert,
  CloudRain,
  FileCheck2,
  HardHat,
  Layers,
  Plus,
  CheckCircle2,
  Lock,
  ArrowRight,
  MapPin,
  Clock,
  Trash2,
  Upload,
  Printer,
  History,
} from 'lucide-react';
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { INTECKNO_COMPANY_INFO } from '../../../core/config/intecknoCompanyInfo';
import {
  Project,
  SiteLogEntry,
  ProgressCertificate,
  SubcontractorRecord,
  WbsBaseline,
} from '../../../types';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP, getStoredTRM } from '../../../core/services/trmService';

interface Props {
  project: Project;
}

const numeroALetrasCOP = (valor: number): string => {
  const n = Math.round(Math.max(0, Number(valor) || 0));
  if (n === 0) return 'CERO PESOS M/CTE';
  const u = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const esp = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
  const d = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CUARENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const dFix = ['', '', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const c = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
  void d;
  const centenas = (num: number): string => {
    if (num === 0) return '';
    if (num === 100) return 'CIEN';
    const cen = Math.floor(num / 100);
    const dec = num % 100;
    const decStr =
      dec === 0 ? '' :
      dec < 10 ? u[dec] :
      dec < 20 ? esp[dec - 10] :
      dec < 30 ? (dec === 20 ? 'VEINTE' : `VEINTI${u[dec - 20]}`) :
      `${dFix[Math.floor(dec / 10)]}${dec % 10 > 0 ? ` Y ${u[dec % 10]}` : ''}`;
    return `${c[cen]}${cen > 0 && decStr ? ' ' : ''}${decStr}`;
  };
  const millones = Math.floor(n / 1000000);
  const miles = Math.floor((n % 1000000) / 1000);
  const resto = n % 1000;
  const parts: string[] = [];
  if (millones > 0) parts.push(millones === 1 ? 'UN MILLÓN' : `${centenas(millones)} MILLONES`);
  if (miles > 0) parts.push(miles === 1 ? 'MIL' : `${centenas(miles)} MIL`);
  if (resto > 0) parts.push(centenas(resto));
  return `${parts.join(' ')} ${n === 1 ? 'PESO M/CTE' : 'PESOS M/CTE'}`;
};

const DEFAULT_CLOSURE_ITEMS = [
  { id: 'cl-1', label: 'Entrega de planos As-Built y memorias técnicas', completed: false },
  { id: 'cl-2', label: 'Acta de recibo a satisfacción firmada por cliente', completed: false },
  { id: 'cl-3', label: 'Paz y salvo de subcontratistas y planillas PILA', completed: false },
  { id: 'cl-4', label: 'Devolución total de equipos y herramienta a bodega', completed: false },
  { id: 'cl-5', label: 'Lecciones aprendidas y cierre financiero', completed: false },
];

export const Sprint13ProjectControls: React.FC<Props> = ({ project }) => {
  const erp = useErp() as any;
  const { updateProject, purchaseOrders, currentUser, notify, navigateWithContext } = erp;
  const sstInspections = erp.sstInspections || [];
  const employees = erp.employees || [];
  const partners = erp.partners || [];
  const [subTab, setSubTab] = useState<'3way' | 'bitacora' | 'actas' | 'subcontratistas' | 'wbs_cierre'>('3way');

  // 1. Control Presupuestal en 3 Vías
  const threeWayRows = useMemo(() => {
    const items = project.projectItems || [];
    const trm = getStoredTRM();
    const pos = purchaseOrders.filter(
      (po) =>
        po.projectId === project.id &&
        !['borrador', 'anulada', 'cancelada', 'rechazada'].includes((po.status || '').toLowerCase())
    );
    const matrix = project.costMatrix || [];

    const totalItemsBudget = items.reduce((s, it) => s + (Number(it.budgetPlanned) || 0), 0);
    const globalBaseBudget = Number(project.budgetPV || (project as any).budget || 0);

    return items.map((it, idx) => {
      const rawBudgeted = Number(it.budgetPlanned) || 0;
      const budgeted =
        totalItemsBudget === 0 && globalBaseBudget > 0 && (String(it.code || '').startsWith('01') || idx === 0)
          ? globalBaseBudget
          : rawBudgeted;
      const committed = pos
        .filter((po) => po.itemCode === it.code)
        .reduce((s, po) => {
          const poCOP = Number(po.totalAmountCOP) || (Number(po.totalAmountUSD) || 0) * trm;
          return s + poCOP;
        }, 0);
      const executed = matrix
        .filter((m) => m.itemCode === it.code)
        .reduce((s, m) => s + (Number((m as any).actualCost ?? (m as any).executedCost) || 0), 0);
      const available = budgeted - Math.max(committed, executed);
      return {
        code: it.code,
        name: it.name,
        budgeted,
        committed,
        executed,
        available,
        overBudget: available < 0,
      };
    });
  }, [project, purchaseOrders]);

  // 2. Bitácora Digital de Obra
  const [logWeather, setLogWeather] = useState<SiteLogEntry['weatherCondition']>('Despejado');
  const [logWind, setLogWind] = useState<number>(0);
  const [logGps, setLogGps] = useState<string>('');
  const [logNotes, setLogNotes] = useState<string>('');

  const handleAddSiteLog = async () => {
    if (!logNotes.trim()) {
      notify('warning', 'Bitácora', 'Ingresa las observaciones de campo.');
      return;
    }
    const isClimaticStandby =
      logWind > 40 || logWeather === 'Lluvia' || logWeather === 'Tormenta Eléctrica';
    const entry: SiteLogEntry = {
      id: `log-${Date.now()}`,
      projectId: project.id,
      date: new Date().toISOString().slice(0, 10),
      author: currentUser?.name || 'Residente',
      weatherCondition: logWeather,
      windSpeedKmh: logWind,
      isStandbyClaim: isClimaticStandby,
      gpsCoords: logGps || 'Sin GPS',
      interventoriaSigned: false,
      notes: logNotes.trim(),
    };
    await updateProject(project.id, {
      siteLogs: [entry, ...(project.siteLogs || [])],
    });
    setLogNotes('');
    setLogWind(0);
    notify(
      'success',
      'Bitácora Digital',
      entry.isStandbyClaim
        ? 'Registro guardado con Standby Climático (viento >40 km/h, lluvia o tormenta)'
        : 'Registro de bitácora guardado'
    );
  };

  const toggleInterventoriaSign = async (logId: string) => {
    const target = (project.siteLogs || []).find((l) => l.id === logId);
    if (target?.interventoriaSigned) {
      notify('info', 'Bitácora Digital', 'El visado de interventoría es inmutable y no puede revertirse.');
      return;
    }
    const next = (project.siteLogs || []).map((l) =>
      l.id === logId
        ? {
            ...l,
            interventoriaSigned: true,
            interventoriaName: currentUser?.name || 'Interventoría',
            interventoriaSignedAt: new Date().toISOString(),
          }
        : l
    );
    await updateProject(project.id, { siteLogs: next });
    notify('success', 'Bitácora Digital', 'Registro visado por Interventoría (inmutable).');
  };

  // 3. Actas de Corte / Avance
  const [certGross, setCertGross] = useState<number>(0);
  const [certAmort, setCertAmort] = useState<number>(0);
  const [certRet, setCertRet] = useState<number>(0);
  const [certPeriodStart, setCertPeriodStart] = useState<string>(() => {
    const certs = project.progressCertificates || [];
    if (certs.length > 0 && certs[0].periodEnd) {
      const d = new Date(`${certs[0].periodEnd}T00:00:00`);
      if (!Number.isNaN(d.getTime())) {
        d.setDate(d.getDate() + 1);
        return d.toISOString().slice(0, 10);
      }
    }
    return new Date().toISOString().slice(0, 10);
  });
  const [certPeriodEnd, setCertPeriodEnd] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [certPdfUrl, setCertPdfUrl] = useState<string>('');
  const [isUploadingCertPdf, setIsUploadingCertPdf] = useState<boolean>(false);
  const [certToDelete, setCertToDelete] = useState<ProgressCertificate | null>(null);
  const [actType, setActType] = useState<'anticipo' | 'parcial' | 'adicional' | 'ajuste_trm' | 'final'>('parcial');
  const [actRef, setActRef] = useState<string>('');
  const [actProgressPct, setActProgressPct] = useState<number>(0);
  const [actInterventor, setActInterventor] = useState<string>('');
  const [actTaxRegime, setActTaxRegime] = useState<'iva_pleno' | 'aiu'>('iva_pleno');
  const [actAdminPct, setActAdminPct] = useState<number>(0);
  const [actUnforeseenPct, setActUnforeseenPct] = useState<number>(0);
  const [actUtilityPct, setActUtilityPct] = useState<number>(0);
  const [actStampDuty, setActStampDuty] = useState<number>(0);
  const [chkPila, setChkPila] = useState<boolean>(false);
  const [chkPolizas, setChkPolizas] = useState<boolean>(false);
  const [chkMemoria, setChkMemoria] = useState<boolean>(false);
  const [chkDossier, setChkDossier] = useState<boolean>(false);
  const [actItemQtys, setActItemQtys] = useState<Record<string, number>>({});
  const [glosaTargetActa, setGlosaTargetActa] = useState<any | null>(null);
  const [glosaModalType, setGlosaModalType] = useState<'parcial' | 'total'>('parcial');
  const [glosaModalAmount, setGlosaModalAmount] = useState<number>(0);
  const [glosaModalNote, setGlosaModalNote] = useState<string>('');
  const [glosaModalSupportUrl, setGlosaModalSupportUrl] = useState<string>('');
  const [glosaModalDueDate, setGlosaModalDueDate] = useState<string>('');
  const [isUploadingGlosaPdf, setIsUploadingGlosaPdf] = useState<boolean>(false);
  const [recaudoTargetActa, setRecaudoTargetActa] = useState<any | null>(null);
  const [recaudoDate, setRecaudoDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [recaudoBank, setRecaudoBank] = useState<string>('');
  const [bankAccounts, setBankAccounts] = useState<string[]>([]);
  const [recaudoReceived, setRecaudoReceived] = useState<number>(0);
  const [recaudoRetefuente, setRecaudoRetefuente] = useState<number>(0);
  const [recaudoReteica, setRecaudoReteica] = useState<number>(0);
  const [recaudoReteiva, setRecaudoReteiva] = useState<number>(0);
  const [retentionsEditedManually, setRetentionsEditedManually] = useState<boolean>(false);
  const [recaudoReference, setRecaudoReference] = useState<string>('');
  const [recaudoBankFees, setRecaudoBankFees] = useState<number>(0);
  const [recaudoSupportUrl, setRecaudoSupportUrl] = useState<string>('');
  const [isUploadingRecaudoSupport, setIsUploadingRecaudoSupport] = useState<boolean>(false);
  const [auditModalAct, setAuditModalAct] = useState<any | null>(null);
  const [creditNoteModalAct, setCreditNoteModalAct] = useState<any | null>(null);
  const [ncNumber, setNcNumber] = useState<string>('');
  const [ncCufe, setNcCufe] = useState<string>('');
  const [ncType, setNcType] = useState<'total' | 'parcial'>('total');
  const [ncAmount, setNcAmount] = useState<number>(0);
  const [ncDianConcept, setNcDianConcept] = useState<string>('Anulación de factura electrónica');
  const [ncObservation, setNcObservation] = useState<string>('');
  const [subOrderNumber, setSubOrderNumber] = useState<string>('');
  const [subBudgetItemCode, setSubBudgetItemCode] = useState<string>('');
  const [subModality, setSubModality] = useState<string>('Precio Global Fijo (Suma Alzada)');
  const [subScope, setSubScope] = useState<string>('');
  const [subAddendums, setSubAddendums] = useState<number>(0);
  const [subAdvancePct, setSubAdvancePct] = useState<number>(0);
  const [subPaymentDays, setSubPaymentDays] = useState<number>(30);
  const [subEndDate, setSubEndDate] = useState<string>('');
  const [subBlockedReason, setSubBlockedReason] = useState<string>('');
  const [subUnit, setSubUnit] = useState<string>('Kg');
  const [subContractedQty, setSubContractedQty] = useState<number>(0);
  const [subUnitRate, setSubUnitRate] = useState<number>(0);
  const [subAdminBase, setSubAdminBase] = useState<number>(0);
  const [subFeePct, setSubFeePct] = useState<number>(10);
  const [subTaxRegime, setSubTaxRegime] = useState<'no_responsable' | 'iva_pleno' | 'aiu'>('no_responsable');
  const [subAiuA, setSubAiuA] = useState<number>(10);
  const [subAiuI, setSubAiuI] = useState<number>(5);
  const [subAiuU, setSubAiuU] = useState<number>(5);
  const [subStartDate, setSubStartDate] = useState<string>('');
  const [subReqPila, setSubReqPila] = useState<boolean>(true);
  const [subReqPolicy, setSubReqPolicy] = useState<boolean>(false);
  const [subReqHeights, setSubReqHeights] = useState<boolean>(false);
  const [subPolicyExpiry, setSubPolicyExpiry] = useState<string>('');
  const [subPilaUrl, setSubPilaUrl] = useState<string>('');
  const [subPilaName, setSubPilaName] = useState<string>('');
  const [subPilaPeriod, setSubPilaPeriod] = useState<string>('');
  const [subPolicyUrl, setSubPolicyUrl] = useState<string>('');
  const [subPolicyName, setSubPolicyName] = useState<string>('');
  const [subCertExpiry, setSubCertExpiry] = useState<string>('');
  const [subCertUrl, setSubCertUrl] = useState<string>('');
  const [subCertName, setSubCertName] = useState<string>('');
  const [subAuthorizedStaffList, setSubAuthorizedStaffList] = useState<Array<{ id: string; name: string; cedula: string; role: string; certificate: string; expiry: string; certUrl?: string; certName?: string }>>([]);
  const [subContractPdfUrl, setSubContractPdfUrl] = useState<string>('');
  const [subContractPdfName, setSubContractPdfName] = useState<string>('');
  const [hseqModalSub, setHseqModalSub] = useState<any | null>(null);
  const [hseqPilaPeriod, setHseqPilaPeriod] = useState<string>('');
  const [hseqPilaPayDate, setHseqPilaPayDate] = useState<string>('');
  const [hseqPilaUrl, setHseqPilaUrl] = useState<string>('');
  const [hseqPolicyUrl, setHseqPolicyUrl] = useState<string>('');
  const [hseqHeightsUrl, setHseqHeightsUrl] = useState<string>('');
  const [hseqAuthorizedStaff, setHseqAuthorizedStaff] = useState<string>('');
  const [hseqStaffList, setHseqStaffList] = useState<Array<{ id: string; name: string; cedula: string; role: string; certificate: string; expiry: string; certUrl?: string; certName?: string }>>([]);
  const [hseqArlRisk, setHseqArlRisk] = useState<string>('Riesgo IV');
  const [hseqPilaNumber, setHseqPilaNumber] = useState<string>('');
  const [hseqPolicyExpiry, setHseqPolicyExpiry] = useState<string>('');
  const [subCutSupervisor, setSubCutSupervisor] = useState<string>('');
  const [subCutSupportUrl, setSubCutSupportUrl] = useState<string>('');
  const [subCutPeriodStart, setSubCutPeriodStart] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [subCutPeriodEnd, setSubCutPeriodEnd] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [amendModalSub, setAmendModalSub] = useState<any | null>(null);
  const [amendAmount, setAmendAmount] = useState<number>(0);
  const [amendQty, setAmendQty] = useState<number>(0);
  const [amendEndDate, setAmendEndDate] = useState<string>('');
  const [amendNote, setAmendNote] = useState<string>('');
  const [amendSupportUrl, setAmendSupportUrl] = useState<string>('');
  const [cutInvoiceDrafts, setCutInvoiceDrafts] = useState<Record<string, string>>({});
  const [liquidateModalSub, setLiquidateModalSub] = useState<any | null>(null);
  const [liqPazYSalvoUrl, setLiqPazYSalvoUrl] = useState<string>('');
  const [liqQuality, setLiqQuality] = useState<number>(5);
  const [liqTimeliness, setLiqTimeliness] = useState<number>(5);
  const [liqHseq, setLiqHseq] = useState<number>(5);
  const [subCutTarget, setSubCutTarget] = useState<any | null>(null);
  const [subCutGross, setSubCutGross] = useState<number>(0);
  const [subCutAmort, setSubCutAmort] = useState<number>(0);
  const [subCutRet, setSubCutRet] = useState<number>(0);
  const [subCutBackcharge, setSubCutBackcharge] = useState<number>(0);
  const [subCutBackchargeReason, setSubCutBackchargeReason] = useState<string>('');
  const [subCutReteFuente, setSubCutReteFuente] = useState<number>(0);
  const [subCutReteIca, setSubCutReteIca] = useState<number>(0);
  const [subCutPilaChecked, setSubCutPilaChecked] = useState<boolean>(false);
  const [subCutQty, setSubCutQty] = useState<number>(0);
  const [subCutUnitRate, setSubCutUnitRate] = useState<number>(0);
  const [subCutPct, setSubCutPct] = useState<number>(0);
  const [subCutAdminCost, setSubCutAdminCost] = useState<number>(0);
  const [subCutFeePct, setSubCutFeePct] = useState<number>(10);
  const [subToDelete, setSubToDelete] = useState<any | null>(null);
  const [workerToDelete, setWorkerToDelete] = useState<{ list: 'form' | 'hseq'; index: number; name: string } | null>(null);
  const [freezeModalOpen, setFreezeModalOpen] = useState<boolean>(false);
  const [freezeName, setFreezeName] = useState<string>('');
  const [freezeReason, setFreezeReason] = useState<string>('');
  const [freezeDate, setFreezeDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [baselineDetailModal, setBaselineDetailModal] = useState<any | null>(null);
  const [curvaSModalOpen, setCurvaSModalOpen] = useState<boolean>(false);
  const [curvaSHoverIdx, setCurvaSHoverIdx] = useState<number | null>(null);
  const [lessonsLearnedDraft, setLessonsLearnedDraft] = useState<string>(() => String((project as any).closingChecklist?.lessonsLearned || ''));
  const [expandedSubId, setExpandedSubId] = useState<string | null>(null);
  const [expandedChapterCode, setExpandedChapterCode] = useState<string | null>(null);
  const DEFAULT_HSEQ_CARGOS = [
    { id: 'CARGO-1', nombre: 'Soldador Calificado', exige_vencimiento: false, activo: true },
    { id: 'CARGO-2', nombre: 'Armador / Tubero', exige_vencimiento: false, activo: true },
    { id: 'CARGO-3', nombre: 'Técnico Montaje', exige_vencimiento: false, activo: true },
    { id: 'CARGO-4', nombre: 'Ayudante', exige_vencimiento: false, activo: true },
    { id: 'CARGO-5', nombre: 'SISO / HSEQ', exige_vencimiento: false, activo: true },
    { id: 'CARGO-6', nombre: 'Supervisor', exige_vencimiento: false, activo: true },
  ];
  const DEFAULT_HSEQ_CERTIFICADOS = [
    { id: 'CERT-1', nombre: 'Alturas Avanzado', exige_vencimiento: true, activo: true },
    { id: 'CERT-2', nombre: 'Soldadura WPS/PQR', exige_vencimiento: true, activo: true },
    { id: 'CERT-3', nombre: 'Espacios Confinados', exige_vencimiento: true, activo: true },
    { id: 'CERT-4', nombre: 'Izaje / Aparejador', exige_vencimiento: true, activo: true },
    { id: 'CERT-5', nombre: 'N/A', exige_vencimiento: false, activo: true },
  ];
  const [hseqCargos, setHseqCargos] = useState<Array<{ id: string; nombre: string; exige_vencimiento: boolean; activo: boolean }>>(DEFAULT_HSEQ_CARGOS);
  const [hseqCertificados, setHseqCertificados] = useState<Array<{ id: string; nombre: string; exige_vencimiento: boolean; activo: boolean }>>(DEFAULT_HSEQ_CERTIFICADOS);
  const [hseqCatalogModalOpen, setHseqCatalogModalOpen] = useState<boolean>(false);
  const [newCargoName, setNewCargoName] = useState<string>('');
  const [newCertName, setNewCertName] = useState<string>('');
  const [newCertRequiresExpiry, setNewCertRequiresExpiry] = useState<boolean>(true);

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;
    const catRef = doc(db, COLECCIONES_V3.configuracionErp, 'catalogos_hseq');
    const unsub = onSnapshot(catRef, (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        if (Array.isArray(data?.cargos) && data.cargos.length > 0) setHseqCargos(data.cargos);
        if (Array.isArray(data?.certificados) && data.certificados.length > 0) setHseqCertificados(data.certificados);
      } else {
        setDoc(catRef, { cargos: DEFAULT_HSEQ_CARGOS, certificados: DEFAULT_HSEQ_CERTIFICADOS }, { merge: true }).catch(() => {});
      }
    });
    return () => unsub();
  }, []);

  const saveHseqCatalogs = async (
    nextCargos: Array<{ id: string; nombre: string; exige_vencimiento: boolean; activo: boolean }>,
    nextCerts: Array<{ id: string; nombre: string; exige_vencimiento: boolean; activo: boolean }>
  ) => {
    setHseqCargos(nextCargos);
    setHseqCertificados(nextCerts);
    const db = getFirebaseDb();
    if (!db) return;
    try {
      await setDoc(doc(db, COLECCIONES_V3.configuracionErp, 'catalogos_hseq'), { cargos: nextCargos, certificados: nextCerts }, { merge: true });
    } catch (err: any) {
      notify('urgent', 'Error', err?.message || 'No se pudo guardar el catálogo HSEQ.');
    }
  };

  const certRequiresExpiry = (certName: string) => {
    const found = hseqCertificados.find((c) => c.nombre === certName);
    return found ? found.exige_vencimiento !== false : certName !== 'N/A';
  };

  useEffect(() => {
    const db = getFirebaseDb();
    if (!db) return;
    const unsub = onSnapshot(doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias'), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        const list = Array.isArray(data?.cuentas) ? data.cuentas.filter((c: any) => typeof c === 'string' && c.trim()) : [];
        setBankAccounts(list);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const gross = Number(certGross || 0);
    if (gross <= 0 || actType === 'anticipo') {
      setCertAmort(0);
      setCertRet(0);
      return;
    }
    const actas = project.progressCertificates || [];
    const contratoInicial = Number(project.contractAmount || (project as any).contractValueCOP || (project as any).budget || project.budgetPV || 0);
    const otrosiesAprobados = ((project as any).changeOrders || [])
      .filter((co: any) => ['aprobado', 'approved', 'vigente'].includes(String(co.status || '').toLowerCase()))
      .reduce((acc: number, co: any) => acc + Number(co.amount || co.valueCOP || 0), 0);
    const valorVigente = contratoInicial + otrosiesAprobados;
    const anticipoPct = Number(
      (project as any).advancePercentage ?? (project as any).advancePaymentPercentage ?? (project as any).advancePct ?? 0
    );
    const retegarantiaPct = Number(
      (project as any).retentionGuaranteePercentage ?? (project as any).retentionPct ?? (project as any).retentionPercentage ?? 0
    );
    const acumuladoActas = actas
      .filter((a) => a.status !== 'borrador')
      .reduce((acc, a) => acc + Number(a.grossAmount || 0), 0);
    const anticipoTotal = Math.round((valorVigente * anticipoPct) / 100);
    const amortizadoAcum = actas.reduce((acc, a) => acc + Number(a.advanceAmortization || 0), 0);
    const anticipoPorAmortizar = Math.max(0, anticipoTotal - amortizadoAcum);
    const isFinalCut = actType === 'final' || (valorVigente > 0 && Math.max(0, valorVigente - acumuladoActas - gross) === 0);
    const amortCalc = Math.round(gross * (anticipoPct / 100));
    const retCalc = Math.round(gross * (retegarantiaPct / 100));
    setCertAmort(
      isFinalCut && anticipoPorAmortizar <= gross
        ? anticipoPorAmortizar
        : Math.min(anticipoPorAmortizar, amortCalc)
    );
    setCertRet(retCalc);
  }, [certGross, actType, project]);

  const handleSaveAct = async (targetStatus: 'borrador' | 'radicada') => {
    const gross = Number(certGross || 0);
    if (gross <= 0) {
      notify('urgent', 'Valor requerido', 'Ingresa el Valor Bruto del Acta.');
      return;
    }
    if (certPeriodStart && certPeriodEnd && certPeriodStart > certPeriodEnd) {
      notify('urgent', 'Fechas inválidas', 'La fecha de inicio no puede ser posterior a la fecha de corte.');
      return;
    }
    const totalDeductions = Number(certAmort || 0) + Number(certRet || 0) + Number(actStampDuty || 0);
    if (totalDeductions > gross) {
      notify('urgent', 'Descuentos excesivos', 'La suma de amortización, retegarantía y estampillas supera el Valor Bruto.');
      return;
    }
    const actas = project.progressCertificates || [];
    const contratoInicial = Number(project.contractAmount || (project as any).contractValueCOP || (project as any).budget || project.budgetPV || 0);
    const otrosiesAprobados = ((project as any).changeOrders || [])
      .filter((co: any) => ['aprobado', 'approved', 'vigente'].includes(String(co.status || '').toLowerCase()))
      .reduce((acc: number, co: any) => acc + Number(co.amount || co.valueCOP || 0), 0);
    const valorVigente = contratoInicial + otrosiesAprobados;
    const acumuladoActas = actas.reduce((acc, a) => acc + Number(a.grossAmount || 0), 0);
    if (valorVigente > 0 && acumuladoActas + gross > valorVigente) {
      notify('urgent', 'Excede Valor Vigente', 'El acumulado de actas supera el Valor Vigente del contrato.');
      return;
    }
    if (targetStatus === 'radicada') {
      const hasExpiredPolicy = ((project as any).policies || []).some(
        (pol: any) => pol.expiryDate && pol.expiryDate < new Date().toISOString().slice(0, 10)
      );
      if (hasExpiredPolicy) {
        notify('urgent', 'Póliza vencida', 'Actualiza las pólizas vencidas del proyecto antes de radicar el acta.');
        return;
      }
      const hasOverlap = actas.some(
        (a: any) =>
          ['radicada', 'aprobada', 'facturada', 'recaudada'].includes(a.status) &&
          a.periodStart &&
          a.periodEnd &&
          certPeriodStart <= a.periodEnd &&
          certPeriodEnd >= a.periodStart
      );
      if (hasOverlap) {
        notify('urgent', 'Periodo traslapado', 'El rango de fechas se cruza con otra acta ya radicada o aprobada.');
        return;
      }
      const missingSupports =
        actType === 'anticipo'
          ? !chkPila || !chkPolizas
          : !chkPila || !chkPolizas || !chkMemoria || !chkDossier;
      if (missingSupports) {
        notify('urgent', 'Soportes incompletos', 'Confirma los soportes obligatorios antes de radicar.');
        return;
      }
      const hasOpenCriticalNc = (sstInspections || []).some(
        (n: any) =>
          (n.projectId === project.id || n.projectCode === project.code) &&
          (n.severity === 'critica' || n.severity === 'critical') &&
          n.status !== 'cerrada' &&
          n.status !== 'closed'
      );
      if (hasOpenCriticalNc) {
        notify(
          'urgent',
          'Bloqueo por No Conformidad Crítica',
          'Cierra la NC/CAPA crítica abierta antes de radicar el acta.'
        );
        return;
      }
    }
    const now = new Date();
    const deadline = new Date(now.getTime() + 48 * 3600 * 1000).toISOString();
    const nextNum = Math.max(0, ...actas.map((a) => Number(String(a.number || '').replace(/\D+/g, '')) || 0)) + 1;
    const ivaCalculado =
      actTaxRegime === 'aiu'
        ? Math.round(gross * (Number(actUtilityPct || 0) / 100) * 0.19)
        : Math.round(gross * 0.19);
    const netToBill = Math.max(
      0,
      gross - Number(certAmort || 0) - Number(certRet || 0) - Number(actStampDuty || 0) + ivaCalculado
    );
    const cert: ProgressCertificate & Record<string, any> = JSON.parse(
      JSON.stringify({
        id: `ACT-${Date.now()}`,
        projectId: project.id,
        number: `Acta N° ${String(nextNum).padStart(2, '0')}`,
        actType,
        reference: actRef.trim(),
        progressPct: Number(actProgressPct || 0),
        interventor: actInterventor.trim(),
        taxRegime: actTaxRegime,
        adminPct: Number(actAdminPct || 0),
        unforeseenPct: Number(actUnforeseenPct || 0),
        utilityPct: Number(actUtilityPct || 0),
        ivaAmount: ivaCalculado,
        stampDuty: Number(actStampDuty || 0),
        periodStart: certPeriodStart || now.toISOString().slice(0, 10),
        periodEnd: certPeriodEnd || now.toISOString().slice(0, 10),
        grossAmount: gross,
        advanceAmortization: Number(certAmort || 0),
        retentionAmount: Number(certRet || 0),
        netToBill,
        pdfUrl: certPdfUrl || '',
        itemQuantities: actItemQtys,
        dianInvoiceNumber: '',
        glosaNote: '',
        status: targetStatus,
        createdAt: now.toISOString(),
        billingDeadline48h: deadline,
        auditLog: [
          {
            status: targetStatus,
            user: currentUser?.name || 'Sistema',
            at: now.toISOString(),
            note: targetStatus === 'borrador' ? 'Borrador guardado' : 'Corte radicado (48h)',
          },
        ],
      })
    );
    try {
      await updateProject(project.id, {
        progressCertificates: [cert, ...actas],
      });
      setCertGross(0);
      setCertAmort(0);
      setCertRet(0);
      setActStampDuty(0);
      setActRef('');
      setActProgressPct(0);
      setActInterventor('');
      setCertPdfUrl('');
      setChkPila(false);
      setChkPolizas(false);
      setChkMemoria(false);
      setChkDossier(false);
      setActItemQtys({});
      notify(
        'info',
        targetStatus === 'borrador' ? 'Borrador guardado' : 'Corte radicado (48h)',
        `${cert.number} guardado. Neto a facturar: ${formatCOP(netToBill)}.`
      );
    } catch (err: any) {
      notify('urgent', 'Error al guardar acta', err?.message || 'No se pudo guardar en Firestore.');
    }
  };

  // 4. Subcontratistas
  const [subName, setSubName] = useState('');
  const [subNit, setSubNit] = useState('');
  const [subAmount, setSubAmount] = useState<number>(0);
  const [subRetentionPct, setSubRetentionPct] = useState<number>(5);
  const [subPila, setSubPila] = useState('');

  const handleAddSubcontractor = async () => {
    if (subBlockedReason) {
      notify('urgent', 'Proveedor bloqueado', subBlockedReason);
      return;
    }
    const isUnitMod = subModality.includes('APU') || subModality.includes('Hora-Hombre') || subModality.includes('Peso');
    const isAdminMod = subModality.includes('Administración Delegada');
    const effectiveContractAmount = isUnitMod
      ? Math.round(subContractedQty * subUnitRate)
      : isAdminMod
        ? Math.round(subAdminBase * (1 + subFeePct / 100))
        : subAmount;
    if (!subName.trim() || effectiveContractAmount <= 0) {
      notify('urgent', 'Campos requeridos', 'Selecciona un Proveedor Homologado y un Valor Contratado mayor a $0.');
      return;
    }
    if ((subPilaUrl && !subPila) || (subPolicyUrl && !subPolicyExpiry)) {
      notify('urgent', 'Fecha de vigencia requerida', 'Ingresa la fecha de vigencia/vencimiento del documento adjunto.');
      return;
    }
    if (subStartDate && subEndDate && subStartDate > subEndDate) {
      notify('urgent', 'Fechas inválidas', 'La Fecha Inicio Pactada no puede ser mayor a la Fecha Fin Pactada.');
      return;
    }
    const nextOs = subOrderNumber.trim() || `OS-${String((project.subcontractors || []).length + 1).padStart(2, '0')}`;
    const rec: any = {
      id: `sub-${Date.now()}`,
      projectId: project.id,
      name: subName.trim(),
      nit: subNit.trim(),
      orderNumber: nextOs,
      budgetItemCode: subBudgetItemCode || undefined,
      modality: subModality,
      scope: subScope.trim() || undefined,
      unit: isUnitMod ? subUnit : undefined,
      contractedQty: isUnitMod ? subContractedQty : undefined,
      unitRate: isUnitMod ? subUnitRate : undefined,
      feePct: isAdminMod ? subFeePct : undefined,
      taxRegime: subTaxRegime,
      ...(subTaxRegime === 'aiu' ? { adminPct: subAiuA, unforeseenPct: subAiuI, utilityPct: subAiuU } : {}),
      contractAmount: effectiveContractAmount,
      addendumsAmount: subAddendums || 0,
      advancePct: subAdvancePct || 0,
      advancePaid: 0,
      retentionPct: Math.max(0, Math.min(100, subRetentionPct)),
      paymentTermDays: subPaymentDays || 30,
      startDate: subStartDate || undefined,
      endDate: subEndDate || undefined,
      pilaValidUntil: subPila || undefined,
      pilaPaidDate: subPila || undefined,
      pilaPeriod: subPilaPeriod.trim() || undefined,
      pilaUrl: subPilaUrl || undefined,
      hseqRequirements: { pila: subReqPila, policy: subReqPolicy, heightsWps: subReqHeights },
      policyExpiry: subReqPolicy && subPolicyExpiry ? subPolicyExpiry : undefined,
      hseqDocs: {
        pilaPeriod: subPilaPeriod.trim() || undefined,
        pilaPayDate: subPila || undefined,
        pilaPaidDate: subPila || undefined,
        pilaUrl: subPilaUrl || undefined,
        policyUrl: subPolicyUrl || undefined,
        policyExpiry: subPolicyExpiry || undefined,
        heightsUrl: subCertUrl || undefined,
        certExpiry: subCertExpiry || undefined,
        authorizedStaffList: subAuthorizedStaffList.length > 0 ? subAuthorizedStaffList : undefined,
      },
      contractPdfUrl: subContractPdfUrl || undefined,
      executedAmount: 0,
      cuts: [],
    };
    try {
      const nextAdvanceRequests =
        subAdvancePct > 0
          ? [
              {
                id: `ANT-SUB-${Date.now()}`,
                subcontractorId: rec.id,
                subcontractorName: rec.name,
                orderNumber: nextOs,
                amount: Math.round((effectiveContractAmount * subAdvancePct) / 100),
                status: 'condicionado_poliza',
                createdAt: new Date().toISOString(),
              },
              ...((project as any).subcontractorAdvanceRequests || []),
            ]
          : (project as any).subcontractorAdvanceRequests;
      await updateProject(
        project.id,
        JSON.parse(
          JSON.stringify({
            subcontractors: [rec, ...(project.subcontractors || [])],
            ...(nextAdvanceRequests ? { subcontractorAdvanceRequests: nextAdvanceRequests } : {}),
          })
        )
      );
      setSubName('');
      setSubNit('');
      setSubOrderNumber('');
      setSubBudgetItemCode('');
      setSubScope('');
      setSubAmount(0);
      setSubAddendums(0);
      setSubContractedQty(0);
      setSubUnitRate(0);
      setSubAdminBase(0);
      setSubAdvancePct(0);
      setSubPila('');
      setSubStartDate('');
      setSubEndDate('');
      setSubPolicyExpiry('');
      setSubPilaUrl('');
      setSubPilaName('');
      setSubPilaPeriod('');
      setSubPolicyUrl('');
      setSubPolicyName('');
      setSubCertExpiry('');
      setSubCertUrl('');
      setSubCertName('');
      setSubAuthorizedStaffList([]);
      setSubContractPdfUrl('');
      setSubContractPdfName('');
      setSubBlockedReason('');
      notify('success', 'Subcontratista vinculado', `${rec.name} (${nextOs}) guardado en el proyecto.`);
    } catch (err: any) {
      notify('urgent', 'Error al vincular', err?.message || 'No se pudo guardar en Firestore.');
    }
  };

  // 5. Líneas Base WBS & Checklist de Cierre
  const handleFreezeWbsBaseline = async () => {
    const tasks: any[] = (project as any).tasks || [];
    const nextNum = (project.wbsBaselines?.length || 0) + 1;
    const bl: WbsBaseline = {
      id: `bl-${Date.now()}`,
      name: `Línea Base v${nextNum}`,
      frozenAt: new Date().toISOString(),
      frozenBy: currentUser?.name || 'PM',
      tasksCount: tasks.length,
      totalPlannedHours: tasks.reduce((s, t) => s + (t.estimatedHours || 0), 0),
    };
    await updateProject(project.id, {
      wbsBaselines: [bl, ...(project.wbsBaselines || [])],
    });
    notify('success', 'WBS', `${bl.name} congelada (${bl.tasksCount} tareas).`);
  };

  const closureList = project.closureChecklist && project.closureChecklist.length > 0
    ? project.closureChecklist
    : DEFAULT_CLOSURE_ITEMS;

  const toggleClosureItem = async (id: string) => {
    const next = closureList.map((c) => (c.id === id ? { ...c, completed: !c.completed } : c));
    await updateProject(project.id, { closureChecklist: next });
  };

  const todayStr = new Date().toISOString().slice(0, 10);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          Controles de Ejecución EPC
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: '3way', label: 'Control 3 Vías', icon: ShieldAlert },

            { id: 'actas', label: 'Actas de Corte', icon: FileCheck2 },
            { id: 'subcontratistas', label: 'Subcontratistas', icon: HardHat },
            { id: 'wbs_cierre', label: 'Líneas Base & Cierre', icon: Layers },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  subTab === t.id
                    ? 'bg-[#0B1E38] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Icon size={13} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {subTab === '3way' && (
        <div className="overflow-x-auto">
          {threeWayRows.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              Sin ITEMS presupuestados en este proyecto.
            </p>
          ) : (
            <table className="w-full min-w-[700px] text-xs border-collapse border-none">
              <thead>
                <tr className="bg-[rgba(37,99,235,0.16)] text-[#1E3A8A] rounded-xl border-none">
                  <th className="text-left p-3 min-w-[200px] whitespace-nowrap font-bold uppercase tracking-wider rounded-l-xl">ITEM</th>
                  <th className="text-right p-3 whitespace-nowrap font-bold uppercase tracking-wider">Presupuestado</th>
                  <th className="text-right p-3 whitespace-nowrap font-bold uppercase tracking-wider">Comprometido (OC)</th>
                  <th className="text-right p-3 whitespace-nowrap font-bold uppercase tracking-wider">Ejecutado Real</th>
                  <th className="text-right p-3 whitespace-nowrap font-bold uppercase tracking-wider rounded-r-xl">Disponible</th>
                </tr>
              </thead>
              <tbody>
                {threeWayRows.map((r) => {
                  const chapterPos = purchaseOrders.filter(
                    (po) =>
                      po.projectId === project.id &&
                      po.itemCode === r.code &&
                      !['borrador', 'anulada', 'cancelada', 'rechazada'].includes((po.status || '').toLowerCase())
                  );
                  const isExpanded = expandedChapterCode === r.code;
                  return (
                    <React.Fragment key={r.code}>
                      <tr
                        onClick={() => setExpandedChapterCode(isExpanded ? null : r.code)}
                        className="bg-[rgba(15,23,42,0.06)] hover:bg-[rgba(37,99,235,0.10)] transition-colors rounded-xl border-none cursor-pointer"
                      >
                        <td className="p-3 font-bold text-[#0F172A] rounded-l-xl">
                          {r.code} — {r.name} <span className="text-[10px] text-sky-700 ml-1">({chapterPos.length} OCs)</span>
                        </td>
                        <td className="p-3 text-right tabular-nums font-semibold text-[#0F172A]">{formatCOP(r.budgeted)}</td>
                        <td className="p-3 text-right tabular-nums font-semibold text-[#0F172A]">
                          {r.committed > 0 ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                notify('info', 'Suministros y Equipos OC', `El capítulo ${r.code} tiene ${formatCOP(r.committed)} comprometidos en Órdenes de Compra.`);
                              }}
                              className="text-sky-700 hover:underline cursor-pointer font-bold"
                              title="Ver detalle en Suministros y Equipos OC"
                            >
                              {formatCOP(r.committed)}
                            </button>
                          ) : (
                            formatCOP(r.committed)
                          )}
                        </td>
                        <td className="p-3 text-right tabular-nums font-semibold text-[#0F172A]">{formatCOP(r.executed)}</td>
                        <td className={`p-3 text-right tabular-nums font-bold rounded-r-xl ${r.overBudget ? 'text-[#991B1B] bg-[rgba(220,38,38,0.12)]' : 'text-[#065F46] bg-[rgba(5,150,105,0.14)]'}`}>
                          {r.overBudget ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                notify('urgent', 'Sobrecosto en Capítulo', `El capítulo ${r.code} supera su presupuesto. Revisa Costos y Presupuesto u Órdenes de Cambio.`);
                              }}
                              className="underline decoration-dotted hover:opacity-80 cursor-pointer"
                              title="Clic para gestionar desviación en Costos y Presupuesto"
                            >
                              BLOQUEADO ({formatCOP(r.available)})
                            </button>
                          ) : (
                            formatCOP(r.available)
                          )}
                        </td>
                      </tr>
                      {chapterPos.length > 0 && (
                        <tr>
                          <td colSpan={5} className="px-4 py-2 bg-slate-50 rounded-xl">
                            {chapterPos.length === 0 ? (
                              <span className="text-[11px] text-slate-500">Sin OCs asociadas a este capítulo.</span>
                            ) : (
                              <div className="space-y-1">
                                {chapterPos.map((po: any) => (
                                  <div key={po.id} className="flex flex-wrap items-center justify-between gap-2 text-[11px] py-1 border-b border-slate-200/70 last:border-none">
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => navigateWithContext('compras', 'view_po', { poId: po.id })}
                                        className="font-mono font-bold text-[#00668F] hover:underline cursor-pointer"
                                        title="Abrir OC en Compras"
                                      >
                                        {po.code || po.id}
                                      </button>
                                      <span className="text-slate-600">— {po.supplierName || 'Proveedor'}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                                        {formatCOP(Number(po.totalAmountCOP) || 0)}
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">OC Aprobada</span>
                                        <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${po.status === 'received' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                                          Acta Entrada: {po.status === 'received' ? 'Sí' : 'Pend.'}
                                        </span>
                                        <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${po.fiscalInvoiceNumber ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                                          Factura: {po.fiscalInvoiceNumber || 'Pend.'}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {subTab === 'bitacora' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <select
              value={logWeather}
              onChange={(e) => setLogWeather(e.target.value as SiteLogEntry['weatherCondition'])}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
            >
              <option value="Despejado">Despejado</option>
              <option value="Lluvia">Lluvia</option>
              <option value="Viento Fuerte">Viento Fuerte</option>
              <option value="Tormenta Eléctrica">Tormenta Eléctrica</option>
            </select>
            <input
              type="number"
              value={logWind || ''}
              placeholder="Viento (km/h)"
              onChange={(e) => setLogWind(Number(e.target.value) || 0)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              value={logGps}
              placeholder="Coordenadas GPS (ej. 6.2442, -75.5812)"
              onChange={(e) => setLogGps(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="button"
              onClick={handleAddSiteLog}
              className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Registrar Bitácora
            </button>
          </div>
          <textarea
            value={logNotes}
            onChange={(e) => setLogNotes(e.target.value)}
            placeholder="Novedades de obra, frente de trabajo o causal de standby climático..."
            rows={2}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
          />
          <div className="space-y-2">
            {(project.siteLogs || []).map((l) => (
              <div key={l.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-800">
                    <span>{l.date} — {l.weatherCondition} ({l.windSpeedKmh} km/h)</span>
                    {l.isStandbyClaim && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                        STANDBY CLIMÁTICO (&gt;40 km/h)
                      </span>
                    )}
                    <span className="text-slate-500 flex items-center gap-1 text-[11px]">
                      <MapPin size={11} /> {l.gpsCoords}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-1">{l.notes}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleInterventoriaSign(l.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                    l.interventoriaSigned
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-white border border-slate-300 text-slate-700'
                  }`}
                >
                  {l.interventoriaSigned ? 'Visado Interventoría ✓' : 'Visar Interventoría'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'actas' && (() => {
        const actas = project.progressCertificates || [];
        const contratoInicial = Number(project.contractAmount || (project as any).contractValueCOP || (project as any).budget || project.budgetPV || 0);
        const otrosiesAprobados = ((project as any).changeOrders || [])
          .filter((co: any) => ['aprobado', 'approved', 'vigente'].includes(String(co.status || '').toLowerCase()))
          .reduce((acc: number, co: any) => acc + Number(co.amount || co.valueCOP || 0), 0);
        const valorVigente = contratoInicial + otrosiesAprobados;
        const advPct = Number((project as any).advancePercentage ?? (project as any).advancePaymentPercentage ?? (project as any).advancePct ?? 0);
        const retPct = Number((project as any).retentionGuaranteePercentage ?? (project as any).retentionPct ?? (project as any).retentionPercentage ?? 0);
        const anticipoTotal = Math.round((valorVigente * advPct) / 100);
        const amortizadoAcum = actas.reduce((acc, a) => acc + Number(a.advanceAmortization || 0), 0);
        const anticipoPorAmortizar = Math.max(0, anticipoTotal - amortizadoAcum);
        const retegarantiaAcumulada = actas.reduce((acc, a) => acc + Number(a.retentionAmount || 0), 0);
        const acumuladoActas = actas
          .filter((a) => a.status !== 'borrador')
          .reduce((acc, a) => acc + Number(a.grossAmount || 0), 0);
        const saldoPorCortar = Math.max(0, valorVigente - acumuladoActas);
        const pctCortado = valorVigente > 0 ? Math.round((acumuladoActas / valorVigente) * 100) : 0;

        const gross = Number(certGross || 0);
        const ivaCalculado =
          actTaxRegime === 'aiu'
            ? Math.round(gross * (Number(actUtilityPct || 0) / 100) * 0.19)
            : Math.round(gross * 0.19);
        const netToBill = Math.max(
          0,
          gross - Number(certAmort || 0) - Number(certRet || 0) - Number(actStampDuty || 0) + ivaCalculado
        );
        const nextActaNumber = `Acta N° ${String(
          Math.max(0, ...actas.map((a) => Number(String(a.number || '').replace(/\D+/g, '')) || 0)) + 1
        ).padStart(2, '0')}`;
        const isProjectClosed = project.status === 'completed' || (project.status as string) === 'Cerrado';
        const workItems: any[] = (project as any).projectItems || (project as any).costMatrix || [];
        const hasWorkItems = workItems.length > 0;

        return (
          <div className="space-y-4">
            {/* Micro-barra Superior de Control Contractual */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
              <div className="flex flex-wrap gap-4">
                <span>
                  Contrato Inicial: <strong className="text-slate-900">{formatCOP(contratoInicial)}</strong>
                </span>
                <span className={otrosiesAprobados > 0 ? 'text-sky-600 font-bold' : ''}>
                  + Otrosíes: <strong>{formatCOP(otrosiesAprobados)}</strong>
                </span>
                <span>
                  = Valor Vigente: <strong className="text-slate-900">{formatCOP(valorVigente)}</strong>
                </span>
                <span>
                  Acumulado Actas: <strong className="text-[#00668F]">{formatCOP(acumuladoActas)} ({pctCortado}%)</strong>
                </span>
                <span>
                  Saldo por Cortar: <strong className="text-emerald-700">{formatCOP(saldoPorCortar)}</strong>
                </span>
                {(() => {
                  const nowMs = Date.now();
                  const sinFactura = actas.filter(
                    (x: any) =>
                      x.status === 'aprobada' &&
                      !String(x.dianInvoiceNumber || '').trim() &&
                      x.approvedAt &&
                      nowMs - new Date(x.approvedAt).getTime() > 48 * 3600 * 1000
                  );
                  const sinRecaudo = actas.filter(
                    (x: any) =>
                      x.status === 'facturada' &&
                      x.createdAt &&
                      nowMs - new Date(x.createdAt).getTime() > 30 * 86400 * 1000
                  );
                  return (
                    <>
                      {sinFactura.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[10px] font-bold">
                          {sinFactura[0].number || 'Acta'} aprobada &gt;48h sin Factura DIAN
                        </span>
                      )}
                      {sinRecaudo.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/40 text-[10px] font-bold">
                          {sinRecaudo.length} factura(s) &gt;30 días sin recaudo
                        </span>
                      )}
                    </>
                  );
                })()}
                <span>
                  Anticipo por Amortizar: <strong className="text-amber-700">{formatCOP(anticipoPorAmortizar)}</strong>
                </span>
                <span>
                  Retegarantía Acumulada: <strong className="text-indigo-700">{formatCOP(retegarantiaAcumulada)}</strong>
                </span>
              </div>
              {(() => {
                const nowIso = new Date().toISOString();
                const overdueAct = actas.find(
                  (x: any) => x.status === 'radicada' && x.billingDeadline48h && x.billingDeadline48h < nowIso
                );
                if (!overdueAct) return null;
                return (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-100 border border-rose-300 text-rose-800 text-[11px] font-bold">
                    SLA 48h vencido en {overdueAct.number || overdueAct.id}
                  </span>
                );
              })()}
              {isProjectClosed && retegarantiaAcumulada > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    navigateWithContext('facturacion', 'create_invoice_from_certificate', {
                      projectId: project.id,
                      certificateNumber: 'COBRO-RETEGARANTIA',
                      amount: retegarantiaAcumulada,
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  Cobrar Retegarantía Acumulada
                </button>
              )}
            </div>

            {/* Identificación, Tipo de Acta y Respaldo de Avance */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 items-start">
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">Consecutivo</label>
                <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-xs font-extrabold text-[#0B1E38]">
                  {nextActaNumber}
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">Tipo de Acta</label>
                <select
                  value={actType}
                  onChange={(e) => setActType(e.target.value as any)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                >
                  <option value="anticipo">Acta de Anticipo</option>
                  <option value="parcial">Acta Parcial de Obra / Suministro</option>
                  <option value="adicional">Acta de Obra Adicional / Otro Sí</option>
                  <option value="ajuste_trm">Acta de Ajuste por TRM</option>
                  <option value="final">Acta Final / Liquidación</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <CreatableSelect
                  label="Referencia Contractual / Radicado"
                  value={actRef}
                  onChange={(val) => setActRef(val)}
                  options={((erp.milestones || []) as any[])
                    .filter((m) => m.projectId === project.id || m.projectCode === project.code)
                    .map((m) => ({
                      id: m.title || m.id,
                      name: `${m.title || 'Hito'} (${formatCOP(Number(m.amountCOP || 0))})`,
                    }))}
                  placeholder="Seleccionar hito o escribir radicado..."
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">
                  % Avance Certificado del Periodo
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  readOnly={hasWorkItems}
                  value={actProgressPct || ''}
                  placeholder="0"
                  onChange={(e) => {
                    if (hasWorkItems) return;
                    const pct = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                    setActProgressPct(pct);
                    if (valorVigente > 0 && pct > 0) {
                      const suggestedGross = Math.round((valorVigente * pct) / 100);
                      setCertGross(suggestedGross);
                      if (actType !== 'anticipo') {
                        setCertAmort(Math.min(anticipoPorAmortizar, Math.round((suggestedGross * advPct) / 100)));
                        setCertRet(Math.round((suggestedGross * retPct) / 100));
                      }
                    }
                  }}
                  className={`px-3 py-2 rounded-xl text-xs ${
                    hasWorkItems
                      ? 'bg-slate-900/60 border border-slate-700/50 text-slate-300 cursor-default'
                      : 'border border-slate-200'
                  }`}
                />
                {hasWorkItems && (
                  <span className="block text-[10px] text-slate-400 mt-0.5">Calculado desde ítems</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <CreatableSelect
                  label="Interventor / Aprobador"
                  value={actInterventor}
                  onChange={(val) => setActInterventor(val)}
                  options={(() => {
                    const map = new Map<string, { id: string; name: string }>();
                    const addOpt = (id: string, name: string) => {
                      const norm = id.trim().toLowerCase();
                      if (norm && !map.has(norm)) map.set(norm, { id: id.trim(), name: name.trim() });
                    };
                    // 1. Cliente del proyecto o clientes (excluyendo proveedores)
                    partners
                      .filter((p: any) => {
                        const isProjClient =
                          (project.clientId && p.id === project.clientId) ||
                          ((project as any).terceroId && p.id === (project as any).terceroId);
                        const isClientType =
                          (p.type === 'client' || p.type === 'cliente' || p.isClient) &&
                          p.type !== 'supplier' &&
                          p.type !== 'proveedor';
                        return isProjClient || isClientType;
                      })
                      .forEach((p: any) => {
                        const contact = p.contactName || p.contacto;
                        const label = contact ? `${contact} — ${p.name}` : p.name;
                        addOpt(label, label);
                      });
                    // 2. Colaboradores con rol de dirección/aprobación
                    employees
                      .filter((emp: any) => {
                        const role = String(emp.position || emp.cargo || '').toLowerCase();
                        const isApprover = /(director|gerente|l[ií]der|coordinador|ingeniero|administrador)/.test(role);
                        const isPureTech = /t[eé]cnico/.test(role) && !/l[ií]der/.test(role);
                        return isApprover && !isPureTech;
                      })
                      .forEach((emp: any) => {
                        const empName = emp.name || emp.nombre || emp.email || '';
                        const cargo = emp.position || emp.cargo;
                        addOpt(empName, cargo ? `${empName} (${cargo})` : empName);
                      });
                    return Array.from(map.values());
                  })()}
                  placeholder="Seleccionar o escribir interventor..."
                />
              </div>
            </div>

            {/* Periodo, Valores y Esquema Tributario */}
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-start">
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">Inicio Periodo</label>
                <input
                  type="date"
                  value={certPeriodStart}
                  onChange={(e) => setCertPeriodStart(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">Fecha Corte</label>
                <input
                  type="date"
                  value={certPeriodEnd}
                  onChange={(e) => setCertPeriodEnd(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">
                  Valor Bruto Acta (COP)
                </label>
                <input
                  type="number"
                  readOnly={hasWorkItems}
                  value={certGross || ''}
                  placeholder="0"
                  onChange={(e) => {
                    if (hasWorkItems) return;
                    const g = Number(e.target.value) || 0;
                    setCertGross(g);
                    if (actType !== 'anticipo') {
                      setCertAmort(Math.min(anticipoPorAmortizar, Math.round((g * advPct) / 100)));
                      setCertRet(Math.round((g * retPct) / 100));
                    }
                  }}
                  className={`px-3 py-2 rounded-xl text-xs ${
                    hasWorkItems
                      ? 'bg-slate-900/60 border border-slate-700/50 text-slate-300 cursor-default'
                      : 'border border-slate-200'
                  }`}
                />
                <span className="text-[10px] font-semibold text-slate-500">{formatCOP(gross)}</span>
                {hasWorkItems && (
                  <span className="block text-[10px] text-slate-400">Calculado desde ítems</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">Amortización Anticipo</label>
                <input
                  type="number"
                  value={certAmort || ''}
                  placeholder="0"
                  onChange={(e) => setCertAmort(Number(e.target.value) || 0)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <span className="text-[10px] font-semibold text-slate-500">{formatCOP(Number(certAmort || 0))}</span>
              </div>
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">Retegarantía</label>
                <input
                  type="number"
                  value={certRet || ''}
                  placeholder="0"
                  onChange={(e) => setCertRet(Number(e.target.value) || 0)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <span className="text-[10px] font-semibold text-slate-500">{formatCOP(Number(certRet || 0))}</span>
              </div>
              <div className="flex flex-col gap-1">
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">Estampillas / Contribuciones (COP)</label>
                <input
                  type="number"
                  value={actStampDuty || ''}
                  placeholder="0"
                  onChange={(e) => setActStampDuty(Number(e.target.value) || 0)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
                <span className="text-[10px] font-semibold text-slate-500">{formatCOP(Number(actStampDuty || 0))}</span>
              </div>
            </div>

            {/* Régimen Tributario (IVA Pleno vs AIU) */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-bold text-slate-600">Régimen Tributario</label>
                <select
                  value={actTaxRegime}
                  onChange={(e) => setActTaxRegime(e.target.value as any)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
                >
                  <option value="iva_pleno">IVA Pleno 19%</option>
                  <option value="aiu">Esquema AIU - Art. 462-1 E.T.</option>
                </select>
              </div>
              {actTaxRegime === 'aiu' && (
                <>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600">% Administración</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={actAdminPct || ''}
                      placeholder="0"
                      onChange={(e) => setActAdminPct(Number(e.target.value) || 0)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600">% Imprevistos</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={actUnforeseenPct || ''}
                      placeholder="0"
                      onChange={(e) => setActUnforeseenPct(Number(e.target.value) || 0)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-bold text-slate-600">% Utilidad</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={actUtilityPct || ''}
                      placeholder="0"
                      onChange={(e) => setActUtilityPct(Number(e.target.value) || 0)}
                      className="px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Tabla intermedia de Cantidades de Obra */}
            {hasWorkItems && (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[780px] table-fixed text-xs text-left">
                    <thead className="bg-[#0B1E38] text-white text-[11px] uppercase">
                      <tr>
                        <th className="px-3 py-2">Ítem</th>
                        <th className="px-3 py-2 w-20">Unidad</th>
                        <th className="px-3 py-2 w-28">Cant. Contratada</th>
                        <th className="px-3 py-2 w-28">Acum. Anterior</th>
                        <th className="px-3 py-2 w-32">Cant. Este Corte</th>
                        <th className="px-3 py-2 w-24">Saldo</th>
                        <th className="px-3 py-2 w-32 text-right">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {workItems.map((it: any, idx: number) => {
                        const key = String(it.id || it.itemCode || it.code || idx);
                        const rawQty = Number(it.quantity || it.qty || it.plannedQty || 0);
                        const rawUnitPrice = Number(it.unitPrice || it.price || it.budgetedUnitPrice || 0);
                        const useGlobalFallback = rawQty === 0 && (workItems.length === 1 || rawUnitPrice === 0) && valorVigente > 0;
                        const contracted = useGlobalFallback ? 1 : rawQty;
                        const unitPrice = useGlobalFallback ? Number(it.budgeted || valorVigente) : rawUnitPrice;
                        const unitLabel = it.unit || (useGlobalFallback ? 'GLB' : 'UND');
                        const prevAccum = actas.reduce(
                          (acc: number, a: any) => acc + Number((a.itemQuantities && a.itemQuantities[key]) || 0),
                          0
                        );
                        const maxAllowed = Math.max(0, contracted - prevAccum);
                        const currentQty = Number(actItemQtys[key] || 0);
                        const saldo = Math.max(0, Number((maxAllowed - currentQty).toFixed(4)));
                        const subtotal = Math.round(currentQty * unitPrice);
                        return (
                          <tr key={key} className="hover:bg-slate-50">
                            <td className="px-3 py-2 font-semibold text-slate-800 truncate">
                              {it.itemCode || it.code ? `${it.itemCode || it.code} — ` : ''}
                              {it.name || it.description || 'Ítem'}
                            </td>
                            <td className="px-3 py-2 text-slate-600">{unitLabel}</td>
                            <td className="px-3 py-2 font-mono">{contracted}</td>
                            <td className="px-3 py-2 font-mono text-slate-600">{prevAccum}</td>
                            <td className="px-3 py-2">
                              <input
                                type="number"
                                step="0.01"
                                min={0}
                                max={maxAllowed}
                                value={currentQty || ''}
                                placeholder="0"
                                onChange={(e) => {
                                  const raw = Math.max(0, Number(e.target.value) || 0);
                                  const clamped = maxAllowed > 0 ? Math.min(maxAllowed, raw) : raw;
                                  const nextQtys = { ...actItemQtys, [key]: clamped };
                                  setActItemQtys(nextQtys);
                                  const nuevoGross = workItems.reduce((sum: number, w: any, wIdx: number) => {
                                    const wKey = String(w.id || w.itemCode || w.code || wIdx);
                                    const wRawQty = Number(w.quantity || w.qty || w.plannedQty || 0);
                                    const wRawPrice = Number(w.unitPrice || w.price || w.budgetedUnitPrice || 0);
                                    const wFallback = wRawQty === 0 && (workItems.length === 1 || wRawPrice === 0) && valorVigente > 0;
                                    const wPrice = wFallback ? Number(w.budgeted || valorVigente) : wRawPrice;
                                    return sum + Math.round(Number(nextQtys[wKey] || 0) * wPrice);
                                  }, 0);
                                  setCertGross(nuevoGross);
                                  if (valorVigente > 0) {
                                    setActProgressPct(Math.round((nuevoGross / valorVigente) * 100));
                                  }
                                }}
                                className="w-full px-2 py-1 rounded-lg border border-slate-200 text-xs font-mono"
                              />
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-600">{saldo}</td>
                            <td className="px-3 py-2 text-right font-bold text-slate-800">{formatCOP(subtotal)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
            )}

            {/* Checklist de Soportes Obligatorios */}
            {(() => {
              const hasExpiredPolicy = ((project as any).policies || []).some(
                (pol: any) => pol.expiryDate && pol.expiryDate < new Date().toISOString().slice(0, 10)
              );
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 text-xs bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input type="checkbox" checked={chkPila} onChange={(e) => setChkPila(e.target.checked)} />
                    Planilla PILA / Seguridad Social vigente
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input type="checkbox" checked={chkPolizas} onChange={(e) => setChkPolizas(e.target.checked)} />
                    <span>
                      Vigencia de Pólizas verificada
                      {hasExpiredPolicy && (
                        <span className="ml-1 text-rose-600 font-bold">(Póliza vencida)</span>
                      )}
                    </span>
                  </label>
                  <label className={`flex items-center gap-2 font-semibold ${actType === 'anticipo' ? 'text-slate-400 cursor-not-allowed' : 'text-slate-700 cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      disabled={actType === 'anticipo'}
                      checked={chkMemoria}
                      onChange={(e) => setChkMemoria(e.target.checked)}
                    />
                    Memoria de Cantidades / LDO {actType === 'anticipo' && '(Opcional en Anticipo)'}
                  </label>
                  <label className={`flex items-center gap-2 font-semibold ${actType === 'anticipo' ? 'text-slate-400 cursor-not-allowed' : 'text-slate-700 cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      disabled={actType === 'anticipo'}
                      checked={chkDossier}
                      onChange={(e) => setChkDossier(e.target.checked)}
                    />
                    Dossier de Calidad / END {actType === 'anticipo' && '(Opcional en Anticipo)'}
                  </label>
                </div>
              );
            })()}

            {/* Desglose en tiempo real + Adjunto + Botón Radicar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 text-white rounded-xl px-4 py-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span>Bruto: <strong>{formatCOP(gross)}</strong></span>
                  <span className="text-slate-300">(-) Amortización: {formatCOP(Number(certAmort || 0))}</span>
                  <span className="text-slate-300">(-) Retegarantía: {formatCOP(Number(certRet || 0))}</span>
                  <span className="text-slate-300">(-) Estampillas: {formatCOP(Number(actStampDuty || 0))}</span>
                  <span className="text-sky-300">(+) IVA: {formatCOP(ivaCalculado)}</span>
                  <span className="text-emerald-400 font-bold text-sm">(=) Neto a Facturar: {formatCOP(netToBill)}</span>
                </div>
                <div className="text-[11px] text-slate-400">
                  {(() => {
                    const icaRate = Number((project as any).icaRatePerMil || 6.9);
                    const taxProfile = String((project as any).clientTaxProfile || 'Régimen Común');
                    const reteIvaApplies = taxProfile === 'Gran Contribuyente' || taxProfile === 'Entidad Estatal';
                    const reteFuenteEst = Math.round(gross * 0.02);
                    const reteIcaEst = Math.round(gross * (icaRate / 1000));
                    const reteIvaEst = reteIvaApplies ? Math.round(ivaCalculado * 0.15) : 0;
                    return (
                      <>
                        Retenciones est. Tesorería: Retefuente (2%): {formatCOP(reteFuenteEst)} · ReteICA ({icaRate}‰): {formatCOP(reteIcaEst)} · ReteIVA ({reteIvaApplies ? '15% IVA' : '0%'}): {formatCOP(reteIvaEst)}
                      </>
                    );
                  })()}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="px-3 py-1.5 rounded-xl border border-slate-600 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer hover:bg-slate-800">
                  <Upload size={13} />
                  <span>{isUploadingCertPdf ? 'Subiendo...' : certPdfUrl ? 'PDF Adjuntado' : 'Adjuntar Acta Firmada (PDF)'}</span>
                  <input
                    type="file"
                    accept="application/pdf,image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setIsUploadingCertPdf(true);
                      try {
                        const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, file);
                        setCertPdfUrl(res.urlArchivo);
                        notify('info', 'Soporte cargado', 'Acta firmada adjuntada correctamente.');
                      } catch (err: any) {
                        notify('urgent', 'Error al subir PDF', err?.message || 'No se pudo subir el archivo.');
                      } finally {
                        setIsUploadingCertPdf(false);
                      }
                    }}
                  />
                </label>
                {certPdfUrl && (
                  <a href={certPdfUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-sky-300 underline font-semibold">
                    Ver PDF
                  </a>
                )}
                {actType === 'final' && retegarantiaAcumulada > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCertGross((prev) => Number(prev || 0) + retegarantiaAcumulada);
                      notify('info', 'Retegarantía incluida', `Se sumaron ${formatCOP(retegarantiaAcumulada)} al acta final.`);
                    }}
                    className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Cobrar Retegarantía Acumulada
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSaveAct('borrador')}
                  className="px-3.5 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Guardar Borrador
                </button>
                {(() => {
                  const hasExpiredPolicy = ((project as any).policies || []).some(
                    (pol: any) => pol.expiryDate && pol.expiryDate < new Date().toISOString().slice(0, 10)
                  );
                  const supportsOk =
                    actType === 'anticipo'
                      ? chkPila && chkPolizas
                      : chkPila && chkPolizas && chkMemoria && chkDossier;
                  const canRadicar = supportsOk && Boolean(certPdfUrl) && !hasExpiredPolicy;
                  return (
                    <button
                      type="button"
                      disabled={!canRadicar}
                      title={
                        hasExpiredPolicy
                          ? 'Hay pólizas vencidas en el proyecto'
                          : !canRadicar
                          ? 'Requiere los soportes obligatorios marcados y el PDF del acta adjunto'
                          : undefined
                      }
                      onClick={() => handleSaveAct('radicada')}
                      className={`px-3.5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                        !canRadicar ? 'opacity-50 cursor-not-allowed' : 'hover:bg-emerald-700 cursor-pointer'
                      }`}
                    >
                      <Plus size={14} /> Radicar Corte (48h)
                    </button>
                  );
                })()}
              </div>
            </div>

            {/* Tabla histórica de Actas de Corte */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full table-fixed text-[11px] text-left">
                <colgroup>
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '11%' }} />
                  <col style={{ width: '8%' }} />
                  <col style={{ width: '5%' }} />
                  <col style={{ width: '7%' }} />
                  <col style={{ width: '16%' }} />
                </colgroup>
                <thead className="bg-[#0B1E38] text-white text-[10px] uppercase">
                  <tr>
                    <th className="px-2 py-2">N° / Tipo</th>
                    <th className="px-2 py-2">Periodo</th>
                    <th className="px-2 py-2 text-right">Bruto</th>
                    <th className="px-2 py-2 text-right">Amort.</th>
                    <th className="px-2 py-2 text-right">Reteg.</th>
                    <th className="px-2 py-2 text-right">IVA / Est.</th>
                    <th className="px-2 py-2 text-right">Neto</th>
                    <th className="px-2 py-2">Interventor / Glosa</th>
                    <th className="px-2 py-2">Factura DIAN</th>
                    <th className="px-2 py-2">Soporte</th>
                    <th className="px-2 py-2">Estado</th>
                    <th className="px-2 py-2 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {actas.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="px-3 py-4 text-center text-slate-400 italic">
                        Sin actas de corte registradas
                      </td>
                    </tr>
                  ) : (
                    actas.map((a: any) => {
                      const netEffective = Math.max(0, Number(a.netToBill ?? a.netAmount ?? 0) - Number(a.glosaAmount || 0));
                      const canEditDian = ['aprobada', 'facturada', 'recaudada'].includes(a.status);
                      return (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="px-2 py-2">
                          <div className="font-bold text-slate-800 truncate">{a.number || a.id}</div>
                          <div className="text-[10px] text-slate-500 uppercase truncate">{a.actType || 'parcial'}</div>
                        </td>
                        <td className="px-2 py-2 font-mono text-[10px] text-slate-700 leading-tight">
                          <div>{a.periodStart || a.startDate || '—'}</div>
                          <div className="text-[10px] text-slate-400">→ {a.periodEnd || a.endDate || '—'}</div>
                        </td>
                        <td className="px-2 py-2 font-semibold text-right truncate">{formatCOP(Number(a.grossAmount || 0))}</td>
                        <td className="px-2 py-2 text-slate-600 text-right truncate">{formatCOP(Number(a.advanceAmortization || 0))}</td>
                        <td className="px-2 py-2 text-slate-600 text-right truncate">{formatCOP(Number(a.retentionAmount || 0))}</td>
                        <td className="px-2 py-2 text-[10px] text-right truncate">
                          <div className="text-sky-700">IVA: {formatCOP(Number(a.ivaAmount || 0))}</div>
                          <div className="text-slate-500">Est: {formatCOP(Number(a.stampDuty || 0))}</div>
                        </td>
                        <td className="px-2 py-2 font-bold text-emerald-700 text-right truncate">
                          {formatCOP(netEffective)}
                          {Number(a.glosaAmount || 0) > 0 && (
                            <div className="text-[9px] text-rose-600 font-semibold">Glosa: -{formatCOP(Number(a.glosaAmount))}</div>
                          )}
                        </td>
                        <td className="px-2 py-2 space-y-1">
                          <div className="text-[10px] font-semibold text-slate-600 truncate">{a.interventor || 'Sin interventor'}</div>
                          <input
                            type="text"
                            defaultValue={a.glosaNote || ''}
                            placeholder="Glosa / Obs..."
                            onBlur={async (e) => {
                              const val = e.target.value;
                              if (val === (a.glosaNote || '')) return;
                              const updated = actas.map((item) =>
                                item.id === a.id ? { ...item, glosaNote: val } : item
                              );
                              await updateProject(project.id, { progressCertificates: updated as any });
                            }}
                            className="w-full px-1.5 py-1 rounded border border-slate-200 text-[10px]"
                          />
                        </td>
                        <td className="px-2 py-2">
                          <input
                            type="text"
                            disabled={!canEditDian}
                            title={!canEditDian ? 'Disponible solo tras Aprobar por Cliente' : undefined}
                            defaultValue={a.dianInvoiceNumber || ''}
                            placeholder="FE-..."
                            onBlur={async (e) => {
                              if (!canEditDian) return;
                              const val = e.target.value.trim();
                              if (val === (a.dianInvoiceNumber || '')) return;
                              const nowIso = new Date().toISOString();
                              const isNewlyInvoiced = Boolean(val && a.status === 'aprobada');
                              const accountingEntry = isNewlyInvoiced
                                ? {
                                    debit: [
                                      { account: '130505', name: 'CXC Clientes', amount: netEffective },
                                      { account: '280505', name: 'Anticipo', amount: Number(a.advanceAmortization || 0) },
                                      { account: '1355', name: 'Retegarantía', amount: Number(a.retentionAmount || 0) },
                                    ],
                                    credit: [
                                      { account: '4130', name: 'Ingresos', amount: Number(a.grossAmount || 0) },
                                      { account: '2408', name: 'IVA Generado', amount: Number(a.ivaAmount || 0) },
                                    ],
                                  }
                                : a.accountingEntry;
                              const updated = actas.map((item: any) =>
                                item.id === a.id
                                  ? {
                                      ...item,
                                      dianInvoiceNumber: val,
                                      ...(isNewlyInvoiced ? { status: 'facturada', accountingEntry } : {}),
                                      auditLog: [
                                        ...(item.auditLog || []),
                                        {
                                          status: isNewlyInvoiced ? 'facturada' : item.status,
                                          user: currentUser?.name || 'Sistema',
                                          at: nowIso,
                                          note: `Factura DIAN ${val}`,
                                        },
                                      ],
                                    }
                                  : item
                              );
                              let nextBillingItems = [...(project.billingItems || [])];
                              if (isNewlyInvoiced) {
                                const days = Number((project as any).paymentTermDays || 30);
                                const due = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
                                const existingIdx = nextBillingItems.findIndex((b) => b.id === a.id);
                                const bItem: any = {
                                  id: a.id,
                                  description: `${a.number || 'Acta'} — Factura ${val}`,
                                  invoiceNumber: val,
                                  subtotal: netEffective,
                                  ivaAmount: Number(a.ivaAmount || 0),
                                  status: 'invoiced',
                                  dueDate: due,
                                };
                                if (existingIdx >= 0) nextBillingItems[existingIdx] = { ...nextBillingItems[existingIdx], ...bItem };
                                else nextBillingItems.unshift(bItem);
                              }
                              await updateProject(project.id, {
                                progressCertificates: updated as any,
                                ...(isNewlyInvoiced ? { billingItems: nextBillingItems } : {}),
                              });
                              if (isNewlyInvoiced) {
                                notify('info', 'Factura DIAN causada', `${val} sincronizada con CXC y PUC.`);
                              }
                            }}
                            className={`w-full px-1.5 py-1 rounded border border-slate-200 text-[10px] font-mono ${
                              !canEditDian ? 'opacity-50 cursor-not-allowed bg-slate-100' : ''
                            }`}
                          />
                        </td>
                        <td className="px-2 py-2">
                          {a.pdfUrl ? (
                            <a href={a.pdfUrl} target="_blank" rel="noopener noreferrer" className="text-[#00668F] font-bold hover:underline">
                              Ver PDF
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-2 py-2">
                          {(() => {
                            const st = String(a.status || 'radicada').toLowerCase();
                            const badgeCls =
                              st === 'borrador'
                                ? 'bg-slate-700/60 text-slate-200'
                                : st === 'radicada'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : st === 'aprobada'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : st === 'facturada'
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                                : 'bg-violet-500/20 text-violet-300 border border-violet-500/40';
                            if (st === 'facturada' || st === 'recaudada') {
                              const hasDian = Boolean(a.dianInvoiceNumber && String(a.dianInvoiceNumber).trim());
                              const hasRecaudo = Boolean(
                                (a.recaudoInfo?.bankAccount && a.recaudoInfo?.paidAt) ||
                                (a.paymentBank && a.paymentDate)
                              );
                              const hasValidBacking = st === 'facturada' ? hasDian : hasDian && hasRecaudo;
                              return (
                                <div className="space-y-1">
                                  <button
                                    type="button"
                                    title="Ver factura / recaudo en Facturación y Cartera"
                                    onClick={() =>
                                      navigateWithContext('facturacion', 'view_billing', {
                                        projectId: project.id,
                                        invoiceNumber: a.dianInvoiceNumber || '',
                                      })
                                    }
                                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase cursor-pointer hover:opacity-80 ${badgeCls}`}
                                  >
                                    {st}
                                  </button>
                                  {!hasValidBacking && (
                                    <div className="text-[9px] font-bold text-rose-600 leading-tight">
                                      Sin respaldo en Cartera
                                    </div>
                                  )}
                                  {st === 'facturada' && (() => {
                                    const prevPaid = (a.paymentHistory || []).reduce((s: number, p: any) => s + Number(p.grossApplied || 0), 0);
                                    const pend = Math.max(0, netEffective - prevPaid);
                                    if (prevPaid <= 0 || pend <= 0) return null;
                                    return (
                                      <div className="text-[9px] font-bold text-amber-600 leading-tight">
                                        Saldo pendiente: {formatCOP(pend)}
                                      </div>
                                    );
                                  })()}
                                </div>
                              );
                            }
                            return (
                              <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${badgeCls}`}>
                                {st}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="px-2 py-2 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            {a.status === 'borrador' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const updated = actas.map((item) =>
                                    item.id === a.id ? { ...item, status: 'radicada' } : item
                                  );
                                  await updateProject(project.id, { progressCertificates: updated as any });
                                  notify('info', 'Corte radicado (48h)', `${a.number || 'Acta'} radicada.`);
                                }}
                                className="px-2 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
                              >
                                Radicar (48h)
                              </button>
                            )}
                            {a.status === 'radicada' && (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!a.pdfUrl) {
                                      notify('urgent', 'Soporte requerido', 'Adjunta el PDF firmado antes de aprobar.');
                                      return;
                                    }
                                    const updated = actas.map((item) =>
                                      item.id === a.id ? { ...item, status: 'aprobada' } : item
                                    );
                                    await updateProject(project.id, { progressCertificates: updated as any });
                                    notify('info', 'Acta aprobada', `${a.number || 'Acta'} aprobada por el cliente.`);
                                  }}
                                  title="Aprobar por Cliente"
                                  className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold hover:bg-emerald-700 cursor-pointer whitespace-nowrap"
                                >
                                  Aprobar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGlosaTargetActa(a);
                                    setGlosaModalType(Number(a.glosaAmount || 0) > 0 ? 'parcial' : 'total');
                                    setGlosaModalAmount(Number(a.glosaAmount || 0));
                                    setGlosaModalNote(a.glosaNote || '');
                                    setGlosaModalSupportUrl(a.glosaSupportUrl || '');
                                    setGlosaModalDueDate(a.glosaDueDate || '');
                                  }}
                                  title="Glosar / Devolver a Borrador"
                                  className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold hover:bg-amber-700 cursor-pointer whitespace-nowrap"
                                >
                                  Glosar
                                </button>
                              </>
                            )}
                            {a.status === 'aprobada' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!a.dianInvoiceNumber || !String(a.dianInvoiceNumber).trim()) {
                                    notify('urgent', 'Factura DIAN requerida', 'Ingresa el número de Factura DIAN antes de causar la CXC.');
                                    return;
                                  }
                                  const val = String(a.dianInvoiceNumber).trim();
                                  const nowIso = new Date().toISOString();
                                  const accountingEntry = {
                                    debit: [
                                      { account: '130505', name: 'CXC Clientes', amount: netEffective },
                                      { account: '280505', name: 'Anticipo', amount: Number(a.advanceAmortization || 0) },
                                      { account: '1355', name: 'Retegarantía', amount: Number(a.retentionAmount || 0) },
                                    ],
                                    credit: [
                                      { account: '4130', name: 'Ingresos', amount: Number(a.grossAmount || 0) },
                                      { account: '2408', name: 'IVA Generado', amount: Number(a.ivaAmount || 0) },
                                    ],
                                  };
                                  const updated = actas.map((item: any) =>
                                    item.id === a.id
                                      ? {
                                          ...item,
                                          status: 'facturada',
                                          accountingEntry,
                                          auditLog: [
                                            ...(item.auditLog || []),
                                            {
                                              status: 'facturada',
                                              user: currentUser?.name || 'Sistema',
                                              at: nowIso,
                                              note: `Factura DIAN ${val} causada`,
                                            },
                                          ],
                                        }
                                      : item
                                  );
                                  const days = Number((project as any).paymentTermDays || 30);
                                  const due = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
                                  const nextBillingItems = [...(project.billingItems || [])];
                                  const existingIdx = nextBillingItems.findIndex((b) => b.id === a.id);
                                  const bItem: any = {
                                    id: a.id,
                                    milestoneName: a.number || a.id,
                                    description: `${a.number || 'Acta'} — Factura ${val}`,
                                    invoiceNumber: val,
                                    subtotal: netEffective,
                                    ivaAmount: Number(a.ivaAmount || 0),
                                    status: 'invoiced',
                                    dueDate: due,
                                  };
                                  if (existingIdx >= 0) nextBillingItems[existingIdx] = { ...nextBillingItems[existingIdx], ...bItem };
                                  else nextBillingItems.unshift(bItem);

                                  try {
                                    await updateProject(project.id, {
                                      progressCertificates: updated as any,
                                      billingItems: nextBillingItems,
                                    });
                                    notify('info', 'Factura y CXC generadas', `Factura ${val} causada en Cartera.`);
                                    navigateWithContext('facturacion', 'view_cartera', {
                                      projectId: project.id,
                                      invoiceNumber: val,
                                    });
                                  } catch (err: any) {
                                    notify('urgent', 'Error al generar CXC', err?.message || 'No se pudo guardar en Firestore.');
                                  }
                                }}
                                className="px-2 py-1 rounded-lg bg-[#00668F] text-white text-[10px] font-bold hover:bg-[#005070] cursor-pointer whitespace-nowrap"
                              >
                                Generar Factura / CXC
                              </button>
                            )}
                            {a.status === 'facturada' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const prevPaid = (a.paymentHistory || []).reduce((s: number, p: any) => s + Number(p.grossApplied || 0), 0);
                                    const pend = Math.max(0, netEffective - prevPaid);
                                    const g = Number(a.grossAmount || 0);
                                    const iva = Number(a.ivaAmount || 0);
                                    const icaRate = Number((project as any).icaRatePerMil || 6.9);
                                    const taxProf = String((project as any).clientTaxProfile || 'Régimen Común');
                                    const rf = Math.round(g * 0.02);
                                    const rica = Math.round(g * (icaRate / 1000));
                                    const riva = taxProf === 'Gran Contribuyente' || taxProf === 'Entidad Estatal' ? Math.round(iva * 0.15) : 0;
                                    setRecaudoTargetActa(a);
                                    setRecaudoDate(new Date().toISOString().slice(0, 10));
                                    setRecaudoBank('');
                                    setRecaudoRetefuente(rf);
                                    setRecaudoReteica(rica);
                                    setRecaudoReteiva(riva);
                                    setRetentionsEditedManually(false);
                                    setRecaudoReceived(Math.max(0, pend - rf - rica - riva));
                                    setRecaudoReference('');
                                    setRecaudoBankFees(0);
                                    setRecaudoSupportUrl('');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
                                >
                                  Registrar Recaudo
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const hasPayments = (a.paymentHistory || []).length > 0;
                                    setCreditNoteModalAct(a);
                                    setNcNumber('');
                                    setNcCufe('');
                                    setNcType(hasPayments ? 'parcial' : 'total');
                                    setNcAmount(0);
                                    setNcDianConcept(hasPayments ? 'Rebaja o descuento parcial' : 'Anulación de factura electrónica');
                                    setNcObservation('');
                                  }}
                                  title="Emitir Nota Crédito DIAN"
                                  className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                                >
                                  Nota Crédito
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const w = window.open('', '_blank', 'width=960,height=780');
                                if (!w) return;
                                const company = erp.companySettings || {};
                                const logoUrl = company.logoUrl || '/logo-inteckno.png';
                                const companyName = company.legalName || INTECKNO_COMPANY_INFO.legalName;
                                const companyNit = company.nit || INTECKNO_COMPANY_INFO.nit;
                                const companyAddr = company.address || INTECKNO_COMPANY_INFO.address;
                                const companyPhone = company.phone || INTECKNO_COMPANY_INFO.phone;
                                const companyEmail = company.billingEmail || company.email || 'facturacion@inteckno.com';

                                const actTitles: Record<string, string> = {
                                  anticipo: 'ACTA DE ANTICIPO',
                                  parcial: 'ACTA DE RECIBO PARCIAL DE OBRA / SUMINISTRO',
                                  adicional: 'ACTA DE OBRA ADICIONAL / OTROSÍ',
                                  ajuste_trm: 'ACTA DE AJUSTE TRM',
                                  final: 'ACTA DE LIQUIDACIÓN FINAL',
                                };
                                const docTitle = actTitles[a.actType || 'parcial'] || 'ACTA DE RECIBO PARCIAL DE OBRA / SUMINISTRO';

                                const dStart = a.periodStart ? new Date(`${a.periodStart}T00:00:00`) : null;
                                const dEnd = a.periodEnd ? new Date(`${a.periodEnd}T00:00:00`) : null;
                                const daysElapsed = dStart && dEnd ? Math.max(1, Math.round((dEnd.getTime() - dStart.getTime()) / 86400000) + 1) : 0;

                                const thisGross = Number(a.grossAmount || 0);
                                const thisAmort = Number(a.advanceAmortization || 0);
                                const thisRet = Number(a.retentionAmount || 0);
                                const thisStamp = Number(a.stampDuty || 0);
                                const thisIva = Number(a.ivaAmount || 0);
                                const thisNet = Math.max(0, Number(a.netToBill ?? a.netAmount ?? 0) - Number(a.glosaAmount || 0));

                                const prevActas = actas.filter((x: any) => x.id !== a.id && x.status !== 'borrador' && (!a.createdAt || (x.createdAt && x.createdAt < a.createdAt)));
                                const prevGross = prevActas.reduce((s: number, x: any) => s + Number(x.grossAmount || 0), 0);
                                const totalExec = prevGross + thisGross;
                                const saldoEjecutar = Math.max(0, valorVigente - totalExec);

                                const prevAmort = prevActas.reduce((s: number, x: any) => s + Number(x.advanceAmortization || 0), 0);
                                const saldoAmort = Math.max(0, anticipoTotal - (prevAmort + thisAmort));
                                const prevRet = prevActas.reduce((s: number, x: any) => s + Number(x.retentionAmount || 0), 0);
                                const totalRet = prevRet + thisRet;

                                const icaRate = Number((project as any).icaRatePerMil || 6.9);
                                const taxProfile = String((project as any).clientTaxProfile || 'Régimen Común');
                                const reteIvaApplies = taxProfile === 'Gran Contribuyente' || taxProfile === 'Entidad Estatal';
                                const reteFuenteEst = Math.round(thisGross * 0.02);
                                const reteIcaEst = Math.round(thisGross * (icaRate / 1000));
                                const reteIvaEst = reteIvaApplies ? Math.round(thisIva * 0.15) : 0;
                                const netoBancos = Math.max(0, thisNet - reteFuenteEst - reteIcaEst - reteIvaEst);

                                const itemsRows = workItems.map((it: any, idx: number) => {
                                  const key = String(it.id || it.itemCode || it.code || idx);
                                  const rawQty = Number(it.quantity || it.qty || it.plannedQty || 0);
                                  const rawPrice = Number(it.unitPrice || it.price || it.budgetedUnitPrice || 0);
                                  const fb = rawQty === 0 && (workItems.length === 1 || rawPrice === 0) && valorVigente > 0;
                                  const cantContr = fb ? 1 : rawQty;
                                  const unitPrice = fb ? Number(it.budgeted || valorVigente) : rawPrice;
                                  const unitLbl = it.unit || (fb ? 'GLB' : 'UND');
                                  const prevQ = prevActas.reduce((s: number, x: any) => s + Number((x.itemQuantities && x.itemQuantities[key]) || 0), 0);
                                  const currQ = Number((a.itemQuantities && a.itemQuantities[key]) || 0);
                                  const totQ = prevQ + currQ;
                                  const salQ = Math.max(0, cantContr - totQ);
                                  const valCurr = Math.round(currQ * unitPrice);
                                  return `<tr>
                                    <td>${it.itemCode || it.code || idx + 1}</td>
                                    <td>${it.name || it.description || 'Ítem'}</td>
                                    <td class="c">${unitLbl}</td>
                                    <td class="r">${formatCOP(unitPrice)}</td>
                                    <td class="r">${cantContr}</td>
                                    <td class="r">${prevQ}</td>
                                    <td class="r"><strong>${currQ}</strong></td>
                                    <td class="r">${totQ}</td>
                                    <td class="r">${salQ}</td>
                                    <td class="r"><strong>${formatCOP(valCurr)}</strong></td>
                                  </tr>`;
                                }).join('');

                                w.document.write(`<!DOCTYPE html>
                                <html lang="es"><head><meta charset="utf-8" /><title>${a.number || 'Acta de Corte'} — ${project.code}</title>
                                <style>
                                  @page { size: letter; margin: 0; }
                                  * { box-sizing: border-box; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
                                  body { font-family: Arial, Helvetica, sans-serif; color: #0f172a; background: #fff; font-size: 10px; line-height: 1.35; margin: 0; padding: 12mm; }
                                  .hdr { display: flex; justify-content: space-between; align-items: stretch; border: 1.5px solid #0B1E38; margin-bottom: 8px; }
                                  .hdr-l { width: 32%; padding: 8px; border-right: 1px solid #cbd5e1; }
                                  .hdr-l img { max-height: 36px; margin-bottom: 4px; }
                                  .hdr-c { width: 42%; padding: 8px; display: flex; flex-direction: column; justify-content: center; text-align: center; border-right: 1px solid #cbd5e1; }
                                  .hdr-c h1 { font-size: 12px; margin: 0; color: #0B1E38; text-transform: uppercase; }
                                  .hdr-r { width: 26%; font-size: 9px; }
                                  .hdr-r table { width: 100%; height: 100%; border-collapse: collapse; }
                                  .hdr-r td { border-bottom: 1px solid #cbd5e1; padding: 3px 6px; }
                                  .sec-t { background: #0B1E38; color: #fff; font-weight: bold; font-size: 9.5px; padding: 4px 8px; text-transform: uppercase; margin-top: 8px; }
                                  table.grid { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
                                  table.grid th, table.grid td { border: 1px solid #cbd5e1; padding: 4px 6px; font-size: 9.5px; }
                                  table.grid th { background: #0B1E38; color: #fff; text-align: left; }
                                  .r { text-align: right !important; }
                                  .c { text-align: center !important; }
                                  .avoid { break-inside: avoid; }
                                  .net-box { background: #ecfdf5; border: 1.5px solid #059669; padding: 6px 10px; font-size: 11px; font-weight: bold; color: #065f46; display: flex; justify-content: space-between; margin: 6px 0; }
                                  .signs { display: flex; gap: 12px; margin-top: 16px; }
                                  .sign-col { flex: 1; border-top: 1px solid #334155; padding-top: 6px; text-align: center; font-size: 9px; }
                                </style></head><body>
                                <!-- BLOQUE 1 -->
                                <div class="hdr">
                                  <div class="hdr-l">
                                    <img src="${logoUrl}" alt="${companyName}" onerror="this.style.display='none'" />
                                    <div><strong>${companyName}</strong></div>
                                    <div>NIT: ${companyNit}</div>
                                    <div>${companyAddr}</div>
                                    <div>Tel: ${companyPhone} · ${companyEmail}</div>
                                  </div>
                                  <div class="hdr-c">
                                    <h1>${docTitle}</h1>
                                    <div style="font-size:9px;color:#475569;margin-top:4px;">Sistema de Gestión de Calidad ISO 9001</div>
                                  </div>
                                  <div class="hdr-r">
                                    <table>
                                      <tr><td><strong>Código:</strong></td><td>FOR-PRY-005</td></tr>
                                      <tr><td><strong>Versión:</strong></td><td>01</td></tr>
                                      <tr><td><strong>Consecutivo:</strong></td><td><strong>${a.number || a.id}</strong></td></tr>
                                      <tr><td><strong>Fecha Corte:</strong></td><td>${a.periodEnd || '—'}</td></tr>
                                    </table>
                                  </div>
                                </div>

                                <!-- BLOQUE 2 -->
                                <div class="sec-t">2. Identificación del Contrato y las Partes</div>
                                <table class="grid">
                                  <tr>
                                    <td width="50%"><strong>Cliente / Contratante:</strong> ${project.clientName || '—'} (NIT: ${project.clientNit || '—'})</td>
                                    <td width="50%"><strong>Contrato / Referencia:</strong> ${a.reference || project.contractCode || '—'}</td>
                                  </tr>
                                  <tr>
                                    <td><strong>Proyecto:</strong> ${project.code} — ${project.name}</td>
                                    <td><strong>Municipio de Ejecución:</strong> ${(project as any).icaMunicipality || project.location || '—'}</td>
                                  </tr>
                                  <tr>
                                    <td><strong>Periodo Certificado:</strong> ${a.periodStart || '—'} a ${a.periodEnd || '—'} (${daysElapsed} días corridos)</td>
                                    <td><strong>Interventoría / Aprobador:</strong> ${a.interventor || '—'}</td>
                                  </tr>
                                </table>

                                <!-- BLOQUE 3 -->
                                <div class="sec-t">3. Estado Financiero Acumulado del Contrato</div>
                                <table class="grid">
                                  <tr><th>Concepto</th><th class="r">Valor (COP)</th><th class="r">%</th></tr>
                                  <tr><td>Valor Contrato Inicial</td><td class="r">${formatCOP(contratoInicial)}</td><td class="r">${valorVigente > 0 ? Math.round((contratoInicial / valorVigente) * 100) : 0}%</td></tr>
                                  <tr><td>(+) Otrosíes Aprobados</td><td class="r">${formatCOP(otrosiesAprobados)}</td><td class="r">${valorVigente > 0 ? Math.round((otrosiesAprobados / valorVigente) * 100) : 0}%</td></tr>
                                  <tr><td><strong>(=) Valor Total Contrato Vigente</strong></td><td class="r"><strong>${formatCOP(valorVigente)}</strong></td><td class="r"><strong>100%</strong></td></tr>
                                  <tr><td>(-) Ejecutado Acumulado Anterior</td><td class="r">${formatCOP(prevGross)}</td><td class="r">${valorVigente > 0 ? Math.round((prevGross / valorVigente) * 100) : 0}%</td></tr>
                                  <tr><td>(-) Valor Bruto Presente Acta</td><td class="r">${formatCOP(thisGross)}</td><td class="r">${valorVigente > 0 ? Math.round((thisGross / valorVigente) * 100) : 0}%</td></tr>
                                  <tr><td><strong>(=) Ejecutado Acumulado Total</strong></td><td class="r"><strong>${formatCOP(totalExec)}</strong></td><td class="r"><strong>${valorVigente > 0 ? Math.round((totalExec / valorVigente) * 100) : 0}%</strong></td></tr>
                                  <tr><td><strong>(=) Saldo Contractual por Ejecutar</strong></td><td class="r"><strong>${formatCOP(saldoEjecutar)}</strong></td><td class="r"><strong>${valorVigente > 0 ? Math.round((saldoEjecutar / valorVigente) * 100) : 0}%</strong></td></tr>
                                </table>

                                <!-- BLOQUE 4 -->
                                <div class="sec-t">4. Cuadro de Cantidades de Obra / Suministros Ejecutados</div>
                                <table class="grid">
                                  <tr><th>Ítem</th><th>Descripción</th><th class="c">Und.</th><th class="r">V. Unitario</th><th class="r">C. Contr.</th><th class="r">Acum. Ant.</th><th class="r">Este Corte</th><th class="r">Acum. Tot.</th><th class="r">Saldo</th><th class="r">Valor Corte</th></tr>
                                  ${itemsRows || `<tr><td colspan="10" class="c">Corte global sin desglose por ítems</td></tr>`}
                                  <tr><td colspan="9" class="r"><strong>TOTAL VALOR BRUTO PRESENTE ACTA</strong></td><td class="r"><strong>${formatCOP(thisGross)}</strong></td></tr>
                                </table>

                                <!-- BLOQUE 5 & 6 -->
                                <div class="avoid">
                                  <div class="sec-t">5. Liquidación Financiera y Tributaria del Presente Corte</div>
                                  <table class="grid">
                                    <tr><td>Valor Bruto Presente Acta</td><td class="r">${formatCOP(thisGross)}</td></tr>
                                    <tr><td>(-) Amortización de Anticipo</td><td class="r">-${formatCOP(thisAmort)}</td></tr>
                                    <tr><td>(-) Retención en Garantía</td><td class="r">-${formatCOP(thisRet)}</td></tr>
                                    <tr><td>(-) Estampillas / Contribuciones</td><td class="r">-${formatCOP(thisStamp)}</td></tr>
                                    <tr><td>(+) IVA (${a.taxRegime === 'aiu' ? `Esquema AIU: A ${a.adminPct || 0}% / I ${a.unforeseenPct || 0}% / U ${a.utilityPct || 0}%` : 'IVA Pleno 19%'})</td><td class="r">+${formatCOP(thisIva)}</td></tr>
                                  </table>
                                  <div class="net-box">
                                    <span>(=) VALOR NETO A FACTURAR</span>
                                    <span>${formatCOP(thisNet)}</span>
                                  </div>
                                  <div style="font-size:9px;margin-bottom:4px;"><strong>SON:</strong> ${numeroALetrasCOP(thisNet)} (${formatCOP(thisNet)}).</div>
                                  <div style="font-size:8.5px;color:#475569;margin-bottom:6px;">
                                    Nota tributaria estimada (Tesorería): Retefuente (2%): ${formatCOP(reteFuenteEst)} · ReteICA (${icaRate}‰): ${formatCOP(reteIcaEst)} · ReteIVA: ${formatCOP(reteIvaEst)} · Neto est. bancos: <strong>${formatCOP(netoBancos)}</strong>.
                                  </div>

                                  <div class="sec-t">6. Control de Amortización de Anticipo y Retegarantías</div>
                                  <table class="grid">
                                    <tr><th>Anticipo Inicial</th><th>Amortizado Ant.</th><th>Amortizado Hoy</th><th>Saldo por Amortizar</th><th>Reteg. Acum. Ant.</th><th>Retenida Hoy</th><th>Total Retegarantía</th></tr>
                                    <tr>
                                      <td class="r">${formatCOP(anticipoTotal)}</td>
                                      <td class="r">${formatCOP(prevAmort)}</td>
                                      <td class="r">${formatCOP(thisAmort)}</td>
                                      <td class="r"><strong>${formatCOP(saldoAmort)}</strong></td>
                                      <td class="r">${formatCOP(prevRet)}</td>
                                      <td class="r">${formatCOP(thisRet)}</td>
                                      <td class="r"><strong>${formatCOP(totalRet)}</strong></td>
                                    </tr>
                                  </table>
                                </div>

                                <!-- BLOQUE 7 & 8 -->
                                <div class="avoid">
                                  <div class="sec-t">7. Verificación de Soportes Anexos y Observaciones</div>
                                  <table class="grid">
                                    <tr>
                                      <td>☑ Planilla PILA vigente</td>
                                      <td>☑ Vigencia de Pólizas</td>
                                      <td>${a.actType === 'anticipo' ? '☐' : '☑'} Memoria de Cantidades</td>
                                      <td>${a.actType === 'anticipo' ? '☐' : '☑'} Dossier de Calidad / END</td>
                                    </tr>
                                    <tr><td colspan="4"><strong>Observaciones / Glosa:</strong> ${a.glosaNote || 'Sin observaciones.'}</td></tr>
                                  </table>

                                  <div class="sec-t">8. Cláusula de Aceptación y Firmas Autorizadas</div>
                                  <p style="font-size:8.5px;color:#334155;margin:4px 0 18px 0;">
                                    Las partes certifican que las cantidades y valores aquí relacionados corresponden a la ejecución real verificada en obra/servicio para el periodo indicado, autorizando la emisión de la factura electrónica correspondiente.
                                  </p>
                                  <div class="signs">
                                    <div class="sign-col"><strong>ELABORÓ</strong><br/>Contratista — ${companyName}</div>
                                    <div class="sign-col"><strong>REVISÓ Y APROBÓ</strong><br/>Interventoría / Supervisión<br/>${a.interventor || ''}</div>
                                    <div class="sign-col"><strong>VISTO BUENO</strong><br/>Cliente / Gerencia<br/>${project.clientName || ''}</div>
                                  </div>
                                </div>
                                <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 250); };</script>
                                </body></html>`);
                                w.document.close();
                              }}
                              title="Imprimir Acta PDF"
                              className="p-1 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Printer size={13} />
                            </button>
                            {(a.status === 'facturada' || a.status === 'recaudada') && (() => {
                              const hasDian = Boolean(a.dianInvoiceNumber && String(a.dianInvoiceNumber).trim());
                              const hasRecaudo = Boolean(
                                (a.recaudoInfo?.bankAccount && a.recaudoInfo?.paidAt) ||
                                (a.paymentBank && a.paymentDate)
                              );
                              const missingBacking = a.status === 'facturada' ? !hasDian : !(hasDian && hasRecaudo);
                              if (!missingBacking) return null;
                              return (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const updated = actas.map((item: any) =>
                                      item.id === a.id
                                        ? {
                                            ...item,
                                            status: 'radicada',
                                            auditLog: [
                                              ...(item.auditLog || []),
                                              {
                                                status: 'radicada',
                                                user: currentUser?.name || 'Sistema',
                                                at: new Date().toISOString(),
                                                note: 'Reversada a Radicada por falta de respaldo en Cartera',
                                              },
                                            ],
                                          }
                                        : item
                                    );
                                    await updateProject(project.id, { progressCertificates: updated as any });
                                    notify('info', 'Acta reversada', `${a.number || 'Acta'} devuelta a radicada.`);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                                >
                                  Reversar a Radicada
                                </button>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => setAuditModalAct(a)}
                              title="Ver Bitácora de Auditoría"
                              className="p-1 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <History size={13} />
                            </button>
                            {a.status === 'borrador' && (
                              <button
                                type="button"
                                onClick={() => setCertToDelete(a)}
                                title="Eliminar Acta"
                                className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {hseqModalSub && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h4 className="font-bold text-sm text-white">Gestor Documental HSEQ — {hseqModalSub.name}</h4>
                    <button type="button" onClick={() => setHseqModalSub(null)} className="text-slate-400 hover:text-white cursor-pointer px-2">
                      ✕
                    </button>
                  </div>
                  <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                      <div className="font-bold text-slate-200">1. Planilla PILA</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Nivel de Riesgo ARL</label>
                          <select value={hseqArlRisk} onChange={(e) => setHseqArlRisk(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white">
                            <option value="Riesgo IV">Riesgo IV</option>
                            <option value="Riesgo V">Riesgo V</option>
                            <option value="Riesgo I-III">Riesgo I-III</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">N° Planilla PILA</label>
                          <input value={hseqPilaNumber} onChange={(e) => setHseqPilaNumber(e.target.value)} placeholder="Ej. 8492012" className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Periodo (Mes/Año)</label>
                          <input value={hseqPilaPeriod} onChange={(e) => setHseqPilaPeriod(e.target.value)} placeholder="Ej. 12/2026" className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Fecha de Pago / Vigencia</label>
                          <input type="date" value={hseqPilaPayDate} onChange={(e) => setHseqPilaPayDate(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="px-3 py-1.5 rounded-lg bg-[#00668F] text-white font-bold cursor-pointer">
                          {hseqPilaUrl ? '✓ Reemplazar PILA' : 'Subir PILA (PDF / Imagen)'}
                          <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); setHseqPilaUrl(res.urlArchivo); notify('info', 'PILA subida', 'Archivo guardado en Storage.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo PILA.'); }
                          }} />
                        </label>
                        {hseqPilaUrl && <a href={hseqPilaUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline">Ver PILA</a>}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                      <div className="font-bold text-slate-200">2. PDF Póliza de Cumplimiento y Salarios</div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Fecha Vencimiento Póliza</label>
                        <input type="date" value={hseqPolicyExpiry} onChange={(e) => setHseqPolicyExpiry(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white" />
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="px-3 py-1.5 rounded-lg bg-[#00668F] text-white font-bold cursor-pointer">
                          {hseqPolicyUrl ? '✓ Reemplazar Póliza' : 'Subir Póliza (PDF)'}
                          <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0]; if (!f) return;
                            try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); setHseqPolicyUrl(res.urlArchivo); notify('info', 'Póliza subida', 'Archivo guardado en Storage.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo Póliza.'); }
                          }} />
                        </label>
                        {hseqPolicyUrl && <a href={hseqPolicyUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline">Ver Póliza</a>}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-slate-200">3. Certificados Alturas / Soldadores (WPS)</div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setHseqCatalogModalOpen(true)}
                            className="text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                          >
                            ⚙️ Editar listas
                          </button>
                          <button
                            type="button"
                            onClick={() => setHseqStaffList((prev) => [...prev, { id: `TR-${Date.now()}`, name: '', cedula: '', role: hseqCargos.find((c) => c.activo)?.nombre || 'Soldador Calificado', certificate: hseqCertificados.find((c) => c.activo)?.nombre || 'Alturas Avanzado', expiry: '' }])}
                            className="text-[11px] font-bold text-sky-400 hover:underline cursor-pointer"
                          >
                            + Agregar Trabajador
                          </button>
                        </div>
                      </div>
                      {hseqStaffList.map((w, wIdx) => {
                        const requiresExp = certRequiresExpiry(w.certificate);
                        const expired = requiresExp && w.expiry && w.expiry < todayStr;
                        return (
                          <div key={w.id} className="p-2 rounded-lg bg-slate-900/70 border border-slate-700 space-y-1.5 text-[11px]">
                            <div className="flex gap-1.5">
                              <input value={w.name} onChange={(e) => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, name: e.target.value } : x))} placeholder="Nombre Completo *" className="flex-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white" />
                              <input value={w.cedula} onChange={(e) => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, cedula: e.target.value } : x))} placeholder="N° Cédula *" className="w-28 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white font-mono" />
                              <button type="button" onClick={() => setWorkerToDelete({ list: 'hseq', index: wIdx, name: w.name || 'trabajador' })} className="px-2 text-rose-400 font-bold cursor-pointer">×</button>
                            </div>
                            <div className="flex gap-1.5 items-center flex-wrap">
                              <select value={w.role} onChange={(e) => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, role: e.target.value } : x))} className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white">
                                {hseqCargos.filter((c) => c.activo).map((c) => (
                                  <option key={c.id} value={c.nombre}>{c.nombre}</option>
                                ))}
                              </select>
                              <select value={w.certificate} onChange={(e) => {
                                const val = e.target.value;
                                setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certificate: val, expiry: certRequiresExpiry(val) ? x.expiry : '' } : x));
                              }} className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white">
                                {hseqCertificados.filter((c) => c.activo).map((c) => (
                                  <option key={c.id} value={c.nombre}>{c.nombre}</option>
                                ))}
                              </select>
                              <input type="date" disabled={!requiresExp} value={requiresExp ? w.expiry : ''} onChange={(e) => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, expiry: e.target.value } : x))} className={`px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white ${!requiresExp ? 'opacity-50 cursor-not-allowed' : ''}`} />
                              {(!requiresExp || w.expiry) && <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${expired ? 'bg-rose-950 text-rose-300' : 'bg-emerald-950 text-emerald-300'}`}>{expired ? 'Vencido' : 'Habilitado'}</span>}
                              <label className={`px-2 py-1 rounded font-bold text-[10px] cursor-pointer inline-flex items-center gap-1 ${w.certUrl ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60' : 'bg-slate-800 text-sky-300 border border-slate-700 hover:bg-slate-700'}`}>
                                <span>{w.certUrl ? `✓ ${(w.certName || 'Cert.').slice(0, 12)}` : 'Subir Cert.'}</span>
                                <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!f) return;
                                  try {
                                    const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f);
                                    setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certUrl: res.urlArchivo, certName: f.name } : x));
                                    notify('info', 'Certificado subido', `Certificado de ${w.name || 'trabajador'} guardado.`);
                                  } catch (err: any) {
                                    notify('urgent', 'Error', err?.message || 'No se pudo subir el certificado.');
                                  }
                                }} />
                              </label>
                              {w.certUrl && (
                                <>
                                  <a href={w.certUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-sky-400 underline">Ver</a>
                                  <button type="button" onClick={() => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certUrl: undefined, certName: undefined } : x))} className="text-[11px] text-rose-400 font-bold cursor-pointer">×</button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      <div className="flex items-center gap-3">
                        <label className="px-3 py-1.5 rounded-lg bg-[#00668F] text-white font-bold cursor-pointer">
                          {hseqHeightsUrl ? '✓ Reemplazar Certificados' : 'Subir Certificados Consolidados (PDF / Imagen)'}
                          <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0]; if (!f) return;
                            try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); setHseqHeightsUrl(res.urlArchivo); notify('info', 'Certificados subidos', 'Archivo guardado en Storage.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo certificados.'); }
                          }} />
                        </label>
                        {hseqHeightsUrl && <a href={hseqHeightsUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline">Ver Certificados</a>}
                      </div>
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button type="button" onClick={() => setHseqModalSub(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-semibold cursor-pointer">Cancelar</button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (hseqPilaUrl && !hseqPilaPayDate) {
                          notify('urgent', 'Fecha de vigencia requerida', 'Ingresa la Fecha de Pago / Vigencia de la Planilla PILA.');
                          return;
                        }
                        const nextSubs = (project.subcontractors || []).map((item: any) =>
                          item.id === hseqModalSub.id
                            ? {
                                ...item,
                                pilaUrl: hseqPilaUrl || item.pilaUrl,
                                pilaValidUntil: hseqPilaPayDate || item.pilaValidUntil,
                                policyExpiry: hseqPolicyExpiry || item.policyExpiry,
                                hseqDocs: {
                                  arlRisk: hseqArlRisk,
                                  pilaNumber: hseqPilaNumber.trim() || undefined,
                                  pilaPeriod: hseqPilaPeriod.trim() || undefined,
                                  pilaPayDate: hseqPilaPayDate || undefined,
                                  pilaUrl: hseqPilaUrl || undefined,
                                  policyUrl: hseqPolicyUrl || undefined,
                                  policyExpiry: hseqPolicyExpiry || undefined,
                                  heightsUrl: hseqHeightsUrl || undefined,
                                  authorizedStaff: hseqAuthorizedStaff.trim() || undefined,
                                  authorizedStaffList: hseqStaffList.length > 0 ? hseqStaffList : undefined,
                                  updatedAt: new Date().toISOString(),
                                },
                              }
                            : item
                        );
                        try {
                          await updateProject(project.id, JSON.parse(JSON.stringify({ subcontractors: nextSubs })));
                          const db = getFirebaseDb();
                          if (db) {
                            await setDoc(
                              doc(db, COLECCIONES_V3.documentosEdms, `HSEQ-SUB-${hseqModalSub.id}`),
                              JSON.parse(
                                JSON.stringify({
                                  id: `HSEQ-SUB-${hseqModalSub.id}`,
                                  projectId: project.id,
                                  projectCode: project.code,
                                  docScope: 'hseq',
                                  subcontractorId: hseqModalSub.id,
                                  subcontractorName: hseqModalSub.name,
                                  pilaUrl: hseqPilaUrl || undefined,
                                  policyUrl: hseqPolicyUrl || undefined,
                                  heightsUrl: hseqHeightsUrl || undefined,
                                  authorizedStaff: hseqAuthorizedStaff.trim() || undefined,
                                  authorizedStaffList: hseqStaffList.length > 0 ? hseqStaffList : undefined,
                                  updatedAt: new Date().toISOString(),
                                })
                              ),
                              { merge: true }
                            );
                          }
                          setHseqModalSub(null);
                          notify('success', 'Documentos HSEQ guardados', `Expediente actualizado y sincronizado en EDMS para ${hseqModalSub.name}.`);
                        } catch (err: any) {
                          notify('urgent', 'Error al guardar HSEQ', err?.message || 'No se pudo guardar en Firestore.');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      Guardar Expediente HSEQ
                    </button>
                  </div>
                </div>
              </div>
            )}

            {amendModalSub && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h4 className="font-bold text-sm text-white">Otrosí / Adición — {amendModalSub.name}</h4>
                    <button type="button" onClick={() => setAmendModalSub(null)} className="text-slate-400 hover:text-white cursor-pointer px-2">✕</button>
                  </div>
                  <div className="p-5 space-y-3 overflow-y-auto flex-1 text-xs">
                    {Number(amendModalSub.contractedQty || 0) > 0 && (
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">Cantidad Adicional ({amendModalSub.unit || 'Und'})</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={amendQty || ''}
                          placeholder="0"
                          onChange={(e) => {
                            const q = Math.max(0, Number(e.target.value) || 0);
                            setAmendQty(q);
                            if (Number(amendModalSub.unitRate || 0) > 0) {
                              setAmendAmount(Math.round(q * Number(amendModalSub.unitRate)));
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Valor Adición (COP)</label>
                      <input
                        type="number"
                        min={0}
                        readOnly={Number(amendModalSub.contractedQty || 0) > 0}
                        value={amendAmount || ''}
                        placeholder="0"
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          setAmendAmount(v);
                        }}
                        className={`w-full px-3 py-2 rounded-xl font-mono text-right ${
                          Number(amendModalSub.contractedQty || 0) > 0
                            ? 'bg-slate-900/60 border border-slate-700/50 text-slate-300 cursor-default'
                            : 'bg-slate-800 border border-slate-700 text-white'
                        }`}
                      />
                      <span className="block text-[11px] text-emerald-400 mt-0.5 text-right">{formatCOP(amendAmount)}</span>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Nueva Fecha Fin Pactada</label>
                      <input type="date" value={amendEndDate} onChange={(e) => setAmendEndDate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Justificación / Motivo *</label>
                      <input value={amendNote} onChange={(e) => setAmendNote(e.target.value)} placeholder="Motivo del otrosí..." className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Soporte Otrosí (PDF)</label>
                      <label className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <Upload size={13} />
                        <span>{amendSupportUrl ? '✓ Soporte PDF cargado' : 'Subir Soporte PDF'}</span>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f);
                              setAmendSupportUrl(res.urlArchivo);
                              notify('info', 'Soporte cargado', 'PDF guardado en Firebase Storage.');
                            } catch (err: any) {
                              notify('urgent', 'Error', err?.message || 'No se pudo subir el soporte.');
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button type="button" onClick={() => setAmendModalSub(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-semibold cursor-pointer">Cancelar</button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!amendNote.trim()) {
                          notify('urgent', 'Justificación requerida', 'Ingresa el motivo del otrosí antes de guardar.');
                          return;
                        }
                        if (amendModalSub.budgetItemCode && amendAmount > 0) {
                          const selItem = (project.costMatrix || []).find((it: any, idx: number) => {
                            const c = it.itemNumber || it.itemCode || it.code || String(idx + 1).padStart(2, '0');
                            return c === amendModalSub.budgetItemCode;
                          });
                          const rawPres = Number((selItem as any)?.budgeted || (selItem as any)?.budgetPV || 0);
                          const pres = rawPres > 0 ? rawPres : Number((project as any).plannedBudget || project.budgetPV || 0);
                          const comp = (project.subcontractors || [])
                            .filter((s: any) => s.budgetItemCode === amendModalSub.budgetItemCode)
                            .reduce((acc: number, s: any) => acc + Number(s.contractAmount || 0) + Number(s.addendumsAmount || 0), 0);
                          const disp = Math.max(0, pres - comp);
                          if (pres > 0 && amendAmount > disp) {
                            notify('urgent', 'Techo presupuestal excedido', `El otrosí (${formatCOP(amendAmount)}) supera el disponible del ítem (${formatCOP(disp)}).`);
                            return;
                          }
                        }
                        const nextSubs = (project.subcontractors || []).map((item: any) =>
                          item.id === amendModalSub.id
                            ? {
                                ...item,
                                addendumsAmount: Number(item.addendumsAmount || 0) + amendAmount,
                                contractedQty: Number(item.contractedQty || 0) + amendQty,
                                endDate: amendEndDate || item.endDate,
                                amendments: [
                                  ...(item.amendments || []),
                                  { amount: amendAmount, qty: amendQty, endDate: amendEndDate, note: amendNote.trim(), supportUrl: amendSupportUrl || undefined, at: new Date().toISOString() },
                                ],
                              }
                            : item
                        );
                        try {
                          await updateProject(project.id, JSON.parse(JSON.stringify({ subcontractors: nextSubs })));
                          setAmendModalSub(null);
                          setAmendSupportUrl('');
                          notify('success', 'Otrosí registrado', `Adición aplicada a ${amendModalSub.name}.`);
                        } catch (err: any) {
                          notify('urgent', 'Error', err?.message || 'No se pudo guardar el otrosí.');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                    >
                      Guardar Otrosí
                    </button>
                  </div>
                </div>
              </div>
            )}

            {liquidateModalSub && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h4 className="font-bold text-sm text-white">Liquidación Final &amp; ISO 9001 — {liquidateModalSub.name}</h4>
                    <button type="button" onClick={() => setLiquidateModalSub(null)} className="text-slate-400 hover:text-white cursor-pointer px-2">✕</button>
                  </div>
                  <div className="p-5 space-y-3 overflow-y-auto flex-1 text-xs">
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Paz y Salvo Laboral / HSEQ (PDF) *</label>
                      <label className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <Upload size={13} />
                        <span>{liqPazYSalvoUrl ? '✓ Paz y Salvo cargado' : 'Subir Paz y Salvo (PDF)'}</span>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f);
                              setLiqPazYSalvoUrl(res.urlArchivo);
                              notify('info', 'Paz y Salvo cargado', 'Archivo guardado en Firebase Storage.');
                            } catch (err: any) {
                              notify('urgent', 'Error', err?.message || 'No se pudo subir el Paz y Salvo.');
                            }
                          }}
                        />
                      </label>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                      <div className="font-bold text-slate-200">Evaluación de Desempeño ISO 9001 (1 a 5)</div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Calidad Técnica</label>
                          <input type="number" min={1} max={5} value={liqQuality} onChange={(e) => setLiqQuality(Math.max(1, Math.min(5, Number(e.target.value) || 5)))} className="w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-center font-mono" />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Plazos</label>
                          <input type="number" min={1} max={5} value={liqTimeliness} onChange={(e) => setLiqTimeliness(Math.max(1, Math.min(5, Number(e.target.value) || 5)))} className="w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-center font-mono" />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">HSEQ</label>
                          <input type="number" min={1} max={5} value={liqHseq} onChange={(e) => setLiqHseq(Math.max(1, Math.min(5, Number(e.target.value) || 5)))} className="w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-center font-mono" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button type="button" onClick={() => setLiquidateModalSub(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-semibold cursor-pointer">Cancelar</button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!liqPazYSalvoUrl) {
                          notify('urgent', 'Paz y Salvo requerido', 'Debes cargar el Paz y Salvo Laboral / HSEQ antes de liquidar.');
                          return;
                        }
                        const avg = Number(((liqQuality + liqTimeliness + liqHseq) / 3).toFixed(2));
                        const nextSubs = (project.subcontractors || []).map((item: any) =>
                          item.id === liquidateModalSub.id
                            ? {
                                ...item,
                                status: 'liquidado',
                                retentionReleased: true,
                                pazYSalvoUrl: liqPazYSalvoUrl,
                                liquidatedAt: new Date().toISOString(),
                                isoEvaluation: { quality: liqQuality, timeliness: liqTimeliness, hseq: liqHseq, average: avg },
                              }
                            : item
                        );
                        try {
                          await updateProject(project.id, JSON.parse(JSON.stringify({ subcontractors: nextSubs })));
                          setLiquidateModalSub(null);
                          notify('success', 'Subcontrato liquidado', `${liquidateModalSub.name} liquidado (ISO 9001: ${avg}/5).`);
                        } catch (err: any) {
                          notify('urgent', 'Error', err?.message || 'No se pudo liquidar el subcontrato.');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      Confirmar Liquidación
                    </button>
                  </div>
                </div>
              </div>
            )}

            <ConfirmDeleteModal
              isOpen={Boolean(certToDelete)}
              onClose={() => setCertToDelete(null)}
              onConfirm={async () => {
                if (!certToDelete) return;
                const updated = actas.filter((item) => item.id !== certToDelete.id);
                await updateProject(project.id, { progressCertificates: updated });
                notify('info', 'Acta eliminada', 'El acta de corte fue eliminada.');
                setCertToDelete(null);
              }}
              title="Eliminar Acta de Corte"
              message={`¿Deseas eliminar permanentemente el acta "${certToDelete?.number || certToDelete?.id || ''}"?`}
              requireConfirmWord={true}
            />

            {/* Modal propio de Glosa / Devolución */}
            {glosaTargetActa && (
              <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col text-white shadow-2xl">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h3 className="text-sm font-bold">
                      Registrar Glosa / Devolución — {glosaTargetActa.number || glosaTargetActa.id}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setGlosaTargetActa(null)}
                      className="text-slate-400 hover:text-white text-sm cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Tipo de Objeción</label>
                      <select
                        value={glosaModalType}
                        onChange={(e) => setGlosaModalType(e.target.value as 'parcial' | 'total')}
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      >
                        <option value="parcial">Glosa Parcial (descuenta valor objetado)</option>
                        <option value="total">Devolución Total a Borrador</option>
                      </select>
                    </div>
                    {glosaModalType === 'parcial' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold text-slate-300 mb-1">Valor Glosado (COP)</label>
                          <input
                            type="number"
                            min={0}
                            value={glosaModalAmount || ''}
                            placeholder="0"
                            onChange={(e) => setGlosaModalAmount(Math.max(0, Number(e.target.value) || 0))}
                            className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                          />
                          <span className="block text-[11px] text-amber-400 mt-1">{formatCOP(glosaModalAmount)}</span>
                          {(() => {
                            const g = Number(glosaTargetActa?.grossAmount || 0);
                            const n = Number(glosaTargetActa?.netToBill ?? glosaTargetActa?.netAmount ?? 0);
                            const ratio = g > 0 ? Math.max(0, (g - glosaModalAmount) / g) : 0;
                            return (
                              <span className="block text-[10px] text-emerald-400 mt-1">
                                Nuevo Bruto Aprobado: {formatCOP(Math.max(0, g - glosaModalAmount))} | Neto a Facturar ajustado: {formatCOP(Math.round(n * ratio))}
                              </span>
                            );
                          })()}
                        </div>
                        <div>
                          <label className="block font-bold text-slate-300 mb-1">Fecha Límite Subsanación</label>
                          <input
                            type="date"
                            value={glosaModalDueDate}
                            onChange={(e) => setGlosaModalDueDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                          />
                        </div>
                      </div>
                    )}
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Motivo / Observación de Interventoría *</label>
                      <textarea
                        rows={3}
                        value={glosaModalNote}
                        onChange={(e) => setGlosaModalNote(e.target.value)}
                        placeholder="Describe el motivo de la glosa o los ítems objetados..."
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Soporte de Glosa (opcional)</label>
                      <div className="flex items-center gap-2">
                        <label className="px-3 py-1.5 rounded-xl border border-slate-600 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer hover:bg-slate-800">
                          <Upload size={13} />
                          <span>{isUploadingGlosaPdf ? 'Subiendo...' : glosaModalSupportUrl ? 'Soporte Adjuntado' : 'Adjuntar PDF / Imagen'}</span>
                          <input
                            type="file"
                            accept="application/pdf,image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setIsUploadingGlosaPdf(true);
                              try {
                                const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, file);
                                setGlosaModalSupportUrl(res.urlArchivo);
                                notify('info', 'Soporte cargado', 'Soporte de glosa adjuntado.');
                              } catch (err: any) {
                                notify('urgent', 'Error al subir soporte', err?.message || 'No se pudo subir el archivo.');
                              } finally {
                                setIsUploadingGlosaPdf(false);
                              }
                            }}
                          />
                        </label>
                        {glosaModalSupportUrl && (
                          <a href={glosaModalSupportUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline">
                            Ver Soporte
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setGlosaTargetActa(null)}
                      className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!glosaModalNote.trim()) {
                          notify('urgent', 'Motivo requerido', 'Ingresa el motivo de la glosa o devolución.');
                          return;
                        }
                        const origGross = Number(glosaTargetActa.grossAmount || 0);
                        if (glosaModalType === 'parcial' && (glosaModalAmount <= 0 || glosaModalAmount >= origGross)) {
                          notify('urgent', 'Valor glosado inválido', 'El valor glosado debe ser mayor a 0 y menor al Valor Bruto del acta.');
                          return;
                        }
                        const finalAmount = glosaModalType === 'parcial' ? glosaModalAmount : 0;
                        const nowIso = new Date().toISOString();
                        const userLbl = currentUser?.name || 'Sistema';
                        const updated = actas.map((item: any) => {
                          if (item.id !== glosaTargetActa.id) return item;
                          const approvedRatio = glosaModalType === 'parcial' && origGross > 0 ? (origGross - finalAmount) / origGross : 1;
                          const newGross = glosaModalType === 'parcial' ? Math.round(origGross - finalAmount) : origGross;
                          const newAmort = glosaModalType === 'parcial' ? Math.round(Number(item.advanceAmortization || 0) * approvedRatio) : Number(item.advanceAmortization || 0);
                          const newRet = glosaModalType === 'parcial' ? Math.round(Number(item.retentionAmount || 0) * approvedRatio) : Number(item.retentionAmount || 0);
                          const newIva = glosaModalType === 'parcial' ? Math.round(Number(item.ivaAmount || 0) * approvedRatio) : Number(item.ivaAmount || 0);
                          const newNet = Math.max(0, newGross - newAmort - newRet - Number(item.stampDuty || 0) + newIva);
                          return {
                            ...item,
                            status: 'borrador',
                            grossAmount: newGross,
                            advanceAmortization: newAmort,
                            retentionAmount: newRet,
                            ivaAmount: newIva,
                            netToBill: newNet,
                            glosaType: glosaModalType,
                            glosaAmount: finalAmount,
                            glosaNote: glosaModalNote.trim(),
                            glosaDueDate: glosaModalDueDate || '',
                            glosaSupportUrl: glosaModalSupportUrl || '',
                            glosaHistory: [
                              ...(item.glosaHistory || []),
                              {
                                type: glosaModalType,
                                amount: finalAmount,
                                note: glosaModalNote.trim(),
                                dueDate: glosaModalDueDate || '',
                                attachmentUrl: glosaModalSupportUrl || '',
                                user: userLbl,
                                at: nowIso,
                              },
                            ],
                            auditLog: [
                              ...(item.auditLog || []),
                              {
                                status: 'borrador',
                                user: userLbl,
                                at: nowIso,
                                note: `Glosa (${glosaModalType}): ${glosaModalNote.trim()}`,
                              },
                            ],
                          };
                        });
                        await updateProject(project.id, { progressCertificates: updated as any });
                        notify('info', 'Acta glosada', `${glosaTargetActa.number || 'Acta'} devuelta a borrador.`);
                        setGlosaTargetActa(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirmar Glosa
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal de Registro de Recaudo Bancario */}
            {recaudoTargetActa && (
              <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col text-white shadow-2xl">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h3 className="text-sm font-bold">
                      Registro de Recaudo Bancario — {recaudoTargetActa.number || recaudoTargetActa.id}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setRecaudoTargetActa(null)}
                      className="text-slate-400 hover:text-white text-sm cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">Fecha Real de Pago</label>
                        <input
                          type="date"
                          value={recaudoDate}
                          onChange={(e) => setRecaudoDate(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">Cuenta Bancaria *</label>
                        <CreatableSelect
                          value={recaudoBank}
                          onChange={async (val) => {
                            const cleanVal = String(val || '').trim();
                            setRecaudoBank(cleanVal);
                            if (cleanVal && !bankAccounts.some((b) => b.toLowerCase() === cleanVal.toLowerCase())) {
                              const nextAccounts = [...bankAccounts, cleanVal];
                              setBankAccounts(nextAccounts);
                              try {
                                const db = getFirebaseDb();
                                if (db) {
                                  await setDoc(
                                    doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias'),
                                    { cuentas: nextAccounts, updatedAt: new Date().toISOString() },
                                    { merge: true }
                                  );
                                }
                              } catch (err) {
                                console.error('Error guardando cuenta bancaria:', err);
                              }
                            }
                          }}
                          options={bankAccounts.map((b) => ({ value: b, label: b }))}
                          placeholder="Seleccionar cuenta bancaria..."
                        />
                      </div>
                    </div>
                    {(() => {
                      const icaRate = Number((project as any).icaRatePerMil || 6.9);
                      const taxProf = String((project as any).clientTaxProfile || 'Régimen Común');
                      const rivaApplies = taxProf === 'Gran Contribuyente' || taxProf === 'Entidad Estatal';
                      const recalcSuggested = () => {
                        const expected = Math.max(0, Number(recaudoTargetActa.netToBill ?? recaudoTargetActa.netAmount ?? 0) - Number(recaudoTargetActa.glosaAmount || 0));
                        const prevPaid = (recaudoTargetActa.paymentHistory || []).reduce((s: number, p: any) => s + Number(p.grossApplied || 0), 0);
                        const pend = Math.max(0, expected - prevPaid);
                        const g = Number(recaudoTargetActa.grossAmount || 0);
                        const iva = Number(recaudoTargetActa.ivaAmount || 0);
                        const rf = Math.round(g * 0.02);
                        const rica = Math.round(g * (icaRate / 1000));
                        const riva = rivaApplies ? Math.round(iva * 0.15) : 0;
                        setRecaudoRetefuente(rf);
                        setRecaudoReteica(rica);
                        setRecaudoReteiva(riva);
                        setRetentionsEditedManually(false);
                        setRecaudoReceived(Math.max(0, pend - rf - rica - riva - recaudoBankFees));
                      };
                      return (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                              Retenciones Practicadas (ReteFuente, ReteICA, ReteIVA)
                            </span>
                            <button
                              type="button"
                              onClick={recalcSuggested}
                              className="text-[11px] font-semibold text-sky-400 hover:text-sky-300 underline cursor-pointer"
                            >
                              Recalcular sugeridas
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Recibido Banco (COP)</label>
                              <input
                                type="number"
                                min={0}
                                value={recaudoReceived || ''}
                                placeholder="0"
                                onChange={(e) => setRecaudoReceived(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                              />
                              <span className="block text-[11px] text-emerald-400 mt-1">{formatCOP(recaudoReceived)}</span>
                            </div>
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">ReteFuente (2%)</label>
                              <input
                                type="number"
                                min={0}
                                value={recaudoRetefuente || ''}
                                placeholder="0"
                                onChange={(e) => {
                                  setRetentionsEditedManually(true);
                                  setRecaudoRetefuente(Math.max(0, Number(e.target.value) || 0));
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                              />
                              <span className="block text-[11px] text-amber-400 mt-1">{formatCOP(recaudoRetefuente)}</span>
                            </div>
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">ReteICA ({icaRate}‰)</label>
                              <input
                                type="number"
                                min={0}
                                value={recaudoReteica || ''}
                                placeholder="0"
                                onChange={(e) => {
                                  setRetentionsEditedManually(true);
                                  setRecaudoReteica(Math.max(0, Number(e.target.value) || 0));
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                              />
                              <span className="block text-[11px] text-amber-400 mt-1">{formatCOP(recaudoReteica)}</span>
                            </div>
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">
                                ReteIVA ({rivaApplies ? '15%' : '0%'})
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={recaudoReteiva || ''}
                                placeholder="0"
                                onChange={(e) => {
                                  setRetentionsEditedManually(true);
                                  setRecaudoReteiva(Math.max(0, Number(e.target.value) || 0));
                                }}
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                              />
                              <span className="block text-[11px] text-amber-400 mt-1">{formatCOP(recaudoReteiva)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Referencia / Comprobante *</label>
                        <input
                          type="text"
                          value={recaudoReference}
                          onChange={(e) => setRecaudoReference(e.target.value)}
                          placeholder="Ej. TRF-984512"
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Otros Gastos Bancarios</label>
                        <input
                          type="number"
                          min={0}
                          value={recaudoBankFees || ''}
                          placeholder="0"
                          onChange={(e) => setRecaudoBankFees(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                        />
                        <span className="block text-[11px] text-slate-400 mt-1">{formatCOP(recaudoBankFees)}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Soporte de Recaudo (PDF / Imagen)</label>
                      <div className="flex items-center gap-3">
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          disabled={isUploadingRecaudoSupport}
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setIsUploadingRecaudoSupport(true);
                            try {
                              const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, file);
                              setRecaudoSupportUrl(res.urlArchivo);
                              notify('info', 'Soporte cargado', 'El comprobante se subió a Firebase Storage.');
                            } catch (err: any) {
                              notify('urgent', 'Error al subir soporte', err?.message || 'No se pudo subir el archivo.');
                            } finally {
                              setIsUploadingRecaudoSupport(false);
                            }
                          }}
                          className="text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-sky-400 hover:file:bg-slate-700 cursor-pointer"
                        />
                        {isUploadingRecaudoSupport && <span className="text-[11px] text-amber-400">Subiendo...</span>}
                        {recaudoSupportUrl && (
                          <a
                            href={recaudoSupportUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-emerald-400 underline font-semibold"
                          >
                            Ver soporte adjunto ↗
                          </a>
                        )}
                      </div>
                    </div>
                    {(() => {
                      const expected = Math.max(0, Number(recaudoTargetActa.netToBill ?? recaudoTargetActa.netAmount ?? 0) - Number(recaudoTargetActa.glosaAmount || 0));
                      const prevPaid = (recaudoTargetActa.paymentHistory || []).reduce((s: number, p: any) => s + Number(p.grossApplied || 0), 0);
                      const pending = Math.max(0, expected - prevPaid);
                      const totalRet = recaudoRetefuente + recaudoReteica + recaudoReteiva;
                      const grossApplied = recaudoReceived + totalRet + recaudoBankFees;
                      const diff = pending - grossApplied;
                      return (
                        <div className={`p-3 rounded-xl border text-[11px] font-semibold ${diff === 0 ? 'bg-emerald-950/40 border-emerald-700 text-emerald-300' : 'bg-amber-950/40 border-amber-700 text-amber-300'}`}>
                          Saldo Pendiente: {formatCOP(pending)} · Aplicado (Bancos + Ret: {formatCOP(totalRet)} + Gastos): {formatCOP(grossApplied)} · Restante: {formatCOP(Math.max(0, diff))}
                        </div>
                      );
                    })()}
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setRecaudoTargetActa(null)}
                      className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!recaudoBank.trim()) {
                          notify(
                            'urgent',
                            'Cuenta bancaria requerida',
                            'Selecciona o crea la cuenta bancaria destino antes de confirmar el recaudo.'
                          );
                          return;
                        }
                        if (!recaudoReference.trim()) {
                          notify(
                            'urgent',
                            'Comprobante requerido',
                            'Ingresa la referencia o número de transacción bancaria antes de confirmar el recaudo.'
                          );
                          return;
                        }
                        const nowIso = new Date().toISOString();
                        const totalRetentions = recaudoRetefuente + recaudoReteica + recaudoReteiva;
                        const grossApplied = recaudoReceived + totalRetentions + recaudoBankFees;
                        if (totalRetentions + recaudoBankFees > grossApplied || recaudoReceived < 0) {
                          notify(
                            'urgent',
                            'Deducciones excesivas',
                            'Las retenciones y gastos bancarios no pueden superar el Monto Bruto Aplicado.'
                          );
                          return;
                        }
                        const expected = Math.max(
                          0,
                          Number(recaudoTargetActa.netToBill ?? recaudoTargetActa.netAmount ?? 0) -
                            Number(recaudoTargetActa.glosaAmount || 0)
                        );
                        const previousPaid = (recaudoTargetActa.paymentHistory || []).reduce(
                          (acc: number, p: any) => acc + Number(p.grossApplied || 0),
                          0
                        );
                        const pendingBalance = Math.max(0, expected - previousPaid);
                        const excessAmount = Math.max(0, grossApplied - pendingBalance);
                        const totalPaidNow = previousPaid + grossApplied;
                        const isFullyPaid = totalPaidNow >= expected;
                        const nextStatus = isFullyPaid ? 'recaudada' : 'facturada';
                        const receiptNumber = `RC-${String(Date.now()).slice(-4)}`;

                        const newPayment = {
                          receiptNumber,
                          reference: recaudoReference.trim(),
                          date: recaudoDate,
                          bank: recaudoBank,
                          received: recaudoReceived,
                          retentions: totalRetentions,
                          reteFuente: recaudoRetefuente,
                          reteIca: recaudoReteica,
                          reteIva: recaudoReteiva,
                          bankFees: recaudoBankFees,
                          grossApplied,
                          supportUrl: recaudoSupportUrl || undefined,
                        };

                        const taxCertificatesPending = {
                          clientName: project.clientName || '',
                          clientNit: (project as any).clientNit || '',
                          invoiceNumber: recaudoTargetActa.dianInvoiceNumber || '',
                          receiptNumber,
                          reteFuente: recaudoRetefuente,
                          reteIca: recaudoReteica,
                          reteIva: recaudoReteiva,
                          paidAt: recaudoDate,
                        };

                        const updated = actas.map((item: any) =>
                          item.id === recaudoTargetActa.id
                            ? {
                                ...item,
                                status: nextStatus,
                                paidAmount: totalPaidNow,
                                paymentDate: recaudoDate,
                                paymentBank: recaudoBank,
                                receivedAmount: recaudoReceived,
                                practicedRetentions: totalRetentions,
                                bankFees: recaudoBankFees,
                                taxCertificatesPending,
                                ...(excessAmount > 0 ? { overpaymentCredit: excessAmount } : {}),
                                paymentHistory: [...(item.paymentHistory || []), newPayment],
                                recaudoInfo: {
                                  receiptNumber,
                                  bankAccount: recaudoBank,
                                  paidAt: recaudoDate,
                                  reference: recaudoReference.trim(),
                                  received: recaudoReceived,
                                  retentions: totalRetentions,
                                  bankFees: recaudoBankFees,
                                  supportUrl: recaudoSupportUrl || undefined,
                                },
                                recaudoAccountingEntry: {
                                  debit: [
                                    { account: '111005', name: `Bancos (${recaudoBank})`, amount: recaudoReceived },
                                    { account: '135515/135518/135517', name: 'Retenciones Practicadas', amount: totalRetentions },
                                    ...(recaudoBankFees > 0
                                      ? [{ account: '530505', name: 'Gastos Bancarios / Descuentos', amount: recaudoBankFees }]
                                      : []),
                                  ],
                                  credit: [
                                    { account: '130505', name: 'Clientes Nacionales', amount: grossApplied },
                                  ],
                                },
                                auditLog: [
                                  ...(item.auditLog || []),
                                  {
                                    status: nextStatus,
                                    user: currentUser?.name || 'Sistema',
                                    at: nowIso,
                                    note: `${isFullyPaid ? 'Recaudo total' : 'Abono parcial'} ${receiptNumber} (${recaudoBank} • ${recaudoReference.trim()}): ${formatCOP(recaudoReceived)} (+ Ret: ${formatCOP(totalRetentions)}, Gastos: ${formatCOP(recaudoBankFees)})`,
                                  },
                                ],
                              }
                            : item
                        );
                        const nextBillingItems = isFullyPaid
                          ? (project.billingItems || []).map((b: any) =>
                              b.id === recaudoTargetActa.id
                                ? { ...b, status: 'paid', paymentDate: recaudoDate, paidAmount: totalPaidNow }
                                : b
                            )
                          : project.billingItems;
                        const cleanPayload = JSON.parse(
                          JSON.stringify({
                            progressCertificates: updated,
                            ...(isFullyPaid ? { billingItems: nextBillingItems } : {}),
                          })
                        );
                        try {
                          await updateProject(project.id, cleanPayload);
                          try {
                            const db = getFirebaseDb();
                            if (db && recaudoReceived > 0) {
                              const refDoc = doc(db, COLECCIONES_V3.configuracionErp, 'cuentas_bancarias');
                              const snap = await getDoc(refDoc);
                              if (snap.exists()) {
                                const data = snap.data() as any;
                                const cuentas = Array.isArray(data?.cuentas) ? data.cuentas : [];
                                const nextCuentas = cuentas.map((c: any) => {
                                  const match =
                                    typeof c === 'string'
                                      ? c === recaudoBank
                                      : `${c.banco || 'Banco'} - ${c.tipoCuenta || 'Cta.'}${c.numeroCuenta ? ` ***${String(c.numeroCuenta).slice(-4)}` : ''} (${c.moneda || 'COP'})` === recaudoBank ||
                                        c.banco === recaudoBank;
                                  if (!match || typeof c !== 'object') return c;
                                  const prevBal = Number(c.saldoLibros || 0);
                                  const newBal = prevBal + recaudoReceived;
                                  const newMov = {
                                    id: `MOV-${Date.now()}`,
                                    fecha: recaudoDate,
                                    tipo: 'Recaudo Acta',
                                    concepto: `Recaudo ${recaudoTargetActa.number || 'Acta'} (${recaudoTargetActa.dianInvoiceNumber || receiptNumber})`,
                                    referencia: recaudoReference.trim(),
                                    debito: recaudoReceived,
                                    credito: 0,
                                    saldo: newBal,
                                    supportUrl: recaudoSupportUrl || '',
                                    clientName: project.clientName || '',
                                    projectCode: project.code || '',
                                    retentionsSummary: {
                                      reteFuente: recaudoRetefuente,
                                      reteIca: recaudoReteica,
                                      reteIva: recaudoReteiva,
                                    },
                                  };
                                  return {
                                    ...c,
                                    saldoLibros: newBal,
                                    movimientos: [newMov, ...(Array.isArray(c.movimientos) ? c.movimientos : [])],
                                  };
                                });
                                await setDoc(refDoc, JSON.parse(JSON.stringify({ cuentas: nextCuentas, updatedAt: new Date().toISOString() })), { merge: true });
                              }
                            }
                          } catch (bankErr) {
                            console.error('Error actualizando saldo bancario:', bankErr);
                          }
                          notify(
                            'info',
                            isFullyPaid ? 'Recaudo registrado' : 'Abono parcial registrado',
                            `${recaudoTargetActa.number || 'Acta'}: ${formatCOP(grossApplied)} aplicados.${excessAmount > 0 ? ` Saldo a favor (2805): ${formatCOP(excessAmount)}.` : ''}`
                          );
                          setRecaudoTargetActa(null);
                        } catch (err: any) {
                          notify(
                            'urgent',
                            'Error al guardar recaudo',
                            err?.message || 'No se pudo guardar el recaudo en Firestore.'
                          );
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirmar Recaudo
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal de Nota Crédito DIAN */}
            {creditNoteModalAct && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-white">
                        Nota Crédito DIAN — {creditNoteModalAct.number || creditNoteModalAct.id}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Factura afectada: {creditNoteModalAct.dianInvoiceNumber || 'Sin número'} · Neto: {formatCOP(Number(creditNoteModalAct.netToBill ?? creditNoteModalAct.netAmount ?? 0))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCreditNoteModalAct(null)}
                      className="text-slate-400 hover:text-white cursor-pointer px-2 py-1"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="p-5 space-y-3 overflow-y-auto flex-1 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Fecha Inicio Periodo</label>
                        <input
                          type="date"
                          value={subCutPeriodStart}
                          onChange={(e) => setSubCutPeriodStart(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Fecha Fin Periodo</label>
                        <input
                          type="date"
                          value={subCutPeriodEnd}
                          onChange={(e) => setSubCutPeriodEnd(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">Consecutivo Nota Crédito *</label>
                        <input
                          type="text"
                          value={ncNumber}
                          onChange={(e) => setNcNumber(e.target.value)}
                          placeholder="Ej. NC-001"
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">CUFE / CUDE (Opcional)</label>
                        <input
                          type="text"
                          value={ncCufe}
                          onChange={(e) => setNcCufe(e.target.value)}
                          placeholder="Código CUFE DIAN"
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">Tipo de Nota Crédito *</label>
                        {(() => {
                          const paidSoFar = (creditNoteModalAct.paymentHistory || []).reduce((s: number, p: any) => s + Number(p.grossApplied || 0), 0);
                          return (
                            <>
                              <select
                                value={ncType}
                                onChange={(e) => setNcType(e.target.value as 'total' | 'parcial')}
                                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                              >
                                <option value="total" disabled={paidSoFar > 0}>
                                  Anulación Total {paidSoFar > 0 ? '(Bloqueada: tiene abonos)' : ''}
                                </option>
                                <option value="parcial">Ajuste Parcial</option>
                              </select>
                              {paidSoFar > 0 && (
                                <span className="block text-[10px] text-amber-400 mt-1">
                                  Tiene abonos parciales ({formatCOP(paidSoFar)}); solo aplica Ajuste Parcial.
                                </span>
                              )}
                            </>
                          );
                        })()}
                      </div>
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">Concepto Oficial DIAN *</label>
                        <select
                          value={ncDianConcept}
                          onChange={(e) => setNcDianConcept(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                        >
                          <option value="Anulación de factura electrónica">Anulación de factura electrónica</option>
                          <option value="Devolución parcial de bienes/servicios">Devolución parcial de bienes/servicios</option>
                          <option value="Rebaja o descuento parcial">Rebaja o descuento parcial</option>
                          <option value="Ajuste de precio">Ajuste de precio</option>
                        </select>
                      </div>
                    </div>
                    {ncType === 'parcial' && (
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">Valor Ajuste Parcial (COP) *</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={ncAmount || ''}
                          placeholder="0"
                          onChange={(e) => setNcAmount(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                        />
                        <span className="block text-[11px] text-amber-400 mt-1 text-right">{formatCOP(ncAmount)}</span>
                        <span className="block text-[11px] text-emerald-400 mt-1 font-semibold">
                          Nuevo saldo de factura: {formatCOP(Math.max(0, Number(creditNoteModalAct.netToBill ?? creditNoteModalAct.netAmount ?? 0) - Number(ncAmount || 0)))}
                        </span>
                      </div>
                    )}
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Observación / Justificación</label>
                      <textarea
                        rows={3}
                        value={ncObservation}
                        onChange={(e) => setNcObservation(e.target.value)}
                        placeholder="Detalle del motivo fiscal o técnico..."
                        className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                      />
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCreditNoteModalAct(null)}
                      className="px-4 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const cleanNc = ncNumber.trim();
                        if (!cleanNc || !ncDianConcept.trim()) {
                          notify('urgent', 'Campos obligatorios', 'Ingresa el Consecutivo de Nota Crédito y el Concepto DIAN.');
                          return;
                        }
                        const currentNet = Number(creditNoteModalAct.netToBill ?? creditNoteModalAct.netAmount ?? 0);
                        const paidSoFar = (creditNoteModalAct.paymentHistory || []).reduce((s: number, p: any) => s + Number(p.grossApplied || 0), 0);
                        const pendingBal = Math.max(0, currentNet - paidSoFar);
                        if (ncType === 'total' && paidSoFar > 0) {
                          notify('urgent', 'Anulación bloqueada', 'La factura ya tiene abonos registrados; usa Ajuste Parcial.');
                          return;
                        }
                        if (ncType === 'parcial' && (ncAmount <= 0 || ncAmount > pendingBal)) {
                          notify('urgent', 'Valor inválido', `El ajuste parcial debe ser mayor a $0 y hasta ${formatCOP(pendingBal)}.`);
                          return;
                        }
                        const nowIso = new Date().toISOString();
                        const prevInv = creditNoteModalAct.dianInvoiceNumber || '';
                        const ratio = currentNet > 0 ? (ncType === 'total' ? 1 : ncAmount / currentNet) : 0;
                        const icaRate = Number((project as any).icaRatePerMil || 6.9);
                        const taxProf = String((project as any).clientTaxProfile || 'Régimen Común');
                        const rivaApplies = taxProf === 'Gran Contribuyente' || taxProf === 'Entidad Estatal';
                        const baseGross = Number(creditNoteModalAct.grossAmount || 0);
                        const baseIva = Number(creditNoteModalAct.ivaAmount || 0);
                        const ncRecord = {
                          number: cleanNc,
                          cufe: ncCufe.trim() || undefined,
                          type: ncType,
                          amount: ncType === 'total' ? currentNet : ncAmount,
                          dianConcept: ncDianConcept,
                          observation: ncObservation.trim() || undefined,
                          invoiceNumber: prevInv,
                          retentionsReversed: {
                            reteFuente: Math.round(baseGross * 0.02 * ratio),
                            reteIca: Math.round(baseGross * (icaRate / 1000) * ratio),
                            reteIva: rivaApplies ? Math.round(baseIva * 0.15 * ratio) : 0,
                          },
                          user: currentUser?.name || 'Sistema',
                          at: nowIso,
                        };
                        const updated = actas.map((item: any) => {
                          if (item.id !== creditNoteModalAct.id) return item;
                          const prevNotes = Array.isArray(item.creditNotes) ? item.creditNotes : [];
                          if (ncType === 'total') {
                            return {
                              ...item,
                              status: 'aprobada',
                              dianInvoiceNumber: '',
                              creditNotes: [...prevNotes, ncRecord],
                              auditLog: [
                                ...(item.auditLog || []),
                                {
                                  status: 'aprobada',
                                  user: currentUser?.name || 'Sistema',
                                  at: nowIso,
                                  note: `Nota Crédito Total ${cleanNc} (${ncDianConcept}) sobre factura ${prevInv}`,
                                },
                              ],
                            };
                          }
                          const nextNet = Math.max(0, currentNet - ncAmount);
                          return {
                            ...item,
                            netToBill: nextNet,
                            creditNotes: [...prevNotes, ncRecord],
                            auditLog: [
                              ...(item.auditLog || []),
                              {
                                status: 'facturada',
                                user: currentUser?.name || 'Sistema',
                                at: nowIso,
                                note: `Nota Crédito Parcial ${cleanNc} (-${formatCOP(ncAmount)} · ${ncDianConcept}) sobre factura ${prevInv}`,
                              },
                            ],
                          };
                        });
                        const nextBillingItems = (project.billingItems || []).map((b: any) => {
                          if (b.id !== creditNoteModalAct.id) return b;
                          if (ncType === 'total') return { ...b, status: 'credit_note' };
                          return { ...b, subtotal: Math.max(0, Number(b.subtotal || 0) - ncAmount) };
                        });
                        try {
                          await updateProject(
                            project.id,
                            JSON.parse(
                              JSON.stringify({
                                progressCertificates: updated,
                                billingItems: nextBillingItems,
                              })
                            )
                          );
                          notify(
                            'info',
                            'Nota Crédito DIAN emitida',
                            ncType === 'total'
                              ? `${cleanNc}: factura ${prevInv} anulada y acta devuelta a aprobada.`
                              : `${cleanNc}: descuento de ${formatCOP(ncAmount)} aplicado a Cartera.`
                          );
                          setCreditNoteModalAct(null);
                        } catch (err: any) {
                          notify('urgent', 'Error al emitir Nota Crédito', err?.message || 'No se pudo guardar en Firestore.');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirmar Nota Crédito
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Modal de Bitácora de Auditoría */}
            {auditModalAct && (
              <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col text-white shadow-2xl">
                  <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
                    <h3 className="text-sm font-bold">
                      Bitácora de Auditoría — {auditModalAct.number || auditModalAct.id}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setAuditModalAct(null)}
                      className="text-slate-400 hover:text-white text-sm cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                    {(auditModalAct.paymentDate || auditModalAct.recaudoInfo) && (
                      <div className="p-3 rounded-xl bg-violet-950/40 border border-violet-700/60 space-y-1">
                        <div className="font-bold text-violet-300">Resumen de Recaudo Bancario</div>
                        <div className="text-slate-200">
                          Fecha: {auditModalAct.paymentDate || auditModalAct.recaudoInfo?.date || '—'} · Banco: {auditModalAct.paymentBank || auditModalAct.recaudoInfo?.bank || '—'}
                        </div>
                        <div className="text-slate-200">
                          Recibido: <strong>{formatCOP(Number(auditModalAct.receivedAmount ?? auditModalAct.recaudoInfo?.received ?? 0))}</strong> · Retenciones: <strong>{formatCOP(Number(auditModalAct.practicedRetentions ?? auditModalAct.recaudoInfo?.retentions ?? 0))}</strong>
                        </div>
                        {auditModalAct.recaudoInfo?.receiptNumber && (
                          <button
                            type="button"
                            onClick={() => {
                              const rc = auditModalAct.recaudoInfo.receiptNumber;
                              const w = window.open('', '_blank', 'width=800,height=650');
                              if (!w) return;
                              const rec = Number(auditModalAct.receivedAmount ?? auditModalAct.recaudoInfo?.received ?? 0);
                              const ret = Number(auditModalAct.practicedRetentions ?? auditModalAct.recaudoInfo?.retentions ?? 0);
                              const fees = Number(auditModalAct.bankFees ?? auditModalAct.recaudoInfo?.bankFees ?? 0);
                              w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Recibo de Caja ${rc}</title>
                                <style>@page{size:letter;margin:0}body{font-family:Arial,sans-serif;padding:12mm;color:#0f172a;background:#fff;font-size:11px}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}th{background:#0B1E38;color:#fff}.r{text-align:right}</style>
                                </head><body>
                                <h2>RECIBO DE CAJA ${rc} — ${INTECKNO_COMPANY_INFO.legalName}</h2>
                                <p><strong>NIT:</strong> ${INTECKNO_COMPANY_INFO.nit} | <strong>Proyecto:</strong> ${project.code} — ${project.name}</p>
                                <p><strong>Cliente:</strong> ${project.clientName || '—'} | <strong>Factura DIAN:</strong> ${auditModalAct.dianInvoiceNumber || '—'} | <strong>Fecha Pago:</strong> ${auditModalAct.recaudoInfo.paidAt || '—'}</p>
                                <table>
                                  <tr><th>Cuenta PUC</th><th>Concepto</th><th class="r">Débito</th><th class="r">Crédito</th></tr>
                                  <tr><td>111005</td><td>Bancos (${auditModalAct.recaudoInfo.bankAccount || '—'})</td><td class="r">${formatCOP(rec)}</td><td class="r">—</td></tr>
                                  <tr><td>135515/135518/135517</td><td>Retenciones Practicadas</td><td class="r">${formatCOP(ret)}</td><td class="r">—</td></tr>
                                  ${fees > 0 ? `<tr><td>530505</td><td>Gastos Bancarios / Descuentos</td><td class="r">${formatCOP(fees)}</td><td class="r">—</td></tr>` : ''}
                                  <tr><td>130505</td><td>Clientes Nacionales</td><td class="r">—</td><td class="r">${formatCOP(rec + ret + fees)}</td></tr>
                                </table>
                                <script>window.onload=function(){setTimeout(function(){window.print();},200);};</script>
                                </body></html>`);
                              w.document.close();
                            }}
                            className="mt-2 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Imprimir Recibo de Caja ({auditModalAct.recaudoInfo.receiptNumber})
                          </button>
                        )}
                      </div>
                    )}
                      {Array.isArray(auditModalAct.creditNotes) && auditModalAct.creditNotes.length > 0 && (() => {
                        const lastNc = auditModalAct.creditNotes[auditModalAct.creditNotes.length - 1];
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              const w = window.open('', '_blank', 'width=820,height=640');
                              if (!w) return;
                              w.document.write(`<!doctype html><html><head><title>Nota Crédito ${lastNc.number}</title><style>@page{size:letter;margin:0}body{font-family:Arial,sans-serif;padding:14mm;color:#0f172a;font-size:12px}h2{margin:0 0 8px;color:#0B1E38}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}th{background:#0B1E38;color:#fff}.r{text-align:right}</style></head><body><h2>NOTA CRÉDITO DIAN — ${lastNc.number}</h2><p><strong>Proyecto:</strong> ${project.code} — ${project.name}</p><p><strong>Cliente:</strong> ${project.clientName || 'N/A'}</p><p><strong>Factura Afectada:</strong> ${lastNc.invoiceNumber || 'N/A'} | <strong>Tipo:</strong> ${lastNc.type === 'total' ? 'Anulación Total' : 'Ajuste Parcial'}</p><p><strong>Concepto DIAN:</strong> ${lastNc.dianConcept}</p>${lastNc.cufe ? `<p><strong>CUFE:</strong> ${lastNc.cufe}</p>` : ''}<table><thead><tr><th>Concepto</th><th class="r">Valor (COP)</th></tr></thead><tbody><tr><td>Valor Nota Crédito</td><td class="r">${formatCOP(lastNc.amount || 0)}</td></tr><tr><td>ReteFuente Reversada</td><td class="r">${formatCOP(lastNc.retentionsReversed?.reteFuente || 0)}</td></tr><tr><td>ReteICA Reversada</td><td class="r">${formatCOP(lastNc.retentionsReversed?.reteIca || 0)}</td></tr><tr><td>ReteIVA Reversada</td><td class="r">${formatCOP(lastNc.retentionsReversed?.reteIva || 0)}</td></tr></tbody></table><p style="margin-top:16px"><strong>Emitida por:</strong> ${lastNc.user || 'Sistema'} · ${new Date(lastNc.at).toLocaleString('es-CO')}</p></body></html>`);
                              w.document.close();
                              w.focus();
                              w.print();
                            }}
                            className="mt-2 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Imprimir Nota Crédito ({lastNc.number})
                          </button>
                        );
                      })()}
                    {(!auditModalAct.auditLog || auditModalAct.auditLog.length === 0) ? (
                      <div className="py-6 text-center text-slate-400 italic">
                        Sin eventos de auditoría registrados aún.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {(auditModalAct.auditLog as Array<{ status: string; user: string; at: string; note?: string }>).map((ev, idx) => (
                          <div key={idx} className="p-3 rounded-xl bg-slate-800/70 border border-slate-700/60 flex flex-col gap-1">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-sky-300 uppercase">{ev.status}</span>
                              <span className="font-mono text-slate-400">{ev.at ? ev.at.slice(0, 16).replace('T', ' ') : '—'}</span>
                            </div>
                            <div className="text-slate-200">{ev.note || 'Cambio de estado'}</div>
                            <div className="text-[10px] text-slate-400">Usuario: {ev.user || 'Sistema'}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setAuditModalAct(null)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                    >
                      Cerrar
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {subTab === 'subcontratistas' && (() => {
        const supplierOptions = (partners || [])
          .filter((p: any) => {
            const t = String(p.type || p.tipo || p.role || '').toLowerCase();
            return t === 'supplier' || t === 'proveedor' || p.isSupplier || p.esProveedor;
          })
          .map((p: any) => ({
            value: p.name || p.razonSocial || p.nombre || '',
            label: `${p.name || p.razonSocial || p.nombre || ''}${p.nit || p.taxId ? ` (${p.nit || p.taxId})` : ''}`,
            raw: p,
          }))
          .filter((o: any) => o.value);

        const contratoVigenteCliente =
          Number(project.contractAmount || (project as any).contractValueCOP || (project as any).budget || project.budgetPV || 0) +
          ((project as any).changeOrders || [])
            .filter((co: any) => ['aprobado', 'approved', 'vigente'].includes(String(co.status || '').toLowerCase()))
            .reduce((acc: number, co: any) => acc + Number(co.amount || co.valueCOP || 0), 0);
        const cobradoCliente = (project.progressCertificates || [])
          .filter((c: any) => c.status !== 'borrador')
          .reduce((acc: number, c: any) => acc + Number(c.grossAmount || 0), 0);
        const pctCobradoCliente = contratoVigenteCliente > 0 ? Math.round((cobradoCliente / contratoVigenteCliente) * 100) : 0;

        return (
          <div className="space-y-4 text-xs">
            {(() => {
              const subs = project.subcontractors || [];
              const pilaAlerts = subs.filter((s: any) => s.status !== 'liquidado' && (!s.pilaValidUntil || s.pilaValidUntil < todayStr) && !s.pilaUrl);
              const otrosiAlerts = subs.filter((s: any) => Number(s.contractAmount || 0) > 0 && Number(s.addendumsAmount || 0) / Number(s.contractAmount) > 0.2);
              if (pilaAlerts.length === 0 && otrosiAlerts.length === 0) return null;
              return (
                <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-600/50 text-amber-200 flex flex-wrap gap-3 items-center text-[11px] font-semibold">
                  {pilaAlerts.length > 0 && (
                    <span>⚠ Alerta PILA: {pilaAlerts.length} subcontratista(s) sin planilla vigente (cortes bloqueados).</span>
                  )}
                  {otrosiAlerts.length > 0 && (
                    <span className="text-rose-300">⚠ Alerta Gerencia: {otrosiAlerts.length} subcontratista(s) con Otrosíes &gt; 20% del contrato inicial.</span>
                  )}
                </div>
              );
            })()}
            <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
              {/* Fila 1 */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-start">
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Proveedor Homologado *</label>
                  <CreatableSelect
                    value={subName}
                    onChange={(val) => {
                      const clean = String(val || '').trim();
                      setSubName(clean);
                      const found = (partners || []).find(
                        (p: any) => (p.name || p.razonSocial || p.nombre || '').toLowerCase() === clean.toLowerCase()
                      );
                      if (found) {
                        setSubNit(String((found as any).nit || (found as any).taxId || (found as any).documentNumber || ''));
                        const sagExp = (found as any).sagrilaftExpired || (found as any).sagrilaftStatus === 'vencido';
                        const rutExp = (found as any).rutExpired;
                        const ssExp = (found as any).socialSecurityExpired;
                        if (sagExp || rutExp || ssExp) {
                          setSubBlockedReason('Proveedor con SAGRILAFT, RUT o Seguridad Social vencidos. Actualiza en Terceros.');
                        } else {
                          setSubBlockedReason('');
                        }
                      } else {
                        setSubBlockedReason('');
                      }
                    }}
                    options={supplierOptions}
                    placeholder="Seleccionar proveedor..."
                  />
                  {subBlockedReason && (
                    <span className="block text-[10px] text-rose-600 font-bold mt-1">{subBlockedReason}</span>
                  )}
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">N° Orden de Servicio</label>
                  <input
                    value={subOrderNumber}
                    placeholder={`OS-${String((project.subcontractors || []).length + 1).padStart(2, '0')}`}
                    onChange={(e) => setSubOrderNumber(e.target.value)}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Ítem Presupuestal</label>
                  <select
                    value={subBudgetItemCode}
                    onChange={(e) => setSubBudgetItemCode(e.target.value)}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Seleccionar ítem...</option>
                    {(project.costMatrix || []).map((it: any, idx: number) => {
                      const code = it.itemNumber || it.itemCode || it.code || String(idx + 1).padStart(2, '0');
                      const label = it.description || it.title || it.name || 'Suministros y Mano de Obra Técnica';
                      return (
                        <option key={it.id || idx} value={code}>
                          {code} — {label}
                        </option>
                      );
                    })}
                  </select>
                  {subBudgetItemCode && (() => {
                    const selItem = (project.costMatrix || []).find((it: any, idx: number) => {
                      const c = it.itemNumber || it.itemCode || it.code || String(idx + 1).padStart(2, '0');
                      return c === subBudgetItemCode;
                    });
                    const rawPresItem = Number((selItem as any)?.budgeted || (selItem as any)?.budgetPV || 0);
                    const presItem = rawPresItem > 0 ? rawPresItem : Number((project as any).plannedBudget || project.budgetPV || 0);
                    const compSubs = (project.subcontractors || [])
                      .filter((s: any) => s.budgetItemCode === subBudgetItemCode)
                      .reduce((acc: number, s: any) => acc + Number(s.contractAmount || 0) + Number(s.addendumsAmount || 0), 0);
                    const dispItem = Math.max(0, presItem - compSubs);
                    return (
                      <div className="mt-1 text-[10px] text-slate-600">
                        Presup: <strong>{formatCOP(presItem)}</strong> · Comp: <strong>{formatCOP(compSubs)}</strong> · Disp: <strong className="text-emerald-700">{formatCOP(dispItem)}</strong>
                        {subAmount > dispItem && presItem > 0 && (
                          <span className="block text-rose-600 font-bold">Supera el disponible del ítem</span>
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Modalidad *</label>
                  <select
                    value={subModality}
                    onChange={(e) => {
                      const m = e.target.value;
                      setSubModality(m);
                      if (m.includes('Hora-Hombre')) setSubUnit('Horas');
                      else if (m.includes('Peso')) setSubUnit('Kg');
                      else if (m.includes('APU')) setSubUnit('Und');
                    }}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="Precio Global Fijo (Suma Alzada)">Precio Global Fijo (Suma Alzada)</option>
                    <option value="Precios Unitarios APU">Precios Unitarios APU</option>
                    <option value="Hora-Hombre / Cuadrilla">Hora-Hombre / Cuadrilla</option>
                    <option value="Por Peso / Longitud (Kg / Ton / Ml)">Por Peso / Longitud (Kg / Ton / Ml)</option>
                    <option value="Por Hito / Entregable Técnico">Por Hito / Entregable Técnico</option>
                    <option value="Administración Delegada (Costo + Fee)">Administración Delegada (Costo + Fee)</option>
                  </select>
                </div>
              </div>

              {/* Fila 2 */}
              {(() => {
                const isUnitMod = subModality.includes('APU') || subModality.includes('Hora-Hombre') || subModality.includes('Peso');
                const isAdminMod = subModality.includes('Administración Delegada');
                const computedAmount = isUnitMod
                  ? Math.round(subContractedQty * subUnitRate)
                  : isAdminMod
                    ? Math.round(subAdminBase * (1 + subFeePct / 100))
                    : subAmount;
                return (
                  <>
                    {(isUnitMod || isAdminMod) && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start p-3 rounded-xl bg-white border border-slate-200">
                        {isUnitMod ? (
                          <>
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Unidad *</label>
                              <select
                                value={subUnit}
                                onChange={(e) => setSubUnit(e.target.value)}
                                className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                              >
                                <option value="Kg">Kg</option>
                                <option value="Ton">Ton</option>
                                <option value="Ml">Ml</option>
                                <option value="M2">M2</option>
                                <option value="M3">M3</option>
                                <option value="Horas">Horas</option>
                                <option value="Día Cuadrilla">Día Cuadrilla</option>
                                <option value="Und">Und</option>
                              </select>
                            </div>
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Cantidad Contratada *</label>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={subContractedQty || ''}
                                placeholder="0"
                                onChange={(e) => setSubContractedQty(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-right font-mono"
                              />
                            </div>
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Tarifa Unitaria (COP) *</label>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={subUnitRate || ''}
                                placeholder="0"
                                onChange={(e) => setSubUnitRate(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-right font-mono"
                              />
                              <span className="block text-[11px] text-slate-500 mt-0.5 text-right">{formatCOP(subUnitRate)}</span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Presupuesto Base Reembolsable (COP) *</label>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={subAdminBase || ''}
                                placeholder="0"
                                onChange={(e) => setSubAdminBase(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-right font-mono"
                              />
                              <span className="block text-[11px] text-slate-500 mt-0.5 text-right">{formatCOP(subAdminBase)}</span>
                            </div>
                            <div>
                              <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">% Honorarios / Fee *</label>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={subFeePct || ''}
                                placeholder="10"
                                onChange={(e) => setSubFeePct(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-right font-mono"
                              />
                            </div>
                          </>
                        )}
                      </div>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-start">
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Alcance Técnico</label>
                        <input
                          value={subScope}
                          placeholder="Ej. Montaje de estructura metálica, soldadura tubería"
                          onChange={(e) => setSubScope(e.target.value)}
                          className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                        />
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Valor Contratado (COP) *</label>
                        <input
                          type="number"
                          min={0}
                          readOnly={isUnitMod || isAdminMod}
                          value={computedAmount || ''}
                          placeholder="0"
                          onChange={(e) => setSubAmount(Math.max(0, Number(e.target.value) || 0))}
                          className={`w-full h-[38px] px-3 rounded-xl text-right font-mono ${
                            isUnitMod || isAdminMod
                              ? 'bg-slate-900/60 border border-slate-700/50 text-slate-300 cursor-default'
                              : 'border border-slate-200 bg-white'
                          }`}
                        />
                        <span className="block text-[11px] text-slate-500 mt-0.5 text-right">{formatCOP(computedAmount)}</span>
                        {(isUnitMod || isAdminMod) && (
                          <span className="block text-[10px] text-slate-400 text-right">Calculado automáticamente</span>
                        )}
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Otrosíes / Adiciones (COP)</label>
                        <input
                          type="number"
                          min={0}
                          value={subAddendums || ''}
                          placeholder="0"
                          onChange={(e) => setSubAddendums(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-right font-mono"
                        />
                        <span className="block text-[11px] text-slate-500 mt-0.5 text-right">{formatCOP(subAddendums)}</span>
                      </div>
                    </div>
                  </>
                );
              })()}

              {/* Fila 3 */}
              <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-start">
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">% Anticipo Pactado</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={subAdvancePct || ''}
                    placeholder="0"
                    onChange={(e) => setSubAdvancePct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-right font-mono"
                  />
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">% Retegarantía</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={subRetentionPct || ''}
                    placeholder="5"
                    onChange={(e) => setSubRetentionPct(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-right font-mono"
                  />
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Régimen / IVA</label>
                  <select
                    value={subTaxRegime}
                    onChange={(e) => setSubTaxRegime(e.target.value as 'no_responsable' | 'iva_pleno' | 'aiu')}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="no_responsable">No Responsable (0%)</option>
                    <option value="iva_pleno">IVA Pleno (19%)</option>
                    <option value="aiu">IVA AIU (19% s/U)</option>
                  </select>
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Plazo Pago (días)</label>
                  <input
                    type="number"
                    min={0}
                    value={subPaymentDays || ''}
                    placeholder="30"
                    onChange={(e) => setSubPaymentDays(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-right font-mono"
                  />
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Fecha Inicio Pactada</label>
                  <input
                    type="date"
                    value={subStartDate}
                    onChange={(e) => setSubStartDate(e.target.value)}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div>
                  <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">Fecha Fin Pactada</label>
                  <input
                    type="date"
                    value={subEndDate}
                    onChange={(e) => setSubEndDate(e.target.value)}
                    className="w-full h-[38px] px-3 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
              </div>
              {subTaxRegime === 'aiu' && (
                <div className="grid grid-cols-3 gap-3 p-2.5 rounded-xl bg-white border border-slate-200">
                  <div>
                    <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">% A (Admin.)</label>
                    <input type="number" min={0} value={subAiuA || ''} placeholder="10" onChange={(e) => setSubAiuA(Math.max(0, Number(e.target.value) || 0))} className="w-full h-[34px] px-2 rounded-lg border border-slate-200 text-right font-mono" />
                  </div>
                  <div>
                    <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">% I (Imprev.)</label>
                    <input type="number" min={0} value={subAiuI || ''} placeholder="5" onChange={(e) => setSubAiuI(Math.max(0, Number(e.target.value) || 0))} className="w-full h-[34px] px-2 rounded-lg border border-slate-200 text-right font-mono" />
                  </div>
                  <div>
                    <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-700 mb-1">% U (Utilidad)</label>
                    <input type="number" min={0} value={subAiuU || ''} placeholder="5" onChange={(e) => setSubAiuU(Math.max(0, Number(e.target.value) || 0))} className="w-full h-[34px] px-2 rounded-lg border border-slate-200 text-right font-mono" />
                  </div>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-700">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={subReqPila} onChange={(e) => setSubReqPila(e.target.checked)} className="rounded" />
                    Exigir Planilla PILA / ARL Riesgo IV-V
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={subReqPolicy} onChange={(e) => setSubReqPolicy(e.target.checked)} className="rounded" />
                    Exigir Póliza de Cumplimiento y Salarios
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={subReqHeights} onChange={(e) => setSubReqHeights(e.target.checked)} className="rounded" />
                    Exigir Certificados Alturas / Soldadores (WPS)
                  </label>
                </div>
                <div className="flex items-center gap-3">
                <label
                  className={`h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    subContractPdfUrl
                      ? 'bg-emerald-600/20 text-emerald-700 border-emerald-500/40'
                      : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <Upload size={13} />
                  <span>{subContractPdfUrl ? `✓ ${subContractPdfName || 'Contrato PDF'}` : 'Adjuntar Contrato (PDF)'}</span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, file);
                        setSubContractPdfUrl(res.urlArchivo);
                        setSubContractPdfName(file.name);
                        notify('info', 'Contrato adjuntado', 'PDF cargado en Firebase Storage.');
                      } catch (err: any) {
                        notify('urgent', 'Error al subir contrato', err?.message || 'No se pudo subir el archivo.');
                      }
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={handleAddSubcontractor}
                  className="h-[38px] px-4 bg-[#00668F] hover:bg-[#005070] text-white rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  + Vincular Subcontratista
                </button>
                </div>
              </div>
              {(subReqPila || subReqPolicy || subReqHeights) && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  {subReqPila && (
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
                      <div className="text-[10px] font-bold text-slate-600 uppercase">Soporte PILA (Opcional)</div>
                      <div className="grid grid-cols-2 gap-2">
                        <input value={subPilaPeriod} onChange={(e) => setSubPilaPeriod(e.target.value)} placeholder="Periodo (12/2026)" className="h-[30px] px-2 rounded-lg border border-slate-300 text-[11px]" />
                        <input type="date" title="Fecha Vigencia PILA" value={subPila} onChange={(e) => setSubPila(e.target.value)} className="h-[30px] px-2 rounded-lg border border-slate-300 text-[11px]" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <label className={`h-[30px] px-2.5 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${subPilaUrl ? 'bg-emerald-100 text-emerald-700 border-emerald-400' : 'bg-slate-50 text-slate-700 border-slate-300'}`}>
                          <Upload size={12} />
                          <span>{subPilaUrl ? `✓ ${(subPilaName || 'PILA').slice(0, 14)}` : 'Subir PILA (PDF / Imagen)'}</span>
                          <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); setSubPilaUrl(res.urlArchivo); setSubPilaName(f.name); notify('info', 'PILA adjuntada', 'Archivo guardado en Storage.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo PILA.'); }
                          }} />
                        </label>
                        {subPilaUrl && (
                          <button type="button" onClick={() => { setSubPilaUrl(''); setSubPilaName(''); }} className="h-[30px] px-2 rounded-lg bg-rose-50 text-rose-600 font-bold text-xs cursor-pointer">×</button>
                        )}
                      </div>
                    </div>
                  )}
                  {subReqPolicy && (
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
                      <div className="text-[10px] font-bold text-slate-600 uppercase">Soporte Póliza (Opcional)</div>
                      <input type="date" title="Fecha Vencimiento Póliza" value={subPolicyExpiry} onChange={(e) => setSubPolicyExpiry(e.target.value)} className="w-full h-[30px] px-2 rounded-lg border border-slate-300 text-[11px]" />
                      <div className="flex items-center gap-1.5">
                        <label className={`h-[30px] px-2.5 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${subPolicyUrl ? 'bg-emerald-100 text-emerald-700 border-emerald-400' : 'bg-slate-50 text-slate-700 border-slate-300'}`}>
                          <Upload size={12} />
                          <span>{subPolicyUrl ? `✓ ${(subPolicyName || 'Póliza').slice(0, 14)}` : 'Subir Póliza (PDF)'}</span>
                          <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0]; if (!f) return;
                            try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); setSubPolicyUrl(res.urlArchivo); setSubPolicyName(f.name); notify('info', 'Póliza adjuntada', 'PDF guardado en Storage.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo póliza.'); }
                          }} />
                        </label>
                        {subPolicyUrl && (
                          <button type="button" onClick={() => { setSubPolicyUrl(''); setSubPolicyName(''); }} className="h-[30px] px-2 rounded-lg bg-rose-50 text-rose-600 font-bold text-xs cursor-pointer">×</button>
                        )}
                      </div>
                    </div>
                  )}
                  {subReqHeights && (
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold text-slate-600 uppercase">Certificados Alturas / WPS</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setHseqCatalogModalOpen(true)}
                            className="text-[10px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            ⚙️ Editar listas
                          </button>
                          <button
                            type="button"
                            onClick={() => setSubAuthorizedStaffList((prev) => [...prev, { id: `TR-${Date.now()}`, name: '', cedula: '', role: hseqCargos.find((c) => c.activo)?.nombre || 'Soldador Calificado', certificate: hseqCertificados.find((c) => c.activo)?.nombre || 'Alturas Avanzado', expiry: '' }])}
                            className="text-[10px] font-bold text-[#00668F] hover:underline cursor-pointer"
                          >
                            + Agregar Trabajador
                          </button>
                        </div>
                      </div>
                      {subAuthorizedStaffList.map((w, wIdx) => {
                        const requiresExp = certRequiresExpiry(w.certificate);
                        const expired = requiresExp && w.expiry && w.expiry < todayStr;
                        return (
                          <div key={w.id} className="p-1.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1 text-[10px]">
                            <div className="flex gap-1">
                              <input value={w.name} onChange={(e) => setSubAuthorizedStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, name: e.target.value } : x))} placeholder="Nombre *" className="flex-1 px-1.5 py-1 rounded border border-slate-300" />
                              <input value={w.cedula} onChange={(e) => setSubAuthorizedStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, cedula: e.target.value } : x))} placeholder="Cédula *" className="w-20 px-1.5 py-1 rounded border border-slate-300 font-mono" />
                              <button type="button" onClick={() => setWorkerToDelete({ list: 'form', index: wIdx, name: w.name || 'trabajador' })} className="px-1.5 text-rose-600 font-bold cursor-pointer">×</button>
                            </div>
                            <div className="flex gap-1 items-center">
                              <select value={w.role} onChange={(e) => setSubAuthorizedStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, role: e.target.value } : x))} className="flex-1 px-1 py-0.5 rounded border border-slate-300 bg-white">
                                {hseqCargos.filter((c) => c.activo).map((c) => (
                                  <option key={c.id} value={c.nombre}>{c.nombre}</option>
                                ))}
                              </select>
                              <select value={w.certificate} onChange={(e) => {
                                const val = e.target.value;
                                setSubAuthorizedStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certificate: val, expiry: certRequiresExpiry(val) ? x.expiry : '' } : x));
                              }} className="flex-1 px-1 py-0.5 rounded border border-slate-300 bg-white">
                                {hseqCertificados.filter((c) => c.activo).map((c) => (
                                  <option key={c.id} value={c.nombre}>{c.nombre}</option>
                                ))}
                              </select>
                              <input type="date" disabled={!requiresExp} value={requiresExp ? w.expiry : ''} onChange={(e) => setSubAuthorizedStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, expiry: e.target.value } : x))} className={`w-24 px-1 py-0.5 rounded border border-slate-300 ${!requiresExp ? 'opacity-50 cursor-not-allowed bg-slate-100' : ''}`} />
                              {(!requiresExp || w.expiry) && <span className={`px-1.5 py-0.5 rounded font-bold ${expired ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>{expired ? 'Vencido' : 'Habilitado'}</span>}
                              <label className={`px-1.5 py-0.5 rounded font-bold cursor-pointer inline-flex items-center gap-1 border ${w.certUrl ? 'bg-emerald-100 text-emerald-700 border-emerald-300' : 'bg-white text-[#00668F] border-slate-300 hover:bg-slate-100'}`}>
                                <span>{w.certUrl ? `✓ ${(w.certName || 'Cert.').slice(0, 10)}` : 'Subir Cert.'}</span>
                                <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!f) return;
                                  try {
                                    const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f);
                                    setSubAuthorizedStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certUrl: res.urlArchivo, certName: f.name } : x));
                                    notify('info', 'Certificado subido', `Certificado de ${w.name || 'trabajador'} guardado.`);
                                  } catch (err: any) {
                                    notify('urgent', 'Error', err?.message || 'No se pudo subir el certificado.');
                                  }
                                }} />
                              </label>
                              {w.certUrl && (
                                <>
                                  <a href={w.certUrl} target="_blank" rel="noopener noreferrer" className="text-sky-600 underline font-semibold">Ver</a>
                                  <button type="button" onClick={() => setSubAuthorizedStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certUrl: undefined, certName: undefined } : x))} className="text-rose-600 font-bold cursor-pointer">×</button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full table-fixed text-[11px]">
                <thead className="bg-[#0B1E38] text-white">
                  <tr>
                    <th className="p-2 text-left w-[16%]">Subcontratista / OS</th>
                    <th className="p-2 text-left w-[15%]">Ítem / Alcance</th>
                    <th className="p-2 text-right w-[12%]">Valor Vigente</th>
                    <th className="p-2 text-right w-[12%]">Ejecutado</th>
                    <th className="p-2 text-center w-[13%]">Cobro vs. Pago</th>
                    <th className="p-2 text-left w-[18%]">PILA / Pólizas</th>
                    <th className="p-2 text-center w-[14%]">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {(project.subcontractors || []).length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-4 text-center text-slate-400">
                        Sin subcontratistas vinculados al proyecto.
                      </td>
                    </tr>
                  ) : (
                    (project.subcontractors || []).map((s: any) => {
                      const valorVigente = Number(s.contractAmount || 0) + Number(s.addendumsAmount || 0);
                      const ejecutado = Number(s.executedAmount || 0);
                      const pctSub = valorVigente > 0 ? Math.round((ejecutado / valorVigente) * 100) : 0;
                      const backToBackAlert = pctSub > pctCobradoCliente;
                      const pilaExpired = !s.pilaValidUntil || s.pilaValidUntil < todayStr;
                      const isSubExpanded = expandedSubId === s.id;
                      const cutsList: any[] = Array.isArray(s.cuts) ? s.cuts : [];
                      const retAcum = cutsList.reduce((acc: number, c: any) => acc + Number(c.retention || 0), 0);
                      const execQty = cutsList.reduce((acc: number, c: any) => acc + Number(c.qty || 0), 0);
                      return (
                        <React.Fragment key={s.id}>
                          <tr className="hover:bg-slate-50">
                            <td className="p-2 font-bold text-slate-800 truncate">
                              {s.name}
                              <span className="block text-[10px] font-normal text-slate-500 truncate">
                                {s.orderNumber || 'OS-01'} · NIT: {s.nit || 'N/D'}
                              </span>
                              <span className="block text-[10px] font-normal text-slate-400 truncate">
                                {s.modality || 'Global'} • {s.startDate || '—'} → {s.endDate || '—'}
                              </span>
                              {s.contractPdfUrl && (
                                <a href={s.contractPdfUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-sky-600 underline font-semibold">
                                  Ver Contrato PDF
                                </a>
                              )}
                            </td>
                            <td className="p-2 text-slate-600 truncate">
                              {s.budgetItemCode || 'General'}
                              {s.scope ? <span className="block text-[10px] text-slate-400 truncate">{s.scope}</span> : null}
                            </td>
                            <td className="p-2 text-right font-mono font-bold text-slate-800">
                              {formatCOP(valorVigente)}
                              <span className="block text-[10px] font-normal text-slate-500">
                                Saldo: {formatCOP(Math.max(0, valorVigente - ejecutado))}
                              </span>
                              <span className="block text-[10px] font-normal text-amber-600">
                                Reteg. acum: {formatCOP(retAcum)}
                              </span>
                            </td>
                            <td className="p-2 text-right font-mono text-emerald-700 font-bold">
                              {formatCOP(ejecutado)}
                              <span className="block text-[10px] text-slate-400">{pctSub}%</span>
                              {Number(s.contractedQty || 0) > 0 && (
                                <span className="block text-[10px] font-normal text-slate-500">
                                  {execQty} / {s.contractedQty} {s.unit || ''}
                                </span>
                              )}
                            </td>
                            <td className="p-2 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  backToBackAlert ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {backToBackAlert ? `Adelanto (${pctSub}% vs ${pctCobradoCliente}%)` : `OK (${pctSub}%/${pctCobradoCliente}%)`}
                              </span>
                            </td>
                            <td className="p-2 text-left">
                              <div className="flex flex-col items-start gap-1">
                                {(() => {
                                  const pilaUrl = s.pilaUrl || s.hseqDocs?.pilaUrl || '';
                                  const pilaDate = s.pilaPaidDate || s.hseqDocs?.pilaPaidDate || s.pilaValidUntil || s.hseqDocs?.pilaPayDate || '';
                                  const pilaValid = Boolean(pilaUrl) && (!pilaDate || pilaDate >= todayStr);
                                  const daysPila = pilaDate ? Math.ceil((new Date(pilaDate).getTime() - Date.now()) / 86400000) : null;
                                  const daysPol = s.policyExpiry ? Math.ceil((new Date(s.policyExpiry).getTime() - Date.now()) / 86400000) : null;
                                  const minDays = [daysPila, daysPol].filter((d): d is number => d !== null && d >= 0 && d <= 5).sort((a, b) => a - b)[0];
                                  return (
                                    <div className="flex items-center gap-2 whitespace-nowrap flex-wrap">
                                      <span
                                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                          pilaValid ? 'bg-emerald-100 text-emerald-700' : pilaExpired ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                                        }`}
                                      >
                                        {pilaValid ? (pilaDate ? `Vigente ${pilaDate}` : 'PILA Vigente') : pilaExpired ? 'PILA Vencida' : (pilaDate ? `Vigente ${pilaDate}` : 'PILA Vigente')}
                                      </span>
                                      {minDays !== undefined && (
                                        <span className="inline-block px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                          Por vencer ({minDays}d)
                                        </span>
                                      )}
                                      {pilaUrl && (
                                        <a
                                          href={pilaUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="text-[10px] text-sky-600 hover:text-sky-700 underline font-semibold"
                                        >
                                          Ver PILA
                                        </a>
                                      )}
                                    </div>
                                  );
                                })()}
                                <div className="flex items-center gap-2 whitespace-nowrap text-[10px] font-semibold">
                                  <span className={s.policyExpiry && s.policyExpiry < todayStr ? 'text-rose-600' : s.hseqDocs?.policyUrl ? 'text-emerald-600' : 'text-amber-600'}>
                                    Pólizas: {s.policyExpiry && s.policyExpiry < todayStr ? 'Vencidas' : s.hseqDocs?.policyUrl ? 'Vigentes' : 'Pendiente'}
                                  </span>
                                  {s.hseqDocs?.policyUrl && (
                                    <a href={s.hseqDocs.policyUrl} target="_blank" rel="noopener noreferrer" className="text-sky-600 underline">
                                      Ver Póliza
                                    </a>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 whitespace-nowrap text-[10px] font-semibold">
                                  {(() => {
                                    const staffCertUrl = Array.isArray(s.hseqDocs?.authorizedStaffList)
                                      ? s.hseqDocs.authorizedStaffList.find((w: any) => Boolean(w.certUrl))?.certUrl
                                      : undefined;
                                    const certHref = s.hseqDocs?.heightsUrl || s.hseqDocs?.certUrl || staffCertUrl;
                                    return (
                                      <>
                                        <span className={certHref ? 'text-emerald-600' : 'text-amber-600'}>
                                          Certificados: {certHref ? 'Al día' : 'Pendiente'}
                                        </span>
                                        {certHref && (
                                          <a href={certHref} target="_blank" rel="noopener noreferrer" className="text-sky-600 underline">
                                            Ver Certificados
                                          </a>
                                        )}
                                      </>
                                    );
                                  })()}
                                </div>
                                <div className="flex items-center gap-1.5 whitespace-nowrap text-[10px]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const docs = s.hseqDocs || {};
                                      const pilaUrl = s.pilaUrl || docs.pilaUrl || '';
                                      const pilaDate = s.pilaPaidDate || docs.pilaPaidDate || docs.pilaPayDate || s.pilaValidUntil || '';
                                      setHseqModalSub(s);
                                      setHseqPilaPeriod(docs.pilaPeriod || s.pilaPeriod || '');
                                      setHseqPilaPayDate(pilaDate);
                                      setHseqPilaUrl(pilaUrl);
                                      setHseqPolicyUrl(docs.policyUrl || '');
                                      setHseqHeightsUrl(docs.heightsUrl || '');
                                      setHseqAuthorizedStaff(docs.authorizedStaff || '');
                                      setHseqStaffList(Array.isArray(docs.authorizedStaffList) ? docs.authorizedStaffList : []);
                                      setHseqArlRisk(docs.arlRisk || 'Riesgo IV');
                                      setHseqPilaNumber(docs.pilaNumber || '');
                                      setHseqPolicyExpiry(docs.policyExpiry || s.policyExpiry || '');
                                    }}
                                    className="text-sky-600 hover:underline font-bold cursor-pointer"
                                  >
                                    Gestor HSEQ
                                  </button>
                                  <span className="text-slate-300">·</span>
                                  <label className="text-[#00668F] hover:underline font-semibold cursor-pointer">
                                    + Cargar PILA
                                    <input
                                      type="file"
                                      accept=".pdf,image/*"
                                      className="hidden"
                                      onChange={async (e) => {
                                        const file = e.target.files?.[0];
                                        e.target.value = '';
                                        if (!file) return;
                                        try {
                                          const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, file);
                                          const defaultDate = s.pilaPaidDate || s.hseqDocs?.pilaPaidDate || s.pilaValidUntil || todayStr;
                                          const nextSubs = (project.subcontractors || []).map((item: any) =>
                                            item.id === s.id
                                              ? {
                                                  ...item,
                                                  pilaUrl: res.urlArchivo,
                                                  pilaPaidDate: defaultDate,
                                                  pilaValidUntil: defaultDate,
                                                  pilaVerifiedAt: new Date().toISOString(),
                                                  hseqDocs: {
                                                    ...(item.hseqDocs || {}),
                                                    pilaUrl: res.urlArchivo,
                                                    pilaPaidDate: defaultDate,
                                                    pilaPayDate: defaultDate,
                                                  },
                                                }
                                              : item
                                          );
                                          await updateProject(project.id, JSON.parse(JSON.stringify({ subcontractors: nextSubs })));
                                          notify('info', 'PILA cargada', 'Planilla PILA guardada correctamente.');
                                        } catch (err: any) {
                                          notify('urgent', 'Error al cargar PILA', err?.message || 'No se pudo subir el archivo.');
                                        }
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>
                            </td>
                            <td className="p-2 text-center">
                              <div className="inline-flex items-center gap-1 flex-wrap justify-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSubCutTarget(s);
                                    setSubCutGross(0);
                                    setSubCutAmort(0);
                                    setSubCutRet(0);
                                    setSubCutBackcharge(0);
                                    setSubCutBackchargeReason('');
                                    setSubCutReteFuente(0);
                                    setSubCutReteIca(0);
                                    setSubCutPilaChecked(false);
                                    setSubCutQty(0);
                                    setSubCutUnitRate(Number(s.unitRate || 0));
                                    setSubCutPct(0);
                                    setSubCutAdminCost(0);
                                    setSubCutFeePct(Number(s.feePct ?? 10));
                                    setSubCutSupervisor('');
                                    setSubCutSupportUrl('');
                                    setSubCutPeriodStart(new Date().toISOString().slice(0, 10));
                                    setSubCutPeriodEnd(new Date().toISOString().slice(0, 10));
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#00668F] text-white text-[10px] font-bold cursor-pointer"
                                >
                                  + Corte
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExpandedSubId(isSubExpanded ? null : s.id)}
                                  className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                                >
                                  Cortes ({cutsList.length})
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAmendModalSub(s);
                                    setAmendAmount(0);
                                    setAmendQty(0);
                                    setAmendEndDate(s.endDate || '');
                                    setAmendNote('');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold cursor-pointer"
                                >
                                  + Otrosí
                                </button>
                                {pctSub >= 100 && s.status !== 'liquidado' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLiquidateModalSub(s);
                                      setLiqPazYSalvoUrl('');
                                      setLiqQuality(5);
                                      setLiqTimeliness(5);
                                      setLiqHseq(5);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Liquidar
                                  </button>
                                )}
                                {cutsList.length === 0 && (
                                  <button
                                    type="button"
                                    onClick={() => setSubToDelete(s)}
                                    className="p-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                          {isSubExpanded && (
                            <tr>
                              <td colSpan={7} className="bg-slate-50/90 p-3 border-t border-slate-200">
                                <div className="font-extrabold text-slate-700 uppercase text-[10px] mb-2">
                                  Historial de Cortes — {s.name} ({s.orderNumber || 'OS'})
                                </div>
                                <table className="w-full text-[10px] border border-slate-200 rounded-lg overflow-hidden">
                                  <thead className="bg-slate-200/70 text-slate-700">
                                    <tr>
                                      <th className="p-1.5 text-left">Fecha</th>
                                      <th className="p-1.5 text-right">Bruto</th>
                                      <th className="p-1.5 text-right">Amortización</th>
                                      <th className="p-1.5 text-right">Retegarantía</th>
                                      <th className="p-1.5 text-right">Descuentos</th>
                                      <th className="p-1.5 text-right">Neto a Pagar</th>
                                      <th className="p-1.5 text-center">Estado / Factura</th>
                                      <th className="p-1.5 text-center">PDF</th>
                                    </tr>
                                  </thead>
                                  <tbody className="bg-white divide-y divide-slate-100">
                                    {cutsList.length === 0 ? (
                                      <tr>
                                        <td colSpan={8} className="p-3 text-center text-slate-400">
                                          Sin cortes registrados para este subcontratista.
                                        </td>
                                      </tr>
                                    ) : (
                                      cutsList.map((c: any, cIdx: number) => {
                                        const cStatus = c.status || 'aprobada';
                                        const invDraft = cutInvoiceDrafts[c.id] ?? c.invoiceNumber ?? '';
                                        return (
                                        <tr key={c.id || cIdx}>
                                          <td className="p-1.5 font-mono">{c.date || '—'}</td>
                                          <td className="p-1.5 text-right font-mono font-bold">{formatCOP(c.grossAmount || 0)}</td>
                                          <td className="p-1.5 text-right font-mono text-amber-700">{formatCOP(c.amortization || 0)}</td>
                                          <td className="p-1.5 text-right font-mono text-amber-700">{formatCOP(c.retention || 0)}</td>
                                          <td className="p-1.5 text-right font-mono text-rose-600">{formatCOP(c.backcharge || 0)}</td>
                                          <td className="p-1.5 text-right font-mono font-bold text-emerald-700">{formatCOP(c.netPayable || 0)}</td>
                                          <td className="p-1.5 text-center">
                                            {cStatus === 'aprobada' ? (
                                              <div className="inline-flex items-center gap-1">
                                                <input
                                                  type="text"
                                                  value={invDraft}
                                                  onChange={(e) => setCutInvoiceDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                                  placeholder="N° Factura"
                                                  className="w-20 px-1.5 py-0.5 rounded border border-slate-300 text-[10px] font-mono"
                                                />
                                                <button
                                                  type="button"
                                                  onClick={async () => {
                                                    const inv = invDraft.trim();
                                                    if (!inv) {
                                                      notify('urgent', 'Factura requerida', 'Ingresa el número de factura del proveedor.');
                                                      return;
                                                    }
                                                    const days = Number(s.paymentTermDays || 30);
                                                    const due = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
                                                    const nextSubs = (project.subcontractors || []).map((item: any) =>
                                                      item.id === s.id
                                                        ? {
                                                            ...item,
                                                            cuts: (item.cuts || []).map((ct: any) =>
                                                              ct.id === c.id ? { ...ct, status: 'facturada', invoiceNumber: inv } : ct
                                                            ),
                                                          }
                                                        : item
                                                    );
                                                    const nextPayables = [
                                                      {
                                                        id: `CXP-SUB-${c.id}`,
                                                        subcontractorId: s.id,
                                                        subcontractorName: s.name,
                                                        cutId: c.id,
                                                        invoiceNumber: inv,
                                                        amount: c.netPayable || 0,
                                                        dueDate: due,
                                                        status: 'pendiente',
                                                      },
                                                      ...((project as any).subcontractorPayables || []),
                                                    ];
                                                    await updateProject(
                                                      project.id,
                                                      JSON.parse(JSON.stringify({ subcontractors: nextSubs, subcontractorPayables: nextPayables }))
                                                    );
                                                    notify('success', 'Factura radicada', `Factura ${inv} radicada en CxP (vence ${due}).`);
                                                  }}
                                                  className="px-1.5 py-0.5 rounded bg-[#00668F] text-white text-[10px] font-bold cursor-pointer"
                                                >
                                                  Radicar Factura
                                                </button>
                                              </div>
                                            ) : (
                                              <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 text-[10px] font-bold">
                                                {cStatus === 'pagada' ? 'Pagada' : `Facturada (${c.invoiceNumber || '—'})`}
                                              </span>
                                            )}
                                          </td>
                                          <td className="p-1.5 text-center">
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const w = window.open('', '_blank', 'width=820,height=640');
                                                if (!w) return;
                                                w.document.write(`<!doctype html><html><head><title>Corte Subcontratista ${s.orderNumber || s.name}</title><style>@page{size:letter;margin:0}body{font-family:Arial,sans-serif;padding:14mm;color:#0f172a;font-size:12px}h2{margin:0 0 8px;color:#0B1E38}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left}th{background:#0B1E38;color:#fff}.r{text-align:right}</style></head><body><h2>ACTA DE CORTE SUBCONTRATISTA — ${INTECKNO_COMPANY_INFO.legalName}</h2><p><strong>Proyecto:</strong> ${project.code} — ${project.name}</p><p><strong>Subcontratista:</strong> ${s.name} (NIT: ${s.nit || 'N/D'}) | <strong>Orden:</strong> ${s.orderNumber || 'OS-01'} | <strong>Fecha:</strong> ${c.date || '—'}</p><p><strong>Alcance:</strong> ${s.scope || s.modality || 'Servicios técnicos'}</p><table><thead><tr><th>Concepto</th><th class="r">Valor (COP)</th></tr></thead><tbody><tr><td>Valor Bruto del Corte</td><td class="r">${formatCOP(c.grossAmount || 0)}</td></tr><tr><td>(-) Amortización Anticipo</td><td class="r">${formatCOP(c.amortization || 0)}</td></tr><tr><td>(-) Retegarantía</td><td class="r">${formatCOP(c.retention || 0)}</td></tr><tr><td>(-) Backcharges / Descuentos</td><td class="r">${formatCOP(c.backcharge || 0)}</td></tr><tr><td>(-) ReteFuente + ReteICA</td><td class="r">${formatCOP((c.reteFuente || 0) + (c.reteIca || 0))}</td></tr><tr><th>Neto a Pagar</th><th class="r">${formatCOP(c.netPayable || 0)}</th></tr></tbody></table><div style="margin-top:36px;display:flex;justify-content:space-between"><div>_________________________<br/>Residente STC</div><div>_________________________<br/>Representante Subcontratista</div></div></body></html>`);
                                                w.document.close();
                                                w.focus();
                                                w.print();
                                              }}
                                              className="px-2 py-0.5 rounded bg-slate-700 text-white text-[10px] font-bold cursor-pointer"
                                            >
                                              PDF
                                            </button>
                                          </td>
                                        </tr>
                                        );
                                      })
                                    )}
                                  </tbody>
                                </table>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {subCutTarget && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h4 className="font-bold text-sm text-white">
                      Registrar Corte — {subCutTarget.name} ({subCutTarget.orderNumber || 'OS'})
                    </h4>
                    <button type="button" onClick={() => setSubCutTarget(null)} className="text-slate-400 hover:text-white cursor-pointer px-2">
                      ✕
                    </button>
                  </div>
                  <div className="p-5 space-y-3 overflow-y-auto flex-1 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Fecha Inicio Periodo</label>
                        <input
                          type="date"
                          value={subCutPeriodStart}
                          onChange={(e) => setSubCutPeriodStart(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                        />
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Fecha Fin Periodo</label>
                        <input
                          type="date"
                          value={subCutPeriodEnd}
                          onChange={(e) => setSubCutPeriodEnd(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                        />
                      </div>
                    </div>
                    {(() => {
                      const mod = String(subCutTarget.modality || '');
                      const isUnit = mod.includes('APU') || mod.includes('Hora-Hombre') || mod.includes('Peso');
                      const isAdmin = mod.includes('Administración Delegada');
                      const valorVig = Number(subCutTarget.contractAmount || 0) + Number(subCutTarget.addendumsAmount || 0);
                      const applyGross = (g: number) => {
                        const cleanG = Math.max(0, Math.round(g));
                        setSubCutGross(cleanG);
                        const advPct = Number(subCutTarget.advancePct || 0);
                        const retPct = Number(subCutTarget.retentionPct || 0);
                        const icaRate = Number((project as any).icaRatePerMil || 6.9);
                        setSubCutAmort(Math.round((cleanG * advPct) / 100));
                        setSubCutRet(Math.round((cleanG * retPct) / 100));
                        setSubCutReteFuente(Math.round(cleanG * 0.02));
                        setSubCutReteIca(Math.round(cleanG * (icaRate / 1000)));
                      };
                      if (isUnit) {
                        const cantContratada = Number(subCutTarget.contractedQty || 0);
                        const acumQty = (subCutTarget.cuts || []).reduce((acc: number, c: any) => acc + Number(c.qty || 0), 0);
                        const dispQty = Math.max(0, cantContratada - acumQty);
                        const unitLabel = subCutTarget.unit || 'Und';
                        return (
                          <div className="space-y-2 p-3 rounded-xl bg-slate-800/60 border border-slate-700">
                            {cantContratada > 0 && (
                              <div className="text-[11px] text-slate-300 flex flex-wrap gap-3">
                                <span>Cant. Contratada: <strong>{cantContratada} {unitLabel}</strong></span>
                                <span>Acumulada: <strong>{acumQty} {unitLabel}</strong></span>
                                <span className="text-emerald-400">Disponible: <strong>{dispQty} {unitLabel}</strong></span>
                              </div>
                            )}
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">
                                  Cantidad Ejecutada ({unitLabel})
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={subCutQty || ''}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const q = Math.max(0, Number(e.target.value) || 0);
                                    setSubCutQty(q);
                                    applyGross(q * subCutUnitRate);
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                                />
                              </div>
                              <div>
                                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Tarifa Unitaria (COP)</label>
                                <input
                                  type="number"
                                  min={0}
                                  readOnly
                                  value={subCutUnitRate || ''}
                                  placeholder="0"
                                  className="w-full px-3 py-2 rounded-xl bg-slate-900/60 border border-slate-700/50 text-slate-300 cursor-default font-mono text-right"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      }
                      if (isAdmin) {
                        const feeVal = Math.round((subCutAdminCost * subCutFeePct) / 100);
                        return (
                          <div className="space-y-2 p-3 rounded-xl bg-slate-800/60 border border-slate-700">
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Costos Reembolsables Soportados (COP)</label>
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={subCutAdminCost || ''}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const c = Math.max(0, Number(e.target.value) || 0);
                                    setSubCutAdminCost(c);
                                    applyGross(c * (1 + subCutFeePct / 100));
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                                />
                              </div>
                              <div>
                                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">% Fee Pactado</label>
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={subCutFeePct || ''}
                                  placeholder="10"
                                  onChange={(e) => {
                                    const f = Math.max(0, Number(e.target.value) || 0);
                                    setSubCutFeePct(f);
                                    applyGross(subCutAdminCost * (1 + f / 100));
                                  }}
                                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                                />
                              </div>
                            </div>
                            <div className="text-[11px] text-sky-300 font-semibold">
                              Fee calculado ({subCutFeePct}%): {formatCOP(feeVal)}
                            </div>
                          </div>
                        );
                      }
                      const acumPct = valorVig > 0 ? Math.round((Number(subCutTarget.executedAmount || 0) / valorVig) * 100) : 0;
                      const dispPct = Math.max(0, 100 - acumPct);
                      return (
                        <div className="space-y-2 p-3 rounded-xl bg-slate-800/60 border border-slate-700">
                          <div className="text-[11px] text-slate-300 flex flex-wrap gap-3">
                            <span>Acumulado Anterior: <strong>{acumPct}%</strong></span>
                            <span className="text-emerald-400">Disponible: <strong>{dispPct}%</strong></span>
                          </div>
                          <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">
                            % Avance Certificado del Periodo (sobre {formatCOP(valorVig)})
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={dispPct}
                            step="any"
                            value={subCutPct || ''}
                            placeholder="0"
                            onChange={(e) => {
                              const p = Math.max(0, Math.min(dispPct, Number(e.target.value) || 0));
                              setSubCutPct(p);
                              applyGross((valorVig * p) / 100);
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                          />
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Valor Bruto Corte (COP) *</label>
                        {(() => {
                          const mod = String(subCutTarget.modality || '');
                          const isUnitMod = mod.includes('APU') || mod.includes('Hora-Hombre') || mod.includes('Peso');
                          return (
                            <input
                              type="number"
                              min={0}
                              readOnly={isUnitMod}
                              value={subCutGross || ''}
                              placeholder="0"
                              onChange={(e) => {
                                const g = Math.max(0, Number(e.target.value) || 0);
                                setSubCutGross(g);
                                const advPct = Number(subCutTarget.advancePct || 0);
                                const retPct = Number(subCutTarget.retentionPct || 0);
                                const icaRate = Number((project as any).icaRatePerMil || 6.9);
                                setSubCutAmort(Math.round((g * advPct) / 100));
                                setSubCutRet(Math.round((g * retPct) / 100));
                                setSubCutReteFuente(Math.round(g * 0.02));
                                setSubCutReteIca(Math.round(g * (icaRate / 1000)));
                              }}
                              className={`w-full px-3 py-2 rounded-xl font-mono text-right ${
                                isUnitMod
                                  ? 'bg-slate-900/60 border border-slate-700/50 text-slate-300 cursor-default'
                                  : 'bg-slate-800 border border-slate-700 text-white'
                              }`}
                            />
                          );
                        })()}
                        <span className="block text-[11px] text-emerald-400 mt-0.5 text-right">{formatCOP(subCutGross)}</span>
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">(-) Amort. Anticipo</label>
                        <input
                          type="number"
                          min={0}
                          value={subCutAmort || ''}
                          placeholder="0"
                          onChange={(e) => setSubCutAmort(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                        />
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">(-) Retegarantía</label>
                        <input
                          type="number"
                          min={0}
                          value={subCutRet || ''}
                          placeholder="0"
                          onChange={(e) => setSubCutRet(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">(-) Descuentos / Cargos (COP)</label>
                        <input
                          type="number"
                          min={0}
                          value={subCutBackcharge || ''}
                          placeholder="0"
                          onChange={(e) => setSubCutBackcharge(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                        />
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Motivo del Descuento</label>
                        <input
                          value={subCutBackchargeReason}
                          placeholder="Ej. Retrabajo END, daño de herramienta"
                          onChange={(e) => setSubCutBackchargeReason(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">(-) ReteFuente (2% / 4%)</label>
                        <input
                          type="number"
                          min={0}
                          value={subCutReteFuente || ''}
                          placeholder="0"
                          onChange={(e) => setSubCutReteFuente(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                        />
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">(-) ReteICA</label>
                        <input
                          type="number"
                          min={0}
                          value={subCutReteIca || ''}
                          placeholder="0"
                          onChange={(e) => setSubCutReteIca(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Residente / Supervisor STC</label>
                        <CreatableSelect
                          value={subCutSupervisor}
                          onChange={(v) => setSubCutSupervisor(String(v || ''))}
                          options={(employees || []).map((e: any) => ({
                            value: e.name || '',
                            label: `${e.name || ''}${e.role ? ` (${e.role})` : ''}`,
                          })).filter((o: any) => o.value)}
                          placeholder="Seleccionar supervisor..."
                        />
                      </div>
                      <div>
                        <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-300 mb-1">Soporte Técnico del Corte (PDF / Imagen)</label>
                        <label className="h-[38px] px-3 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer w-full">
                          <Upload size={13} />
                          <span>{subCutSupportUrl ? '✓ Soporte cargado' : 'Subir Soporte'}</span>
                          <input
                            type="file"
                            accept=".pdf,image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              try {
                                const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, file);
                                setSubCutSupportUrl(res.urlArchivo);
                                notify('info', 'Soporte cargado', 'Archivo subido a Firebase Storage.');
                              } catch (err: any) {
                                notify('urgent', 'Error', err?.message || 'No se pudo subir el soporte.');
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>
                    {(() => {
                      const pilaUrl = subCutTarget.pilaUrl || subCutTarget.hseqDocs?.pilaUrl || '';
                      const pilaDate = subCutTarget.pilaPaidDate || subCutTarget.hseqDocs?.pilaPaidDate || subCutTarget.pilaValidUntil || subCutTarget.hseqDocs?.pilaPayDate || '';
                      const pilaOk = !subCutTarget.hseqRequirements?.pila || (Boolean(pilaUrl) && (!pilaDate || pilaDate >= todayStr));
                      const policyOk = !subCutTarget.hseqRequirements?.policy || (Boolean(subCutTarget.hseqDocs?.policyUrl) && (!subCutTarget.policyExpiry || subCutTarget.policyExpiry >= todayStr));
                      const certOk = !subCutTarget.hseqRequirements?.heightsWps || Boolean(subCutTarget.hseqDocs?.heightsUrl || subCutTarget.hseqDocs?.certUrl);
                      const isHseqCompliant = pilaOk && policyOk && certOk;
                      const missingHseq: string[] = [];
                      if (!pilaOk) missingHseq.push('Planilla PILA vigente');
                      if (!policyOk) missingHseq.push('Póliza de Cumplimiento y Salarios vigente');
                      if (!certOk) missingHseq.push('Certificados Alturas / Soldadores (WPS)');
                      return (
                        <div className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 ${isHseqCompliant ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300' : 'bg-rose-950/50 border-rose-700 text-rose-300'}`}>
                          {isHseqCompliant && (
                            <input
                              type="checkbox"
                              checked={true}
                              readOnly
                              className="rounded"
                            />
                          )}
                          <span>
                            {isHseqCompliant
                              ? '✓ Planilla PILA, Pólizas y Certificados HSEQ verificados y vigentes'
                              : `Bloqueo HSEQ: Falta cargar ${missingHseq.join(' y ')} en el Gestor HSEQ antes de aprobar el corte.`}
                          </span>
                        </div>
                      );
                    })()}
                    {(() => {
                      const ivaCut =
                        subCutTarget.taxRegime === 'iva_pleno'
                          ? Math.round(subCutGross * 0.19)
                          : subCutTarget.taxRegime === 'aiu'
                            ? Math.round(subCutGross * (Number(subCutTarget.utilityPct || 0) / 100) * 0.19)
                            : 0;
                      const netPayablePreview = Math.max(0, subCutGross + ivaCut - subCutAmort - subCutRet - subCutBackcharge - subCutReteFuente - subCutReteIca);
                      const pilaVencida = (!subCutTarget.pilaValidUntil || subCutTarget.pilaValidUntil < todayStr) && !subCutTarget.pilaUrl;
                      const polizaVencida = Boolean(subCutTarget.policyExpiry && subCutTarget.policyExpiry < todayStr);
                      const hseqBlocked = pilaVencida || polizaVencida;
                      return (
                        <>
                          {ivaCut > 0 && (
                            <div className="p-2.5 rounded-xl bg-sky-950/40 border border-sky-700/60 text-sky-300 font-semibold flex justify-between">
                              <span>(+) IVA ({subCutTarget.taxRegime === 'aiu' ? `19% s/U ${subCutTarget.utilityPct || 0}%` : '19%'}):</span>
                              <span>{formatCOP(ivaCut)}</span>
                            </div>
                          )}
                          {hseqBlocked && (
                            <div className="p-2.5 rounded-xl bg-rose-950/60 border border-rose-700 text-rose-300 font-bold text-[11px]">
                              Debe cargar Planilla PILA y Pólizas vigentes en el Gestor HSEQ antes de aprobar el corte.
                            </div>
                          )}
                          <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-700/60 text-emerald-300 font-bold flex justify-between">
                            <span>Neto a Pagar (CxP):</span>
                            <span>{formatCOP(netPayablePreview)}</span>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button type="button" onClick={() => setSubCutTarget(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-semibold cursor-pointer">
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={
                        (subCutTarget.hseqRequirements?.pila && (!Boolean(subCutTarget.pilaUrl || subCutTarget.hseqDocs?.pilaUrl) || Boolean(subCutTarget.pilaValidUntil && subCutTarget.pilaValidUntil < todayStr))) ||
                        (subCutTarget.hseqRequirements?.policy && (!Boolean(subCutTarget.hseqDocs?.policyUrl) || Boolean(subCutTarget.policyExpiry && subCutTarget.policyExpiry < todayStr))) ||
                        (subCutTarget.hseqRequirements?.heightsWps && !Boolean(subCutTarget.hseqDocs?.heightsUrl || subCutTarget.hseqDocs?.certUrl))
                      }
                      onClick={async () => {
                        if (!subCutPilaChecked) {
                          notify('urgent', 'Candado HSEQ / PILA', 'Debes verificar Planilla PILA (ARL Riesgo IV/V) y Pólizas vigentes.');
                          return;
                        }
                        if (subCutGross <= 0) {
                          notify('urgent', 'Valor requerido', 'Ingresa un Valor Bruto del Corte mayor a $0.');
                          return;
                        }
                        const ivaCut =
                          subCutTarget.taxRegime === 'iva_pleno'
                            ? Math.round(subCutGross * 0.19)
                            : subCutTarget.taxRegime === 'aiu'
                              ? Math.round(subCutGross * (Number(subCutTarget.utilityPct || 0) / 100) * 0.19)
                              : 0;
                        const netPayable = Math.max(0, subCutGross + ivaCut - subCutAmort - subCutRet - subCutBackcharge - subCutReteFuente - subCutReteIca);
                        const cutRecord = {
                          id: `CUT-${Date.now()}`,
                          date: new Date().toISOString().slice(0, 10),
                          periodStart: subCutPeriodStart,
                          periodEnd: subCutPeriodEnd,
                          grossAmount: subCutGross,
                          ivaAmount: ivaCut,
                          amortization: subCutAmort,
                          retention: subCutRet,
                          backcharge: subCutBackcharge,
                          backchargeReason: subCutBackchargeReason.trim() || undefined,
                          reteFuente: subCutReteFuente,
                          reteIca: subCutReteIca,
                          netPayable,
                          supervisorName: subCutSupervisor.trim() || undefined,
                          supportUrl: subCutSupportUrl || undefined,
                          pilaVerified: true,
                          accountingEntry: {
                            debit: [{ account: '73/74', name: 'Costos de Contratos', amount: subCutGross }],
                            credit: [
                              { account: '2205/2335', name: 'CxP Subcontratistas', amount: netPayable },
                              { account: '1330', name: 'Anticipos', amount: subCutAmort },
                              { account: '2380', name: 'Retegarantía', amount: subCutRet },
                              { account: '2365/2368', name: 'Retenciones', amount: subCutReteFuente + subCutReteIca },
                            ],
                          },
                        };
                        const nextSubs = (project.subcontractors || []).map((item: any) =>
                          item.id === subCutTarget.id
                            ? {
                                ...item,
                                executedAmount: Number(item.executedAmount || 0) + subCutGross,
                                cuts: [...(item.cuts || []), cutRecord],
                              }
                            : item
                        );
                        const nextCostMatrix = (project.costMatrix || []).map((it: any) =>
                          subCutTarget.budgetItemCode && it.code === subCutTarget.budgetItemCode
                            ? { ...it, executedAC: Number(it.executedAC || 0) + subCutGross }
                            : it
                        );
                        const nextReceipts = [
                          {
                            id: `EA-SUB-${cutRecord.id}`,
                            orderNumber: subCutTarget.orderNumber || 'OS',
                            subcontractorId: subCutTarget.id,
                            subcontractorName: subCutTarget.name,
                            cutId: cutRecord.id,
                            approvedAmount: subCutGross,
                            status: 'pendiente_factura',
                            createdAt: new Date().toISOString(),
                          },
                          ...((project as any).serviceReceipts || []),
                        ];
                        try {
                          await updateProject(
                            project.id,
                            JSON.parse(JSON.stringify({ subcontractors: nextSubs, costMatrix: nextCostMatrix, serviceReceipts: nextReceipts }))
                          );
                          setSubCutTarget(null);
                          notify('success', 'Corte registrado', `Corte de ${formatCOP(subCutGross)} aplicado a ${subCutTarget.name}.`);
                        } catch (err: any) {
                          notify('urgent', 'Error al guardar corte', err?.message || 'No se pudo guardar en Firestore.');
                        }
                      }}
                      className={`px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold ${
                        (subCutTarget.hseqRequirements?.pila && (!Boolean(subCutTarget.pilaUrl || subCutTarget.hseqDocs?.pilaUrl) || Boolean(subCutTarget.pilaValidUntil && subCutTarget.pilaValidUntil < todayStr))) ||
                        (subCutTarget.hseqRequirements?.policy && (!Boolean(subCutTarget.hseqDocs?.policyUrl) || Boolean(subCutTarget.policyExpiry && subCutTarget.policyExpiry < todayStr))) ||
                        (subCutTarget.hseqRequirements?.heightsWps && !Boolean(subCutTarget.hseqDocs?.heightsUrl || subCutTarget.hseqDocs?.certUrl))
                          ? 'opacity-50 cursor-not-allowed'
                          : 'hover:bg-emerald-700 cursor-pointer'
                      }`}
                    >
                      Confirmar Corte
                    </button>
                  </div>
                </div>
              </div>
            )}

            {hseqModalSub && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h4 className="font-bold text-sm text-white">Gestor Documental HSEQ — {hseqModalSub.name}</h4>
                    <button type="button" onClick={() => setHseqModalSub(null)} className="text-slate-400 hover:text-white cursor-pointer px-2">
                      ✕
                    </button>
                  </div>
                  <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                      <div className="font-bold text-slate-200">1. Planilla PILA</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Nivel de Riesgo ARL</label>
                          <select value={hseqArlRisk} onChange={(e) => setHseqArlRisk(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white">
                            <option value="Riesgo IV">Riesgo IV</option>
                            <option value="Riesgo V">Riesgo V</option>
                            <option value="Riesgo I-III">Riesgo I-III</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">N° Planilla PILA</label>
                          <input value={hseqPilaNumber} onChange={(e) => setHseqPilaNumber(e.target.value)} placeholder="Ej. 8492012" className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white font-mono" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Periodo (Mes/Año)</label>
                          <input value={hseqPilaPeriod} onChange={(e) => setHseqPilaPeriod(e.target.value)} placeholder="Ej. 12/2026" className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-400 mb-1">Fecha de Pago / Vigencia</label>
                          <input type="date" value={hseqPilaPayDate} onChange={(e) => setHseqPilaPayDate(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white" />
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="px-3 py-1.5 rounded-lg bg-[#00668F] text-white font-bold cursor-pointer">
                          {hseqPilaUrl ? '✓ Reemplazar PILA' : 'Subir PILA (PDF / Imagen)'}
                          <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); setHseqPilaUrl(res.urlArchivo); notify('info', 'PILA subida', 'Archivo guardado en Storage.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo PILA.'); }
                          }} />
                        </label>
                        {hseqPilaUrl && <a href={hseqPilaUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline">Ver PILA</a>}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                      <div className="font-bold text-slate-200">2. PDF Póliza de Cumplimiento y Salarios</div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">Fecha Vencimiento Póliza</label>
                        <input type="date" value={hseqPolicyExpiry} onChange={(e) => setHseqPolicyExpiry(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white" />
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="px-3 py-1.5 rounded-lg bg-[#00668F] text-white font-bold cursor-pointer">
                          {hseqPolicyUrl ? '✓ Reemplazar Póliza' : 'Subir Póliza (PDF)'}
                          <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0]; if (!f) return;
                            try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); setHseqPolicyUrl(res.urlArchivo); notify('info', 'Póliza subida', 'Archivo guardado en Storage.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo Póliza.'); }
                          }} />
                        </label>
                        {hseqPolicyUrl && <a href={hseqPolicyUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline">Ver Póliza</a>}
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-bold text-slate-200">3. Certificados Alturas / Soldadores (WPS)</div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setHseqCatalogModalOpen(true)}
                            className="text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                          >
                            ⚙️ Editar listas
                          </button>
                          <button
                            type="button"
                            onClick={() => setHseqStaffList((prev) => [...prev, { id: `TR-${Date.now()}`, name: '', cedula: '', role: hseqCargos.find((c) => c.activo)?.nombre || 'Soldador Calificado', certificate: hseqCertificados.find((c) => c.activo)?.nombre || 'Alturas Avanzado', expiry: '' }])}
                            className="text-[11px] font-bold text-sky-400 hover:underline cursor-pointer"
                          >
                            + Agregar Trabajador
                          </button>
                        </div>
                      </div>
                      {hseqStaffList.map((w, wIdx) => {
                        const requiresExp = certRequiresExpiry(w.certificate);
                        const expired = requiresExp && w.expiry && w.expiry < todayStr;
                        return (
                          <div key={w.id} className="p-2 rounded-lg bg-slate-900/70 border border-slate-700 space-y-1.5 text-[11px]">
                            <div className="flex gap-1.5">
                              <input value={w.name} onChange={(e) => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, name: e.target.value } : x))} placeholder="Nombre Completo *" className="flex-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white" />
                              <input value={w.cedula} onChange={(e) => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, cedula: e.target.value } : x))} placeholder="N° Cédula *" className="w-28 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white font-mono" />
                              <button type="button" onClick={() => setWorkerToDelete({ list: 'hseq', index: wIdx, name: w.name || 'trabajador' })} className="px-2 text-rose-400 font-bold cursor-pointer">×</button>
                            </div>
                            <div className="flex gap-1.5 items-center flex-wrap">
                              <select value={w.role} onChange={(e) => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, role: e.target.value } : x))} className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white">
                                {hseqCargos.filter((c) => c.activo).map((c) => (
                                  <option key={c.id} value={c.nombre}>{c.nombre}</option>
                                ))}
                              </select>
                              <select value={w.certificate} onChange={(e) => {
                                const val = e.target.value;
                                setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certificate: val, expiry: certRequiresExpiry(val) ? x.expiry : '' } : x));
                              }} className="px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white">
                                {hseqCertificados.filter((c) => c.activo).map((c) => (
                                  <option key={c.id} value={c.nombre}>{c.nombre}</option>
                                ))}
                              </select>
                              <input type="date" disabled={!requiresExp} value={requiresExp ? w.expiry : ''} onChange={(e) => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, expiry: e.target.value } : x))} className={`px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white ${!requiresExp ? 'opacity-50 cursor-not-allowed' : ''}`} />
                              {(!requiresExp || w.expiry) && <span className={`px-2 py-0.5 rounded font-bold text-[10px] ${expired ? 'bg-rose-950 text-rose-300' : 'bg-emerald-950 text-emerald-300'}`}>{expired ? 'Vencido' : 'Habilitado'}</span>}
                              <label className={`px-2 py-1 rounded font-bold text-[10px] cursor-pointer inline-flex items-center gap-1 ${w.certUrl ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60' : 'bg-slate-800 text-sky-300 border border-slate-700 hover:bg-slate-700'}`}>
                                <span>{w.certUrl ? `✓ ${(w.certName || 'Cert.').slice(0, 12)}` : 'Subir Cert.'}</span>
                                <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  e.target.value = '';
                                  if (!f) return;
                                  try {
                                    const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f);
                                    setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certUrl: res.urlArchivo, certName: f.name } : x));
                                    notify('info', 'Certificado subido', `Certificado de ${w.name || 'trabajador'} guardado.`);
                                  } catch (err: any) {
                                    notify('urgent', 'Error', err?.message || 'No se pudo subir el certificado.');
                                  }
                                }} />
                              </label>
                              {w.certUrl && (
                                <>
                                  <a href={w.certUrl} target="_blank" rel="noopener noreferrer" className="text-[10px] text-sky-400 underline">Ver</a>
                                  <button type="button" onClick={() => setHseqStaffList((p) => p.map((x, i) => i === wIdx ? { ...x, certUrl: undefined, certName: undefined } : x))} className="text-[11px] text-rose-400 font-bold cursor-pointer">×</button>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      <div className="flex items-center gap-3">
                        <label className="px-3 py-1.5 rounded-lg bg-[#00668F] text-white font-bold cursor-pointer">
                          {hseqHeightsUrl ? '✓ Reemplazar Certificados' : 'Subir Certificados Consolidados (PDF / Imagen)'}
                          <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                            const f = e.target.files?.[0]; if (!f) return;
                            try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); setHseqHeightsUrl(res.urlArchivo); notify('info', 'Certificados subidos', 'Archivo guardado en Storage.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo certificados.'); }
                          }} />
                        </label>
                        {hseqHeightsUrl && <a href={hseqHeightsUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline">Ver Certificados</a>}
                      </div>
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button type="button" onClick={() => setHseqModalSub(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-semibold cursor-pointer">Cancelar</button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (hseqPilaUrl && !hseqPilaPayDate) {
                          notify('urgent', 'Fecha de vigencia requerida', 'Ingresa la Fecha de Pago / Vigencia de la Planilla PILA.');
                          return;
                        }
                        const nextSubs = (project.subcontractors || []).map((item: any) =>
                          item.id === hseqModalSub.id
                            ? {
                                ...item,
                                pilaUrl: hseqPilaUrl || item.pilaUrl,
                                pilaValidUntil: hseqPilaPayDate || item.pilaValidUntil,
                                policyExpiry: hseqPolicyExpiry || item.policyExpiry,
                                hseqDocs: {
                                  arlRisk: hseqArlRisk,
                                  pilaNumber: hseqPilaNumber.trim() || undefined,
                                  pilaPeriod: hseqPilaPeriod.trim() || undefined,
                                  pilaPayDate: hseqPilaPayDate || undefined,
                                  pilaUrl: hseqPilaUrl || undefined,
                                  policyUrl: hseqPolicyUrl || undefined,
                                  policyExpiry: hseqPolicyExpiry || undefined,
                                  heightsUrl: hseqHeightsUrl || undefined,
                                  authorizedStaff: hseqAuthorizedStaff.trim() || undefined,
                                  authorizedStaffList: hseqStaffList.length > 0 ? hseqStaffList : undefined,
                                  updatedAt: new Date().toISOString(),
                                },
                              }
                            : item
                        );
                        try {
                          await updateProject(project.id, JSON.parse(JSON.stringify({ subcontractors: nextSubs })));
                          const db = getFirebaseDb();
                          if (db) {
                            await setDoc(
                              doc(db, COLECCIONES_V3.documentosEdms, `HSEQ-SUB-${hseqModalSub.id}`),
                              JSON.parse(
                                JSON.stringify({
                                  id: `HSEQ-SUB-${hseqModalSub.id}`,
                                  projectId: project.id,
                                  projectCode: project.code,
                                  docScope: 'hseq',
                                  subcontractorId: hseqModalSub.id,
                                  subcontractorName: hseqModalSub.name,
                                  pilaUrl: hseqPilaUrl || undefined,
                                  policyUrl: hseqPolicyUrl || undefined,
                                  heightsUrl: hseqHeightsUrl || undefined,
                                  authorizedStaff: hseqAuthorizedStaff.trim() || undefined,
                                  authorizedStaffList: hseqStaffList.length > 0 ? hseqStaffList : undefined,
                                  updatedAt: new Date().toISOString(),
                                })
                              ),
                              { merge: true }
                            );
                          }
                          setHseqModalSub(null);
                          notify('success', 'Documentos HSEQ guardados', `Expediente actualizado y sincronizado en EDMS para ${hseqModalSub.name}.`);
                        } catch (err: any) {
                          notify('urgent', 'Error al guardar HSEQ', err?.message || 'No se pudo guardar en Firestore.');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      Guardar Expediente HSEQ
                    </button>
                  </div>
                </div>
              </div>
            )}

            {amendModalSub && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h4 className="font-bold text-sm text-white">Otrosí / Adición — {amendModalSub.name}</h4>
                    <button type="button" onClick={() => setAmendModalSub(null)} className="text-slate-400 hover:text-white cursor-pointer px-2">✕</button>
                  </div>
                  <div className="p-5 space-y-3 overflow-y-auto flex-1 text-xs">
                    {Number(amendModalSub.contractedQty || 0) > 0 && (
                      <div>
                        <label className="block font-bold text-slate-300 mb-1">Cantidad Adicional ({amendModalSub.unit || 'Und'})</label>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={amendQty || ''}
                          placeholder="0"
                          onChange={(e) => {
                            const q = Math.max(0, Number(e.target.value) || 0);
                            setAmendQty(q);
                            if (Number(amendModalSub.unitRate || 0) > 0) {
                              setAmendAmount(Math.round(q * Number(amendModalSub.unitRate)));
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-right"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Valor Adición (COP)</label>
                      <input
                        type="number"
                        min={0}
                        readOnly={Number(amendModalSub.contractedQty || 0) > 0}
                        value={amendAmount || ''}
                        placeholder="0"
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          setAmendAmount(v);
                        }}
                        className={`w-full px-3 py-2 rounded-xl font-mono text-right ${
                          Number(amendModalSub.contractedQty || 0) > 0
                            ? 'bg-slate-900/60 border border-slate-700/50 text-slate-300 cursor-default'
                            : 'bg-slate-800 border border-slate-700 text-white'
                        }`}
                      />
                      <span className="block text-[11px] text-emerald-400 mt-0.5 text-right">{formatCOP(amendAmount)}</span>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Nueva Fecha Fin Pactada</label>
                      <input type="date" value={amendEndDate} onChange={(e) => setAmendEndDate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Justificación / Motivo *</label>
                      <input value={amendNote} onChange={(e) => setAmendNote(e.target.value)} placeholder="Motivo del otrosí..." className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white" />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Soporte Otrosí (PDF)</label>
                      <label className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <Upload size={13} />
                        <span>{amendSupportUrl ? '✓ Soporte PDF cargado' : 'Subir Soporte PDF'}</span>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f);
                              setAmendSupportUrl(res.urlArchivo);
                              notify('info', 'Soporte cargado', 'PDF guardado en Firebase Storage.');
                            } catch (err: any) {
                              notify('urgent', 'Error', err?.message || 'No se pudo subir el soporte.');
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button type="button" onClick={() => setAmendModalSub(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-semibold cursor-pointer">Cancelar</button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!amendNote.trim()) {
                          notify('urgent', 'Justificación requerida', 'Ingresa el motivo del otrosí antes de guardar.');
                          return;
                        }
                        if (amendModalSub.budgetItemCode && amendAmount > 0) {
                          const selItem = (project.costMatrix || []).find((it: any, idx: number) => {
                            const c = it.itemNumber || it.itemCode || it.code || String(idx + 1).padStart(2, '0');
                            return c === amendModalSub.budgetItemCode;
                          });
                          const rawPres = Number((selItem as any)?.budgeted || (selItem as any)?.budgetPV || 0);
                          const pres = rawPres > 0 ? rawPres : Number((project as any).plannedBudget || project.budgetPV || 0);
                          const comp = (project.subcontractors || [])
                            .filter((s: any) => s.budgetItemCode === amendModalSub.budgetItemCode)
                            .reduce((acc: number, s: any) => acc + Number(s.contractAmount || 0) + Number(s.addendumsAmount || 0), 0);
                          const disp = Math.max(0, pres - comp);
                          if (pres > 0 && amendAmount > disp) {
                            notify('urgent', 'Techo presupuestal excedido', `El otrosí (${formatCOP(amendAmount)}) supera el disponible del ítem (${formatCOP(disp)}).`);
                            return;
                          }
                        }
                        const nextSubs = (project.subcontractors || []).map((item: any) =>
                          item.id === amendModalSub.id
                            ? {
                                ...item,
                                addendumsAmount: Number(item.addendumsAmount || 0) + amendAmount,
                                contractedQty: Number(item.contractedQty || 0) + amendQty,
                                endDate: amendEndDate || item.endDate,
                                amendments: [
                                  ...(item.amendments || []),
                                  { amount: amendAmount, qty: amendQty, endDate: amendEndDate, note: amendNote.trim(), supportUrl: amendSupportUrl || undefined, at: new Date().toISOString() },
                                ],
                              }
                            : item
                        );
                        try {
                          await updateProject(project.id, JSON.parse(JSON.stringify({ subcontractors: nextSubs })));
                          setAmendModalSub(null);
                          setAmendSupportUrl('');
                          notify('success', 'Otrosí registrado', `Adición aplicada a ${amendModalSub.name}.`);
                        } catch (err: any) {
                          notify('urgent', 'Error', err?.message || 'No se pudo guardar el otrosí.');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
                    >
                      Guardar Otrosí
                    </button>
                  </div>
                </div>
              </div>
            )}

            {liquidateModalSub && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
                  <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between">
                    <h4 className="font-bold text-sm text-white">Liquidación Final &amp; ISO 9001 — {liquidateModalSub.name}</h4>
                    <button type="button" onClick={() => setLiquidateModalSub(null)} className="text-slate-400 hover:text-white cursor-pointer px-2">✕</button>
                  </div>
                  <div className="p-5 space-y-3 overflow-y-auto flex-1 text-xs">
                    <div>
                      <label className="block font-bold text-slate-300 mb-1">Paz y Salvo Laboral / HSEQ (PDF) *</label>
                      <label className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <Upload size={13} />
                        <span>{liqPazYSalvoUrl ? '✓ Paz y Salvo cargado' : 'Subir Paz y Salvo (PDF)'}</span>
                        <input
                          type="file"
                          accept=".pdf,image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            try {
                              const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f);
                              setLiqPazYSalvoUrl(res.urlArchivo);
                              notify('info', 'Paz y Salvo cargado', 'Archivo guardado en Firebase Storage.');
                            } catch (err: any) {
                              notify('urgent', 'Error', err?.message || 'No se pudo subir el Paz y Salvo.');
                            }
                          }}
                        />
                      </label>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2">
                      <div className="font-bold text-slate-200">Evaluación de Desempeño ISO 9001 (1 a 5)</div>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Calidad Técnica</label>
                          <input type="number" min={1} max={5} value={liqQuality} onChange={(e) => setLiqQuality(Math.max(1, Math.min(5, Number(e.target.value) || 5)))} className="w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-center font-mono" />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">Plazos</label>
                          <input type="number" min={1} max={5} value={liqTimeliness} onChange={(e) => setLiqTimeliness(Math.max(1, Math.min(5, Number(e.target.value) || 5)))} className="w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-center font-mono" />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">HSEQ</label>
                          <input type="number" min={1} max={5} value={liqHseq} onChange={(e) => setLiqHseq(Math.max(1, Math.min(5, Number(e.target.value) || 5)))} className="w-full px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white text-center font-mono" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
                    <button type="button" onClick={() => setLiquidateModalSub(null)} className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 font-semibold cursor-pointer">Cancelar</button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!liqPazYSalvoUrl) {
                          notify('urgent', 'Paz y Salvo requerido', 'Debes cargar el Paz y Salvo Laboral / HSEQ antes de liquidar.');
                          return;
                        }
                        const avg = Number(((liqQuality + liqTimeliness + liqHseq) / 3).toFixed(2));
                        const nextSubs = (project.subcontractors || []).map((item: any) =>
                          item.id === liquidateModalSub.id
                            ? {
                                ...item,
                                status: 'liquidado',
                                retentionReleased: true,
                                pazYSalvoUrl: liqPazYSalvoUrl,
                                liquidatedAt: new Date().toISOString(),
                                isoEvaluation: { quality: liqQuality, timeliness: liqTimeliness, hseq: liqHseq, average: avg },
                              }
                            : item
                        );
                        try {
                          await updateProject(project.id, JSON.parse(JSON.stringify({ subcontractors: nextSubs })));
                          setLiquidateModalSub(null);
                          notify('success', 'Subcontrato liquidado', `${liquidateModalSub.name} liquidado (ISO 9001: ${avg}/5).`);
                        } catch (err: any) {
                          notify('urgent', 'Error', err?.message || 'No se pudo liquidar el subcontrato.');
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      Confirmar Liquidación
                    </button>
                  </div>
                </div>
              </div>
            )}

            {hseqCatalogModalOpen && (
              <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
                <div className="w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl text-slate-100">
                  <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
                    <h4 className="text-sm font-bold text-white">Catálogos HSEQ — Cargos y Certificados</h4>
                    <button type="button" onClick={() => setHseqCatalogModalOpen(false)} className="text-slate-400 hover:text-white text-lg font-bold leading-none cursor-pointer">
                      ×
                    </button>
                  </div>
                  <div className="p-5 overflow-y-auto flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700 space-y-3">
                      <div className="font-bold text-slate-200">Cargos en Obra</div>
                      <div className="flex gap-1.5">
                        <input
                          value={newCargoName}
                          onChange={(e) => setNewCargoName(e.target.value)}
                          placeholder="Nuevo cargo..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const nombre = newCargoName.trim();
                            if (!nombre) return;
                            const next = [...hseqCargos, { id: `CARGO-${Date.now()}`, nombre, exige_vencimiento: false, activo: true }];
                            saveHseqCatalogs(next, hseqCertificados);
                            setNewCargoName('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#00668F] text-white font-bold cursor-pointer"
                        >
                          Agregar
                        </button>
                      </div>
                      <div className="space-y-1.5 max-h-60 overflow-y-auto">
                        {hseqCargos.map((c, idx) => (
                          <div key={c.id} className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-900/70 border border-slate-700">
                            <input
                              value={c.nombre}
                              onChange={(e) => {
                                const next = hseqCargos.map((item, i) => i === idx ? { ...item, nombre: e.target.value } : item);
                                saveHseqCatalogs(next, hseqCertificados);
                              }}
                              className="flex-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = hseqCargos.map((item, i) => i === idx ? { ...item, activo: !item.activo } : item);
                                saveHseqCatalogs(next, hseqCertificados);
                              }}
                              className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${c.activo ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-700 text-slate-400'}`}
                            >
                              {c.activo ? 'Activo' : 'Inactivo'}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-slate-800/60 border border-slate-700 space-y-3">
                      <div className="font-bold text-slate-200">Tipos de Certificados</div>
                      <div className="space-y-1.5">
                        <div className="flex gap-1.5">
                          <input
                            value={newCertName}
                            onChange={(e) => setNewCertName(e.target.value)}
                            placeholder="Nuevo certificado..."
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const nombre = newCertName.trim();
                              if (!nombre) return;
                              const next = [...hseqCertificados, { id: `CERT-${Date.now()}`, nombre, exige_vencimiento: newCertRequiresExpiry, activo: true }];
                              saveHseqCatalogs(hseqCargos, next);
                              setNewCertName('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#00668F] text-white font-bold cursor-pointer"
                          >
                            Agregar
                          </button>
                        </div>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                          <input type="checkbox" checked={newCertRequiresExpiry} onChange={(e) => setNewCertRequiresExpiry(e.target.checked)} className="rounded" />
                          <span>Exige fecha de vencimiento</span>
                        </label>
                      </div>
                      <div className="space-y-1.5 max-h-60 overflow-y-auto">
                        {hseqCertificados.map((c, idx) => (
                          <div key={c.id} className="p-1.5 rounded-lg bg-slate-900/70 border border-slate-700 space-y-1">
                            <div className="flex items-center gap-2">
                              <input
                                value={c.nombre}
                                onChange={(e) => {
                                  const next = hseqCertificados.map((item, i) => i === idx ? { ...item, nombre: e.target.value } : item);
                                  saveHseqCatalogs(hseqCargos, next);
                                }}
                                className="flex-1 px-2 py-1 rounded bg-slate-800 border border-slate-700 text-white"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const next = hseqCertificados.map((item, i) => i === idx ? { ...item, activo: !item.activo } : item);
                                  saveHseqCatalogs(hseqCargos, next);
                                }}
                                className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${c.activo ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-700 text-slate-400'}`}
                              >
                                {c.activo ? 'Activo' : 'Inactivo'}
                              </button>
                            </div>
                            <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-400 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={c.exige_vencimiento}
                                onChange={(e) => {
                                  const next = hseqCertificados.map((item, i) => i === idx ? { ...item, exige_vencimiento: e.target.checked } : item);
                                  saveHseqCatalogs(hseqCargos, next);
                                }}
                                className="rounded"
                              />
                              <span>Exige vencimiento</span>
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <ConfirmDeleteModal
              isOpen={Boolean(workerToDelete)}
              title="Eliminar Trabajador Autorizado"
              itemName={workerToDelete?.name || 'trabajador'}
              description="Se quitará este trabajador y su certificado de la lista de Personal Autorizado HSEQ."
              requireConfirmWord={true}
              onClose={() => setWorkerToDelete(null)}
              onConfirm={() => {
                if (!workerToDelete) return;
                if (workerToDelete.list === 'form') {
                  setSubAuthorizedStaffList((p) => p.filter((_, i) => i !== workerToDelete.index));
                } else {
                  setHseqStaffList((p) => p.filter((_, i) => i !== workerToDelete.index));
                }
                setWorkerToDelete(null);
              }}
            />

            <ConfirmDeleteModal
              isOpen={Boolean(subToDelete)}
              title="Eliminar Subcontratista"
              message={`¿Seguro que deseas eliminar a ${subToDelete?.name || ''}?`}
              requireConfirmWord={true}
              onClose={() => setSubToDelete(null)}
              onConfirm={async () => {
                if (!subToDelete) return;
                const nextSubs = (project.subcontractors || []).filter((x: any) => x.id !== subToDelete.id);
                await updateProject(project.id, JSON.parse(JSON.stringify({ subcontractors: nextSubs })));
                setSubToDelete(null);
                notify('info', 'Subcontratista eliminado', 'Registro eliminado del proyecto.');
              }}
            />
          </div>
        );
      })()}

      {subTab === 'wbs_cierre' && (() => {
        const baselines: any[] = Array.isArray((project as any).baselines) ? (project as any).baselines : [];
        const activeBaseline = baselines.find((b) => b.status === 'Activa') || baselines[0] || null;
        const costoBase = Number(activeBaseline?.costoBase ?? (project as any).plannedBudget ?? (project as any).budgetPV ?? 0);
        const ventaBase = Number(activeBaseline?.ventaBase ?? project.contractAmount ?? (project as any).contractValueCOP ?? (project as any).budget ?? 0);
        const margenBasePct = ventaBase > 0 ? Number((((ventaBase - costoBase) / ventaBase) * 100).toFixed(1)) : 0;

        const costoSubcontratos = (project.subcontractors || []).reduce((acc: number, s: any) => acc + Number(s.executedAmount || 0), 0);
        const costoCompras = ((project as any).threeWayMatches || []).reduce((acc: number, m: any) => acc + Number(m.invoiceAmount || m.amount || 0), 0);
        const costoOts = ((project as any).workOrders || []).reduce((acc: number, o: any) => acc + Number(o.actualCost || o.cost || 0), 0);
        const costoRealAcum = costoSubcontratos + costoCompras + costoOts;

        const actasAprobadas = (project.progressCertificates || [])
          .filter((a: any) => ['aprobada', 'facturada', 'recaudada'].includes(String(a.status || '').toLowerCase()))
          .reduce((acc: number, a: any) => acc + Number(a.grossAmount || 0), 0);

        const pctAvance = ventaBase > 0 ? Math.min(1, actasAprobadas / ventaBase) : 0;
        const ev = Math.round(costoBase * pctAvance);
        const variacionCosto = ev - costoRealAcum;
        const variacionPct = ev > 0 ? Math.round((variacionCosto / ev) * 100) : 0;
        const margenRealPct = actasAprobadas > 0 ? Number((((actasAprobadas - costoRealAcum) / actasAprobadas) * 100).toFixed(1)) : 0;

        const cc: any = (project as any).closingChecklist || {};
        const subsList = project.subcontractors || [];
        const subsWithIssues = subsList.filter((s: any) => {
          const pilaDate = s.pilaPaidDate || s.hseqDocs?.pilaPaidDate || s.pilaValidUntil || s.hseqDocs?.pilaPayDate || '';
          const pilaExpired = Boolean(pilaDate && pilaDate < todayStr);
          const hasDraftCuts = (s.cuts || []).some((c: any) => String(c.status || '').toLowerCase() === 'borrador');
          return s.status !== 'liquidado' || pilaExpired || hasDraftCuts;
        });
        const certsList = project.progressCertificates || [];
        const totalFacturado = certsList
          .filter((a: any) => ['facturada', 'recaudada'].includes(String(a.status || '').toLowerCase()))
          .reduce((acc: number, a: any) => acc + Number(a.grossAmount || 0), 0);
        const pctFacturado = ventaBase > 0 ? Math.round((totalFacturado / ventaBase) * 100) : 0;
        const carteraPendiente = certsList
          .filter((a: any) => String(a.status || '').toLowerCase() === 'facturada')
          .reduce((acc: number, a: any) => {
            const paid = (a.paymentHistory || []).reduce((pAcc: number, p: any) => pAcc + Number(p.grossApplied || p.amount || 0), 0);
            return acc + Math.max(0, Number(a.netAmount || a.grossAmount || 0) - paid);
          }, 0);
        const retegarantiaPorLiberar = certsList
          .filter((a: any) => !a.retentionReleased)
          .reduce((acc: number, a: any) => acc + Number(a.retentionAmount || 0), 0);

        const projectAssets = (erp.assets || []).filter(
          (a: any) =>
            (a.assignedProjectId === project.id || a.projectId === project.id || a.projectCode === project.code) &&
            !['bodega', 'disponible', 'devuelto', 'available'].includes(String(a.status || '').toLowerCase())
        );
        const hasPendingAssets = projectAssets.length > 0;
        const openPos = (erp.purchaseOrders || []).filter(
          (po: any) =>
            (po.projectId === project.id || po.projectCode === project.code) &&
            !['recibida', 'cerrada', 'anulada', 'cancelada', 'received', 'closed', 'cancelled'].includes(String(po.status || '').toLowerCase())
        );

        const check1Ok = Boolean(cc.asBuiltUrl);
        const check2Ok = Boolean(cc.clientReceiptUrl);
        const check3Ok = subsWithIssues.length === 0;
        const check4Ok = !hasPendingAssets && Boolean(cc.warehouseCleared || cc.warehouseClearanceUrl);
        const check5Ok = Boolean((cc.lessonsLearned || lessonsLearnedDraft).trim().length >= 5) && carteraPendiente <= 0 && openPos.length === 0 && (pctFacturado >= 100 || Boolean(cc.earlyCloseConfirmed));
        const allChecklistOk = check1Ok && check2Ok && check3Ok && check4Ok && check5Ok;
        const isClosed = String(project.status || '') === 'Cerrado / Finalizado';

        const saveClosingChecklist = async (patch: Record<string, any>) => {
          const nextCc = { ...cc, ...patch };
          try {
            await updateProject(project.id, JSON.parse(JSON.stringify({ closingChecklist: nextCc })));
          } catch (err: any) {
            notify('urgent', 'Error al guardar checklist', err?.message || 'No se pudo guardar en Firestore.');
          }
        };

        const handlePrintFinalReport = () => {
          const win = window.open('', '_blank', 'width=900,height=700');
          if (!win) return;
          const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Informe Final de Liquidación - ${project.code}</title>
            <style>@page { size: letter; margin: 0; } body { font-family: Arial, sans-serif; color: #0f172a; padding: 14mm; font-size: 12px; }
            .hdr { background: #0B1E38; color: #fff; padding: 14px 18px; border-radius: 6px; margin-bottom: 16px; }
            table { width: 100%; border-collapse: collapse; margin: 12px 0; } th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
            th { background: #0B1E38; color: #fff; } .ok { color: #059669; font-weight: bold; }</style></head><body>
            <div class="hdr"><h2 style="margin:0">INTECKNO S.A.S. — INFORME FINAL DE LIQUIDACIÓN EPC</h2>
            <p style="margin:4px 0 0">Proyecto: ${project.code} — ${project.name} | Estado: ${project.status}</p></div>
            <table><tr><th>Concepto</th><th>Valor</th></tr>
            <tr><td>Venta Base (Contrato)</td><td>${formatCOP(ventaBase)}</td></tr>
            <tr><td>Costo Base (Línea Base)</td><td>${formatCOP(costoBase)}</td></tr>
            <tr><td>Costo Real Acumulado</td><td>${formatCOP(costoRealAcum)}</td></tr>
            <tr><td>Actas de Corte Aprobadas</td><td>${formatCOP(actasAprobadas)}</td></tr>
            <tr><td>Variación de Costo</td><td>${formatCOP(variacionCosto)} (${variacionPct}%)</td></tr>
            <tr><td>Margen Base vs. Margen Real</td><td>${margenBasePct}% vs. ${margenRealPct}%</td></tr></table>
            <h4>Checklist de Cierre</h4><ul>
            <li>Planos As-Built y Memorias: <span class="ok">${check1Ok ? 'Cumplido' : 'Pendiente'}</span></li>
            <li>Acta de Recibo a Satisfacción: <span class="ok">${check2Ok ? 'Cumplido' : 'Pendiente'}</span></li>
            <li>Paz y Salvo Subcontratistas y PILA: <span class="ok">${check3Ok ? 'Cumplido' : 'Pendiente'}</span></li>
            <li>Devolución Equipos y Herramienta: <span class="ok">${check4Ok ? 'Cumplido' : 'Pendiente'}</span></li>
            <li>Lecciones Aprendidas: ${cc.lessonsLearned || lessonsLearnedDraft || '—'}</li></ul>
            <script>window.onload = () => { window.print(); };</script></body></html>`;
          win.document.write(html);
          win.document.close();
        };

        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Columna Izquierda: Líneas Base WBS Congeladas y Control EVM */}
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-100 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-white uppercase tracking-wide">Líneas Base WBS Congeladas</h4>
                <button
                  type="button"
                  onClick={() => {
                    setFreezeName(`LB-${String(baselines.length + 1).padStart(2, '0')} Línea Base`);
                    setFreezeReason('');
                    setFreezeDate(todayStr);
                    setFreezeModalOpen(true);
                  }}
                  className="px-3 py-1.5 bg-[#00668F] hover:bg-[#005577] text-white rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock size={12} /> Congelar Línea Base
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-[11px]">
                  <thead className="bg-[#0B1E38] text-white">
                    <tr>
                      <th className="p-2 text-left">Versión</th>
                      <th className="p-2 text-left">Fecha</th>
                      <th className="p-2 text-right">Costo Base</th>
                      <th className="p-2 text-right">Venta Base</th>
                      <th className="p-2 text-right">Margen</th>
                      <th className="p-2 text-center">Estado</th>
                      <th className="p-2 text-center">Detalle</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800 bg-slate-950/60">
                    {baselines.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="p-4 text-center text-slate-400">Sin líneas base congeladas.</td>
                      </tr>
                    ) : (
                      baselines.map((b: any) => (
                        <tr key={b.id}>
                          <td className="p-2 font-bold text-white">{b.name}</td>
                          <td className="p-2 text-slate-300">{b.cutoffDate || (b.frozenAt ? b.frozenAt.slice(0, 10) : '—')}</td>
                          <td className="p-2 text-right font-mono">{formatCOP(b.costoBase || 0)}</td>
                          <td className="p-2 text-right font-mono">{formatCOP(b.ventaBase || 0)}</td>
                          <td className="p-2 text-right font-mono">{b.margenBasePct ?? 0}%</td>
                          <td className="p-2 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${b.status === 'Activa' ? 'bg-emerald-950 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                              {b.status || 'Histórica'}
                            </span>
                          </td>
                          <td className="p-2 text-center">
                            <button type="button" onClick={() => setBaselineDetailModal(b)} className="text-sky-400 hover:underline font-semibold cursor-pointer">
                              Ver Detalle
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Tarjeta de Desviación (Línea Base Activa vs. Real) */}
              <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-bold text-sky-300 uppercase">
                    {baselines.length === 0
                      ? 'DESVIACIÓN EVM (CONTRA PRESUPUESTO ACTUAL — SIN LÍNEA BASE CONGELADA)'
                      : 'Desviación EVM (Línea Base Activa vs. Real)'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setCurvaSModalOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-sky-500/40 text-sky-300 hover:bg-slate-800 text-[10px] font-bold cursor-pointer shrink-0"
                  >
                    📈 Ver Curva S
                  </button>
                </div>
                {baselines.length === 0 && (
                  <div className="text-[10px] text-amber-300 bg-amber-950/40 border border-amber-700/40 rounded-lg px-2.5 py-1">
                    Se recomienda pulsar <strong>Congelar Línea Base</strong> para fijar la referencia contractual oficial.
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Costo Real Acumulado (AC)</div>
                    <div className="text-sm font-extrabold text-white">{formatCOP(costoRealAcum)}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">EV a la fecha: {formatCOP(ev)}</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Variación de Costo (EV - AC)</div>
                    <div className={`text-sm font-extrabold ${variacionCosto < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {variacionCosto > 0 ? '+' : ''}{formatCOP(variacionCosto)} ({variacionPct}%)
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">Actas Aprobadas: {formatCOP(actasAprobadas)}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-700/70">
                  <span className="text-slate-300">Margen Base: <strong className="text-white">{margenBasePct}%</strong></span>
                  <span className="text-slate-300">
                    Margen Real Actual:{' '}
                    {costoRealAcum <= 0 ? (
                      <strong className="text-slate-400">N/A (Sin costos causados)</strong>
                    ) : (
                      <strong className={margenRealPct >= margenBasePct ? 'text-emerald-400' : 'text-amber-400'}>{margenRealPct}%</strong>
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Columna Derecha: Checklist Obligatorio de Cierre */}
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-100 space-y-3">
              <h4 className="text-xs font-extrabold text-white uppercase tracking-wide">Checklist Obligatorio de Cierre</h4>

              {/* 1. As-Built */}
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">1. Entrega de planos As-Built y memorias técnicas</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${check1Ok ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'}`}>
                    {check1Ok ? '✓ Cumplido' : 'Pendiente PDF'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <label className="px-2.5 py-1 rounded-lg bg-[#00668F] text-white text-[11px] font-bold cursor-pointer">
                    {cc.asBuiltUrl ? '✓ Reemplazar As-Built (PDF)' : 'Subir As-Built (PDF)'}
                    <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                      const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
                      try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); await saveClosingChecklist({ asBuiltUrl: res.urlArchivo }); notify('info', 'As-Built guardado', 'PDF cargado correctamente.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo PDF.'); }
                    }} />
                  </label>
                  {cc.asBuiltUrl && <a href={cc.asBuiltUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline text-[11px]">Ver PDF</a>}
                </div>
              </div>

              {/* 2. Acta de Recibo + Póliza Estabilidad */}
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">2. Acta de recibo a satisfacción firmada por cliente</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${check2Ok ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'}`}>
                    {check2Ok ? '✓ Cumplido' : 'Pendiente Acta'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-2.5 py-1 rounded-lg bg-[#00668F] text-white text-[11px] font-bold cursor-pointer">
                    {cc.clientReceiptUrl ? '✓ Reemplazar Acta (PDF)' : 'Subir Acta Firmada (PDF)'}
                    <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                      const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
                      try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); await saveClosingChecklist({ clientReceiptUrl: res.urlArchivo }); notify('info', 'Acta guardada', 'Acta firmada cargada.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo acta.'); }
                    }} />
                  </label>
                  {cc.clientReceiptUrl && <a href={cc.clientReceiptUrl} target="_blank" rel="noopener noreferrer" className="text-sky-400 underline text-[11px]">Ver Acta</a>}
                  <label className="px-2.5 py-1 rounded-lg bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer">
                    {cc.stabilityPolicyUrl ? '✓ Póliza Estabilidad' : 'Póliza Estabilidad (Opcional)'}
                    <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                      const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
                      try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); await saveClosingChecklist({ stabilityPolicyUrl: res.urlArchivo }); notify('info', 'Póliza guardada', 'Póliza de estabilidad cargada.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo póliza.'); }
                    }} />
                  </label>
                </div>
              </div>

              {/* 3. Paz y salvo subcontratistas y PILA */}
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">3. Paz y salvo de subcontratistas y planillas PILA</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${check3Ok ? 'bg-emerald-950 text-emerald-300' : 'bg-rose-950 text-rose-300'}`}>
                    {check3Ok ? '✓ Cumplido' : `${subsWithIssues.length} pendiente(s)`}
                  </span>
                </div>
                {!check3Ok && (
                  <p className="text-[11px] text-amber-300">
                    Falta liquidar o actualizar PILA en: {subsWithIssues.map((s: any) => s.name).join(', ')}.
                  </p>
                )}
              </div>

              {/* 4. Devolución equipos y herramienta */}
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">4. Devolución total de equipos y herramienta a bodega</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${check4Ok ? 'bg-emerald-950 text-emerald-300' : hasPendingAssets ? 'bg-rose-950 text-rose-300' : 'bg-amber-950 text-amber-300'}`}>
                    {check4Ok ? '✓ Cumplido' : hasPendingAssets ? `${projectAssets.length} activo(s) sin devolver` : 'Pendiente'}
                  </span>
                </div>
                {hasPendingAssets && (
                  <p className="text-[11px] text-rose-300">
                    Activos asignados sin devolver a bodega: {projectAssets.map((a: any) => a.name || a.code || a.id).join(', ')}.
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <label className={`inline-flex items-center gap-1.5 text-[11px] ${hasPendingAssets ? 'text-slate-500 cursor-not-allowed' : 'text-slate-300 cursor-pointer'}`}>
                    <input type="checkbox" disabled={hasPendingAssets} checked={Boolean(cc.warehouseCleared)} onChange={(e) => saveClosingChecklist({ warehouseCleared: e.target.checked })} className="rounded" />
                    <span>Confirmar devolución total a bodega</span>
                  </label>
                  <label className="px-2.5 py-1 rounded-lg bg-slate-700 text-slate-200 text-[11px] font-semibold cursor-pointer">
                    {cc.warehouseClearanceUrl ? '✓ Paz y Salvo Almacén' : 'Adjuntar Paz y Salvo (PDF)'}
                    <input type="file" accept=".pdf,image/*" className="hidden" onChange={async (e) => {
                      const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
                      try { const res = await uploadInventoryDocument(`documentos_erp/${project.id}`, f); await saveClosingChecklist({ warehouseClearanceUrl: res.urlArchivo, warehouseCleared: true }); notify('info', 'Paz y salvo guardado', 'Documento de almacén cargado.'); } catch (err: any) { notify('urgent', 'Error', err?.message || 'Error subiendo PDF.'); }
                    }} />
                  </label>
                </div>
              </div>

              {/* 5. Lecciones aprendidas y cierre financiero */}
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-100">5. Lecciones aprendidas y cierre financiero</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${check5Ok ? 'bg-emerald-950 text-emerald-300' : 'bg-amber-950 text-amber-300'}`}>
                    {check5Ok ? '✓ Cumplido' : 'Pendiente'}
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={lessonsLearnedDraft}
                  onChange={(e) => setLessonsLearnedDraft(e.target.value)}
                  onBlur={() => saveClosingChecklist({ lessonsLearned: lessonsLearnedDraft })}
                  placeholder="Resumen de lecciones aprendidas y cierre financiero..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px]"
                />
                <div className="text-[10px] text-slate-400">
                  Facturado: <strong className="text-slate-200">{pctFacturado}%</strong> · Cartera Pendiente: <strong className="text-slate-200">{formatCOP(carteraPendiente)}</strong> · Retegarantía por liberar: <strong className="text-slate-200">{formatCOP(retegarantiaPorLiberar)}</strong>
                </div>
                {pctFacturado < 100 && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-amber-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(cc.earlyCloseConfirmed)}
                      onChange={(e) => saveClosingChecklist({ earlyCloseConfirmed: e.target.checked })}
                      className="rounded"
                    />
                    <span>Cierre anticipado / Liquidación bilateral con saldo no ejecutado</span>
                  </label>
                )}
                {(carteraPendiente > 0 || openPos.length > 0 || (pctFacturado < 100 && !cc.earlyCloseConfirmed)) && (
                  <p className="text-[11px] text-rose-300">
                    Bloqueo de cierre financiero:{' '}
                    {[
                      carteraPendiente > 0 ? `Cartera pendiente (${formatCOP(carteraPendiente)})` : '',
                      openPos.length > 0 ? `${openPos.length} OC(s) abiertas sin recibir` : '',
                      pctFacturado < 100 && !cc.earlyCloseConfirmed ? `Facturado ${pctFacturado}% (< 100%) sin cierre anticipado` : '',
                    ].filter(Boolean).join(' · ')}.
                  </p>
                )}
              </div>

              {/* Botón Maestro: Cerrar y Liquidar Proyecto */}
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!allChecklistOk || isClosed}
                  onClick={async () => {
                    try {
                      await updateProject(project.id, JSON.parse(JSON.stringify({
                        status: 'Cerrado / Finalizado',
                        closedAt: new Date().toISOString(),
                        closingChecklist: { ...cc, lessonsLearned: lessonsLearnedDraft },
                      })));
                      const db = getFirebaseDb();
                      if (db) {
                        const globalRef = doc(db, COLECCIONES_V3.configuracionErp, 'lecciones_aprendidas_proyectos');
                        await setDoc(globalRef, {
                          lecciones: [{
                            projectId: project.id,
                            projectCode: project.code,
                            projectName: project.name,
                            serviceType: (project as any).serviceType || '',
                            margenRealPct,
                            lessonsLearned: lessonsLearnedDraft.trim(),
                            closedAt: new Date().toISOString(),
                          }],
                        }, { merge: true });
                      }
                      notify('info', 'Proyecto Liquidado', 'El proyecto pasó a estado Cerrado / Finalizado y se habilitó la liberación de Retegarantía.');
                    } catch (err: any) {
                      notify('urgent', 'Error', err?.message || 'No se pudo cerrar el proyecto.');
                    }
                  }}
                  className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-extrabold text-white transition ${
                    !allChecklistOk || isClosed
                      ? 'bg-emerald-700/40 opacity-50 cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-500 cursor-pointer'
                  }`}
                >
                  {isClosed ? '✓ Proyecto Cerrado y Liquidado' : '🏆 Cerrar y Liquidar Proyecto'}
                </button>
                {isClosed && (
                  <button
                    type="button"
                    onClick={handlePrintFinalReport}
                    className="py-2.5 px-4 rounded-xl bg-[#00668F] hover:bg-[#005577] text-white text-xs font-bold cursor-pointer"
                  >
                    Descargar Informe Final de Liquidación (PDF)
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Modal Congelar Línea Base */}
      {freezeModalOpen && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-hidden flex flex-col rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <h4 className="text-sm font-bold text-white">Congelar Línea Base WBS</h4>
              <button type="button" onClick={() => setFreezeModalOpen(false)} className="text-slate-400 hover:text-white text-lg font-bold cursor-pointer">×</button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Nombre / Versión *</label>
                <input value={freezeName} onChange={(e) => setFreezeName(e.target.value)} placeholder="Ej. LB-01 Línea Base Original" className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Motivo / Referencia</label>
                <input value={freezeReason} onChange={(e) => setFreezeReason(e.target.value)} placeholder="Ej. Adjudicación Contrato / Otrosí #1" className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Fecha de Corte</label>
                <input type="date" value={freezeDate} onChange={(e) => setFreezeDate(e.target.value)} className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white" />
              </div>
            </div>
            <div className="px-5 py-3 border-t border-slate-800 flex justify-end gap-2">
              <button type="button" onClick={() => setFreezeModalOpen(false)} className="px-4 py-2 rounded-lg bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer">Cancelar</button>
              <button
                type="button"
                onClick={async () => {
                  if (!freezeName.trim()) {
                    notify('urgent', 'Nombre requerido', 'Ingresa el nombre o versión de la línea base.');
                    return;
                  }
                  const costoBase = Number((project as any).plannedBudget ?? (project as any).budgetPV ?? 0);
                  const ventaBase = Number(project.contractAmount ?? (project as any).contractValueCOP ?? (project as any).budget ?? 0);
                  const margenBasePct = ventaBase > 0 ? Number((((ventaBase - costoBase) / ventaBase) * 100).toFixed(1)) : 0;
                  const newBl = {
                    id: `LB-${Date.now()}`,
                    name: freezeName.trim(),
                    reason: freezeReason.trim() || 'Congelación de Línea Base',
                    cutoffDate: freezeDate || todayStr,
                    frozenAt: new Date().toISOString(),
                    costoBase,
                    ventaBase,
                    margenBasePct,
                    endDate: project.endDate || '',
                    costMatrix: project.costMatrix || [],
                    status: 'Activa',
                  };
                  const prevList = Array.isArray((project as any).baselines) ? (project as any).baselines : [];
                  const nextBaselines = [newBl, ...prevList.map((b: any) => ({ ...b, status: 'Histórica' }))];
                  try {
                    await updateProject(project.id, JSON.parse(JSON.stringify({ baselines: nextBaselines })));
                    setFreezeModalOpen(false);
                    notify('info', 'Línea Base Congelada', `${newBl.name} guardada como Activa.`);
                  } catch (err: any) {
                    notify('urgent', 'Error', err?.message || 'No se pudo guardar la línea base.');
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#00668F] text-white text-xs font-bold cursor-pointer"
              >
                Guardar Línea Base
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detalle de Línea Base */}
      {baselineDetailModal && (
        <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
              <h4 className="text-sm font-bold text-white">Detalle Línea Base — {baselineDetailModal.name}</h4>
              <button type="button" onClick={() => setBaselineDetailModal(null)} className="text-slate-400 hover:text-white text-lg font-bold cursor-pointer">×</button>
            </div>
            <div className="p-5 overflow-y-auto flex-1 space-y-3 text-xs">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <div className="p-2.5 rounded-lg bg-slate-800/70"><span className="text-slate-400 block text-[10px]">Fecha Corte</span><strong>{baselineDetailModal.cutoffDate}</strong></div>
                <div className="p-2.5 rounded-lg bg-slate-800/70"><span className="text-slate-400 block text-[10px]">Costo Base</span><strong>{formatCOP(baselineDetailModal.costoBase || 0)}</strong></div>
                <div className="p-2.5 rounded-lg bg-slate-800/70"><span className="text-slate-400 block text-[10px]">Venta Base</span><strong>{formatCOP(baselineDetailModal.ventaBase || 0)}</strong></div>
                <div className="p-2.5 rounded-lg bg-slate-800/70"><span className="text-slate-400 block text-[10px]">Margen Base</span><strong>{baselineDetailModal.margenBasePct ?? 0}%</strong></div>
              </div>
              <div className="text-[11px] text-slate-300">Motivo: {baselineDetailModal.reason || '—'}</div>
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-[11px]">
                  <thead className="bg-[#0B1E38] text-white">
                    <tr>
                      <th className="p-2 text-left">Ítem WBS</th>
                      <th className="p-2 text-right">Presupuesto Congelado</th>
                      <th className="p-2 text-right">Costo Real Ejecutado</th>
                      <th className="p-2 text-right">Desviación $</th>
                      <th className="p-2 text-right">Desviación %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {(baselineDetailModal.costMatrix || []).length === 0 ? (
                      <tr><td colSpan={5} className="p-3 text-center text-slate-400">Sin ítems en la matriz de costos.</td></tr>
                    ) : (
                      (baselineDetailModal.costMatrix || []).map((it: any, idx: number) => {
                        const code = it.itemNumber || it.itemCode || it.code || String(idx + 1).padStart(2, '0');
                        const budgetItem = Number(it.budgeted || it.total || 0);
                        const realSub = (project.subcontractors || [])
                          .filter((s: any) => s.budgetItemCode === code)
                          .reduce((acc: number, s: any) => acc + Number(s.executedAmount || 0), 0);
                        const realItem = Number(it.actualCost || 0) + realSub;
                        const diff = realItem - budgetItem;
                        const diffPct = budgetItem > 0 ? Number(((diff / budgetItem) * 100).toFixed(1)) : 0;
                        const overrun = diff > 0;
                        return (
                          <tr key={it.id || idx} className={overrun ? 'bg-rose-950/20' : ''}>
                            <td className="p-2">{code} — {it.description || it.title || it.name || 'Ítem'}</td>
                            <td className="p-2 text-right font-mono">{formatCOP(budgetItem)}</td>
                            <td className="p-2 text-right font-mono">{formatCOP(realItem)}</td>
                            <td className={`p-2 text-right font-mono font-bold ${overrun ? 'text-rose-400' : 'text-emerald-400'}`}>
                              {diff > 0 ? '+' : ''}{formatCOP(diff)}
                            </td>
                            <td className={`p-2 text-right font-mono font-bold ${overrun ? 'text-rose-400' : 'text-emerald-400'}`}>
                              {diff > 0 ? '+' : ''}{diffPct}%
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Curva S */}
      {curvaSModalOpen && (() => {
        const ventaRef = Number(project.contractAmount ?? (project as any).contractValueCOP ?? (project as any).budget ?? 0);
        const costoRef = Number((project as any).plannedBudget ?? (project as any).budgetPV ?? 0);
        const actasAprob = (project.progressCertificates || [])
          .filter((a: any) => ['aprobada', 'facturada', 'recaudada'].includes(String(a.status || '').toLowerCase()))
          .reduce((acc: number, a: any) => acc + Number(a.grossAmount || 0), 0);
        const realCost = (project.subcontractors || []).reduce((acc: number, s: any) => acc + Number(s.executedAmount || 0), 0);
        const pctProg = Number((project as any).progress || 0);
        const pctCert = ventaRef > 0 ? Math.min(100, Math.round((actasAprob / ventaRef) * 100)) : 0;
        const pctCost = costoRef > 0 ? Math.min(100, Math.round((realCost / costoRef) * 100)) : 0;

        const startD = project.startDate ? new Date(`${project.startDate}T00:00:00`) : new Date();
        const endD = project.endDate ? new Date(`${project.endDate}T00:00:00`) : new Date(startD.getTime() + 90 * 86400000);
        const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
        const months: Array<{ label: string; key: string }> = [];
        const cursor = new Date(startD.getFullYear(), startD.getMonth(), 1);
        const endMonth = new Date(endD.getFullYear(), endD.getMonth(), 1);
        while (cursor <= endMonth && months.length < 24) {
          const ym = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
          months.push({ label: `${monthNames[cursor.getMonth()]} ${String(cursor.getFullYear()).slice(2)}`, key: ym });
          cursor.setMonth(cursor.getMonth() + 1);
        }
        if (months.length < 2) {
          months.push({ label: 'Mes 2', key: todayStr.slice(0, 7) });
        }

        const currentYm = todayStr.slice(0, 7);
        let currentIdx = months.findIndex((m) => m.key >= currentYm);
        if (currentIdx === -1) currentIdx = months.length - 1;

        const n = months.length;
        const padL = 44;
        const padR = 20;
        const padT = 18;
        const padB = 28;
        const wSvg = 520;
        const hSvg = 220;
        const plotW = wSvg - padL - padR;
        const plotH = hSvg - padT - padB;
        const xAt = (i: number) => padL + (n > 1 ? (i / (n - 1)) * plotW : 0);
        const yAt = (pct: number) => padT + plotH - (Math.max(0, Math.min(100, pct)) / 100) * plotH;

        const progSeries = months.map((_, i) => {
          if (i === 0) return 0;
          if (i === n - 1) return 100;
          const t = i / (n - 1);
          const s = 1 / (1 + Math.exp(-8 * (t - 0.5)));
          const s0 = 1 / (1 + Math.exp(4));
          const s1 = 1 / (1 + Math.exp(-4));
          return Math.round(((s - s0) / (s1 - s0)) * 100);
        });
        const certSeries = months.slice(0, currentIdx + 1).map((_, i) =>
          currentIdx === 0 ? pctCert : Math.round((i / currentIdx) * pctCert)
        );
        const costSeries = months.slice(0, currentIdx + 1).map((_, i) =>
          currentIdx === 0 ? pctCost : Math.round((i / currentIdx) * pctCost)
        );

        const progPoints = progSeries.map((p, i) => `${xAt(i)},${yAt(p)}`).join(' ');
        const certPoints = certSeries.map((p, i) => `${xAt(i)},${yAt(p)}`).join(' ');
        const costPoints = costSeries.map((p, i) => `${xAt(i)},${yAt(p)}`).join(' ');

        return (
          <div className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl text-slate-100">
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
                <h4 className="text-sm font-bold text-white">Curva S — Avance Programado vs. Certificado vs. Costo Real</h4>
                <button type="button" onClick={() => { setCurvaSModalOpen(false); setCurvaSHoverIdx(null); }} className="text-slate-400 hover:text-white text-lg font-bold cursor-pointer">×</button>
              </div>
              <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs relative">
                {curvaSHoverIdx !== null && (
                  <div className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-white">{months[curvaSHoverIdx]?.label}</strong>
                    <span className="text-sky-300">Programado: {formatCOP(Math.round((ventaRef * (progSeries[curvaSHoverIdx] || 0)) / 100))} ({progSeries[curvaSHoverIdx]}%)</span>
                    <span className="text-emerald-300">Certificado: {curvaSHoverIdx <= currentIdx ? `${formatCOP(Math.round((ventaRef * (certSeries[curvaSHoverIdx] || 0)) / 100))} (${certSeries[curvaSHoverIdx]}%)` : '—'}</span>
                    <span className="text-amber-300">Costo Real: {curvaSHoverIdx <= currentIdx ? `${formatCOP(Math.round((costoRef * (costSeries[curvaSHoverIdx] || 0)) / 100))} (${costSeries[curvaSHoverIdx]}%)` : '—'}</span>
                  </div>
                )}
                <svg viewBox={`0 0 ${wSvg} ${hSvg}`} className="w-full h-56 bg-slate-950/70 rounded-xl border border-slate-800">
                  {[0, 25, 50, 75, 100].map((pct) => (
                    <g key={pct} className="pointer-events-none">
                      <line x1={padL} y1={yAt(pct)} x2={wSvg - padR} y2={yAt(pct)} stroke="#1e293b" strokeDasharray="3 3" strokeWidth="1" />
                      <text x={padL - 6} y={yAt(pct) + 3} textAnchor="end" fill="#94a3b8" fontSize="9">{pct}%</text>
                    </g>
                  ))}
                  {months.map((m, i) => (
                    <text key={m.key} x={xAt(i)} y={hSvg - 8} textAnchor="middle" fill="#94a3b8" fontSize="9" className="pointer-events-none">
                      {m.label}
                    </text>
                  ))}
                  <polyline fill="none" stroke="#38bdf8" strokeWidth="2.5" points={progPoints} className="pointer-events-none" />
                  <polyline fill="none" stroke="#10b981" strokeWidth="2.5" points={certPoints} className="pointer-events-none" />
                  <polyline fill="none" stroke="#f59e0b" strokeWidth="2.5" points={costPoints} className="pointer-events-none" />
                  {months.map((m, i) => (
                    <g key={`hit-${m.key}`}>
                      <circle cx={xAt(i)} cy={yAt(progSeries[i])} r="3" fill="#38bdf8" className="pointer-events-none" />
                      {i <= currentIdx && <circle cx={xAt(i)} cy={yAt(certSeries[i])} r="3" fill="#10b981" className="pointer-events-none" />}
                      {i <= currentIdx && <circle cx={xAt(i)} cy={yAt(costSeries[i])} r="3" fill="#f59e0b" className="pointer-events-none" />}
                      <rect
                        x={xAt(i) - Math.max(12, plotW / (n * 2))}
                        y={padT}
                        width={Math.max(24, plotW / n)}
                        height={plotH}
                        fill="transparent"
                        className="cursor-pointer"
                        onMouseEnter={() => setCurvaSHoverIdx(i)}
                        onMouseLeave={() => setCurvaSHoverIdx(null)}
                      />
                    </g>
                  ))}
                </svg>
                <div className="flex flex-wrap gap-4 justify-center text-[11px]">
                  <span className="text-sky-400 font-bold">● % Avance Programado: {pctProg}%</span>
                  <span className="text-emerald-400 font-bold">● % Avance Certificado en Actas: {pctCert}%</span>
                  <span className="text-amber-400 font-bold">● % Costo Real: {pctCost}%</span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
