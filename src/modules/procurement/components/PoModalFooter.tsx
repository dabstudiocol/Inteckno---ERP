import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { formatCOP, formatUSD } from '../../../core/services/trmService';

interface Props {
  subtotalCOP?: number;
  ivaCOP?: number;
  ivaRate?: number;
  hasIva?: boolean;
  discountCOP?: number;
  retentionCOP?: number;
  totalAmountCOP: number;
  totalAmountUSD: number;
  signatureLevel: { level: string; person: string };
  editingPo: any;
  isComplianceBlocked: boolean;
  trmRate?: number;
  currency?: string;
  isOverBudget?: boolean;
  onClose: () => void;
  onConfirmSubmit?: () => void;
}

export const PoModalFooter: React.FC<Props> = ({
  subtotalCOP = 0,
  ivaCOP = 0,
  ivaRate = 19,
  hasIva = true,
  discountCOP = 0,
  retentionCOP = 0,
  totalAmountCOP,
  totalAmountUSD,
  signatureLevel,
  editingPo,
  isComplianceBlocked,
  trmRate,
  currency = 'COP',
  isOverBudget = false,
  onClose,
  onConfirmSubmit,
}) => (
  <>
    <div className="p-4 rounded-xl bg-[#161920] text-[#F8FAFC] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div>
        <div className="text-xs text-[#94A3B8]">Total Oficial de la Orden de Compra:</div>
        <div className="text-xl font-black font-mono text-[#F8FAFC] mt-0.5">
          {formatCOP(totalAmountCOP)}
          <span className="text-xs font-normal text-[#94A3B8] ml-2">
            (≈ {formatUSD(totalAmountUSD)} USD{trmRate ? ` · TRM: ${formatCOP(trmRate)}` : ''})
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#94A3B8] font-mono mt-1">
          <span>Subtotal Bruto: {formatCOP(subtotalCOP)}</span>
          {discountCOP > 0 && <span>· (-) Descuentos: {formatCOP(discountCOP)}</span>}
          <span>· (+) Total IVA (Multi-tasa): {formatCOP(ivaCOP)}</span>
          {retentionCOP > 0 && <span>· (-) Retenciones estimadas: {formatCOP(retentionCOP)}</span>}
        </div>
      </div>

      <div className="text-right text-xs">
        <span className="text-slate-400 block text-[11px]">Nivel de Aprobación Requerido:</span>
        <span className="font-bold text-[#F39200]">{signatureLevel.level}</span>
        <span className="text-slate-400 block text-[10px]">Responsable: {signatureLevel.person}</span>
      </div>
    </div>

    <div className="flex flex-col items-end gap-1 pt-2">
      <div className="flex items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#94A3B8] font-bold transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirmSubmit}
          disabled={!editingPo && isComplianceBlocked}
          className={`px-5 py-2.5 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold transition-colors cursor-pointer flex items-center gap-2 shadow-xs ${
            isOverBudget ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#0284C7] hover:bg-[#0284C7]/90'
          }`}
        >
          <CheckCircle2 size={16} />{' '}
          {editingPo
            ? 'Guardar Cambios de la Orden'
            : isOverBudget
            ? 'Solicitar Adición / Aprobación'
            : 'Emitir y Guardar Orden'}
        </button>
      </div>
      {!editingPo && isComplianceBlocked && (
        <span className="text-[10px] text-amber-300 font-medium">
          Selecciona un Proveedor registrado o verifica cumplimiento para emitir la orden
        </span>
      )}
    </div>
  </>
);
