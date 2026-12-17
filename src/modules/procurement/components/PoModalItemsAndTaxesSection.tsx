import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { formatCOP } from '../../../core/services/trmService';
import type { Product } from '../../../types';

export interface PoModalItemRow {
  id: string;
  productId?: string;
  sku: string;
  name: string;
  unit: string;
  qty: number;
  ivaRate?: number;
  unitPriceCOP: number;
  unitPriceUSD: number;
  historicalPriceCOP?: number;
  priceConfirmedByPrompt?: boolean;
  itemCode?: string;
  costMatrixItemId?: string;
}

interface Props {
  items: PoModalItemRow[];
  products: Product[];
  currency: string;
  onAddItem: () => void;
  onUpdateItem: (id: string, field: keyof PoModalItemRow, value: any) => void;
  onSelectProduct: (rowId: string, productId: string) => void;
  onRequestDeleteItem: (rowId: string) => void;
  hasIva: boolean;
  setHasIva: (val: boolean) => void;
  ivaRate: number;
  setIvaRate: (val: number) => void;
  discountAmount: number;
  setDiscountAmount: (val: number) => void;
  discountMode?: 'amount' | 'percent';
  setDiscountMode?: (mode: 'amount' | 'percent') => void;
  discountCOP?: number;
  retentionAmount: number;
  setRetentionAmount: (val: number) => void;
  retentionMode?: 'amount' | 'percent';
  setRetentionMode?: (mode: 'amount' | 'percent') => void;
  retentionCOP?: number;
  notes: string;
  setNotes: (val: string) => void;
}

export const PoModalItemsAndTaxesSection: React.FC<Props> = ({
  items,
  products,
  currency,
  onAddItem,
  onUpdateItem,
  onSelectProduct,
  onRequestDeleteItem,
  hasIva,
  setHasIva,
  ivaRate,
  setIvaRate,
  discountAmount,
  setDiscountAmount,
  discountMode = 'amount',
  setDiscountMode,
  discountCOP = 0,
  retentionAmount,
  setRetentionAmount,
  retentionMode = 'amount',
  setRetentionMode,
  retentionCOP = 0,
  notes,
  setNotes,
}) => (
  <>
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-bold text-[#F8FAFC] text-xs">Insumos y Repuestos de la Orden</h4>
          <p className="text-[11px] text-[#94A3B8]">Detector de desvíos de precio &gt;25% activado</p>
        </div>
        <button
          type="button"
          onClick={onAddItem}
          className="px-2.5 py-1 rounded-xl bg-[#262B38] hover:bg-slate-200 text-[#94A3B8] font-bold flex items-center gap-1 transition-colors cursor-pointer"
        >
          <Plus size={13} /> Agregar Línea
        </button>
      </div>

      <div className="w-full overflow-x-auto rounded-xl  ">
        <table className="w-full text-left">
          <thead className="bg-[#161920] -b  text-[10px] uppercase font-bold text-[#94A3B8]">
            <tr>
              <th className="p-2.5">Catálogo / Insumo</th>
              <th className="p-2.5">Referencia</th>
              <th className="p-2.5">UM</th>
              <th className="p-2.5 text-center">Cant.</th>
              <th className="p-2.5 text-center">% IVA</th>
              <th className="p-2.5 text-right">Precio Unitario ({currency})</th>
              <th className="p-2.5 text-right">Subtotal COP</th>
              <th className="p-2.5 text-center">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((it) => {
              const deviation =
                it.historicalPriceCOP && it.historicalPriceCOP > 0
                  ? Math.abs(it.unitPriceCOP - it.historicalPriceCOP) / it.historicalPriceCOP
                  : 0;
              const isPriceAnomaly = deviation > 0.25;

              return (
                <tr key={it.id} className={isPriceAnomaly ? 'bg-amber-50/70' : 'hover:bg-[#161920]'}>
                  <td className="p-2 min-w-[260px] space-y-1">
                    <input
                      type="text"
                      required
                      placeholder="Descripción detallada / especificaciones a la medida del repuesto o servicio..."
                      value={it.name}
                      onChange={(e) => onUpdateItem(it.id, 'name', e.target.value)}
                      className="w-full px-2 py-1.5 text-xs rounded bg-[#262B38] font-semibold text-[#F8FAFC] focus:outline-hidden"
                    />
                    <div className="pt-0.5">
                      <CreatableSelect
                        options={products.map((p) => ({
                          id: p.id,
                          name: `${p.name} (${p.sku})`,
                          code: p.sku,
                        }))}
                        value={
                          it.productId && String(it.productId).startsWith('REQ-ITEM-')
                            ? 'Ítem libre de SOLPED'
                            : (it.productId || '')
                        }
                        onChange={(val) => {
                          if (val) onSelectProduct(it.id, val);
                        }}
                        placeholder="Buscar en catálogo existente..."
                      />
                      {it.productId && String(it.productId).startsWith('REQ-ITEM-') && (
                        <p className="mt-1 text-[10px] text-amber-300/90">
                          Sugerencia: crear en Catálogo Maestro si es recurrente.
                        </p>
                      )}
                    </div>
                  </td>

                  <td className="p-2 w-28">
                    <input
                      type="text"
                      value={it.sku}
                      onChange={(e) => onUpdateItem(it.id, 'sku', e.target.value)}
                      className="w-full px-2 py-1 font-mono text-xs  rounded bg-[#1E222B]"
                    />
                  </td>

                  <td className="p-2 w-28">
                    <CreatableSelect
                      value={it.unit || 'Und'}
                      onChange={(val) => onUpdateItem(it.id, 'unit', val || 'Und')}
                      options={['Und', 'Juego', 'Metro', 'Kg', 'Hora', 'Global']}
                      allowCustomText={true}
                    />
                  </td>

                  <td className="p-2 w-20 text-center">
                    <input
                      type="number"
                      min={1}
                      value={it.qty}
                      onChange={(e) => onUpdateItem(it.id, 'qty', Number(e.target.value))}
                      className="w-16 px-2 py-1 text-center font-bold text-xs  rounded bg-[#1E222B]"
                    />
                  </td>

                  <td className="p-2 w-24 text-center">
                    <CreatableSelect
                      value={String(it.ivaRate ?? (hasIva ? ivaRate : 0))}
                      onChange={(val) => onUpdateItem(it.id, 'ivaRate', Number(val) || 0)}
                      options={['0', '5', '19']}
                      allowCustomText={false}
                    />
                  </td>

                  <td className="p-2 w-36 text-right">
                    <input
                      type="number"
                      min={0}
                      value={currency === 'COP' ? it.unitPriceCOP : it.unitPriceUSD}
                      onChange={(e) =>
                        onUpdateItem(
                          it.id,
                          currency === 'COP' ? 'unitPriceCOP' : 'unitPriceUSD',
                          Number(e.target.value)
                        )
                      }
                      className={`w-full px-2 py-1 text-right font-mono font-bold text-xs rounded bg-[#262B38] text-[#F8FAFC] ${
                        isPriceAnomaly ? 'text-amber-300' : ''
                      }`}
                    />
                    {currency === 'COP' && (
                      <div className="text-[10px] font-mono text-[#94A3B8] text-right mt-0.5">
                        {formatCOP(it.unitPriceCOP)}
                      </div>
                    )}
                    {isPriceAnomaly && (
                      <span className="block text-[9px] text-amber-800 font-bold mt-0.5">
                        ⚠️ Desvío del +{Math.round(deviation * 100)}%
                      </span>
                    )}
                  </td>

                  <td className="p-2 text-right font-mono font-bold text-[#F8FAFC]">
                    {formatCOP(it.unitPriceCOP * it.qty)}
                  </td>

                  <td className="p-2 text-center">
                    <button
                      type="button"
                      onClick={() => onRequestDeleteItem(it.id)}
                      className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-[#161920]  ">
      <div>
        <label className="block text-[#94A3B8] font-semibold mb-1">IVA</label>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg bg-[#262B38] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setHasIva(true)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                hasIva ? 'bg-[#0284C7] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Con IVA
            </button>
            <button
              type="button"
              onClick={() => setHasIva(false)}
              className={`px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                !hasIva ? 'bg-[#F97316] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Sin IVA
            </button>
          </div>
          {hasIva && (
            <input
              type="number"
              min={0}
              max={100}
              value={ivaRate || ''}
              onChange={(e) => setIvaRate(Number(e.target.value) || 0)}
              placeholder="19"
              className="w-14 px-2 py-1.5 rounded-lg   bg-[#262B38] text-[#F8FAFC] text-xs font-mono text-right"
            />
          )}
        </div>
      </div>
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[#94A3B8] font-semibold">
            Descuento ({discountMode === 'percent' ? '%' : currency})
          </label>
          {setDiscountMode && (
            <div className="inline-flex rounded-md bg-[#262B38] p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setDiscountMode('amount')}
                className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                  discountMode === 'amount' ? 'bg-[#0284C7] text-white' : 'text-[#94A3B8]'
                }`}
              >
                $
              </button>
              <button
                type="button"
                onClick={() => setDiscountMode('percent')}
                className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                  discountMode === 'percent' ? 'bg-[#0284C7] text-white' : 'text-[#94A3B8]'
                }`}
              >
                %
              </button>
            </div>
          )}
        </div>
        <input
          type="number"
          min={0}
          max={discountMode === 'percent' ? 100 : undefined}
          value={discountAmount || ''}
          onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
          placeholder="0"
          className="w-full px-3 py-1.5 rounded-lg bg-[#262B38] text-[#F8FAFC] text-xs font-mono text-right"
        />
        {discountMode === 'percent' && discountCOP > 0 && (
          <div className="text-[10px] font-mono text-[#94A3B8] text-right mt-0.5">
            {formatCOP(discountCOP)}
          </div>
        )}
      </div>
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[#94A3B8] font-semibold">
            Retención ({retentionMode === 'percent' ? '%' : currency})
          </label>
          {setRetentionMode && (
            <div className="inline-flex rounded-md bg-[#262B38] p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setRetentionMode('amount')}
                className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                  retentionMode === 'amount' ? 'bg-[#0284C7] text-white' : 'text-[#94A3B8]'
                }`}
              >
                $
              </button>
              <button
                type="button"
                onClick={() => setRetentionMode('percent')}
                className={`px-1.5 py-0.5 rounded font-bold cursor-pointer ${
                  retentionMode === 'percent' ? 'bg-[#0284C7] text-white' : 'text-[#94A3B8]'
                }`}
              >
                %
              </button>
            </div>
          )}
        </div>
        <input
          type="number"
          min={0}
          max={retentionMode === 'percent' ? 100 : undefined}
          value={retentionAmount || ''}
          onChange={(e) => setRetentionAmount(Number(e.target.value) || 0)}
          placeholder="0"
          className="w-full px-3 py-1.5 rounded-lg bg-[#262B38] text-[#F8FAFC] text-xs font-mono text-right"
        />
        {retentionMode === 'percent' && retentionCOP > 0 && (
          <div className="text-[10px] font-mono text-[#94A3B8] text-right mt-0.5">
            {formatCOP(retentionCOP)}
          </div>
        )}
      </div>
    </div>

    <div className="p-4 bg-[#161920] rounded-xl">
      <label className="block text-[#94A3B8] font-semibold mb-1">Observaciones (PDF Proveedor)</label>
      <textarea
        rows={2}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="TODA FACTURA DEBE LLEVAR RELACIONADO EL NUMERO DE OC"
        className="w-full px-3 py-2 rounded-lg bg-[#262B38] text-[#F8FAFC] placeholder-[#94A3B8] text-xs focus:outline-hidden"
      />
    </div>
  </>
);
