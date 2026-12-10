import React from 'react';
import {
  ArrowLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Plus,
  Receipt,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import { Project } from '../../../../../types';
import {
  CostMatrixItem,
  ProjectBillingItem,
  ProjectItemFolder,
} from '../../../../../types/ProjectSchema';
import { formatCOP } from '../../../../../core/services/trmService';
import { DataOriginTooltip } from '../../../../../components/common/DataOriginTooltip';
import { ProjectBillingTable } from './ProjectBillingTable';

interface AvailableItemInfo {
  code: string;
  name: string;
  budgetPlanned?: number;
}

interface CostMatrixTablesProps {
  project: Project;
  projectItems: ProjectItemFolder[];
  allAvailableItems: AvailableItemInfo[];
  costItems: CostMatrixItem[];
  billingItems: ProjectBillingItem[];
  selectedFolderCode: string | null;
  onSelectFolder: (code: string | null) => void;
  onOpenCreateFolder: () => void;
  onDeleteFolder: (folder: ProjectItemFolder) => void;
  onOpenAddCost: (costType: 'directo' | 'indirecto', folderCode: string) => void;
  onEditCostItem: (item: CostMatrixItem) => void;
  onDeleteCostItem: (item: CostMatrixItem) => void;
  onCreateSolpedFromCost: (item: CostMatrixItem) => void;
  onCreateSolpedFromFolder: (folderCode: string) => void;
  onOpenAddBilling: (folderCode: string) => void;
  onDeleteBilling: (item: ProjectBillingItem) => void;
  onViewReceiptPhotos: (payload: { title: string; invoiceNumber?: string; photos: string[] }) => void;
  navigateWithContext: (module: string, action: string, data?: any) => void;
  taxRateLabel: string;
}

export const CostMatrixTables: React.FC<CostMatrixTablesProps> = ({
  project,
  projectItems,
  allAvailableItems,
  costItems,
  billingItems,
  selectedFolderCode,
  onSelectFolder,
  onOpenCreateFolder,
  onDeleteFolder,
  onOpenAddCost,
  onEditCostItem,
  onDeleteCostItem,
  onCreateSolpedFromCost,
  onCreateSolpedFromFolder,
  onOpenAddBilling,
  onDeleteBilling,
  onViewReceiptPhotos,
  navigateWithContext,
  taxRateLabel,
}) => {
  const renderCostTable = (kind: 'directo' | 'indirecto', folderCode: string) => {
    const isDirect = kind === 'directo';
    const rows = costItems.filter(
      (c) =>
        (c.itemCode || '').toUpperCase() === folderCode.toUpperCase() &&
        (isDirect ? c.costType !== 'indirecto' : c.costType === 'indirecto')
    );

    const sumVal = rows.reduce(
      (s, c) => s + (c.actualTotal || c.actualQuantity * c.actualUnitCost || c.plannedTotal || 0),
      0
    );
    const sumIva = rows.reduce((s, c) => s + (c.ivaAmount || 0), 0);
    const sumRet = rows.reduce((s, c) => s + (c.retentionAmount || 0), 0);
    const sumGrand = sumVal + sumIva - sumRet;

    return (
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div
          className={`px-5 py-3 border-b border-slate-100 flex items-center justify-between ${
            isDirect ? 'bg-sky-50/50' : 'bg-purple-50/50'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`w-2.5 h-2.5 rounded-full ${isDirect ? 'bg-[#00668F]' : 'bg-purple-600'}`}
            />
            <h4
              className={`text-xs font-bold uppercase tracking-wider ${
                isDirect ? 'text-[#00668F]' : 'text-purple-900'
              }`}
            >
              {isDirect ? 'Costos Directos' : 'Costos Indirectos'} — {folderCode}
            </h4>
            <span className="text-[11px] text-slate-500 font-mono">({rows.length} rubros)</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenAddCost(kind, folderCode)}
            className={`text-xs font-bold hover:underline flex items-center gap-1 cursor-pointer ${
              isDirect ? 'text-[#00668F]' : 'text-purple-700'
            }`}
          >
            <Plus size={13} />
            <span>{isDirect ? 'Agregar Rubro Directo' : 'Agregar Rubro Indirecto'}</span>
          </button>
        </div>

        {rows.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            {isDirect
              ? `No hay costos directos registrados para ${folderCode}. Agrega horas-hombre, compras o insumos de obra.`
              : `No hay costos indirectos registrados para ${folderCode}. Agrega grúas, logística, pólizas o imprevistos.`}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-xs text-left border-collapse min-w-[960px]">
              <colgroup>
                <col className="w-[90px]" />
                <col className="w-[240px]" />
                <col className="w-[115px]" />
                <col className="w-[100px]" />
                <col className="w-[100px]" />
                <col className="w-[115px]" />
                <col className="w-[130px]" />
                <col className="w-auto" />
                <col className="w-[95px]" />
              </colgroup>
              <thead>
                <tr className="bg-[#0B1E38] text-white border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider">
                  <th className="py-2.5 px-3">Fecha</th>
                  <th className="py-2.5 px-4">
                    {isDirect ? 'Concepto del Costo Directo' : 'Concepto del Costo Indirecto'}
                  </th>
                  <th className="py-2.5 px-3 text-right">Valor Base</th>
                  <th className="py-2.5 px-3 text-right">IVA ({taxRateLabel})</th>
                  <th className="py-2.5 px-3 text-right">Retención</th>
                  <th className="py-2.5 px-3 text-right">Gran Total</th>
                  <th className="py-2.5 px-3">Recibo - Factura</th>
                  <th className="py-2.5 px-4">Observaciones</th>
                  <th className="py-2.5 px-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans">
                {rows.map((c) => {
                  const valBase = c.actualTotal || c.actualQuantity * c.actualUnitCost || c.plannedTotal || 0;
                  const iva = c.ivaAmount || 0;
                  const ret = c.retentionAmount || 0;
                  const granTotal = valBase + iva - ret;
                  return (
                    <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-[11px] text-slate-600">
                        {c.date || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-800">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{c.concept}</span>
                          <DataOriginTooltip
                            trace={{
                              sourceModule: c.id.startsWith('cost-ts-')
                                ? 'Planilla de Horas (Timesheets) • RRHH'
                                : c.id.startsWith('cost-po-')
                                ? 'Abastecimiento • Orden de Compra (OC)'
                                : c.id.startsWith('cost-rem-')
                                ? 'Bodega Central • Remisión de Salida'
                                : c.id.startsWith('cost-exp-')
                                ? 'Operaciones • Legalización de Gastos'
                                : 'Imputación Directa de Obra',
                              sourceEntityId: c.id,
                              sourceUser: c.observations || 'Supervisor Técnico Registrado',
                              sourceTimestamp: c.date,
                              targetModule: `Matriz de Costos • Proyecto ${project.code}`,
                              calculationLogic: `Valor Imputado: ${formatCOP(valBase)} COP (IVA ${taxRateLabel})`,
                              status: 'verified',
                            }}
                            position="bottom"
                          />
                          {(c.originType === 'PURCHASE_ORDER' || c.id.startsWith('cost-po-')) && (
                            <button
                              type="button"
                              onClick={() => navigateWithContext('compras', 'open_po_receipt', { poId: c.originId || c.sourceId })}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors cursor-pointer"
                            >
                              <ShoppingCart size={10} />
                              <span>OC</span>
                              <ExternalLink size={10} />
                            </button>
                          )}
                          {(c.originType === 'DISPATCH_REMISSION' || c.originType === 'RETURN_REMISSION' || c.id.startsWith('cost-rem-')) && (
                            <button
                              type="button"
                              onClick={() => navigateWithContext('inventario', 'create_dispatch', { projectId: project.id, projectCode: project.code })}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors cursor-pointer"
                            >
                              <Truck size={10} />
                              <span>Remisión</span>
                              <ExternalLink size={10} />
                            </button>
                          )}
                          {(c.originType === 'EXPENSE' || c.id.startsWith('cost-exp-')) && (
                            <button
                              type="button"
                              onClick={() => navigateWithContext('gastos', 'create_expense', { projectId: project.id })}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 transition-colors cursor-pointer"
                            >
                              <Receipt size={10} />
                              <span>Gasto</span>
                              <ExternalLink size={10} />
                            </button>
                          )}
                          {(c.originType === 'TIMESHEET' || c.id.startsWith('cost-ts-')) && (
                            <button
                              type="button"
                              onClick={() => navigateWithContext('horas', 'filter_project', { projectId: project.id, projectCode: project.code })}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 hover:bg-blue-100 text-[#00668F] border border-blue-200 transition-colors cursor-pointer"
                            >
                              <Clock size={10} />
                              <span>Horas</span>
                              <ExternalLink size={10} />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">{formatCOP(valBase)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-500">{iva > 0 ? formatCOP(iva) : '—'}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-500">{ret > 0 ? formatCOP(ret) : '—'}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">{formatCOP(granTotal)}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 truncate">
                        {c.receiptPhotos && c.receiptPhotos.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              onViewReceiptPhotos({
                                title: c.concept,
                                invoiceNumber: c.invoiceNumber,
                                photos: c.receiptPhotos || [],
                              })
                            }
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#00668F] font-bold text-xs transition-colors cursor-pointer"
                          >
                            <ImageIcon size={13} />
                            <span>{c.invoiceNumber || 'Factura'}</span>
                            <span className="px-1.5 rounded-full text-[10px] bg-[#00668F] text-white font-mono">
                              {c.receiptPhotos.length}
                            </span>
                          </button>
                        ) : (
                          <span>{c.invoiceNumber || '—'}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 text-[11px] italic truncate">
                        {c.observations || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onCreateSolpedFromCost(c)}
                            className="p-1 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded transition-colors cursor-pointer"
                            title="Solicitar Insumo / Generar SOLPED"
                          >
                            <ShoppingCart size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditCostItem(c)}
                            className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-sky-50 rounded transition-colors cursor-pointer"
                            title="Editar rubro"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCostItem(c)}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
                            title="Eliminar rubro"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {rows.length > 1 && (
                <tfoot>
                  <tr className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900 text-xs">
                    <td colSpan={2} className="py-2.5 px-4 text-center">
                      Consolidados ({rows.length} rubros)
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">{formatCOP(sumVal)}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{sumIva > 0 ? formatCOP(sumIva) : '$ -'}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{sumRet > 0 ? formatCOP(sumRet) : '$ -'}</td>
                    <td className="py-2.5 px-3 text-right font-mono text-[#00668F]">{formatCOP(sumGrand)}</td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </div>
    );
  };

  if (selectedFolderCode === null) {
    return (
      <div className="space-y-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Folder size={16} className="text-[#00668F]" />
              <span>Carpetas de Control por ITEM Contractual</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cada carpeta agrupa sus rubros de costos directos, costos indirectos y facturación.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCreateFolder}
            className="px-3.5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer shrink-0"
          >
            <FolderPlus size={15} />
            <span>Crear ITEM / Carpeta</span>
          </button>
        </div>

        {allAvailableItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-3">
            <FolderPlus size={36} className="mx-auto text-slate-300" />
            <p className="text-sm font-bold text-slate-700">No hay carpetas ITEM creadas en este proyecto</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Crea una carpeta contractual (ej. ITEM 01) para registrar costos directos, indirectos y facturación.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allAvailableItems.map((item) => {
              const folderObj = projectItems.find((f) => f.code.toUpperCase() === item.code.toUpperCase());
              const folderCosts = costItems.filter((c) => (c.itemCode || '').toUpperCase() === item.code.toUpperCase());
              const directSum = folderCosts
                .filter((c) => c.costType !== 'indirecto')
                .reduce((s, c) => s + (c.actualTotal || c.plannedTotal || 0), 0);
              const indirectSum = folderCosts
                .filter((c) => c.costType === 'indirecto')
                .reduce((s, c) => s + (c.actualTotal || c.plannedTotal || 0), 0);
              const folderBills = billingItems.filter((b) => (b.itemCode || '').toUpperCase() === item.code.toUpperCase());
              const billedSum = folderBills.reduce((s, b) => s + (b.grandTotal || b.subtotal || 0), 0);

              return (
                <div
                  key={item.code}
                  onClick={() => onSelectFolder(item.code)}
                  className="bg-white rounded-2xl border border-slate-200/80 p-4 hover:border-[#00668F]/50 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="p-2 rounded-xl bg-sky-50 text-[#00668F] group-hover:bg-[#00668F] group-hover:text-white transition-colors shrink-0">
                        <Folder size={18} />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[11px] font-mono font-bold text-[#00668F] block">{item.code}</span>
                        <h4 className="text-xs font-bold text-slate-900 truncate">{item.name}</h4>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {folderObj && (
                        <button
                          type="button"
                          onClick={() => onDeleteFolder(folderObj)}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                          title="Eliminar carpeta ITEM"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                      <ChevronRight size={16} className="text-slate-400 group-hover:text-[#00668F]" />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Directos</span>
                      <span className="font-mono font-bold text-slate-800">{formatCOP(directSum)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Indirectos</span>
                      <span className="font-mono font-bold text-purple-700">{formatCOP(indirectSum)}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Facturado</span>
                      <span className="font-mono font-bold text-emerald-700">{formatCOP(billedSum)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectFolder(null)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-[#00668F] bg-sky-50 px-2 py-0.5 rounded-lg">
                {selectedFolderCode}
              </span>
              <h3 className="text-sm font-bold text-slate-900">
                {allAvailableItems.find((i) => i.code.toUpperCase() === selectedFolderCode.toUpperCase())?.name || selectedFolderCode}
              </h3>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Control contractual de costos directos, costos indirectos y facturación de este ITEM
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onCreateSolpedFromFolder(selectedFolderCode)}
            className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ShoppingCart size={13} />
            <span>Solicitar Insumo</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAddCost('directo', selectedFolderCode)}
            className="px-3 py-1.5 rounded-xl bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={13} />
            <span>Costo Directo</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAddCost('indirecto', selectedFolderCode)}
            className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={13} />
            <span>Costo Indirecto</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenAddBilling(selectedFolderCode)}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={13} />
            <span>Añadir Facturación</span>
          </button>
        </div>
      </div>

      {renderCostTable('directo', selectedFolderCode)}
      {renderCostTable('indirecto', selectedFolderCode)}
      <ProjectBillingTable
        selectedFolderCode={selectedFolderCode}
        billingItems={billingItems}
        projectMilestones={(project as any).milestones}
        taxRateLabel={taxRateLabel}
        onAddBilling={() => onOpenAddBilling(selectedFolderCode)}
        onDeleteBilling={onDeleteBilling}
      />
    </div>
  );
};
