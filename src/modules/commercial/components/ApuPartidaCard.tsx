import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import {
  COLECCIONES_V3,
  type CatalogoMaquinariaItem,
  type CatalogoSubcontratoItem,
} from '../../../core/services/spanishSchemaV3';
import { calcularCostoHoraColaborador, type ItemApu } from '../../../core/services/apuEngine';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

const formatCOP = (v: number) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(v) || 0);

const safeLower = (v: unknown) => String(v ?? '').trim().toLowerCase();

interface ApuPartidaCardProps {
  item: ItemApu;
  cIdx: number;
  iIdx: number;
  products: any[];
  jobPositions: any[];
  employees: any[];
  catalogoMaquinaria: CatalogoMaquinariaItem[];
  catalogoSubcontratos: CatalogoSubcontratoItem[];
  onUpdateItem: (cIdx: number, iIdx: number, updater: (draft: ItemApu) => void) => void;
  onRequestDeleteItem: (cIdx: number, iIdx: number, label: string) => void;
  notify?: (type: 'success' | 'warning' | 'urgent' | 'info', title: string, message: string) => void;
}

export const ApuPartidaCard: React.FC<ApuPartidaCardProps> = ({
  item: it,
  cIdx,
  iIdx,
  products,
  jobPositions,
  employees,
  catalogoMaquinaria,
  catalogoSubcontratos,
  onUpdateItem,
  onRequestDeleteItem,
  notify,
}) => {
  const [fMat, setFMat] = useState({ nombre: '', unidad: 'und', cantidad: 1, valorUnitario: 0 });
  const [fMaq, setFMaq] = useState({ nombre: '', unidad: 'día', cantidad: 1, valorUnitario: 0, esPorcentaje: false, porcentajeBase: 5 });
  const [fSub, setFSub] = useState({ nombre: '', unidad: 'gl', cantidad: 1, valorUnitario: 0 });
  const [selectedCargoId, setSelectedCargoId] = useState('');
  const [newSupuesto, setNewSupuesto] = useState('');

  const getColaboradoresPorCargo = (cargo: any) => {
    if (!cargo) return [];
    const cargoTitle = safeLower(cargo.title || cargo.nombre);
    return employees.filter((e: any) => {
      if (e.status === 'Inactivo' || e.activo === false) return false;
      const empCargo = safeLower(e.cargoNombre || e.cargo || e.position || e.role);
      return (e.cargoId && e.cargoId === cargo.id) || (cargoTitle && empCargo === cargoTitle);
    });
  };

  const renderSection = (
    num: string,
    title: string,
    subtotalLabel: string,
    subtotalVal: number,
    filterFn: (ins: any) => boolean,
    headerExtra: React.ReactNode,
    captureBar: React.ReactNode,
    isMaquinaria = false
  ) => {
    const rows = (it.insumos || []).map((ins, insIdx) => ({ ins, insIdx })).filter(({ ins }) => filterFn(ins));
    return (
      <div className="rounded-xl overflow-hidden bg-[#161920]">
        <div className="bg-[#262B38] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-5 h-5 rounded-lg bg-[#0284C7] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
              {num}
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-white">{title}</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#323846] text-slate-300">
              {rows.length}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">{headerExtra}</div>
        </div>

        <div className="px-4 py-2 overflow-x-auto">
          {rows.length === 0 ? (
            <div className="text-[11px] text-slate-500 py-2">Sin ítems registrados en esta sección</div>
          ) : (
            <table className="w-full text-[11px] text-left">
              <thead>
                <tr className="text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-1.5 pr-2">Descripción</th>
                  <th className="py-1.5 px-2 text-center w-20">Unidad</th>
                  <th className="py-1.5 px-2 text-right w-28">{isMaquinaria ? 'Cantidad / Base' : 'Cantidad'}</th>
                  <th className="py-1.5 px-2 text-right w-28">{isMaquinaria ? 'P. unit. / %' : 'P. unit. (COP)'}</th>
                  <th className="py-1.5 px-2 text-right w-28">Subtotal (COP)</th>
                  <th className="py-1.5 pl-2 text-center w-12">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {rows.map(({ ins, insIdx }) => (
                  <tr key={insIdx} className="text-slate-200">
                    <td className="py-1.5 pr-2 font-medium text-white">
                      {ins.tipo === 'mano_obra'
                        ? `${ins.cargoNombre || ins.descripcion} · ${ins.colaboradorNombre || 'Tarifa base del cargo'}`
                        : ins.descripcion}
                    </td>
                    <td className="py-1.5 px-2 text-center text-slate-400">{ins.unidad}</td>
                    <td className="py-1.5 px-2 text-right">
                      {ins.esPorcentaje ? (
                        <span className="text-sky-300 font-medium">{formatCOP(it.subtotalManoObra || 0)}</span>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={ins.rendimiento || ''}
                          onChange={(e) =>
                            onUpdateItem(cIdx, iIdx, (draft) => {
                              draft.insumos[insIdx].rendimiento = Number(e.target.value) || 0;
                            })
                          }
                          className="w-20 px-2 py-1 rounded-xl bg-[#323846] hover:bg-[#3A4152] text-white text-right text-[11px] focus:outline-none"
                        />
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      {ins.esPorcentaje ? (
                        <span className="text-sky-300 font-semibold">{ins.porcentajeBase}%</span>
                      ) : (
                        <input
                          type="number"
                          min="0"
                          value={ins.valorUnitario || ''}
                          onChange={(e) =>
                            onUpdateItem(cIdx, iIdx, (draft) => {
                              draft.insumos[insIdx].valorUnitario = Number(e.target.value) || 0;
                            })
                          }
                          className="w-24 px-2 py-1 rounded-xl bg-[#323846] hover:bg-[#3A4152] text-white text-right text-[11px] focus:outline-none"
                        />
                      )}
                    </td>
                    <td className="py-1.5 px-2 text-right font-bold text-white">{formatCOP(ins.subtotal)}</td>
                    <td className="py-1.5 pl-2 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateItem(cIdx, iIdx, (draft) => {
                            draft.insumos.splice(insIdx, 1);
                          })
                        }
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="px-4 pb-3 pt-1 flex flex-wrap items-end gap-2.5">{captureBar}</div>

        <div className="bg-[#262B38]/60 px-4 py-2 flex justify-end text-xs font-bold text-[#F97316]">
          {subtotalLabel}: {formatCOP(subtotalVal)}
        </div>
      </div>
    );
  };

  return (
    <div className="bg-[#1E222B] rounded-2xl p-5 space-y-5">
      {/* Encabezado de Partida */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-2.5 flex-1 min-w-0">
          <span className="text-xs font-bold text-[#0284C7] pb-2 shrink-0">{it.codigo}</span>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs text-slate-400 font-medium mb-1">Descripción de la Partida</label>
            <input
              type="text"
              value={it.descripcion}
              onChange={(e) =>
                onUpdateItem(cIdx, iIdx, (draft) => {
                  draft.descripcion = e.target.value;
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#323846] hover:bg-[#3A4152] text-white text-xs focus:outline-none"
            />
          </div>
          <div className="w-24">
            <label className="block text-xs text-slate-400 font-medium mb-1">Cantidad</label>
            <input
              type="number"
              min="0"
              value={it.cantidad || ''}
              onChange={(e) =>
                onUpdateItem(cIdx, iIdx, (draft) => {
                  draft.cantidad = Number(e.target.value) || 0;
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-[#323846] hover:bg-[#3A4152] text-white text-right text-xs focus:outline-none"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <div className="bg-[#262B38] px-3.5 py-2 rounded-xl text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Valor Unitario</div>
            <div className="text-xs font-bold text-white">{formatCOP(it.valorUnitario)}</div>
          </div>
          <div className="bg-[#262B38] px-3.5 py-2 rounded-xl text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Total Partida</div>
            <div className="text-xs font-bold text-[#F97316]">{formatCOP(it.valorTotal)}</div>
          </div>
          <button
            type="button"
            onClick={() => onRequestDeleteItem(cIdx, iIdx, `${it.codigo} ${it.descripcion}`)}
            className="p-2 rounded-xl bg-[#323846] hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Cinta horizontal de 5 Parámetros Técnicos */}
      <div className="bg-[#161920] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="text-xs text-slate-400 font-medium mb-1 block">Unidad</label>
          <CreatableSelect
            value={it.unidad}
            onChange={(val) =>
              onUpdateItem(cIdx, iIdx, (draft) => {
                draft.unidad = val || 'und';
              })
            }
            options={[
              { id: 'gl', name: 'gl' },
              { id: 'm²', name: 'm²' },
              { id: 'm³', name: 'm³' },
              { id: 'ml', name: 'ml' },
              { id: 'und', name: 'und' },
              { id: 'kg', name: 'kg' },
              { id: 'h', name: 'h' },
              { id: 'día', name: 'día' },
            ]}
            inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 font-medium mb-1 block">Cuadrilla</label>
          <input
            type="text"
            value={it.cuadrilla || ''}
            placeholder="1 Sup + 2 Téc"
            onChange={(e) =>
              onUpdateItem(cIdx, iIdx, (draft) => {
                draft.cuadrilla = e.target.value;
              })
            }
            className="w-full px-3 py-2 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-xs focus:outline-none"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 font-medium mb-1 block">Jornada (h)</label>
          <input
            type="number"
            min="0"
            value={it.jornadaHoras || ''}
            placeholder="8"
            onChange={(e) =>
              onUpdateItem(cIdx, iIdx, (draft) => {
                draft.jornadaHoras = Number(e.target.value) || 0;
              })
            }
            className="w-full px-3 py-2 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-xs focus:outline-none"
          />
        </div>
        <div>
          <label className="text-xs text-slate-400 font-medium mb-1 block">Rendimiento adoptado</label>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={it.rendimiento || ''}
              placeholder="17.00"
              onChange={(e) =>
                onUpdateItem(cIdx, iIdx, (draft) => {
                  draft.rendimiento = e.target.value;
                })
              }
              className="w-full px-3 py-2 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-xs focus:outline-none"
            />
            <span className="text-[11px] text-slate-400 shrink-0">/jornada</span>
          </div>
        </div>
        <div>
          <label className="text-xs text-slate-400 font-medium mb-1 block">Consumo M.O.</label>
          <input
            type="text"
            value={it.consumoMO || ''}
            placeholder="0.471 h/und"
            onChange={(e) =>
              onUpdateItem(cIdx, iIdx, (draft) => {
                draft.consumoMO = e.target.value;
              })
            }
            className="w-full px-3 py-2 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-xs focus:outline-none"
          />
        </div>
      </div>

      {/* 4 Secciones Apiladas Verticalmente en Orden de Ingeniería */}
      <div className="space-y-4">
        {renderSection(
          '1',
          'MATERIALES Y SUMINISTROS',
          'Subtotal materiales',
          it.subtotalMateriales || 0,
          (ins) => ins.tipo === 'material',
          <div className="w-64">
            <CreatableSelect
              value=""
              onChange={(val) => {
                const prod = products.find((p) => p.id === val);
                if (!prod) return;
                const cost = Number((prod as any).unitCost || (prod as any).cost || 0);
                onUpdateItem(cIdx, iIdx, (draft) => {
                  draft.insumos.push({
                    tipo: 'material',
                    referenciaId: prod.id,
                    descripcion: prod.name,
                    unidad: (prod as any).unit || 'und',
                    rendimiento: 1,
                    valorUnitario: cost,
                    subtotal: cost,
                  });
                });
              }}
              options={products.slice(0, 80).map((p) => ({ id: p.id, name: `${p.sku} — ${p.name}` }))}
              placeholder="+ Catálogo productos"
              inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
            />
          </div>,
          <>
            <input
              type="text"
              value={fMat.nombre}
              onChange={(e) => setFMat((p) => ({ ...p, nombre: e.target.value }))}
              placeholder="Escribir material manual..."
              className="flex-1 min-w-[180px] px-3 py-2 bg-[#323846] text-white rounded-xl text-xs focus:outline-none"
            />
            <input
              type="text"
              value={fMat.unidad}
              onChange={(e) => setFMat((p) => ({ ...p, unidad: e.target.value }))}
              placeholder="Und"
              className="w-20 px-2.5 py-2 bg-[#323846] text-white rounded-xl text-xs focus:outline-none"
            />
            <input
              type="number"
              min="0"
              value={fMat.cantidad || ''}
              onChange={(e) => setFMat((p) => ({ ...p, cantidad: Number(e.target.value) || 0 }))}
              placeholder="Cant."
              className="w-20 px-2.5 py-2 bg-[#323846] text-white rounded-xl text-xs text-right focus:outline-none"
            />
            <input
              type="number"
              min="0"
              value={fMat.valorUnitario || ''}
              onChange={(e) => setFMat((p) => ({ ...p, valorUnitario: Number(e.target.value) || 0 }))}
              placeholder="P. unit."
              className="w-28 px-2.5 py-2 bg-[#323846] text-white rounded-xl text-xs text-right focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!fMat.nombre.trim()) return;
                onUpdateItem(cIdx, iIdx, (draft) => {
                  draft.insumos.push({
                    tipo: 'material',
                    descripcion: fMat.nombre.trim(),
                    unidad: fMat.unidad || 'und',
                    rendimiento: fMat.cantidad || 1,
                    valorUnitario: fMat.valorUnitario || 0,
                    subtotal: (fMat.cantidad || 1) * (fMat.valorUnitario || 0),
                  });
                });
                setFMat({ nombre: '', unidad: 'und', cantidad: 1, valorUnitario: 0 });
              }}
              className="px-3.5 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              + Añadir
            </button>
          </>
        )}

        {renderSection(
          '2',
          'MANO DE OBRA',
          'Subtotal mano de obra',
          it.subtotalManoObra || 0,
          (ins) => ins.tipo === 'mano_obra',
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <CreatableSelect
                value={selectedCargoId}
                onChange={(val) => setSelectedCargoId(val)}
                options={jobPositions.map((j) => ({ id: j.id, name: `${j.title} (${getColaboradoresPorCargo(j).length})` }))}
                placeholder="+ Seleccionar cargo"
                inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
              />
            </div>
            <div className="w-60">
              {(() => {
                const selCargo = jobPositions.find((j) => j.id === selectedCargoId);
                const linkedColabs = getColaboradoresPorCargo(selCargo);
                const tarifaCargo = calcularCostoHoraColaborador(null, selCargo);
                const personaOptions = selCargo
                  ? [
                      { id: '__BASE__', name: `Tarifa base del cargo (${formatCOP(tarifaCargo)}/h)` },
                      ...linkedColabs.map((c: any) => ({
                        id: c.id,
                        name: `${c.name || c.nombre} · ${formatCOP(calcularCostoHoraColaborador(c, selCargo))}/h`,
                      })),
                    ]
                  : [];
                return (
                  <CreatableSelect
                    value=""
                    disabled={!selCargo}
                    onChange={(val) => {
                      if (!selCargo || !val) return;
                      const isBase = val === '__BASE__';
                      const colab = isBase ? null : linkedColabs.find((c: any) => c.id === val);
                      const rate = calcularCostoHoraColaborador(colab, selCargo);
                      onUpdateItem(cIdx, iIdx, (draft) => {
                        const newInsumo: any = {
                          tipo: 'mano_obra',
                          referenciaId: selCargo.id,
                          cargoId: selCargo.id,
                          cargoNombre: selCargo.title,
                          descripcion: selCargo.title,
                          unidad: 'h',
                          rendimiento: 1,
                          valorUnitario: rate,
                          subtotal: rate,
                        };
                        if (colab) {
                          newInsumo.colaboradorId = colab.id;
                          newInsumo.colaboradorNombre = colab.name;
                        }
                        draft.insumos.push(newInsumo);
                      });
                      setSelectedCargoId('');
                    }}
                    options={personaOptions}
                    placeholder={selCargo ? 'Seleccionar colaborador' : 'Elige un cargo'}
                    inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
                  />
                );
              })()}
            </div>
          </div>,
          <div className="text-[11px] text-slate-400">Selecciona un cargo y colaborador arriba para añadir horas de Mano de Obra.</div>
        )}

        {renderSection(
          '3',
          'MAQUINARIA, EQUIPOS Y HERRAMIENTA',
          'Subtotal maquinaria y herramienta',
          it.subtotalMaquinaria || 0,
          (ins) => ins.tipo === 'maquinaria' || ins.tipo === 'equipo_herramienta',
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <CreatableSelect
                value=""
                onChange={(val) => {
                  const eq = catalogoMaquinaria.find((m) => m.id === val);
                  if (!eq) return;
                  onUpdateItem(cIdx, iIdx, (draft) => {
                    draft.insumos.push({
                      tipo: 'maquinaria',
                      referenciaId: eq.id,
                      descripcion: eq.nombre,
                      unidad: eq.unidad || 'día',
                      rendimiento: 1,
                      valorUnitario: Number(eq.valorUnitario || 0),
                      subtotal: Number(eq.valorUnitario || 0),
                    });
                  });
                }}
                options={catalogoMaquinaria.map((m) => ({ id: m.id, name: `${m.nombre} (${formatCOP(m.valorUnitario)}/${m.unidad})` }))}
                placeholder="+ Catálogo maquinaria"
                inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                const db = getFirebaseDb();
                if (!db || !fMaq.nombre.trim()) return;
                const id = `MAQ-${Date.now()}`;
                await setDoc(doc(db, COLECCIONES_V3.catalogoMaquinaria, id), {
                  id,
                  codigo: id,
                  nombre: fMaq.nombre.trim(),
                  unidad: fMaq.unidad || 'día',
                  valorUnitario: fMaq.valorUnitario || 0,
                  categoria: 'Maquinaria y Equipo',
                  actualizadoEn: new Date().toISOString(),
                });
                notify?.('success', 'Catálogo actualizado', `${fMaq.nombre.trim()} guardado en catálogo.`);
              }}
              className="bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] text-xs px-3 py-2 rounded-xl cursor-pointer"
            >
              Guardar en catálogo
            </button>
          </div>,
          <>
            <div className="flex items-center gap-1 bg-[#262B38] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setFMaq((p) => ({ ...p, esPorcentaje: false }))}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer ${!fMaq.esPorcentaje ? 'bg-[#0284C7] text-white' : 'text-slate-300'}`}
              >
                Valor Fijo ($)
              </button>
              <button
                type="button"
                onClick={() => setFMaq((p) => ({ ...p, esPorcentaje: true }))}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium cursor-pointer ${fMaq.esPorcentaje ? 'bg-[#0284C7] text-white' : 'text-slate-300'}`}
              >
                % sobre Mano de Obra
              </button>
            </div>
            <input
              type="text"
              value={fMaq.nombre}
              onChange={(e) => setFMaq((p) => ({ ...p, nombre: e.target.value }))}
              placeholder="Escribir equipo o herramienta..."
              className="flex-1 min-w-[160px] px-3 py-2 bg-[#323846] text-white rounded-xl text-xs focus:outline-none"
            />
            <input
              type="number"
              min="0"
              value={fMaq.esPorcentaje ? fMaq.porcentajeBase || '' : fMaq.valorUnitario || ''}
              onChange={(e) =>
                setFMaq((p) =>
                  p.esPorcentaje ? { ...p, porcentajeBase: Number(e.target.value) || 0 } : { ...p, valorUnitario: Number(e.target.value) || 0 }
                )
              }
              placeholder={fMaq.esPorcentaje ? '% MO' : 'P. unit.'}
              className="w-24 px-2.5 py-2 bg-[#323846] text-white rounded-xl text-xs text-right focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!fMaq.nombre.trim()) return;
                onUpdateItem(cIdx, iIdx, (draft) => {
                  draft.insumos.push({
                    tipo: 'maquinaria',
                    descripcion: fMaq.nombre.trim(),
                    unidad: fMaq.esPorcentaje ? '% MO' : fMaq.unidad || 'día',
                    rendimiento: fMaq.cantidad || 1,
                    valorUnitario: fMaq.esPorcentaje ? 0 : fMaq.valorUnitario,
                    esPorcentaje: fMaq.esPorcentaje,
                    porcentajeBase: fMaq.esPorcentaje ? fMaq.porcentajeBase : undefined,
                    subtotal: 0,
                  });
                });
                setFMaq((p) => ({ ...p, nombre: '' }));
              }}
              className="px-3.5 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              + Añadir
            </button>
          </>,
          true
        )}

        {renderSection(
          '4',
          'SUBCONTRATOS',
          'Subtotal subcontratos',
          it.subtotalSubcontratos || 0,
          (ins) => ins.tipo === 'subcontrato',
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <CreatableSelect
                value=""
                onChange={(val) => {
                  const sub = catalogoSubcontratos.find((s) => s.id === val);
                  if (!sub) return;
                  onUpdateItem(cIdx, iIdx, (draft) => {
                    draft.insumos.push({
                      tipo: 'subcontrato',
                      referenciaId: sub.id,
                      descripcion: sub.nombre,
                      unidad: sub.unidad || 'gl',
                      rendimiento: 1,
                      valorUnitario: Number(sub.valorUnitario || 0),
                      subtotal: Number(sub.valorUnitario || 0),
                    });
                  });
                }}
                options={catalogoSubcontratos.map((s) => ({ id: s.id, name: `${s.nombre} (${formatCOP(s.valorUnitario)}/${s.unidad})` }))}
                placeholder="+ Catálogo subcontratos"
                inputClassName="bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                const db = getFirebaseDb();
                if (!db || !fSub.nombre.trim()) return;
                const id = `SUB-${Date.now()}`;
                await setDoc(doc(db, COLECCIONES_V3.catalogoSubcontratos, id), {
                  id,
                  codigo: id,
                  nombre: fSub.nombre.trim(),
                  unidad: fSub.unidad || 'gl',
                  valorUnitario: fSub.valorUnitario || 0,
                  categoria: 'Subcontrato',
                  actualizadoEn: new Date().toISOString(),
                });
                notify?.('success', 'Catálogo actualizado', `${fSub.nombre.trim()} guardado en catálogo.`);
              }}
              className="bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] text-xs px-3 py-2 rounded-xl cursor-pointer"
            >
              Guardar en catálogo
            </button>
          </div>,
          <>
            <input
              type="text"
              value={fSub.nombre}
              onChange={(e) => setFSub((p) => ({ ...p, nombre: e.target.value }))}
              placeholder="Escribir subcontrato..."
              className="flex-1 min-w-[180px] px-3 py-2 bg-[#323846] text-white rounded-xl text-xs focus:outline-none"
            />
            <input
              type="number"
              min="0"
              value={fSub.valorUnitario || ''}
              onChange={(e) => setFSub((p) => ({ ...p, valorUnitario: Number(e.target.value) || 0 }))}
              placeholder="P. unit."
              className="w-28 px-2.5 py-2 bg-[#323846] text-white rounded-xl text-xs text-right focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!fSub.nombre.trim()) return;
                onUpdateItem(cIdx, iIdx, (draft) => {
                  draft.insumos.push({
                    tipo: 'subcontrato',
                    descripcion: fSub.nombre.trim(),
                    unidad: fSub.unidad || 'gl',
                    rendimiento: fSub.cantidad || 1,
                    valorUnitario: fSub.valorUnitario || 0,
                    subtotal: (fSub.cantidad || 1) * (fSub.valorUnitario || 0),
                  });
                });
                setFSub({ nombre: '', unidad: 'gl', cantidad: 1, valorUnitario: 0 });
              }}
              className="px-3.5 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              + Añadir
            </button>
          </>
        )}
      </div>

      {/* Pie de la Partida en 2 Columnas */}
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4">
        <div className="bg-[#161920] rounded-xl p-4 space-y-1.5 text-xs">
          <div className="font-bold text-white uppercase tracking-wider text-[11px] mb-2">Resumen Costo Directo de la Partida</div>
          <div className="flex justify-between text-slate-300"><span>Materiales</span><span>{formatCOP(it.subtotalMateriales || 0)}</span></div>
          <div className="flex justify-between text-slate-300"><span>Mano de obra</span><span>{formatCOP(it.subtotalManoObra || 0)}</span></div>
          <div className="flex justify-between text-slate-300"><span>Maquinaria y herramienta</span><span>{formatCOP(it.subtotalMaquinaria || 0)}</span></div>
          <div className="flex justify-between text-slate-300"><span>Subcontratos</span><span>{formatCOP(it.subtotalSubcontratos || 0)}</span></div>
          <div className="flex justify-between font-bold text-[#F97316] text-sm pt-2"><span>Costo directo total</span><span>{formatCOP(it.valorTotal)}</span></div>
        </div>
        <div className="bg-[#161920] rounded-xl p-4 space-y-2.5 text-xs">
          <div className="font-bold text-white uppercase tracking-wider text-[11px]">Supuestos Resumidos y Alcance Técnico</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={newSupuesto}
              onChange={(e) => setNewSupuesto(e.target.value)}
              placeholder="Añadir supuesto o exclusión..."
              className="flex-1 px-3 py-2 bg-[#323846] hover:bg-[#3A4152] text-white rounded-xl text-xs focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const txt = newSupuesto.trim();
                if (!txt) return;
                onUpdateItem(cIdx, iIdx, (draft) => {
                  draft.supuestosTecnicos = [...(draft.supuestosTecnicos || []), txt];
                });
                setNewSupuesto('');
              }}
              className="px-3.5 py-2 bg-[#0284C7] hover:bg-[#0369A1] text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              Añadir
            </button>
          </div>
          <ul className="space-y-1.5">
            {(it.supuestosTecnicos || []).map((sup, sIdx) => (
              <li key={sIdx} className="flex items-center justify-between gap-2 bg-[#262B38] px-3 py-1.5 rounded-xl text-slate-300">
                <span className="truncate">• {sup}</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateItem(cIdx, iIdx, (draft) => {
                      draft.supuestosTecnicos = (draft.supuestosTecnicos || []).filter((_, idx) => idx !== sIdx);
                    })
                  }
                  className="text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 size={12} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
