import React, { useState } from 'react';
import { Plus, RefreshCw, Printer, CheckCircle2 } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { Opportunity, OpportunityQuotation } from '../../../types';
import { getStoredTRM } from '../../../core/services/trmService';
import { openQuotationClientPdf } from '../../../core/services/quotationPdfService';
import { fetchLiveTRM, analyzeCustomsAndLogisticsWithLuciana } from '../../../core/services/geminiChatService';
import { OppQuotationItemsSection } from './OppQuotationItemsSection';
import { OppQuotationFinancialSection } from './OppQuotationFinancialSection';

interface OppQuotationTabProps {
  editingOpp: Opportunity;
  setEditingOpp: React.Dispatch<React.SetStateAction<Opportunity | null>>;
  activeQuotationIndex: number;
  setActiveQuotationIndex: React.Dispatch<React.SetStateAction<number>>;
  currentTrm: number;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const OppQuotationTab: React.FC<OppQuotationTabProps> = ({
  editingOpp,
  setEditingOpp,
  activeQuotationIndex,
  setActiveQuotationIndex,
  currentTrm,
  notify,
}) => {
  const [isFetchingTRM, setIsFetchingTRM] = useState(false);
  const [isAnalyzingCustoms, setIsAnalyzingCustoms] = useState(false);

  const currentQuote = (editingOpp.quotations || [])[activeQuotationIndex];

  const updateCurrentQuote = (updated: Partial<OpportunityQuotation>) => {
    if (!currentQuote) return;
    const updatedQuotes = [...(editingOpp.quotations || [])];
    const target = { ...currentQuote, ...updated };

    const baseSubtotal = (target.items || []).reduce((sum, it) => {
      const price = Number(it.unitPrice) || 0;
      const qty = Math.max(1, Number(it.qty) || 1);
      const itDisc = Math.min(100, Math.max(0, Number(it.discountPercent) || 0));
      return sum + qty * price * (1 - itDisc / 100);
    }, 0);

    const rawDisc = Number(target.discountPercent);
    const discPercent = isNaN(rawDisc) ? 0 : Math.min(100, Math.max(0, rawDisc));
    const discAmount =
      target.discountAmount !== undefined && updated.discountPercent === undefined
        ? Math.min(baseSubtotal, Math.max(0, Number(target.discountAmount) || 0))
        : baseSubtotal * (discPercent / 100);

    const subtotalAfterDisc = Math.max(0, baseSubtotal - discAmount);

    let paySurchargePct = Number(target.paymentTermSurchargePercent) || 0;
    if (updated.paymentTermType !== undefined) {
      if (updated.paymentTermType === 'contado') paySurchargePct = -2.0;
      else if (updated.paymentTermType === 'credito_30') paySurchargePct = 2.0;
      else if (updated.paymentTermType === 'credito_60') paySurchargePct = 4.5;
      else if (updated.paymentTermType === 'credito_90') paySurchargePct = 7.0;
      else if (updated.paymentTermType === 'anticipo_50_50' || updated.paymentTermType === 'contra_entrega')
        paySurchargePct = 0.0;
    }
    const paymentTermSurchargeAmount = subtotalAfterDisc * (paySurchargePct / 100);

    let logisticsCost = Number(target.logisticsCost) || 0;
    let incotermSurchargePercent = Number(target.incotermSurchargePercent) || 0;
    if (updated.incotermType !== undefined) {
      if (updated.incotermType === 'EXW') {
        incotermSurchargePercent = 0;
        if (updated.logisticsCost === undefined) logisticsCost = 0;
      } else if (updated.incotermType === 'FCA' || updated.incotermType === 'FOB') {
        incotermSurchargePercent = 2.5;
        if (updated.logisticsCost === undefined) logisticsCost = Math.max(850, Math.round(subtotalAfterDisc * 0.025));
      } else if (
        updated.incotermType === 'CPT' ||
        updated.incotermType === 'CIP' ||
        updated.incotermType === 'CIF'
      ) {
        incotermSurchargePercent = 5.0;
        if (updated.logisticsCost === undefined) logisticsCost = Math.max(2200, Math.round(subtotalAfterDisc * 0.05));
      } else if (updated.incotermType === 'DAP' || updated.incotermType === 'DPU') {
        incotermSurchargePercent = 7.5;
        if (updated.logisticsCost === undefined) logisticsCost = Math.max(3500, Math.round(subtotalAfterDisc * 0.075));
      } else if (updated.incotermType === 'DDP') {
        incotermSurchargePercent = 10.0;
        if (updated.logisticsCost === undefined) logisticsCost = Math.max(4800, Math.round(subtotalAfterDisc * 0.1));
      }
    }

    const isImport = target.operationType === 'importacion';
    const isExport = target.operationType === 'exportacion';
    const customsDutyRate = isImport ? Number(target.customsDutyRate) || 0.05 : 0;
    const importFees = isImport ? Number(target.importFees) || 0 : 0;
    const customsDutyAmount = isImport ? (subtotalAfterDisc + logisticsCost) * customsDutyRate : 0;

    const baseForTax = Math.max(
      0,
      subtotalAfterDisc + paymentTermSurchargeAmount + logisticsCost + (isImport ? customsDutyAmount + importFees : 0)
    );

    let taxRate = isExport ? 0 : typeof target.taxRate === 'number' ? target.taxRate : 0.19;
    if (updated.operationType === 'exportacion') taxRate = 0;
    if (updated.operationType === 'nacional' && target.taxRate === 0) taxRate = 0.19;

    const taxAmount = baseForTax * taxRate;
    const total = Math.max(0, baseForTax + taxAmount);

    const applyReteFuente = target.applyReteFuente ?? target.operationType === 'nacional';
    const reteFuenteRate = Number(target.reteFuenteRate) || 0.04;
    const reteFuenteAmount = applyReteFuente ? (subtotalAfterDisc + paymentTermSurchargeAmount) * reteFuenteRate : 0;

    const applyReteIca = target.applyReteIca ?? target.operationType === 'nacional';
    const reteIcaRate = Number(target.reteIcaRate) || 0.00966;
    const reteIcaAmount = applyReteIca ? (subtotalAfterDisc + paymentTermSurchargeAmount) * reteIcaRate : 0;

    const netReceivable = Math.max(0, total - reteFuenteAmount - reteIcaAmount);

    updatedQuotes[activeQuotationIndex] = {
      ...target,
      operationType: target.operationType || 'nacional',
      subtotal: baseSubtotal,
      discountPercent: discPercent,
      discountAmount: discAmount,
      paymentTermType: target.paymentTermType || 'anticipo_50_50',
      paymentTermSurchargePercent: paySurchargePct,
      paymentTermSurchargeAmount,
      incotermType: target.incotermType || 'DDP',
      incotermSurchargePercent,
      logisticsCost,
      customsDutyRate,
      customsDutyAmount,
      importFees,
      taxRate,
      taxAmount,
      total,
      applyReteFuente,
      reteFuenteRate,
      reteFuenteAmount,
      applyReteIca,
      reteIcaRate,
      reteIcaAmount,
      netReceivable,
    };
    setEditingOpp({ ...editingOpp, quotations: updatedQuotes });
  };

  const handleRefreshTRM = async () => {
    setIsFetchingTRM(true);
    try {
      const res = await fetchLiveTRM();
      if (res && res.rate) {
        updateCurrentQuote({
          exchangeRateTRM: res.rate,
          trmSource: res.source,
          trmDate: res.date,
        });
        notify?.(
          'success',
          'TRM Oficial Actualizada',
          `Tasa oficial: $${res.rate.toLocaleString('es-CO')} COP (${res.source})`
        );
      }
    } catch (e) {
      console.error('Error actualizando TRM:', e);
      notify?.('warning', 'Error TRM', 'No se pudo obtener la TRM en vivo.');
    } finally {
      setIsFetchingTRM(false);
    }
  };

  const handleAnalyzeCustomsWithLuciana = async () => {
    if (!currentQuote || !currentQuote.items || currentQuote.items.length === 0) {
      notify?.(
        'warning',
        'Sin Ítems',
        'Agrega primero ítems para que LUC-IA-NA liquide el arancel y subpartida DIAN.'
      );
      return;
    }
    setIsAnalyzingCustoms(true);
    try {
      const res = await analyzeCustomsAndLogisticsWithLuciana(
        currentQuote.items,
        currentQuote.incoterm || 'DDP En Sitio (Colombia)',
        editingOpp.country || 'Colombia',
        currentQuote.currency || 'USD'
      );
      if (res) {
        updateCurrentQuote({
          customsSubheading: res.subpartidaDian,
          customsDutyRate: res.customsDutyRate,
          importFees: res.importFees,
          logisticsCost: res.logisticsCost,
          paymentTerms: res.recommendedPaymentTerms || currentQuote.paymentTerms,
          paymentTermSurchargePercent: res.paymentTermSurchargePercent,
          incoterm: res.recommendedIncoterm || currentQuote.incoterm,
          customsAssistedByLuciana: true,
          customsLucianaNotes: res.lucianaExplanation,
        });
        notify?.(
          'success',
          'Liquidación Aduanera LUC-IA-NA',
          `Subpartida ${res.subpartidaDian} aplicada con arancel ${(res.customsDutyRate * 100).toFixed(0)}%.`
        );
      }
    } catch (e) {
      console.error('Error liquidando aduana:', e);
      notify?.('warning', 'Error Liquidación', 'No se pudo completar el análisis aduanero.');
    } finally {
      setIsAnalyzingCustoms(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 rounded-2xl border border-gray-200">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gray-700">Cotizaciones Disponibles:</span>
          <div className="flex items-center gap-1">
            {(editingOpp.quotations || []).map((q, idx) => (
              <button
                key={q.id}
                type="button"
                onClick={() => setActiveQuotationIndex(idx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  activeQuotationIndex === idx
                    ? 'bg-[#00668F] text-white shadow-2xs'
                    : 'bg-white text-gray-700 border border-gray-300 hover:bg-slate-100'
                }`}
              >
                {q.code}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            const isCo = (editingOpp.country || '').toLowerCase().includes('colombia');
            const quoteCurrency: 'COP' | 'USD' | 'EUR' = editingOpp.currency || (isCo ? 'COP' : 'USD');
            const newQuote: OpportunityQuotation = {
              id: `COT-${Date.now()}`,
              code: `COT-${editingOpp.code}-${(editingOpp.quotations?.length || 0) + 1}`,
              title: editingOpp.title ? `Cotización Variante: ${editingOpp.title}` : '',
              operationType: isCo ? 'nacional' : 'exportacion',
              items: [],
              subtotal: 0,
              taxRate: isCo ? 0.19 : 0,
              total: 0,
              validUntil: editingOpp.expectedCloseDate || '',
              paymentTerms: '',
              createdAt: new Date().toISOString().split('T')[0],
              incoterm: '',
              currency: quoteCurrency,
              exchangeRateTRM: currentTrm > 0 ? currentTrm : getStoredTRM(),
            };
            const updatedQuotes = [...(editingOpp.quotations || []), newQuote];
            setEditingOpp({ ...editingOpp, quotations: updatedQuotes });
            setActiveQuotationIndex(updatedQuotes.length - 1);
            notify?.('success', 'Nueva Cotización Creada', `Versión ${newQuote.code} lista para agregar ítems.`);
          }}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border border-gray-300 hover:bg-slate-100 text-gray-700 text-xs font-bold cursor-pointer"
        >
          <Plus size={13} />
          <span>Nueva Versión</span>
        </button>
      </div>

      {currentQuote && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-gray-200 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-bold text-[#00668F] uppercase tracking-wider block">
                  Configuración del Escenario Comercial
                </span>
                <h4 className="text-xs font-bold text-gray-900">Tipo de Operación y Régimen Tributario</h4>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-gray-500">Moneda:</span>
                <div className="min-w-[130px]">
                  <CreatableSelect
                    options={[
                      { id: 'USD', name: 'USD ($ Dólar)' },
                      { id: 'COP', name: 'COP ($ Peso Col)' },
                      { id: 'EUR', name: 'EUR (€ Euro)' },
                    ]}
                    value={currentQuote.currency || 'USD'}
                    onChange={(val) => updateCurrentQuote({ currency: val as 'USD' | 'COP' | 'EUR' })}
                    placeholder="Moneda..."
                  />
                </div>

                <div className="flex items-center gap-1.5 bg-slate-50 border border-gray-200 px-2 py-1 rounded-xl">
                  <span className="text-[10px] font-bold text-gray-500">TRM:</span>
                  <input
                    type="number"
                    value={currentQuote.exchangeRateTRM || 4180}
                    onChange={(e) => updateCurrentQuote({ exchangeRateTRM: Number(e.target.value) })}
                    className="w-18 text-[11px] font-bold text-gray-800 bg-transparent focus:outline-hidden text-right"
                    title="Tasa Representativa del Mercado proyectada"
                  />
                  <button
                    type="button"
                    disabled={isFetchingTRM}
                    onClick={handleRefreshTRM}
                    className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#00668F]/10 hover:bg-[#00668F] hover:text-white text-[#00668F] text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                    title="Consultar TRM oficial del día en Datos Abiertos Superfinanciera / BanRep"
                  >
                    <RefreshCw size={10} className={isFetchingTRM ? 'animate-spin' : ''} />
                    <span>{isFetchingTRM ? 'Consultando...' : 'TRM Oficial Hoy'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openQuotationClientPdf(editingOpp, {
                      versionLabel: currentQuote.code,
                      date: currentQuote.createdAt,
                      validityDays: Number(currentQuote.validUntil) || 30,
                      items: (currentQuote.items || []).map((it) => ({
                        description: it.description,
                        qty: it.qty,
                        unit: it.category || 'UNIDAD',
                        unitPrice: it.unitPrice,
                      })),
                      hasIva: (currentQuote.taxRate ?? 0.19) > 0,
                      ivaRate: Math.round((currentQuote.taxRate ?? 0.19) * 100),
                      notes: currentQuote.notes || currentQuote.paymentTerms,
                    })
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00668F] hover:bg-[#005273] text-white rounded-xl text-xs font-bold shadow-xs transition-transform active:scale-95 cursor-pointer shrink-0"
                >
                  <Printer size={14} />
                  <span>Exportar PDF</span>
                </button>
              </div>
            </div>

            {currentQuote.trmSource && (
              <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
                  <span>
                    <strong>TRM Oficial en Vivo:</strong> ${Number(currentQuote.exchangeRateTRM).toLocaleString('es-CO')} COP / USD
                  </span>
                  <span className="text-emerald-700 font-medium">({currentQuote.trmSource})</span>
                </div>
                {currentQuote.trmDate && (
                  <span className="text-[10px] text-emerald-600 font-medium">Vigencia: {currentQuote.trmDate}</span>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  updateCurrentQuote({
                    operationType: 'nacional',
                    taxRate: 0.19,
                    incoterm: 'DDP En Sitio (Colombia)',
                  })
                }
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  currentQuote.operationType === 'nacional'
                    ? 'bg-[#00668F]/10 border-[#00668F] text-[#00668F]'
                    : 'bg-slate-50/70 border-gray-200 text-gray-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <span>🇨🇴</span>
                  <span>Venta Nacional (Colombia)</span>
                </div>
                <p className="text-[11px] text-gray-500 mt-1">
                  IVA 19% pleno, fletes locales/viáticos de cuadrilla y retenciones DIAN proyectadas.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateCurrentQuote({
                    operationType: 'exportacion',
                    taxRate: 0,
                    incoterm: 'CIP Aeropuerto / DDP Destino',
                  })
                }
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  currentQuote.operationType === 'exportacion'
                    ? 'bg-[#00668F]/10 border-[#00668F] text-[#00668F]'
                    : 'bg-slate-50/70 border-gray-200 text-gray-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <span>🌎</span>
                  <span>Exportación STC (LATAM)</span>
                </div>
                <p className="text-[11px] text-gray-500 mt-1">
                  IVA 0% Exento (Estatuto Tributario Art. 481 lit. c). Clientes en México, Ecuador, Bolivia.
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  updateCurrentQuote({
                    operationType: 'importacion',
                    taxRate: 0.19,
                    incoterm: 'DDP En Sitio (Nacionalizado)',
                    customsDutyRate: 0.05,
                  })
                }
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  currentQuote.operationType === 'importacion'
                    ? 'bg-[#00668F]/10 border-[#00668F] text-[#00668F]'
                    : 'bg-slate-50/70 border-gray-200 text-gray-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-xs">
                  <span>🚢</span>
                  <span>Importación & Reventa OEM</span>
                </div>
                <p className="text-[11px] text-gray-500 mt-1">
                  Repuestos de Europa (Doppelmayr, Poma, Fatzer). Arancel DIAN + Gastos Portuarios/SIA + Margen.
                </p>
              </button>
            </div>
          </div>

          <OppQuotationItemsSection
            currentQuote={currentQuote}
            currentTrm={currentTrm}
            updateCurrentQuote={updateCurrentQuote}
          />

          <OppQuotationFinancialSection
            currentQuote={currentQuote}
            currentTrm={currentTrm}
            isAnalyzingCustoms={isAnalyzingCustoms}
            onAnalyzeCustoms={handleAnalyzeCustomsWithLuciana}
            updateCurrentQuote={updateCurrentQuote}
            setEditingOpp={setEditingOpp}
            notify={notify}
          />
        </div>
      )}
    </div>
  );
};
