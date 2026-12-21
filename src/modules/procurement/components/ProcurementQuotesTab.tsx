import React, { useEffect, useState } from 'react';
import { Scale, Plus, HelpCircle, Search, X } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { subscribeGranularCollection, saveGranularRecord } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { formatCOP } from '../../../core/services/trmService';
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
  onOpenComparator: () => void;
}

export const ProcurementQuotesTab: React.FC<Props> = ({ onOpenComparator }) => {
  const { projects, requisitions, navigateWithContext, currentUser, notify } = useErp();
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

  useEffect(() => {
    return subscribeGranularCollection<ComparativeQuoteRecord>(
      COLECCIONES_V3.cuadrosComparativos,
      (rows) => setRecords(rows.filter((r) => !r.isDeleted))
    );
  }, []);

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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDesc.trim()) {
      notify('urgent', 'Descripción requerida', 'Ingresa la descripción o paquete a licitar.');
      return;
    }
    const seq = String(records.length + 1).padStart(3, '0');
    const code = `LIC-${new Date().getFullYear()}-${seq}`;
    const req = requisitions.find((r) => r.id === newReqId);
    const prj = projects.find((p) => p.code === newProjectCode);

    const payload: ComparativeQuoteRecord = JSON.parse(
      JSON.stringify({
        id: `CC-${Date.now()}`,
        code,
        projectId: prj?.id || '',
        projectCode: newProjectCode || 'OFICINA-ADMIN',
        requisitionId: req?.id || '',
        solpedNumber: req?.reqNumber || '',
        description: newDesc.trim(),
        offersCount: 0,
        targetOffers: 3,
        baseBudgetCOP: Number(newBudgetCOP) || 0,
        bestOfferCOP: 0,
        dueDate: newDueDate || '',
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
    setShowCreateModal(false);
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
            <span>? Ayuda / Políticas</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#0284C7] hover:bg-[#0284C7]/90 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>+ Nueva Licitación / Comparativo</span>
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
            <p className="text-xs text-[#94A3B8]">Crea tu primera licitación real haciendo clic en “+ Nueva Licitación / Comparativo”.</p>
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
                        onClick={onOpenComparator}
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
          <form onSubmit={handleCreate} className="w-[95vw] max-w-xl bg-[#161920] rounded-2xl p-6 space-y-4 text-xs text-[#F8FAFC]">
            <div className="flex items-center justify-between pb-2 border-b border-[#262B38]">
              <h4 className="text-sm font-bold">Nueva Licitación / Cuadro Comparativo</h4>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 rounded-lg bg-[#262B38] text-[#94A3B8] hover:text-white cursor-pointer">
                <X size={15} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              <div>
                <label className="block font-bold text-[#94A3B8] mb-1">Proyecto / Centro de Costos</label>
                <CreatableSelect
                  options={projects.map((p) => ({ value: p.code, label: `${p.code} — ${p.name}` }))}
                  value={newProjectCode}
                  onChange={(val) => setNewProjectCode(val || '')}
                  placeholder="Seleccionar..."
                />
              </div>
              <div>
                <label className="block font-bold text-[#94A3B8] mb-1">SOLPED Origen (opcional)</label>
                <CreatableSelect
                  options={requisitions.map((r) => ({ value: r.id, label: r.reqNumber }))}
                  value={newReqId}
                  onChange={(val) => setNewReqId(val || '')}
                  placeholder="Seleccionar SOLPED..."
                />
              </div>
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
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl bg-[#262B38] text-[#94A3B8] hover:text-white font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0284C7]/90 text-white font-bold cursor-pointer"
              >
                Guardar Licitación
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
