import React from 'react';
import { PackageCheck, Plus, FileCheck2, Info, Trash2 } from 'lucide-react';
import { CriticalSparePart } from '../../../../types/ProjectSchema';

interface SuministrosSparesTableProps {
  criticalSpares: CriticalSparePart[];
  onOpenSpareModal: () => void;
  onSelectPdfPreview: (preview: { name: string; url: string }) => void;
  onSelectDetailSpare: (spare: CriticalSparePart) => void;
  onDeleteSpare: (spare: CriticalSparePart) => void;
}

export const SuministrosSparesTable: React.FC<SuministrosSparesTableProps> = ({
  criticalSpares,
  onOpenSpareModal,
  onSelectPdfPreview,
  onSelectDetailSpare,
  onDeleteSpare,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <PackageCheck className="w-5 h-5 text-emerald-600" />
          <div>
            <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              Repuestos Críticos (Rodamientos, Guarniciones de Volantes, Mordazas)
            </h3>
            <p className="text-xs text-slate-500">
              Recepción con Certificado de Calidad obligatorio para trazabilidad técnica
            </p>
          </div>
        </div>
        <button
          onClick={onOpenSpareModal}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors shadow-sm"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Recibir Repuesto Crítico</span>
        </button>
      </div>

      {criticalSpares.length === 0 ? (
        <div className="p-8 text-center">
          <PackageCheck className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
            No hay repuestos críticos recibidos en este proyecto
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Al ingresar componentes mecánicos de alta exigencia, registra su certificado de fábrica para asegurar la garantía del montaje.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Código / Repuesto</th>
                <th className="py-3 px-4">Categoría</th>
                <th className="py-3 px-4">Cantidad</th>
                <th className="py-3 px-4">Proveedor / Lote</th>
                <th className="py-3 px-4">Fecha Recepción</th>
                <th className="py-3 px-4 text-center">Certificado de Calidad</th>
                <th className="py-3 px-4">Verificado Por</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {criticalSpares.map((sp) => (
                <tr
                  key={sp.id}
                  onClick={() => onSelectDetailSpare(sp)}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 cursor-pointer group transition-colors"
                >
                  <td className="py-3 px-4">
                    <div className="font-mono font-semibold text-[#00668F]">{sp.partCode}</div>
                    <div className="font-medium text-slate-900 dark:text-slate-100 group-hover:text-[#00668F] transition-colors">{sp.name}</div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="capitalize px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {sp.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                    {sp.quantityReceived} UND
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                    <div>{sp.supplier}</div>
                    <div className="text-[10px] text-slate-400">Lote: {sp.batchNumber || 'N/A'}</div>
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {sp.receivedDate}
                  </td>
                  <td className="py-3 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => onSelectPdfPreview({ name: sp.qualityCertificateName || sp.name, url: sp.qualityCertificateUrl })}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 rounded hover:bg-emerald-100 transition-colors"
                    >
                      <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Certificado OK</span>
                    </button>
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                    {sp.verifiedBy}
                  </td>
                  <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectDetailSpare(sp)}
                        className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                        title="Ver detalle del repuesto"
                      >
                        <Info size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSpare(sp)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                        title="Eliminar repuesto"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
