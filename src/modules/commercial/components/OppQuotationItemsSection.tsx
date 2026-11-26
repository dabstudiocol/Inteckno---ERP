import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { OpportunityQuotation, OpportunityQuotationItem } from '../../../types';
import { getStoredTRM } from '../../../core/services/trmService';

interface OppQuotationItemsSectionProps {
  currentQuote: OpportunityQuotation;
  currentTrm: number;
  updateCurrentQuote: (updated: Partial<OpportunityQuotation>) => void;
}

export const OppQuotationItemsSection: React.FC<OppQuotationItemsSectionProps> = ({
  currentQuote,
  currentTrm,
  updateCurrentQuote,
}) => {
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newItemQty, setNewItemQty] = useState(1);
  const [newItemPrice, setNewItemPrice] = useState(0);
  const [newItemCategory, setNewItemCategory] = useState<string>('Servicio STC');

  const addTemplateItem = (category: string, description: string, qty: number, baseUsdPrice: number) => {
    const isCop = currentQuote.currency === 'COP';
    const trm = currentQuote.exchangeRateTRM || currentTrm || getStoredTRM();
    const item: OpportunityQuotationItem = {
      id: `ITEM-${Date.now()}`,
      category,
      description,
      qty,
      unitPrice: isCop ? Math.round(baseUsdPrice * trm) : baseUsdPrice,
      currency: currentQuote.currency || 'USD',
      discountPercent: 0,
    };
    updateCurrentQuote({ items: [...(currentQuote.items || []), item] });
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-slate-50 border border-gray-200 text-xs">
        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wide mr-1">
          Plantillas Rápidas STC ({currentQuote.currency || 'USD'}):
        </span>
        <button
          type="button"
          onClick={() =>
            addTemplateItem(
              'Servicio STC',
              'Empalme mayor en cable portador-tractor con certificación EN 12927',
              1,
              35000
            )
          }
          className="px-2.5 py-1 bg-white hover:bg-slate-200 text-gray-700 font-semibold rounded-lg border border-gray-300 text-[11px] cursor-pointer"
        >
          + Empalme EN 12927
        </button>
        <button
          type="button"
          onClick={() =>
            addTemplateItem(
              'Ensayos NDT/MRT',
              'Ensayo magneto-inductivo (MRT) de cable de acero con informe de degradación',
              1,
              11680
            )
          }
          className="px-2.5 py-1 bg-white hover:bg-slate-200 text-gray-700 font-semibold rounded-lg border border-gray-300 text-[11px] cursor-pointer"
        >
          + Ensayo MRT Nivel II
        </button>
        <button
          type="button"
          onClick={() =>
            addTemplateItem(
              'Repuestos OEM',
              'Kit de revestimiento de goma/polímero para poleas y balancines STC',
              16,
              850
            )
          }
          className="px-2.5 py-1 bg-white hover:bg-slate-200 text-gray-700 font-semibold rounded-lg border border-gray-300 text-[11px] cursor-pointer"
        >
          + Revestimiento Poleas OEM
        </button>
        <button
          type="button"
          onClick={() =>
            addTemplateItem(
              'Viáticos & Logística',
              'Desplazamiento, hospedaje y viáticos en sitio de cuadrilla técnica (4 personas)',
              1,
              6000
            )
          }
          className="px-2.5 py-1 bg-white hover:bg-slate-200 text-gray-700 font-semibold rounded-lg border border-gray-300 text-[11px] cursor-pointer"
        >
          + Viáticos Cuadrilla
        </button>
        <button
          type="button"
          onClick={() =>
            addTemplateItem(
              'Servicio STC',
              'Consultoría e Interventoría técnica especializada en sistemas de teleférico',
              1,
              4500
            )
          }
          className="px-2.5 py-1 bg-white hover:bg-slate-200 text-gray-700 font-semibold rounded-lg border border-gray-300 text-[11px] cursor-pointer"
        >
          + Interventoría STC
        </button>
      </div>

      <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-slate-50 border-b border-gray-200 text-[10px] uppercase font-bold text-gray-500 tracking-wider">
                <th className="p-3 w-8 text-center">#</th>
                <th className="p-3 w-32">Categoría</th>
                <th className="p-3">Descripción Técnica del Servicio / Pieza</th>
                <th className="p-3 w-20 text-center">Cant.</th>
                <th className="p-3 w-32 text-right">Precio Unit.</th>
                <th className="p-3 w-24 text-center">Desc %</th>
                <th className="p-3 w-32 text-right">Subtotal</th>
                <th className="p-3 w-10 text-center"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {(currentQuote.items || []).map((it, idx) => {
                const itQty = Math.max(1, Number(it.qty) || 1);
                const itPrice = Math.max(0, Number(it.unitPrice) || 0);
                const itDisc = Math.min(100, Math.max(0, Number(it.discountPercent) || 0));
                const lineSub = itQty * itPrice * (1 - itDisc / 100);

                return (
                  <tr key={it.id || idx} className="hover:bg-slate-50/70 transition-colors">
                    <td className="p-2 text-center text-gray-400 font-mono text-[11px]">{idx + 1}</td>

                    <td className="p-2 min-w-[170px]">
                      <CreatableSelect
                        value={it.category || 'Servicio STC'}
                        onChange={(val) => {
                          const newItems = [...(currentQuote.items || [])];
                          newItems[idx] = { ...newItems[idx], category: val || 'Servicio STC' };
                          updateCurrentQuote({ items: newItems });
                        }}
                        options={[
                          'Servicio STC',
                          'Ensayos NDT/MRT',
                          'Repuestos OEM',
                          'Viáticos & Logística',
                          'Ingeniería & Peritaje',
                        ]}
                        placeholder="Categoría..."
                        allowCustomText={true}
                        inputClassName="text-[11px] font-bold p-1 rounded-lg border border-gray-200 bg-white text-gray-700"
                      />
                    </td>

                    <td className="p-2">
                      <input
                        type="text"
                        value={it.description}
                        onChange={(e) => {
                          const newItems = [...(currentQuote.items || [])];
                          newItems[idx] = { ...newItems[idx], description: e.target.value };
                          updateCurrentQuote({ items: newItems });
                        }}
                        placeholder="Descripción del ítem..."
                        className="w-full text-xs p-1.5 rounded-lg border border-gray-200 focus:outline-hidden focus:border-[#00668F] font-medium text-gray-900 bg-white"
                      />
                    </td>

                    <td className="p-2 text-center">
                      <input
                        type="number"
                        min={1}
                        value={it.qty}
                        onChange={(e) => {
                          const newItems = [...(currentQuote.items || [])];
                          newItems[idx] = { ...newItems[idx], qty: Math.max(1, Number(e.target.value) || 1) };
                          updateCurrentQuote({ items: newItems });
                        }}
                        className="w-16 text-center text-xs p-1.5 rounded-lg border border-gray-200 focus:outline-hidden focus:border-[#00668F] font-bold text-gray-900 bg-white"
                      />
                    </td>

                    <td className="p-2 text-right">
                      <div className="relative">
                        <span className="absolute left-2 top-1.5 text-[10px] text-gray-400 font-bold">$</span>
                        <input
                          type="number"
                          min={0}
                          value={it.unitPrice || ''}
                          placeholder="0"
                          onChange={(e) => {
                            const newItems = [...(currentQuote.items || [])];
                            newItems[idx] = { ...newItems[idx], unitPrice: Math.max(0, Number(e.target.value) || 0) };
                            updateCurrentQuote({ items: newItems });
                          }}
                          className="w-28 text-right text-xs p-1.5 pl-4 rounded-lg border border-gray-200 focus:outline-hidden focus:border-[#00668F] font-bold text-gray-900 bg-white"
                        />
                      </div>
                    </td>

                    <td className="p-2 text-center">
                      <div className="relative inline-block">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={it.discountPercent ?? 0}
                          onChange={(e) => {
                            const newItems = [...(currentQuote.items || [])];
                            newItems[idx] = {
                              ...newItems[idx],
                              discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                            };
                            updateCurrentQuote({ items: newItems });
                          }}
                          className="w-16 text-center text-xs p-1.5 pr-4 rounded-lg border border-gray-200 focus:outline-hidden focus:border-[#00668F] font-medium text-gray-800 bg-white"
                        />
                        <span className="absolute right-1.5 top-1.5 text-[10px] text-gray-400 font-bold">%</span>
                      </div>
                    </td>

                    <td className="p-2 text-right font-bold text-gray-900 whitespace-nowrap text-xs">
                      ${Math.round(lineSub).toLocaleString()}{' '}
                      <span className="text-[10px] text-gray-500 font-normal">
                        {it.currency || currentQuote.currency}
                      </span>
                    </td>

                    <td className="p-2 text-center">
                      <button
                        type="button"
                        onClick={() => {
                          const updatedItems = currentQuote.items.filter((_, i) => i !== idx);
                          updateCurrentQuote({ items: updatedItems });
                        }}
                        className="text-gray-400 hover:text-red-600 transition-colors cursor-pointer p-1"
                        title="Eliminar ítem"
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

        <div className="p-3 bg-slate-50/80 border-t border-gray-200 flex flex-col md:flex-row items-stretch md:items-center gap-2">
          <div className="w-52 shrink-0">
            <CreatableSelect
              value={newItemCategory}
              onChange={(val) => setNewItemCategory(val || 'Servicio STC')}
              options={[
                'Servicio STC',
                'Ensayos NDT/MRT',
                'Repuestos OEM',
                'Viáticos & Logística',
                'Ingeniería & Peritaje',
              ]}
              placeholder="Categoría..."
              allowCustomText={true}
              inputClassName="text-xs p-2 rounded-xl border border-gray-300 bg-white font-semibold text-gray-700"
            />
          </div>

          <input
            type="text"
            placeholder="Descripción del servicio técnico o repuesto OEM..."
            value={newItemDesc}
            onChange={(e) => setNewItemDesc(e.target.value)}
            className="flex-1 text-xs p-2 rounded-xl border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F]"
          />

          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              title="Cantidad"
              placeholder="Cant"
              value={newItemQty}
              onChange={(e) => setNewItemQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-16 text-xs p-2 rounded-xl border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F] text-center font-bold"
            />
            <input
              type="number"
              min={0}
              title="Precio Unitario"
              placeholder="0"
              value={newItemPrice || ''}
              onChange={(e) => setNewItemPrice(Math.max(0, Number(e.target.value) || 0))}
              className="w-28 text-xs p-2 rounded-xl border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F] text-right font-bold"
            />
            <button
              type="button"
              onClick={() => {
                if (!newItemDesc.trim()) return;
                const newItem: OpportunityQuotationItem = {
                  id: `ITEM-${Date.now()}`,
                  category: newItemCategory,
                  description: newItemDesc.trim(),
                  qty: newItemQty,
                  unitPrice: newItemPrice,
                  currency: currentQuote.currency || 'USD',
                  discountPercent: 0,
                };
                updateCurrentQuote({ items: [...(currentQuote.items || []), newItem] });
                setNewItemDesc('');
                setNewItemQty(1);
                setNewItemPrice(0);
              }}
              className="px-3 py-2 bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0 shadow-2xs"
            >
              Añadir Ítem
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
