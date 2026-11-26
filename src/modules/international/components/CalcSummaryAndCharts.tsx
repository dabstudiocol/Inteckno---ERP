import React from 'react';
import { TrendingUp, Sparkles, RefreshCw } from 'lucide-react';
import type { QuoteCostBreakdown } from '../types';

interface CalcSummaryAndChartsProps {
  breakdown: QuoteCostBreakdown;
  isApiKeyModalOpen: boolean;
  onCloseApiKeyModal: () => void;
  apiKeyTestResult: { testing: boolean; valid?: boolean; message?: string };
  onTestApiKey: () => void;
}

export const CalcSummaryAndCharts: React.FC<CalcSummaryAndChartsProps> = ({
  breakdown,
  isApiKeyModalOpen,
  onCloseApiKeyModal,
  apiKeyTestResult,
  onTestApiKey,
}) => {
  const priceDenom = breakdown.selectedIncotermPriceUSD || 1;

  return (
    <>
      <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <TrendingUp size={16} className="text-[#00668F]" />
          Desglose Visual de Estructura de Costos & Margen Comercial
        </h3>

        <div className="w-full bg-slate-100 h-4 rounded-xl overflow-hidden flex">
          <div
            title="Fabricación Base (EXW)"
            className="bg-[#00668F] h-full"
            style={{ width: `${(breakdown.exwManufacturingUSD / priceDenom) * 100}%` }}
          />
          <div
            title="Logística, Embalaje & Flete"
            className="bg-sky-400 h-full"
            style={{
              width: `${
                ((breakdown.exportPackagingUSD +
                  breakdown.internationalFreightUSD +
                  breakdown.inlandFreightOriginUSD) /
                  priceDenom) *
                100
              }%`,
            }}
          />
          <div
            title="Aduanas, Impuestos & Seguro"
            className="bg-amber-400 h-full"
            style={{
              width: `${
                ((breakdown.importDutyUSD +
                  breakdown.transitInsuranceUSD +
                  breakdown.importBrokerAndFormalitiesUSD) /
                  priceDenom) *
                100
              }%`,
            }}
          />
          <div
            title="Riesgo Cambiario & Financiero"
            className="bg-purple-500 h-full"
            style={{ width: `${(breakdown.totalFinancialCostUSD / priceDenom) * 100}%` }}
          />
          <div
            title="Utilidad Real Inteckno"
            className="bg-emerald-500 h-full"
            style={{ width: `${(breakdown.totalProfitIntecknoUSD / priceDenom) * 100}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs pt-1">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-[#00668F] shrink-0" />
            <span className="text-gray-600 truncate">
              Fabricación ({Math.round((breakdown.exwManufacturingUSD / priceDenom) * 100)}%)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-sky-400 shrink-0" />
            <span className="text-gray-600 truncate">
              Logística & Flete (
              {Math.round(
                ((breakdown.exportPackagingUSD +
                  breakdown.internationalFreightUSD +
                  breakdown.inlandFreightOriginUSD) /
                  priceDenom) *
                  100
              )}
              %)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-400 shrink-0" />
            <span className="text-gray-600 truncate">
              Aduana & Seguros (
              {Math.round(
                ((breakdown.importDutyUSD +
                  breakdown.transitInsuranceUSD +
                  breakdown.importBrokerAndFormalitiesUSD) /
                  priceDenom) *
                  100
              )}
              %)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-purple-500 shrink-0" />
            <span className="text-gray-600 truncate">
              Financiero & Forex ({Math.round((breakdown.totalFinancialCostUSD / priceDenom) * 100)}%)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
            <span className="font-bold text-emerald-700 truncate">Utilidad Neta ({breakdown.netMarginPct}%)</span>
          </div>
        </div>
      </div>

      {isApiKeyModalOpen && (
        <div className="fixed inset-0 z-[99999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2 font-bold text-sm text-gray-900">
                <Sparkles size={18} className="text-[#00668F]" />
                <span>Estado del Proxy Seguro IA</span>
              </div>
              <button
                type="button"
                onClick={onCloseApiKeyModal}
                className="text-gray-400 hover:text-gray-600 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-gray-600 leading-relaxed">
              Las capacidades de comercio exterior, clasificación arancelaria OMA y análisis de embalaje operan
              mediante nuestro <strong>Proxy Seguro en Cloud Functions</strong> con credenciales resguardadas en Secret
              Manager.
            </p>

            {apiKeyTestResult.message && (
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold ${
                  apiKeyTestResult.valid ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                }`}
              >
                {apiKeyTestResult.message}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t">
              <button
                type="button"
                onClick={onCloseApiKeyModal}
                className="px-4 py-2 text-xs font-bold text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={onTestApiKey}
                disabled={apiKeyTestResult.testing}
                className="px-4 py-2 text-xs font-bold bg-[#00668F] hover:bg-[#005073] text-white rounded-xl shadow-xs transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
              >
                {apiKeyTestResult.testing && <RefreshCw size={13} className="animate-spin" />}
                <span>{apiKeyTestResult.testing ? 'Verificando...' : 'Verificar Proxy Cloud'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
