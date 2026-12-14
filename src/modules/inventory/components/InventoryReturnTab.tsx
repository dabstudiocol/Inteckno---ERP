import React from 'react';
import { Barcode, PenTool, CheckCircle2 } from 'lucide-react';
import { DispatchRemission, RemissionItem } from '../../../types';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { formatCOP } from '../../../core/services/trmService';

interface InventoryReturnTabProps {
  remissions: DispatchRemission[];
  selectedReturnRemissionId: string;
  setSelectedReturnRemissionId: (id: string) => void;
  returnReceiverUserId: string;
  setReturnReceiverUserId: (id: string) => void;
  collaboratorsList: Array<{ id: string; name: string; role: string }>;
  activeReturnRemission: DispatchRemission | undefined;
  returnItemsState: { [itemId: string]: { qtyReturned: number; condition: RemissionItem['condition']; notes: string } };
  setReturnItemsState: React.Dispatch<React.SetStateAction<{ [itemId: string]: { qtyReturned: number; condition: RemissionItem['condition']; notes: string } }>>;
  returnReason: string;
  setReturnReason: (val: string) => void;
  returnNotes: string;
  setReturnNotes: (val: string) => void;
  returnSignatureData: { signatureUrl: string; signerName: string; signerDoc: string; timestamp: string } | null;
  onOpenScanner: () => void;
  onOpenSignatureModal: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const InventoryReturnTab: React.FC<InventoryReturnTabProps> = ({
  remissions,
  selectedReturnRemissionId,
  setSelectedReturnRemissionId,
  returnReceiverUserId,
  setReturnReceiverUserId,
  collaboratorsList,
  activeReturnRemission,
  returnItemsState,
  setReturnItemsState,
  returnReason,
  setReturnReason,
  returnNotes,
  setReturnNotes,
  returnSignatureData,
  onOpenScanner,
  onOpenSignatureModal,
  onSubmit,
}) => (
  <div className="bg-[#1E222B] rounded-xl p-3.5 sm:p-5 space-y-3.5">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3   gap-2">
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
            Control de Retorno & Consumo
          </span>
          <span className="text-xs text-gray-400 font-mono">REM-IN-2026</span>
        </div>
        <h3 className="text-xl font-black text-[#F8FAFC] mt-1">
          Remisión de Reingreso y Liquidación de Consumos
        </h3>
        <p className="text-xs text-[#94A3B8]">
          Compara lo despachado vs lo retornado. Los artículos no devueltos o gastados se imputan como costo directo al proyecto.
        </p>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#161920]  ">
      <div className="space-y-1.5">
        <label className="block font-bold text-gray-700 text-xs">
          Seleccionar Remisión de Salida a Reingresar: *
        </label>
        <CreatableSelect
          value={
            remissions.find((r) => r.id === selectedReturnRemissionId)
              ? `${remissions.find((r) => r.id === selectedReturnRemissionId)!.remissionNumber} — ${remissions.find((r) => r.id === selectedReturnRemissionId)!.projectName} (${remissions.find((r) => r.id === selectedReturnRemissionId)!.responsibleTechnicianName} | Salida: ${remissions.find((r) => r.id === selectedReturnRemissionId)!.departureDate} | Estado: ${remissions.find((r) => r.id === selectedReturnRemissionId)!.status})`
              : ''
          }
          onChange={(val) => {
            const match = remissions.find(
              (r) => `${r.remissionNumber} — ${r.projectName} (${r.responsibleTechnicianName} | Salida: ${r.departureDate} | Estado: ${r.status})` === val || r.id === val || r.remissionNumber === val
            );
            if (match) setSelectedReturnRemissionId(match.id);
          }}
          options={remissions
            .filter(
              (r) =>
                r.status !== 'retornado_total' &&
                (r as any).estado !== 'cerrada' &&
                (r as any).estado !== 'reingresada' &&
                (r as any).estado !== 'liquidada' &&
                !(r as any).reingresoCompletado
            )
            .map((r) => ({
            id: r.id,
            name: `${r.remissionNumber} — ${r.projectName} (${r.responsibleTechnicianName} | Salida: ${r.departureDate} | Estado: ${r.status})`,
            code: r.remissionNumber,
          }))}
          placeholder="Buscar remisión..."
          allowCustomText={false}
          inputClassName="w-full p-2.5 rounded-xl   bg-[#1E222B] font-bold text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <label className="block font-bold text-gray-700 text-xs">
          Almacenista o Encargado que Recibe: * (Obligatorio)
        </label>
        <CreatableSelect
          value={
            collaboratorsList.find((u) => u.id === returnReceiverUserId)
              ? `${collaboratorsList.find((u) => u.id === returnReceiverUserId)!.name} — ${collaboratorsList.find((u) => u.id === returnReceiverUserId)!.role}`
              : ''
          }
          onChange={(val) => {
            const match = collaboratorsList.find(
              (u) => `${u.name} — ${u.role}` === val || u.id === val || u.name === val
            );
            if (match) setReturnReceiverUserId(match.id);
          }}
          options={collaboratorsList.map((u) => ({
            id: u.id,
            name: `${u.name} — ${u.role}`,
            code: u.role,
          }))}
          placeholder="Seleccionar encargado..."
          allowCustomText={false}
          inputClassName="w-full p-2.5 rounded-xl   bg-[#1E222B] font-bold text-xs"
        />
      </div>
    </div>

    {activeReturnRemission ? (
      <form onSubmit={onSubmit} className="space-y-6 text-xs">
        <div className="space-y-3">
          <div className="flex items-center justify-between pb-1">
            <h4 className="font-black text-sm text-[#F8FAFC]">
              Detalle de Artículos y Conciliación (Salieron vs Retornaron)
            </h4>
            <button
              type="button"
              onClick={onOpenScanner}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
              title="Escanear producto retornado para registrar su ingreso"
            >
              <Barcode size={14} />
              <span>Escanear Reingreso</span>
            </button>
          </div>

          <div className="md:hidden space-y-3">
            {activeReturnRemission.items.map((item) => {
              const itemState = returnItemsState[item.id] || {
                qtyReturned: item.qtyReturned > 0 ? item.qtyReturned : item.qtyDispatched,
                condition: item.condition || 'bueno',
                notes: item.notes || '',
              };
              const qtyReturned = Math.min(item.qtyDispatched, Math.max(0, Number(itemState.qtyReturned) || 0));
              const qtyConsumed = Math.max(0, item.qtyDispatched - qtyReturned);
              const costCOP = qtyConsumed * (item.unitCostCOP || 0);

              return (
                <div key={item.id} className="bg-[#1E222B] p-4 rounded-2xl shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2 pb-1  ">
                    <div className="min-w-0">
                      <h5 className="font-bold text-[#F8FAFC] text-xs">{item.name}</h5>
                      <span className="text-[10px] text-slate-400 font-mono block mt-0.5">{item.sku}</span>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#262B38] text-slate-200">
                      Salida: {item.qtyDispatched} {item.unit}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs bg-[#161920] p-3 rounded-xl">
                    <div>
                      <label className="text-[10px] font-bold text-[#00668F] block mb-1">Cant. Retornada</label>
                      <input
                        type="number"
                        min="0"
                        max={item.qtyDispatched}
                        value={itemState.qtyReturned}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 0;
                          setReturnItemsState({
                            ...returnItemsState,
                            [item.id]: { ...itemState, qtyReturned: Math.min(item.qtyDispatched, Math.max(0, val)) },
                          });
                        }}
                        className="w-full h-10 px-2 text-center font-black text-xs rounded-xl bg-[#1E222B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-[#94A3B8] block mb-1">Diferencia</span>
                      <div className="h-10 flex items-center justify-center">
                        <span
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold text-center w-full ${
                            qtyConsumed > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {qtyConsumed > 0 ? `${qtyConsumed} ${item.unit} consumido` : '0 consumido (íntegro)'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] font-bold text-[#94A3B8] block mb-1">Estado al Regreso</label>
                      <CreatableSelect
                        value={
                          itemState.condition === 'bueno' ? '✓ Buen Estado' :
                          itemState.condition === 'regular' ? '⚠️ Requiere Mantenimiento' :
                          itemState.condition === 'danado' ? '❌ Dañado' :
                          '📦 Consumido en Obra'
                        }
                        onChange={(val) => {
                          let cond: any = 'bueno';
                          if (val.includes('Mantenimiento')) cond = 'regular';
                          else if (val.includes('Dañado')) cond = 'danado';
                          else if (val.includes('Consumido')) cond = 'consumido';
                          setReturnItemsState({
                            ...returnItemsState,
                            [item.id]: { ...itemState, condition: cond },
                          });
                        }}
                        options={['✓ Buen Estado', '⚠️ Requiere Mantenimiento', '❌ Dañado', '📦 Consumido en Obra']}
                        placeholder="Estado..."
                        allowCustomText={false}
                        inputClassName="w-full h-10 px-3 text-xs rounded-xl bg-[#262B38] font-semibold text-[#F8FAFC]"
                      />
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 pt-1 sm:pt-0">
                      <span className="text-[10px] text-slate-400 font-medium">Costo Imputable:</span>
                      <span className="text-xs font-black font-mono text-[#F8FAFC]">{formatCOP(costCOP)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block rounded-2xl overflow-hidden bg-[#1E222B] shadow-2xs w-full max-w-full min-w-0">
            <div className="overflow-x-auto w-full max-w-full">
              <div className="min-w-[760px]">
                <div className="grid grid-cols-12 bg-[#161920] p-2.5 font-bold text-gray-600 text-[11px]">
                  <div className="col-span-3">Artículo / Referencia</div>
                  <div className="col-span-1 text-center">Despachado</div>
                  <div className="col-span-2 text-center font-black text-[#00668F]">Cant. Retornada</div>
                  <div className="col-span-2 text-center text-amber-800">Diferencia Consumida</div>
                  <div className="col-span-2 text-right">Costo Imputable</div>
                  <div className="col-span-2 text-center">Estado al Regreso</div>
                </div>

                <div className="mb-3 p-3 rounded-xl bg-blue-50/70   flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs text-[#003650]">
                    <span className="font-bold">Salida Origen:</span> {activeReturnRemission.remissionNumber} • {activeReturnRemission.projectName || 'Bodega'}
                  </div>
                  <input
                    type="text"
                    value={returnReason}
                    onChange={(e) => setReturnReason(e.target.value)}
                    placeholder="Motivo del reingreso (ej. Sobrante de obra, Cambio de frente, Daño)..."
                    className="sm:w-80 px-3 py-1.5 rounded-lg   bg-[#1E222B] text-xs focus:outline-none focus:]"
                  />
                </div>
                <div className="divide-y divide-gray-100">
                  {activeReturnRemission.items.map((item) => {
                    const itemState = returnItemsState[item.id] || {
                      qtyReturned: item.qtyReturned > 0 ? item.qtyReturned : item.qtyDispatched,
                      condition: item.condition || 'bueno',
                      notes: item.notes || '',
                    };
                    const qtyReturned = Math.min(item.qtyDispatched, Math.max(0, Number(itemState.qtyReturned) || 0));
                    const qtyConsumed = Math.max(0, item.qtyDispatched - qtyReturned);
                    const costCOP = qtyConsumed * (item.unitCostCOP || 0);

                    return (
                      <div key={item.id} className="grid grid-cols-12 gap-2 p-3 items-center hover:bg-[#161920]/50">
                        <div className="col-span-3">
                          <div className="font-bold text-[#F8FAFC]">{item.name}</div>
                          <div className="text-[10px] text-gray-400 font-mono">{item.sku}</div>
                          <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold ${(item as any).itemType === 'consumible' ? 'bg-amber-50 text-amber-700  ' : 'bg-blue-50 text-[#00668F]  '}`}>
                            {(item as any).itemType === 'consumible' ? '📦 Consumible (Retorno opcional)' : '🔧 Herramienta (Retorno obligatorio)'}
                          </span>
                        </div>

                        <div className="col-span-1 text-center font-bold text-gray-700">
                          {item.qtyDispatched} {item.unit}
                        </div>

                        <div className="col-span-2 text-center">
                          <input
                            type="number"
                            min="0"
                            max={item.qtyDispatched}
                            value={itemState.qtyReturned}
                            onChange={(e) => {
                              const val = parseInt(e.target.value) || 0;
                              setReturnItemsState({
                                ...returnItemsState,
                                [item.id]: { ...itemState, qtyReturned: Math.min(item.qtyDispatched, Math.max(0, val)) },
                              });
                            }}
                            className="w-20 h-9 p-1.5 text-center font-black text-xs rounded-lg bg-[#262B38] focus:bg-[#1E222B] focus:outline-none"
                          />
                        </div>

                        <div className="col-span-2 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-black ${
                              qtyConsumed > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {qtyConsumed} {item.unit} {qtyConsumed > 0 ? 'consumido(s)' : 'íntegro'}
                          </span>
                        </div>

                        <div className="col-span-2 text-right font-mono font-black text-[#F8FAFC]">
                          {formatCOP(costCOP)}
                        </div>

                        <div className="col-span-2 text-center space-y-1">
                          <CreatableSelect
                            value={itemState.condition}
                            onChange={(val) => {
                              const cond = (val || 'bueno') as 'bueno' | 'regular' | 'danado' | 'consumido';
                              setReturnItemsState({
                                ...returnItemsState,
                                [item.id]: { ...itemState, condition: cond },
                              });
                            }}
                            options={[
                              { value: 'bueno', label: 'Buen Estado (Reintegro Stock)' },
                              { value: 'regular', label: 'Requiere Mantenimiento' },
                              { value: 'danado', label: 'Dañado (Enviar a Bajas/Mermas)' },
                              { value: 'consumido', label: 'Consumido en Obra' },
                            ]}
                            allowCreate={false}
                            compact={true}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <label className="block font-bold text-[#94A3B8] mb-1">
            Observaciones de Reingreso y Recepción en Bodega
          </label>
          <textarea
            rows={2}
            value={returnNotes}
            onChange={(e) => setReturnNotes(e.target.value)}
            placeholder="Detalla si hubo desgaste anormal, pruebas técnicas o justificación de consumos..."
            className="w-full p-2.5 rounded-xl   focus:outline-hidden focus:]"
          />
        </div>

        <div className="p-3.5 rounded-2xl bg-[#161920]   flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-[#262B38] text-[#00668F]  ">
              <PenTool size={16} />
            </div>
            <div>
              <h5 className="font-bold text-[#F8FAFC] text-xs">Firma Digital de Recepción y Reingreso</h5>
              <p className="text-[11px] text-[#94A3B8]">
                {returnSignatureData
                  ? `Firmado digitalmente por ${returnSignatureData.signerName} (${returnSignatureData.timestamp})`
                  : 'El responsable de bodega o técnico debe firmar para validar el retorno.'}
              </p>
            </div>
          </div>

          {returnSignatureData ? (
            <div className="flex items-center gap-2">
              <img
                src={returnSignatureData.signatureUrl}
                alt="Firma Reingreso"
                className="h-9 w-24 object-contain bg-[#1E222B] rounded-lg   p-0.5"
              />
              <button
                type="button"
                onClick={onOpenSignatureModal}
                className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#323846] hover:bg-[#323846] text-slate-200 cursor-pointer"
              >
                Cambiar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenSignatureModal}
              className="px-3.5 py-2 rounded-xl bg-[#1E222B] hover:bg-[#0284C7]/15 text-[#00668F]   text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"
            >
              <PenTool size={13} />
              <span>Estampar Firma Táctil</span>
            </button>
          )}
        </div>

        <div className="pt-2   flex items-center justify-end gap-3">
          <button
            type="submit"
            className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-2xs transition-all cursor-pointer flex items-center gap-2"
          >
            <CheckCircle2 size={15} />
            <span>Procesar Reingreso y Cargar Consumos al Proyecto</span>
          </button>
        </div>
      </form>
    ) : (
      <p className="text-xs text-[#94A3B8] py-6 text-center">No hay remisiones seleccionadas.</p>
    )}

    {/* Historial de Reingresos y Liquidaciones Cerradas */}
    <div className="pt-4 space-y-2.5">
      <h4 className="text-sm font-bold text-[#F8FAFC]">
        Historial de Reingresos y Liquidaciones Cerradas
      </h4>
      <div className="overflow-x-auto rounded-xl bg-[#161920]">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#262B38] text-[#94A3B8] font-bold text-[11px]">
            <tr>
              <th className="p-2.5">ACTA REINGRESO</th>
              <th className="p-2.5">REMISIÓN ORIGEN</th>
              <th className="p-2.5">PROYECTO / OBRA</th>
              <th className="p-2.5">ENCARGADO QUE RECIBE</th>
              <th className="p-2.5">FECHA CIERRE</th>
              <th className="p-2.5 text-right">COSTO IMPUTADO ($ COP)</th>
              <th className="p-2.5 text-center">ESTADO</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#262B38] text-[#F8FAFC]">
            {remissions.filter(
              (r) =>
                r.status === 'retornado_total' ||
                r.status === 'retornado_parcial' ||
                (r as any).estado === 'cerrada' ||
                (r as any).reingresoCompletado
            ).length === 0 ? (
              <tr>
                <td colSpan={7} className="p-4 text-center text-[#94A3B8]">
                  Sin reingresos cerrados registrados aún.
                </td>
              </tr>
            ) : (
              remissions
                .filter(
                  (r) =>
                    r.status === 'retornado_total' ||
                    r.status === 'retornado_parcial' ||
                    (r as any).estado === 'cerrada' ||
                    (r as any).reingresoCompletado
                )
                .map((rem) => (
                  <tr key={rem.id} className="bg-[#1E222B] hover:bg-[#262B38]">
                    <td className="p-2.5 font-mono font-bold text-[#0284C7]">
                      {rem.returnRemissionNumber || (rem as any).numeroActaReingreso || `REM-IN-${rem.id.slice(-4)}`}
                    </td>
                    <td className="p-2.5 font-mono">{rem.remissionNumber}</td>
                    <td className="p-2.5">{rem.projectCode} — {rem.projectName}</td>
                    <td className="p-2.5">{rem.returnSignerName || rem.responsibleTechnicianName}</td>
                    <td className="p-2.5 font-mono text-[#94A3B8]">
                      {rem.actualReturnDate || (rem as any).fechaCierre?.slice(0, 10) || rem.departureDate}
                    </td>
                    <td className="p-2.5 text-right font-mono font-bold text-[#F97316]">
                      {formatCOP(Number(rem.totalConsumedValueUSD || 0))}
                    </td>
                    <td className="p-2.5 text-center">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">
                        Cerrada / Liquidada
                      </span>
                    </td>
                  </tr>
                ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);
