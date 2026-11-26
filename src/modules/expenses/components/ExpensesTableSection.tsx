import React from 'react';
import {
  Building,
  Briefcase,
  ExternalLink,
  Sparkles,
  FileImage,
  Trash2,
} from 'lucide-react';
import type { ExpenseEntry, User } from '../../../types';
import { LightTable } from '../../../components/ui/LightTable';
import { DataOriginTooltip } from '../../../components/common/DataOriginTooltip';

interface ExpensesTableSectionProps {
  expenses: ExpenseEntry[];
  currentUser: User;
  isFinanceOrLeader: boolean;
  onOpenNewExpenseModal: () => void;
  onViewExpense: (exp: ExpenseEntry) => void;
  onApproveExpense: (id: string) => void;
  onDeleteExpense: (exp: ExpenseEntry) => void;
  onNavigateProjectCosts: (projectId: string) => void;
}

export const ExpensesTableSection: React.FC<ExpensesTableSectionProps> = ({
  expenses,
  currentUser,
  isFinanceOrLeader,
  onOpenNewExpenseModal,
  onViewExpense,
  onApproveExpense,
  onDeleteExpense,
  onNavigateProjectCosts,
}) => (
  <div className="bg-white rounded-xl p-3.5 sm:p-5 space-y-3.5">
    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
      <div>
        <h3 className="text-base font-bold text-slate-900">Comprobantes Radicados ({expenses.length})</h3>
        <p className="text-xs text-slate-500">Revisión contable y legalización por Gerencia Administrativa</p>
      </div>
    </div>

    <LightTable
      data={expenses}
      keyExtractor={(exp) => exp.id}
      emptyMessage="No hay comprobantes de gastos radicados"
      emptySubtitle="Escanea o sube facturas de campo para legalizar viáticos e imputar a la matriz de costos del proyecto."
      emptyAction={{
        label: '+ Subir Factura / Gasto',
        onClick: onOpenNewExpenseModal,
      }}
      columns={[
        {
          key: 'date',
          header: 'Fecha / Solicitante',
          render: (exp) => (
            <div>
              <div className="font-bold text-xs text-gray-900">{exp.userName}</div>
              <div className="text-[11px] text-gray-400">
                {exp.date} • Centro de Costos: <span className="font-semibold text-gray-600">{exp.costCenter}</span>
              </div>
            </div>
          ),
        },
        {
          key: 'imputation',
          header: 'Destino / Imputación',
          render: (exp) => {
            const isOficina = exp.imputationType === 'oficina' || !exp.projectCode;
            return (
              <div className="space-y-0.5">
                {isOficina ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                    <Building size={11} className="text-[#00668F]" /> Gasto Oficina / Sede
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (exp.projectId) onNavigateProjectCosts(exp.projectId);
                    }}
                    title={`Ir al Proyecto ${exp.projectCode} (Matriz de Costos)`}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-50 hover:bg-sky-100 text-[#00668F] text-[10px] font-bold transition-colors cursor-pointer group"
                  >
                    <Briefcase size={11} /> {exp.projectCode}
                    <ExternalLink size={9} className="opacity-60 group-hover:opacity-100 transition-opacity" />
                  </button>
                )}
                <div className="text-[11px] text-gray-500 font-medium">{exp.categoryLabel}</div>
              </div>
            );
          },
        },
        {
          key: 'supplier',
          header: 'Establecimiento / Factura',
          render: (exp) => (
            <div>
              <div className="font-bold text-xs text-gray-900 flex items-center gap-1.5">
                <span>{exp.supplierName || 'Comercio Local'}</span>
                {exp.aiExtracted && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-md bg-amber-50 text-amber-800 text-[9px] font-extrabold">
                    <Sparkles size={9} /> IA
                  </span>
                )}
              </div>
              <div className="text-[11px] text-gray-400">
                {exp.invoiceNumber ? `Fac: ${exp.invoiceNumber}` : 'Ticket'}
                {exp.supplierTaxId ? ` • ${exp.supplierTaxId}` : ''}
              </div>
            </div>
          ),
        },
        {
          key: 'description',
          header: 'Artículos / Concepto',
          render: (exp) => (
            <div>
              <div className="text-xs text-gray-800 font-medium line-clamp-1">{exp.description}</div>
              {exp.items && exp.items.length > 0 && (
                <div className="text-[10px] text-gray-400 font-medium">{exp.items.length} producto(s) desglosado(s)</div>
              )}
            </div>
          ),
        },
        {
          key: 'receiptPhotoUrl',
          header: 'Comprobante',
          align: 'center',
          render: (exp) => {
            const hasReceipt = Boolean(exp.receiptPhotoUrl);
            return (
              <button
                type="button"
                onClick={() => { if (hasReceipt) onViewExpense(exp); }}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold transition-all ${
                  hasReceipt ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer' : 'bg-gray-50 text-gray-300 cursor-default'
                }`}
              >
                <FileImage size={13} className={hasReceipt ? 'text-[#00668F]' : 'text-gray-300'} />
                <span>{hasReceipt ? 'Ver Factura' : 'Sin Foto'}</span>
              </button>
            );
          },
        },
        {
          key: 'amount',
          header: 'Total Factura',
          align: 'right',
          render: (exp) => (
            <div className="text-right">
              <div className="font-black text-xs text-gray-900 flex items-center justify-end gap-1">
                <span>{exp.currency} ${Number(exp.amount).toLocaleString()}</span>
                <DataOriginTooltip
                  trace={{
                    sourceModule: `Operaciones • Registro de Gastos (${exp.categoryLabel || exp.category})`,
                    sourceEntityId: exp.id,
                    sourceUser: exp.userName || 'Usuario',
                    sourceTimestamp: exp.date,
                    targetModule: exp.projectId || exp.projectCode ? `Matriz de Costos • ${exp.projectCode || 'Proyecto'}` : 'Gastos de Administración',
                    calculationLogic: exp.status === 'approved'
                      ? `Gasto aprobado por ${exp.approvedByName || 'Gerencia'} el ${exp.approvedAt ? new Date(exp.approvedAt).toLocaleDateString() : exp.date}`
                      : 'Pendiente de validación y legalización',
                    status: exp.status === 'approved' ? 'verified' : 'pending',
                  }}
                />
              </div>
              {exp.taxAmount ? <div className="text-[10px] text-gray-400">IVA: ${Number(exp.taxAmount).toLocaleString()}</div> : null}
            </div>
          ),
        },
        {
          key: 'status',
          header: 'Estado',
          align: 'center',
          render: (exp) => (
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${exp.status === 'approved' ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
              {exp.status === 'approved' ? 'Legalizado' : 'Pendiente V.B.'}
            </span>
          ),
        },
        {
          key: 'actions',
          header: 'Acción',
          align: 'right',
          render: (exp) => (
            <div className="flex items-center justify-end gap-2">
              {exp.status === 'pending' && isFinanceOrLeader && (
                exp.userId !== currentUser.id || currentUser.role === 'gerente_general' ? (
                  <button
                    type="button"
                    onClick={() => onApproveExpense(exp.id)}
                    className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-2xs cursor-pointer"
                  >
                    Legalizar
                  </button>
                ) : (
                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                    SoD: 2ª firma
                  </span>
                )
              )}
              <button
                type="button"
                onClick={() => onDeleteExpense(exp)}
                title="Eliminar Gasto"
                className="p-1 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <Trash2 size={13} />
              </button>
            </div>
          ),
        },
      ]}
    />
  </div>
);
