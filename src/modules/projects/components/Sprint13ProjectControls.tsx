import React, { useState, useMemo } from 'react';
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
} from 'lucide-react';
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
  const { updateProject, purchaseOrders, currentUser, notify, navigateWithContext } = useErp();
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
  const [certPeriodStart, setCertPeriodStart] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [certPeriodEnd, setCertPeriodEnd] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [expandedChapterCode, setExpandedChapterCode] = useState<string | null>(null);

  const handleAddCertificate = async () => {
    if (certGross <= 0) return;
    const now = new Date();
    const deadline = new Date(now.getTime() + 48 * 3600 * 1000).toISOString();
    const nextNum = (project.progressCertificates?.length || 0) + 1;
    const cert: ProgressCertificate = {
      id: `cert-${Date.now()}`,
      projectId: project.id,
      number: `ACTA-${String(nextNum).padStart(3, '0')}`,
      periodStart: certPeriodStart || now.toISOString().slice(0, 10),
      periodEnd: certPeriodEnd || now.toISOString().slice(0, 10),
      grossAmount: certGross,
      advanceAmortization: certAmort,
      retentionAmount: certRet,
      netToBill: Math.max(0, certGross - certAmort - certRet),
      status: 'aprobada',
      createdAt: now.toISOString(),
      billingDeadline48h: deadline,
    };
    await updateProject(project.id, {
      progressCertificates: [cert, ...(project.progressCertificates || [])],
    });
    setCertGross(0);
    setCertAmort(0);
    setCertRet(0);
    notify('success', 'Acta de Corte', `${cert.number} aprobada. Plazo 48h activo para facturar.`);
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

      {subTab === 'actas' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2">
            <input
              type="date"
              value={certPeriodStart}
              title="Inicio Periodo"
              onChange={(e) => setCertPeriodStart(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="date"
              value={certPeriodEnd}
              title="Fin Periodo"
              onChange={(e) => setCertPeriodEnd(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="number"
              value={certGross || ''}
              placeholder="Valor Bruto Acta (COP)"
              onChange={(e) => setCertGross(Number(e.target.value) || 0)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="number"
              value={certAmort || ''}
              placeholder="Amortización Anticipo"
              onChange={(e) => setCertAmort(Number(e.target.value) || 0)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <input
              type="number"
              value={certRet || ''}
              placeholder="Retegarantía"
              onChange={(e) => setCertRet(Number(e.target.value) || 0)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="button"
              onClick={handleAddCertificate}
              className="px-3 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} /> Aprobar Acta (48h)
            </button>
          </div>
          <div className="space-y-2">
            {(project.progressCertificates || []).map((c) => (
              <div key={c.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="font-extrabold text-slate-800">{c.number}</span>
                  <span className="ml-2 text-slate-600">Neto a Facturar: <strong>{formatCOP(c.netToBill)}</strong></span>
                  <span className="ml-2 text-amber-700 inline-flex items-center gap-1 text-[11px]">
                    <Clock size={11} /> Límite 48h: {new Date(c.billingDeadline48h).toLocaleString()}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    navigateWithContext('facturacion', 'create_invoice_from_certificate', {
                      projectId: project.id,
                      certificateNumber: c.number,
                      amount: c.netToBill,
                    })
                  }
                  className="px-3 py-1.5 bg-[#00668F] text-white rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  Enviar a Facturación <ArrowRight size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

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
