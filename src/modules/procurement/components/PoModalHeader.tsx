import React from 'react';
import { ShoppingCart, Settings, X, AlertTriangle } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';

interface Props {
  editingPo: any;
  signatureLevel: { level: string; badgeColor: string };
  hasExchangeAlert: boolean;
  trmDiffPercent: number;
  currentTrm: number;
  onClose: () => void;
}

export const PoModalHeader: React.FC<Props> = ({
  editingPo,
  signatureLevel,
  hasExchangeAlert,
  trmDiffPercent,
  currentTrm,
  onClose,
}) => {
  const { navigateWithContext } = useErp();
  return (
  <>
    <div className="p-4 sm:p-5 bg-[#003650] text-white flex items-center justify-between shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="p-2 rounded-xl bg-[#1E222B]/10 text-white">
          <ShoppingCart size={20} />
        </div>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-bold text-base text-white">
              {editingPo ? `Editar Orden de Compra ${editingPo.id}` : 'Emitir Nueva Orden de Compra Oficial (OC)'}
            </h3>
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider ${signatureLevel.badgeColor}`}>
              Firma: {signatureLevel.level}
            </span>
          </div>
          <p className="text-xs text-slate-300">
            Amarre a Centro de Costos, Detector de Anomalías Poka-Yoke y Semáforo Presupuestal en Vivo
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigateWithContext('compras', 'open_module_config', {})}
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#1E222B]/10 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold"
          title="Personalizar catálogos y opciones de compras"
        >
          <Settings size={16} />
          <span className="hidden sm:inline">Configurar Catálogos</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-[#1E222B]/10 transition-colors cursor-pointer"
          title="Cerrar modal"
        >
          <X size={18} />
        </button>
      </div>
    </div>

    {hasExchangeAlert && (
      <div className="px-4 py-2 bg-amber-50 -b -amber-200 text-xs text-amber-900 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <AlertTriangle size={15} className="text-amber-600" />
          <span>
            <strong>Alerta Cambiaria TRM:</strong> Sobrecosto del +{trmDiffPercent}% frente a la TRM base ($4.000 vs actual ${currentTrm.toLocaleString()}).
          </span>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-950 uppercase">
          Riesgo Dólar
        </span>
      </div>
    )}
  </>
  );
};
