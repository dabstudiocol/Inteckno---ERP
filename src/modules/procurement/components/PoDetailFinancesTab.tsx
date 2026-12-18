import React from 'react';
import { Building2, DollarSign, Scale, CheckCircle2 } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { formatCOP } from '../../../core/services/trmService';
import type { PurchaseOrder } from '../../../types';

interface Props {
  po: PurchaseOrder;
  advancePercent: number;
  setAdvancePercent: (val: number) => void;
  advanceProofFile: string;
  setAdvanceProofFile: (val: string) => void;
  fiscalInvoiceNum: string;
  setFiscalInvoiceNum: (val: string) => void;
  fiscalInvoiceNit: string;
  setFiscalInvoiceNit: (val: string) => void;
  fiscalInvoiceDate: string;
  setFiscalInvoiceDate: (val: string) => void;
  invoicedQty: number;
  setInvoicedQty: (val: number) => void;
  totalOrderedQty: number;
  totalConformingQty: number;
  computedTotalCOP?: number;
  onUpdatePo: (updatedFields: Partial<PurchaseOrder>) => void;
  onSaveAdvancePayment: () => void;
  onAuthorizeThreeWayMatch: () => void;
  readOnly?: boolean;
  onGoToPayables?: () => void;
}

export const PoDetailFinancesTab: React.FC<Props> = ({
  po,
  advancePercent,
  setAdvancePercent,
  advanceProofFile,
  setAdvanceProofFile,
  fiscalInvoiceNum,
  setFiscalInvoiceNum,
  fiscalInvoiceNit,
  setFiscalInvoiceNit,
  fiscalInvoiceDate,
  setFiscalInvoiceDate,
  invoicedQty,
  setInvoicedQty,
  totalOrderedQty,
  totalConformingQty,
  computedTotalCOP,
  onUpdatePo,
  onSaveAdvancePayment,
  onAuthorizeThreeWayMatch,
  readOnly = false,
  onGoToPayables,
}) => (
  <div className="space-y-4">
    <div>
      <h3 className="text-sm font-bold text-slate-900">Gestión de Anticipos, Cartera y Cruce de 3 Vías</h3>
      <p className="text-xs text-slate-500">
        Condición indispensable para autorizar giros contables y pagos a proveedores
      </p>
    </div>

    <div className={readOnly ? 'hidden' : 'p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3 text-xs'}>
      <div className="flex items-center justify-between font-bold text-slate-900">
        <span className="flex items-center gap-1.5">
          <Building2 size={15} className="text-[#00668F]" /> Programación de Pagos & Vencimiento
        </span>
        <span
          className={`text-[11px] px-2.5 py-0.5 rounded-full font-bold ${
            po.paymentStatus === 'paid'
              ? 'bg-emerald-100 text-emerald-800'
              : po.paymentStatus === 'advance_paid'
              ? 'bg-purple-100 text-purple-800'
              : 'bg-amber-100 text-amber-800'
          }`}
        >
          {po.paymentStatus === 'paid' ? 'Pagado 100%' : po.paymentStatus === 'advance_paid' ? 'Anticipo Pagado' : 'Pendiente de Pago'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-slate-600 font-medium mb-1">Forma de Pago</label>
          <span className="font-bold text-slate-800 block capitalize">{po.paymentTermType || 'Crédito'} ({po.paymentTerms || '30 días'})</span>
        </div>
        <div>
          <label className="block text-slate-600 font-medium mb-1">Fecha Vencimiento</label>
          <span className="font-bold font-mono text-slate-800 block">{po.paymentDueDate || 'No definida'}</span>
        </div>
        <div>
          <label className="block text-slate-600 font-medium mb-1">Valor Total OC</label>
          <span className="font-black font-mono text-slate-900 block">{formatCOP(computedTotalCOP || po.totalAmountCOP || 0)}</span>
        </div>
        <div>
          <label className="block text-slate-600 font-medium mb-1">Saldo por Pagar</label>
          <span className="font-black font-mono text-rose-600 block">
            {(() => {
              const effTotal = computedTotalCOP || po.totalAmountCOP || 0;
              const paid = po.paidAmountCOP || (po.paymentStatus === 'paid' ? effTotal : 0);
              return formatCOP(Math.max(0, effTotal - paid));
            })()}
          </span>
        </div>
      </div>

      {!readOnly && po.paymentStatus !== 'paid' && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            disabled={po.threeWayMatchStatus !== 'matched'}
            title={po.threeWayMatchStatus !== 'matched' ? 'Requiere Cruce de 3 Vías autorizado' : 'Marcar orden como pagada al 100%'}
            onClick={() => {
              onUpdatePo({
                paymentStatus: 'paid',
                paidAmountCOP: po.totalAmountCOP || 0,
                notes: `${po.notes || ''} [Liquidado al 100% el ${new Date().toISOString().split('T')[0]}]`.trim(),
              });
            }}
            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold transition-all shadow-xs cursor-pointer"
          >
            ✓ Marcar como Pagado al 100%
          </button>
        </div>
      )}
    </div>

    <div className={readOnly ? 'hidden' : 'p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3 text-xs'}>
      <div className="flex items-center justify-between font-bold text-slate-900">
        <span className="flex items-center gap-1.5">
          <DollarSign size={15} className="text-emerald-600" /> Registro de Anticipo Financiero (30% / 50%)
        </span>
        <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
          {po.paymentStatus === 'advance_paid' ? 'Anticipo Girado' : 'Sin Anticipo Registrado'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-slate-600 font-medium mb-1">Porcentaje de Anticipo</label>
          <CreatableSelect
            value={
              advancePercent === 0 ? '0% (Pago contra entrega)' :
              advancePercent === 30 ? '30% de Anticipo' :
              advancePercent === 50 ? '50% de Anticipo' :
              advancePercent === 100 ? '100% Pago Anticipado' :
              `${advancePercent}%`
            }
            onChange={(val) => {
              if (val.includes('0%')) setAdvancePercent(0);
              else if (val.includes('30%')) setAdvancePercent(30);
              else if (val.includes('50%')) setAdvancePercent(50);
              else if (val.includes('100%')) setAdvancePercent(100);
              else {
                const num = parseInt(val.replace(/\D/g, ''), 10);
                setAdvancePercent(isNaN(num) ? 0 : num);
              }
            }}
            options={['0% (Pago contra entrega)', '30% de Anticipo', '50% de Anticipo', '100% Pago Anticipado']}
            placeholder="Anticipo..."
            allowCustomText={true}
            inputClassName="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
          />
        </div>

        <div>
          <label className="block text-slate-600 font-medium mb-1">Monto en COP del Anticipo</label>
          <input
            type="text"
            readOnly
            value={formatCOP(Math.round(((po.totalAmountCOP || 0) * advancePercent) / 100))}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-100 font-mono font-bold text-slate-800"
          />
        </div>

        <div>
          <label className="block text-slate-600 font-medium mb-1">Saldo Pendiente contra Entrega</label>
          <input
            type="text"
            readOnly
            value={(() => {
              const effTotal = computedTotalCOP || po.totalAmountCOP || 0;
              return formatCOP(Math.max(0, effTotal - Math.round((effTotal * advancePercent) / 100)));
            })()}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-100 font-mono font-bold text-emerald-700"
          />
        </div>
      </div>

      <div>
        <label className="block text-slate-600 font-medium mb-1">Soporte / Comprobante de Egreso</label>
        <input
          type="text"
          value={advanceProofFile}
          onChange={(e) => setAdvanceProofFile(e.target.value)}
          placeholder="Número de comprobante bancario o enlace del soporte PDF"
          className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
        />
      </div>

      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onSaveAdvancePayment}
          className="px-4 py-1.5 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold cursor-pointer transition-colors"
        >
          Guardar Registro de Anticipo
        </button>
      </div>
    </div>

    <div className="p-4 rounded-xl border-2 border-indigo-200 bg-indigo-50/50 space-y-3.5 text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-black text-indigo-950 text-sm">
          <Scale size={18} className="text-indigo-600" /> Cruce de Verificación de 3 Vías (Three-Way Match)
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full font-black text-[10px] uppercase tracking-wider ${
            po.threeWayMatchStatus === 'matched'
              ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
              : 'bg-amber-100 text-amber-900 border border-amber-300'
          }`}
        >
          {po.threeWayMatchStatus === 'matched' ? 'Cruce 100% Conforme' : 'Pendiente de Validación'}
        </span>
      </div>

      <p className="text-slate-600 text-xs">
        Por norma contable de Inteckno S.A.S., ninguna orden puede autorizarse para pago contable definitivo a menos que se cumpla la tríada:
        <strong className="block text-slate-900 mt-1">
          1. Cantidad Ordenada ({totalOrderedQty}) ≥ 2. Cantidad Recibida Conforme ({totalConformingQty}) == 3. Cantidad Facturada
        </strong>
      </p>

      {!readOnly && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div>
          <label className="block text-slate-700 font-bold mb-1">N° de Factura Fiscal del Proveedor *</label>
          <input
            type="text"
            required
            placeholder="Ej: FE-98402"
            value={fiscalInvoiceNum}
            onChange={(e) => setFiscalInvoiceNum(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold"
          />
        </div>
        <div>
          <label className="block text-slate-700 font-bold mb-1">NIT del Proveedor Emisor *</label>
          <input
            type="text"
            required
            placeholder="900.123.456-7"
            value={fiscalInvoiceNit}
            onChange={(e) => setFiscalInvoiceNit(e.target.value)}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
          />
        </div>
        <div>
          <label className="block text-slate-700 font-bold mb-1">Fecha de Factura Fiscal</label>
          <input
            type="date"
            value={fiscalInvoiceDate}
            onChange={(e) => {
              const val = e.target.value;
              setFiscalInvoiceDate(val);
              if (val) {
                const termText = String((po as any).paymentTermType || po.paymentTerms || '').toLowerCase();
                const match = termText.match(/(\d+)/);
                const days = termText.includes('contado') ? 0 : match ? Number(match[1]) : 0;
                const d = new Date(`${val}T00:00:00`);
                if (!Number.isNaN(d.getTime())) {
                  d.setDate(d.getDate() + days);
                  const dueDate = d.toISOString().split('T')[0];
                  onUpdatePo({ paymentDueDate: dueDate, ...( { fiscalInvoiceDate: val } as any ) });
                }
              }
            }}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
          />
        </div>
        <div>
          <label className="block text-slate-700 font-bold mb-1">Cantidad Facturada</label>
          <input
            type="number"
            min={0}
            value={invoicedQty || ''}
            onChange={(e) => setInvoicedQty(Number(e.target.value) || 0)}
            placeholder="0"
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold"
          />
        </div>
      </div>
      )}

      <div className="p-3 rounded-lg bg-white border border-indigo-100 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-slate-700">1. Orden de Compra Válida</span>
          <span className="text-emerald-600 font-bold">✓ {po.orderNumber}</span>
        </div>
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-slate-700">2. Ingreso Físico en Bodega Conforme</span>
          <span className={totalConformingQty > 0 ? 'text-emerald-600 font-bold' : 'text-amber-600 font-bold'}>
            {totalConformingQty > 0 ? `✓ ${totalConformingQty} unid conformes` : '⚠ Pendiente de entrega'}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-slate-700">3. Factura Fiscal Registrada</span>
          <span className={fiscalInvoiceNum.trim() ? 'text-emerald-600 font-bold' : 'text-rose-600 font-bold'}>
            {fiscalInvoiceNum.trim() ? `✓ ${fiscalInvoiceNum}` : '✗ Falta N° de factura'}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px] text-slate-500 font-medium">
          {po.threeWayMatchApprovedBy ? `Autorizado por: ${po.threeWayMatchApprovedBy}` : 'Requiere cumplir las 3 condiciones'}
        </span>
        {readOnly && onGoToPayables ? (
          <button
            type="button"
            onClick={onGoToPayables}
            className="px-4 py-2 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold cursor-pointer transition-colors flex items-center gap-1.5 shadow-xs"
          >
            Gestionar Pago y Cruce en Cuentas x Pagar →
          </button>
        ) : !readOnly ? (
          <button
            type="button"
            onClick={onAuthorizeThreeWayMatch}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <CheckCircle2 size={15} /> Autorizar Giro Contable
          </button>
        ) : null}
      </div>
    </div>
  </div>
);
