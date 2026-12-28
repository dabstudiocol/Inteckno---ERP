import React, { useState } from 'react';
import { Sprint15TreasuryPanel } from './Sprint15TreasuryPanel';
import { ProcurementPayablesTab } from '../procurement/components/ProcurementPayablesTab';
import { CostCentersTab } from '../procurement/components/CostCentersTab';
import {
  FileText,
  Clock,
  CheckCircle2,
  DollarSign,
  ShieldCheck,
  Sparkles,
  Zap,
  FileCheck2,
  Receipt,
  Users,
  Trash2,
  Phone,
  BookOpen,
  FileMinus2,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { hasSubPermission } from '../../core/auth/rbac';
import { BillingMilestone } from '../../types';
import { getStoredTRM, formatCOP } from '../../core/services/trmService';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { UniversalModuleConfigModal } from '../../components/common/UniversalModuleConfigModal';
import { useModuleCatalog } from '../../core/services/moduleConfigService';

import { DianRutUploaderModal } from './components/DianRutUploaderModal';
import { DianSupportDocumentManager } from './components/DianSupportDocumentManager';
import { DianRadianManager } from './components/DianRadianManager';
import { DianPayrollManager } from './components/DianPayrollManager';
import { BillingMilestonesTab } from './components/BillingMilestonesTab';
import { BillingInvoiceModal } from './components/BillingInvoiceModal';
import { BillingPaymentModal } from './components/BillingPaymentModal';
import { BillingCreditDebitNotesTab } from './components/BillingCreditDebitNotesTab';
import { AccountingLedgerTab } from './components/AccountingLedgerTab';

interface BillingModuleProps {
  initialView?: 'invoices' | 'acts';
}

type BillingSubTab =
  | 'milestones'
  | 'acts'
  | 'cartera'
  | 'credit_debit_notes'
  | 'accounting_ledger'
  | 'zero_digitation'
  | 'support_docs'
  | 'fev_radian'
  | 'payroll'
  | 'payables'
  | 'cost_centers';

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
    purchaseOrders,
    partners,
    updatePurchaseOrder,
    notify,
    navigateWithContext,
    navigationContext,
    clearNavigationContext,
  } = useErp();

  const currentTrm = getStoredTRM();
  const [activeTab, setActiveTab] = useState<BillingSubTab>(initialView === 'acts' ? 'acts' : 'milestones');
  const [targetPoId, setTargetPoId] = useState<string | null>(null);
  const [milestoneToDelete, setMilestoneToDelete] = useState<BillingMilestone | null>(null);

  const carteraInvoices = React.useMemo(() => {
    const todayTime = Date.now();
    return (milestones || [])
      .filter((m) => m.invoiceIssued)
      .map((m) => {
        const dueDateObj = m.dueDate ? new Date(m.dueDate) : new Date();
        const diffDays = Math.floor((todayTime - dueDateObj.getTime()) / (1000 * 3600 * 24));
        const issuedMs = m.invoiceIssuedAt ? new Date(m.invoiceIssuedAt).getTime() : todayTime;
        const endMs = m.isPaid && m.paidAt ? new Date(m.paidAt).getTime() : todayTime;
        const dsoDays = Math.max(0, Math.floor((endMs - issuedMs) / (1000 * 3600 * 24)));
        return { ...m, daysOverdue: Math.max(0, diffDays), dsoDays };
      });
  }, [milestones]);

  const carteraMetrics = React.useMemo(() => {
    let totalPendingCOP = 0, pendingCount = 0;
    let currentCOP = 0, currentCount = 0;
    let overdue30COP = 0, overdue30Count = 0;
    let overdue60COP = 0, overdue60Count = 0;
    let dsoSum = 0;

    carteraInvoices.forEach((inv) => {
      dsoSum += inv.dsoDays;
      if (!inv.isPaid) {
        const amt = inv.amountCOP || 0;
        totalPendingCOP += amt;
        pendingCount += 1;
        if (inv.daysOverdue <= 30) { currentCOP += amt; currentCount += 1; }
        else if (inv.daysOverdue <= 60) { overdue30COP += amt; overdue30Count += 1; }
        else { overdue60COP += amt; overdue60Count += 1; }
      }
    });

    const avgDsoDays = carteraInvoices.length > 0 ? Math.round(dsoSum / carteraInvoices.length) : 0;
    return {
      totalPendingCOP, pendingCount, currentCOP, currentCount,
      overdue30COP, overdue30Count, overdue60COP, overdue60Count, avgDsoDays,
    };
  }, [carteraInvoices]);

  React.useEffect(() => {
    if (initialView === 'acts') setActiveTab('acts');
    else if (initialView === 'invoices') setActiveTab('milestones');
  }, [initialView]);

  const [isNewMilestoneModalOpen, setIsNewMilestoneModalOpen] = useState(false);
  const [msProjectId, setMsProjectId] = useState('');
  const [msTitle, setMsTitle] = useState('');
  const [msPercentage, setMsPercentage] = useState<number>(0);
  const [msAmountUSD, setMsAmountUSD] = useState<number>(0);
  const [msAmountCOP, setMsAmountCOP] = useState<number>(0);
  const [msDueDate, setMsDueDate] = useState(new Date().toISOString().split('T')[0]);
  const [msClientNit, setMsClientNit] = useState('');

  React.useEffect(() => {
    if (navigationContext && ['contabilidad', 'facturacion', 'billing'].includes(navigationContext.targetModule)) {
      if (navigationContext.action === 'create_milestone') {
        setActiveTab('milestones');
        if (navigationContext.data?.projectId) setMsProjectId(navigationContext.data.projectId);
        if (navigationContext.data?.clientNit) setMsClientNit(navigationContext.data.clientNit);
        setIsNewMilestoneModalOpen(true);
        clearNavigationContext();
      } else if (navigationContext.action === 'view_acts') {
        setActiveTab('acts');
        clearNavigationContext();
      } else if (navigationContext.action === 'view_cartera' || navigationContext.action === 'aging' || navigationContext.action === 'view_billing') {
        setActiveTab('cartera');
        clearNavigationContext();
      } else if (navigationContext.action === 'view_invoices' || navigationContext.action === 'view_milestones') {
        setActiveTab('milestones');
        clearNavigationContext();
      } else if (navigationContext.action === 'open_cost_centers') {
        setActiveTab('cost_centers');
        clearNavigationContext();
      } else if (navigationContext.action === 'open_payables') {
        setActiveTab('payables');
        setTargetPoId(navigationContext?.data?.poId || null);
        clearNavigationContext();
      } else if (navigationContext.action === 'treasury_banks') {
        setActiveTab('cartera');
        clearNavigationContext();
      }
    }
  }, [navigationContext, clearNavigationContext]);

  const [actSigningMilestone, setActSigningMilestone] = useState<BillingMilestone | null>(null);
  const [actSignerName, setActSignerName] = useState('');
  const [actSignerId, setActSignerId] = useState('');
  const [actSignerRole, setActSignerRole] = useState('');
  const [actAgreed, setActAgreed] = useState(false);

  const [invoiceModalMilestone, setInvoiceModalMilestone] = useState<BillingMilestone | null>(null);
  const [paymentModalMilestone, setPaymentModalMilestone] = useState<BillingMilestone | null>(null);
  const [crmTarget, setCrmTarget] = useState<BillingMilestone | null>(null);
  const [crmCallDate, setCrmCallDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [crmPromiseDate, setCrmPromiseDate] = useState('');
  const [crmNote, setCrmNote] = useState('');
  const [paymentInitialCOP, setPaymentInitialCOP] = useState<number>(0);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isRutModalOpen, setIsRutModalOpen] = useState(false);

  const catalogBanks = useModuleCatalog('contabilidad', 'banks');
  const catalogPaymentTerms = useModuleCatalog('contabilidad', 'paymentTerms');
  const [selectedBankId, setSelectedBankId] = useState('');
  const [selectedPaymentTerm, setSelectedPaymentTerm] = useState('');

  React.useEffect(() => {
    if (!selectedBankId && catalogBanks.length > 0) setSelectedBankId(catalogBanks[0].id);
  }, [catalogBanks, selectedBankId]);

  React.useEffect(() => {
    if (!selectedPaymentTerm && catalogPaymentTerms.length > 0) setSelectedPaymentTerm(catalogPaymentTerms[0].name);
  }, [catalogPaymentTerms, selectedPaymentTerm]);

  const handleCreateMilestoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const prj = projects.find((p) => p.id === msProjectId);
    if (!prj || !msTitle.trim()) {
      notify('warning', 'Datos Incompletos', 'Seleccione un proyecto y el concepto del hito.');
      return;
    }
    const newIdx = milestones.filter((m) => m.projectId === prj.id).length + 1;
    createMilestone({
      projectId: prj.id,
      projectCode: prj.code,
      projectName: prj.name,
      clientName: prj.clientName,
      clientNit: msClientNit.trim() || prj.clientNit || '',
      milestoneIndex: newIdx,
      title: msTitle.trim(),
      percentage: msPercentage || 0,
      amountUSD: msAmountUSD || 0,
      amountCOP: msAmountCOP || 0,
      dueDate: msDueDate || new Date().toISOString().split('T')[0],
      acceptanceActSigned: false,
      invoiceIssued: false,
      isPaid: false,
    });
    setIsNewMilestoneModalOpen(false);
    setMsProjectId('');
    setMsTitle('');
    setMsAmountUSD(0);
    setMsAmountCOP(0);
    setMsClientNit('');
  };

  const handleSignActSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actSigningMilestone || !actSignerName.trim() || !actSignerId.trim() || !actAgreed) return;
    signMilestoneAct(actSigningMilestone.id, {
      signerName: actSignerName.trim(),
      signerId: actSignerId.trim(),
      signerRole: actSignerRole.trim() || 'Interventoría Cliente',
    });
    setActSigningMilestone(null);
    setActSignerName('');
    setActSignerId('');
    setActSignerRole('');
    setActAgreed(false);
  };

  const isFinance =
    currentUser.role === 'gerente_administrativa' ||
    currentUser.role === 'gerente_general' ||
    currentUser.role === 'contador_externo';

  const tabs: Array<{ id: BillingSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'milestones', label: 'Facturación e Hitos', icon: <FileText size={14} /> },
    { id: 'acts', label: 'Actas Digitales', icon: <FileCheck2 size={14} /> },
    { id: 'cartera', label: `Cartera & Cobros (${(milestones || []).filter((m) => !m.isPaid).length})`, icon: <DollarSign size={14} /> },
    { id: 'credit_debit_notes', label: 'Notas C/D', icon: <FileMinus2 size={14} /> },
    { id: 'accounting_ledger', label: 'Contabilidad NIIF/PUC', icon: <BookOpen size={14} /> },
    { id: 'zero_digitation', label: 'Cero Digitación RUT', icon: <Zap size={14} /> },
    { id: 'support_docs', label: 'Doc. Soporte (DSE)', icon: <Receipt size={14} /> },
    { id: 'fev_radian', label: 'DIAN & RADIAN', icon: <ShieldCheck size={14} /> },
    { id: 'payroll', label: 'Nómina Electrónica', icon: <Users size={14} /> },
    { id: 'payables', label: 'Cuentas x Pagar', icon: <DollarSign size={14} /> },
    { id: 'cost_centers', label: 'Centros de Costos', icon: <BookOpen size={14} /> },
  ];

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-3 pb-2 w-full min-w-0 bg-white p-2 sm:p-2.5 rounded-xl">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full min-w-0">
          {tabs.filter((t) => hasSubPermission(currentUser?.role || '', 'contabilidad', t.id)).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                activeTab === t.id ? 'bg-[#00668F] text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setIsRutModalOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <Sparkles size={14} className="text-[#F39200]" />
          <span>Leer RUT PDF/Foto (IA)</span>
        </button>
      </div>

      {(activeTab === 'milestones' || activeTab === 'acts') && (
        <BillingMilestonesTab
          mode={activeTab}
          milestones={milestones}
          projects={projects}
          currentTrm={currentTrm}
          onOpenNewMilestone={() => setIsNewMilestoneModalOpen(true)}
          onSignMilestoneAct={(id) => signMilestoneAct(id)}
          onOpenActSigningModal={(m) => {
            setActSigningMilestone(m);
            setActSignerName(m.clientName || '');
            setActSignerId('');
            setActAgreed(false);
          }}
          onOpenInvoiceModal={(m) => setInvoiceModalMilestone(m)}
          onOpenPaymentModal={(m) => {
            const prj = projects.find((p) => p.id === m.projectId || p.code === m.projectCode);
            const trm = prj?.trmApplied || currentTrm;
            setPaymentInitialCOP(m.amountCOP || Math.round((m.amountUSD || 0) * trm));
            setPaymentModalMilestone(m);
          }}
          onDeleteMilestone={(m) => setMilestoneToDelete(m)}
          onNavigateProjectCosts={(projectId) => navigateWithContext('proyectos', 'view_project', { projectId, tab: 'costs' })}
        />
      )}

      {activeTab === 'cartera' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-slate-900 text-white text-xs flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-md">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-white/10 text-emerald-400"><DollarSign size={24} /></div>
              <div>
                <strong className="block text-sm font-bold text-white">Gestión de Cartera & Aging de Cuentas por Cobrar:</strong>
                <span className="text-slate-300">Control real de vencimientos, mora y recaudos.</span>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="text-[11px] text-slate-400 block font-medium">DSO Real Promedio</span>
              <span className="text-sm font-extrabold text-emerald-400">
                {carteraInvoices.length > 0 ? `${carteraMetrics.avgDsoDays} días` : 'Sin facturas'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-1">
              <span className="text-[11px] font-bold text-gray-500 uppercase">Total Cartera Pendiente</span>
              <div className="text-lg font-black text-gray-900">{formatCOP(carteraMetrics.totalPendingCOP)}</div>
              <span className="text-[10px] text-gray-400">{carteraMetrics.pendingCount} factura(s) por recaudar</span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-emerald-200 space-y-1">
              <span className="text-[11px] font-bold text-emerald-700 uppercase">Corriente (0 - 30 Días)</span>
              <div className="text-lg font-black text-emerald-800">{formatCOP(carteraMetrics.currentCOP)}</div>
              <span className="text-[10px] text-emerald-600 font-semibold">{carteraMetrics.currentCount} factura(s) al día</span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-amber-200 space-y-1">
              <span className="text-[11px] font-bold text-amber-700 uppercase">Vencida (31 - 60 Días)</span>
              <div className="text-lg font-black text-amber-800">{formatCOP(carteraMetrics.overdue30COP)}</div>
              <span className="text-[10px] text-amber-600 font-semibold">{carteraMetrics.overdue30Count} factura(s) en gestión</span>
            </div>
            <div className="p-4 rounded-2xl bg-white border border-rose-200 space-y-1">
              <span className="text-[11px] font-bold text-rose-700 uppercase">Morosa (&gt; 60 Días)</span>
              <div className="text-lg font-black text-rose-800">{formatCOP(carteraMetrics.overdue60COP)}</div>
              <span className="text-[10px] text-rose-600 font-semibold">{carteraMetrics.overdue60Count} factura(s) crítica(s)</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-4 overflow-x-auto">
            <table className="w-full text-xs text-left min-w-[760px]">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-gray-200">
                <tr>
                  <th className="p-3">Factura / Hito</th>
                  <th className="p-3">Cliente / Proyecto</th>
                  <th className="p-3 text-center">Vencimiento</th>
                  <th className="p-3 text-center">Mora</th>
                  <th className="p-3 text-right">Valor COP</th>
                  <th className="p-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {carteraInvoices.length === 0 ? (
                  <tr><td colSpan={6} className="p-8 text-center text-gray-400">Sin facturas en cartera.</td></tr>
                ) : (
                  carteraInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/80">
                      <td className="p-3 font-bold text-gray-900">{inv.invoiceNumber || inv.title}</td>
                      <td className="p-3">{inv.clientName} • <span className="text-[#00668F]">{inv.projectCode}</span></td>
                      <td className="p-3 text-center">{inv.dueDate || '—'}</td>
                      <td className="p-3 text-center">{inv.isPaid ? 'Pagada' : inv.daysOverdue > 0 ? `${inv.daysOverdue} d` : 'Vigente'}</td>
                      <td className="p-3 text-right font-bold">{formatCOP(inv.amountCOP || 0)}</td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!inv.isPaid && (
                            <button
                              type="button"
                              onClick={() => {
                                setPaymentInitialCOP(inv.amountCOP || 0);
                                setPaymentModalMilestone(inv);
                              }}
                              className="px-3 py-1 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 size={12} /> Recaudar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setCrmTarget(inv);
                              setCrmCallDate(new Date().toISOString().slice(0, 10));
                              setCrmPromiseDate('');
                              setCrmNote('');
                            }}
                            title="Registrar gestión de cobranza"
                            className="p-1.5 rounded-lg bg-sky-50 text-sky-600 hover:bg-sky-100 cursor-pointer"
                          >
                            <Phone size={13} />
                          </button>
                          {!((inv as any).billingItemId || inv.invoiceNumber) ? (
                            <button type="button" onClick={() => setMilestoneToDelete(inv)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 cursor-pointer">
                              <Trash2 size={13} />
                            </button>
                          ) : (
                            <span
                              title="Protegida: proviene de un Acta de Corte"
                              className="p-1.5 rounded-lg bg-slate-100 text-slate-300 cursor-not-allowed inline-flex items-center"
                            >
                              <Trash2 size={13} />
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'credit_debit_notes' && (
        <BillingCreditDebitNotesTab milestones={milestones} currentUser={currentUser} notify={notify} />
      )}
      {activeTab === 'accounting_ledger' && (
        <AccountingLedgerTab projects={projects} currentUser={currentUser} notify={notify} />
      )}
      {activeTab === 'zero_digitation' && (
        <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-xs text-sky-950 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Zap size={22} className="text-[#00668F] shrink-0" />
            <div>
              <strong className="block font-bold">Cero Digitación de Terceros & Validación Módulo 11 (RUT DIAN)</strong>
              <span>Extraiga razón social, NIT, DV, CIIU y responsabilidades fiscales automáticamente.</span>
            </div>
          </div>
          <button type="button" onClick={() => setIsRutModalOpen(true)} className="px-4 py-2 rounded-full bg-[#00668F] text-white font-bold cursor-pointer">
            Abrir Lector RUT
          </button>
        </div>
      )}
      {activeTab === 'support_docs' && <DianSupportDocumentManager />}
      {activeTab === 'fev_radian' && <DianRadianManager />}
      {activeTab === 'payroll' && <DianPayrollManager />}

      {activeTab === 'payables' && (
        <ProcurementPayablesTab
          purchaseOrders={(purchaseOrders || []).filter((po) => !po.isDeleted)}
          partners={(partners || []).filter((p) => !(p as any).isDeleted)}
          projects={projects}
          currentTrm={getStoredTRM()}
          onSelectPo={() => {}}
          onUpdatePo={(poId, updates) => updatePurchaseOrder(poId, updates)}
          initialPoId={targetPoId}
          onClearInitialPoId={() => setTargetPoId(null)}
        />
      )}

      {activeTab === 'cost_centers' && <CostCentersTab />}

      {invoiceModalMilestone && (
        <BillingInvoiceModal
          milestone={invoiceModalMilestone}
          projects={projects}
          currentUser={currentUser}
          catalogBanks={catalogBanks}
          catalogPaymentTerms={catalogPaymentTerms}
          selectedBankId={selectedBankId}
          onChangeBankId={setSelectedBankId}
          selectedPaymentTerm={selectedPaymentTerm}
          onChangePaymentTerm={setSelectedPaymentTerm}
          onOpenConfig={() => setIsConfigModalOpen(true)}
          onClose={() => setInvoiceModalMilestone(null)}
          onIssue={issueMilestoneInvoice}
          notify={notify}
        />
      )}

      {paymentModalMilestone && (
        <BillingPaymentModal
          milestone={paymentModalMilestone}
          initialAmountCOP={paymentInitialCOP}
          actorId={currentUser.id}
          onClose={() => setPaymentModalMilestone(null)}
          onConfirmPayment={markMilestonePaid}
          notify={notify}
        />
      )}

      <DianRutUploaderModal
        isOpen={isRutModalOpen}
        onClose={() => setIsRutModalOpen(false)}
        onApplyData={() => setIsRutModalOpen(false)}
      />

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="contabilidad"
        moduleTitle="Facturación, Bancos & DIAN"
      />

      <ConfirmDeleteModal
        isOpen={Boolean(milestoneToDelete)}
        onClose={() => setMilestoneToDelete(null)}
        onConfirm={() => {
          if (milestoneToDelete) {
            deleteMilestone(milestoneToDelete.id);
            setMilestoneToDelete(null);
          }
        }}
        title="Eliminar Hito / Factura"
        itemName={milestoneToDelete ? `${milestoneToDelete.invoiceNumber || milestoneToDelete.title} (${milestoneToDelete.projectCode})` : ''}
        description="Esta acción eliminará permanentemente el hito o factura de cartera."
        requireConfirmWord={true}
      />

      {actSigningMilestone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4 text-xs">
            <div className="flex justify-between items-center border-b pb-2">
              <h3 className="font-bold text-sm text-slate-900">Firmar Acta de Aceptación</h3>
              <button type="button" onClick={() => setActSigningMilestone(null)} className="text-slate-400 cursor-pointer">×</button>
            </div>
            <form onSubmit={handleSignActSubmit} className="space-y-3">
              <input type="text" required value={actSignerName} onChange={(e) => setActSignerName(e.target.value)} placeholder="Nombre completo quien firma *" className="w-full p-2.5 rounded-xl border border-slate-200" />
              <input type="text" required value={actSignerId} onChange={(e) => setActSignerId(e.target.value)} placeholder="Cédula / Documento *" className="w-full p-2.5 rounded-xl border border-slate-200" />
              <input type="text" value={actSignerRole} onChange={(e) => setActSignerRole(e.target.value)} placeholder="Cargo (Interventoría Cliente)" className="w-full p-2.5 rounded-xl border border-slate-200" />
              <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                <input type="checkbox" checked={actAgreed} onChange={(e) => setActAgreed(e.target.checked)} required />
                <span>Certifico aceptación técnica del hito {actSigningMilestone.title}</span>
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setActSigningMilestone(null)} className="px-4 py-2 rounded-xl border border-slate-200 cursor-pointer">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer">Firmar Acta</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isNewMilestoneModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-base font-bold text-slate-900">Radicar Hito Contractual</h3>
              <button type="button" onClick={() => setIsNewMilestoneModalOpen(false)} className="text-slate-400 cursor-pointer">×</button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const projMs = milestones.filter((m) => m.projectId === msProjectId);
                const assignedPct = projMs.reduce((s, m) => s + Number(m.percentage || 0), 0);
                const assignedCop = projMs.reduce((s, m) => s + Number(m.amountCOP || 0), 0);
                const selProj = projects.find((p) => p.id === msProjectId);
                const vig = Number(selProj?.contractAmount || (selProj as any)?.contractValueCOP || (selProj as any)?.budget || selProj?.budgetPV || 0);
                if (assignedPct + Number(msPercentage || 0) > 100 || (vig > 0 && assignedCop + Number(msAmountCOP || 0) > vig)) {
                  notify('urgent', 'Excede 100% del contrato', 'El acumulado de hitos supera el 100% o el Valor Vigente del proyecto.');
                  return;
                }
                handleCreateMilestoneSubmit(e);
              }}
              className="space-y-3 text-xs"
            >
              {(() => {
                const projMs = milestones.filter((m) => m.projectId === msProjectId);
                const assignedPct = projMs.reduce((s, m) => s + Number(m.percentage || 0), 0);
                const availablePct = Math.max(0, 100 - assignedPct);
                return (
                  <div className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-700">Asignado: {assignedPct.toFixed(2)}%</span>
                    <span className={availablePct > 0 ? 'text-emerald-700' : 'text-rose-700'}>Disponible: {availablePct.toFixed(2)}%</span>
                  </div>
                );
              })()}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Proyecto *</label>
                <select
                  required
                  value={msProjectId}
                  onChange={(e) => {
                    setMsProjectId(e.target.value);
                    const p = projects.find((pr) => pr.id === e.target.value);
                    setMsClientNit(p?.clientNit || '');
                  }}
                  className="w-full p-2.5 rounded-xl border border-slate-200"
                >
                  <option value="">Seleccionar proyecto...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Concepto del Hito *</label>
                <input type="text" required value={msTitle} onChange={(e) => setMsTitle(e.target.value)} placeholder="Ej. Anticipo 30% / Entrega Fase 1" className="w-full p-2.5 rounded-xl border border-slate-200" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tipo de Hito</label>
                  <select className="w-full p-2.5 rounded-xl border border-slate-200 bg-white">
                    <option value="Anticipo">Anticipo</option>
                    <option value="Avance de Ingeniería / Suministro">Avance de Ingeniería / Suministro</option>
                    <option value="Montaje / Obra">Montaje / Obra</option>
                    <option value="Entrega Final / Liquidación">Entrega Final / Liquidación</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Condición / Entregable de Disparo</label>
                  <input type="text" placeholder="Ej. Aprobación de planos AFC" className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Valor USD</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={msAmountUSD || ''}
                    placeholder="0"
                    onChange={(e) => {
                      const v = Number(e.target.value) || 0;
                      const cop = Math.round(v * currentTrm);
                      setMsAmountUSD(v);
                      setMsAmountCOP(cop);
                      const selProj = projects.find((p) => p.id === msProjectId);
                      const vig = Number(selProj?.contractAmount || (selProj as any)?.contractValueCOP || (selProj as any)?.budget || selProj?.budgetPV || 0);
                      if (vig > 0) setMsPercentage(Math.min(100, Number(((cop / vig) * 100).toFixed(2))));
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-right font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Valor COP *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={msAmountCOP || ''}
                    placeholder="0"
                    onChange={(e) => {
                      const cop = Number(e.target.value) || 0;
                      setMsAmountCOP(cop);
                      setMsAmountUSD(currentTrm > 0 ? Math.round((cop / currentTrm) * 100) / 100 : 0);
                      const selProj = projects.find((p) => p.id === msProjectId);
                      const vig = Number(selProj?.contractAmount || (selProj as any)?.contractValueCOP || (selProj as any)?.budget || selProj?.budgetPV || 0);
                      if (vig > 0) setMsPercentage(Math.min(100, Number(((cop / vig) * 100).toFixed(2))));
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-right font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">% Contrato</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={msPercentage || ''}
                    placeholder="0"
                    onChange={(e) => {
                      const pct = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                      setMsPercentage(pct);
                      const selProj = projects.find((p) => p.id === msProjectId);
                      const vig = Number(selProj?.contractAmount || (selProj as any)?.contractValueCOP || (selProj as any)?.budget || selProj?.budgetPV || 0);
                      if (vig > 0) {
                        const cop = Math.round((vig * pct) / 100);
                        setMsAmountCOP(cop);
                        setMsAmountUSD(currentTrm > 0 ? Math.round((cop / currentTrm) * 100) / 100 : 0);
                      }
                    }}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-right"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vencimiento</label>
                  <input type="date" value={msDueDate} onChange={(e) => setMsDueDate(e.target.value)} className="w-full p-2.5 rounded-xl border border-slate-200" />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsNewMilestoneModalOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 cursor-pointer">Cancelar</button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer">Crear Hito</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="mt-6">
        <Sprint15TreasuryPanel />
      {crmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 text-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
            <h4 className="font-extrabold text-sm text-slate-900">
              CRM de Cobranza — {crmTarget.invoiceNumber || crmTarget.projectCode}
            </h4>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Fecha de Llamada / Gestión</label>
              <input
                type="date"
                value={crmCallDate}
                onChange={(e) => setCrmCallDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Promesa de Pago</label>
              <input
                type="date"
                value={crmPromiseDate}
                onChange={(e) => setCrmPromiseDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Observación</label>
              <textarea
                rows={3}
                value={crmNote}
                onChange={(e) => setCrmNote(e.target.value)}
                placeholder="Detalle de la gestión con el cliente..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCrmTarget(null)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  notify(
                    'success',
                    'Gestión de cobranza registrada',
                    `${crmTarget.invoiceNumber || crmTarget.projectCode}${crmPromiseDate ? ` · Promesa: ${crmPromiseDate}` : ''}`
                  );
                  setCrmTarget(null);
                }}
                className="px-3 py-1.5 rounded-xl bg-[#00668F] text-white font-bold cursor-pointer"
              >
                Guardar Gestión
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
