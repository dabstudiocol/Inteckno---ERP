import React from 'react';
import { ArrowDownLeft, ArrowUpRight, X } from 'lucide-react';
import type { Project } from '../../../types';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

interface PettyCashMovementModalProps {
  isOpen: boolean;
  movementType: 'egreso' | 'deposito';
  receiptNo: string;
  setReceiptNo: (v: string) => void;
  date: string;
  setDate: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  amount: number;
  setAmount: (v: number) => void;
  receivedBy: string;
  setReceivedBy: (v: string) => void;
  staffOptions: Array<{ value: string; label: string }>;
  dianDocType: 'FE' | 'DS' | 'ticket' | 'ninguno';
  setDianDocType: (v: 'FE' | 'DS' | 'ticket' | 'ninguno') => void;
  dianDocNumber: string;
  setDianDocNumber: (v: string) => void;
  imputationType: 'proyecto' | 'oficina';
  setImputationType: (v: 'proyecto' | 'oficina') => void;
  selectedProjectId: string;
  setSelectedProjectId: (v: string) => void;
  projects: Project[];
  observations: string;
  setObservations: (v: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const PettyCashMovementModal: React.FC<PettyCashMovementModalProps> = ({
  isOpen,
  movementType,
  receiptNo,
  setReceiptNo,
  date,
  setDate,
  description,
  setDescription,
  amount,
  setAmount,
  receivedBy,
  setReceivedBy,
  staffOptions,
  dianDocType,
  setDianDocType,
  dianDocNumber,
  setDianDocNumber,
  imputationType,
  setImputationType,
  selectedProjectId,
  setSelectedProjectId,
  projects,
  observations,
  setObservations,
  onClose,
  onSubmit,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl space-y-4 my-8 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-2xl flex items-center justify-center text-white ${
                movementType === 'deposito' ? 'bg-emerald-600' : 'bg-[#00668F]'
              }`}
            >
              {movementType === 'deposito' ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {movementType === 'deposito' ? 'Depósito / Reembolso de Caja Menor' : 'Registrar Egreso de Caja Menor'}
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {movementType === 'deposito' ? 'Inyección de liquidez o saldo inicial' : 'Pago en efectivo para suministros o viáticos'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">N° Recibo</label>
              <input
                type="text"
                value={receiptNo}
                onChange={(e) => setReceiptNo(e.target.value)}
                placeholder="ej. 20"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Fecha</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Descripción del Movimiento *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ej. Compra de repuestos / Transporte"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Importe ($ COP) *</label>
              <input
                type="number"
                required
                min={1}
                value={amount || ''}
                onChange={(e) => setAmount(Number(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-black text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Recibido por</label>
              <CreatableSelect
                options={staffOptions}
                value={receivedBy}
                onChange={(val) => setReceivedBy(val)}
                placeholder="Seleccionar colaborador..."
              />
            </div>
          </div>

          {movementType === 'egreso' && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Cruce Fiscal DIAN</span>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Tipo Comprobante</label>
                  <CreatableSelect
                    value={dianDocType}
                    options={[
                      { id: 'DS', name: 'Documento Soporte (DS)' },
                      { id: 'FE', name: 'Factura Electrónica (FE)' },
                      { id: 'ticket', name: 'Ticket / Comprobante' },
                      { id: 'ninguno', name: 'Sin comprobante formal' },
                    ]}
                    onChange={(val) => setDianDocType((val as any) || 'DS')}
                    placeholder="Tipo comprobante..."
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">N° Factura / DS</label>
                  <input
                    type="text"
                    value={dianDocNumber}
                    onChange={(e) => setDianDocNumber(e.target.value)}
                    placeholder="ej. DS-1046 o FE-1092"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-mono font-bold"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-[11px] font-bold text-slate-700">Imputación de Costo</label>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input type="radio" name="imputation" checked={imputationType === 'proyecto'} onChange={() => setImputationType('proyecto')} />
                <span>Proyecto STC</span>
              </label>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                <input type="radio" name="imputation" checked={imputationType === 'oficina'} onChange={() => setImputationType('oficina')} />
                <span>Oficina / Taller / SST</span>
              </label>
            </div>
            {imputationType === 'proyecto' && (
              <CreatableSelect
                value={selectedProjectId}
                options={projects.map((p) => ({ id: p.id, name: `${p.code} - ${p.name}` }))}
                onChange={(val) => setSelectedProjectId(val || '')}
                placeholder="Seleccionar proyecto..."
              />
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Observaciones / Rubro de Obra</label>
            <input
              type="text"
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              placeholder="Rubro o detalle..."
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl font-medium"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold cursor-pointer">
              Cancelar
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold shadow-xs cursor-pointer">
              Guardar Movimiento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
