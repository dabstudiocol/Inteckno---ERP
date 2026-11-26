import React from 'react';
import { Package, AlertTriangle } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import type { PurchaseOrder } from '../../../types';

interface Props {
  po: PurchaseOrder;
  totalOrderedQty: number;
  totalReceivedQty: number;
  totalConformingQty: number;
  nonConformingQty: number;
  setNonConformingQty: (val: number) => void;
  nonConformingReason: string;
  setNonConformingReason: (val: string) => void;
  onSaveNonConformity: () => void;
  onReceiveInWarehouse: () => void;
}

export const PoDetailReceiptsTab: React.FC<Props> = ({
  po,
  totalOrderedQty,
  totalReceivedQty,
  totalConformingQty,
  nonConformingQty,
  setNonConformingQty,
  nonConformingReason,
  setNonConformingReason,
  onSaveNonConformity,
  onReceiveInWarehouse,
}) => (
  <div className="space-y-4">
    <div>
      <h3 className="text-sm font-bold text-slate-900">Control de Ingreso Físico a Bodega</h3>
      <p className="text-xs text-slate-500">
        Diferenciación entre piezas conformes (listas para uso) y rechazadas por no conformidad
      </p>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Cantidad Pedida</div>
        <div className="text-xl font-black text-slate-900 mt-1">{totalOrderedQty} unid</div>
        <div className="text-[10px] text-slate-400">Total en orden de compra</div>
      </div>

      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
        <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Conforme (En Existencias)</div>
        <div className="text-xl font-black text-emerald-800 mt-1">{totalConformingQty} unid</div>
        <div className="text-[10px] text-emerald-600">Aceptadas por calidad y almacén</div>
      </div>

      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
        <div className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">No Conforme (Rechazado)</div>
        <div className="text-xl font-black text-rose-800 mt-1">{nonConformingQty} unid</div>
        <div className="text-[10px] text-rose-600">Rechazadas por golpe o medida</div>
      </div>
    </div>

    <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <div>
        <div className="font-bold text-emerald-900 flex items-center gap-1.5 text-sm">
          <Package size={16} className="text-emerald-700" />
          <span>Recepción de Mercancía en Almacén</span>
        </div>
        <p className="text-emerald-700 text-[11px] mt-0.5">
          {po.status === 'received'
            ? 'La totalidad de los ítems de esta orden fueron recibidos en bodega física.'
            : `Pendientes por ingresar: ${Math.max(0, totalOrderedQty - totalReceivedQty)} unid. Realiza el conteo y verificación de remisión.`}
        </p>
      </div>
      {po.status !== 'received' && (
        <button
          type="button"
          onClick={onReceiveInWarehouse}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          <Package size={14} />
          <span>Recibir en Almacén</span>
        </button>
      )}
    </div>

    <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 space-y-3 text-xs">
      <div className="flex items-center gap-2 font-bold text-rose-900">
        <AlertTriangle size={16} /> Registro y Devolución por No Conformidad Técnica
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-700 font-semibold mb-1">Cantidad de Piezas Rechazadas</label>
          <input
            type="number"
            min={0}
            value={nonConformingQty}
            onChange={(e) => setNonConformingQty(Number(e.target.value))}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold"
          />
        </div>
        <div>
          <label className="block text-slate-700 font-semibold mb-1">Causa del Rechazo</label>
          <CreatableSelect
            options={[
              { id: 'Falta de Certificado Mill Test', name: 'Falta de Certificado Mill Test / Calidad' },
              { id: 'Golpe o daño en transporte', name: 'Golpe o daño severo en transporte' },
              { id: 'Medida o diámetro dimensional erróneo', name: 'Medida o diámetro dimensional erróneo' },
              { id: 'Referencia distinta a la especificada en plano', name: 'Referencia distinta a la especificada en plano' },
              { id: 'Oxidación o defecto superficial', name: 'Oxidación o defecto superficial' },
            ]}
            value={nonConformingReason}
            onChange={(val) => setNonConformingReason(val)}
            allowCustomText={true}
            placeholder="Seleccionar o escribir causa..."
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <span className="text-[11px] text-slate-600">
          {po.returnNoteNumber ? `Nota de Devolución Emitida: ${po.returnNoteNumber}` : 'Al registrar, se genera el soporte para nota crédito o reposición.'}
        </span>
        <button
          type="button"
          onClick={onSaveNonConformity}
          className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer transition-colors"
        >
          Generar Nota de Devolución
        </button>
      </div>
    </div>
  </div>
);
