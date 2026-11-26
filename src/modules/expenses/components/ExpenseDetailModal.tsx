import React from 'react';
import { FileImage, X } from 'lucide-react';
import type { ExpenseEntry } from '../../../types';

interface ExpenseDetailModalProps {
  expense: ExpenseEntry | null;
  onClose: () => void;
}

export const ExpenseDetailModal: React.FC<ExpenseDetailModalProps> = ({ expense, onClose }) => {
  if (!expense) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-white rounded-t-2xl sm:rounded-xl p-5 sm:p-6 shadow-xl space-y-4 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FileImage size={18} className="text-[#00668F]" />
            <h3 className="text-sm font-bold text-slate-900">Detalle Contable de la Factura</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X size={14} />
          </button>
        </div>

        <div className="w-full h-56 bg-slate-100 rounded-xl overflow-hidden flex items-center justify-center border border-slate-200">
          {expense.receiptPhotoUrl ? (
            <img src={expense.receiptPhotoUrl} alt="Comprobante de Gasto" className="w-full h-full object-contain" />
          ) : (
            <div className="text-gray-400 text-xs font-semibold">Sin imagen adjunta</div>
          )}
        </div>

        <div className="bg-slate-50 p-4 rounded-2xl space-y-2 text-xs">
          <div className="flex justify-between items-center pb-2 border-b border-gray-200/60">
            <span className="text-gray-500 font-medium">Establecimiento / Empresa:</span>
            <span className="font-bold text-gray-900">{expense.supplierName || 'Comercio Local'}</span>
          </div>
          {expense.supplierTaxId && (
            <div className="flex justify-between items-center pb-2 border-b border-gray-200/60">
              <span className="text-gray-500 font-medium">NIT / Identificación:</span>
              <span className="font-semibold text-gray-700">{expense.supplierTaxId}</span>
            </div>
          )}
          <div className="flex justify-between items-center pb-2 border-b border-gray-200/60">
            <span className="text-gray-500 font-medium">N° de Factura:</span>
            <span className="font-bold text-[#00668F]">{expense.invoiceNumber || 'Ticket POS'}</span>
          </div>
          <div className="flex justify-between items-center pb-2 border-b border-gray-200/60">
            <span className="text-gray-500 font-medium">Imputación Contable:</span>
            <span className="font-bold text-gray-900">
              {expense.imputationType === 'oficina'
                ? 'Gastos de Oficina / Sede'
                : `Proyecto STC ${expense.projectCode || ''}`}
            </span>
          </div>

          {expense.items && expense.items.length > 0 && (
            <div className="pt-2 pb-2 border-b border-gray-200/60 space-y-1.5">
              <span className="font-bold text-gray-700 block text-[11px]">Productos / Servicios:</span>
              <div className="space-y-1 bg-white p-2.5 rounded-xl shadow-2xs">
                {expense.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between items-center text-[11px]">
                    <span className="text-gray-700 font-medium">{it.quantity}x {it.description}</span>
                    <span className="font-bold text-gray-900">${it.total.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1 pt-1">
            {expense.subtotal ? (
              <div className="flex justify-between items-center text-gray-500">
                <span>Subtotal:</span>
                <span>${expense.subtotal.toLocaleString()}</span>
              </div>
            ) : null}
            {expense.taxAmount ? (
              <div className="flex justify-between items-center text-gray-500">
                <span>IVA / Impuestos:</span>
                <span>+${expense.taxAmount.toLocaleString()}</span>
              </div>
            ) : null}
            <div className="flex justify-between items-center pt-1 border-t border-gray-200">
              <span className="text-gray-700 font-bold">Total Factura:</span>
              <span className="font-black text-sm text-gray-900">
                {expense.currency} ${Number(expense.amount).toLocaleString()}
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-[#00668F] text-white text-xs font-bold hover:bg-[#005073] shadow-2xs cursor-pointer"
          >
            Cerrar Visor
          </button>
        </div>
      </div>
    </div>
  );
};
