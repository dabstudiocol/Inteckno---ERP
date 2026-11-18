import React, { useState } from 'react';
import {
  FileText,
  Clock,
  CheckCircle2,
  AlertTriangle,
  DollarSign,
  Plus,
  ArrowRight,
  ShieldCheck,
  Send,
  Building2,
  Sparkles,
  Settings,
  Zap,
  FileCheck2,
  Receipt,
  Users,
  Trash2,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { BillingMilestone, DianRutData } from '../../types';
import { getStoredTRM, formatCOP, formatUSD } from '../../core/services/trmService';
import { LightTable } from '../../components/ui/LightTable';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { BusinessRulesEngine } from '../../core/rules/businessRules';
import { UniversalModuleConfigModal } from '../../components/common/UniversalModuleConfigModal';
import { useModuleCatalog } from '../../core/services/moduleConfigService';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { DataOriginTooltip } from '../../components/common/DataOriginTooltip';

// Subcomponentes DIAN
import { DianRutUploaderModal } from './components/DianRutUploaderModal';
import { DianSupportDocumentManager } from './components/DianSupportDocumentManager';
import { DianRadianManager } from './components/DianRadianManager';
import { DianPayrollManager } from './components/DianPayrollManager';

interface BillingModuleProps {
  initialView?: 'invoices' | 'acts';
}

type BillingSubTab = 'milestones' | 'acts' | 'cartera' | 'zero_digitation' | 'support_docs' | 'fev_radian' | 'payroll';

export const BillingModule: React.FC<BillingModuleProps> = ({ initialView }) => {
  const { 
    milestones, 
    projects, 
    currentUser, 
    signMilestoneAct, 
    issueMilestoneInvoice, 
    markMilestonePaid,
    createMilestone,
    deleteMilestone,
    notify,
    navigateWithContext,
    navigationContext,
    clearNavigationContext,
  } = useErp();
  const currentTrm = getStoredTRM();
  const [activeTab, setActiveTab] = useState<BillingSubTab>(initialView === 'acts' ? 'acts' : 'milestones');
  const [milestoneToDelete, setMilestoneToDelete] = useState<BillingMilestone | null>(null);

  const carteraInvoices = React.useMemo(() => {
    const todayTime = new Date().getTime();
    return (milestones || [])
      .filter((m) => m.invoiceIssued)
      .map((m) => {
        const dueDateObj = m.dueDate ? new Date(m.dueDate) : new Date();
        const diffDays = Math.floor((todayTime - dueDateObj.getTime()) / (1000 * 3600 * 24));
        const daysOverdue = Math.max(0, diffDays);
        return {
          ...m,
          daysOverdue,
        };
      });
  }, [milestones]);

  const carteraMetrics = React.useMemo(() => {
    let totalPendingCOP = 0;
    let pendingCount = 0;
    let currentCOP = 0;
    let currentCount = 0;
    let overdue30COP = 0;
    let overdue30Count = 0;
    let overdue60COP = 0;
    let overdue60Count = 0;

    carteraInvoices.forEach((inv) => {
      if (!inv.isPaid) {
        const amt = inv.amountCOP || 0;
        totalPendingCOP += amt;
        pendingCount += 1;

        if (inv.daysOverdue <= 30) {
          currentCOP += amt;
          currentCount += 1;
        } else if (inv.daysOverdue <= 60) {
          overdue30COP += amt;
          overdue30Count += 1;
        } else {
          overdue60COP += amt;
          overdue60Count += 1;
        }
      }
    });

    return {
      totalPendingCOP,
      pendingCount,
      currentCOP,
      currentCount,
      overdue30COP,
      overdue30Count,
      overdue60COP,
      overdue60Count,
    };
  }, [carteraInvoices]);

  React.useEffect(() => {
    if (initialView === 'acts') {
      setActiveTab('acts');
    } else if (initialView === 'invoices') {
      setActiveTab('milestones');
    }
  }, [initialView]);

  // Autopista Determinista de Navegación Inter-Módulo (Regla 16)
  React.useEffect(() => {
    if (navigationContext && (navigationContext.targetModule === 'contabilidad' || navigationContext.targetModule === 'facturacion' || navigationContext.targetModule === 'billing')) {
      if (navigationContext.action === 'create_milestone') {
        setActiveTab('milestones');
        if (navigationContext.data?.projectId) {
          setMsProjectId(navigationContext.data.projectId);
        }
        if (navigationContext.data?.clientNit) {
          setMsClientNit(navigationContext.data.clientNit);
        }
        setIsNewMilestoneModalOpen(true);
        clearNavigationContext();
      } else if (navigationContext.action === 'view_acts') {
        setActiveTab('acts');
        clearNavigationContext();
      } else if (navigationContext.action === 'view_cartera' || navigationContext.action === 'aging') {
        setActiveTab('cartera');
        clearNavigationContext();
      } else if (navigationContext.action === 'view_invoices' || navigationContext.action === 'view_milestones') {
        setActiveTab('milestones');
        clearNavigationContext();
      }
    }
  }, [navigationContext, clearNavigationContext]);

  // Estados para Radicación de Nuevo Hito Contractual
  const [isNewMilestoneModalOpen, setIsNewMilestoneModalOpen] = useState(false);
  const [msProjectId, setMsProjectId] = useState(projects[0]?.id || '');
  const [msTitle, setMsTitle] = useState('');
  const [msPercentage, setMsPercentage] = useState<number>(25);
  const [msAmountUSD, setMsAmountUSD] = useState<number>(0);
  const [msAmountCOP, setMsAmountCOP] = useState<number>(0);
  const [msDueDate, setMsDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [msClientNit, setMsClientNit] = useState('');

  // Estados para Firma Digital de Acta Parcial/Final
  const [actSigningMilestone, setActSigningMilestone] = useState<BillingMilestone | null>(null);
  const [actSignerName, setActSignerName] = useState('');
  const [actSignerId, setActSignerId] = useState('');
  const [actSignerRole, setActSignerRole] = useState('');
  const [actAgreed, setActAgreed] = useState(false);

  // Autocalcular COP cuando cambia USD
  const handleUsdChange = (valUSD: number) => {
    setMsAmountUSD(valUSD);
    setMsAmountCOP(Math.round(valUSD * currentTrm));
  };

  const handleCopChange = (valCOP: number) => {
    setMsAmountCOP(valCOP);
    if (currentTrm > 0) {
      setMsAmountUSD(Math.round(valCOP / currentTrm));
    }
  };

  const handleCreateMilestoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) {
      notify?.('warning', 'Título Requerido', 'Por favor ingresa el concepto del hito.');
      return;
    }
    const prj = projects.find((p) => p.id === msProjectId) || projects[0];
    const newIdx = milestones.filter((m) => m.projectId === prj?.id).length + 1;

    createMilestone({
      projectId: prj?.id || 'PRJ-GEN',
      projectCode: prj?.code || 'STC-GENERAL',
      projectName: prj?.name || 'Proyecto STC',
      clientId: prj?.clientId,
      clientName: prj?.clientName || 'Cliente STC',
      clientNit: msClientNit.trim() || prj?.clientNit,
      milestoneIndex: newIdx,
      title: msTitle.trim(),
      percentage: Number(msPercentage) || 25,
      amountUSD: Number(msAmountUSD) || 0,
      amountCOP: Number(msAmountCOP) || 0,
      dueDate: msDueDate,
      acceptanceActSigned: false,
      invoiceIssued: false,
      isPaid: false,
    });

    setIsNewMilestoneModalOpen(false);
    setMsTitle('');
    setMsAmountUSD(0);
    setMsAmountCOP(0);
  };

  const handleSignActSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actSigningMilestone) return;
    if (!actAgreed) {
      notify?.('warning', 'Aceptación Requerida', 'Debes marcar la casilla de verificación formal de recibido.');
      return;
    }

    signMilestoneAct(actSigningMilestone.id, {
      signerName: actSignerName.trim(),
      signerId: actSignerId.trim(),
      signerRole: actSignerRole.trim(),
    });
    setActSigningMilestone(null);
    setActAgreed(false);
    setActSignerName('');
    setActSignerId('');
  };
  const [invoiceModalMilestone, setInvoiceModalMilestone] = useState<BillingMilestone | null>(null);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentModalMilestone, setPaymentModalMilestone] = useState<BillingMilestone | null>(null);
  const [paymentRef, setPaymentRef] = useState('');
  const [paymentAmountCOP, setPaymentAmountCOP] = useState<number>(0);
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentBankAccount, setPaymentBankAccount] = useState('Bancolombia Cta. Cte.');
  const [showBillingWithholdings, setShowBillingWithholdings] = useState(false);
  const [billingReteFuente, setBillingReteFuente] = useState<number>(0);
  const [billingReteIca, setBillingReteIca] = useState<number>(0);
  const [billingReteIva, setBillingReteIva] = useState<number>(0);
  const [billingPaymentNotes, setBillingPaymentNotes] = useState('');
  const [billingAttachmentName, setBillingAttachmentName] = useState('');
  const [billingAttachmentDataUrl, setBillingAttachmentDataUrl] = useState('');
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isRutModalOpen, setIsRutModalOpen] = useState(false);

  // Catálogos dinámicos editables por Inteckno
  const catalogBanks = useModuleCatalog('contabilidad', 'banks');
  const catalogPaymentTerms = useModuleCatalog('contabilidad', 'paymentTerms');
  const [selectedBankId, setSelectedBankId] = useState('');
  const [selectedPaymentTerm, setSelectedPaymentTerm] = useState('');

  // Auto-selección inicial para agilizar la facturación (1 solo toque)
  React.useEffect(() => {
    if (!selectedBankId && catalogBanks.length > 0) {
      setSelectedBankId(catalogBanks[0].id);
    }
  }, [catalogBanks, selectedBankId]);

  React.useEffect(() => {
    if (!selectedPaymentTerm && catalogPaymentTerms.length > 0) {
      setSelectedPaymentTerm(catalogPaymentTerms[0].name);
    }
  }, [catalogPaymentTerms, selectedPaymentTerm]);

  const handleIssueInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceModalMilestone) return;

    issueMilestoneInvoice(
      invoiceModalMilestone.id,
      invoiceNumber || `FE-ITK-2026-${String(Math.floor(Math.random() * 800) + 100)}`
    );

    setInvoiceModalMilestone(null);
    setInvoiceNumber('');
  };

  const handleRegisterPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalMilestone) return;

    const gross = Number(paymentAmountCOP) || paymentModalMilestone.amountCOP || 0;
    const retTotal = (billingReteFuente || 0) + (billingReteIca || 0) + (billingReteIva || 0);
    const netReceived = Math.max(0, gross - retTotal);

    markMilestonePaid(paymentModalMilestone.id, {
      paidAt: paymentDate,
      paymentReference: paymentRef || 'Transferencia Bancaria',
      paymentAmountCOP: gross,
      bankAccount: paymentBankAccount,
      reteFuenteCOP: billingReteFuente || 0,
      reteIcaCOP: billingReteIca || 0,
      reteIvaCOP: billingReteIva || 0,
      netReceivedCOP: netReceived,
      notes: billingPaymentNotes.trim() || undefined,
      attachmentName: billingAttachmentName || undefined,
      attachmentDataUrl: billingAttachmentDataUrl || undefined,
    });

    setPaymentModalMilestone(null);
    setPaymentRef('');
    setBillingReteFuente(0);
    setBillingReteIca(0);
    setBillingReteIva(0);
    setBillingPaymentNotes('');
    setBillingAttachmentName('');
    setBillingAttachmentDataUrl('');
  };

  const isFinance =
    currentUser.role === 'gerente_administrativa' ||
    currentUser.role === 'gerente_general' ||
    currentUser.role === 'contador_externo';

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Barra de Navegación por Sub-Pestañas DIAN & Facturación con Scroll Horizontal en Móvil */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 pb-2 w-full min-w-0 bg-white p-2 sm:p-2.5 rounded-xl">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full min-w-0">
          <button
            type="button"
            onClick={() => setActiveTab('milestones')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center shrink-0 ${
              activeTab === 'milestones'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Clock size={14} className="shrink-0" />
            <span className="truncate">Hitos & Facturas</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('acts')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center shrink-0 ${
              activeTab === 'acts'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <FileCheck2 size={14} className="shrink-0" />
            <span className="truncate">Firma Electrónica & Actas</span>
            {milestones.filter(m => !m.acceptanceActSigned).length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                {milestones.filter(m => !m.acceptanceActSigned).length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cartera')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center shrink-0 ${
              activeTab === 'cartera'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <DollarSign size={14} className="shrink-0 text-emerald-600" />
            <span className="truncate">Cartera & Recaudos</span>
            {milestones.filter((m) => m.invoiceIssued && !m.isPaid).length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-200 text-rose-900 text-[10px] font-bold">
                {milestones.filter((m) => m.invoiceIssued && !m.isPaid).length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('zero_digitation')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center shrink-0 ${
              activeTab === 'zero_digitation'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Zap size={14} className="text-amber-500 shrink-0" />
            <span className="truncate">Cero Digitación & RUT</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('support_docs')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center shrink-0 ${
              activeTab === 'support_docs'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Receipt size={14} className="shrink-0" />
            <span className="truncate">Doc. Soporte (CUDS)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('fev_radian')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center shrink-0 ${
              activeTab === 'fev_radian'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <ShieldCheck size={14} className="shrink-0" />
            <span className="truncate">DIAN FEV & RADIAN</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('payroll')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer text-center shrink-0 ${
              activeTab === 'payroll'
                ? 'bg-[#00668F] text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users size={14} className="shrink-0" />
            <span className="truncate">Nómina Electrónica</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setIsRutModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 text-[#00668F] hover:bg-sky-100 text-xs font-bold transition-all border border-sky-200 cursor-pointer"
            title="Escanear RUT con IA para auto-completar terceros y validar Módulo 11"
          >
            <Zap size={13} className="text-[#00668F]" />
            <span>Lector RUT IA</span>
          </button>
        </div>
      </div>

      {/* PESTAÑA 1: PLAN DE FACTURACIÓN Y ACTAS (FLUJO ORIGINAL) */}
      {activeTab === 'milestones' && (
        <div className="space-y-4">
          {/* Banner de la Regla de Facturación Oportuna (Manual 2.4) */}
          <div className="p-3.5 rounded-xl bg-amber-50/90 border border-amber-200/90 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-amber-900">
            <div className="flex items-center gap-2.5">
              <Clock size={18} className="text-[#F39200] shrink-0" />
              <div>
                <strong className="block font-bold">Regla de Facturación Oportuna (Procedimiento 2.4):</strong>
                <span>
                  Toda factura de hito debe emitirse en un plazo máximo de <strong>48 horas</strong> tras la firma del acta parcial de aceptación por parte del cliente.
                </span>
              </div>
            </div>
            <div className="px-2.5 py-0.5 rounded-lg bg-white font-bold text-amber-800 border border-amber-300 self-start sm:self-auto shrink-0 text-[11px]">
              Cuenta Regresiva Activa
            </div>
          </div>

          {/* Plan de Hitos de Facturación por Proyecto */}
          <div className="bg-white rounded-xl p-3.5 sm:p-5 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-gray-900">Plan de Facturación e Hitos Contractuales</h3>
                <p className="text-xs text-gray-400">
                  Control de hitos de cobro, firma de actas parciales y expedición oportuna (Regla 48h)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (projects.length > 0) {
                    setMsProjectId(projects[0].id);
                    setMsClientNit(projects[0].clientNit || '');
                  }
                  setIsNewMilestoneModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold shadow-xs cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 self-start sm:self-auto"
              >
                <Plus size={14} />
                <span>+ Radicar Hito Contractual</span>
              </button>
            </div>

            <LightTable
              data={milestones}
              keyExtractor={(m) => m.id}
              columns={[
                {
                  key: 'milestone',
                  header: 'Hito / Proyecto',
                  render: (m) => (
                    <div>
                      <div className="font-bold text-xs text-gray-900 flex items-center gap-1.5">
                        <span>{m.title}</span>
                        <DataOriginTooltip
                          trace={{
                            sourceModule: 'Proyectos (WBS / tasks) → Productividad (documents)',
                            sourceEntityId: m.id,
                            sourceUser: m.acceptanceActSignerName || 'Interventoría & Calidad STC',
                            sourceTimestamp: m.acceptanceActSignedAt || m.dueDate,
                            targetModule: `Hito de Facturación • ${m.projectCode}`,
                            calculationLogic: m.acceptanceActSigned
                              ? 'Hito desbloqueado porque el 100% de los documentos técnicos (Ensayos, Pruebas de Carga y As-Built) fueron cargados y aprobados por Calidad según EN 1709.'
                              : 'Requisito de Facturación: Se exige Dossier de Calidad EN 1709 completo con firmas de interventoría antes de habilitar emisión.',
                            status: m.acceptanceActSigned ? 'verified' : 'pending',
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateWithContext('proyectos', 'view_project', { projectId: m.projectId, tab: 'costs' })}
                        className="text-[11px] text-[#00668F] font-bold hover:underline flex items-center gap-1 cursor-pointer"
                        title="Ver en Matriz de Costos del Proyecto"
                      >
                        <span>{m.projectCode} — {m.clientName} {m.clientNit ? `(NIT: ${m.clientNit})` : ''}</span>
                        <ArrowRight size={11} />
                      </button>
                    </div>
                  ),
                },
                {
                  key: 'amountUSD',
                  header: 'Valor del Hito',
                  align: 'right',
                  render: (m) => (
                    <div className="text-right">
                      <div className="font-bold text-xs text-gray-900">USD ${m.amountUSD.toLocaleString()}</div>
                      <div className="text-[10px] text-gray-400">({m.percentage}% del contrato)</div>
                    </div>
                  ),
                },
                {
                  key: 'countdown',
                  header: 'Estado Acta / Cuenta Regresiva 48h',
                  align: 'center',
                  render: (m) => {
                    if (!m.acceptanceActSigned) {
                      return (
                        <button
                          onClick={() => signMilestoneAct(m.id)}
                          className="px-3 py-1 rounded-full bg-blue-50 text-[#00668F] hover:bg-blue-100 border border-blue-200 text-[11px] font-bold transition-all shadow-2xs"
                        >
                          Firmar Acta Parcial
                        </button>
                      );
                    }

                    if (m.invoiceIssued) {
                      return (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                          <CheckCircle2 size={12} /> Facturada ({m.invoiceNumber})
                        </span>
                      );
                    }

                    // Cálculo en tiempo real de la cuenta regresiva de 48h
                    const countdown = BusinessRulesEngine.calculateInvoiceCountdown(
                      m.acceptanceActSigned,
                      m.invoiceDeadlineTimestamp ? m.invoiceDeadlineTimestamp - 48 * 3600 * 1000 : undefined
                    );

                    return (
                      <div className="text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-extrabold ${
                            countdown.isExpired
                              ? 'bg-rose-100 text-rose-800 animate-pulse'
                              : countdown.urgencyLevel === 'urgent'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-[#FFF7EB] text-[#8A4C00] border border-[#FEE5BF]'
                          }`}
                        >
                          <Clock size={12} />
                          {countdown.isExpired
                            ? '¡PLAZO 48h VENCIDO!'
                            : `${countdown.hoursRemaining}h ${countdown.minutesRemaining}m restantes`}
                        </span>
                        <span className="block text-[10px] text-gray-400 mt-0.5">Acta firmada por cliente</span>
                      </div>
                    );
                  },
                },
                {
                  key: 'actions',
                  header: 'Gestión / Recaudo',
                  align: 'right',
                  render: (m) => {
                    let primaryAction: React.ReactNode = (
                      <span className="text-[11px] text-gray-400 font-medium">
                        Pendiente de Firma
                      </span>
                    );
                    if (m.acceptanceActSigned && !m.invoiceIssued) {
                      primaryAction = (
                        <button
                          type="button"
                          onClick={() => setInvoiceModalMilestone(m)}
                          className="px-4 py-1.5 rounded-full bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer"
                        >
                          Expedir Factura
                        </button>
                      );
                    } else if (m.invoiceIssued && !m.isPaid) {
                      const prj = projects.find((p) => p.id === m.projectId || p.code === m.projectCode);
                      const trm = prj?.trmApplied || getStoredTRM();
                      const initialCOP = m.amountCOP || Math.round((m.amountUSD || 0) * trm);
                      primaryAction = (
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentModalMilestone(m);
                            setPaymentRef('');
                            setPaymentAmountCOP(initialCOP);
                            setPaymentDate(new Date().toISOString().split('T')[0]);
                          }}
                          className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                        >
                          <DollarSign size={13} />
                          <span>Registrar Pago</span>
                        </button>
                      );
                    } else if (m.isPaid) {
                      primaryAction = (
                        <div className="text-right">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 size={12} /> Recaudado
                          </span>
                          {m.paymentReference && (
                            <span className="block text-[10px] text-gray-400 mt-0.5">Ref: {m.paymentReference}</span>
                          )}
                        </div>
                      );
                    }
                    return (
                      <div className="flex items-center justify-end gap-2">
                        {primaryAction}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMilestoneToDelete(m);
                          }}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                          title="Eliminar Hito / Factura Permanentemente"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  },
                },
              ]}
            />
          </div>
        </div>
      )}

      
      {/* PESTAÑA: FIRMA ELECTRÓNICA & ACTAS DE RECIBO (CERTIFICADOS DIGITALES) */}
      {activeTab === 'acts' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sky-950 text-xs flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <FileCheck2 size={24} className="text-[#00668F] shrink-0" />
              <div>
                <strong className="block font-bold">Firma Electrónica & Validez Jurídica de Actas:</strong>
                <span>
                  Cada hito contractual ejecutado requiere la suscripción de un Acta de Recibo Parcial o Final por parte de la Interventoría del cliente.
                  La firma electrónica certificada inicia la cuenta regresiva improrrogable de 48 horas para facturación DIAN.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 self-start md:self-auto shrink-0">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-[11px]">
                {milestones.filter((m) => m.acceptanceActSigned).length} Actas Firmadas
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-bold text-[11px]">
                {milestones.filter((m) => !m.acceptanceActSigned).length} Por Firmar
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-gray-900">Actas Contractuales de Aceptación y Entrega</h3>
                <p className="text-xs text-gray-400">Control de firmas y trazabilidad de entrega técnica</p>
              </div>
              <button
                type="button"
                onClick={() => setIsNewMilestoneModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold shadow-xs cursor-pointer inline-flex items-center gap-1.5"
              >
                <Plus size={13} />
                <span>+ Nuevo Hito / Acta</span>
              </button>
            </div>

            <div className="overflow-x-auto w-full">
              <table className="w-full text-xs text-left min-w-[700px]">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="p-3">Hito / Concepto</th>
                    <th className="p-3">Proyecto / Cliente</th>
                    <th className="p-3 text-right">Valor USD</th>
                    <th className="p-3 text-right">Valor COP Estimado</th>
                    <th className="p-3 text-center">Estado del Acta</th>
                    <th className="p-3 text-right">Gestión de Firma</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {milestones.map((m) => {
                    const prj = projects.find((p) => p.id === m.projectId || p.code === m.projectCode);
                    const copVal = m.amountCOP || Math.round((m.amountUSD || 0) * currentTrm);

                    return (
                      <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-3">
                          <span className="font-bold text-gray-900 block">{m.title}</span>
                          <span className="text-[10px] text-gray-400">Hito #{m.milestoneIndex || 1} • {m.percentage}% contrato</span>
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-[#00668F] block font-mono">{m.projectCode}</span>
                          <span className="text-[11px] text-gray-600 truncate block max-w-[180px]">{m.clientName}</span>
                        </td>
                        <td className="p-3 text-right font-bold text-gray-900">
                          USD ${m.amountUSD.toLocaleString()}
                        </td>
                        <td className="p-3 text-right font-semibold text-slate-700">
                          {formatCOP(copVal)}
                        </td>
                        <td className="p-3 text-center">
                          {m.acceptanceActSigned ? (
                            <div className="flex flex-col items-center gap-1">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                <CheckCircle2 size={11} /> Acta Firmada
                              </span>
                              {(m as any).auditEvidence?.signatureHash && (
                                <span className="font-mono text-[9px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded" title={(m as any).auditEvidence.signatureHash}>
                                  SHA-256: {(m as any).auditEvidence.signatureHash.slice(0, 10)}...
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              <Clock size={11} /> Pendiente de Firma
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {!m.acceptanceActSigned ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setActSigningMilestone(m);
                                  setActSignerName(m.clientName || '');
                                  setActSignerId('');
                                  setActAgreed(false);
                                }}
                                className="px-3.5 py-1.5 rounded-full bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-xs cursor-pointer inline-flex items-center gap-1.5 active:scale-95"
                              >
                                <FileCheck2 size={13} />
                                <span>Firmar Acta</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400 font-medium">
                                {m.invoiceIssued ? 'Factura Emitida' : 'Lista para Facturar'}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setMilestoneToDelete(m)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                              title="Eliminar Hito / Acta Permanentemente"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA: CARTERA & CUENTAS POR COBRAR (AGING & RECAUDOS) */}
      {activeTab === 'cartera' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-900 text-white text-xs flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-white/10 text-emerald-400">
                <DollarSign size={24} />
              </div>
              <div>
                <strong className="block text-sm font-bold text-white">Gestión de Cartera & Aging de Cuentas por Cobrar:</strong>
                <span className="text-slate-300">
                  Control estricto de vencimiento de facturas de hitos contractuales, cálculo de días de mora y registro de comprobantes de recaudo.
                </span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[11px] text-slate-400 block font-medium">DSO Promedio Estimado</span>
              <span className="text-sm font-extrabold text-emerald-400">30 a 45 días</span>
            </div>
          </div>

          {/* Tarjetas de Aging (0-30d, 31-60d, 61-90d, >90d) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-gray-200 shadow-2xs space-y-1">
              <span className="text-[11px] font-bold text-gray-500 uppercase">Total Cartera Pendiente</span>
              <div className="text-lg font-black text-gray-900">{formatCOP(carteraMetrics.totalPendingCOP)}</div>
              <span className="text-[10px] text-gray-400">{carteraMetrics.pendingCount} factura(s) por recaudar</span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-emerald-200 shadow-2xs space-y-1">
              <span className="text-[11px] font-bold text-emerald-700 uppercase">Corriente (0 - 30 Días)</span>
              <div className="text-lg font-black text-emerald-800">{formatCOP(carteraMetrics.currentCOP)}</div>
              <span className="text-[10px] text-emerald-600 font-semibold">{carteraMetrics.currentCount} factura(s) al día</span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-amber-200 shadow-2xs space-y-1">
              <span className="text-[11px] font-bold text-amber-700 uppercase">Vencida (31 - 60 Días)</span>
              <div className="text-lg font-black text-amber-800">{formatCOP(carteraMetrics.overdue30COP)}</div>
              <span className="text-[10px] text-amber-600 font-semibold">{carteraMetrics.overdue30Count} factura(s) en gestión</span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-rose-200 shadow-2xs space-y-1">
              <span className="text-[11px] font-bold text-rose-700 uppercase">Morosa (&gt; 60 Días)</span>
              <div className="text-lg font-black text-rose-800">{formatCOP(carteraMetrics.overdue60COP)}</div>
              <span className="text-[10px] text-rose-600 font-semibold">{carteraMetrics.overdue60Count} factura(s) crítica(s)</span>
            </div>
          </div>

          {/* Tabla de Facturas en Cartera */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xs p-4 space-y-3">
            <h4 className="text-sm font-bold text-gray-900">Detalle de Facturas Expedidas & Estado de Recaudo</h4>
            <div className="overflow-x-auto w-full">
              <table className="w-full text-xs text-left min-w-[800px]">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="p-3">Factura / Hito</th>
                    <th className="p-3">Cliente / Proyecto</th>
                    <th className="p-3 text-center">Fecha Emisión</th>
                    <th className="p-3 text-center">Vencimiento</th>
                    <th className="p-3 text-center">Días Mora</th>
                    <th className="p-3 text-right">Valor Factura</th>
                    <th className="p-3 text-center">Estado</th>
                    <th className="p-3 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {carteraInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-10 text-center text-gray-400">
                        <DollarSign size={32} className="mx-auto mb-2 text-emerald-600 opacity-40" />
                        <p className="text-xs font-bold text-gray-700">Sin facturas en cartera</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Las facturas expedidas a partir de hitos de entrega aparecerán aquí para control de recaudo.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    carteraInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3">
                          <span className="font-bold text-gray-900 block">{inv.invoiceNumber || `FAC-HITO-${inv.milestoneIndex}`}</span>
                          <span className="text-[11px] text-gray-400">{inv.title}</span>
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-gray-800 block">{inv.clientName || 'Cliente'}</span>
                          <span className="text-[11px] text-[#00668F] font-medium">{inv.projectCode} • {inv.projectName}</span>
                        </td>
                        <td className="p-3 text-center text-gray-600">
                          {inv.invoiceIssuedAt?.split('T')[0] || inv.dueDate || 'Reciente'}
                        </td>
                        <td className="p-3 text-center text-gray-600">
                          {inv.dueDate || '30 días'}
                        </td>
                        <td className="p-3 text-center">
                          {inv.isPaid ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                              Al Día (Pagada)
                            </span>
                          ) : inv.daysOverdue > 0 ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold">
                              {inv.daysOverdue} d mora
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 text-[10px] font-bold">
                              Vigente
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right font-bold text-gray-900">
                          {formatCOP(inv.amountCOP || 0)}
                        </td>
                        <td className="p-3 text-center">
                          {inv.isPaid ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                              Recaudada
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                              Pendiente
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {inv.isPaid ? (
                              <div className="text-[10px] text-gray-500">
                                <span className="block font-semibold text-emerald-700">Ref: {inv.paymentReference || 'Consignación'}</span>
                                <span>{inv.paidAt?.split('T')[0]}</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setPaymentModalMilestone(inv);
                                  setPaymentRef('');
                                  setPaymentAmountCOP(inv.amountCOP || 0);
                                  setPaymentDate(new Date().toISOString().split('T')[0]);
                                }}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer inline-flex items-center gap-1"
                              >
                                <CheckCircle2 size={13} />
                                <span>Registrar Recaudo</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setMilestoneToDelete(inv)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                              title="Eliminar Factura / Hito Permanentemente"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 2: CERO DIGITACIÓN & RUT */}
      {activeTab === 'zero_digitation' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <Zap size={24} className="text-[#00668F] shrink-0" />
              <div>
                <strong className="block font-bold">Cero Digitación de Terceros & Validación Módulo 11:</strong>
                <span>
                  Elimina el 100% de los errores manuales al registrar clientes o proveedores. La IA extrae con precisión
                  la razón social, NIT con dígito de verificación validado matemáticamente, ciudad DANE, CIIU y responsabilidades fiscales.
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsRutModalOpen(true)}
              className="px-4 py-2 rounded-full bg-[#00668F] hover:bg-[#005073] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
            >
              <Zap size={14} />
              <span>Abrir Lector Óptico de RUT</span>
            </button>
          </div>

          {/* Tarjeta explicativa con las casillas críticas */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs space-y-2">
              <span className="px-2 py-0.5 rounded-md bg-sky-100 text-[#00668F] font-bold text-[10px] uppercase">
                Casilla 31 & 32
              </span>
              <h4 className="font-bold text-gray-900 text-sm">Validación Módulo 11 (DV)</h4>
              <p className="text-xs text-gray-500">
                Aplica la fórmula matemática oficial de la DIAN ponderando cada dígito por la serie de factores primos
                (3, 7, 13, 17, 19, 23, 29, 37, 41...). Previene facturas rechazadas.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs space-y-2">
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-[10px] uppercase">
                Casilla 53
              </span>
              <h4 className="font-bold text-gray-900 text-sm">Responsabilidades Tributarias</h4>
              <p className="text-xs text-gray-500">
                Detecta automáticamente si el tercero es Gran Contribuyente (O-13), Autorretenedor (O-15), Régimen Simple (O-47)
                o No Obligado a Facturar (R-99-PN), configurando las retenciones exactas.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-2xs space-y-2">
              <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-bold text-[10px] uppercase">
                Casilla 46
              </span>
              <h4 className="font-bold text-gray-900 text-sm">Actividades Económicas CIIU v4</h4>
              <p className="text-xs text-gray-500">
                Cruza el código CIIU (ej. 3312 Mantenimiento, 7112 Ingeniería) con el código municipal DANE para parametrizar
                la tarifa aplicable de Impuesto de Industria y Comercio (ReteICA).
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PESTAÑA 3: DOCUMENTO SOPORTE ELECTRÓNICO (DSE) */}
      {activeTab === 'support_docs' && <DianSupportDocumentManager />}

      {/* PESTAÑA 4: FACTURACIÓN DIAN & RADIAN */}
      {activeTab === 'fev_radian' && <DianRadianManager />}

      {/* PESTAÑA 5: NÓMINA ELECTRÓNICA */}
      {activeTab === 'payroll' && <DianPayrollManager />}

      {/* Modal Emisión de Factura de Venta de Hito */}
      {invoiceModalMilestone && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-t-2xl sm:rounded-xl p-5 sm:p-6 shadow-xl space-y-4 animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Expedir Factura de Hito</h3>
                <p className="text-xs text-slate-500 font-medium">
                  {invoiceModalMilestone.projectCode} — USD ${invoiceModalMilestone.amountUSD.toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfigModalOpen(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  title="Configurar cuentas bancarias y términos de pago"
                >
                  <Settings size={13} className="text-[#00668F]" />
                  <span>Configuración</span>
                </button>
                <button
                  onClick={() => setInvoiceModalMilestone(null)}
                  className="w-8 h-8 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center cursor-pointer transition-colors"
                >
                  ×
                </button>
              </div>
            </div>

            <form onSubmit={handleIssueInvoice} className="space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-800 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 size={13} /> Acta Parcial de Aceptación Verificada
                </div>
                <div className="text-[11px]">
                  El cliente aprobó la entrega del hito. Al emitir la factura se cumple la meta de facturación en menos de 48 horas.
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Número de Factura de Venta
                </label>
                <input
                  type="text"
                  required
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="Ej. FE-ITK-2026-105"
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:border-[#00668F] font-bold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <CreatableSelect
                    label="Cuenta Bancaria Receptora"
                    required
                    value={catalogBanks.find((b) => b.id === selectedBankId)?.name || selectedBankId}
                    onChange={(val) => {
                      const match = catalogBanks.find((b) => b.name.toLowerCase() === val.toLowerCase() || b.id === val);
                      setSelectedBankId(match?.id || val);
                    }}
                    options={catalogBanks.map((b) => ({
                      id: b.id,
                      name: b.name,
                      code: b.code,
                    }))}
                    placeholder="Seleccionar o escribir cuenta bancaria..."
                    moduleId="contabilidad"
                    catalogKey="banks"
                    allowCustomText={true}
                  />
                </div>

                <div>
                  <CreatableSelect
                    label="Término de Pago"
                    required
                    value={selectedPaymentTerm}
                    onChange={(val) => setSelectedPaymentTerm(val)}
                    options={catalogPaymentTerms.map((pt) => ({
                      id: pt.id,
                      name: pt.name,
                      code: pt.code,
                    }))}
                    placeholder="Seleccionar o escribir plazo de cobro..."
                    moduleId="contabilidad"
                    catalogKey="paymentTerms"
                    allowCustomText={true}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Responsable de Facturación
                </label>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 font-medium">
                  {currentUser?.name || 'Administración Inteckno'} ({currentUser?.position || 'Responsable de Facturación'})
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInvoiceModalMilestone(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold cursor-pointer transition-colors"
                >
                  Confirmar Emisión
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Registrar Pago / Recaudo */}
      {paymentModalMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                  <DollarSign size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Registrar Pago / Recaudo</h3>
                  <p className="text-xs text-slate-500">
                    Factura {paymentModalMilestone.invoiceNumber || 'Emitida'} — {paymentModalMilestone.projectCode}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalMilestone(null)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRegisterPayment} className="space-y-3.5 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <span className="text-[11px] font-bold text-slate-600 block">Hito Contractual:</span>
                <span className="font-semibold text-slate-800">{paymentModalMilestone.title}</span>
                <div className="flex items-center justify-between text-slate-500 pt-1 text-[11px]">
                  <span>Cliente: {paymentModalMilestone.clientName}</span>
                  <span>Valor Contractual: USD ${paymentModalMilestone.amountUSD?.toLocaleString()}</span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Fecha de Pago / Recaudo *
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-600 font-semibold text-slate-800"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Referencia de Transferencia / Comprobante Bancario *
                </label>
                <input
                  type="text"
                  required
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Ej. Transferencia Bancolombia #839201"
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-600 font-medium text-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Cuenta Bancaria de Ingreso *
                  </label>
                  <select
                    value={paymentBankAccount}
                    onChange={(e) => setPaymentBankAccount(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-600 font-semibold text-slate-800"
                  >
                    <option value="Bancolombia Cta. Cte.">Bancolombia Cta. Cte.</option>
                    <option value="Davivienda Cta. Cte.">Davivienda Cta. Cte.</option>
                    <option value="Banco de Bogotá">Banco de Bogotá</option>
                    <option value="Caja General">Caja General</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Soporte Consignación (PDF/Img)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setBillingAttachmentName(file.name);
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') setBillingAttachmentDataUrl(reader.result);
                      };
                      reader.readAsDataURL(file);
                    }}
                    className="w-full p-2 rounded-xl border border-dashed border-slate-300 text-[11px] text-slate-600"
                  />
                  {billingAttachmentName && (
                    <span className="text-[10px] text-emerald-700 font-semibold block mt-0.5 truncate">{billingAttachmentName}</span>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowBillingWithholdings((p) => !p)}
                  className="w-full px-3 py-2 bg-slate-50 hover:bg-slate-100 text-left text-[11px] font-bold text-slate-700 flex justify-between items-center"
                >
                  <span>Retenciones Practicadas por el Cliente (ReteFuente, ReteICA, ReteIVA)</span>
                  <span>{showBillingWithholdings ? '▲' : '▼'}</span>
                </button>
                {showBillingWithholdings && (
                  <div className="p-3 grid grid-cols-3 gap-2 bg-white border-t border-slate-100">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">ReteFuente</label>
                      <input
                        type="number"
                        min="0"
                        value={billingReteFuente || ''}
                        placeholder="0"
                        onChange={(e) => setBillingReteFuente(Number(e.target.value) || 0)}
                        className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">ReteICA</label>
                      <input
                        type="number"
                        min="0"
                        value={billingReteIca || ''}
                        placeholder="0"
                        onChange={(e) => setBillingReteIca(Number(e.target.value) || 0)}
                        className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-1">ReteIVA</label>
                      <input
                        type="number"
                        min="0"
                        value={billingReteIva || ''}
                        placeholder="0"
                        onChange={(e) => setBillingReteIva(Number(e.target.value) || 0)}
                        className="w-full p-1.5 rounded-lg border border-slate-200 text-right font-mono text-xs"
                      />
                    </div>
                  </div>
                )}
                <div className="px-3 py-2 bg-emerald-50/70 border-t border-slate-200 flex justify-between items-center text-xs">
                  <span className="font-bold text-emerald-900">Neto Consignado en Banco:</span>
                  <span className="font-mono font-black text-emerald-700">
                    $ {Math.max(0, (Number(paymentAmountCOP) || 0) - ((billingReteFuente || 0) + (billingReteIca || 0) + (billingReteIva || 0))).toLocaleString('es-CO')} COP
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Observaciones</label>
                <input
                  type="text"
                  value={billingPaymentNotes}
                  onChange={(e) => setBillingPaymentNotes(e.target.value)}
                  placeholder="Detalle del abono o conciliación..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 text-xs text-slate-800"
                />
              </div>

              {paymentModalMilestone.paymentHistory && paymentModalMilestone.paymentHistory.length > 0 && (
                <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1 max-h-28 overflow-y-auto">
                  <span className="block text-[10px] font-bold text-slate-500 uppercase">Historial de Recaudos ({paymentModalMilestone.paymentHistory.length})</span>
                  {paymentModalMilestone.paymentHistory.map((rec) => (
                    <div key={rec.id} className="text-[11px] flex justify-between bg-white px-2 py-1 rounded border border-slate-100">
                      <span>{rec.date} • {rec.bankAccount} • Ref: {rec.referenceNumber}</span>
                      <span className="font-mono font-bold text-emerald-700">$ {rec.netReceivedCOP.toLocaleString('es-CO')}</span>
                    </div>
                  ))}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">Monto Bruto Aplicado a Factura (COP) *</label>
                  <span className="text-[11px] font-bold text-emerald-700">
                    $ {Number(paymentAmountCOP || 0).toLocaleString('es-CO')} COP
                  </span>
                </div>
                <input
                  type="number"
                  required
                  min="0"
                  step="1000"
                  value={paymentAmountCOP || ''}
                  onChange={(e) => setPaymentAmountCOP(Number(e.target.value))}
                  placeholder="0"
                  className="w-full p-2.5 rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-600 font-bold text-slate-800 text-right"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalMilestone(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer transition-colors"
                >
                  Confirmar Recaudo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Lector Inteligente de RUT DIAN */}
      <DianRutUploaderModal
        isOpen={isRutModalOpen}
        onClose={() => setIsRutModalOpen(false)}
        onApplyData={(rutData) => {
          console.log('RUT data applied to ERP context:', rutData);
          setIsRutModalOpen(false);
        }}
      />

      {/* Modal Universal de Configuración de Facturación */}
      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="contabilidad"
        moduleTitle="Facturación y Contabilidad"
      />

      {/* Modal de Confirmación Escrita Obligatoria ('BORRAR') para Eliminar Hito / Factura */}
      <ConfirmDeleteModal
        isOpen={Boolean(milestoneToDelete)}
        title="Eliminar Hito / Factura Contractual"
        itemName={milestoneToDelete ? `${milestoneToDelete.title} (${milestoneToDelete.projectCode})` : ''}
        description="Esta acción retirará permanentemente el hito de facturación del módulo contable y del proyecto asociado."
        requireConfirmWord={true}
        confirmWord="BORRAR"
        onConfirm={() => {
          if (milestoneToDelete) {
            deleteMilestone(milestoneToDelete.id);
            setMilestoneToDelete(null);
          }
        }}
        onCancel={() => setMilestoneToDelete(null)}
      />

      {/* MODAL: RADICAR HITO CONTRACTUAL */}
      {isNewMilestoneModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-[#0B1E38] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-bold text-sm">Radicar Nuevo Hito Contractual</h3>
              <button
                type="button"
                onClick={() => setIsNewMilestoneModalOpen(false)}
                className="text-slate-300 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCreateMilestoneSubmit} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Proyecto *</label>
                <select
                  value={msProjectId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setMsProjectId(pid);
                    const prj = projects.find((p) => p.id === pid);
                    if (prj) setMsClientNit(prj.clientNit || '');
                  }}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                >
                  <option value="">Seleccionar proyecto...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Concepto / Hito Contractual *</label>
                <input
                  type="text"
                  required
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="Ej. Anticipo 30% / Entrega Fase 1"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Valor del Hito (COP) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={msAmountUSD || ''}
                    onChange={(e) => setMsAmountUSD(Number(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-right"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fecha Estimada *</label>
                  <input
                    type="date"
                    required
                    value={msDueDate}
                    onChange={(e) => setMsDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsNewMilestoneModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-bold cursor-pointer"
                >
                  Guardar Hito Contractual
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
