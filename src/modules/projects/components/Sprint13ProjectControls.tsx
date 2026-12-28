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
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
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
  const [expandedChapterCode, setExpandedChapterCode] = useState<string | null>(null);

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
    const anticipoTotal = Math.round((valorVigente * anticipoPct) / 100);
    const amortizadoAcum = actas.reduce((acc, a) => acc + Number(a.advanceAmortization || 0), 0);
    const anticipoPorAmortizar = Math.max(0, anticipoTotal - amortizadoAcum);
    const amortCalc = Math.round(gross * (anticipoPct / 100));
    const retCalc = Math.round(gross * (retegarantiaPct / 100));
    setCertAmort(Math.min(anticipoPorAmortizar, amortCalc));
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
    if (!subName.trim()) return;
    const rec: SubcontractorRecord = {
      id: `sub-${Date.now()}`,
      projectId: project.id,
      name: subName.trim(),
      nit: subNit.trim(),
      contractAmount: subAmount,
      advancePaid: 0,
      retentionPct: Math.max(0, Math.min(100, subRetentionPct)),
      pilaValidUntil: subPila,
      cuts: [],
    };
    await updateProject(project.id, {
      subcontractors: [rec, ...(project.subcontractors || [])],
    });
    setSubName('');
    setSubNit('');
    setSubAmount(0);
    setSubPila('');
    notify('success', 'Subcontratista', `${rec.name} vinculado al proyecto.`);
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
                <span>
                  Anticipo por Amortizar: <strong className="text-amber-700">{formatCOP(anticipoPorAmortizar)}</strong>
                </span>
                <span>
                  Retegarantía Acumulada: <strong className="text-indigo-700">{formatCOP(retegarantiaAcumulada)}</strong>
                </span>
              </div>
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
                <label className="whitespace-nowrap truncate block text-[11px] font-bold text-slate-600">Referencia Contractual / Radicado</label>
                <input
                  type="text"
                  value={actRef}
                  placeholder="Ej. RAD-2026-014"
                  onChange={(e) => setActRef(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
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
                          <select
                            value={a.status || 'radicada'}
                            onChange={async (e) => {
                              const nextStatus = e.target.value;
                              const updated = actas.map((item) =>
                                item.id === a.id ? { ...item, status: nextStatus } : item
                              );
                              await updateProject(project.id, { progressCertificates: updated as any });
                            }}
                            className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold bg-white"
                          >
                            <option value="borrador">Borrador</option>
                            <option value="radicada">Radicada</option>
                            <option value="aprobada">Aprobada</option>
                            <option value="facturada">Facturada</option>
                            <option value="recaudada">Recaudada</option>
                          </select>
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
                                  onClick={async () => {
                                    const reason = window.prompt('Motivo de glosa / devolución:', a.glosaNote || '');
                                    if (reason === null) return;
                                    const amountStr = window.prompt('Monto glosado (COP, opcional, 0 si no aplica):', String(a.glosaAmount || 0));
                                    const glosaAmount = amountStr !== null ? Math.max(0, Number(amountStr) || 0) : Number(a.glosaAmount || 0);
                                    const updated = actas.map((item) =>
                                      item.id === a.id
                                        ? { ...item, status: 'borrador', glosaNote: reason.trim(), glosaAmount }
                                        : item
                                    );
                                    await updateProject(project.id, { progressCertificates: updated as any });
                                    notify('info', 'Acta glosada', `${a.number || 'Acta'} devuelta a borrador.`);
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
                                  const updated = actas.map((item) =>
                                    item.id === a.id ? { ...item, status: 'facturada' } : item
                                  );
                                  await updateProject(project.id, { progressCertificates: updated as any });
                                  navigateWithContext('contabilidad', 'create_milestone', {
                                    projectId: project.id,
                                    projectCode: project.code,
                                    certificateNumber: a.number || a.id,
                                    grossAmount: Number(a.grossAmount || 0),
                                    advanceAmortization: Number(a.advanceAmortization || 0),
                                    retentionAmount: Number(a.retentionAmount || 0),
                                    ivaAmount: Number(a.ivaAmount || 0),
                                    netToBill: Number(a.netToBill ?? a.netAmount ?? 0),
                                    amount: Number(a.netToBill ?? a.netAmount ?? 0),
                                  });
                                }}
                                className="px-2 py-1 rounded-lg bg-[#00668F] text-white text-[10px] font-bold hover:bg-[#005070] cursor-pointer whitespace-nowrap"
                              >
                                Generar Factura / CXC
                              </button>
                            )}
                            {a.status === 'facturada' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const updated = actas.map((item) =>
                                    item.id === a.id ? { ...item, status: 'recaudada' } : item
                                  );
                                  await updateProject(project.id, { progressCertificates: updated as any });
                                  notify('info', 'Recaudo registrado', `${a.number || 'Acta'} marcada como recaudada.`);
                                }}
                                className="px-2 py-1 rounded-lg bg-indigo-600 text-white text-[10px] font-bold hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
                              >
                                Registrar Recaudo
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const w = window.open('', '_blank', 'width=900,height=700');
                                if (!w) return;
                                w.document.write(`
                                  <html><head><title>${a.number || 'Acta de Corte'}</title>
                                  <style>body{font-family:Arial,sans-serif;padding:32px;color:#111;background:#fff}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:12px}th{background:#0B1E38;color:#fff}</style>
                                  </head><body>
                                  <h2>ACTA DE CORTE DE OBRA — ${a.number || ''}</h2>
                                  <p><strong>Proyecto:</strong> ${project.code} — ${project.name}</p>
                                  <p><strong>Periodo:</strong> ${a.periodStart || ''} a ${a.periodEnd || ''} | <strong>Interventor:</strong> ${a.interventor || '—'}</p>
                                  <table>
                                    <tr><th>Concepto</th><th>Valor</th></tr>
                                    <tr><td>Valor Bruto Acta</td><td>${formatCOP(Number(a.grossAmount || 0))}</td></tr>
                                    <tr><td>(-) Amortización Anticipo</td><td>${formatCOP(Number(a.advanceAmortization || 0))}</td></tr>
                                    <tr><td>(-) Retegarantía</td><td>${formatCOP(Number(a.retentionAmount || 0))}</td></tr>
                                    <tr><td>(-) Estampillas</td><td>${formatCOP(Number(a.stampDuty || 0))}</td></tr>
                                    <tr><td>(+) IVA</td><td>${formatCOP(Number(a.ivaAmount || 0))}</td></tr>
                                    <tr><th>Neto a Facturar</th><th>${formatCOP(Number(a.netToBill ?? a.netAmount ?? 0))}</th></tr>
                                  </table>
                                  <script>window.print();</script>
                                  </body></html>
                                `);
                                w.document.close();
                              }}
                              title="Imprimir Acta PDF"
                              className="p-1 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Printer size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const log = (a.auditLog || []) as Array<{ status: string; user: string; at: string; note?: string }>;
                                if (log.length === 0) {
                                  notify('info', 'Bitácora de Auditoría', 'Sin eventos registrados aún.');
                                  return;
                                }
                                const summary = log
                                  .map((l) => `${l.at.slice(0, 16).replace('T', ' ')} | ${l.status.toUpperCase()} | ${l.user}${l.note ? ` — ${l.note}` : ''}`)
                                  .join('\n');
                                window.alert(`Trazabilidad ${a.number || a.id}:\n\n${summary}`);
                              }}
                              title="Ver Bitácora de Auditoría"
                              className="p-1 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <History size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setCertToDelete(a)}
                              title="Eliminar Acta"
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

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
          </div>
        );
      })()}

      {subTab === 'subcontratistas' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
            <input
              value={subName}
              placeholder="Razón Social Subcontratista"
              onChange={(e) => setSubName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              value={subNit}
              placeholder="NIT"
              onChange={(e) => setSubNit(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="number"
              value={subAmount || ''}
              placeholder="Valor Minuta (COP)"
              onChange={(e) => setSubAmount(Number(e.target.value) || 0)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="number"
              value={subRetentionPct || ''}
              placeholder="% Retegarantía"
              title="Porcentaje de Retegarantía (%)"
              onChange={(e) => setSubRetentionPct(Number(e.target.value) || 0)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="date"
              value={subPila}
              title="Vigencia Planilla PILA"
              onChange={(e) => setSubPila(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="button"
              onClick={handleAddSubcontractor}
              className="px-3 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              + Vincular Subcontratista
            </button>
          </div>
          <div className="space-y-2">
            {(project.subcontractors || []).map((s) => {
              const pilaExpired = !s.pilaValidUntil || s.pilaValidUntil < todayStr;
              return (
                <div key={s.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-extrabold text-slate-800">{s.name}</span>
                    <span className="ml-2 text-slate-500">NIT: {s.nit || 'N/D'}</span>
                    <span className="ml-2 font-bold text-slate-700">{formatCOP(s.contractAmount)}</span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                      pilaExpired ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {pilaExpired
                      ? `PAGO BLOQUEADO — PILA Vencida (${s.pilaValidUntil || 'Sin fecha'})`
                      : `PILA Vigente hasta ${s.pilaValidUntil}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'wbs_cierre' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-slate-800 uppercase">Líneas Base WBS Congeladas</h4>
              <button
                type="button"
                onClick={handleFreezeWbsBaseline}
                className="px-3 py-1.5 bg-[#0B1E38] text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Lock size={12} /> Congelar Línea Base
              </button>
            </div>
            {(project.wbsBaselines || []).map((b) => (
              <div key={b.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
                <span className="font-bold text-slate-800">{b.name} ({b.tasksCount} tareas)</span>
                <span className="text-slate-500">{new Date(b.frozenAt).toLocaleDateString()}</span>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-slate-800 uppercase">Checklist Obligatorio de Cierre</h4>
            {closureList.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-xs p-2 rounded-lg border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={c.completed}
                  onChange={() => toggleClosureItem(c.id)}
                />
                <span className={c.completed ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}>
                  {c.label}
                </span>
                {c.completed && <CheckCircle2 size={14} className="text-emerald-600 ml-auto" />}
              </label>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
