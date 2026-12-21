import React, { useEffect, useState } from 'react';
import { Scale, Plus, HelpCircle, Search, X } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { subscribeGranularCollection, saveGranularRecord } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { formatCOP, getStoredTRM } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

export interface ComparativeQuoteRecord {
  id: string;
  code: string;
  projectId?: string;
  projectCode?: string;
  requisitionId?: string;
  solpedNumber?: string;
  description: string;
  offersCount: number;
  targetOffers: number;
  baseBudgetCOP: number;
  bestOfferCOP: number;
  dueDate?: string;
  trmFijada?: number;
  minQuotes?: number;
  exceptionJustification?: string;
  requireMillTest?: boolean;
  invitedSupplierIds?: string[];
  selectedItems?: Array<{
    sku?: string;
    name: string;
    qty: number;
    unit?: string;
    estimatedPrice?: number;
  }>;
  status: 'borrador' | 'cotizando' | 'en_evaluacion' | 'adjudicada' | 'cerrada';
  createdAt?: string;
  isDeleted?: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  borrador: 'Borrador',
  cotizando: 'Cotizando',
  en_evaluacion: 'En Evaluación',
  adjudicada: 'Adjudicada',
  cerrada: 'Cerrada',
};

const STATUS_STYLES: Record<string, string> = {
  borrador: 'bg-slate-700/60 text-slate-200',
  cotizando: 'bg-sky-500/20 text-sky-300',
  en_evaluacion: 'bg-amber-500/20 text-amber-300',
  adjudicada: 'bg-emerald-500/20 text-emerald-300',
  cerrada: 'bg-slate-600/40 text-slate-300',
};

interface Props {
  onOpenComparator: (tender?: ComparativeQuoteRecord) => void;
}

export const ProcurementQuotesTab: React.FC<Props> = ({ onOpenComparator }) => {
  const { projects, requisitions, partners, navigateWithContext, currentUser, notify } = useErp();
  const [records, setRecords] = useState<ComparativeQuoteRecord[]>([]);
  const [showHelp, setShowHelp] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [newDesc, setNewDesc] = useState('');
  const [newProjectCode, setNewProjectCode] = useState('');
  const [newReqId, setNewReqId] = useState('');
  const [newBudgetCOP, setNewBudgetCOP] = useState<number>(0);
  const [newDueDate, setNewDueDate] = useState('');
  const [newTrmFijada, setNewTrmFijada] = useState<number>(() => getStoredTRM() || 4000);
  const [newMinQuotes, setNewMinQuotes] = useState<number>(3);
  const [newExceptionJust, setNewExceptionJust] = useState('');
  const [newRequireMillTest, setNewRequireMillTest] = useState<boolean>(true);
  const [newInvitedIds, setNewInvitedIds] = useState<string[]>([]);
  const [selectedItemIdxs, setSelectedItemIdxs] = useState<number[]>([]);

  useEffect(() => {
    return subscribeGranularCollection<ComparativeQuoteRecord>(
      COLECCIONES_V3.cuadrosComparativos,
      (rows) => setRecords(rows.filter((r) => !r.isDeleted))
    );
  }, []);

  const selectedReq = requisitions.find((r) => r.id === newReqId);
  const reqItems: any[] = selectedReq?.items || [];

  const handleSelectReq = (reqId: string) => {
    setNewReqId(reqId || '');
    const req = requisitions.find((r) => r.id === reqId);
    if (!req) {
      setSelectedItemIdxs([]);
      return;
    }
    if ((req as any).projectCode) {
      setNewProjectCode((req as any).projectCode);
    } else if (req.projectId) {
      const prj = projects.find((p) => p.id === req.projectId);
      if (prj) setNewProjectCode(prj.code);
    }
    const items = req.items || [];
    const allIdxs = items.map((_, i) => i);
    setSelectedItemIdxs(allIdxs);
    const estSum = items.reduce(
      (sum, it: any) => sum + (Number(it.qtyRequested || it.qty || 1) * Number(it.estimatedPrice || 0)),
      0
    );
    if (estSum > 0) setNewBudgetCOP(Math.round(estSum));
  };

  const toggleItemIdx = (idx: number) => {
    const next = selectedItemIdxs.includes(idx)
      ? selectedItemIdxs.filter((i) => i !== idx)
      : [...selectedItemIdxs, idx];
    setSelectedItemIdxs(next);
    const estSum = reqItems.reduce((sum, it: any, i) => {
      if (!next.includes(i)) return sum;
      return sum + (Number(it.qtyRequested || it.qty || 1) * Number(it.estimatedPrice || 0));
    }, 0);
    setNewBudgetCOP(Math.round(estSum));
  };

  const toggleInvitedSupplier = (id: string) => {
    setNewInvitedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const activeSuppliers = (partners || []).filter(
    (p: any) => !p.isDeleted && ['supplier', 'both', 'proveedor', 'ambos'].includes(String(p.type || '').toLowerCase())
  );

  const todayIso = new Date().toISOString().split('T')[0];

  const openCount = records.filter((r) => ['borrador', 'cotizando', 'en_evaluacion'].includes(r.status)).length;
  const pendingAwardCount = records.filter((r) => r.status === 'en_evaluacion').length;
  const totalBudget = records.filter((r) => r.baseBudgetCOP > 0 && r.bestOfferCOP > 0).reduce((s, r) => s + r.baseBudgetCOP, 0);
  const totalBest = records.filter((r) => r.baseBudgetCOP > 0 && r.bestOfferCOP > 0).reduce((s, r) => s + r.bestOfferCOP, 0);
  const totalSavingsCOP = totalBudget > totalBest ? totalBudget - totalBest : 0;
  const savingsPct = totalBudget > 0 ? Math.round((totalSavingsCOP / totalBudget) * 100) : 0;
  const overdueCount = records.filter(
    (r) => r.dueDate && r.dueDate < todayIso && ['borrador', 'cotizando', 'en_evaluacion'].includes(r.status)
  ).length;

  const filtered = records.filter((r) => {
    const q = search.trim().toLowerCase();
    if (
      q &&
      !(r.code || '').toLowerCase().includes(q) &&
      !(r.solpedNumber || '').toLowerCase().includes(q) &&
      !(r.description || '').toLowerCase().includes(q)
    ) {
      return false;
    }
    if (projectFilter && r.projectCode !== projectFilter) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    return true;
  });

  const saveLicitacion = async (openAfter: boolean) => {
    if (!newDesc.trim()) {
      notify('urgent', 'Descripción requerida', 'Ingresa la descripción o paquete a licitar.');
      return;
    }
    if (newMinQuotes < 3 && !newExceptionJust.trim()) {
      notify('urgent', 'Justificación obligatoria', 'Debes documentar la justificación de excepción cuando el mínimo de ofertas es menor a 3.');
      return;
    }
    const seq = String(records.length + 1).padStart(3, '0');
    const code = `LIC-${new Date().getFullYear()}-${seq}`;
    const prj = projects.find((p) => p.code === newProjectCode);

    const selectedItems = reqItems
      .filter((_, i) => selectedItemIdxs.includes(i))
      .map((it: any) => ({
        sku: it.productSku || it.sku || '',
        name: it.productName || it.name || '',
        qty: Number(it.qtyRequested || it.qty || 1),
        unit: it.unit || 'und',
        estimatedPrice: Number(it.estimatedPrice || 0),
      }));

    const payload: ComparativeQuoteRecord = JSON.parse(
      JSON.stringify({
        id: `CC-${Date.now()}`,
        code,
        projectId: prj?.id || '',
        projectCode: newProjectCode || 'OFICINA-ADMIN',
        requisitionId: selectedReq?.id || '',
        solpedNumber: selectedReq?.reqNumber || '',
        description: newDesc.trim(),
        offersCount: 0,
        targetOffers: newMinQuotes,
        baseBudgetCOP: Number(newBudgetCOP) || 0,
        bestOfferCOP: 0,
        dueDate: newDueDate || '',
        trmFijada: Number(newTrmFijada) || getStoredTRM() || 4000,
        minQuotes: newMinQuotes,
        exceptionJustification: newMinQuotes < 3 ? newExceptionJust.trim() : '',
        requireMillTest: newRequireMillTest,
        invitedSupplierIds: newInvitedIds,
        selectedItems,
        status: 'cotizando',
        createdAt: new Date().toISOString(),
        isDeleted: false,
      })
    );

    await saveGranularRecord(
      COLECCIONES_V3.cuadrosComparativos,
      payload,
      currentUser?.name || 'Compras',
      'comparative_quote_created'
    );
    notify('success', 'Licitación Creada', `Se registró ${code} en la bandeja de cuadros comparativos.`);
    setNewDesc('');
    setNewProjectCode('');
    setNewReqId('');
    setNewBudgetCOP(0);
    setNewDueDate('');
    setNewMinQuotes(3);
    setNewExceptionJust('');
    setNewRequireMillTest(true);
    setNewInvitedIds([]);
    setSelectedItemIdxs([]);
    setShowCreateModal(false);
    if (openAfter) onOpenComparator(payload);
  };

  return (
    <div className="bg-[#1E222B] rounded-2xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#F8FAFC]">Bandeja de Licitaciones y Cuadros Comparativos</h3>
          <p className="text-xs text-[#94A3B8]">
            Evaluación técnica, nivelación económica con TRM oficial y adjudicación directa a Orden de Compra.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#262B38] hover:bg-[#323846] text-[#94A3B8] hover:text-[#F8FAFC] text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            <HelpCircle size={14} />
            <span>Ayuda / Políticas</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setNewTrmFijada(getStoredTRM() || 4000);
              setShowCreateModal(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#0284C7] hover:bg-[#0284C7]/90 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>Nueva Licitación / Comparativo</span>
          </button>
        </div>
      </div>

      {showHelp && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#161920] p-3.5 rounded-xl text-xs">
          <div>
            <span className="font-bold text-[#38BDF8] block uppercase tracking-wider text-[10px] mb-1">1. Cumplimiento Técnico Estricto</span>
            <p className="text-[#94A3B8]">Ninguna oferta puede adjudicarse sin cumplir los requisitos técnicos y Certificado de Calidad (Mill Test).</p>
          </div>
          <div>
            <span className="font-bold text-[#38BDF8] block uppercase tracking-wider text-[10px] mb-1">2. Impacto Cambiario en USD</span>
            <p className="text-[#94A3B8]">El comparador nivela ofertas USD vs. COP con la TRM oficial para identificar sobrecostos cambiarios.</p>
          </div>
          <div>
            <span className="font-bold text-[#38BDF8] block uppercase tracking-wider text-[10px] mb-1">3. Generación Inmediata de OC</span>
            <p className="text-[#94A3B8]">Al adjudicar la oferta ganadora, se genera la Orden de Compra amarrada a su Centro de Costos y SOLPED.</p>
          </div>
        </div>
      )}

      {/* 4 KPIs REALES */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#161920] rounded-xl p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Licitaciones Abiertas</div>
          <div className="text-xl font-black text-[#F8FAFC] mt-1">{openCount}</div>
        </div>
        <div className="bg-[#161920] rounded-xl p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Pendientes de Adjudicación</div>
          <div className="text-xl font-black text-amber-400 mt-1">{pendingAwardCount}</div>
        </div>
        <div className="bg-[#161920] rounded-xl p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Ahorro Generado vs. Presupuesto</div>
          <div className="text-lg font-black text-emerald-400 mt-1 font-mono">{formatCOP(totalSavingsCOP)}</div>
          <div className="text-[10px] text-emerald-300/80 font-bold">{savingsPct}% ahorro</div>
        </div>
        <div className="bg-[#161920] rounded-xl p-3.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">Vencidas / En Riesgo</div>
          <div className="text-xl font-black text-rose-400 mt-1">{overdueCount}</div>
        </div>
      </div>

      {/* FILTROS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 bg-[#161920] p-3 rounded-xl">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-2.5 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar # Licitación, SOLPED o descripción..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#262B38] text-xs text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-hidden"
          />
        </div>
        <CreatableSelect
          options={projects.map((p) => ({ value: p.code, label: `${p.code} — ${p.name}` }))}
          value={projectFilter}
          onChange={(val) => setProjectFilter(val || '')}
          placeholder="Filtrar por Proyecto / Centro de Costos..."
        />
        <CreatableSelect
          options={[
            { value: 'borrador', label: 'Borrador' },
            { value: 'cotizando', label: 'Cotizando' },
            { value: 'en_evaluacion', label: 'En Evaluación' },
            { value: 'adjudicada', label: 'Adjudicada' },
            { value: 'cerrada', label: 'Cerrada' },
          ]}
          value={statusFilter}
          onChange={(val) => setStatusFilter(val || '')}
          placeholder="Filtrar por Estado..."
        />
      </div>

      {/* TABLA PRINCIPAL */}
      <div className="overflow-x-auto rounded-xl bg-[#161920]">
        {filtered.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <Scale size={28} className="mx-auto text-[#475569]" />
            <div className="text-sm font-bold text-[#F8FAFC]">No hay licitaciones ni cuadros comparativos registrados</div>
            <p className="text-xs text-[#94A3B8]">Crea tu primera licitación real haciendo clic en “Nueva Licitación / Comparativo”.</p>
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0B1E38] text-white text-[11px] uppercase">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Proyecto / C. Costos</th>
                <th className="p-3">SOLPED Origen</th>
                <th className="p-3">Descripción / Paquete</th>
                <th className="p-3 text-center">Ofertas</th>
                <th className="p-3 text-right">Presupuesto Base (APU)</th>
                <th className="p-3 text-right">Mejor Oferta Nivelada</th>
                <th className="p-3 text-center">Estado</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262B38]">
              {filtered.map((r) => {
                const devPct =
                  r.baseBudgetCOP > 0 && r.bestOfferCOP > 0
                    ? Math.round(((r.bestOfferCOP - r.baseBudgetCOP) / r.baseBudgetCOP) * 100)
                    : null;
                return (
                  <tr key={r.id} className="hover:bg-[#1E222B]/70">
                    <td className="p-3 font-mono font-bold text-[#38BDF8] whitespace-nowrap">{r.code}</td>
                    <td className="p-3 text-[#F8FAFC]">{r.projectCode || '—'}</td>
                    <td className="p-3">
                      {r.solpedNumber ? (
                        <button
                          type="button"
                          onClick={() =>
                            navigateWithContext('compras', 'open_requisition', {
                              reqNumber: r.solpedNumber,
                              requisitionId: r.requisitionId,
                            })
                          }
                          className="font-mono font-bold text-sky-400 hover:underline cursor-pointer"
                        >
                          {r.solpedNumber}
                        </button>
                      ) : (
                        <span className="text-[#64748B]">—</span>
                      )}
                    </td>
                    <td className="p-3 text-[#F8FAFC]">{r.description}</td>
                    <td className="p-3 text-center font-mono text-[#94A3B8]">
                      {r.offersCount} / {r.targetOffers || 3}
                    </td>
                    <td className="p-3 text-right font-mono text-[#F8FAFC]">{formatCOP(r.baseBudgetCOP || 0)}</td>
                    <td className="p-3 text-right font-mono">
                      <div className="font-bold text-emerald-400">{r.bestOfferCOP > 0 ? formatCOP(r.bestOfferCOP) : '—'}</div>
                      {devPct !== null && (
                        <div className={`text-[10px] font-bold ${devPct <= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {devPct > 0 ? `+${devPct}%` : `${devPct}%`}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${STATUS_STYLES[r.status] || STATUS_STYLES.borrador}`}>
                        {STATUS_LABELS[r.status] || r.status}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenComparator(r)}
                        className="px-3 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] font-bold text-[11px] cursor-pointer"
                      >
                        Abrir Matriz
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* MODAL NUEVA LICITACIÓN */}
      {showCreateModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-[95vw] max-w-3xl max-h-[92vh] bg-[#161920] rounded-2xl p-6 flex flex-col overflow-hidden gap-4 text-xs text-[#F8FAFC]">
            <div className="flex items-center justify-between pb-3 border-b border-[#262B38]">
              <h4 className="text-sm font-bold">Nueva Licitación / Cuadro Comparativo</h4>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 rounded-lg bg-[#262B38] text-[#94A3B8] hover:text-white cursor-pointer">
                <X size={15} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 space-y-4 pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">SOLPED Origen (opcional)</label>
                  <CreatableSelect
                    options={requisitions.map((r) => ({ value: r.id, label: r.reqNumber }))}
                    value={newReqId}
                    onChange={(val) => handleSelectReq(val || '')}
                    placeholder="Seleccionar SOLPED..."
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Proyecto / Centro de Costos</label>
                  <CreatableSelect
                    options={projects.map((p) => ({ value: p.code, label: `${p.code} — ${p.name}` }))}
                    value={newProjectCode}
                    onChange={(val) => setNewProjectCode(val || '')}
                    placeholder="Seleccionar..."
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-[#94A3B8] mb-1">Descripción / Paquete *</label>
                  <input
                    type="text"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="Ej: Suministro de repuestos mecánicos"
                    className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Ítems de la SOLPED a licitar */}
              {reqItems.length > 0 && (
                <div className="rounded-xl bg-[#1E222B] p-3 space-y-2">
                  <div className="text-[11px] font-bold text-[#38BDF8] uppercase tracking-wider">Ítems de la SOLPED a Licitar</div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="bg-[#0B1E38] text-white">
                        <tr>
                          <th className="p-2 w-8"></th>
                          <th className="p-2">Código</th>
                          <th className="p-2">Descripción</th>
                          <th className="p-2 text-right">Cantidad</th>
                          <th className="p-2 text-center">Unidad</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#262B38]">
                        {reqItems.map((it: any, idx: number) => (
                          <tr key={idx}>
                            <td className="p-2">
                              <input
                                type="checkbox"
                                checked={selectedItemIdxs.includes(idx)}
                                onChange={() => toggleItemIdx(idx)}
                                className="cursor-pointer"
                              />
                            </td>
                            <td className="p-2 font-mono text-[#94A3B8]">{it.productSku || it.sku || '—'}</td>
                            <td className="p-2">{it.productName || it.name}</td>
                            <td className="p-2 text-right font-mono">{it.qtyRequested || it.qty || 1}</td>
                            <td className="p-2 text-center text-[#94A3B8]">{it.unit || 'und'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Presupuesto y Reglas de Control */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#1E222B] p-3.5 rounded-xl">
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Presupuesto Base APU (COP)</label>
                  <input
                    type="number"
                    min={0}
                    value={newBudgetCOP || ''}
                    onChange={(e) => setNewBudgetCOP(Number(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                  />
                  {newBudgetCOP > 0 && (
                    <div className="text-[10px] text-[#38BDF8] font-mono mt-1">{formatCOP(newBudgetCOP)}</div>
                  )}
                </div>
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Fecha Límite de Ofertas</label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">TRM Oficial Fijada (COP / USD)</label>
                  <input
                    type="number"
                    min={0}
                    value={newTrmFijada || ''}
                    onChange={(e) => setNewTrmFijada(Number(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full h-9 px-3 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#94A3B8] mb-1">Mínimo de Ofertas Requeridas</label>
                  <CreatableSelect
                    options={[
                      { value: '3', label: '3 Ofertas - Estándar' },
                      { value: '1', label: '1 Oferta - Proveedor Único / Urgencia' },
                    ]}
                    value={String(newMinQuotes)}
                    onChange={(val) => setNewMinQuotes(Number(val) === 1 ? 1 : 3)}
                    placeholder="Seleccionar regla..."
                  />
                </div>
                {newMinQuotes < 3 && (
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-amber-400 mb-1">Justificación de Excepción *</label>
                    <textarea
                      rows={2}
                      value={newExceptionJust}
                      onChange={(e) => setNewExceptionJust(e.target.value)}
                      placeholder="Documenta por qué se solicita menos de 3 ofertas..."
                      className="w-full p-2.5 rounded-lg bg-[#262B38] text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-hidden"
                    />
                  </div>
                )}
                <div className="sm:col-span-2 flex items-center justify-between pt-1">
                  <span className="font-bold text-[#94A3B8]">Exigir Certificado Mill Test / Calidad</span>
                  <button
                    type="button"
                    onClick={() => setNewRequireMillTest((v) => !v)}
                    className={`px-3 py-1 rounded-lg font-bold text-[11px] cursor-pointer ${
                      newRequireMillTest ? 'bg-emerald-500/20 text-emerald-300' : 'bg-[#262B38] text-[#94A3B8]'
                    }`}
                  >
                    {newRequireMillTest ? 'Sí (Obligatorio)' : 'No'}
                  </button>
                </div>
              </div>

              {/* Proveedores Invitados */}
              {activeSuppliers.length > 0 && (
                <div className="bg-[#1E222B] p-3.5 rounded-xl space-y-2">
                  <div className="text-[11px] font-bold text-[#94A3B8] uppercase tracking-wider">Proveedores Invitados</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                    {activeSuppliers.map((sup: any) => {
                      const isHomol = Boolean(sup.legalApproved || sup.technicalApproved || sup.homologationStatus === 'HOMOLOGADO');
                      return (
                        <label key={sup.id} className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#262B38] cursor-pointer">
                          <span className="flex items-center gap-2 truncate">
                            <input
                              type="checkbox"
                              checked={newInvitedIds.includes(sup.id)}
                              onChange={() => toggleInvitedSupplier(sup.id)}
                              className="cursor-pointer"
                            />
                            <span className="truncate">{sup.name}</span>
                          </span>
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0 ${isHomol ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                            {isHomol ? 'Homologado' : 'No Homol.'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#262B38]">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl bg-[#262B38] text-[#94A3B8] hover:text-white font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void saveLicitacion(false)}
                className="px-4 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] font-bold cursor-pointer"
              >
                Guardar Licitación
              </button>
              <button
                type="button"
                onClick={() => void saveLicitacion(true)}
                className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0284C7]/90 text-white font-bold cursor-pointer"
              >
                Guardar y Abrir Comparador
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
