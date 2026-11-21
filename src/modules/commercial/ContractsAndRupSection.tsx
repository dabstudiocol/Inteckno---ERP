import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  ShieldAlert,
  ShieldCheck,
  Plus,
  Calendar,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  GitBranch,
  Scale,
  ArrowUpRight,
  MessageSquarePlus,
  Save,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { formatCOP } from '../../core/services/trmService';
import {
  CONTRACT_MODALITY_LABELS,
  POLICY_TYPE_LABELS,
  DEFAULT_RUP_PROFILE,
  subscribeToContractsCloud,
  saveContractToCloud,
  deleteContractFromCloud,
  loadRupProfileFromCloud,
  saveRupProfileToCloud,
  loadTenderAddendumsFromCloud,
  saveTenderAddendumsToCloud,
  evaluatePolicyAlert,
  applyContractAddendumWithPolicyAlert,
  computeRupResidualSummary,
} from '../../core/services/contractService';
import {
  Contract,
  ContractAddendum,
  ContractModality,
  ContractPolicy,
  ContractPolicyType,
  RupProfile,
  TenderAddendumLog,
} from '../../types';

type SubTab = 'contratos' | 'polizas' | 'otrosies' | 'rup_adendas';

export const ContractsAndRupSection: React.FC = () => {
  const {
    currentUser,
    projects,
    opportunities,
    partners,
    createCalendarEvent,
    navigateWithContext,
    notify,
  } = useErp();

  const [subTab, setSubTab] = useState<SubTab>('contratos');
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [rupProfile, setRupProfile] = useState<RupProfile>(DEFAULT_RUP_PROFILE);
  const [tenderLogs, setTenderLogs] = useState<TenderAddendumLog[]>([]);

  // Modal Contrato
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [contractForm, setContractForm] = useState({
    contractNumber: '',
    title: '',
    modality: 'global' as ContractModality,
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
    intecknoParticipationPct: 100,
    partnerConsortiumName: '',
    partnerConsortiumNit: '',
    notes: '',
  });
  const [contractToDelete, setContractToDelete] = useState<Contract | null>(null);

  // Modal Póliza
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    contractId: '',
    policyType: 'cumplimiento' as ContractPolicyType,
    policyNumber: '',
    insurerName: '',
    insuredAmountCOP: 0,
    startDate: '',
    expiryDate: '',
    notes: '',
  });

  // Modal Otrosí
  const [isAddendumModalOpen, setIsAddendumModalOpen] = useState(false);
  const [addendumForm, setAddendumForm] = useState({
    contractId: '',
    code: '',
    title: '',
    type: 'valor' as ContractAddendum['type'],
    valueDeltaCOP: 0,
    newEndDate: '',
    notes: '',
  });

  // Bitácora Adendas / Q&A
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
    const unsub = subscribeToContractsCloud((list) => {
      setContracts(list);
    });
    loadRupProfileFromCloud().then(setRupProfile).catch(() => {});
    loadTenderAddendumsFromCloud().then(setTenderLogs).catch(() => {});
    return () => {
      if (unsub) unsub();
    };
  }, []);

  const rupSummary = useMemo(
    () => computeRupResidualSummary(rupProfile, contracts),
    [rupProfile, contracts]
  );

  const allPolicies = useMemo(() => {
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

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractForm.contractNumber.trim() || !contractForm.title.trim() || !contractForm.clientName.trim()) {
      notify('warning', 'Campos Requeridos', 'Número de contrato, objeto y cliente son obligatorios.');
      return;
    }

    const linkedProj = projects.find((p) => p.id === contractForm.projectId);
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
      status: 'activo',
      isConsortium: contractForm.isConsortium,
      consortiumName: contractForm.isConsortium ? contractForm.consortiumName.trim() : undefined,
      intecknoParticipationPct: contractForm.isConsortium
        ? Math.min(100, Math.max(1, Number(contractForm.intecknoParticipationPct) || 100))
        : 100,
      consortiumMembers: contractForm.isConsortium && contractForm.partnerConsortiumName.trim()
        ? [
            {
              partnerName: 'INTECKNO S.A.S.',
              nit: '900543210-7',
              participationPct: Math.min(100, Math.max(1, Number(contractForm.intecknoParticipationPct) || 100)),
              role: 'lider',
            },
            {
              partnerName: contractForm.partnerConsortiumName.trim(),
              nit: contractForm.partnerConsortiumNit.trim(),
              participationPct: Math.max(0, 100 - (Number(contractForm.intecknoParticipationPct) || 100)),
              role: 'miembro',
            },
          ]
        : [],
      policies: [],
      addendums: [],
      notes: contractForm.notes.trim(),
      createdAt: new Date().toISOString(),
    };

    const ok = await saveContractToCloud(newContract, currentUser.id);
    if (ok) {
      setContracts((prev) => [newContract, ...prev]);
      notify('success', 'Contrato Creado', `${newContract.contractNumber} registrado en Firestore.`);
      setIsContractModalOpen(false);
      setContractForm({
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
        intecknoParticipationPct: 100,
        partnerConsortiumName: '',
        partnerConsortiumNit: '',
        notes: '',
      });
    } else {
      notify('urgent', 'Error', 'No se pudo guardar el contrato en Cloud Firestore.');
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

  const handleSchedulePolicyInCalendar = (pol: ContractPolicy & { contractNumber: string }) => {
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
      notify(
        affectedPoliciesCount > 0 ? 'warning' : 'success',
        'Otrosí Aprobado',
        affectedPoliciesCount > 0
          ? `${newAddendum.code} aplicado. Se activó alerta REQUIERE AMPLIACIÓN en ${affectedPoliciesCount} póliza(s) vigente(s).`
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
    if (ok) {
      notify('success', 'Cupo RUP Guardado', `Capacidad K Máxima: ${formatCOP(rupProfile.kMaxContractingCOP)}`);
    } else {
      notify('urgent', 'Error', 'No se pudo guardar el perfil RUP.');
    }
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
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* KPIs Reales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Contratos Activos</div>
          <div className="text-xl font-black text-[#0B1E38] mt-1">
            {contracts.filter((c) => c.status === 'activo').length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Pólizas con Alerta</div>
          <div className="text-xl font-black text-amber-700 mt-1">
            {policiesRequiringAttention.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">K Comprometido RUP</div>
          <div className="text-base font-black text-[#00668F] mt-1">
            {formatCOP(rupSummary.committedCOP)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase">K Residual Disponible</div>
          <div className="text-base font-black text-emerald-700 mt-1">
            {formatCOP(rupSummary.kResidualCOP)}
          </div>
        </div>
      </div>

      {/* Sub-pestañas */}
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

        <div className="flex items-center gap-2">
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

      {/* TAB 1: CONTRATOS */}
      {subTab === 'contratos' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          {contracts.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-600">
              No hay contratos formales registrados aún. Crea el primer contrato con su modalidad, anticipos, retegarantías o consorcio.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-xs">
                <colgroup>
                  <col className="w-[15%]" />
                  <col className="w-[24%]" />
                  <col className="w-[18%]" />
                  <col className="w-[16%]" />
                  <col className="w-[15%]" />
                  <col className="w-[12%]" />
                </colgroup>
                <thead>
                  <tr className="bg-[#0B1E38] text-white">
                    <th className="py-2.5 px-3 text-left font-bold">Contrato</th>
                    <th className="py-2.5 px-3 text-left font-bold">Objeto & Cliente</th>
                    <th className="py-2.5 px-3 text-left font-bold">Modalidad & Consorcio</th>
                    <th className="py-2.5 px-3 text-right font-bold">Valor Actual</th>
                    <th className="py-2.5 px-3 text-left font-bold">Vigencia</th>
                    <th className="py-2.5 px-3 text-right font-bold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {contracts.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-[#00668F]">{c.contractNumber}</div>
                        {c.projectCode && (
                          <button
                            type="button"
                            onClick={() => navigateWithContext('proyectos', 'select', { projectId: c.projectId })}
                            className="text-[10px] font-bold text-emerald-700 hover:underline flex items-center gap-0.5 mt-0.5 cursor-pointer"
                          >
                            <span>{c.projectCode}</span>
                            <ArrowUpRight size={10} />
                          </button>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#0B1E38] truncate">{c.title}</div>
                        <div className="text-[11px] text-slate-600">{c.clientName}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-[#0B1E38]">{CONTRACT_MODALITY_LABELS[c.modality]}</div>
                        {c.isConsortium && (
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-[#00668F] border border-sky-200">
                            Consorcio {c.intecknoParticipationPct}%
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="font-extrabold text-[#0B1E38]">{formatCOP(c.contractValueCOP)}</div>
                        <div className="text-[10px] text-slate-500">
                          Ant: {c.advancePercentage}% • Ret: {c.retentionPercentage}%
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-700">
                        <div>Inicio: {c.startDate}</div>
                        <div>Fin: {c.endDate}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setContractToDelete(c)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Eliminar contrato"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PÓLIZAS & ALERTAS 60/30/15d */}
      {subTab === 'polizas' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          {allPolicies.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-600">
              No hay pólizas ni garantías registradas. Haz clic en <strong>+ Nueva Póliza</strong> para vincular amparos contractuales.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full table-fixed text-xs">
                <colgroup>
                  <col className="w-[15%]" />
                  <col className="w-[25%]" />
                  <col className="w-[18%]" />
                  <col className="w-[15%]" />
                  <col className="w-[15%]" />
                  <col className="w-[12%]" />
                </colgroup>
                <thead>
                  <tr className="bg-[#0B1E38] text-white">
                    <th className="py-2.5 px-3 text-left font-bold">Póliza / Contrato</th>
                    <th className="py-2.5 px-3 text-left font-bold">Amparo & Aseguradora</th>
                    <th className="py-2.5 px-3 text-right font-bold">Valor Asegurado</th>
                    <th className="py-2.5 px-3 text-left font-bold">Vencimiento</th>
                    <th className="py-2.5 px-3 text-left font-bold">Estado / Alerta</th>
                    <th className="py-2.5 px-3 text-right font-bold">Calendario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allPolicies.map((pol) => (
                    <tr key={pol.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-[#00668F]">{pol.policyNumber}</div>
                        <div className="text-[11px] text-slate-600">{pol.contractNumber}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#0B1E38]">{POLICY_TYPE_LABELS[pol.policyType]}</div>
                        <div className="text-[11px] text-slate-500">{pol.insurerName}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-bold text-[#0B1E38]">
                        {formatCOP(pol.insuredAmountCOP)}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-700">
                        <div>{pol.expiryDate}</div>
                        <div className="text-slate-500">({pol.alert.daysRemaining} días)</div>
                      </td>
                      <td className="py-2.5 px-3">
                        {pol.alert.alertTier === 'requiere_ampliacion' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                            <ShieldAlert size={11} /> REQUIERE AMPLIACIÓN
                          </span>
                        ) : pol.alert.alertTier === 'vencida' || pol.alert.alertTier === 'critica_15d' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                            <AlertTriangle size={11} /> {pol.alert.alertTier === 'vencida' ? 'Vencida' : 'Alerta <=15d'}
                          </span>
                        ) : pol.alert.alertTier === 'media_30d' || pol.alert.alertTier === 'temprana_60d' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <AlertTriangle size={11} /> {pol.alert.alertTier === 'media_30d' ? 'Alerta <=30d' : 'Alerta <=60d'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 size={11} /> Vigente
                          </span>
                        )}
                        {pol.requiresExpansionReason && (
                          <div className="text-[10px] text-rose-700 mt-0.5">{pol.requiresExpansionReason}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSchedulePolicyInCalendar(pol)}
                          className="px-2.5 py-1 rounded-lg bg-[#EBF2FA] hover:bg-sky-100 text-[#0B1E38] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Calendar size={12} />
                          <span>Agendar</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OTROSÍES */}
      {subTab === 'otrosies' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h3 className="text-sm font-extrabold text-[#0B1E38]">
            Historial de Otrosíes y Órdenes de Cambio Contractuales
          </h3>
          {contracts.every((c) => (c.addendums || []).length === 0) ? (
            <p className="text-xs text-slate-600 py-6 text-center">
              Sin otrosíes registrados. Al aprobar un Otrosí de valor o plazo, el sistema marca automáticamente las pólizas vigentes como <strong>Requiere Ampliación</strong>.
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

      {/* TAB 4: CUPO RUP & BITÁCORA ADENDAS Q&A */}
      {subTab === 'rup_adendas' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleSaveRup} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
              <Building2 size={16} className="text-[#00668F]" />
              <span>Control de Cupo RUP / K Residual de Contratación</span>
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Número RUP</label>
                <input
                  type="text"
                  value={rupProfile.rupNumber}
                  onChange={(e) => setRupProfile({ ...rupProfile, rupNumber: e.target.value })}
                  placeholder="Ej. RUP-004512"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Fecha Renovación RUP</label>
                <input
                  type="date"
                  value={rupProfile.rupRenewalDate}
                  onChange={(e) => setRupProfile({ ...rupProfile, rupRenewalDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0B1E38] mb-1">Capacidad Máxima de Contratación K (COP)</label>
              <input
                type="number"
                min={0}
                value={rupProfile.kMaxContractingCOP || ''}
                placeholder="0"
                onChange={(e) => setRupProfile({ ...rupProfile, kMaxContractingCOP: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
              />
              <div className="text-[11px] font-semibold text-[#00668F] text-right mt-1">
                {formatCOP(rupProfile.kMaxContractingCOP || 0)}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">Contratos Activos (ponderado % Consorcio):</span>
                <strong className="text-[#0B1E38]">{formatCOP(rupSummary.committedCOP)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">K Residual Disponible:</span>
                <strong className="text-emerald-700">{formatCOP(rupSummary.kResidualCOP)}</strong>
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

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <h3 className="text-sm font-extrabold text-[#0B1E38] flex items-center gap-2">
              <MessageSquarePlus size={16} className="text-[#00668F]" />
              <span>Bitácora de Adendas y Q&A en Licitaciones</span>
            </h3>
            <form onSubmit={handleAddTenderLog} className="space-y-3">
              <CreatableSelect
                label="Oportunidad / Licitación"
                value={logForm.opportunityId}
                onChange={(v) => setLogForm({ ...logForm, opportunityId: v })}
                options={opportunities.map((o) => ({ id: o.id, name: `${o.code} — ${o.title}` }))}
                placeholder="Seleccionar oportunidad..."
                isClearable={true}
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={logForm.type}
                  onChange={(e) => setLogForm({ ...logForm, type: e.target.value as any })}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-[#0B1E38]"
                >
                  <option value="adenda">Adenda Oficial</option>
                  <option value="qa_aclaracion">Q&A / Aclaración Pliego</option>
                </select>
                <input
                  type="text"
                  value={logForm.code}
                  onChange={(e) => setLogForm({ ...logForm, code: e.target.value })}
                  placeholder="Ej. ADENDA-01 / QA-04"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                  required
                />
              </div>
              <input
                type="text"
                value={logForm.title}
                onChange={(e) => setLogForm({ ...logForm, title: e.target.value })}
                placeholder="Asunto o pregunta clave"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                required
              />
              <input
                type="text"
                value={logForm.impactOnPriceOrDeadline}
                onChange={(e) => setLogForm({ ...logForm, impactOnPriceOrDeadline: e.target.value })}
                placeholder="Impacto en precio o fecha de cierre (opcional)"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-[#0B1E38] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Registrar en Bitácora
              </button>
            </form>
            <div className="max-h-44 overflow-y-auto space-y-2 pt-2 border-t border-slate-100">
              {tenderLogs.map((l) => (
                <div key={l.id} className="p-2.5 rounded-xl bg-slate-50 text-xs">
                  <div className="font-bold text-[#0B1E38]">{l.code} • {l.title}</div>
                  <div className="text-[11px] text-slate-600">{l.date} • {l.impactOnPriceOrDeadline || 'Sin impacto registrado'}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL NUEVO CONTRATO */}
      {isContractModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={handleCreateContract} className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-extrabold text-[#0B1E38]">Registrar Contrato Formal</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Número de Contrato</label>
                <input
                  type="text"
                  value={contractForm.contractNumber}
                  onChange={(e) => setContractForm({ ...contractForm, contractNumber: e.target.value })}
                  placeholder="Ej. CTO-2026-014"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Modalidad Contractual</label>
                <select
                  value={contractForm.modality}
                  onChange={(e) => setContractForm({ ...contractForm, modality: e.target.value as ContractModality })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-[#0B1E38]"
                >
                  {Object.entries(CONTRACT_MODALITY_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Objeto del Contrato</label>
                <input
                  type="text"
                  value={contractForm.title}
                  onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })}
                  placeholder="Descripción oficial del alcance contractual"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Cliente / Contratante</label>
                <input
                  type="text"
                  value={contractForm.clientName}
                  onChange={(e) => setContractForm({ ...contractForm, clientName: e.target.value })}
                  placeholder="Nombre entidad o empresa"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  required
                />
              </div>
              <CreatableSelect
                label="Proyecto Vinculado (Opcional)"
                value={contractForm.projectId}
                onChange={(val) => {
                  const p = projects.find((x) => x.id === val);
                  setContractForm({
                    ...contractForm,
                    projectId: val,
                    clientName: p?.clientName || contractForm.clientName,
                    clientNit: p?.clientNit || contractForm.clientNit,
                  });
                }}
                options={projects.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}` }))}
                placeholder="Seleccionar proyecto..."
                isClearable={true}
              />
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Valor Contractual (COP)</label>
                <input
                  type="number"
                  min={0}
                  value={contractForm.contractValueCOP || ''}
                  placeholder="0"
                  onChange={(e) => setContractForm({ ...contractForm, contractValueCOP: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-right text-[#0B1E38]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">% Anticipo</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={contractForm.advancePercentage || ''}
                    placeholder="0"
                    onChange={(e) => setContractForm({ ...contractForm, advancePercentage: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-right text-[#0B1E38]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E38] mb-1">% Retegarantía</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={contractForm.retentionPercentage || ''}
                    placeholder="0"
                    onChange={(e) => setContractForm({ ...contractForm, retentionPercentage: Number(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-right text-[#0B1E38]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Fecha Inicio</label>
                <input
                  type="date"
                  value={contractForm.startDate}
                  onChange={(e) => setContractForm({ ...contractForm, startDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E38] mb-1">Fecha Terminación</label>
                <input
                  type="date"
                  value={contractForm.endDate}
                  onChange={(e) => setContractForm({ ...contractForm, endDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <label className="flex items-center gap-2 text-xs font-bold text-[#0B1E38] cursor-pointer">
                <input
                  type="checkbox"
                  checked={contractForm.isConsortium}
                  onChange={(e) => setContractForm({ ...contractForm, isConsortium: e.target.checked })}
                />
                <span>Ejecutado en Consorcio o Unión Temporal</span>
              </label>
              {contractForm.isConsortium && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={contractForm.consortiumName}
                    onChange={(e) => setContractForm({ ...contractForm, consortiumName: e.target.value })}
                    placeholder="Nombre Consorcio / UT"
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg text-[#0B1E38]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={contractForm.intecknoParticipationPct || ''}
                    placeholder="% Inteckno"
                    onChange={(e) => setContractForm({ ...contractForm, intecknoParticipationPct: Number(e.target.value) || 0 })}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg text-right text-[#0B1E38]"
                  />
                  <input
                    type="text"
                    value={contractForm.partnerConsortiumName}
                    onChange={(e) => setContractForm({ ...contractForm, partnerConsortiumName: e.target.value })}
                    placeholder="Socio Consorciado"
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg text-[#0B1E38]"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsContractModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-[#0B1E38] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#00668F] text-white text-xs font-bold cursor-pointer"
              >
                Guardar Contrato
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL NUEVA PÓLIZA */}
      {isPolicyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form onSubmit={handleCreatePolicy} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-extrabold text-[#0B1E38]">Registrar Póliza / Garantía</h3>
            <CreatableSelect
              label="Contrato"
              value={policyForm.contractId}
              onChange={(v) => setPolicyForm({ ...policyForm, contractId: v })}
              options={contracts.map((c) => ({ id: c.id, name: `${c.contractNumber} — ${c.title}` }))}
              placeholder="Seleccionar contrato..."
              isClearable={true}
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={policyForm.policyType}
                onChange={(e) => setPolicyForm({ ...policyForm, policyType: e.target.value as ContractPolicyType })}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-[#0B1E38]"
              >
                {Object.entries(POLICY_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>{lbl}</option>
                ))}
              </select>
              <input
                type="text"
                value={policyForm.policyNumber}
                onChange={(e) => setPolicyForm({ ...policyForm, policyNumber: e.target.value })}
                placeholder="N° Póliza"
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                required
              />
              <input
                type="text"
                value={policyForm.insurerName}
                onChange={(e) => setPolicyForm({ ...policyForm, insurerName: e.target.value })}
                placeholder="Aseguradora"
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
              />
              <input
                type="number"
                min={0}
                value={policyForm.insuredAmountCOP || ''}
                placeholder="Valor Asegurado COP"
                onChange={(e) => setPolicyForm({ ...policyForm, insuredAmountCOP: Math.max(0, Number(e.target.value) || 0) })}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl text-right font-bold text-[#0B1E38]"
              />
              <div>
                <label className="block text-[11px] font-bold text-[#0B1E38] mb-1">Inicio Vigencia</label>
                <input
                  type="date"
                  value={policyForm.startDate}
                  onChange={(e) => setPolicyForm({ ...policyForm, startDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0B1E38] mb-1">Vencimiento</label>
                <input
                  type="date"
                  value={policyForm.expiryDate}
                  onChange={(e) => setPolicyForm({ ...policyForm, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPolicyModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-[#0B1E38] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#00668F] text-white text-xs font-bold cursor-pointer"
              >
                Guardar Póliza
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL NUEVO OTROSÍ */}
      {isAddendumModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form onSubmit={handleApproveAddendum} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-extrabold text-[#0B1E38]">Aprobar Otrosí / Orden de Cambio</h3>
            <CreatableSelect
              label="Contrato"
              value={addendumForm.contractId}
              onChange={(v) => setAddendumForm({ ...addendumForm, contractId: v })}
              options={contracts.map((c) => ({ id: c.id, name: `${c.contractNumber} — ${c.title}` }))}
              placeholder="Seleccionar contrato..."
              isClearable={true}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={addendumForm.code}
                onChange={(e) => setAddendumForm({ ...addendumForm, code: e.target.value })}
                placeholder="Código (Ej. OTROSI-01)"
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-mono text-[#0B1E38]"
                required
              />
              <select
                value={addendumForm.type}
                onChange={(e) => setAddendumForm({ ...addendumForm, type: e.target.value as any })}
                className="px-3 py-2 text-xs border border-slate-300 rounded-xl font-bold text-[#0B1E38]"
              >
                <option value="valor">Adición en Valor</option>
                <option value="plazo">Prórroga en Plazo</option>
                <option value="ambos">Valor y Plazo</option>
                <option value="alcance">Cambio de Alcance</option>
              </select>
            </div>
            <input
              type="text"
              value={addendumForm.title}
              onChange={(e) => setAddendumForm({ ...addendumForm, title: e.target.value })}
              placeholder="Título / Motivo del Otrosí"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
              required
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#0B1E38] mb-1">Adición / Delta Valor (COP)</label>
                <input
                  type="number"
                  value={addendumForm.valueDeltaCOP || ''}
                  placeholder="0"
                  onChange={(e) => setAddendumForm({ ...addendumForm, valueDeltaCOP: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-right font-bold text-[#0B1E38]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#0B1E38] mb-1">Nueva Fecha Terminación</label>
                <input
                  type="date"
                  value={addendumForm.newEndDate}
                  onChange={(e) => setAddendumForm({ ...addendumForm, newEndDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl text-[#0B1E38]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddendumModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-xs font-bold text-[#0B1E38] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#00668F] text-white text-xs font-bold cursor-pointer"
              >
                Aprobar Otrosí
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(contractToDelete)}
        title="Eliminar Contrato Formal"
        message={contractToDelete ? `¿Eliminar el contrato ${contractToDelete.contractNumber}?` : ''}
        requireConfirmWord={true}
        confirmWord="BORRAR"
        onCancel={() => setContractToDelete(null)}
        onConfirm={async () => {
          if (contractToDelete) {
            await deleteContractFromCloud(contractToDelete.id);
            setContracts((prev) => prev.filter((c) => c.id !== contractToDelete.id));
            setContractToDelete(null);
          }
        }}
      />
    </div>
  );
};
