import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  ShieldCheck,
  Plus,
  GitBranch,
  Scale,
  FolderOpen,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { EntityCommentsPanel } from '../../components/common/EntityCommentsPanel';
import { subscribeGranularCollection } from '../../core/services/bloqueB2Repositories';
import { checkThirdPartyCompliance } from '../../core/services/complianceGateService';
import { INTECKNO_COMPANY_INFO } from '../../core/config/intecknoCompanyInfo';
import type { DueDiligenceRecord } from '../../types/compliance';
import { formatCOP } from '../../core/services/trmService';
import {
  POLICY_TYPE_LABELS,
  DEFAULT_RUP_PROFILE,
  subscribeToContractsCloud,
  saveContractToCloud,
  loadRupProfileFromCloud,
  saveRupProfileToCloud,
  loadTenderAddendumsFromCloud,
  saveTenderAddendumsToCloud,
  evaluatePolicyAlert,
  applyContractAddendumWithPolicyAlert,
  computeRupResidualSummary,
} from '../../core/services/contractService';
import {
  ConsortiumMember,
  Contract,
  ContractAddendum,
  ContractPolicy,
  RupProfile,
  TenderAddendumLog,
  UserRole,
} from '../../types';
import { ContractsListTab } from './components/ContractsListTab';
import { PoliciesMonitorTab, PolicyRowWithAlert } from './components/PoliciesMonitorTab';
import { RupAndConsortiumTab } from './components/RupAndConsortiumTab';
import {
  ContractModals,
  ContractFormState,
  PolicyFormState,
  AddendumFormState,
} from './components/ContractModals';

type SubTab = 'contratos' | 'polizas' | 'otrosies' | 'rup_adendas';

const AUTHORIZED_ADDENDUM_ROLES: UserRole[] = [
  'admin_sistemas',
  'gerente_general',
  'gerente_administrativa',
  'gerente_proyectos',
  'coord_administrativo',
];

const INITIAL_CONTRACT_FORM: ContractFormState = {
  contractNumber: '',
  title: '',
  modality: 'global',
  clientName: '',
  clientNit: '',
  projectId: '',
  opportunityId: '',
  contractValueCOP: 0,
  advancePercentage: 0,
  retentionPercentage: 0,
  penaltyClausePct: 0,
  startDate: '',
  endDate: '',
  isConsortium: false,
  consortiumName: '',
  consortiumNit: '',
  intecknoRole: 'lider',
  intecknoParticipationPct: 100,
  extraMembers: [],
  notes: '',
};

export const ContractsAndRupSection: React.FC = () => {
  const {
    currentUser,
    projects,
    opportunities,
    partners,
    documents,
    updateProject,
    createCalendarEvent,
    navigateWithContext,
    notify,
  } = useErp();

  const [subTab, setSubTab] = useState<SubTab>('contratos');
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [dueDiligenceRecords, setDueDiligenceRecords] = useState<DueDiligenceRecord[]>([]);
  const [selectedContractForComments, setSelectedContractForComments] = useState<Contract | null>(null);
  const [rupProfile, setRupProfile] = useState<RupProfile>(DEFAULT_RUP_PROFILE);
  const [tenderLogs, setTenderLogs] = useState<TenderAddendumLog[]>([]);

  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [contractForm, setContractForm] = useState<ContractFormState>(INITIAL_CONTRACT_FORM);

  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState<PolicyFormState>({
    contractId: '',
    policyType: 'cumplimiento',
    policyNumber: '',
    insurerName: '',
    insuredAmountCOP: 0,
    startDate: '',
    expiryDate: '',
    notes: '',
  });

  const [isAddendumModalOpen, setIsAddendumModalOpen] = useState(false);
  const [addendumForm, setAddendumForm] = useState<AddendumFormState>({
    contractId: '',
    code: '',
    title: '',
    type: 'valor',
    valueDeltaCOP: 0,
    newEndDate: '',
    notes: '',
  });

  const [logForm, setLogForm] = useState({
    opportunityId: '',
    type: 'adenda' as TenderAddendumLog['type'],
    code: '',
    date: new Date().toISOString().split('T')[0],
    title: '',
    summary: '',
    impactOnPriceOrDeadline: '',
  });

  useEffect(() => {
    const unsub = subscribeToContractsCloud((list) => setContracts(list));
    const unsubDd = subscribeGranularCollection<DueDiligenceRecord>(
      'compliance_due_diligence',
      (list) => setDueDiligenceRecords(list)
    );
    loadRupProfileFromCloud().then(setRupProfile).catch((err) => console.warn('[Contracts] Error cargando RUP:', err));
    loadTenderAddendumsFromCloud().then(setTenderLogs).catch((err) => console.warn('[Contracts] Error cargando adendas:', err));
    return () => {
      if (unsub) unsub();
      unsubDd();
    };
  }, []);

  const corporateEdmsDocsCount = useMemo(
    () => (documents || []).filter((d: any) => d.docScope === 'corporate_edms').length,
    [documents]
  );

  const consortiumTotalPct = useMemo(() => {
    if (!contractForm.isConsortium) return 100;
    const intecknoPct = Number(contractForm.intecknoParticipationPct) || 0;
    const othersPct = contractForm.extraMembers.reduce((acc, m) => acc + (Number(m.participationPct) || 0), 0);
    return Math.round((intecknoPct + othersPct) * 100) / 100;
  }, [contractForm.isConsortium, contractForm.intecknoParticipationPct, contractForm.extraMembers]);

  const contractComplianceGate = useMemo(() => {
    const cleanNit = (contractForm.clientNit || '').trim();
    const cleanName = (contractForm.clientName || '').trim().toLowerCase();
    const matchedPartner = partners.find(
      (p) => (cleanNit && p.taxId === cleanNit) || (cleanName && p.name.toLowerCase() === cleanName)
    );
    const matchedDd = dueDiligenceRecords.find(
      (r) =>
        (matchedPartner?.id && (r.entityId === matchedPartner.id || r.entityDocument === matchedPartner.id)) ||
        (cleanNit && (r.entityId === cleanNit || r.entityDocument === cleanNit)) ||
        (cleanName && r.entityName.toLowerCase() === cleanName)
    );
    const clientKey = matchedDd?.entityId || matchedPartner?.id || cleanNit;
    const clientGate = checkThirdPartyCompliance(clientKey, dueDiligenceRecords);
    if (!clientGate.allowed) {
      return {
        ...clientGate,
        targetKey: clientKey,
        targetName: contractForm.clientName || 'Cliente',
      };
    }

    if (contractForm.isConsortium) {
      for (const m of contractForm.extraMembers) {
        const mNit = m.nit.trim();
        const mName = m.partnerName.trim().toLowerCase();
        if (!mNit && !mName) continue;
        const matchedMemberDd = dueDiligenceRecords.find(
          (r) =>
            (mNit && (r.entityId === mNit || r.entityDocument === mNit)) ||
            (mName && r.entityName.toLowerCase() === mName)
        );
        const memberKey = matchedMemberDd?.entityId || mNit;
        const memberGate = checkThirdPartyCompliance(memberKey, dueDiligenceRecords);
        if (!memberGate.allowed) {
          return {
            ...memberGate,
            reason: `Socio consorciado (${m.partnerName || mNit}): ${memberGate.reason}`,
            targetKey: memberKey,
            targetName: m.partnerName || mNit,
          };
        }
      }
    }

    return { allowed: true, reason: undefined, targetKey: clientKey, targetName: contractForm.clientName };
  }, [
    contractForm.clientName,
    contractForm.clientNit,
    contractForm.isConsortium,
    contractForm.extraMembers,
    partners,
    dueDiligenceRecords,
  ]);

  const rupSummary = useMemo(() => computeRupResidualSummary(rupProfile, contracts), [rupProfile, contracts]);

  const allPolicies: PolicyRowWithAlert[] = useMemo(() => {
    return contracts.flatMap((c) =>
      (c.policies || []).map((pol) => ({
        ...pol,
        contractNumber: c.contractNumber,
        contractTitle: c.title,
        alert: evaluatePolicyAlert(pol),
      }))
    );
  }, [contracts]);

  const policiesRequiringAttention = useMemo(
    () => allPolicies.filter((p) => p.alert.alertTier !== 'ok'),
    [allPolicies]
  );

  const canApproveAddendum = AUTHORIZED_ADDENDUM_ROLES.includes(currentUser.role);

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractForm.contractNumber.trim() || !contractForm.title.trim() || !contractForm.clientName.trim()) {
      notify('warning', 'Campos Requeridos', 'Número de contrato, objeto y cliente son obligatorios.');
      return;
    }
    if (!contractComplianceGate.allowed) {
      notify(
        'urgent',
        'Bloqueo SAGRILAFT / PTEE',
        contractComplianceGate.reason || 'La contraparte requiere Debida Diligencia APROBADA y vigente.'
      );
      return;
    }
    if (contractForm.isConsortium && Math.abs(consortiumTotalPct - 100) >= 0.01) {
      notify('warning', 'Participación Consorcio Inválida', `La suma de porcentajes debe ser 100% (actual: ${consortiumTotalPct}%).`);
      return;
    }

    const linkedProj = projects.find((p) => p.id === contractForm.projectId);
    const members: ConsortiumMember[] = contractForm.isConsortium
      ? [
          {
            partnerName: INTECKNO_COMPANY_INFO.shortName,
            nit: INTECKNO_COMPANY_INFO.nit,
            participationPct: Number(contractForm.intecknoParticipationPct) || 0,
            role: contractForm.intecknoRole,
          },
          ...contractForm.extraMembers
            .filter((m) => m.partnerName.trim() || m.nit.trim())
            .map((m) => ({
              partnerName: m.partnerName.trim(),
              nit: m.nit.trim(),
              participationPct: Number(m.participationPct) || 0,
              role: m.role,
            })),
        ]
      : [];

    const newContract: Contract = {
      id: `CTR-${Date.now()}`,
      contractNumber: contractForm.contractNumber.trim(),
      title: contractForm.title.trim(),
      modality: contractForm.modality,
      clientName: contractForm.clientName.trim(),
      clientNit: contractForm.clientNit.trim(),
      projectId: linkedProj?.id,
      projectCode: linkedProj?.code,
      opportunityId: contractForm.opportunityId || undefined,
      currency: 'COP',
      contractValueCOP: Math.max(0, Number(contractForm.contractValueCOP) || 0),
      advancePercentage: Math.max(0, Number(contractForm.advancePercentage) || 0),
      retentionPercentage: Math.max(0, Number(contractForm.retentionPercentage) || 0),
      penaltyClausePct: Math.max(0, Number(contractForm.penaltyClausePct) || 0),
      startDate: contractForm.startDate || new Date().toISOString().split('T')[0],
      endDate: contractForm.endDate || new Date().toISOString().split('T')[0],
      status: 'borrador',
      isConsortium: contractForm.isConsortium,
      consortiumName: contractForm.isConsortium ? contractForm.consortiumName.trim() : undefined,
      consortiumNit: contractForm.isConsortium ? contractForm.consortiumNit.trim() : undefined,
      intecknoParticipationPct: contractForm.isConsortium
        ? Number(contractForm.intecknoParticipationPct) || 0
        : 100,
      consortiumMembers: members,
      policies: [],
      addendums: [],
      notes: contractForm.notes.trim(),
      createdAt: new Date().toISOString(),
    };

    const ok = await saveContractToCloud(newContract, currentUser.id);
    if (ok) {
      setContracts((prev) => [newContract, ...prev]);
      notify('success', 'Contrato en Borrador', `${newContract.contractNumber} creado en estado borrador.`);
      setIsContractModalOpen(false);
      setContractForm(INITIAL_CONTRACT_FORM);
    } else {
      notify('urgent', 'Error', 'No se pudo guardar el contrato en Cloud Firestore.');
    }
  };

  const handleTransitionContractStatus = async (contract: Contract, nextStatus: Contract['status']) => {
    if (nextStatus === 'activo') {
      if (!contract.policies || contract.policies.length === 0) {
        notify('warning', 'Pólizas Requeridas', 'Registra al menos una póliza vigente antes de activar el contrato.');
        return;
      }
      const gate = checkThirdPartyCompliance(contract.clientNit || contract.clientId || '', dueDiligenceRecords);
      if (!gate.allowed) {
        notify('urgent', 'Bloqueo SAGRILAFT / PTEE', gate.reason || 'Debida diligencia no aprobada.');
        return;
      }
    }
    const updated: Contract = {
      ...contract,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    const ok = await saveContractToCloud(updated, currentUser.id);
    if (ok) {
      setContracts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      notify('success', 'Estado Actualizado', `Contrato ${contract.contractNumber} pasó a estado "${nextStatus}".`);
    }
  };

  const handleCreatePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetContract = contracts.find((c) => c.id === policyForm.contractId);
    if (!targetContract || !policyForm.policyNumber.trim() || !policyForm.expiryDate) {
      notify('warning', 'Datos Incompletos', 'Selecciona contrato, número de póliza y fecha de vencimiento.');
      return;
    }

    const newPolicy: ContractPolicy = {
      id: `POL-${Date.now()}`,
      contractId: targetContract.id,
      projectId: targetContract.projectId,
      policyType: policyForm.policyType,
      policyNumber: policyForm.policyNumber.trim(),
      insurerName: policyForm.insurerName.trim() || 'Aseguradora',
      insuredAmountCOP: Math.max(0, Number(policyForm.insuredAmountCOP) || 0),
      startDate: policyForm.startDate || targetContract.startDate,
      expiryDate: policyForm.expiryDate,
      status: 'vigente',
      notes: policyForm.notes.trim(),
    };

    const updatedContract: Contract = {
      ...targetContract,
      policies: [newPolicy, ...(targetContract.policies || [])],
      updatedAt: new Date().toISOString(),
    };

    const ok = await saveContractToCloud(updatedContract, currentUser.id);
    if (ok) {
      setContracts((prev) => prev.map((c) => (c.id === updatedContract.id ? updatedContract : c)));
      notify('success', 'Póliza Registrada', `${POLICY_TYPE_LABELS[newPolicy.policyType]} (${newPolicy.policyNumber}) vinculada.`);
      setIsPolicyModalOpen(false);
      setPolicyForm({
        contractId: '',
        policyType: 'cumplimiento',
        policyNumber: '',
        insurerName: '',
        insuredAmountCOP: 0,
        startDate: '',
        expiryDate: '',
        notes: '',
      });
    }
  };

  const handleSchedulePolicyInCalendar = (pol: PolicyRowWithAlert) => {
    createCalendarEvent({
      title: `Vencimiento Póliza ${pol.policyNumber} (${pol.contractNumber})`,
      description: `${POLICY_TYPE_LABELS[pol.policyType]} — Aseguradora: ${pol.insurerName}. Valor asegurado: ${formatCOP(pol.insuredAmountCOP)}.`,
      date: pol.expiryDate,
      time: '08:00',
      startTime: '08:00',
      endTime: '09:00',
      location: 'Gestión Contractual / Pólizas',
      attendees: [currentUser.id],
      type: 'entrega_hito',
    });
    notify('success', 'Agendado en Calendario', `Alerta de vencimiento para ${pol.policyNumber} creada el ${pol.expiryDate}.`);
  };

  const handleApproveAddendum = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canApproveAddendum) {
      notify('urgent', 'SoD Denegado', 'Tu rol no está autorizado para aprobar Otrosíes contractuales.');
      return;
    }
    const targetContract = contracts.find((c) => c.id === addendumForm.contractId);
    if (!targetContract || !addendumForm.code.trim() || !addendumForm.title.trim()) {
      notify('warning', 'Campos Requeridos', 'Contrato, código y título del Otrosí son obligatorios.');
      return;
    }

    const newAddendum: ContractAddendum = {
      id: `OTR-${Date.now()}`,
      contractId: targetContract.id,
      code: addendumForm.code.trim(),
      title: addendumForm.title.trim(),
      type: addendumForm.type,
      valueDeltaCOP: Number(addendumForm.valueDeltaCOP) || 0,
      newEndDate: addendumForm.newEndDate || undefined,
      approvedAt: new Date().toISOString().split('T')[0],
      approvedBy: currentUser.name,
      notes: addendumForm.notes.trim(),
    };

    const { updatedContract, affectedPoliciesCount } = applyContractAddendumWithPolicyAlert({
      contract: targetContract,
      addendum: newAddendum,
    });

    const ok = await saveContractToCloud(updatedContract, currentUser.id);
    if (ok) {
      setContracts((prev) => prev.map((c) => (c.id === updatedContract.id ? updatedContract : c)));
      if (updatedContract.projectId) {
        updateProject(updatedContract.projectId, {
          contractAmount: updatedContract.contractValueCOP,
          contractPrice: updatedContract.contractValueCOP,
          endDate: updatedContract.endDate,
        });
      }
      notify(
        affectedPoliciesCount > 0 ? 'warning' : 'success',
        'Otrosí Aprobado',
        affectedPoliciesCount > 0
          ? `${newAddendum.code} aplicado. Se activó alerta REQUIERE AMPLIACIÓN en ${affectedPoliciesCount} póliza(s).`
          : `${newAddendum.code} aplicado al contrato ${targetContract.contractNumber}.`
      );
      setIsAddendumModalOpen(false);
      setAddendumForm({
        contractId: '',
        code: '',
        title: '',
        type: 'valor',
        valueDeltaCOP: 0,
        newEndDate: '',
        notes: '',
      });
    }
  };

  const handleSaveRup = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await saveRupProfileToCloud(rupProfile, currentUser.id, currentUser.name);
    if (ok) notify('success', 'Cupo RUP Guardado', `Capacidad K Máxima: ${formatCOP(rupProfile.kMaxContractingCOP)}`);
    else notify('urgent', 'Error', 'No se pudo guardar el perfil RUP.');
  };

  const handleAddTenderLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.opportunityId || !logForm.code.trim() || !logForm.title.trim()) {
      notify('warning', 'Campos Requeridos', 'Selecciona oportunidad, código y título.');
      return;
    }
    const nextItem: TenderAddendumLog = {
      id: `TAD-${Date.now()}`,
      opportunityId: logForm.opportunityId,
      type: logForm.type,
      code: logForm.code.trim(),
      date: logForm.date,
      title: logForm.title.trim(),
      summary: logForm.summary.trim(),
      impactOnPriceOrDeadline: logForm.impactOnPriceOrDeadline.trim(),
      createdBy: currentUser.name,
    };
    const nextList = [nextItem, ...tenderLogs];
    setTenderLogs(nextList);
    await saveTenderAddendumsToCloud(nextList, currentUser.id);
    notify('success', 'Adenda / Q&A Registrada', `${nextItem.code} guardada en bitácora.`);
    setLogForm({
      opportunityId: '',
      type: 'adenda',
      code: '',
      date: new Date().toISOString().split('T')[0],
      title: '',
      summary: '',
      impactOnPriceOrDeadline: '',
    });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Contratos Activos</div>
          <div className="text-2xl font-extrabold text-[#0B1E38] mt-1">
            {contracts.filter((c) => c.status === 'activo').length}
          </div>
          <div className="text-[11px] text-[#00668F] font-semibold mt-0.5">
            {formatCOP(contracts.filter((c) => c.status === 'activo').reduce((s, c) => s + (c.contractValueCOP || 0), 0))}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Pólizas con Alerta</div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">{policiesRequiringAttention.length}</div>
          <div className="text-[11px] text-slate-600 mt-0.5">Vencimientos 60/30/15d o ampliación</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Cupo RUP Comprometido</div>
          <div className="text-lg font-extrabold text-[#0B1E38] mt-1">{formatCOP(rupSummary.committedCOP)}</div>
          <div className="text-[11px] text-slate-600 mt-0.5">Ponderado por % en Consorcios</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">K Residual RUP</div>
          <div className="text-lg font-extrabold text-emerald-700 mt-1">{formatCOP(rupSummary.kResidualCOP)}</div>
          <div className="text-[11px] text-slate-600 mt-0.5">Capacidad libre de contratación</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'contratos' as SubTab, label: `Contratos (${contracts.length})`, icon: FileText },
            { id: 'polizas' as SubTab, label: `Pólizas & Alertas (${allPolicies.length})`, icon: ShieldCheck },
            { id: 'otrosies' as SubTab, label: 'Otrosíes / Cambios', icon: GitBranch },
            { id: 'rup_adendas' as SubTab, label: 'Cupo RUP & Adendas Q&A', icon: Scale },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  subTab === t.id ? 'bg-[#0B1E38] text-white' : 'text-[#0B1E38] hover:bg-[#EBF2FA]'
                }`}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() =>
              navigateWithContext('documentos', 'open_edms', {
                docScope: 'corporate_edms',
                source: 'contracts_rup',
              })
            }
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1E38] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen size={13} />
            <span>Custodia EDMS ({corporateEdmsDocsCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPolicyModalOpen(true)}
            className="px-3 py-2 rounded-xl bg-[#EBF2FA] hover:bg-sky-100 text-[#0B1E38] text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus size={13} />
            <span>Nueva Póliza</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddendumModalOpen(true)}
            className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <GitBranch size={13} />
            <span>Nuevo Otrosí</span>
          </button>
          <button
            type="button"
            onClick={() => setIsContractModalOpen(true)}
            className="px-4 py-2 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Nuevo Contrato</span>
          </button>
        </div>
      </div>

      {subTab === 'contratos' && (
        <ContractsListTab
          contracts={contracts}
          currentUserRole={currentUser.role}
          onOpenComments={setSelectedContractForComments}
          onTransitionStatus={handleTransitionContractStatus}
          navigateWithContext={navigateWithContext}
        />
      )}

      {subTab === 'polizas' && (
        <PoliciesMonitorTab
          allPolicies={allPolicies}
          onSchedulePolicyInCalendar={handleSchedulePolicyInCalendar}
        />
      )}

      {subTab === 'otrosies' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-extrabold text-[#0B1E38]">
            Historial de Otrosíes y Órdenes de Cambio Contractuales
          </h3>
          {contracts.every((c) => (c.addendums || []).length === 0) ? (
            <p className="text-xs text-slate-600 py-6 text-center">
              Sin otrosíes registrados. Al aprobar un Otrosí de valor o plazo, el sistema marca automáticamente las pólizas vigentes como <strong>Requiere Ampliación</strong> y actualiza el proyecto vinculado.
            </p>
          ) : (
            <div className="space-y-2">
              {contracts.flatMap((c) =>
                (c.addendums || []).map((ad) => (
                  <div key={ad.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-[#0B1E38]">
                        <span className="font-mono text-[#00668F]">{c.contractNumber}</span> • {ad.code} — {ad.title}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Aprobado el {ad.approvedAt} por {ad.approvedBy} {ad.newEndDate ? `• Nueva fecha fin: ${ad.newEndDate}` : ''}
                      </div>
                    </div>
                    <div className="text-xs font-extrabold text-emerald-700">
                      {ad.valueDeltaCOP >= 0 ? `+${formatCOP(ad.valueDeltaCOP)}` : formatCOP(ad.valueDeltaCOP)}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {subTab === 'rup_adendas' && (
        <RupAndConsortiumTab
          rupProfile={rupProfile}
          setRupProfile={setRupProfile}
          rupSummary={rupSummary}
          onSaveRup={handleSaveRup}
          opportunities={opportunities}
          logForm={logForm}
          setLogForm={setLogForm}
          tenderLogs={tenderLogs}
          onAddTenderLog={handleAddTenderLog}
        />
      )}

      <ContractModals
        contracts={contracts}
        projects={projects}
        isContractModalOpen={isContractModalOpen}
        setIsContractModalOpen={setIsContractModalOpen}
        contractForm={contractForm}
        setContractForm={setContractForm}
        contractComplianceGate={contractComplianceGate}
        consortiumTotalPct={consortiumTotalPct}
        onCreateContract={handleCreateContract}
        isPolicyModalOpen={isPolicyModalOpen}
        setIsPolicyModalOpen={setIsPolicyModalOpen}
        policyForm={policyForm}
        setPolicyForm={setPolicyForm}
        onCreatePolicy={handleCreatePolicy}
        isAddendumModalOpen={isAddendumModalOpen}
        setIsAddendumModalOpen={setIsAddendumModalOpen}
        addendumForm={addendumForm}
        setAddendumForm={setAddendumForm}
        canApproveAddendum={canApproveAddendum}
        onApproveAddendum={handleApproveAddendum}
        navigateWithContext={navigateWithContext}
      />

      {selectedContractForComments && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#0B1E38] text-white shrink-0">
              <div>
                <h3 className="text-sm font-bold">
                  Bitácora del Contrato {selectedContractForComments.contractNumber}
                </h3>
                <p className="text-[11px] text-sky-200 truncate">{selectedContractForComments.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedContractForComments(null)}
                className="text-white/80 hover:text-white font-bold px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <EntityCommentsPanel
                entityType="contract"
                entityId={selectedContractForComments.id}
                title={`Comentarios del Contrato ${selectedContractForComments.contractNumber}`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
