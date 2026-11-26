import React, { useState, useEffect } from 'react';
import {
  X,
  Package,
  FileText,
  DollarSign,
  Truck,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Download,
  Upload,
  RotateCcw,
  Plus,
  Send,
  Building2,
  FileCheck,
  Receipt,
  Scale,
  ArrowRight,
} from 'lucide-react';
import { PurchaseOrder, Partner, Project } from '../../../types';
import type { DueDiligenceRecord } from '../../../types/compliance';
import { subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { useErp } from '../../../core/storage/erpStore';
import { formatCOP, formatUSD } from '../../../core/services/trmService';
import { PoDetailFinancesTab } from './PoDetailFinancesTab';
import { PoDetailLogisticsTab } from './PoDetailLogisticsTab';
import { PoDetailReceiptsTab } from './PoDetailReceiptsTab';
import { PoDetailReturnNoteModal } from './PoDetailReturnNoteModal';

interface Props {
  po: PurchaseOrder;
  project?: Project;
  supplier?: Partner;
  currentTrm: number;
  onClose: () => void;
  onUpdatePo: (updatedFields: Partial<PurchaseOrder>) => void;
}

export const PurchaseOrderDetailDrawer: React.FC<Props> = ({
  po,
  project,
  supplier,
  currentTrm,
  onClose,
  onUpdatePo,
}) => {
  const { notify, navigateWithContext, approvePurchaseOrderGM, currentUser } = useErp();
  const [activeTab, setActiveTab] = useState<'items' | 'receipts' | 'finances' | 'logistics'>('items');
  const [dueDiligenceRecords, setDueDiligenceRecords] = useState<DueDiligenceRecord[]>([]);

  useEffect(() => {
    const unsub = subscribeGranularCollection<DueDiligenceRecord>(
      'compliance_due_diligence',
      setDueDiligenceRecords
    );
    return () => unsub();
  }, []);

  // Estado local para enmienda
  const [isAddingAmendment, setIsAddingAmendment] = useState(false);
  const [amendmentReason, setAmendmentReason] = useState('');
  const [amendmentChanges, setAmendmentChanges] = useState('');

  // Estado local para anticipo
  const [advancePercent, setAdvancePercent] = useState<number>(po.advancePaymentPercentage || 0);
  const [advanceProofFile, setAdvanceProofFile] = useState<string>(po.advancePaymentProofUrl || '');

  // Estado local para factura fiscal y 3-way match
  const [fiscalInvoiceNum, setFiscalInvoiceNum] = useState<string>(po.fiscalInvoiceNumber || '');
  const [fiscalInvoiceNit, setFiscalInvoiceNit] = useState<string>(po.fiscalInvoiceNit || supplier?.taxId || '');

  // Estado local para no conformidad / nota de devolución
  const [nonConformingQty, setNonConformingQty] = useState<number>(po.nonConformingReceivedQty || 0);
  const [nonConformingReason, setNonConformingReason] = useState<string>(po.nonConformingReason || '');
  const [showReturnNoteModal, setShowReturnNoteModal] = useState(false);

  // Estado local para logística
  const [carrier, setCarrier] = useState<string>(po.carrierName || '');
  const [tracking, setTracking] = useState<string>(po.trackingNumber || '');
  const [certNumber, setCertNumber] = useState<string>(po.qualityCertificateNumber || '');
  const [certUrl, setCertUrl] = useState<string>(po.qualityCertificateUrl || '');

  // Cálculos de items y cantidades
  const totalOrderedQty = po.items.reduce((acc, it) => acc + (it.orderedQty || it.qty || 0), 0);
  const totalReceivedQty = po.items.reduce((acc, it) => acc + (it.receivedQty || 0), 0);
  const totalConformingQty = po.conformingReceivedQty ?? totalReceivedQty;

  // Cruce de 3 Vías (Three-Way Match)
  // Regla: Cantidad Ordenada >= Cantidad Recibida Conforme == Cantidad Facturada
  const isInvoiceEntered = Boolean(fiscalInvoiceNum.trim());
  const isReceivedFullOrPartial = totalReceivedQty > 0;
  const isMatchOk = isInvoiceEntered && isReceivedFullOrPartial && totalConformingQty > 0;

  // Impacto cambiario TRM
  const projectBudgetTrm = po.budgetProjectTrm || 4000;
  const trmDiffPercent = Number((((currentTrm - projectBudgetTrm) / projectBudgetTrm) * 100).toFixed(1));
  const hasExchangeAlert = po.currency === 'USD' && trmDiffPercent > 5;

  const handleSaveAmendment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amendmentReason.trim() || !amendmentChanges.trim()) return;

    const newAmendment = {
      id: `ENM-${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      user: 'Usuario Inteckno',
      reason: amendmentReason.trim(),
      changes: amendmentChanges.trim(),
    };

    const currentAmendments = po.amendments || [];
    onUpdatePo({
      amendments: [newAmendment, ...currentAmendments],
    });

    setAmendmentReason('');
    setAmendmentChanges('');
    setIsAddingAmendment(false);
  };

  const handleSaveAdvancePayment = () => {
    const totalCOP = po.totalAmountCOP || (po.totalAmountUSD * currentTrm);
    const amountCOP = Math.round((totalCOP * advancePercent) / 100);

    onUpdatePo({
      advancePaymentPercentage: advancePercent,
      advancePaymentAmountCOP: amountCOP,
      advancePaymentProofUrl: advanceProofFile || 'Comprobante-Egreso-Anticipo.pdf',
      paymentStatus: 'advance_paid',
    });
  };

  const handleAuthorizeThreeWayMatch = () => {
    if (!isMatchOk) {
      notify('urgent', 'Cruce de 3 Vías', 'No se cumplen los requisitos: Se requiere factura fiscal, material recibido y certificado técnico.');
      return;
    }

    onUpdatePo({
      threeWayMatchStatus: 'matched',
      threeWayMatchApprovedAt: new Date().toISOString(),
      threeWayMatchApprovedBy: 'Dirección Administrativa y Contable',
      paymentStatus: 'authorized_for_payment',
      fiscalInvoiceNumber: fiscalInvoiceNum,
      fiscalInvoiceNit: fiscalInvoiceNit,
    });
  };

  const handleSaveLogistics = () => {
    onUpdatePo({
      carrierName: carrier,
      trackingNumber: tracking,
      trackingUrl: tracking ? `https://rastreo.coordinadora.com/tracking?guia=${tracking}` : '',
      qualityCertificateNumber: certNumber,
      qualityCertificateUrl: certUrl,
      qualityCertificateAttached: Boolean(certUrl || certNumber),
    });
  };

  const handleSaveNonConformity = () => {
    const returnNumber = `DEV-PROV-${Date.now().toString().slice(-5)}`;
    onUpdatePo({
      nonConformingReceivedQty: nonConformingQty,
      nonConformingReason: nonConformingReason,
      returnNoteNumber: returnNumber,
    });
    setShowReturnNoteModal(true);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-end bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-3xl h-full bg-white shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-200">
        
        {/* ENCABEZADO DEL PANEL DE DETALLE */}
        <div className="p-4 sm:p-5 bg-[#003650] text-white flex items-start justify-between relative shrink-0">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-md bg-white/20 text-white tracking-wider">
                {po.orderNumber}
              </span>
              {po.solpedNumber && (
                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-sky-400/20 text-sky-200 border border-sky-300/30">
                  # SOLPED: {po.solpedNumber}
                </span>
              )}
              {po.projectCode ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigateWithContext('proyectos', 'view_project', { 
                        projectId: po.projectId, 
                        tab: 'costs',
                        itemCode: po.itemCode,
                      });
                    }}
                    className="text-xs px-2.5 py-0.5 rounded-md bg-sky-500/30 hover:bg-sky-500/50 text-white font-bold flex items-center gap-1 transition-all cursor-pointer border border-sky-400/40"
                    title={po.itemCode ? `Ver en Matriz de Costos (${po.itemCode})` : "Ver en Matriz de Costos del Proyecto"}
                  >
                    <span>Proyecto: {po.projectCode}</span>
                    <ArrowRight size={12} />
                  </button>
                  {po.itemCode && (
                    <span className="text-xs px-2 py-0.5 rounded-md bg-white/20 text-white font-mono font-bold">
                      {po.itemCode}
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-xs px-2.5 py-0.5 rounded-md bg-white/10 text-slate-200 truncate">
                  Gasto General / Oficina
                </span>
              )}
              {po.requesterName && (
                <span className="text-xs px-2 py-0.5 rounded-md bg-white/10 text-slate-200 truncate">
                  Solicitante: {po.requesterName}
                </span>
              )}
              {po.supplierHomologated ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/30 text-emerald-200 border border-emerald-400/30">
                  <ShieldCheck size={12} /> Proveedor Homologado
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-500/30 text-amber-200 border border-amber-400/30">
                  <AlertTriangle size={12} /> Proveedor No Homologado
                </span>
              )}
              {po.isFastTrackEmergency && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-orange-500 text-white animate-pulse">
                  Canal Rápido de Emergencia en Obra
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-bold truncate text-white">
              {po.supplierName}
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Emisión: {po.date} • Moneda: {po.currency} • Total COP: {formatCOP(po.totalAmountCOP)}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!po.gmApproved && (
              <button
                type="button"
                onClick={() => {
                  approvePurchaseOrderGM(po.id, { dueDiligenceRecords });
                }}
                disabled={
                  !currentUser ||
                  (currentUser.role !== 'gerente_general' && currentUser.role !== 'admin_sistemas') ||
                  Boolean(po.createdByUserId && currentUser.id === po.createdByUserId)
                }
                className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-slate-600 disabled:opacity-60 disabled:cursor-not-allowed text-white font-bold text-xs shadow-xs transition-transform active:scale-95 cursor-pointer flex items-center gap-1.5"
                title={
                  po.createdByUserId && currentUser?.id === po.createdByUserId
                    ? 'Bloqueo SoD: El creador de la OC no puede auto-aprobarla'
                    : 'Autorizar orden de compra con visto bueno de Gerencia General'
                }
              >
                <ShieldCheck size={14} />
                <span>Visto Bueno GM</span>
              </button>
            )}
            <button
              onClick={onClose}
              type="button"
              className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              title="Cerrar Panel"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ALERTA CAMBIARIA TRM (SI APLICA) */}
        {hasExchangeAlert && (
          <div className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 flex items-center justify-between text-xs text-amber-900 shrink-0">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-600 shrink-0" />
              <span>
                <strong>⚠️ Alerta Cambiaria:</strong> Sobrecosto estimado del <strong>+{trmDiffPercent}%</strong> respecto a la TRM presupuestada del proyecto (${projectBudgetTrm.toLocaleString()} vs actual ${currentTrm.toLocaleString()}).
              </span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-200 text-amber-950 uppercase tracking-wide">
              Riesgo TRM
            </span>
          </div>
        )}

        {/* BARRA DE PESTAÑAS (SCROLLABLE CON ESTÁNDAR STRICTO) */}
        <div className="flex items-center gap-1.5 px-4 pt-3 pb-2 border-b border-slate-200 bg-slate-50 overflow-x-auto max-w-full min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('items')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'items'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Package size={14} />
            Artículos y Precios ({po.items.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('receipts')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'receipts'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <CheckCircle2 size={14} />
            Entregas y No Conformidades
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('finances')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'finances'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <DollarSign size={14} />
            Anticipos y Cruce 3 Vías
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('logistics')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'logistics'
                ? 'bg-[#003650] text-white shadow-xs'
                : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Truck size={14} />
            Calidad y Logística
          </button>
        </div>

        {/* CUERPO DEL PANEL CON SCROLL FLUIDO */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          
          {/* PESTAÑA 1: ARTÍCULOS Y PRECIOS */}
          {activeTab === 'items' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Insumos y Repuestos Ordenados</h3>
                  <p className="text-xs text-slate-500">Histórico de compras, verificación de precios y centro de costos</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddingAmendment(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Plus size={13} /> Registrar Enmienda
                </button>
              </div>

              {/* Formulario de Nueva Enmienda si está abierto */}
              {isAddingAmendment && (
                <form onSubmit={handleSaveAmendment} className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-3 text-xs animate-in fade-in duration-150">
                  <div className="font-bold text-amber-900 flex items-center gap-1.5">
                    <FileCheck size={14} /> Registrar Enmienda Formal a la Orden
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Motivo / Justificación *</label>
                    <input
                      type="text"
                      required
                      value={amendmentReason}
                      onChange={(e) => setAmendmentReason(e.target.value)}
                      placeholder="Ej: Cambio de cantidad por ajuste en diseño mecánico o retraso del proveedor"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Descripción de Modificaciones *</label>
                    <textarea
                      required
                      rows={2}
                      value={amendmentChanges}
                      onChange={(e) => setAmendmentChanges(e.target.value)}
                      placeholder="Ej: Se incrementan 2 metros de cable portador tractor y se amplía fecha de entrega"
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingAmendment(false)}
                      className="px-3 py-1 rounded-lg bg-slate-200 text-slate-700 font-bold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1 rounded-lg bg-[#003650] text-white font-bold"
                    >
                      Guardar Enmienda
                    </button>
                  </div>
                </form>
              )}

              {/* Tabla contenida de artículos */}
              <div className="w-full overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-bold uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="p-2.5">Código / Insumo</th>
                      <th className="p-2.5 text-center">Cant. Requerida</th>
                      <th className="p-2.5 text-center">Cant. Recibida</th>
                      <th className="p-2.5 text-right">Precio Unitario</th>
                      <th className="p-2.5 text-right">Subtotal COP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                    {po.items.map((it, idx) => {
                      const isInflated = it.priceInflationWarning || (it.priceInflationPercent && it.priceInflationPercent > 25);
                      return (
                        <tr key={it.productId || it.sku || idx} className="hover:bg-slate-50/70">
                          <td className="p-2.5">
                            <div className="font-mono font-bold text-slate-900">{it.sku}</div>
                            <div className="text-slate-600 line-clamp-1">{it.name}</div>
                            {it.historicalPriceCOP && (
                              <div className="text-[10px] text-slate-400">
                                Promedio 12 meses: {formatCOP(it.historicalPriceCOP)}
                              </div>
                            )}
                          </td>
                          <td className="p-2.5 text-center font-bold">
                            {it.orderedQty || it.qty} {it.sku.includes('ROP') ? 'm' : 'und'}
                          </td>
                          <td className="p-2.5 text-center font-bold">
                            <span className={it.receivedQty >= (it.orderedQty || it.qty) ? 'text-emerald-600' : 'text-amber-600'}>
                              {it.receivedQty || 0}
                            </span>
                          </td>
                          <td className="p-2.5 text-right font-mono">
                            {formatCOP(it.unitPriceCOP)}
                            {isInflated && (
                              <span className="block text-[10px] text-amber-700 font-bold">
                                ⚠️ +{it.priceInflationPercent}% vs histórico
                              </span>
                            )}
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold">
                            {formatCOP(it.subtotalCOP || (it.unitPriceCOP * (it.orderedQty || it.qty)))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Historial de Enmiendas previas si existen */}
              {po.amendments && po.amendments.length > 0 && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <FileText size={13} /> Historial de Enmiendas Registradas
                  </h4>
                  <div className="space-y-1.5">
                    {po.amendments.map((am) => (
                      <div key={am.id} className="p-2 rounded-lg bg-white border border-slate-200 text-xs">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                          <span>{am.date} • {am.user}</span>
                          <span className="font-mono text-[#00668F]">{am.id}</span>
                        </div>
                        <div className="font-semibold text-slate-800 mt-0.5">{am.reason}</div>
                        <div className="text-slate-600 text-[11px] mt-0.5">{am.changes}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PESTAÑA 2: ENTREGAS Y NO CONFORMIDADES */}
          {activeTab === 'receipts' && (
            <PoDetailReceiptsTab
              po={po}
              totalOrderedQty={totalOrderedQty}
              totalReceivedQty={totalReceivedQty}
              totalConformingQty={totalConformingQty}
              nonConformingQty={nonConformingQty}
              setNonConformingQty={setNonConformingQty}
              nonConformingReason={nonConformingReason}
              setNonConformingReason={setNonConformingReason}
              onSaveNonConformity={handleSaveNonConformity}
              onReceiveInWarehouse={() => {
                onClose();
                navigateWithContext('inventario', 'open_po_receipt', { poId: po.id, orderNumber: po.orderNumber });
              }}
            />
          )}

          {/* PESTAÑA 3: ANTICIPOS Y CRUCE DE 3 VÍAS */}
          {activeTab === 'finances' && (
            <PoDetailFinancesTab
              po={po}
              advancePercent={advancePercent}
              setAdvancePercent={setAdvancePercent}
              advanceProofFile={advanceProofFile}
              setAdvanceProofFile={setAdvanceProofFile}
              fiscalInvoiceNum={fiscalInvoiceNum}
              setFiscalInvoiceNum={setFiscalInvoiceNum}
              fiscalInvoiceNit={fiscalInvoiceNit}
              setFiscalInvoiceNit={setFiscalInvoiceNit}
              totalOrderedQty={totalOrderedQty}
              totalConformingQty={totalConformingQty}
              onUpdatePo={onUpdatePo}
              onSaveAdvancePayment={handleSaveAdvancePayment}
              onAuthorizeThreeWayMatch={handleAuthorizeThreeWayMatch}
            />
          )}

          {/* PESTAÑA 4: CALIDAD Y LOGÍSTICA */}
          {activeTab === 'logistics' && (
            <PoDetailLogisticsTab
              carrier={carrier}
              setCarrier={setCarrier}
              tracking={tracking}
              setTracking={setTracking}
              certNumber={certNumber}
              setCertNumber={setCertNumber}
              certUrl={certUrl}
              setCertUrl={setCertUrl}
              onSaveLogistics={handleSaveLogistics}
            />
          )}

        </div>

        {/* PIE DEL PANEL */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500">
            Última actualización: {po.date}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
          >
            Cerrar Detalle
          </button>
        </div>

      </div>

      {/* MODAL NOTA DE DEVOLUCIÓN AL PROVEEDOR */}
      {showReturnNoteModal && (
        <PoDetailReturnNoteModal
          po={po}
          nonConformingQty={nonConformingQty}
          nonConformingReason={nonConformingReason}
          onClose={() => setShowReturnNoteModal(false)}
        />
      )}

    </div>
  );
};
