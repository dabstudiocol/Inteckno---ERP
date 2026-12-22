import React, { useState } from 'react';
import { Package, AlertTriangle, ExternalLink } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import type { PurchaseOrder } from '../../../types';

interface Props {
  po: PurchaseOrder;
  totalOrderedQty: number;
  totalReceivedQty: number;
  totalConformingQty: number;
  nonConformingQty: number;
  setNonConformingQty: (val: number) => void;
  nonConformingReason: string;
  setNonConformingReason: (val: string) => void;
  onSaveNonConformity: () => void;
  onReceiveInWarehouse: () => void;
  onRegisterPartialReceipt?: (ea: { qty: number; remision: string; date: string; supportUrl?: string }) => void;
  readOnly?: boolean;
  onGoToInventory?: () => void;
}

export const PoDetailReceiptsTab: React.FC<Props> = ({
  po,
  totalOrderedQty,
  totalReceivedQty,
  totalConformingQty,
  nonConformingQty,
  setNonConformingQty,
  nonConformingReason,
  setNonConformingReason,
  onSaveNonConformity,
  onReceiveInWarehouse,
  onRegisterPartialReceipt,
  readOnly = false,
  onGoToInventory,
}) => {
  const pendingQty = Math.max(0, totalOrderedQty - totalReceivedQty);
  const [eaQty, setEaQty] = useState<number>(0);
  const [eaRemision, setEaRemision] = useState('');
  const [eaDate, setEaDate] = useState(new Date().toISOString().split('T')[0]);
  const [eaSupportUrl, setEaSupportUrl] = useState('');
  const [uploadingEa, setUploadingEa] = useState(false);
  const partialReceipts: any[] = (po as any).partialReceipts || [];

  return (
  <div className="space-y-4">
    <div>
      <h3 className="text-sm font-bold text-slate-900">Control de Ingreso Físico a Bodega</h3>
      <p className="text-xs text-slate-500">
        Diferenciación entre piezas conformes (listas para uso) y rechazadas por no conformidad
      </p>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Cantidad Pedida</div>
        <div className="text-xl font-black text-slate-900 mt-1">{totalOrderedQty} unid</div>
        <div className="text-[10px] text-slate-400">Total en orden de compra</div>
      </div>

      <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
        <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Conforme (En Existencias)</div>
        <div className="text-xl font-black text-emerald-800 mt-1">{totalConformingQty} unid</div>
        <div className="text-[10px] text-emerald-600">Aceptadas por calidad y almacén</div>
      </div>

      <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
        <div className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">No Conforme (Rechazado)</div>
        <div className="text-xl font-black text-rose-800 mt-1">{nonConformingQty} unid</div>
        <div className="text-[10px] text-rose-600">Rechazadas por golpe o medida</div>
      </div>
    </div>

    <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
      <div>
        <div className="font-bold text-emerald-900 flex items-center gap-1.5 text-sm">
          <Package size={16} className="text-emerald-700" />
          <span>Recepción de Mercancía en Almacén</span>
        </div>
        <p className="text-emerald-700 text-[11px] mt-0.5">
          {po.status === 'received'
            ? 'La totalidad de los ítems de esta orden fueron recibidos en bodega física.'
            : `Pendientes por ingresar: ${Math.max(0, totalOrderedQty - totalReceivedQty)} unid. Realiza el conteo y verificación de remisión.`}
        </p>
      </div>
    </div>

    {/* ACTA DE ENTRADA PARCIAL (EA) */}
    {!readOnly && onRegisterPartialReceipt && pendingQty > 0 && (
      <div className="p-4 rounded-xl border border-sky-200 bg-sky-50/50 space-y-3 text-xs">
        <div className="font-bold text-slate-900">Registrar Acta de Entrada de Almacén (EA) — Entrega Parcial</div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Cantidad a ingresar hoy (Máx: {pendingQty})</label>
            <input
              type="number"
              min={1}
              max={pendingQty}
              value={eaQty || ''}
              onChange={(e) => setEaQty(Number(e.target.value) || 0)}
              placeholder="0"
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">N° Remisión del Proveedor *</label>
            <input
              type="text"
              value={eaRemision}
              onChange={(e) => setEaRemision(e.target.value)}
              placeholder="Ej: REM-4501"
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Fecha de Ingreso</label>
            <input
              type="date"
              value={eaDate}
              onChange={(e) => setEaDate(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono"
            />
          </div>
          <div>
            <label className="block text-slate-700 font-semibold mb-1">Soporte Remisión (PDF/Img)</label>
            <input
              type="file"
              accept=".pdf,image/*"
              disabled={uploadingEa}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploadingEa(true);
                try {
                  const res = await uploadInventoryDocument('remisiones_oc', file);
                  if (res?.urlArchivo) setEaSupportUrl(res.urlArchivo);
                } finally {
                  setUploadingEa(false);
                }
              }}
              className="w-full text-[11px] file:mr-2 file:py-1 file:px-2 file:rounded-md file:border-0 file:bg-[#003650] file:text-white file:font-bold cursor-pointer"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            disabled={uploadingEa || eaQty <= 0 || eaQty > pendingQty || !eaRemision.trim()}
            onClick={() => {
              onRegisterPartialReceipt({ qty: eaQty, remision: eaRemision.trim(), date: eaDate, supportUrl: eaSupportUrl });
              setEaQty(0);
              setEaRemision('');
              setEaSupportUrl('');
            }}
            className="px-4 py-2 rounded-xl bg-[#003650] hover:bg-[#00283c] disabled:opacity-40 text-white font-bold cursor-pointer transition-colors"
          >
            {uploadingEa ? 'Subiendo soporte...' : '+ Registrar Acta EA'}
          </button>
        </div>
      </div>
    )}

    {/* HISTORIAL DE ACTAS PARCIALES */}
    {partialReceipts.length > 0 && (
      <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
        <div className="px-3.5 py-2 bg-slate-100 font-bold text-slate-800">Historial de Actas de Entrada (EA)</div>
        <table className="w-full text-left">
          <thead className="bg-slate-50 text-slate-500 text-[10px] uppercase">
            <tr>
              <th className="p-2.5">Acta EA</th>
              <th className="p-2.5">Remisión</th>
              <th className="p-2.5">Fecha</th>
              <th className="p-2.5 text-right">Cantidad</th>
              <th className="p-2.5 text-center">Soporte</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {partialReceipts.map((ea, i) => (
              <tr key={ea.id || i}>
                <td className="p-2.5 font-mono font-bold text-[#00668F]">{ea.id}</td>
                <td className="p-2.5 font-mono">{ea.remision}</td>
                <td className="p-2.5 text-slate-500">{ea.date}</td>
                <td className="p-2.5 text-right font-bold text-emerald-700">+{ea.qty} und</td>
                <td className="p-2.5 text-center">
                  {(ea.supportUrl || (ea as any).attachmentDataUrl) ? (
                    <a href={ea.supportUrl || (ea as any).attachmentDataUrl} target="_blank" rel="noopener noreferrer" className="text-[#00668F] underline font-bold inline-flex items-center gap-1">
                      <ExternalLink size={12} /> Ver Soporte
                    </a>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}

    {readOnly && onGoToInventory && (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onGoToInventory}
          className="px-4 py-2 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white font-bold text-xs cursor-pointer transition-colors"
        >
          Ir a Recepciones OC en Inventarios →
        </button>
      </div>
    )}

    {!readOnly && (
      <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/50 space-y-3 text-xs">
      <div className="flex items-center gap-2 font-bold text-rose-900">
        <AlertTriangle size={16} /> Registro y Devolución por No Conformidad Técnica
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-slate-700 font-semibold mb-1">Cantidad de Piezas Rechazadas</label>
          <input
            type="number"
            min={0}
            value={nonConformingQty}
            onChange={(e) => setNonConformingQty(Number(e.target.value))}
            className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold"
          />
        </div>
        <div>
          <label className="block text-slate-700 font-semibold mb-1">Causa del Rechazo</label>
          <CreatableSelect
            options={[
              { id: 'Falta de Certificado Mill Test', name: 'Falta de Certificado Mill Test / Calidad' },
              { id: 'Golpe o daño en transporte', name: 'Golpe o daño severo en transporte' },
              { id: 'Medida o diámetro dimensional erróneo', name: 'Medida o diámetro dimensional erróneo' },
              { id: 'Referencia distinta a la especificada en plano', name: 'Referencia distinta a la especificada en plano' },
              { id: 'Oxidación o defecto superficial', name: 'Oxidación o defecto superficial' },
            ]}
            value={nonConformingReason}
            onChange={(val) => setNonConformingReason(val)}
            allowCustomText={true}
            placeholder="Seleccionar o escribir causa..."
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <span className="text-[11px] text-slate-600">
          {po.returnNoteNumber ? `Nota de Devolución Emitida: ${po.returnNoteNumber}` : 'Al registrar, se genera el soporte para nota crédito o reposición.'}
        </span>
        <button
          type="button"
          onClick={onSaveNonConformity}
          className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer transition-colors"
        >
          Generar Nota de Devolución
        </button>
      </div>
    </div>
    )}
  </div>
  );
};
