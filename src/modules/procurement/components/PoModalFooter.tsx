import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { formatCOP, formatUSD } from '../../../core/services/trmService';

interface Props {
  totalAmountCOP: number;
  totalAmountUSD: number;
  signatureLevel: { level: string; person: string };
  editingPo: any;
  isComplianceBlocked: boolean;
  onClose: () => void;
}

export const PoModalFooter: React.FC<Props> = ({
  totalAmountCOP,
  totalAmountUSD,
  signatureLevel,
  editingPo,
  isComplianceBlocked,
  onClose,
}) => (
  <>
    <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-3">
      <div>
        <div className="text-xs text-slate-400">Total Oficial de la Orden de Compra:</div>
        <div className="text-xl font-black font-mono text-white mt-0.5">
          {formatCOP(totalAmountCOP)}
          <span className="text-xs font-normal text-slate-300 ml-2">
            (≈ {formatUSD(totalAmountUSD)} USD)
          </span>
        </div>
      </div>

      <div className="text-right text-xs">
        <span className="text-slate-400 block text-[11px]">Nivel de Aprobación Requerido:</span>
        <span className="font-bold text-[#F39200]">{signatureLevel.level}</span>
        <span className="text-slate-400 block text-[10px]">Responsable: {signatureLevel.person}</span>
      </div>
    </div>

    <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
      <button
        type="button"
        onClick={onClose}
        className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold transition-colors cursor-pointer"
      >
        Cancelar
      </button>
      <button
        type="submit"
        disabled={!editingPo && isComplianceBlocked}
        className="px-5 py-2.5 rounded-xl bg-[#003650] hover:bg-[#00283c] disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-bold transition-colors cursor-pointer flex items-center gap-2 shadow-xs"
      >
        <CheckCircle2 size={16} /> {editingPo ? 'Guardar Cambios de la Orden' : 'Emitir y Guardar Orden'}
      </button>
    </div>
  </>
);
