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
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { subscribeComplianceDueDiligenceShared } from '../../core/storage/slices/cloudGranularSync';
import { checkThirdPartyCompliance } from '../../core/services/complianceGateService';
import { INTECKNO_COMPANY_INFO } from '../../core/config/intecknoCompanyInfo';
import type { DueDiligenceRecord } from '../../types/compliance';
import { formatCOP } from '../../core/services/trmService';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import {
  POLICY_TYPE_LABELS,
  DEFAULT_RUP_PROFILE,
  subscribeToContractsCloud,
  saveContractToCloud,
  deleteContractFromCloud,
  subscribeToPoliciesCloud,
  savePolicyToCloud,
  deletePolicyFromCloud,
  subscribeToAddendumsCloud,
  saveAddendumToCloud,
  subscribeToEdmsDocsCloud,
  saveEdmsDocToCloud,
  deleteEdmsDocFromCloud,
  uploadContractSupportFile,
  deleteContractSupportFile,
  buildStandardPoliciesForContract,
  buildInitialEdmsChecklistForContract,
  reconcilePoliciesOnContractEdit,
  loadRupProfileFromCloud,
  getNextColombiaRupRenewalDate,
  saveRupProfileToCloud,
  loadTenderAddendumsFromCloud,
  saveTenderAddendumsToCloud,
  evaluatePolicyAlert,
  evaluateRupRenewalAlert,
  applyContractAddendumWithPolicyAlert,
  computeRupResidualSummary,
  type EdmsContractDocument,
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
  const [cloudPolicies, setCloudPolicies] = useState<ContractPolicy[]>([]);
  const [cloudAddendums, setCloudAddendums] = useState<ContractAddendum[]>([]);
  const [edmsDocs, setEdmsDocs] = useState<EdmsContractDocument[]>([]);
  const [liveOpps, setLiveOpps] = useState<any[]>([]);
  const [liveTerceros, setLiveTerceros] = useState<any[]>([]);
  const [editingContractId, setEditingContractId] = useState<string | null>(null);
  const [editingPolicyId, setEditingPolicyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'contrato' | 'poliza' | 'edms' | 'adenda';
    id: string;
    label: string;
  } | null>(null);
  const [uploadingEdmsId, setUploadingEdmsId] = useState<string | null>(null);
  const [isEdmsModalOpen, setIsEdmsModalOpen] = useState(false);
  const [edmsForm, setEdmsForm] = useState<{
    contratoId: string;
    tipo: EdmsContractDocument['tipo'];
    codigo: string;
    fecha: string;
    estado: EdmsContractDocument['estado'];
    urlSoporte: string;
    notas: string;
  }>({
    contratoId: '',
    tipo: 'Minuta Contractual',
    codigo: '',
    fecha: new Date().toISOString().split('T')[0],
    estado: 'vigente',
    urlSoporte: '',
    notas: '',
  });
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
    const db = getFirebaseDb();
    const unsub = subscribeToContractsCloud((list) => setContracts(list));
    const unsubPol = subscribeToPoliciesCloud((list) => setCloudPolicies(list));
    const unsubAdd = subscribeToAddendumsCloud((list) => setCloudAddendums(list));
    const unsubEdms = subscribeToEdmsDocsCloud((list) => setEdmsDocs(list));
    const unsubDd = subscribeComplianceDueDiligenceShared((list) => setDueDiligenceRecords(list));
    const unsubOpps = db
      ? onSnapshot(collection(db, COLECCIONES_V3.oportunidades), (snap) => {
          setLiveOpps(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        })
      : null;
    const unsubTerceros = db
      ? onSnapshot(collection(db, COLECCIONES_V3.terceros), (snap) => {
          setLiveTerceros(snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })));
        })
      : null;
    loadRupProfileFromCloud()
      .then((profile) =>
        setRupProfile({
          ...profile,
          rupRenewalDate: profile.rupRenewalDate || getNextColombiaRupRenewalDate(),
        })
      )
      .catch((err) => console.warn('[Contracts] Error cargando RUP:', err));
    loadTenderAddendumsFromCloud().then(setTenderLogs).catch((err) => console.warn('[Contracts] Error cargando adendas:', err));
    return () => {
      if (unsub) unsub();
      if (unsubPol) unsubPol();
      if (unsubAdd) unsubAdd();
      if (unsubEdms) unsubEdms();
      if (unsubOpps) unsubOpps();
      if (unsubTerceros) unsubTerceros();
      unsubDd();
    };
  }, []);

  const mergedContracts = useMemo(() => {
    const terceroMap = new Map<string, string>();
    (liveTerceros.length > 0 ? liveTerceros : partners).forEach((t: any) => {
      const nombre = t.razonSocial || t.nombre || t.name || t.company || '';
      if (t.id && nombre) terceroMap.set(t.id, nombre);
    });
    return contracts.map((c) => {
      const pols = cloudPolicies.filter((p) => p.contractId === c.id || (p as any).contratoId === c.id);
      const adds = cloudAddendums.filter((a) => a.contractId === c.id || (a as any).contratoId === c.id);
      const resolvedClient =
        (c as any).terceroId && terceroMap.has((c as any).terceroId)
          ? terceroMap.get((c as any).terceroId)!
          : c.clientName;
      return {
        ...c,
        clientName: resolvedClient,
        policies: pols.length > 0 ? pols : (c.policies || []),
        addendums: adds.length > 0 ? adds : (c.addendums || []),
      };
    });
  }, [contracts, cloudPolicies, cloudAddendums, liveTerceros, partners]);

  const corporateEdmsDocsCount = useMemo(
    () => edmsDocs.length + (documents || []).filter((d: any) => d.docScope === 'corporate_edms').length,
    [edmsDocs, documents]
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

  const rupSummary = useMemo(() => computeRupResidualSummary(rupProfile, mergedContracts), [rupProfile, mergedContracts]);

  const allPolicies: PolicyRowWithAlert[] = useMemo(() => {
    return mergedContracts.flatMap((c) =>
      (c.policies || []).map((pol) => ({
        ...pol,
        contractNumber: c.contractNumber,
        contractTitle: c.title,
        alert: evaluatePolicyAlert(pol),
      }))
    );
  }, [mergedContracts]);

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
    const existingContract = editingContractId ? mergedContracts.find((c) => c.id === editingContractId) : undefined;
    if (!contractComplianceGate.allowed && existingContract?.status === 'activo') {
      notify(
        'urgent',
        'Bloqueo SAGRILAFT / PTEE',
        contractComplianceGate.reason || 'La contraparte requiere Debida Diligencia APROBADA y vigente para contratos activos.'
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
      ...(existingContract || {}),
      id: existingContract?.id || `CTR-${Date.now()}`,
      contractNumber: contractForm.contractNumber.trim(),
      title: contractForm.title.trim(),
      modality: contractForm.modality,
      clientName: contractForm.clientName.trim(),
      clientNit: contractForm.clientNit.trim(),
      projectId: linkedProj?.id || existingContract?.projectId,
      projectCode: linkedProj?.code || existingContract?.projectCode,
      opportunityId: contractForm.opportunityId || existingContract?.opportunityId || undefined,
      currency: 'COP',
      contractValueCOP: Math.max(0, Number(contractForm.contractValueCOP) || 0),
      advancePercentage: Math.max(0, Number(contractForm.advancePercentage) || 0),
      retentionPercentage: Math.max(0, Number(contractForm.retentionPercentage) || 0),
      penaltyClausePct: Math.max(0, Number(contractForm.penaltyClausePct) || 0),
      startDate: contractForm.startDate || new Date().toISOString().split('T')[0],
      endDate: contractForm.endDate || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      status: existingContract?.status || 'borrador',
      isConsortium: contractForm.isConsortium,
      consortiumName: contractForm.isConsortium ? contractForm.consortiumName.trim() : undefined,
      consortiumNit: contractForm.isConsortium ? contractForm.consortiumNit.trim() : undefined,
      intecknoParticipationPct: contractForm.isConsortium
        ? Number(contractForm.intecknoParticipationPct) || 0
        : 100,
      consortiumMembers: members,
      policies: existingContract?.policies || [],
      addendums: existingContract?.addendums || [],
      notes: contractForm.notes.trim(),
      createdAt: existingContract?.createdAt || new Date().toISOString(),
    };

    const ok = await saveContractToCloud(newContract, currentUser.id);
    if (ok) {
      if (!existingContract) {
        const stdPolicies = buildStandardPoliciesForContract(newContract);
        const stdEdms = buildInitialEdmsChecklistForContract(newContract);
        await Promise.all([
          ...stdPolicies.map((p) => savePolicyToCloud(p)),
          ...stdEdms.map((d) => saveEdmsDocToCloud(d)),
        ]);
      } else {
        const { updatedPolicies, createdPolicies } = reconcilePoliciesOnContractEdit(
          existingContract,
          newContract,
          existingContract.policies || []
        );
        const db = getFirebaseDb();
        await Promise.all([
          ...updatedPolicies.map((p) => savePolicyToCloud(p)),
          ...createdPolicies.map((p) => savePolicyToCloud(p)),
          ...(db && newContract.projectId
            ? [
                setDoc(
                  doc(db, COLECCIONES_V3.proyectos, newContract.projectId),
                  {
                    fechaInicio: newContract.startDate,
                    fechaFinEstimada: newContract.endDate,
                    valorContrato: newContract.contractValueCOP,
                    presupuestoPlanificado: newContract.contractValueCOP,
                    actualizadoEn: new Date().toISOString(),
                  },
                  { merge: true }
                ),
              ]
            : []),
        ]);
      }
      notify('success', existingContract ? 'Contrato Actualizado' : 'Contrato Creado', `${newContract.contractNumber} guardado con pólizas y EDMS sincronizados.`);
      setIsContractModalOpen(false);
      setEditingContractId(null);
      setContractForm(INITIAL_CONTRACT_FORM);
    } else {
      notify('urgent', 'Error', 'No se pudo guardar el contrato en Cloud Firestore.');
    }
  };

  const handleOpenEditContract = (c: Contract) => {
    setEditingContractId(c.id);
    setContractForm({
      contractNumber: c.contractNumber,
      title: c.title,
      modality: c.modality || 'global',
      clientName: c.clientName,
      clientNit: c.clientNit || '',
      projectId: c.projectId || '',
      opportunityId: c.opportunityId || '',
      contractValueCOP: c.contractValueCOP || 0,
      advancePercentage: c.advancePercentage || 0,
      retentionPercentage: c.retentionPercentage || 0,
      penaltyClausePct: c.penaltyClausePct || 0,
      startDate: c.startDate || '',
      endDate: c.endDate || '',
      isConsortium: Boolean(c.isConsortium),
      consortiumName: c.consortiumName || '',
      consortiumNit: c.consortiumNit || '',
      intecknoRole: 'lider',
      intecknoParticipationPct: c.intecknoParticipationPct ?? 100,
      extraMembers: [],
      notes: c.notes || '',
    });
    setIsContractModalOpen(true);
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
    const targetContract = mergedContracts.find((c) => c.id === policyForm.contractId);
    if (!targetContract || !policyForm.policyNumber.trim() || !policyForm.expiryDate) {
      notify('warning', 'Datos Incompletos', 'Selecciona contrato, número de póliza y fecha de vencimiento.');
      return;
    }

    const rawNum = policyForm.policyNumber.trim();
    const rawInsurer = policyForm.insurerName.trim() || 'Aseguradora';
    const isPending = rawNum.startsWith('PEND-') || rawInsurer === 'Por asignar aseguradora';
    const evalAlert = evaluatePolicyAlert({
      id: editingPolicyId || 'tmp',
      contractId: targetContract.id,
      policyType: policyForm.policyType,
      policyNumber: rawNum,
      insurerName: rawInsurer,
      insuredAmountCOP: Math.max(0, Number(policyForm.insuredAmountCOP) || 0),
      startDate: policyForm.startDate || targetContract.startDate,
      expiryDate: policyForm.expiryDate,
      status: 'vigente',
    });
    const autoStatus: ContractPolicy['status'] = isPending
      ? ('pendiente_emision' as any)
      : evalAlert.daysRemaining <= 60
      ? 'por_vencer'
      : 'vigente';

    const newPolicy: ContractPolicy & { contratoId: string } = {
      id: editingPolicyId || `POL-${Date.now()}`,
      contractId: targetContract.id,
      contratoId: targetContract.id,
      projectId: targetContract.projectId,
      policyType: policyForm.policyType,
      policyNumber: rawNum,
      insurerName: rawInsurer,
      insuredAmountCOP: Math.max(0, Number(policyForm.insuredAmountCOP) || 0),
      startDate: policyForm.startDate || targetContract.startDate,
      expiryDate: policyForm.expiryDate,
      status: autoStatus,
      notes: policyForm.notes.trim(),
    };

    const ok = await savePolicyToCloud(newPolicy);
    if (ok) {
      notify('success', editingPolicyId ? 'Póliza Actualizada' : 'Póliza Registrada', `${POLICY_TYPE_LABELS[newPolicy.policyType!]} (${newPolicy.policyNumber}) guardada en Firestore V3.`);
      setIsPolicyModalOpen(false);
      setEditingPolicyId(null);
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

  const handleEditPolicy = (pol: PolicyRowWithAlert) => {
    setEditingPolicyId(pol.id);
    setPolicyForm({
      contractId: pol.contractId,
      policyType: pol.policyType,
      policyNumber: pol.policyNumber,
      insurerName: pol.insurerName,
      insuredAmountCOP: pol.insuredAmountCOP,
      startDate: pol.startDate,
      expiryDate: pol.expiryDate,
      notes: pol.notes || '',
    });
    setIsPolicyModalOpen(true);
  };

  const handleDeletePolicy = (pol: PolicyRowWithAlert) => {
    setDeleteTarget({
      kind: 'poliza',
      id: pol.id,
      label: `Póliza ${pol.policyNumber} (${POLICY_TYPE_LABELS[pol.policyType]})`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.kind === 'contrato') {
        await deleteContractFromCloud(deleteTarget.id);
      } else if (deleteTarget.kind === 'poliza') {
        await deletePolicyFromCloud(deleteTarget.id);
      } else if (deleteTarget.kind === 'edms') {
        const targetDoc = edmsDocs.find((d) => d.id === deleteTarget.id);
        if (targetDoc?.urlSoporte) await deleteContractSupportFile(targetDoc.urlSoporte);
        await deleteEdmsDocFromCloud(deleteTarget.id);
      } else if (deleteTarget.kind === 'adenda') {
        const targetLog = tenderLogs.find((l) => l.id === deleteTarget.id) as any;
        if (targetLog?.urlSoporte) await deleteContractSupportFile(targetLog.urlSoporte);
        const nextList = tenderLogs.filter((l) => l.id !== deleteTarget.id);
        setTenderLogs(nextList);
        await saveTenderAddendumsToCloud(nextList, currentUser.id);
      }
      notify('success', 'Registro Eliminado', `${deleteTarget.label} eliminado de Firestore V3.`);
      setDeleteTarget(null);
    } catch (err: any) {
      notify('urgent', 'Error al eliminar', err?.message || 'No se pudo eliminar el registro.');
    }
  };

  const handleGenerateStandardPolicies = async (contract: Contract) => {
    try {
      const standardPolicies = buildStandardPoliciesForContract(contract);
      const standardEdms = buildInitialEdmsChecklistForContract(contract);
      await Promise.all([
        ...standardPolicies.map((p) => savePolicyToCloud(p)),
        ...standardEdms.map((d) => saveEdmsDocToCloud(d)),
      ]);
      notify('success', 'Pólizas y Checklist EDMS Generados', `Se crearon ${standardPolicies.length} amparos y ${standardEdms.length} documentos EDMS para ${contract.contractNumber}.`);
    } catch (err: any) {
      notify('urgent', 'Error al autogenerar', err?.message || 'No se pudieron guardar las pólizas y el checklist EDMS en Firestore.');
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
    const targetContract = mergedContracts.find((c) => c.id === addendumForm.contractId);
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

    const db = getFirebaseDb();
    await Promise.all([
      saveAddendumToCloud({ ...newAddendum, contratoId: targetContract.id }),
      saveContractToCloud(updatedContract, currentUser.id),
      ...(updatedContract.policies || [])
        .filter((p) => p.status === 'requiere_ampliacion')
        .map((p) => savePolicyToCloud({ ...p, contratoId: targetContract.id, requiereAmpliacion: true } as any)),
      ...(db && updatedContract.projectId
        ? [
            setDoc(
              doc(db, COLECCIONES_V3.proyectos, updatedContract.projectId),
              {
                valorContrato: updatedContract.contractValueCOP,
                contractAmount: updatedContract.contractValueCOP,
                presupuestoPlanificado: updatedContract.contractValueCOP,
                fechaFinEstimada: updatedContract.endDate,
                actualizadoEn: new Date().toISOString(),
              },
              { merge: true }
            ),
          ]
        : []),
    ]);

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
  };

  const handleSaveRup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      let nextProfile: any = { ...rupProfile };
      const pendingCert = (rupProfile as any)._pendingCertFile as File | undefined;
      if (pendingCert) {
        if (nextProfile.certificateUrl) {
          await deleteContractSupportFile(nextProfile.certificateUrl);
        }
        const url = await uploadContractSupportFile('rup', pendingCert);
        nextProfile = {
          ...nextProfile,
          certificateUrl: url,
          certificateFileName: pendingCert.name,
        };
      }
      delete nextProfile._pendingCertFile;
      setRupProfile(nextProfile);
      const ok = await saveRupProfileToCloud(nextProfile, currentUser.id, currentUser.name);
      if (ok) notify('success', 'Cupo RUP Guardado', `Capacidad K Máxima: ${formatCOP(nextProfile.kMaxContractingCOP)}`);
      else notify('urgent', 'Error', 'No se pudo guardar el perfil RUP.');
    } catch (err: any) {
      notify('urgent', 'Error al guardar RUP', err?.message || 'No se pudo guardar el perfil RUP.');
    }
  };

  const handleAddTenderLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logForm.opportunityId || !logForm.code.trim() || !logForm.title.trim()) {
      notify('warning', 'Campos Requeridos', 'Selecciona oportunidad, código y título.');
      return;
    }
    const db = getFirebaseDb();
    const oppObj = (liveOpps.length > 0 ? liveOpps : opportunities).find((o: any) => o.id === logForm.opportunityId);
    const oppTitle = oppObj?.titulo || oppObj?.title || '';
    const clientName =
      oppObj?.empresaNombre ||
      oppObj?.clientName ||
      liveTerceros.find((t: any) => t.id === oppObj?.terceroId)?.razonSocial ||
      '';

    let urlSoporte = (logForm as any).urlSoporte || '';
    let nombreArchivo = (logForm as any).nombreArchivo || '';
    if ((logForm as any).pendingFile) {
      urlSoporte = await uploadContractSupportFile(logForm.opportunityId || 'adendas', (logForm as any).pendingFile);
      nombreArchivo = (logForm as any).pendingFile.name;
    }
    const editId = (logForm as any).editingId as string | undefined;
    const nextItem: TenderAddendumLog & {
      urlSoporte?: string;
      nombreArchivo?: string;
      opportunityTitle?: string;
      clientName?: string;
      impactCategory?: string;
      newClosingDate?: string;
    } = {
      id: editId || `TAD-${Date.now()}`,
      opportunityId: logForm.opportunityId,
      opportunityTitle: oppTitle,
      clientName,
      type: logForm.type,
      code: logForm.code.trim(),
      date: logForm.date,
      title: logForm.title.trim(),
      summary: logForm.summary.trim(),
      impactCategory: (logForm as any).impactCategory || 'sin_impacto',
      newClosingDate: (logForm as any).newClosingDate || undefined,
      impactOnPriceOrDeadline: logForm.impactOnPriceOrDeadline.trim(),
      createdBy: currentUser.name,
      ...(urlSoporte ? { urlSoporte, nombreArchivo } : {}),
    };
    const nextList = editId
      ? tenderLogs.map((l) => (l.id === editId ? nextItem : l))
      : [nextItem, ...tenderLogs];
    setTenderLogs(nextList);
    await saveTenderAddendumsToCloud(nextList, currentUser.id);

    if (db && (logForm as any).newClosingDate && logForm.opportunityId) {
      await setDoc(
        doc(db, COLECCIONES_V3.oportunidades, logForm.opportunityId),
        { fechaCierre: (logForm as any).newClosingDate, actualizadoEn: new Date().toISOString() },
        { merge: true }
      );
    }

    const linkedContract = mergedContracts.find((c) => c.opportunityId === logForm.opportunityId);
    if (linkedContract) {
      const now = new Date().toISOString();
      await saveEdmsDocToCloud({
        id: `EDMS-AD-${nextItem.id}`,
        contratoId: linkedContract.id,
        tipo: 'Adenda / Aclaración Pliego' as any,
        codigo: nextItem.code,
        fecha: nextItem.date,
        estado: 'aprobado',
        ...(urlSoporte ? { urlSoporte, nombreArchivo } : {}),
        notas: nextItem.title,
        creadoEn: now,
        actualizadoEn: now,
      });
    }

    notify('success', editId ? 'Adenda / Q&A Actualizada' : 'Adenda / Q&A Registrada', `${nextItem.code} guardada en bitácora.`);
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
        <div className="bg-[#1E222B] rounded-2xl p-4">
          <div className="text-[11px] font-bold text-slate-400 uppercase">Contratos Activos</div>
          <div className="text-2xl font-extrabold text-white mt-1">
            {mergedContracts.filter((c) => c.status === 'activo').length}
          </div>
          <div className="text-[11px] text-[#38BDF8] font-semibold mt-0.5">
            {formatCOP(mergedContracts.filter((c) => c.status === 'activo').reduce((s, c) => s + (c.contractValueCOP || 0), 0))}
          </div>
        </div>
        <div className="bg-[#1E222B] rounded-2xl p-4">
          <div className="text-[11px] font-bold text-slate-400 uppercase">Pólizas con Alerta</div>
          <div className="text-2xl font-extrabold text-[#F97316] mt-1">{policiesRequiringAttention.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Vencimientos 60/30/15d o ampliación</div>
        </div>
        <div className="bg-[#1E222B] rounded-2xl p-4">
          <div className="text-[11px] font-bold text-slate-400 uppercase">Cupo RUP Comprometido</div>
          <div className="text-lg font-extrabold text-white mt-1">{formatCOP(rupSummary.committedCOP)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Ponderado por % en Consorcios</div>
        </div>
        <div className="bg-[#1E222B] rounded-2xl p-4">
          <div className="text-[11px] font-bold text-slate-400 uppercase">K Residual RUP</div>
          {rupSummary.kMaxCOP <= 0 ? (
            <div className="text-lg font-extrabold text-slate-300 mt-1">Sin K configurado</div>
          ) : rupSummary.kMaxCOP < rupSummary.committedCOP ? (
            <div className="text-lg font-extrabold text-[#F97316] mt-1">
              -{formatCOP(rupSummary.committedCOP - rupSummary.kMaxCOP)}
            </div>
          ) : (
            <div className="text-lg font-extrabold text-emerald-400 mt-1">{formatCOP(rupSummary.kResidualCOP)}</div>
          )}
          {evaluateRupRenewalAlert(rupProfile.rupRenewalDate).isAlert ? (
            <div className="text-[10px] font-bold text-[#F97316] mt-0.5">
              Renovación RUP próxima/vencida (5° día hábil de abril)
            </div>
          ) : (
            <div className="text-[11px] text-slate-400 mt-0.5">Capacidad libre de contratación</div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1E222B] p-2 rounded-2xl">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'contratos' as SubTab, label: `Contratos (${mergedContracts.length})`, icon: FileText },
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
                  subTab === t.id ? 'bg-[#F97316] text-white' : 'text-slate-300 hover:bg-[#262B38]'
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
            onClick={() => {
              setEdmsForm((prev) => ({
                ...prev,
                contratoId: prev.contratoId || mergedContracts[0]?.id || '',
              }));
              setIsEdmsModalOpen(true);
            }}
            className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen size={13} />
            <span>Custodia EDMS ({corporateEdmsDocsCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPolicyModalOpen(true)}
            className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus size={13} />
            <span>Nueva Póliza</span>
          </button>
          <button
            type="button"
            onClick={() => setIsAddendumModalOpen(true)}
            className="px-3 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F97316] text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <GitBranch size={13} />
            <span>Nuevo Otrosí</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingContractId(null);
              setContractForm(INITIAL_CONTRACT_FORM);
              setIsContractModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={14} />
            <span>Nuevo Contrato</span>
          </button>
        </div>
      </div>

      {mergedContracts.some((c) => (c.policies || []).length === 0) && (
        <div className="bg-[#262B38] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-200">
            Hay contratos sin pólizas registradas ({mergedContracts.filter((c) => (c.policies || []).length === 0).map((c) => c.contractNumber).join(', ')}). Usa <strong className="text-[#F97316]">Autogenerar Pólizas y EDMS</strong> para configurarlos en 1 paso.
          </span>
        </div>
      )}

      {subTab === 'contratos' && (
        <ContractsListTab
          contracts={mergedContracts}
          currentUserRole={currentUser.role}
          onOpenComments={setSelectedContractForComments}
          onTransitionStatus={handleTransitionContractStatus}
          onEditContract={handleOpenEditContract}
          onGeneratePolicies={handleGenerateStandardPolicies}
          onOpenAddendum={(c) => {
            setAddendumForm((p) => ({ ...p, contractId: c.id }));
            setIsAddendumModalOpen(true);
          }}
          onOpenEdms={(c) => {
            setEdmsForm((p) => ({ ...p, contratoId: c.id }));
            setIsEdmsModalOpen(true);
          }}
          onDeleteContract={(c) =>
            setDeleteTarget({
              kind: 'contrato',
              id: c.id,
              label: `Contrato ${c.contractNumber} (${c.policies?.length || 0} pólizas, ${c.addendums?.length || 0} otrosíes)`,
            })
          }
          navigateWithContext={navigateWithContext}
        />
      )}

      {subTab === 'polizas' && (
        <PoliciesMonitorTab
          allPolicies={allPolicies}
          onSchedulePolicyInCalendar={handleSchedulePolicyInCalendar}
          onEditPolicy={handleEditPolicy}
          onDeletePolicy={handleDeletePolicy}
        />
      )}

      {subTab === 'otrosies' && (
        <div className="bg-[#1E222B] rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-white">
            Historial de Otrosíes y Órdenes de Cambio Contractuales
          </h3>
          {contracts.every((c) => (c.addendums || []).length === 0) ? (
            <p className="text-xs text-slate-600 py-6 text-center">
              Sin otrosíes registrados. Al aprobar un Otrosí de valor o plazo, el sistema marca automáticamente las pólizas vigentes como <strong>Requiere Ampliación</strong> y actualiza el proyecto vinculado.
            </p>
          ) : (
            <div className="space-y-2">
              {mergedContracts.flatMap((c) =>
                (c.addendums || []).map((ad) => (
                  <div key={ad.id} className="p-3 rounded-xl bg-[#262B38] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white">
                        <span className="font-mono text-[#38BDF8]">{c.contractNumber}</span> • {ad.code} — {ad.title}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Aprobado el {ad.approvedAt} por {ad.approvedBy} {ad.newEndDate ? `• Nueva fecha fin: ${ad.newEndDate}` : ''}
                      </div>
                    </div>
                    <div className="text-xs font-extrabold text-emerald-400">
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
          opportunities={(liveOpps.length > 0 ? liveOpps : opportunities).map((o: any) => ({
            ...o,
            id: o.id,
            code: o.codigo || o.code || o.id,
            title: o.titulo || o.title || 'Sin título',
          }))}
          logForm={logForm}
          setLogForm={setLogForm}
          tenderLogs={tenderLogs}
          onAddTenderLog={handleAddTenderLog}
          onDeleteTenderLog={(l) =>
            setDeleteTarget({
              kind: 'adenda',
              id: l.id,
              label: `${l.code} — ${l.title}`,
            })
          }
        />
      )}

      {isEdmsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#1E222B] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-5 py-4 bg-[#262B38] flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Custodia EDMS Contractual</h3>
                <p className="text-[11px] text-slate-400">Registro y control de documentos en Firestore V3 (documentos_edms)</p>
              </div>
              <button
                type="button"
                onClick={() => setIsEdmsModalOpen(false)}
                className="px-3 py-1 rounded-lg bg-[#323846] text-slate-200 text-xs font-bold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!edmsForm.contratoId || !edmsForm.codigo.trim()) {
                    notify('warning', 'Datos incompletos', 'Selecciona el contrato y digita el código/radicado.');
                    return;
                  }
                  const now = new Date().toISOString();
                  await saveEdmsDocToCloud({
                    id: `EDMS-${Date.now()}`,
                    contratoId: edmsForm.contratoId,
                    tipo: edmsForm.tipo,
                    codigo: edmsForm.codigo.trim(),
                    fecha: edmsForm.fecha,
                    estado: edmsForm.estado,
                    urlSoporte: edmsForm.urlSoporte.trim() || undefined,
                    notas: edmsForm.notas.trim() || undefined,
                    creadoEn: now,
                    actualizadoEn: now,
                  });
                  notify('success', 'Documento EDMS guardado', `${edmsForm.tipo} (${edmsForm.codigo}) registrado.`);
                  setEdmsForm((p) => ({ ...p, codigo: '', urlSoporte: '', notas: '' }));
                }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#161920] p-4 rounded-xl"
              >
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">Contrato</label>
                  <select
                    value={edmsForm.contratoId}
                    onChange={(e) => setEdmsForm({ ...edmsForm, contratoId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#262B38] text-white text-xs outline-none"
                  >
                    <option value="">Seleccionar contrato...</option>
                    {mergedContracts.map((c) => (
                      <option key={c.id} value={c.id}>{c.contractNumber} — {c.clientName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">Tipo de Documento EDMS</label>
                  <select
                    value={edmsForm.tipo}
                    onChange={(e) => setEdmsForm({ ...edmsForm, tipo: e.target.value as EdmsContractDocument['tipo'] })}
                    className="w-full px-3 py-2 rounded-xl bg-[#262B38] text-white text-xs outline-none"
                  >
                    <option value="Minuta Contractual">Minuta Contractual</option>
                    <option value="Acta de Inicio">Acta de Inicio</option>
                    <option value="Carátula Póliza de Cumplimiento">Carátula Póliza de Cumplimiento</option>
                    <option value="Carátula Póliza de Salarios">Carátula Póliza de Salarios</option>
                    <option value="Carátula Póliza de Estabilidad">Carátula Póliza de Estabilidad</option>
                    <option value="Póliza RCE">Póliza RCE</option>
                    <option value="RUT / Cámara de Comercio">RUT / Cámara de Comercio</option>
                    <option value="Otrosí Firmado">Otrosí Firmado</option>
                    <option value="Acta de Liquidación">Acta de Liquidación</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">Código / Radicado</label>
                  <input
                    type="text"
                    value={edmsForm.codigo}
                    onChange={(e) => setEdmsForm({ ...edmsForm, codigo: e.target.value })}
                    placeholder="Código / Radicado (ej. MIN-2026-01)"
                    className="w-full px-3 py-2 rounded-xl bg-[#262B38] text-white text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">Fecha Documento</label>
                  <input
                    type="date"
                    value={edmsForm.fecha}
                    onChange={(e) => setEdmsForm({ ...edmsForm, fecha: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#262B38] text-white text-xs outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">Enlace o Soporte (PDF / Foto)</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={edmsForm.urlSoporte}
                      onChange={(e) => setEdmsForm({ ...edmsForm, urlSoporte: e.target.value })}
                      placeholder="URL o sube un archivo PDF / imagen..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#262B38] text-white text-xs outline-none"
                    />
                    <label className="px-3 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold cursor-pointer shrink-0">
                      <span>{uploadingEdmsId === 'form' ? 'Subiendo...' : 'Subir Archivo (PDF / Foto)'}</span>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          try {
                            setUploadingEdmsId('form');
                            const url = await uploadContractSupportFile(edmsForm.contratoId || 'general', file);
                            setEdmsForm((p) => ({ ...p, urlSoporte: url, estado: 'aprobado' }));
                            notify('success', 'Archivo cargado', `${file.name} subido a Firebase Storage.`);
                          } catch (err: any) {
                            notify('urgent', 'Error al subir archivo', err?.message || 'No se pudo subir el archivo.');
                          } finally {
                            setUploadingEdmsId(null);
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold cursor-pointer">
                    Registrar en Custodia EDMS
                  </button>
                </div>
              </form>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {edmsDocs.length === 0 ? (
                  <div className="text-xs text-slate-400 text-center py-4">No hay documentos en custodia EDMS aún.</div>
                ) : (
                  edmsDocs.map((d) => (
                    <div key={d.id} className="p-3 rounded-xl bg-[#262B38] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white truncate">{d.tipo} • {d.codigo}</div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-2">
                          <span>{d.contratoId} • {d.fecha}</span>
                          {(d as any).nombreArchivo && (
                            <span className="px-1.5 py-0.5 rounded bg-[#323846] text-[#38BDF8] text-[10px] truncate max-w-[160px]">
                              {(d as any).nombreArchivo}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {d.urlSoporte ? (
                          <a
                            href={d.urlSoporte}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-1 rounded-lg bg-[#323846] text-[#38BDF8] text-[10px] font-bold"
                          >
                            Ver / Descargar
                          </a>
                        ) : (
                          <label className="px-2 py-1 rounded-lg bg-[#0284C7] text-white text-[10px] font-bold cursor-pointer">
                            <span>{uploadingEdmsId === d.id ? 'Subiendo...' : 'Subir Archivo'}</span>
                            <input
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.webp"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                try {
                                  setUploadingEdmsId(d.id);
                                  const url = await uploadContractSupportFile(d.contratoId, file);
                                  await saveEdmsDocToCloud({ ...d, urlSoporte: url, estado: 'aprobado' });
                                  notify('success', 'Soporte adjuntado', `${file.name} vinculado a ${d.tipo}.`);
                                } catch (err: any) {
                                  notify('urgent', 'Error al subir', err?.message || 'No se pudo subir el archivo.');
                                } finally {
                                  setUploadingEdmsId(null);
                                }
                              }}
                            />
                          </label>
                        )}
                        <select
                          value={d.estado}
                          onChange={(e) => void saveEdmsDocToCloud({ ...d, estado: e.target.value as EdmsContractDocument['estado'] })}
                          aria-label="Estado documento EDMS"
                          className="px-2 py-1 rounded-lg bg-[#323846] text-white text-[10px] font-bold outline-none"
                        >
                          <option value="pendiente">Pendiente</option>
                          <option value="radicado">Radicado</option>
                          <option value="aprobado">Aprobado</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget({ kind: 'edms', id: d.id, label: `${d.tipo} (${d.codigo})` })}
                          className="px-2 py-1 rounded-lg bg-[#323846] hover:bg-rose-500/20 text-rose-400 text-[10px] font-bold cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ContractModals
        contracts={mergedContracts}
        projects={projects}
        editingContractNumber={editingContractId ? mergedContracts.find((c) => c.id === editingContractId)?.contractNumber : undefined}
        editingContractStatus={editingContractId ? mergedContracts.find((c) => c.id === editingContractId)?.status : undefined}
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
          <div className="bg-[#1E222B] rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 bg-[#262B38] text-white shrink-0">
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
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Confirmar Eliminación"
        itemName={deleteTarget?.label}
        description="Esta acción eliminará el registro permanentemente de Cloud Firestore V3."
        requireConfirmWord={true}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
