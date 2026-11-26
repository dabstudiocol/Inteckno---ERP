import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { PurchaseOrder } from '../../../types';

interface Props {
  po: PurchaseOrder;
  nonConformingQty: number;
  nonConformingReason: string;
  onClose: () => void;
}

export const PoDetailReturnNoteModal: React.FC<Props> = ({
  po,
  nonConformingQty,
  nonConformingReason,
  onClose,
}) => (
  <div className="fixed inset-0 z-[99999] bg-black/70 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
    <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl border border-rose-200 space-y-4">
      <div className="flex items-center gap-3 text-rose-600">
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
          <AlertTriangle size={24} />
        </div>
        <div>
          <h4 className="font-bold text-base text-slate-900">Nota de Devolución Oficial Generada</h4>
          <p className="text-xs text-slate-500 font-mono">Consecutivo: {po.returnNoteNumber || 'DEV-PROV-001'}</p>
        </div>
      </div>

      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Proveedor:</span>
          <span className="font-bold text-slate-900">{po.supplierName}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Orden de Compra:</span>
          <span className="font-mono font-bold text-[#00668F]">{po.orderNumber}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Cantidad Rechazada:</span>
          <span className="font-bold text-rose-700">{nonConformingQty} unidades</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Motivo:</span>
          <span className="font-semibold text-slate-800">{nonConformingReason}</span>
        </div>
      </div>

      <p className="text-xs text-slate-600">
        Este documento oficial ha sido registrado en la base de datos de compras. El proveedor deberá reponer la pieza o emitir nota crédito antes del cierre del cruce de 3 vías.
      </p>

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-[#003650] text-white font-bold text-xs cursor-pointer"
        >
          Entendido y Continuar
        </button>
      </div>
    </div>
  </div>
);
