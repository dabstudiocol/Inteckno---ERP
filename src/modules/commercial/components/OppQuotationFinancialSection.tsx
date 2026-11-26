import React from 'react';
import { Sparkles, Loader2, ArrowRightLeft } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { Opportunity, OpportunityQuotation } from '../../../types';
import { getStoredTRM } from '../../../core/services/trmService';

interface OppQuotationFinancialSectionProps {
  currentQuote: OpportunityQuotation;
  currentTrm: number;
  isAnalyzingCustoms: boolean;
  onAnalyzeCustoms: () => void;
  updateCurrentQuote: (updated: Partial<OpportunityQuotation>) => void;
  setEditingOpp: React.Dispatch<React.SetStateAction<Opportunity | null>>;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const OppQuotationFinancialSection: React.FC<OppQuotationFinancialSectionProps> = ({
  currentQuote,
  currentTrm,
  isAnalyzingCustoms,
  onAnalyzeCustoms,
  updateCurrentQuote,
  setEditingOpp,
  notify,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-bold text-gray-700 uppercase tracking-wide text-[10px] block">
            Condiciones Comerciales, Logísticas & Incoterms
          </span>
          {currentQuote.customsAssistedByLuciana && (
            <span className="flex items-center gap-1 text-[10px] font-bold text-[#00668F] bg-[#00668F]/10 px-2 py-0.5 rounded-full">
              <Sparkles size={11} />
              <span>Asistido por LUC-IA-NA</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-gray-600 mb-0.5">
              Descuento Comercial Global (%)
            </label>
            <div className="relative">
              <input
                type="number"
                min={0}
                max={100}
                value={currentQuote.discountPercent || ''}
                placeholder="0"
                onChange={(e) => {
                  const val = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                  updateCurrentQuote({ discountPercent: val });
                }}
                className="w-full text-xs p-2 pr-6 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F] font-bold"
              />
              <span className="absolute right-2.5 top-2 text-[11px] font-bold text-gray-400">%</span>
            </div>
            <span className="text-[10px] text-gray-400">Rango permitido: 0% a 100%</span>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-600 mb-0.5">
              Flete / Viáticos de Campo ({currentQuote.currency})
            </label>
            <input
              type="number"
              min={0}
              value={currentQuote.logisticsCost || ''}
              placeholder="0"
              onChange={(e) => updateCurrentQuote({ logisticsCost: Math.max(0, Number(e.target.value) || 0) })}
              className="w-full text-xs p-2 rounded-xl border border-gray-300 focus:outline-hidden focus:border-[#00668F] font-medium"
            />
            <span className="text-[10px] text-gray-400">Según Incoterm acordado</span>
          </div>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-gray-200 space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-[11px] font-bold text-gray-700">
              Términos de Pago & Costo Financiero de Capital
            </label>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                (currentQuote.paymentTermSurchargePercent || 0) > 0
                  ? 'bg-amber-100 text-amber-800'
                  : (currentQuote.paymentTermSurchargePercent || 0) < 0
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-gray-700'
              }`}
            >
              {(currentQuote.paymentTermSurchargePercent || 0) > 0
                ? `+${currentQuote.paymentTermSurchargePercent}% recargo crédito`
                : (currentQuote.paymentTermSurchargePercent || 0) < 0
                ? `${currentQuote.paymentTermSurchargePercent}% descuento contado`
                : 'Sin recargo (0%)'}
            </span>
          </div>

          <CreatableSelect
            options={[
              { id: 'anticipo_50_50', name: '50% Anticipo + 50% Entrega (Estándar Inteckno - 0% recargo)' },
              { id: 'contado', name: '100% Contado / Pronto Pago (-2.0% Descuento Financiero)' },
              { id: 'credito_30', name: 'Crédito a 30 días (+2.0% Costo Financiero de Capital)' },
              { id: 'credito_60', name: 'Crédito a 60 días (+4.5% Costo Financiero de Capital)' },
              { id: 'credito_90', name: 'Crédito a 90 días (+7.0% Costo Financiero Licitaciones)' },
              { id: 'contra_entrega', name: '100% Contra entrega a satisfacción (0% recargo)' },
              { id: 'personalizado', name: 'Personalizado (Definir texto y recargo)' },
            ]}
            value={currentQuote.paymentTermType || 'anticipo_50_50'}
            onChange={(val) => {
              const type = val as any;
              let paymentTermsText = currentQuote.paymentTerms;
              if (type === 'anticipo_50_50')
                paymentTermsText = '50% anticipo al ordenar, 50% contra entrega de informe técnico avalado';
              else if (type === 'contado')
                paymentTermsText = '100% anticipado / contado contra orden de compra formal';
              else if (type === 'credito_30')
                paymentTermsText = 'Crédito neto a 30 días calendario post-facturación electrónica';
              else if (type === 'credito_60')
                paymentTermsText = 'Crédito neto a 60 días calendario con radicación de factura';
              else if (type === 'credito_90')
                paymentTermsText = 'Crédito a 90 días calendario para licitación pública con acta de recibo';
              else if (type === 'contra_entrega')
                paymentTermsText = '100% contra entrega e instalación técnica a satisfacción';

              updateCurrentQuote({
                paymentTermType: type,
                paymentTerms: paymentTermsText,
              });
            }}
            placeholder="Condición de pago..."
          />

          <div className="grid grid-cols-4 gap-2">
            <input
              type="text"
              value={currentQuote.paymentTerms}
              onChange={(e) => updateCurrentQuote({ paymentTerms: e.target.value })}
              placeholder="Texto de términos de pago para la cotización PDF..."
              className="col-span-3 text-xs p-2 rounded-xl border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F]"
            />
            <div className="relative">
              <input
                type="number"
                step={0.5}
                value={currentQuote.paymentTermSurchargePercent ?? 0}
                onChange={(e) =>
                  updateCurrentQuote({ paymentTermSurchargePercent: Number(e.target.value) || 0 })
                }
                title="Recargo o Descuento Financiero %"
                className="w-full text-xs p-2 pr-5 rounded-xl border border-gray-300 bg-white text-right font-bold focus:outline-hidden focus:border-[#00668F]"
              />
              <span className="absolute right-2 top-2 text-[10px] text-gray-400 font-bold">%</span>
            </div>
          </div>
        </div>

        <div className="p-3 bg-slate-50 rounded-xl border border-gray-200 space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-[11px] font-bold text-gray-700">
              Incoterm Pactado & Cobertura Logística
            </label>
            <span className="text-[10px] text-gray-500 font-bold">Incoterms® 2020</span>
          </div>

          <CreatableSelect
            options={[
              { id: 'DDP', name: 'DDP - Delivered Duty Paid (En Sitio con flete, seguro y aduana)' },
              { id: 'DAP', name: 'DAP - Delivered at Place (Puesto en sitio sin desaduanar)' },
              { id: 'CIF', name: 'CIF / CIP - Cost, Insurance & Freight (Puerto/Aeropuerto destino)' },
              { id: 'FOB', name: 'FOB / FCA - Libre a Bordo (Puerto/Aeropuerto de origen)' },
              { id: 'EXW', name: 'EXW - En Fábrica / Taller Inteckno Medellín (Cliente retira)' },
              { id: 'personalizado', name: 'Incoterm Personalizado' },
            ]}
            value={currentQuote.incotermType || 'DDP'}
            onChange={(val) => {
              const type = val as any;
              let incotermText = currentQuote.incoterm || '';
              if (type === 'EXW') incotermText = 'EXW Fábrica Inteckno (Medellín, Colombia)';
              else if (type === 'FOB') incotermText = 'FOB Puerto de Embarque / Aeropuerto Origen';
              else if (type === 'CIF') incotermText = 'CIF Puerto / Aeropuerto Destino (Con Seguro Marítimo/Aéreo)';
              else if (type === 'DAP') incotermText = 'DAP En Sitio / Estación Teleférico (Sin Desaduanar)';
              else if (type === 'DDP')
                incotermText = 'DDP En Sitio de Operación (Nacionalizado, Impuestos y Flete Incluidos)';

              updateCurrentQuote({
                incotermType: type,
                incoterm: incotermText,
              });
            }}
            placeholder="Incoterm..."
          />

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={currentQuote.incoterm || ''}
              onChange={(e) => updateCurrentQuote({ incoterm: e.target.value })}
              placeholder="Lugar de entrega Incoterm..."
              className="w-full text-xs p-2 rounded-xl border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F]"
            />
            <input
              type="text"
              value={currentQuote.validUntil}
              onChange={(e) => updateCurrentQuote({ validUntil: e.target.value })}
              placeholder="Vigencia (ej: 30 días)"
              className="w-full text-xs p-2 rounded-xl border border-gray-300 bg-white focus:outline-hidden focus:border-[#00668F]"
            />
          </div>
        </div>

        <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
              Costos Aduaneros DIAN & Nacionalización OEM
            </span>
            <button
              type="button"
              disabled={isAnalyzingCustoms}
              onClick={onAnalyzeCustoms}
              className="flex items-center gap-1.5 px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold transition-all shadow-2xs cursor-pointer self-start sm:self-auto disabled:opacity-50"
            >
              {isAnalyzingCustoms ? (
                <>
                  <Loader2 size={12} className="animate-spin" />
                  <span>Liquidando con LUC-IA-NA...</span>
                </>
              ) : (
                <>
                  <Sparkles size={12} />
                  <span>LUC-IA-NA: Liquidar Arancel DIAN</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-amber-800 mb-0.5">Subpartida DIAN</label>
              <input
                type="text"
                value={currentQuote.customsSubheading || '8431.39.00.00'}
                onChange={(e) => updateCurrentQuote({ customsSubheading: e.target.value })}
                placeholder="8431.39.00.00"
                className="w-full text-xs p-1.5 rounded-lg border border-amber-300 bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-amber-800 mb-0.5">Arancel DIAN (%)</label>
              <input
                type="number"
                step={0.01}
                value={Math.round((currentQuote.customsDutyRate || 0.05) * 100)}
                onChange={(e) => updateCurrentQuote({ customsDutyRate: Number(e.target.value) / 100 })}
                className="w-full text-xs p-1.5 rounded-lg border border-amber-300 bg-white font-bold"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-amber-800 mb-0.5">
                Gastos SIA / Portuario ($)
              </label>
              <input
                type="number"
                value={currentQuote.importFees || ''}
                placeholder="0"
                onChange={(e) => updateCurrentQuote({ importFees: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full text-xs p-1.5 rounded-lg border border-amber-300 bg-white font-bold"
              />
            </div>
          </div>

          {currentQuote.customsLucianaNotes && (
            <div className="p-2 bg-white rounded-lg border border-amber-200 text-[11px] text-amber-950 leading-relaxed">
              <strong className="text-amber-900 block font-semibold mb-0.5">
                Dictamen de Comercio Exterior LUC-IA-NA:
              </strong>
              {currentQuote.customsLucianaNotes}
            </div>
          )}
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-gray-200 space-y-3 text-xs flex flex-col justify-between">
        <div>
          <span className="font-bold text-gray-700 uppercase tracking-wide text-[10px] block mb-2">
            Liquidación Económica & Impuestos
          </span>

          <div className="space-y-1.5 border-b border-gray-200 pb-3">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal Bruto Ítems:</span>
              <span className="font-medium text-gray-800">
                ${Math.round(currentQuote.subtotal || 0).toLocaleString()} {currentQuote.currency}
              </span>
            </div>

            {(currentQuote.discountAmount || 0) > 0 && (
              <div className="flex justify-between text-emerald-600 font-medium">
                <span>(-) Descuento Comercial ({currentQuote.discountPercent}%):</span>
                <span>
                  -${Math.round(currentQuote.discountAmount || 0).toLocaleString()} {currentQuote.currency}
                </span>
              </div>
            )}

            {(currentQuote.paymentTermSurchargeAmount || 0) !== 0 && (
              <div
                className={`flex justify-between font-medium ${
                  (currentQuote.paymentTermSurchargeAmount || 0) > 0 ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                <span>
                  {(currentQuote.paymentTermSurchargeAmount || 0) > 0
                    ? '(+) Costo Financiero Crédito'
                    : '(-) Descuento Pronto Pago'}{' '}
                  ({currentQuote.paymentTermSurchargePercent}%):
                </span>
                <span>
                  {(currentQuote.paymentTermSurchargeAmount || 0) > 0 ? '+' : '-'}$
                  {Math.abs(Math.round(currentQuote.paymentTermSurchargeAmount || 0)).toLocaleString()}{' '}
                  {currentQuote.currency}
                </span>
              </div>
            )}

            {(currentQuote.logisticsCost || 0) > 0 && (
              <div className="flex justify-between text-gray-600">
                <span>(+) Logística y Viáticos ({currentQuote.incoterm || 'DDP'}):</span>
                <span className="font-medium text-gray-800">
                  +${Math.round(currentQuote.logisticsCost || 0).toLocaleString()} {currentQuote.currency}
                </span>
              </div>
            )}

            {currentQuote.operationType === 'importacion' && (
              <>
                <div className="flex justify-between text-gray-600">
                  <span>
                    (+) Arancel Aduanero DIAN ({((currentQuote.customsDutyRate || 0.05) * 100).toFixed(0)}%):
                  </span>
                  <span className="font-medium text-gray-800">
                    +${Math.round(currentQuote.customsDutyAmount || 0).toLocaleString()} {currentQuote.currency}
                  </span>
                </div>
                {(currentQuote.importFees || 0) > 0 && (
                  <div className="flex justify-between text-gray-600">
                    <span>(+) Gastos de Agenciamiento SIA / Puerto:</span>
                    <span className="font-medium text-gray-800">
                      +${Math.round(currentQuote.importFees || 0).toLocaleString()} {currentQuote.currency}
                    </span>
                  </div>
                )}
              </>
            )}

            <div className="flex justify-between items-center text-gray-600 pt-1">
              <span className="flex items-center gap-1">
                <span>IVA:</span>
                <div className="w-48">
                  <CreatableSelect
                    value={
                      (currentQuote.taxRate ?? 0.19) === 0.19
                        ? '19% (Pleno Colombia)'
                        : '0% (Exento Exportación E.T. Art 481)'
                    }
                    onChange={(val) => {
                      if (val.startsWith('0%')) updateCurrentQuote({ taxRate: 0 });
                      else updateCurrentQuote({ taxRate: 0.19 });
                    }}
                    options={['19% (Pleno Colombia)', '0% (Exento Exportación E.T. Art 481)']}
                    placeholder="IVA..."
                    allowCustomText={false}
                    inputClassName="text-[11px] p-0.5 rounded border border-gray-300 bg-white font-medium"
                  />
                </div>
              </span>
              <span className="font-medium text-gray-800">
                ${Math.round(currentQuote.taxAmount || 0).toLocaleString()} {currentQuote.currency}
              </span>
            </div>
          </div>

          <div className="pt-2.5 space-y-1">
            <div className="flex justify-between items-center">
              <span className="font-bold text-gray-900 text-xs uppercase tracking-wide">
                VALOR TOTAL FACTURADO:
              </span>
              <span className="text-base font-extrabold text-[#00668F]">
                ${Math.round(currentQuote.total || 0).toLocaleString()} {currentQuote.currency}
              </span>
            </div>

            {currentQuote.currency !== 'COP' && currentQuote.exchangeRateTRM && (
              <div className="flex justify-between items-center text-[11px] text-gray-500 pt-1 border-t border-dashed border-gray-200">
                <span>
                  Equivalente en Pesos Col (TRM ${Number(currentQuote.exchangeRateTRM).toLocaleString('es-CO')}):
                </span>
                <span className="font-bold text-[#00668F]">
                  ${Math.round((currentQuote.total || 0) * currentQuote.exchangeRateTRM).toLocaleString('es-CO')} COP
                </span>
              </div>
            )}

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  const quoteTotal = Math.round(currentQuote.total || 0);
                  const qCurr = currentQuote.currency || 'COP';
                  const trm = currentTrm || getStoredTRM();
                  const valUSD = qCurr === 'COP' ? Math.round(quoteTotal / trm) : quoteTotal;
                  setEditingOpp((prev) =>
                    prev
                      ? {
                          ...prev,
                          currency: qCurr,
                          estimatedValue: quoteTotal,
                          estimatedValueUSD: valUSD,
                        }
                      : prev
                  );
                  notify?.(
                    'success',
                    'Valor Sincronizado',
                    `La oportunidad se actualizó a ${quoteTotal.toLocaleString()} ${qCurr} según el total cotizado.`
                  );
                }}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-semibold cursor-pointer transition-colors shadow-2xs"
                title="Sincronizar el valor de la oportunidad con el total calculado en esta cotización"
              >
                <ArrowRightLeft size={13} />
                <span>Sincronizar Total Cotizado con la Oportunidad</span>
              </button>
            </div>
          </div>
        </div>

        {currentQuote.operationType !== 'exportacion' && (
          <div className="p-3 bg-white border border-gray-200 rounded-xl space-y-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-gray-700 uppercase text-[10px] tracking-wide">
                Proyección de Retenciones DIAN (Caja Real)
              </span>
              <span className="text-[10px] text-gray-400">Colombia</span>
            </div>

            <div className="flex items-center justify-between text-gray-600">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={currentQuote.applyReteFuente !== false}
                  onChange={(e) => updateCurrentQuote({ applyReteFuente: e.target.checked })}
                  className="rounded text-[#00668F]"
                />
                <span>ReteFuente (4% Serv. Técnicos)</span>
              </label>
              <span className="font-medium text-rose-600">
                -${Math.round(currentQuote.applyReteFuente !== false ? currentQuote.reteFuenteAmount || 0 : 0).toLocaleString()}{' '}
                {currentQuote.currency}
              </span>
            </div>

            <div className="flex items-center justify-between text-gray-600">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={currentQuote.applyReteIca !== false}
                  onChange={(e) => updateCurrentQuote({ applyReteIca: e.target.checked })}
                  className="rounded text-[#00668F]"
                />
                <span>ReteICA (9.66‰ Actividad Técnica)</span>
              </label>
              <span className="font-medium text-rose-600">
                -${Math.round(currentQuote.applyReteIca !== false ? currentQuote.reteIcaAmount || 0 : 0).toLocaleString()}{' '}
                {currentQuote.currency}
              </span>
            </div>

            <div className="pt-2 border-t border-dashed border-gray-200 flex justify-between font-bold text-gray-900">
              <span>Neto Proyectado a Recibir en Banco:</span>
              <span className="text-emerald-700">
                ${Math.round(currentQuote.netReceivable || currentQuote.total).toLocaleString()} {currentQuote.currency}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
