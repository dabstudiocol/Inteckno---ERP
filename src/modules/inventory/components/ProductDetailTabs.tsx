import React, { useState } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import {
  Activity,
  ExternalLink,
  Info,
  RotateCcw,
  Clock,
  Scissors,
  CheckSquare,
} from 'lucide-react';
import { Product, PhysicalCableSegment } from '../../../types';
import { getCalibrationStatus } from '../../../utils/calibrationUtils';

export type ProductDetailTabType = 'tecnica' | 'hseq' | 'trazabilidad' | 'dimensional' | 'kit';

interface ProductDetailTabsProps {
  activeTab: Exclude<ProductDetailTabType, 'tecnica'>;
  product: Product;
  operativeStock: number;
  onRequestWriteOff?: (product: Product, tramo?: PhysicalCableSegment) => void;
}

export const ProductDetailSecondaryTabs: React.FC<ProductDetailTabsProps> = ({
  activeTab,
  product,
  operativeStock,
  onRequestWriteOff,
}) => {
  const [showFefoForm, setShowFefoForm] = useState(false);
  const [fefoLote, setFefoLote] = useState('');
  const [fefoCantidad, setFefoCantidad] = useState('');
  const [fefoVencimiento, setFefoVencimiento] = useState('');
  const [localLotes, setLocalLotes] = useState<any[] | null>(null);
  const activeLotes = localLotes ?? product.lotesFEFO ?? [];
  if (activeTab === 'hseq') {
    return (
      <div className="space-y-4 animate-in fade-in duration-150">
        <div className="bg-[#1E222B]   rounded-xl p-4 shadow-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-3">
            <Activity size={15} className="text-[#00668F]" /> Estado Metrológico & Calibración de Equipos END
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#161920]  ">
              <span className="text-gray-400 font-medium block text-[11px]">Vigencia de Calibración:</span>
              <div className="mt-1 flex items-center gap-2 flex-wrap">
                <span className="font-bold text-[#F8FAFC] text-sm">
                  {product.calibrationInfo || product.calibracionFechaVencimiento || 'No calibrable / Consumible'}
                </span>
                {product.calibrationInfo && (() => {
                  const cal = getCalibrationStatus(product.calibrationInfo);
                  return (
                    <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold inline-flex items-center gap-1 ${cal.badgeClass}`}>
                      {cal.label}
                    </span>
                  );
                })()}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-[#161920]  ">
              <span className="text-gray-400 font-medium block text-[11px]">Certificado de Laboratorio Acreditado:</span>
              {(product.calibracionCertificadoUrl || (product as any).calibrationCertUrl) ? (
                <a
                  href={product.calibracionCertificadoUrl || (product as any).calibrationCertUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#0284C7] hover:bg-[#0284C7]/90 px-2.5 py-1 rounded-md"
                >
                  Ver Certificado PDF <ExternalLink size={12} />
                </a>
              ) : (
                <span className="font-medium text-[#94A3B8] block mt-1">Sin certificado digital enlazado</span>
              )}
            </div>
          </div>

          <div className="mt-4 p-3 bg-sky-50   rounded-lg text-xs text-sky-950 flex items-start gap-2">
            <Info size={15} className="text-sky-600 shrink-0 mt-0.5" />
            <div>
              <strong className="block font-bold">Regla de Seguridad y Salud (SST) para Equipos END (Yugos, Ultrasonido, Detectores):</strong>
              Los equipos cuya calibración esté vencida quedan bloqueados automáticamente en el ERP y no pueden ser despachados a proyectos de teleféricos o cables hasta renovación del certificado.
            </div>
          </div>
        </div>

        <div className="bg-[#1E222B]   rounded-xl p-4 shadow-xs">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5 mb-2">
            <RotateCcw size={14} className="text-indigo-600" /> Registro de Retorno de Campo e Inspección Física
          </h4>
          {product.checkEvents && product.checkEvents.length > 0 ? (
            <div className="space-y-2 mt-2">
              {product.checkEvents.map((event) => (
                <div key={event.id} className="p-2.5 rounded-lg   bg-[#161920] text-xs flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[#F8FAFC]">{event.fecha} — {event.tecnicoNombre}</span>
                    <span className="block text-[11px] text-gray-500">Proyecto: {event.codigoProyecto}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                    event.estadoEquipo === 'OPERATIVO'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}>
                    {event.estadoEquipo}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-xs text-gray-500 italic p-3 bg-[#161920] rounded-lg  ">
              No hay eventos de retorno o daños reportados en campo para este activo.
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'trazabilidad') {
    return (
      <div className="space-y-4 animate-in fade-in duration-150">
        <div className="bg-[#1E222B]   rounded-xl p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8] flex items-center gap-1.5">
              <Clock size={15} className="text-[#0284C7]" /> Control de Lotes y Despacho (Primero en Vencer, Primero en Salir - FEFO)
            </h3>
            <button
              type="button"
              onClick={() => setShowFefoForm((prev) => !prev)}
              className="px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#F97316]/90 text-white text-[11px] font-bold cursor-pointer"
            >
              {showFefoForm ? 'Cancelar' : '+ Registrar Lote FEFO'}
            </button>
          </div>

          {showFefoForm && (
            <div className="mb-3 p-3 rounded-xl bg-[#161920] grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end text-xs">
              <div>
                <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Número de Lote</label>
                <input
                  type="text"
                  value={fefoLote}
                  onChange={(e) => setFefoLote(e.target.value)}
                  placeholder="Ej. LOT-2026-01"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#262B38] text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Cantidad</label>
                <input
                  type="number"
                  min="1"
                  value={fefoCantidad}
                  onChange={(e) => setFefoCantidad(e.target.value)}
                  placeholder="0"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#262B38] text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Fecha de Vencimiento</label>
                <input
                  type="date"
                  value={fefoVencimiento}
                  onChange={(e) => setFefoVencimiento(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#262B38] text-[#F8FAFC]"
                />
              </div>
              <button
                type="button"
                onClick={async () => {
                  const qty = Number(fefoCantidad || 0);
                  if (!fefoLote.trim() || qty <= 0 || !fefoVencimiento) return;
                  const nextLote = {
                    id: `lote-${Date.now()}`,
                    numeroLote: fefoLote.trim(),
                    cantidadDisponible: qty,
                    unidad: product.unit,
                    fechaVencimiento: fefoVencimiento,
                    estado: 'VIGENTE',
                    createdAt: new Date().toISOString(),
                  };
                  const updated = [...activeLotes, nextLote];
                  const db = getFirebaseDb();
                  if (db) {
                    await updateDoc(doc(db, COLECCIONES_V3.productos, product.id), {
                      lotesFEFO: updated,
                    });
                  }
                  setLocalLotes(updated);
                  setFefoLote('');
                  setFefoCantidad('');
                  setFefoVencimiento('');
                  setShowFefoForm(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 text-white font-bold cursor-pointer"
              >
                Guardar Lote
              </button>
            </div>
          )}

          {activeLotes.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs   rounded-lg overflow-hidden">
                <thead className="bg-[#161920] text-gray-600 font-bold  ">
                  <tr>
                    <th className="p-2.5">Número de Lote</th>
                    <th className="p-2.5">Vencimiento</th>
                    <th className="p-2.5">Disponible</th>
                    <th className="p-2.5">Estado Sanitario</th>
                    <th className="p-2.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {activeLotes.map((lote) => {
                    const isExpired = new Date(lote.fechaVencimiento) <= new Date();
                    return (
                      <tr key={lote.numeroLote} className="hover:bg-[#161920]/50">
                        <td className="p-2.5 font-mono font-bold text-[#F8FAFC]">{lote.numeroLote}</td>
                        <td className="p-2.5 font-semibold text-[#94A3B8]">{lote.fechaVencimiento}</td>
                        <td className="p-2.5 font-bold text-[#F8FAFC]">{lote.cantidadDisponible} {lote.unidad}</td>
                        <td className="p-2.5">
                          {isExpired || lote.estado === 'CUARENTENA' ? (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800  ">
                              CUARENTENA / VENCIDO
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800  ">
                              VIGENTE (PRIORIDAD DE SALIDA)
                            </span>
                          )}
                        </td>
                        <td className="p-2.5 text-right">
                          {(isExpired || lote.estado === 'CUARENTENA') && onRequestWriteOff && (
                            <button
                              onClick={() => onRequestWriteOff(product)}
                              className="text-[11px] font-bold text-rose-700 hover:text-rose-900 bg-rose-50 px-2 py-1 rounded cursor-pointer"
                            >
                              Solicitar Baja
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-4 bg-[#161920]   rounded-lg text-xs text-gray-500">
              No hay sub-lotes FEFO individualizados cargados. El producto opera con lote general de inventario.
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'dimensional') {
    return (
      <div className="space-y-4 animate-in fade-in duration-150">
        <div className="bg-[#1E222B]   rounded-xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
                <Scissors size={15} className="text-[#00668F]" /> Control de Tramos Físicos de Cable (STC / Teleféricos)
              </h3>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Despacho por tramo continuo exacto. Los retazos sobrantes deben darse de baja si no son reutilizables.
              </p>
            </div>
          </div>

          {product.segmentosFisicos && product.segmentosFisicos.length > 0 ? (
            <div className="space-y-2">
              {product.segmentosFisicos.map((tramo) => (
                <div
                  key={tramo.idTramo}
                  className="p-3 bg-[#161920]   rounded-xl flex items-center justify-between flex-wrap gap-2 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#F8FAFC] text-sm">{tramo.idTramo}</span>
                      <span className="bg-sky-100 text-sky-800 font-bold px-2 py-0.5 rounded text-[11px]">
                        {tramo.longitudMetros} metros
                      </span>
                      {tramo.diametroMm && (
                        <span className="text-gray-500 font-medium text-[11px]">
                          Ø {tramo.diametroMm} mm
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-gray-500 mt-1">
                      Carrete: <strong className="text-[#94A3B8]">{tramo.carreteNumero || 'S/N'}</strong> — Ubicación: {tramo.ubicacionBodega || 'Bodega Central'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      tramo.estado === 'DISPONIBLE'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {tramo.estado}
                    </span>

                    {onRequestWriteOff && (
                      <button
                        onClick={() => onRequestWriteOff(product, tramo)}
                        className="text-[11px] font-bold text-rose-700 hover:text-rose-900 bg-rose-50   px-2 py-1 rounded cursor-pointer"
                        title="Dar de baja este retazo"
                      >
                        Baja de Retazo
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-4 bg-[#161920]   rounded-lg text-xs text-gray-500">
              No hay tramos físicos individualizados para este cable. El inventario se mide por metros lineales globales ({operativeStock} m).
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      <div className="bg-[#1E222B]   rounded-xl p-4 shadow-xs">
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-2">
          <CheckSquare size={15} className="text-[#00668F]" /> Componentes Requeridos del Maletín de Inspección END
        </h3>
        <p className="text-[11px] text-gray-400 mb-3">
          Al despachar este maletín, los consumibles se descuentan de las existencias globales y los equipos quedan en préstamo temporal.
        </p>

        {product.kitItems && product.kitItems.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs   rounded-lg">
              <thead className="bg-[#161920] text-gray-600 font-bold  ">
                <tr>
                  <th className="p-2.5">Código de Artículo</th>
                  <th className="p-2.5">Componente / Insumo</th>
                  <th className="p-2.5">Cantidad</th>
                  <th className="p-2.5">Naturaleza</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {product.kitItems.map((item, idx) => (
                  <tr key={idx} className="hover:bg-[#161920]/50">
                    <td className="p-2.5 font-mono font-bold text-[#F8FAFC]">{item.productSku}</td>
                    <td className="p-2.5 font-medium text-[#F8FAFC]">{item.productName}</td>
                    <td className="p-2.5 font-bold text-[#F8FAFC]">{item.quantityRequired} {item.unit}</td>
                    <td className="p-2.5">
                      {item.isConsumable ? (
                        <span className="bg-amber-100 text-amber-800 font-bold text-[10px] px-2 py-0.5 rounded">
                          Consumible (Gasto Obra)
                        </span>
                      ) : (
                        <span className="bg-sky-100 text-sky-800 font-bold text-[10px] px-2 py-0.5 rounded">
                          Activo Fijo (Retornable)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 bg-[#161920]   rounded-lg text-xs text-gray-500">
            No se han registrado componentes hijos para este kit de inspección.
          </div>
        )}
      </div>
    </div>
  );
};
