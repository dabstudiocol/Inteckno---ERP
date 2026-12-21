import React, { useState, useEffect } from 'react';
import {
  X,
  Scale,
  Building2,
  DollarSign,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Award,
  AlertTriangle,
  Plus,
  Trash2,
  Save,
  Lock,
  Upload,
  FileText,
} from 'lucide-react';
import { Partner, Project } from '../../../types';
import type { DueDiligenceRecord } from '../../../types/compliance';
import { subscribeComplianceDueDiligenceShared } from '../../../core/storage/slices/cloudGranularSync';
import { saveGranularRecord, uploadInventoryDocument } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { checkThirdPartyCompliance } from '../../../core/services/complianceGateService';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP, formatUSD, getStoredTRM } from '../../../core/services/trmService';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

export interface VendorQuoteCandidate {
  id: string;
  supplierName: string;
  supplierTaxId: string;
  isHomologated: boolean;
  currency?: 'COP' | 'USD';
  ivaRate?: number;
  totalCOP: number;
  totalUSD: number;
  logisticsCOP?: number; // Fletes, embalaje y seguros (Landed Cost)
  deliveryDays: number; // Tiempo de entrega prometido
  paymentTerms: string; // 30 días, 50% anticipo, contado
  technicalCompliance: boolean; // Cumple ficha y certificado
  warrantyMonths: number;
  notes: string;
  quotePdfUrl?: string;
  nonOptimalReason?: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
  partners: Partner[];
  currentTrm: number;
  initialTender?: any;
  onAwardQuote: (awardedQuote: VendorQuoteCandidate, projectId: string, needDescription?: string) => void;
}

export const QuoteComparisonModal: React.FC<Props> = ({
  isOpen,
  onClose,
  projects,
  partners,
  currentTrm,
  initialTender,
  onAwardQuote,
}) => {
  const { notify, currentUser } = useErp();
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [needDescription, setNeedDescription] = useState('');
  const [isOemSoleSource, setIsOemSoleSource] = useState(false);
  const [soleSourceJustification, setSoleSourceJustification] = useState('');
  const [weightPrice, setWeightPrice] = useState(50);
  const [weightDelivery, setWeightDelivery] = useState(25);
  const [weightPayment, setWeightPayment] = useState(15);
  const [weightRating, setWeightRating] = useState(10);
  const [dueDiligenceRecords, setDueDiligenceRecords] = useState<DueDiligenceRecord[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [isSavingProgress, setIsSavingProgress] = useState(false);
  const [uploadingQuoteId, setUploadingQuoteId] = useState<string | null>(null);
  const [pendingNonOptimalCandidate, setPendingNonOptimalCandidate] = useState<VendorQuoteCandidate | null>(null);
  const [nonOptimalReason, setNonOptimalReason] = useState('');
  const activeTrm = Number(initialTender?.trmFijada) || currentTrm || getStoredTRM() || 4000;
  const getBaseCOP = (c: VendorQuoteCandidate) =>
    c.currency === 'USD'
      ? Math.round((c.totalUSD || 0) * activeTrm)
      : c.totalCOP > 0
      ? c.totalCOP
      : Math.round((c.totalUSD || 0) * activeTrm);
  const getIvaCOP = (c: VendorQuoteCandidate) => Math.round(getBaseCOP(c) * ((Number(c.ivaRate) || 0) / 100));
  const getLandedCostCOP = (c: VendorQuoteCandidate) => getBaseCOP(c) + getIvaCOP(c) + (Number(c.logisticsCOP) || 0);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeComplianceDueDiligenceShared(setDueDiligenceRecords);
    return () => unsub();
  }, [isOpen]);

  // Cotizaciones para comparar (inician limpias para que el usuario agregue las ofertas a evaluar)
  const [candidates, setCandidates] = useState<VendorQuoteCandidate[]>([]);

  useEffect(() => {
    if (!isOpen || !initialTender) return;
    setIsDirty(false);
    if (initialTender.projectId) {
      setSelectedProjectId(initialTender.projectId);
    } else if (initialTender.projectCode) {
      const matchedProj = projects.find((p) => p.code === initialTender.projectCode);
      setSelectedProjectId(matchedProj ? matchedProj.id : initialTender.projectCode);
    }
    if (initialTender.description) {
      setNeedDescription(initialTender.description);
    }
    if (Array.isArray(initialTender.quotes) && initialTender.quotes.length > 0) {
      setCandidates(initialTender.quotes);
    } else if (Array.isArray(initialTender.invitedSupplierIds) && initialTender.invitedSupplierIds.length > 0) {
      const preloaded: VendorQuoteCandidate[] = initialTender.invitedSupplierIds
        .map((id: string, idx: number) => {
          const sup = partners.find((p) => p.id === id);
          if (!sup) return null;
          const isHomol = Boolean(
            (sup as any).legalApproved || (sup as any).technicalApproved || (sup as any).homologationStatus === 'HOMOLOGADO'
          );
          return {
            id: `quote-inv-${id}-${idx}`,
            supplierName: sup.name,
            supplierTaxId: sup.taxId || sup.nit || '',
            isHomologated: isHomol,
            currency: 'COP',
            ivaRate: 19,
            totalCOP: 0,
            totalUSD: 0,
            logisticsCOP: 0,
            deliveryDays: 1,
            paymentTerms: 'Crédito 30 días',
            technicalCompliance: true,
            warrantyMonths: 12,
            notes: '',
          };
        })
        .filter(Boolean) as VendorQuoteCandidate[];
      if (preloaded.length > 0) setCandidates(preloaded);
    }
  }, [isOpen, initialTender, projects, partners]);

  const handleAddCandidate = () => {
    setIsDirty(true);
    setCandidates((prev) => [
      ...prev,
      {
        id: `quote-${Date.now()}`,
        supplierName: '',
        supplierTaxId: '',
        isHomologated: true,
        currency: 'COP',
        ivaRate: 19,
        totalCOP: 0,
        totalUSD: 0,
        logisticsCOP: 0,
        deliveryDays: 1,
        paymentTerms: 'Crédito 30 días',
        technicalCompliance: true,
        warrantyMonths: 12,
        notes: '',
      },
    ]);
  };

  const handleSaveProgress = async (silent = false) => {
    if (!initialTender?.id) return;
    setIsSavingProgress(true);
    try {
      const validWithPrice = candidates.filter((c) => c.supplierName.trim() && getBaseCOP(c) > 0);
      const offersReceived = validWithPrice.length;
      const validLanded = validWithPrice.map(getLandedCostCOP).filter((v) => v > 0);
      const bestOfferCOP = validLanded.length > 0 ? Math.min(...validLanded) : 0;
      const nextStatus =
        initialTender.status === 'adjudicada' || initialTender.status === 'cerrada'
          ? initialTender.status
          : offersReceived > 0
          ? 'en_evaluacion'
          : initialTender.status || 'cotizando';

      const payload = JSON.parse(
        JSON.stringify({
          ...initialTender,
          quotes: candidates,
          offersReceived,
          offersCount: offersReceived,
          bestOfferCOP,
          status: nextStatus,
          estado: nextStatus === 'en_evaluacion' ? 'En Evaluación' : undefined,
        })
      );
      await saveGranularRecord(COLECCIONES_V3.cuadrosComparativos, payload, currentUser?.id || 'sistema');
      setIsDirty(false);
      if (!silent) {
        notify('success', 'Avance Guardado', `Se guardaron ${offersReceived} oferta(s) válida(s) en el cuadro comparativo.`);
      }
    } catch (err: any) {
      if (!silent) {
        notify('urgent', 'Error al guardar avance', err?.message || 'No se pudo actualizar el cuadro comparativo.');
      }
    } finally {
      setIsSavingProgress(false);
    }
  };

  const handleCloseWithSave = async () => {
    if (isDirty && initialTender?.id) {
      await handleSaveProgress(true);
    }
    onClose();
  };

  if (!isOpen) return null;

  // Encontrar la mejor oferta (menor Landed Cost > 0 con cumplimiento técnico y proveedor)
  const compliantQuotes = candidates.filter((c) => c.technicalCompliance && c.supplierName.trim() && getBaseCOP(c) > 0);
  const bestPriceQuote = compliantQuotes.reduce(
    (min, c) => (getLandedCostCOP(c) < getLandedCostCOP(min) ? c : min),
    compliantQuotes[0]
  );

  const validCandidatesCount = candidates.filter((c) => c.supplierName.trim() && getBaseCOP(c) > 0).length;

  const handleAward = (candidate: VendorQuoteCandidate, bypassNonOptimalPrompt = false, customReason?: string) => {
    if (!selectedProjectId) {
      notify('warning', 'Proyecto Requerido', 'Debes seleccionar el Proyecto o Centro de Costos antes de adjudicar la cotización.');
      return;
    }

    const hasThreeQuotes = validCandidatesCount >= 3;
    const hasValidOemJustification = isOemSoleSource && soleSourceJustification.trim().length >= 15;
    if (!hasThreeQuotes && !hasValidOemJustification) {
      notify(
        'urgent',
        'Mínimo 3 Ofertas Requeridas',
        'Debes registrar al menos 3 ofertas válidas para adjudicar el comparativo, o marcar Proveedor Único OEM con justificación técnica documentada (mín. 15 caracteres).'
      );
      return;
    }

    if (!bypassNonOptimalPrompt && bestPriceQuote && candidate.id !== bestPriceQuote.id) {
      setNonOptimalReason('');
      setPendingNonOptimalCandidate(candidate);
      return;
    }

    const matchedPartner = partners.find(
      (p) =>
        p.name.toLowerCase() === candidate.supplierName.trim().toLowerCase() ||
        (candidate.supplierTaxId && (p.taxId === candidate.supplierTaxId || p.nit === candidate.supplierTaxId))
    );
    const keyToCheck = matchedPartner?.id || candidate.supplierTaxId?.trim() || candidate.supplierName.trim();
    let gate = checkThirdPartyCompliance(keyToCheck, dueDiligenceRecords);
    if (!gate.allowed && matchedPartner && (matchedPartner.taxId || matchedPartner.nit)) {
      const taxGate = checkThirdPartyCompliance(matchedPartner.taxId || matchedPartner.nit || '', dueDiligenceRecords);
      if (taxGate.allowed) gate = taxGate;
    }
    if (!gate.allowed) {
      notify('urgent', 'Bloqueo SAGRILAFT/PTEE', gate.reason || 'El proveedor no cuenta con Debida Diligencia aprobada y vigente.');
      return;
    }

    if (!candidate.technicalCompliance) {
      if (!window.confirm('Esta oferta NO cuenta con cumplimiento técnico de calidad. ¿Deseas forzar la adjudicación bajo excepción de Gerencia?')) {
        return;
      }
    }

    const reasonParts: string[] = [];
    if (candidate.notes) reasonParts.push(candidate.notes);
    if (isOemSoleSource) reasonParts.push(`[PROVEEDOR ÚNICO OEM: ${soleSourceJustification.trim()}]`);
    if (customReason?.trim()) reasonParts.push(`[ADJUDICACIÓN NO-ÓPTIMA: ${customReason.trim()}]`);

    const enrichedCandidate: VendorQuoteCandidate = {
      ...candidate,
      notes: reasonParts.join(' | '),
      ...(customReason?.trim() ? { nonOptimalReason: customReason.trim() } : {}),
    };

    if (initialTender?.id && customReason?.trim()) {
      const updatedTender = JSON.parse(
        JSON.stringify({
          ...initialTender,
          quotes: candidates,
          justification: customReason.trim(),
          status: 'adjudicada',
          winningSupplierName: candidate.supplierName,
          winningTotalCOP: getLandedCostCOP(candidate),
        })
      );
      saveGranularRecord(COLECCIONES_V3.cuadrosComparativos, updatedTender, currentUser?.id || 'sistema').catch(() => {});
    }

    onAwardQuote(enrichedCandidate, selectedProjectId, needDescription);
    onClose();
  };

  const handleUpdateCandidate = (id: string, field: keyof VendorQuoteCandidate, value: any) => {
    setIsDirty(true);
    setCandidates((prev) => prev.map((c) => (c.id === id ? { ...c, [field]: value } : c)));
  };

  const projectOptions = projects.map((p) => ({
    id: p.id,
    name: `${p.code} — ${p.name} (${p.clientName})`,
    code: p.code,
  }));
  if (
    selectedProjectId &&
    !projectOptions.some((o) => o.id === selectedProjectId || o.code === selectedProjectId)
  ) {
    projectOptions.unshift({
      id: selectedProjectId,
      name: `${selectedProjectId} — Centro de Costos / Oficina`,
      code: selectedProjectId,
    });
  }

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-150">
      <div className="w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Cabecera Corporativa */}
        <div className="p-4 sm:p-5 bg-[#003650] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/10 text-white">
              <Scale size={20} />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">
                Cuadro Comparativo de Ofertas y Cotizaciones
              </h3>
              <p className="text-xs text-slate-300">
                Evaluación multicriterio: Precio nivelado, tiempo de entrega, forma de pago y cumplimiento técnico
              </p>
              {initialTender && (
                <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                  {initialTender.code && (
                    <span className="px-2 py-0.5 rounded bg-white/15 font-mono font-bold text-white">
                      {initialTender.code}
                    </span>
                  )}
                  {initialTender.solpedNumber && (
                    <span className="px-2 py-0.5 rounded bg-sky-500/30 font-mono text-sky-100">
                      SOLPED: {initialTender.solpedNumber}
                    </span>
                  )}
                  {Number(initialTender.baseBudgetCOP) > 0 && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/25 font-mono text-emerald-100">
                      Presupuesto Base APU: {formatCOP(Number(initialTender.baseBudgetCOP))}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseWithSave}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Parámetros de Selección (Amarre a Centro de Costos) */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs shrink-0">
          <div>
            <label className="block text-slate-700 font-bold mb-1">
              Proyecto / Centro de Costos Imputado *
            </label>
            <CreatableSelect
              options={projectOptions}
              value={selectedProjectId}
              onChange={(val) => setSelectedProjectId(val)}
              placeholder="Seleccionar o buscar proyecto..."
            />
          </div>

          <div>
            <label className="block text-slate-700 font-bold mb-1">
              Descripción de la Necesidad / Paquete de Materiales
            </label>
            <input
              type="text"
              value={needDescription}
              onChange={(e) => setNeedDescription(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl"
            />
          </div>
        </div>

        {/* CUERPO DEL CUADRO COMPARATIVO */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 pb-8 space-y-4">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[11px]">
            <div className="font-bold text-slate-700">Pesos de Ponderación (TRM Oficial: {formatCOP(activeTrm)}):</div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1">Precio % <input type="number" min={0} max={100} value={weightPrice} onChange={(e) => setWeightPrice(Number(e.target.value) || 0)} className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-center font-mono" /></label>
              <label className="flex items-center gap-1">Entrega % <input type="number" min={0} max={100} value={weightDelivery} onChange={(e) => setWeightDelivery(Number(e.target.value) || 0)} className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-center font-mono" /></label>
              <label className="flex items-center gap-1">Pago % <input type="number" min={0} max={100} value={weightPayment} onChange={(e) => setWeightPayment(Number(e.target.value) || 0)} className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-center font-mono" /></label>
              <label className="flex items-center gap-1">Calif. % <input type="number" min={0} max={100} value={weightRating} onChange={(e) => setWeightRating(Number(e.target.value) || 0)} className="w-12 px-1 py-0.5 rounded border border-slate-300 bg-white text-center font-mono" /></label>
              {(() => {
                const totalWeight = Number(weightPrice) + Number(weightDelivery) + Number(weightPayment) + Number(weightRating);
                return (
                  <span
                    className={`px-2 py-0.5 rounded-full font-mono font-bold text-[10px] ${
                      totalWeight === 100
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        : 'bg-rose-100 text-rose-800 border border-rose-200'
                    }`}
                  >
                    Total: {totalWeight}%
                  </span>
                );
              })()}
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleAddCandidate}
              className="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#00668F] font-bold text-xs flex items-center gap-1.5 border border-sky-200 cursor-pointer"
            >
              <Plus size={13} /> Agregar Oferta de Proveedor
            </button>
          </div>
          {candidates.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              No hay cotizaciones cargadas. Haz clic en <strong>"Agregar Oferta de Proveedor"</strong> para iniciar la evaluación comparativa.
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {candidates.map((cand, idx) => {
              const isBest = cand.id === bestPriceQuote?.id && cand.technicalCompliance;
              const landedCost = getLandedCostCOP(cand);
              const compliantList = candidates.filter((c) => c.technicalCompliance && getLandedCostCOP(c) > 0);
              const minLanded = compliantList.length > 0 ? Math.min(...compliantList.map(getLandedCostCOP)) : 0;
              const minDays = compliantList.length > 0 ? Math.min(...compliantList.map((c) => Math.max(1, c.deliveryDays || 1))) : 1;
              const totalW = weightPrice + weightDelivery + weightPayment + weightRating || 100;
              const priceScore = landedCost > 0 && minLanded > 0 ? (minLanded / landedCost) * weightPrice : 0;
              const delivScore = (minDays / Math.max(1, cand.deliveryDays || 1)) * weightDelivery;
              const payScore = (cand.paymentTerms || '').toLowerCase().includes('60') ? weightPayment : (cand.paymentTerms || '').toLowerCase().includes('30') ? weightPayment * 0.75 : weightPayment * 0.4;
              const rateScore = cand.isHomologated ? weightRating : weightRating * 0.5;
              const totalScore =
                cand.technicalCompliance && cand.supplierName && landedCost > 0
                  ? Math.round(((priceScore + delivScore + payScore + rateScore) / totalW) * 100)
                  : null;
              return (
                <div
                  key={cand.id}
                  className={`rounded-2xl border-2 p-4 flex flex-col justify-between transition-all relative ${
                    !cand.technicalCompliance
                      ? 'border-slate-200 bg-slate-100 opacity-60'
                      : isBest
                      ? 'border-emerald-500 bg-emerald-50/20 shadow-md ring-2 ring-emerald-500/20'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  {isBest && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[10px] uppercase tracking-wider flex items-center gap-1 shadow-xs whitespace-nowrap">
                      <Sparkles size={11} /> Ganador Óptimo ({totalScore} pts)
                    </div>
                  )}

                  <div className="space-y-3">
                    {/* Encabezado del proveedor */}
                    <div className="border-b border-slate-100 pb-2">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Cotización #{idx + 1}
                      </span>
                      <div className="mt-1">
                        <CreatableSelect
                          options={partners.map((p) => ({
                            id: p.name,
                            name: `${p.name} (${p.nit || p.taxId || 'NIT'})`,
                            code: p.nit || p.taxId,
                          }))}
                          value={cand.supplierName}
                          onChange={(val) => {
                            const found = partners.find((p) => p.name === val);
                            setCandidates((prev) =>
                              prev.map((c) =>
                                c.id === cand.id
                                  ? {
                                      ...c,
                                      supplierName: val,
                                      supplierTaxId: found?.nit || found?.taxId || c.supplierTaxId,
                                    }
                                  : c
                              )
                            );
                          }}
                          allowCustomText={true}
                          placeholder="Seleccionar o escribir proveedor..."
                        />
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        {!cand.supplierName ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-bold">
                            Selecciona un proveedor
                          </span>
                        ) : (
                          <>
                            <span className="font-mono text-[11px] text-slate-500">{cand.supplierTaxId || 'NIT pendiente'}</span>
                            {cand.isHomologated ? (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                                Homologado
                              </span>
                            ) : (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                                No Homologado
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Precios */}
                    <div className="p-3 rounded-xl bg-slate-50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500 font-medium">
                          Importe Total ({cand.currency === 'USD' ? 'USD' : 'COP'})
                        </span>
                        <div className="flex rounded-lg border border-slate-300 overflow-hidden text-[10px] font-bold">
                          <button
                            type="button"
                            onClick={() => handleUpdateCandidate(cand.id, 'currency', 'COP')}
                            className={`px-2 py-0.5 cursor-pointer ${
                              cand.currency !== 'USD' ? 'bg-[#003650] text-white' : 'bg-white text-slate-600'
                            }`}
                          >
                            COP
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateCandidate(cand.id, 'currency', 'USD')}
                            className={`px-2 py-0.5 cursor-pointer ${
                              cand.currency === 'USD' ? 'bg-[#003650] text-white' : 'bg-white text-slate-600'
                            }`}
                          >
                            USD
                          </button>
                        </div>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={cand.currency === 'USD' ? cand.totalUSD || '' : cand.totalCOP || ''}
                        placeholder="0"
                        onChange={(e) => {
                          const val = Number(e.target.value) || 0;
                          setIsDirty(true);
                          setCandidates((prev) =>
                            prev.map((c) => {
                              if (c.id !== cand.id) return c;
                              if (c.currency === 'USD') {
                                return { ...c, totalUSD: val, totalCOP: Math.round(val * activeTrm) };
                              }
                              return { ...c, totalCOP: val, totalUSD: Math.round(val / activeTrm) };
                            })
                          );
                        }}
                        className="w-full px-2 py-1 rounded border border-slate-200 bg-white font-mono text-sm font-black text-slate-900"
                      />
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-500 font-mono">
                          {cand.currency === 'USD'
                            ? `${formatUSD(cand.totalUSD)} ≈ ${formatCOP(getBaseCOP(cand))}`
                            : `${formatCOP(getBaseCOP(cand))} ≈ ${formatUSD(cand.totalUSD)} USD`}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-500 font-medium">Tarifa IVA:</span>
                        <select
                          value={cand.ivaRate ?? 19}
                          onChange={(e) => handleUpdateCandidate(cand.id, 'ivaRate', Number(e.target.value))}
                          className="px-2 py-0.5 rounded border border-slate-300 bg-white text-[11px] font-bold text-slate-800"
                        >
                          <option value={0}>0% (Exento)</option>
                          <option value={5}>5%</option>
                          <option value={19}>19%</option>
                        </select>
                      </div>
                    </div>

                    {/* Parámetros de servicio */}
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 flex items-center gap-1">
                          <Clock size={13} /> Tiempo de Entrega:
                        </span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            value={cand.deliveryDays}
                            onChange={(e) => handleUpdateCandidate(cand.id, 'deliveryDays', Number(e.target.value))}
                            className="w-12 px-1 py-0.5 text-right font-bold border rounded bg-white"
                          />
                          <span className="font-bold text-slate-800">días</span>
                        </div>
                      </div>

                      <div className="space-y-0.5">
                        <span className="text-slate-500 block">Forma de Pago:</span>
                        <select
                          value={cand.paymentTerms || 'Crédito 30 días'}
                          onChange={(e) => handleUpdateCandidate(cand.id, 'paymentTerms', e.target.value)}
                          className="w-full px-2 py-1 text-[11px] border border-slate-200 rounded-lg bg-white font-semibold text-slate-800"
                        >
                          <option value="Contado">Contado</option>
                          <option value="Anticipo 50% / 50%">Anticipo 50% / 50%</option>
                          <option value="Crédito 30 días">Crédito 30 días</option>
                          <option value="Crédito 60 días">Crédito 60 días</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 shrink-0">Garantía (meses):</span>
                        <input
                          type="number"
                          min={0}
                          value={cand.warrantyMonths || ''}
                          onChange={(e) => handleUpdateCandidate(cand.id, 'warrantyMonths', Number(e.target.value) || 0)}
                          placeholder="0"
                          className="w-20 px-2 py-0.5 text-[11px] border border-slate-200 rounded-lg bg-white text-right font-mono font-bold text-slate-800"
                        />
                      </div>

                      <div>
                        <span className="text-slate-500 block mb-0.5">Fletes / Embalaje / Seguro (COP):</span>
                        <input
                          type="number"
                          min={0}
                          value={cand.logisticsCOP || ''}
                          onChange={(e) => handleUpdateCandidate(cand.id, 'logisticsCOP', Number(e.target.value) || 0)}
                          placeholder="0"
                          className="w-full p-1.5 text-[11px] border border-slate-200 rounded-lg bg-white font-mono"
                        />
                        <div className="mt-1 flex items-center justify-between text-[11px] font-bold text-[#003650]">
                          <span>Landed Cost:</span>
                          <span className="font-mono">{formatCOP(landedCost)}</span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 mt-0.5">
                          <span>Puntaje Ponderado:</span>
                          <span className="font-mono font-bold text-slate-800">{totalScore !== null ? `${totalScore} / 100` : '— / 100'}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-slate-600 font-semibold text-[11px] flex items-center gap-1">
                          <ShieldCheck size={13} /> Cumple Técnica / Mill Test:
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateCandidate(cand.id, 'technicalCompliance', !cand.technicalCompliance)}
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                            cand.technicalCompliance ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {cand.technicalCompliance ? '✓ Pasa' : '✗ No Pasa'}
                        </button>
                      </div>

                      <div>
                        <span className="text-slate-500 block mb-0.5">Observaciones Técnicas:</span>
                        <textarea
                          rows={2}
                          value={cand.notes}
                          onChange={(e) => handleUpdateCandidate(cand.id, 'notes', e.target.value)}
                          className="w-full p-1.5 text-[11px] border border-slate-200 rounded-lg bg-white"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <label className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer border border-slate-200">
                          <Upload size={11} />
                          {uploadingQuoteId === cand.id ? 'Subiendo...' : 'Subir Cotización (PDF)'}
                          <input
                            type="file"
                            accept="application/pdf"
                            className="hidden"
                            disabled={uploadingQuoteId === cand.id}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              setUploadingQuoteId(cand.id);
                              try {
                                const res = await uploadInventoryDocument('cotizaciones_oc', file);
                                if (res?.urlArchivo) {
                                  handleUpdateCandidate(cand.id, 'quotePdfUrl', res.urlArchivo);
                                  notify('success', 'Cotización Adjuntada', `PDF "${file.name}" guardado correctamente.`);
                                } else {
                                  notify('urgent', 'Error al subir PDF', 'No se obtuvo URL del archivo.');
                                }
                              } catch (err: any) {
                                notify('urgent', 'Error al subir PDF', err?.message || 'No se pudo cargar la cotización.');
                              } finally {
                                setUploadingQuoteId(null);
                              }
                            }}
                          />
                        </label>
                        {cand.quotePdfUrl && (
                          <a
                            href={cand.quotePdfUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] font-bold text-[#00668F] hover:underline flex items-center gap-1"
                          >
                            <FileText size={11} /> Ver PDF
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Botón de Adjudicación */}
                  <div className="pt-4 border-t border-slate-100 mt-4">
                    {(() => {
                      const hasSupplierAndAmount = Boolean(cand.supplierName.trim()) && getBaseCOP(cand) > 0;
                      const missingMinQuotes = validCandidatesCount < 3 && !isOemSoleSource;
                      const isAwardDisabled = !hasSupplierAndAmount || !cand.technicalCompliance || missingMinQuotes;
                      const disabledReason = !cand.technicalCompliance
                        ? 'No cumple evaluación técnica (No Pasa)'
                        : !hasSupplierAndAmount
                        ? 'Selecciona un proveedor e ingresa un importe mayor a 0'
                        : missingMinQuotes
                        ? 'Se requieren mínimo 3 ofertas válidas o marcar Excepción Proveedor Único OEM'
                        : 'Adjudicar oferta y generar OC';
                      return (
                        <button
                          type="button"
                          disabled={isAwardDisabled}
                          title={disabledReason}
                          onClick={() => handleAward(cand)}
                          className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs disabled:opacity-40 disabled:cursor-not-allowed ${
                            isBest && !isAwardDisabled
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-[#003650] hover:bg-[#00283c] text-white'
                          }`}
                        >
                          {isAwardDisabled ? <Lock size={15} /> : <Award size={15} />} {!cand.technicalCompliance ? 'No Apta (No Pasa)' : 'Adjudicar y Generar Orden'}
                        </button>
                      );
                    })()}
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>

        {/* PIE DEL MODAL */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3 shrink-0">
          <div className="p-3 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={isOemSoleSource}
                onChange={(e) => setIsOemSoleSource(e.target.checked)}
                className="rounded text-[#003650] cursor-pointer"
              />
              Excepción Proveedor Único OEM (Fabricante Original / Repuesto Exclusivo)
            </label>
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${validCandidatesCount >= 3 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              Ofertas válidas: {validCandidatesCount} / 3 mínimo
            </span>
          </div>
          {isOemSoleSource && (
            <textarea
              rows={2}
              value={soleSourceJustification}
              onChange={(e) => setSoleSourceJustification(e.target.value)}
              placeholder="Justificación técnica y comercial documentada de Proveedor Único OEM (ej. exclusividad Doppelmayr/Poma, patente o compatibilidad crítica)..."
              className="w-full p-2.5 text-xs border border-amber-300 rounded-xl bg-amber-50/40 text-slate-800"
            />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Al adjudicar la oferta ganadora, el ERP valida SAGRILAFT/PTEE y transfiere los datos a una nueva Orden de Compra oficial.
            </p>
            <div className="flex items-center gap-2">
              {initialTender?.id && (
                <button
                  type="button"
                  disabled={isSavingProgress}
                  onClick={() => handleSaveProgress(false)}
                  className="px-4 py-2 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Save size={14} /> {isSavingProgress ? 'Guardando...' : 'Guardar Avance'}
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseWithSave}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
              >
                Cerrar Comparador
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Modal obligatorio: Motivo de Adjudicación No-Óptima */}
      {pendingNonOptimalCandidate && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <div className="p-2 rounded-xl bg-amber-100 text-amber-800 shrink-0">
                <AlertTriangle size={18} />
              </div>
              <div>
                <h4 className="font-bold text-sm text-slate-900">Motivo de Adjudicación No-Óptima</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Estás adjudicando a <strong>{pendingNonOptimalCandidate.supplierName}</strong> en lugar del Ganador Óptimo ({bestPriceQuote?.supplierName}). Documenta la razón para auditoría.
                </p>
              </div>
            </div>
            <textarea
              rows={3}
              value={nonOptimalReason}
              onChange={(e) => setNonOptimalReason(e.target.value)}
              placeholder="Ej: Disponibilidad inmediata, mayor garantía técnica, compatibilidad certificada con el sistema..."
              className="w-full p-2.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingNonOptimalCandidate(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={nonOptimalReason.trim().length < 5}
                onClick={() => {
                  const target = pendingNonOptimalCandidate;
                  const reason = nonOptimalReason.trim();
                  setPendingNonOptimalCandidate(null);
                  handleAward(target, true, reason);
                }}
                className="px-4 py-1.5 rounded-xl bg-[#003650] hover:bg-[#00283c] text-white text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Confirmar y Adjudicar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
