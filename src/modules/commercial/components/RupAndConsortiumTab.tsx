import React, { useState } from 'react';
import { Building2, Save, MessageSquarePlus, Trash2, Sparkles } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { formatCOP } from '../../../core/services/trmService';
import { evaluateRupRenewalAlert, extractLegalDocumentWithAI, formatCopInput, getNextColombiaRupRenewalDate, parseCopInput, calculateRupFinancialIndicators } from '../../../core/services/contractService';
import { Opportunity, RupProfile, TenderAddendumLog } from '../../../types';

interface RupAndConsortiumTabProps {
  rupProfile: RupProfile;
  setRupProfile: React.Dispatch<React.SetStateAction<RupProfile>>;
  rupSummary: { committedCOP: number; kResidualCOP: number };
  onSaveRup: (e: React.FormEvent) => void;
  opportunities: Opportunity[];
  logForm: {
    opportunityId: string;
    type: TenderAddendumLog['type'];
    code: string;
    date: string;
    title: string;
    summary: string;
    impactOnPriceOrDeadline: string;
    impactCategory?: string;
    newClosingDate?: string;
    editingId?: string;
    urlSoporte?: string;
    nombreArchivo?: string;
    pendingFile?: File | null;
  };
  setLogForm: React.Dispatch<
    React.SetStateAction<{
      opportunityId: string;
      type: TenderAddendumLog['type'];
      code: string;
      date: string;
      title: string;
      summary: string;
      impactOnPriceOrDeadline: string;
      impactCategory?: string;
      newClosingDate?: string;
      editingId?: string;
      urlSoporte?: string;
      nombreArchivo?: string;
      pendingFile?: File | null;
    }>
  >;
  tenderLogs: TenderAddendumLog[];
  onAddTenderLog: (e: React.FormEvent) => void;
  onDeleteTenderLog?: (log: TenderAddendumLog) => void;
}

export const RupAndConsortiumTab: React.FC<RupAndConsortiumTabProps> = ({
  rupProfile,
  setRupProfile,
  rupSummary,
  onSaveRup,
  opportunities,
  logForm,
  setLogForm,
  tenderLogs,
  onAddTenderLog,
  onDeleteTenderLog,
}) => {
  const [aiLoading, setAiLoading] = useState(false);
  const [unspscInput, setUnspscInput] = useState({ code: '', description: '' });
  const fin = ((rupProfile as any).financialIndicators || {}) as Record<string, number>;
  const finMetrics = calculateRupFinancialIndicators(fin);
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <form onSubmit={onSaveRup} className="bg-[#1E222B] rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
          <Building2 size={16} className="text-[#38BDF8]" />
          <span>Control de Cupo RUP / K Residual de Contratación</span>
        </h3>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Número RUP</label>
            <input
              type="text"
              value={rupProfile.rupNumber}
              onChange={(e) => setRupProfile({ ...rupProfile, rupNumber: e.target.value })}
              placeholder="Ej. RUP-004512"
              className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl font-mono text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Fecha Renovación RUP</label>
            <input
              type="date"
              value={rupProfile.rupRenewalDate}
              onChange={(e) => setRupProfile({ ...rupProfile, rupRenewalDate: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
            />
            <button
              type="button"
              onClick={() => setRupProfile({ ...rupProfile, rupRenewalDate: getNextColombiaRupRenewalDate() })}
              className="mt-1 text-[10px] font-bold text-[#38BDF8] hover:underline cursor-pointer"
            >
              Usar fecha legal (5° día hábil de abril)
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-300 mb-1">
            Capacidad Máxima de Contratación K (COP)
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={formatCopInput(rupProfile.kMaxContractingCOP)}
            placeholder="$ 0"
            onChange={(e) =>
              setRupProfile({ ...rupProfile, kMaxContractingCOP: parseCopInput(e.target.value) })
            }
            className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl font-bold text-right text-white outline-none"
          />
          <div className="flex items-center justify-between mt-1">
            <div className="flex gap-1.5">
              {[
                { label: '+100M', val: 100_000_000 },
                { label: '+500M', val: 500_000_000 },
                { label: '+1.000M', val: 1_000_000_000 },
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={() =>
                    setRupProfile({
                      ...rupProfile,
                      kMaxContractingCOP: (Number(rupProfile.kMaxContractingCOP) || 0) + b.val,
                    })
                  }
                  className="px-2 py-0.5 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-[10px] font-bold cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
            </div>
            <div className="text-[11px] font-semibold text-[#00668F]">
              {formatCOP(rupProfile.kMaxContractingCOP || 0)}
            </div>
          </div>
        </div>
        <div className="p-3 rounded-xl bg-[#161920] text-xs space-y-1">
          <div className="flex justify-between">
            <span className="text-slate-400">Contratos Activos (ponderado % Consorcio):</span>
            <strong className="text-white">{formatCOP(rupSummary.committedCOP)}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">K Residual Disponible:</span>
            {Number(rupProfile.kMaxContractingCOP || 0) <= 0 ? (
              <strong className="text-slate-300">Sin K configurado</strong>
            ) : (
              <strong className="text-emerald-400">{formatCOP(rupSummary.kResidualCOP)}</strong>
            )}
          </div>
          {(() => {
            const kMax = Number(rupProfile.kMaxContractingCOP) || 0;
            const pct = kMax > 0 ? Math.min(100, Math.round((rupSummary.committedCOP / kMax) * 100)) : 0;
            return (
              <div className="pt-2">
                <div className="flex justify-between text-[10px] font-bold text-slate-600 mb-1">
                  <span>Utilización Cupo RUP</span>
                  <span>{pct}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#161920] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${pct >= 85 ? 'bg-[#F97316]' : 'bg-[#0284C7]'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()}
          {evaluateRupRenewalAlert(rupProfile.rupRenewalDate).isAlert && (
            <div className="mt-2 p-2 rounded-lg bg-[#262B38] text-[#F97316] text-[11px] font-bold">
              Renovación RUP próxima / vencida — Plazo legal Colombia: 5° día hábil de abril
            </div>
          )}
        </div>
        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-300">Certificado RUP (PDF)</label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-xs font-bold cursor-pointer">
              <span>
                {(rupProfile as any)._pendingCertFile
                  ? `Listo: ${(rupProfile as any)._pendingCertFile.name}`
                  : (rupProfile as any).certificateFileName
                  ? `Certificado: ${(rupProfile as any).certificateFileName}`
                  : 'Seleccionar Certificado RUP (PDF)'}
              </span>
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setRupProfile({ ...(rupProfile as any), _pendingCertFile: f });
                }}
              />
            </label>
            {(rupProfile as any)._pendingCertFile && (
              <button
                type="button"
                onClick={() => setRupProfile({ ...(rupProfile as any), _pendingCertFile: undefined })}
                className="px-2.5 py-1.5 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-xs font-bold cursor-pointer"
              >
                Quitar
              </button>
            )}
            {(rupProfile as any).certificateUrl && (
              <a
                href={(rupProfile as any).certificateUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[#262B38] text-emerald-400 text-xs font-bold"
              >
                Ver Certificado RUP
              </a>
            )}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#161920] space-y-2">
          <div className="text-xs font-bold text-white">Indicadores Financieros RUP (Decreto 1082/2015)</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { key: 'activoCorrienteCOP', label: 'Activo Corriente' },
              { key: 'pasivoCorrienteCOP', label: 'Pasivo Corriente' },
              { key: 'activoTotalCOP', label: 'Activo Total' },
              { key: 'pasivoTotalCOP', label: 'Pasivo Total' },
              { key: 'patrimonioCOP', label: 'Patrimonio' },
              { key: 'utilidadOperacionalCOP', label: 'Utilidad Operacional' },
              { key: 'gastosInteresesCOP', label: 'Gastos Intereses' },
              { key: 'utilidadNetaCOP', label: 'Utilidad Neta' },
            ].map((item) => (
              <div key={item.key}>
                <label className="block text-[10px] font-bold text-slate-400 mb-0.5">{item.label}</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatCopInput(fin[item.key])}
                  placeholder="$ 0"
                  onChange={(e) =>
                    setRupProfile({
                      ...(rupProfile as any),
                      financialIndicators: { ...fin, [item.key]: parseCopInput(e.target.value) },
                    })
                  }
                  className="w-full px-2 py-1.5 text-[11px] bg-[#262B38] rounded-lg text-right text-white outline-none"
                />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1 text-[10px]">
            <div className="p-2 rounded-lg bg-[#262B38]">
              <div className="text-slate-400">Liquidez</div>
              <div className="font-extrabold text-white">{finMetrics.liquidez}x</div>
            </div>
            <div className="p-2 rounded-lg bg-[#262B38]">
              <div className="text-slate-400">Endeudamiento</div>
              <div className="font-extrabold text-white">{finMetrics.endeudamientoPct}%</div>
            </div>
            <div className="p-2 rounded-lg bg-[#262B38]">
              <div className="text-slate-400">Cobertura Int.</div>
              <div className="font-extrabold text-white">{finMetrics.coberturaIntereses ?? 'Sin gastos'}</div>
            </div>
            <div className="p-2 rounded-lg bg-[#262B38]">
              <div className="text-slate-400">ROE</div>
              <div className="font-extrabold text-emerald-400">{finMetrics.roePct}%</div>
            </div>
            <div className="p-2 rounded-lg bg-[#262B38]">
              <div className="text-slate-400">ROA</div>
              <div className="font-extrabold text-emerald-400">{finMetrics.roaPct}%</div>
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-[#161920] space-y-2">
          <div className="text-xs font-bold text-white">Códigos UNSPSC Habilitados</div>
          <div className="flex gap-2">
            <input
              type="text"
              value={unspscInput.code}
              onChange={(e) => setUnspscInput({ ...unspscInput, code: e.target.value })}
              placeholder="Código (ej. 72101500)"
              className="w-32 px-2.5 py-1.5 text-xs bg-[#262B38] rounded-lg font-mono text-white outline-none"
            />
            <input
              type="text"
              value={unspscInput.description}
              onChange={(e) => setUnspscInput({ ...unspscInput, description: e.target.value })}
              placeholder="Descripción UNSPSC"
              className="flex-1 px-2.5 py-1.5 text-xs bg-[#262B38] rounded-lg text-white outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!unspscInput.code.trim()) return;
                const prev = Array.isArray(rupProfile.unspscCodes) ? rupProfile.unspscCodes : [];
                setRupProfile({
                  ...rupProfile,
                  unspscCodes: [...prev, { code: unspscInput.code.trim(), description: unspscInput.description.trim() } as any],
                });
                setUnspscInput({ code: '', description: '' });
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0284C7] text-white text-xs font-bold cursor-pointer"
            >
              Agregar
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(rupProfile.unspscCodes || []).map((u: any, idx: number) => (
              <span key={idx} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#262B38] text-[#38BDF8] text-[10px] font-bold">
                <span>{typeof u === 'string' ? u : `${u.code}${u.description ? ` · ${u.description}` : ''}`}</span>
                <button
                  type="button"
                  onClick={() =>
                    setRupProfile({
                      ...rupProfile,
                      unspscCodes: (rupProfile.unspscCodes || []).filter((_, i) => i !== idx),
                    })
                  }
                  className="text-rose-400 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save size={14} />
            <span>Guardar Cupo RUP</span>
          </button>
        </div>
      </form>

      <div className="bg-[#1E222B] rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
          <MessageSquarePlus size={16} className="text-[#38BDF8]" />
          <span>Bitácora de Adendas y Q&A en Licitaciones</span>
        </h3>
        <form onSubmit={onAddTenderLog} className="space-y-3">
          <CreatableSelect
            label="Oportunidad / Licitación"
            value={logForm.opportunityId}
            onChange={(v) => setLogForm({ ...logForm, opportunityId: v })}
            options={opportunities.map((o) => ({ id: o.id, name: `${o.code} — ${o.title}` }))}
            placeholder="Seleccionar oportunidad..."
            isClearable={true}
          />
          <div className="grid grid-cols-2 gap-3">
            <div className="relative z-30">
              <label className="block text-xs font-bold text-slate-300 mb-1">Tipo de Adenda</label>
              <CreatableSelect
                value={logForm.type}
                onChange={(v) => setLogForm({ ...logForm, type: (v || 'adenda') as TenderAddendumLog['type'] })}
                options={[
                  { id: 'adenda', name: 'Adenda Oficial' },
                  { id: 'qa_aclaracion', name: 'Q&A / Aclaración Pliego' },
                ]}
                placeholder="Tipo..."
                allowCustomText={false}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Código Adenda</label>
              <input
                type="text"
                value={logForm.code}
                onChange={(e) => setLogForm({ ...logForm, code: e.target.value })}
                placeholder="Ej. ADENDA-01 / QA-04"
                className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl font-mono text-white outline-none"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Asunto</label>
            <input
              type="text"
              value={logForm.title}
              onChange={(e) => setLogForm({ ...logForm, title: e.target.value })}
              placeholder="Asunto o pregunta clave"
              className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">Categoría de Impacto</label>
              <select
                value={logForm.impactCategory || 'sin_impacto'}
                onChange={(e) => setLogForm({ ...logForm, impactCategory: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
              >
                <option value="sin_impacto">Sin impacto en precio/plazo</option>
                <option value="fecha_cierre">Modifica Fecha de Cierre</option>
                <option value="alcance_apu">Modifica Alcance / Cantidades APU</option>
                <option value="polizas_requisitos">Modifica Pólizas / Requisitos</option>
              </select>
            </div>
            {logForm.impactCategory === 'fecha_cierre' && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Nueva Fecha de Cierre</label>
                <input
                  type="date"
                  value={logForm.newClosingDate || ''}
                  onChange={(e) => setLogForm({ ...logForm, newClosingDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Impacto</label>
            <input
              type="text"
              value={logForm.impactOnPriceOrDeadline}
              onChange={(e) => setLogForm({ ...logForm, impactOnPriceOrDeadline: e.target.value })}
              placeholder="Impacto en precio o fecha de cierre (opcional)"
              className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-300 mb-1">Soporte Adenda (PDF / Foto)</label>
            <div className="flex flex-wrap items-center gap-2">
              <label className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-xs font-bold cursor-pointer">
                <span>
                  {logForm.pendingFile
                    ? `Listo para subir: ${logForm.pendingFile.name}`
                    : logForm.nombreArchivo
                    ? `Adjunto: ${logForm.nombreArchivo}`
                    : 'Seleccionar PDF o Foto'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setLogForm((prev) => ({ ...prev, pendingFile: file, nombreArchivo: file.name }));
                  }}
                />
              </label>
              <label className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F97316] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Sparkles size={12} />
                <span>{aiLoading ? 'Analizando...' : 'Autocompletar con IA'}</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setAiLoading(true);
                      const data = await extractLegalDocumentWithAI(file, 'adenda');
                      setLogForm((prev) => ({
                        ...prev,
                        pendingFile: file,
                        nombreArchivo: file.name,
                        code: data.code || prev.code,
                        type: (data.type === 'qa_aclaracion' ? 'qa_aclaracion' : prev.type) as TenderAddendumLog['type'],
                        title: data.subject || prev.title,
                        impactOnPriceOrDeadline: data.impactSummary || prev.impactOnPriceOrDeadline,
                      }));
                    } finally {
                      setAiLoading(false);
                    }
                  }}
                />
              </label>
              {(logForm.pendingFile || logForm.nombreArchivo) && (
                <button
                  type="button"
                  onClick={() => setLogForm((prev) => ({ ...prev, pendingFile: null, urlSoporte: '', nombreArchivo: '' }))}
                  className="px-2.5 py-2 rounded-xl bg-[#262B38] hover:bg-rose-500/20 text-rose-400 text-xs font-bold cursor-pointer"
                >
                  Quitar
                </button>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold cursor-pointer"
            >
              {logForm.editingId ? 'Actualizar Adenda' : 'Registrar en Bitácora'}
            </button>
            {logForm.editingId && (
              <button
                type="button"
                onClick={() =>
                  setLogForm({
                    opportunityId: '',
                    type: 'adenda',
                    code: '',
                    date: new Date().toISOString().split('T')[0],
                    title: '',
                    summary: '',
                    impactOnPriceOrDeadline: '',
                    impactCategory: 'sin_impacto',
                    newClosingDate: '',
                    editingId: undefined,
                    pendingFile: null,
                    urlSoporte: '',
                    nombreArchivo: '',
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#262B38] text-slate-300 text-xs font-bold cursor-pointer"
              >
                Cancelar edición
              </button>
            )}
          </div>
        </form>
        <div className="max-h-56 overflow-y-auto space-y-2 pt-2">
          {tenderLogs.map((l: any) => (
            <div key={l.id} className="p-2.5 rounded-xl bg-[#262B38] text-xs flex items-center justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${l.type === 'adenda' ? 'bg-[#F97316] text-white' : 'bg-[#0284C7] text-white'}`}>
                    {l.type === 'adenda' ? 'Adenda Oficial' : 'Q&A / Aclaración'}
                  </span>
                  <span className="font-bold text-white truncate">{l.code} • {l.title}</span>
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {l.opportunityTitle ? `Oportunidad: ${l.opportunityTitle}${l.clientName ? ` (${l.clientName})` : ''} • ` : ''}
                  {l.date} • {l.impactOnPriceOrDeadline || 'Sin impacto registrado'}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {l.urlSoporte && (
                  <a
                    href={l.urlSoporte}
                    target="_blank"
                    rel="noreferrer"
                    className="px-2 py-1 rounded-lg bg-[#323846] text-[#38BDF8] text-[10px] font-bold"
                  >
                    Ver Soporte
                  </a>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setLogForm({
                      opportunityId: l.opportunityId || '',
                      type: l.type || 'adenda',
                      code: l.code || '',
                      date: l.date || new Date().toISOString().split('T')[0],
                      title: l.title || '',
                      summary: l.summary || '',
                      impactOnPriceOrDeadline: l.impactOnPriceOrDeadline || '',
                      impactCategory: l.impactCategory || 'sin_impacto',
                      newClosingDate: l.newClosingDate || '',
                      editingId: l.id,
                      urlSoporte: l.urlSoporte || '',
                      nombreArchivo: l.nombreArchivo || '',
                      pendingFile: null,
                    })
                  }
                  className="px-2 py-1 rounded-lg bg-[#323846] text-slate-200 text-[10px] font-bold cursor-pointer"
                >
                  Editar
                </button>
                {onDeleteTenderLog && (
                  <button
                    type="button"
                    onClick={() => onDeleteTenderLog(l)}
                    className="p-1 rounded-lg bg-[#323846] hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                    title="Eliminar registro"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
