import React, { useState } from 'react';
import {
  Sparkles,
  RefreshCw,
  SlidersHorizontal,
  HelpCircle,
  Info,
  RotateCcw,
} from 'lucide-react';
import { Opportunity } from '../../../types';
import {
  calculateDealScore,
  getDealScoreSettings,
  saveDealScoreSettings,
  resetDealScoreSettings,
  DealScoreSettings,
} from '../../../core/services/lucianaService';

interface OppDealScoreCardProps {
  editingOpp: Opportunity;
  setEditingOpp: React.Dispatch<React.SetStateAction<Opportunity | null>>;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const OppDealScoreCard: React.FC<OppDealScoreCardProps> = ({
  editingOpp,
  setEditingOpp,
  notify,
}) => {
  const [dealScoreSettings, setDealScoreSettings] = useState<DealScoreSettings>(() => getDealScoreSettings());
  const [isConfiguringDealScore, setIsConfiguringDealScore] = useState(false);
  const [showDealScoreExplainer, setShowDealScoreExplainer] = useState(false);

  const ds = calculateDealScore(editingOpp, dealScoreSettings);
  const score = editingOpp.aiDealScore ?? ds.score;
  const details = editingOpp.aiDealScoreDetails || ds.details;
  const factors = editingOpp.aiDealScoreFactors || ds.factors;

  return (
    <div className="p-4 rounded-2xl bg-slate-50 border border-gray-200 space-y-3">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-12 h-12 rounded-full aspect-square shrink-0 flex items-center justify-center font-bold text-lg text-white shadow-xs ${
              score >= 70 ? 'bg-emerald-600' : score >= 40 ? 'bg-amber-500' : 'bg-rose-600'
            }`}
          >
            {score}%
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#00668F]" />
              <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wide">
                Probabilidad de Cierre Comercial (Deal Score)
              </h4>
            </div>
            <p className="text-xs text-gray-600 mt-0.5 max-w-xl">{details}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={() => {
              const recalculated = calculateDealScore(editingOpp, dealScoreSettings);
              setEditingOpp({
                ...editingOpp,
                aiDealScore: recalculated.score,
                aiDealScoreDetails: recalculated.details,
                aiDealScoreFactors: recalculated.factors,
              });
              notify?.('info', 'Score Recalculado', `Nuevo Deal Score: ${recalculated.score}%`);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-gray-300 hover:bg-slate-100 text-gray-700 text-xs font-bold transition-colors cursor-pointer"
            title="Recalcular con los parámetros actuales"
          >
            <RefreshCw size={12} />
            <span>Recalcular</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsConfiguringDealScore(!isConfiguringDealScore);
              setShowDealScoreExplainer(false);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              isConfiguringDealScore
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'bg-white border border-gray-300 hover:bg-slate-100 text-gray-700'
            }`}
            title="Configurar pesos y criterios de cálculo"
          >
            <SlidersHorizontal size={12} />
            <span>Configurar Factores</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowDealScoreExplainer(!showDealScoreExplainer);
              setIsConfiguringDealScore(false);
            }}
            className="p-1.5 rounded-xl bg-white border border-gray-300 hover:bg-slate-100 text-gray-600 text-xs font-bold transition-colors cursor-pointer"
            title="¿Cómo funciona la probabilidad de cierre?"
          >
            <HelpCircle size={14} />
          </button>
        </div>
      </div>

      <div className="p-2.5 bg-white rounded-xl border border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-gray-700">Ajuste Fino Manual de Probabilidad:</span>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={score}
            onChange={(e) => setEditingOpp({ ...editingOpp, aiDealScore: Number(e.target.value) })}
            className="w-full sm:w-44 accent-[#00668F] cursor-pointer"
          />
          <span className="font-bold text-gray-900 w-10 text-right font-mono">{score}%</span>
        </div>
      </div>

      <div className="pt-2 border-t border-gray-200">
        <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1.5">
          Factores Clave Evaluados en esta Oportunidad:
        </span>
        <div className="flex flex-wrap gap-1.5">
          {factors.map((f, idx) => (
            <span
              key={idx}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                f.isPositive
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              <span>{f.impact}</span>
              <span>•</span>
              <span>{f.factor}</span>
            </span>
          ))}
        </div>
      </div>

      {showDealScoreExplainer && (
        <div className="p-3.5 bg-sky-50/80 rounded-xl border border-sky-200 text-xs space-y-2 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#00668F] uppercase text-[10px] tracking-wide flex items-center gap-1.5">
              <Info size={13} />
              Guía de Ponderación Inteckno: ¿Qué evalúa el sistema?
            </span>
            <button
              type="button"
              onClick={() => setShowDealScoreExplainer(false)}
              className="text-sky-700 hover:text-sky-900 font-bold text-xs cursor-pointer"
            >
              Entendido
            </button>
          </div>
          <p className="text-gray-700 leading-relaxed text-[11px]">
            La probabilidad de cierre predice el éxito de una propuesta con base en 6 pilares de negocio:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
            <div className="p-2 bg-white rounded-lg border border-sky-100">
              <strong className="text-gray-900">1. Especialidad Core STC:</strong> Los proyectos de teleféricos o cables suman puntos porque Inteckno posee ventaja comparativa directa en ingeniería especializada.
            </div>
            <div className="p-2 bg-white rounded-lg border border-sky-100">
              <strong className="text-gray-900">2. Infraestructura Territorial:</strong> En Colombia tenemos taller y respuesta inmediata. En el corredor LATAM (México, Ecuador, Bolivia) se evalúa la viabilidad operativa.
            </div>
            <div className="p-2 bg-white rounded-lg border border-sky-100">
              <strong className="text-gray-900">3. Rango de Presupuesto:</strong> Los contratos entre $30k y $400k USD representan nuestra zona óptima de alta tasa de adjudicación.
            </div>
            <div className="p-2 bg-white rounded-lg border border-sky-100">
              <strong className="text-gray-900">4. Mapa de Decisión:</strong> Vincular al Decisor Económico y al Líder Técnico incrementa la certeza de avance en el pipeline.
            </div>
            <div className="p-2 bg-white rounded-lg border border-sky-100">
              <strong className="text-gray-900">5. Origen del Lead:</strong> Licitaciones formales o clientes recurrentes presentan menor fricción que prospectos en frío.
            </div>
            <div className="p-2 bg-white rounded-lg border border-sky-100">
              <strong className="text-gray-900">6. Control de Inactividad:</strong> Negocios sin interacción en más de 15 o 45 días se penalizan para alertar al equipo comercial.
            </div>
          </div>
        </div>
      )}

      {isConfiguringDealScore && (
        <div className="p-4 bg-white rounded-xl border border-gray-300 space-y-3 shadow-xs animate-in fade-in duration-150">
          <div className="flex items-center justify-between pb-2 border-b border-gray-200">
            <div>
              <h5 className="font-bold text-gray-900 text-xs uppercase tracking-wide">
                Configuración de Criterios y Ponderación de Probabilidad
              </h5>
              <p className="text-[11px] text-gray-500">
                Personaliza los pesos porcentuales y activa o desactiva las reglas de cálculo.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const def = resetDealScoreSettings();
                  setDealScoreSettings(def);
                  const recalculated = calculateDealScore(editingOpp, def);
                  setEditingOpp({
                    ...editingOpp,
                    aiDealScore: recalculated.score,
                    aiDealScoreDetails: recalculated.details,
                    aiDealScoreFactors: recalculated.factors,
                  });
                  notify?.('info', 'Valores por Defecto', 'Se restablecieron las reglas originales.');
                }}
                className="flex items-center gap-1 text-[11px] font-bold text-gray-600 hover:text-gray-900 px-2 py-1 rounded bg-slate-100 cursor-pointer"
              >
                <RotateCcw size={11} />
                <span>Restablecer</span>
              </button>
              <button
                type="button"
                onClick={() => setIsConfiguringDealScore(false)}
                className="text-gray-400 hover:text-gray-700 font-bold text-sm px-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg border border-gray-200 text-xs">
            <div>
              <strong className="text-gray-900 block">Puntaje Base de Partida (%):</strong>
              <span className="text-[10px] text-gray-500">
                Probabilidad inicial asignada a cualquier oportunidad antes de evaluar factores.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={10}
                max={60}
                value={dealScoreSettings.baseScore}
                onChange={(e) =>
                  setDealScoreSettings({
                    ...dealScoreSettings,
                    baseScore: Number(e.target.value) || 35,
                  })
                }
                className="w-16 p-1.5 rounded-lg border border-gray-300 bg-white text-center font-bold font-mono text-xs"
              />
              <span className="font-bold text-gray-700">%</span>
            </div>
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {dealScoreSettings.rules.map((rule, idx) => (
              <div
                key={rule.id}
                className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                  rule.enabled ? 'bg-slate-50/70 border-gray-200' : 'bg-gray-100/60 border-gray-200 opacity-60'
                }`}
              >
                <div className="flex items-start gap-2.5 flex-1">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={(e) => {
                      const updatedRules = [...dealScoreSettings.rules];
                      updatedRules[idx] = { ...rule, enabled: e.target.checked };
                      setDealScoreSettings({ ...dealScoreSettings, rules: updatedRules });
                    }}
                    className="mt-0.5 rounded text-[#00668F] cursor-pointer"
                  />
                  <div>
                    <span className="font-bold text-gray-900 block leading-tight">{rule.name}</span>
                    <span className="text-[10px] text-gray-500 leading-normal block">{rule.description}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[10px] text-gray-500 font-semibold">Impacto:</span>
                  <input
                    type="number"
                    disabled={!rule.enabled}
                    value={rule.weight}
                    onChange={(e) => {
                      const updatedRules = [...dealScoreSettings.rules];
                      updatedRules[idx] = { ...rule, weight: Number(e.target.value) };
                      setDealScoreSettings({ ...dealScoreSettings, rules: updatedRules });
                    }}
                    className="w-14 p-1 rounded-md border border-gray-300 bg-white text-center font-bold font-mono text-xs"
                  />
                  <span className="font-bold text-gray-700 text-xs">%</span>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200">
            <button
              type="button"
              onClick={() => {
                saveDealScoreSettings(dealScoreSettings);
                const recalculated = calculateDealScore(editingOpp, dealScoreSettings);
                setEditingOpp({
                  ...editingOpp,
                  aiDealScore: recalculated.score,
                  aiDealScoreDetails: recalculated.details,
                  aiDealScoreFactors: recalculated.factors,
                });
                setIsConfiguringDealScore(false);
                notify?.('success', 'Configuración Guardada', 'Reglas actualizadas y aplicadas al Deal Score.');
              }}
              className="px-4 py-2 bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Guardar Criterios y Recalcular
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
