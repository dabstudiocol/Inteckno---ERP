import React, { useState, useMemo, useEffect } from 'react';
import {
  Calculator,
  Plus,
  Trash2,
  Lock,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Layers,
  Save,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import {
  Opportunity,
  ApuBudget,
  ApuChapter,
  ApuItem,
  ApuResourceLine,
  ApuResourceType,
  AiuConfig,
  GoNoGoCriterion,
  StageGateCheck,
} from '../../types';
import { formatCOP } from '../../core/services/trmService';

const DEFAULT_GATES: { stage: string; gateName: string }[] = [
  { stage: 'Calificación', gateName: 'Validación Go/No-Go ≥ Umbral' },
  { stage: 'Propuesta', gateName: 'APU / AIU y Costo Base Meta aprobados' },
  { stage: 'Negociación', gateName: 'Revisión jurídica de pólizas y términos' },
  { stage: 'Adjudicado', gateName: 'Versión de cotización congelada' },
];

const DEFAULT_CRITERIA: GoNoGoCriterion[] = [
  { id: 'c1', label: 'Alineación técnica con portafolio Inteckno', weight: 30, score: 0 },
  { id: 'c2', label: 'Capacidad financiera y Cupo RUP disponible', weight: 25, score: 0 },
  { id: 'c3', label: 'Margen esperado y condiciones de pago', weight: 25, score: 0 },
  { id: 'c4', label: 'Disponibilidad de cuadrilla y equipos críticos', weight: 20, score: 0 },
];

const LEGAL_GATE_ROLES = ['admin_sistemas', 'gerente_general', 'gerente_administrativa', 'oficial_cumplimiento'];

export const ApuAndGatesSection: React.FC = () => {
  const { opportunities, updateOpportunity, currentUser, notify } = useErp();
  const [selectedOppId, setSelectedOppId] = useState<string>(opportunities[0]?.id || '');
  const [activeSubTab, setActiveSubTab] = useState<'apu' | 'gates'>('apu');

  const selectedOpp: Opportunity | undefined = useMemo(
    () => opportunities.find((o) => o.id === selectedOppId) || opportunities[0],
    [opportunities, selectedOppId]
  );

  // APU State
  const [chapters, setChapters] = useState<ApuChapter[]>([]);
  const [aiu, setAiu] = useState<AiuConfig>({ adminPct: 12, unforeseenPct: 3, profitPct: 10 });

  // Go/No-Go & Gates State
  const [criteria, setCriteria] = useState<GoNoGoCriterion[]>(DEFAULT_CRITERIA);
  const [threshold, setThreshold] = useState<number>(70);
  const [gates, setGates] = useState<StageGateCheck[]>(
    DEFAULT_GATES.map((g) => ({ ...g, passed: false }))
  );

  useEffect(() => {
    if (!selectedOpp) return;
    if (selectedOpp.apuBudget) {
      setChapters(selectedOpp.apuBudget.chapters || []);
      setAiu(selectedOpp.apuBudget.aiu || { adminPct: 12, unforeseenPct: 3, profitPct: 10 });
    } else {
      setChapters([]);
      setAiu({ adminPct: 12, unforeseenPct: 3, profitPct: 10 });
    }
    if (selectedOpp.goNoGo) {
      setCriteria(selectedOpp.goNoGo.criteria);
      setThreshold(selectedOpp.goNoGo.threshold);
    } else {
      setCriteria(DEFAULT_CRITERIA);
      setThreshold(70);
    }
    if (selectedOpp.stageGates && selectedOpp.stageGates.length > 0) {
      setGates(selectedOpp.stageGates);
    } else {
      setGates(DEFAULT_GATES.map((g) => ({ ...g, passed: false })));
    }
  }, [selectedOpp?.id]);

  // Recalculate APU totals
  const computedChapters = useMemo(() => {
    return chapters.map((ch) => {
      const items = ch.items.map((it) => {
        const resources = it.resources.map((r) => {
          const factor = r.type === 'mano_obra' ? r.prestacionalFactor || 1.52 : 1;
          const waste = r.type === 'material' ? 1 + (r.wastePct || 0) / 100 : 1;
          const subtotal = r.performance * r.unitRate * factor * waste;
          return { ...r, subtotal };
        });
        const unitDirectCost = resources.reduce((s, r) => s + r.subtotal, 0);
        const totalDirectCost = unitDirectCost * (it.quantity || 0);
        return { ...it, resources, unitDirectCost, totalDirectCost };
      });
      const chapterDirectCost = items.reduce((s, it) => s + it.totalDirectCost, 0);
      return { ...ch, items, chapterDirectCost };
    });
  }, [chapters]);

  const directCostTotal = useMemo(
    () => computedChapters.reduce((s, ch) => s + ch.chapterDirectCost, 0),
    [computedChapters]
  );
  const adminVal = directCostTotal * (aiu.adminPct / 100);
  const unforeseenVal = directCostTotal * (aiu.unforeseenPct / 100);
  const profitVal = directCostTotal * (aiu.profitPct / 100);
  const indirectCostTotal = adminVal + unforeseenVal + profitVal;
  const costBudgetBaseline = directCostTotal + adminVal + unforeseenVal;
  const contractPrice = directCostTotal + indirectCostTotal;

  // Go/No-Go score
  const goNoGoScore = useMemo(() => {
    const totalWeight = criteria.reduce((s, c) => s + c.weight, 0) || 1;
    const weighted = criteria.reduce((s, c) => s + (c.score / 5) * c.weight, 0);
    return Math.round((weighted / totalWeight) * 100);
  }, [criteria]);

  const goNoGoDecision: 'GO' | 'NO_GO' = goNoGoScore >= threshold ? 'GO' : 'NO_GO';

  const handleAddChapter = () => {
    const idx = chapters.length + 1;
    setChapters([
      ...chapters,
      {
        id: `ch-${Date.now()}`,
        code: `CAP-${String(idx).padStart(2, '0')}`,
        name: `Capítulo ${idx}`,
        items: [],
        chapterDirectCost: 0,
      },
    ]);
  };

  const handleAddItem = (chapterId: string) => {
    setChapters(
      chapters.map((ch) =>
        ch.id !== chapterId
          ? ch
          : {
              ...ch,
              items: [
                ...ch.items,
                {
                  id: `it-${Date.now()}`,
                  code: `${ch.code}.${ch.items.length + 1}`,
                  description: '',
                  unit: 'UND',
                  quantity: 1,
                  resources: [],
                  unitDirectCost: 0,
                  totalDirectCost: 0,
                },
              ],
            }
      )
    );
  };

  const handleAddResource = (chapterId: string, itemId: string, type: ApuResourceType) => {
    const newRes: ApuResourceLine = {
      id: `res-${Date.now()}`,
      type,
      description: '',
      unit: type === 'mano_obra' ? 'h' : 'und',
      performance: 1,
      unitRate: 0,
      prestacionalFactor: type === 'mano_obra' ? 1.52 : undefined,
      wastePct: type === 'material' ? 5 : undefined,
      subtotal: 0,
    };
    setChapters(
      chapters.map((ch) =>
        ch.id !== chapterId
          ? ch
          : {
              ...ch,
              items: ch.items.map((it) =>
                it.id !== itemId ? it : { ...it, resources: [...it.resources, newRes] }
              ),
            }
      )
    );
  };

  const saveApu = async (freezeVersion = false) => {
    if (!selectedOpp) return;
    const prevVersions = selectedOpp.apuBudget?.frozenVersions || [];
    const nextVersions = freezeVersion
      ? [
          ...prevVersions,
          {
            id: `fv-${Date.now()}`,
            versionNumber: prevVersions.length + 1,
            frozenAt: new Date().toISOString(),
            frozenBy: currentUser?.name || 'Comercial',
            costBudgetBaseline,
            contractPrice,
            aiu,
            chaptersSnapshot: computedChapters,
          },
        ]
      : prevVersions;

    const budget: ApuBudget = {
      id: selectedOpp.apuBudget?.id || `apu-${selectedOpp.id}`,
      opportunityId: selectedOpp.id,
      currency: selectedOpp.currency || 'COP',
      chapters: computedChapters,
      aiu,
      directCostTotal,
      indirectCostTotal,
      costBudgetBaseline,
      contractPrice,
      frozenVersions: nextVersions,
      updatedAt: new Date().toISOString(),
    };

    await updateOpportunity(selectedOpp.id, {
      apuBudget: budget,
      estimatedValue: contractPrice > 0 ? contractPrice : selectedOpp.estimatedValue,
    });
    notify(
      'success',
      'APU / AIU',
      freezeVersion
        ? `Versión v${nextVersions.length} congelada e inmutable para ${selectedOpp.code}`
        : `Presupuesto APU/AIU guardado en ${selectedOpp.code}`
    );
  };

  const saveGatesAndGoNoGo = async () => {
    if (!selectedOpp) return;
    await updateOpportunity(selectedOpp.id, {
      stageGates: gates,
      goNoGo: {
        criteria,
        totalScore: goNoGoScore,
        threshold,
        decision: goNoGoDecision,
        evaluatedAt: new Date().toISOString(),
        evaluatedBy: currentUser?.name || 'Comercial',
      },
    });
    notify('success', 'Stage Gates & Go/No-Go', `Scoring (${goNoGoScore}/100 - ${goNoGoDecision}) guardado`);
  };

  if (opportunities.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 text-sm">
        No hay oportunidades registradas en el CRM. Crea una oportunidad primero para formular su APU/AIU y Stage Gates.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Selector de Oportunidad y Sub-tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap min-w-[280px] flex-1 max-w-xl">
          <label className="text-xs font-bold text-slate-600 uppercase shrink-0">Oportunidad:</label>
          <div className="flex-1 min-w-[220px]">
            <CreatableSelect
              value={selectedOpp?.id || ''}
              onChange={(val) => setSelectedOppId(val)}
              options={opportunities.map((o) => ({
                id: o.id,
                name: `${o.code} — ${o.title} (${o.clientName})`,
              }))}
              placeholder="Seleccionar oportunidad..."
              allowCustomText={false}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('apu')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'apu'
                ? 'bg-[#0B1E38] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Calculator size={14} />
            Motor APU / AIU
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('gates')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'gates'
                ? 'bg-[#0B1E38] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck size={14} />
            Stage Gates & Go/No-Go
          </button>
        </div>
      </div>

      {activeSubTab === 'apu' ? (
        <div className="space-y-4">
          {/* Resumen Financiero APU: Costo Base Meta vs Precio Contractual */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold text-slate-500 uppercase">Costo Directo</p>
              <p className="text-lg font-extrabold text-slate-800 mt-1">{formatCOP(directCostTotal)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold text-slate-500 uppercase">Costo Base Meta (Sin Utilidad)</p>
              <p className="text-lg font-extrabold text-[#00668F] mt-1">{formatCOP(costBudgetBaseline)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-bold text-slate-500 uppercase">Precio Venta Contractual (AIU)</p>
              <p className="text-lg font-extrabold text-emerald-700 mt-1">{formatCOP(contractPrice)}</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col justify-between gap-2">
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <label className="font-bold text-slate-600">
                  A %
                  <input
                    type="number"
                    value={aiu.adminPct || ''}
                    placeholder="0"
                    onChange={(e) => setAiu({ ...aiu, adminPct: Number(e.target.value) || 0 })}
                    className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 text-xs font-bold"
                  />
                </label>
                <label className="font-bold text-slate-600">
                  I %
                  <input
                    type="number"
                    value={aiu.unforeseenPct || ''}
                    placeholder="0"
                    onChange={(e) => setAiu({ ...aiu, unforeseenPct: Number(e.target.value) || 0 })}
                    className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 text-xs font-bold"
                  />
                </label>
                <label className="font-bold text-slate-600">
                  U %
                  <input
                    type="number"
                    value={aiu.profitPct || ''}
                    placeholder="0"
                    onChange={(e) => setAiu({ ...aiu, profitPct: Number(e.target.value) || 0 })}
                    className="w-full mt-0.5 px-2 py-1 rounded border border-slate-200 text-xs font-bold"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Barra de acciones APU */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleAddChapter}
              className="px-3.5 py-2 bg-[#00668F] hover:bg-[#005073] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              Agregar Capítulo APU
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => saveApu(false)}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Save size={14} />
                Guardar Borrador APU
              </button>
              <button
                type="button"
                onClick={() => saveApu(true)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Lock size={14} />
                Congelar Versión Cotización
              </button>
            </div>
          </div>

          {/* Capítulos e Ítems */}
          {computedChapters.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 text-xs">
              Sin capítulos APU. Haz clic en <strong>Agregar Capítulo APU</strong> para iniciar el desglose de precios unitarios.
            </div>
          ) : (
            computedChapters.map((ch) => (
              <div key={ch.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                <div className="bg-[#0B1E38] text-white px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Layers size={15} />
                    <input
                      value={ch.name}
                      onChange={(e) =>
                        setChapters(chapters.map((c) => (c.id === ch.id ? { ...c, name: e.target.value } : c)))
                      }
                      className="bg-transparent border-b border-white/30 text-xs font-bold text-white focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-bold">{formatCOP(ch.chapterDirectCost)}</span>
                    <button
                      type="button"
                      onClick={() => handleAddItem(ch.id)}
                      className="px-2.5 py-1 bg-white/15 hover:bg-white/25 rounded-lg text-[11px] font-bold cursor-pointer"
                    >
                      + Ítem
                    </button>
                    <button
                      type="button"
                      onClick={() => setChapters(chapters.filter((c) => c.id !== ch.id))}
                      className="text-red-300 hover:text-red-100 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="p-3 space-y-3">
                  {ch.items.map((it) => (
                    <div key={it.id} className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/50">
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
                        <input
                          value={it.description}
                          placeholder="Descripción del ítem APU..."
                          onChange={(e) =>
                            setChapters(
                              chapters.map((c) =>
                                c.id !== ch.id
                                  ? c
                                  : {
                                      ...c,
                                      items: c.items.map((x) =>
                                        x.id === it.id ? { ...x, description: e.target.value } : x
                                      ),
                                    }
                              )
                            )
                          }
                          className="md:col-span-6 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        />
                        <input
                          value={it.unit}
                          placeholder="UND"
                          onChange={(e) =>
                            setChapters(
                              chapters.map((c) =>
                                c.id !== ch.id
                                  ? c
                                  : {
                                      ...c,
                                      items: c.items.map((x) =>
                                        x.id === it.id ? { ...x, unit: e.target.value } : x
                                      ),
                                    }
                              )
                            )
                          }
                          className="md:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        />
                        <input
                          type="number"
                          value={it.quantity || ''}
                          placeholder="Cant."
                          onChange={(e) =>
                            setChapters(
                              chapters.map((c) =>
                                c.id !== ch.id
                                  ? c
                                  : {
                                      ...c,
                                      items: c.items.map((x) =>
                                        x.id === it.id ? { ...x, quantity: Number(e.target.value) || 0 } : x
                                      ),
                                    }
                              )
                            )
                          }
                          className="md:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs bg-white text-right"
                        />
                        <div className="md:col-span-2 text-right text-xs font-extrabold text-slate-800">
                          {formatCOP(it.totalDirectCost)}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(['mano_obra', 'material', 'equipo', 'subcontrato'] as ApuResourceType[]).map((rt) => (
                          <button
                            key={rt}
                            type="button"
                            onClick={() => handleAddResource(ch.id, it.id, rt)}
                            className="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:border-[#00668F] text-[10px] font-bold text-slate-700 cursor-pointer"
                          >
                            + {rt.replace('_', ' ')}
                          </button>
                        ))}
                      </div>

                      {it.resources.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          {it.resources.map((r) => (
                            <div key={r.id} className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-center text-[11px]">
                              <span className="md:col-span-2 font-bold uppercase text-slate-500">{r.type}</span>
                              <input
                                value={r.description}
                                placeholder="Recurso / cuadrilla / insumo..."
                                onChange={(e) =>
                                  setChapters(
                                    chapters.map((c) =>
                                      c.id !== ch.id
                                        ? c
                                        : {
                                            ...c,
                                            items: c.items.map((x) =>
                                              x.id !== it.id
                                                ? x
                                                : {
                                                    ...x,
                                                    resources: x.resources.map((res) =>
                                                      res.id === r.id ? { ...res, description: e.target.value } : res
                                                    ),
                                                  }
                                            ),
                                          }
                                    )
                                  )
                                }
                                className="md:col-span-4 px-2 py-1 rounded border border-slate-200 bg-white"
                              />
                              <input
                                type="number"
                                value={r.performance || ''}
                                placeholder="Rend."
                                onChange={(e) =>
                                  setChapters(
                                    chapters.map((c) =>
                                      c.id !== ch.id
                                        ? c
                                        : {
                                            ...c,
                                            items: c.items.map((x) =>
                                              x.id !== it.id
                                                ? x
                                                : {
                                                    ...x,
                                                    resources: x.resources.map((res) =>
                                                      res.id === r.id
                                                        ? { ...res, performance: Number(e.target.value) || 0 }
                                                        : res
                                                    ),
                                                  }
                                            ),
                                          }
                                    )
                                  )
                                }
                                className="md:col-span-2 px-2 py-1 rounded border border-slate-200 bg-white text-right"
                              />
                              <input
                                type="number"
                                value={r.unitRate || ''}
                                placeholder="Tarifa"
                                onChange={(e) =>
                                  setChapters(
                                    chapters.map((c) =>
                                      c.id !== ch.id
                                        ? c
                                        : {
                                            ...c,
                                            items: c.items.map((x) =>
                                              x.id !== it.id
                                                ? x
                                                : {
                                                    ...x,
                                                    resources: x.resources.map((res) =>
                                                      res.id === r.id
                                                        ? { ...res, unitRate: Number(e.target.value) || 0 }
                                                        : res
                                                    ),
                                                  }
                                            ),
                                          }
                                    )
                                  )
                                }
                                className="md:col-span-2 px-2 py-1 rounded border border-slate-200 bg-white text-right"
                              />
                              <span className="md:col-span-2 text-right font-bold text-slate-700">
                                {formatCOP(r.subtotal)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}

          {/* Versiones Congeladas */}
          {selectedOpp?.apuBudget?.frozenVersions && selectedOpp.apuBudget.frozenVersions.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <h4 className="text-xs font-extrabold text-slate-800 uppercase mb-2">
                Versiones Congeladas Inmutables ({selectedOpp.apuBudget.frozenVersions.length})
              </h4>
              <div className="space-y-1.5">
                {selectedOpp.apuBudget.frozenVersions.map((fv) => (
                  <div
                    key={fv.id}
                    className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <span className="font-bold text-slate-700">
                      v{fv.versionNumber} — {new Date(fv.frozenAt).toLocaleString()} ({fv.frozenBy})
                    </span>
                    <span className="font-extrabold text-emerald-700">
                      Meta: {formatCOP(fv.costBudgetBaseline)} | Venta: {formatCOP(fv.contractPrice)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Scoring Go / No-Go */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-slate-800 uppercase">Scoring Go / No-Go Parametrizable</h4>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                  goNoGoDecision === 'GO' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                }`}
              >
                {goNoGoScore}/100 — {goNoGoDecision}
              </span>
            </div>

            <div className="space-y-2">
              {criteria.map((c) => (
                <div key={c.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                  <span className="col-span-7 font-medium text-slate-700">{c.label}</span>
                  <input
                    type="number"
                    value={c.weight || ''}
                    placeholder="Peso %"
                    onChange={(e) =>
                      setCriteria(
                        criteria.map((x) => (x.id === c.id ? { ...x, weight: Number(e.target.value) || 0 } : x))
                      )
                    }
                    className="col-span-2 px-2 py-1 rounded border border-slate-200 text-right"
                  />
                  <div className="col-span-3">
                    <CreatableSelect
                      value={String(c.score ?? 0)}
                      onChange={(val) =>
                        setCriteria(
                          criteria.map((x) => (x.id === c.id ? { ...x, score: Number(val) || 0 } : x))
                        )
                      }
                      options={[0, 1, 2, 3, 4, 5].map((n) => ({
                        id: String(n),
                        name: n === 0 ? '0 / 5 (Sin calificar)' : `${n} / 5`,
                      }))}
                      allowCustomText={false}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
              <label className="font-bold text-slate-600">
                Umbral mínimo GO (%):
                <input
                  type="number"
                  value={threshold || ''}
                  placeholder="70"
                  onChange={(e) => setThreshold(Number(e.target.value) || 0)}
                  className="ml-2 w-16 px-2 py-1 rounded border border-slate-200 text-right font-bold"
                />
              </label>
            </div>
          </div>

          {/* Stage Gates */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <h4 className="text-xs font-extrabold text-slate-800 uppercase">Stage Gates Obligatorios</h4>
            <div className="space-y-2">
              {gates.map((g, idx) => {
                const isLegalGate = g.stage === 'Negociación' || g.gateName.toLowerCase().includes('jurídica');
                const isApuGate =
                  g.stage === 'Propuesta' ||
                  g.stage === 'Adjudicado' ||
                  g.gateName.toLowerCase().includes('apu') ||
                  g.gateName.toLowerCase().includes('congelada');
                const isGoNoGoGate = g.stage === 'Calificación' || g.gateName.toLowerCase().includes('go/no-go');
                const canToggleLegal = !isLegalGate || LEGAL_GATE_ROLES.includes(currentUser.role);
                const hasFrozenApu = (selectedOpp?.apuBudget?.frozenVersions?.length || 0) > 0;

                return (
                  <label
                    key={g.stage}
                    className={`flex items-center justify-between p-2.5 rounded-xl border border-slate-200 bg-slate-50/60 ${
                      canToggleLegal ? 'cursor-pointer' : 'opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={g.passed}
                        disabled={!canToggleLegal}
                        onChange={(e) => {
                          const nextVal = e.target.checked;
                          if (nextVal && isLegalGate && !canToggleLegal) {
                            notify(
                              'urgent',
                              'SoD Bloqueado',
                              'Solo Gerencia o el Oficial de Cumplimiento pueden aprobar la revisión jurídica.'
                            );
                            return;
                          }
                          if (nextVal && isApuGate && !hasFrozenApu) {
                            notify(
                              'warning',
                              'Versión Congelada Requerida',
                              'Congela primero una versión del APU/AIU antes de aprobar este Stage Gate.'
                            );
                            return;
                          }
                          if (nextVal && isGoNoGoGate && goNoGoDecision !== 'GO') {
                            notify(
                              'warning',
                              'Scoring Go/No-Go Insuficiente',
                              `El puntaje actual (${goNoGoScore}/100) debe superar el umbral (${threshold}%) para aprobar este gate.`
                            );
                            return;
                          }
                          setGates(
                            gates.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    passed: nextVal,
                                    checkedAt: new Date().toISOString(),
                                    checkedBy: currentUser?.name || 'Comercial',
                                  }
                                : x
                            )
                          );
                        }}
                        className="rounded"
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-800">{g.stage}</p>
                        <p className="text-[11px] text-slate-500">{g.gateName}</p>
                        {isLegalGate && !canToggleLegal && (
                          <p className="text-[10px] text-amber-700 font-semibold">
                            SoD: Solo Gerencia u Oficial de Cumplimiento
                          </p>
                        )}
                      </div>
                    </div>
                    {g.passed ? (
                      <CheckCircle2 size={16} className="text-emerald-600" />
                    ) : (
                      <AlertTriangle size={16} className="text-amber-500" />
                    )}
                  </label>
                );
              })}
            </div>

            <button
              type="button"
              onClick={saveGatesAndGoNoGo}
              className="w-full py-2.5 bg-[#00668F] hover:bg-[#005073] text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              Guardar Stage Gates & Go/No-Go
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
