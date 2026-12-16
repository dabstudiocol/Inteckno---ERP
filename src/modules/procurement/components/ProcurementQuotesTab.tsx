import React from 'react';
import { Scale } from 'lucide-react';

interface Props {
  onOpenComparator: () => void;
}

export const ProcurementQuotesTab: React.FC<Props> = ({ onOpenComparator }) => (
  <div className="bg-[#1E222B] rounded-xl p-5   shadow-2xs space-y-4">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 -b  gap-3">
      <div>
        <h3 className="text-base font-bold text-[#F8FAFC]">Cuadro Comparativo de Ofertas & Licitación de Insumos</h3>
        <p className="text-xs text-[#94A3B8]">Evaluación de 3 cotizaciones de proveedores: Precio total, plazos de entrega y certificados técnicos</p>
      </div>
      <button
        onClick={onOpenComparator}
        className="flex items-center gap-1.5 px-4 py-2 bg-[#003650] hover:bg-[#00283c] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer shrink-0"
      >
        <Scale size={14} />
        <span>Abrir Comparador y Adjudicar</span>
      </button>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="p-4 rounded-xl   bg-[#161920] space-y-2 text-xs">
        <span className="font-bold text-[#94A3B8] block uppercase tracking-wider text-[10px]">1. Cumplimiento Técnico Estricto</span>
        <p className="text-[#94A3B8]">
          Ninguna oferta puede adjudicarse para teleféricos a menos que el proveedor garantice Certificado de Calidad del Fabricante (Mill Test).
        </p>
      </div>

      <div className="p-4 rounded-xl   bg-[#161920] space-y-2 text-xs">
        <span className="font-bold text-[#94A3B8] block uppercase tracking-wider text-[10px]">2. Impacto Cambiario en USD</span>
        <p className="text-[#94A3B8]">
          El comparador liquida en tiempo real la TRM oficial para identificar sobrecostos ocultos por importaciones en moneda extranjera.
        </p>
      </div>

      <div className="p-4 rounded-xl   bg-[#161920] space-y-2 text-xs">
        <span className="font-bold text-[#94A3B8] block uppercase tracking-wider text-[10px]">3. Generación Inmediata de OC</span>
        <p className="text-[#94A3B8]">
          Al seleccionar la oferta ganadora, el sistema genera la Orden de Compra oficial amarrada al Centro de Costos correspondiente.
        </p>
      </div>
    </div>
  </div>
);
