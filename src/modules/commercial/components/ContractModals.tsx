import React, { useState } from 'react';
import { ShieldAlert, ExternalLink, Plus, Trash2, Sparkles } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { CONTRACT_MODALITY_LABELS, POLICY_TYPE_LABELS, extractLegalDocumentWithAI, formatCopInput, parseCopInput } from '../../../core/services/contractService';
import {
  ConsortiumMember,
  Contract,
  ContractAddendum,
  ContractModality,
  ContractPolicyType,
  Project,
} from '../../../types';

export interface ContractFormState {
  contractNumber: string;
  title: string;
  modality: ContractModality;
  clientName: string;
  clientNit: string;
  projectId: string;
  opportunityId: string;
  contractValueCOP: number;
  advancePercentage: number;
  retentionPercentage: number;
  penaltyClausePct: number;
  startDate: string;
  endDate: string;
  isConsortium: boolean;
  consortiumName: string;
  consortiumNit: string;
  intecknoRole: 'lider' | 'miembro';
  intecknoParticipationPct: number;
  extraMembers: ConsortiumMember[];
  notes: string;
}

export interface PolicyFormState {
  contractId: string;
  policyType: ContractPolicyType;
  policyNumber: string;
  insurerName: string;
  beneficiaryName?: string;
  porcentajeAmparo?: number;
  insuredAmountCOP: number;
  valorPrimaCOP?: number;
  issueDate?: string;
  startDate: string;
  expiryDate: string;
  notes: string;
  pendingFile?: File | null;
}

export interface AddendumFormState {
  contractId: string;
  code: string;
  title: string;
  type: ContractAddendum['type'];
  valueDeltaCOP: number;
  diasProrroga?: number;
  newEndDate: string;
  notes: string;
  pendingFile?: File | null;
}

interface ContractModalsProps {
  contracts: Contract[];
  projects: Project[];
  editingContractNumber?: string;
  editingContractStatus?: string;
  isContractModalOpen: boolean;
  setIsContractModalOpen: (v: boolean) => void;
  contractForm: ContractFormState;
  setContractForm: React.Dispatch<React.SetStateAction<ContractFormState>>;
  contractComplianceGate: { allowed: boolean; reason?: string; targetKey: string; targetName: string };
  consortiumTotalPct: number;
  onCreateContract: (e: React.FormEvent) => void;
  isPolicyModalOpen: boolean;
  setIsPolicyModalOpen: (v: boolean) => void;
  policyForm: PolicyFormState;
  setPolicyForm: React.Dispatch<React.SetStateAction<PolicyFormState>>;
  onCreatePolicy: (e: React.FormEvent) => void;
  isAddendumModalOpen: boolean;
  setIsAddendumModalOpen: (v: boolean) => void;
  addendumForm: AddendumFormState;
  setAddendumForm: React.Dispatch<React.SetStateAction<AddendumFormState>>;
  canApproveAddendum: boolean;
  onApproveAddendum: (e: React.FormEvent) => void;
  navigateWithContext: (targetModule: string, action: string, data?: any) => void;
}

export const ContractModals: React.FC<ContractModalsProps> = ({
  contracts,
  projects,
  editingContractNumber,
  editingContractStatus,
  isContractModalOpen,
  setIsContractModalOpen,
  contractForm,
  setContractForm,
  contractComplianceGate,
  consortiumTotalPct,
  onCreateContract,
  isPolicyModalOpen,
  setIsPolicyModalOpen,
  policyForm,
  setPolicyForm,
  onCreatePolicy,
  isAddendumModalOpen,
  setIsAddendumModalOpen,
  addendumForm,
  setAddendumForm,
  canApproveAddendum,
  onApproveAddendum,
  navigateWithContext,
}) => {
  const [aiLoading, setAiLoading] = useState<'contrato' | 'poliza' | 'otrosi' | null>(null);
  const [aiStatusMsg, setAiStatusMsg] = useState<string>('');
  const isConsortiumPctValid = !contractForm.isConsortium || Math.abs(consortiumTotalPct - 100) < 0.01;

  const handleAddMember = () => {
    setContractForm((prev) => ({
      ...prev,
      extraMembers: [
        ...prev.extraMembers,
        { partnerName: '', nit: '', participationPct: 0, role: 'miembro' },
      ],
    }));
  };

  const handleUpdateMember = (idx: number, patch: Partial<ConsortiumMember>) => {
    setContractForm((prev) => ({
      ...prev,
      extraMembers: prev.extraMembers.map((m, i) => (i === idx ? { ...m, ...patch } : m)),
    }));
  };

  const handleRemoveMember = (idx: number) => {
    setContractForm((prev) => ({
      ...prev,
      extraMembers: prev.extraMembers.filter((_, i) => i !== idx),
    }));
  };

  return (
    <>
      {isContractModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={onCreateContract}
            className="bg-[#1E222B] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-base font-extrabold text-white">
                {editingContractNumber ? `Editar Contrato • ${editingContractNumber}` : 'Registrar Contrato Formal'}
              </h3>
              <div className="flex items-center gap-2">
                <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                  <Sparkles size={13} />
                  <span>{aiLoading === 'contrato' ? 'Analizando documento...' : 'Autocompletar con IA desde PDF / Foto'}</span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        setAiLoading('contrato');
                        setAiStatusMsg('');
                        const data = await extractLegalDocumentWithAI(file, 'contrato');
                        setContractForm((prev) => ({
                          ...prev,
                          contractNumber: data.contractNumber || prev.contractNumber,
                          title: data.objectDescription || prev.title,
                          clientName: data.clientName || prev.clientName,
                          clientNit: data.clientNit || prev.clientNit,
                          contractValueCOP: Number(data.baseValueCOP) || prev.contractValueCOP,
                          advancePercentage: Number(data.advancePercentage) || prev.advancePercentage,
                          retentionPercentage: Number(data.retentionPercentage) || prev.retentionPercentage,
                          startDate: data.startDate || prev.startDate,
                          endDate: data.endDate || prev.endDate,
                          isConsortium: typeof data.isConsortium === 'boolean' ? data.isConsortium : prev.isConsortium,
                          consortiumName: data.consortiumName || prev.consortiumName,
                          intecknoParticipationPct: Number(data.consortiumSharePct) || prev.intecknoParticipationPct,
                        }));
                        setAiStatusMsg('Datos extraídos del documento. Revisa y guarda.');
                      } catch (err: any) {
                        setAiStatusMsg(err?.message || 'No se pudo extraer con IA; completa manualmente.');
                      } finally {
                        setAiLoading(null);
                      }
                    }}
                  />
                </label>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#262B38] text-[#38BDF8] uppercase">
                  {editingContractStatus || 'Borrador'}
                </span>
              </div>
            </div>
            {aiStatusMsg && <div className="text-[11px] text-[#38BDF8] font-semibold">{aiStatusMsg}</div>}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Número de Contrato</label>
                <input
                  type="text"
                  value={contractForm.contractNumber}
                  onChange={(e) => setContractForm({ ...contractForm, contractNumber: e.target.value })}
                  placeholder="Ej. CTR-2026-002"
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl font-mono text-white outline-none"
                  required
                />
              </div>
              <div>
                <CreatableSelect
                  label="Modalidad Contractual"
                  value={contractForm.modality}
                  onChange={(v) => setContractForm({ ...contractForm, modality: (v || 'global') as ContractModality })}
                  options={Object.entries(CONTRACT_MODALITY_LABELS).map(([k, lbl]) => ({ id: k, name: lbl }))}
                  placeholder="Seleccionar modalidad..."
                  allowCustomText={false}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-300 mb-1">Objeto del Contrato</label>
                <input
                  type="text"
                  value={contractForm.title}
                  onChange={(e) => setContractForm({ ...contractForm, title: e.target.value })}
                  placeholder="Descripción oficial del alcance contractual"
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Cliente / Contratante</label>
                <input
                  type="text"
                  value={contractForm.clientName}
                  onChange={(e) => setContractForm({ ...contractForm, clientName: e.target.value })}
                  placeholder="Nombre entidad o empresa"
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">NIT Cliente / Contratante</label>
                <input
                  type="text"
                  value={contractForm.clientNit}
                  onChange={(e) => setContractForm({ ...contractForm, clientNit: e.target.value })}
                  placeholder="Ej. 890.905.211-1"
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl font-mono text-white outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <CreatableSelect
                  label="Proyecto Vinculado (Opcional)"
                  value={contractForm.projectId}
                  onChange={(val) => {
                    const p = projects.find((x) => x.id === val);
                    setContractForm({
                      ...contractForm,
                      projectId: val,
                      clientName: contractForm.clientName || p?.clientName || '',
                      clientNit: contractForm.clientNit || p?.clientNit || '',
                    });
                  }}
                  options={projects.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}` }))}
                  placeholder="Seleccionar proyecto..."
                  isClearable={true}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Valor Contractual (COP)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatCopInput(contractForm.contractValueCOP)}
                  placeholder="$ 0"
                  onChange={(e) =>
                    setContractForm({ ...contractForm, contractValueCOP: parseCopInput(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl font-bold text-right text-white outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">% Anticipo</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={contractForm.advancePercentage || ''}
                    placeholder="0"
                    onChange={(e) =>
                      setContractForm({ ...contractForm, advancePercentage: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-right text-white outline-none"
                  />
                  <div className="flex gap-1 mt-1">
                    {[0, 20, 30, 50].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setContractForm({ ...contractForm, advancePercentage: pct })}
                        className="px-1.5 py-0.5 rounded bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-[10px] font-bold cursor-pointer"
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">% Retegarantía</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={contractForm.retentionPercentage || ''}
                    placeholder="0"
                    onChange={(e) =>
                      setContractForm({ ...contractForm, retentionPercentage: Number(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-right text-white outline-none"
                  />
                  <div className="flex gap-1 mt-1">
                    {[0, 5, 10].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setContractForm({ ...contractForm, retentionPercentage: pct })}
                        className="px-1.5 py-0.5 rounded bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-[10px] font-bold cursor-pointer"
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Fecha Inicio</label>
                <input
                  type="date"
                  value={contractForm.startDate}
                  onChange={(e) => setContractForm({ ...contractForm, startDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Fecha Terminación</label>
                <input
                  type="date"
                  value={contractForm.endDate}
                  onChange={(e) => setContractForm({ ...contractForm, endDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                />
                <div className="flex gap-1 mt-1">
                  {[30, 60, 90, 180, 365].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => {
                        const base = contractForm.startDate
                          ? new Date(`${contractForm.startDate}T00:00:00`)
                          : new Date();
                        base.setDate(base.getDate() + days);
                        setContractForm({ ...contractForm, endDate: base.toISOString().split('T')[0] });
                      }}
                      className="px-1.5 py-0.5 rounded bg-[#262B38] hover:bg-[#323846] text-[#F97316] text-[10px] font-bold cursor-pointer"
                    >
                      {days}d
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {(() => {
              const val = Number(contractForm.contractValueCOP) || 0;
              const ant = Math.round(val * ((Number(contractForm.advancePercentage) || 0) / 100));
              const ret = Math.round(val * ((Number(contractForm.retentionPercentage) || 0) / 100));
              const neto = Math.max(0, val - ant - ret);
              return (
                <div className="p-3 rounded-xl bg-[#161920] text-[11px] flex flex-wrap gap-4 text-slate-300">
                  <span>Anticipo: <strong className="text-white">${ant.toLocaleString('es-CO')}</strong></span>
                  <span>Retegarantía: <strong className="text-white">${ret.toLocaleString('es-CO')}</strong></span>
                  <span>Neto por avance: <strong className="text-emerald-400">${neto.toLocaleString('es-CO')}</strong></span>
                </div>
              );
            })()}

            <div className="p-3 rounded-xl bg-[#161920] space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={contractForm.isConsortium}
                    onChange={(e) => setContractForm({ ...contractForm, isConsortium: e.target.checked })}
                  />
                  <span>Ejecutado en Consorcio o Unión Temporal</span>
                </label>
                {contractForm.isConsortium && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      isConsortiumPctValid ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    Suma Participación: {consortiumTotalPct}% {isConsortiumPctValid ? '✓' : '(Debe ser 100%)'}
                  </span>
                )}
              </div>

              {contractForm.isConsortium && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={contractForm.consortiumName}
                      onChange={(e) => setContractForm({ ...contractForm, consortiumName: e.target.value })}
                      placeholder="Nombre Consorcio / UT"
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg text-[#0B1E38] bg-white"
                    />
                    <input
                      type="text"
                      value={contractForm.consortiumNit}
                      onChange={(e) => setContractForm({ ...contractForm, consortiumNit: e.target.value })}
                      placeholder="NIT Temporal DIAN Consorcio / UT"
                      className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-mono text-[#0B1E38] bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200 text-xs">
                    <div className="col-span-5 font-bold text-[#00668F]">Inteckno S.A.S. (901.166.216-5)</div>
                    <div className="col-span-4">
                      <CreatableSelect
                        value={contractForm.intecknoRole}
                        onChange={(v) =>
                          setContractForm({ ...contractForm, intecknoRole: (v || 'lider') as 'lider' | 'miembro' })
                        }
                        options={[
                          { id: 'lider', name: 'Líder' },
                          { id: 'miembro', name: 'Miembro' },
                        ]}
                        allowCustomText={false}
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={contractForm.intecknoParticipationPct || ''}
                        placeholder="% Inteckno"
                        onChange={(e) =>
                          setContractForm({ ...contractForm, intecknoParticipationPct: Number(e.target.value) || 0 })
                        }
                        className="w-full px-2 py-1.5 text-xs bg-[#1E222B] rounded-lg text-right font-bold text-white outline-none"
                      />
                    </div>
                  </div>

                  {contractForm.extraMembers.map((member, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200">
                      <input
                        type="text"
                        value={member.partnerName}
                        onChange={(e) => handleUpdateMember(idx, { partnerName: e.target.value })}
                        placeholder="Razón Social Socio"
                        className="col-span-4 px-2 py-1.5 text-xs border border-slate-300 rounded-lg text-[#0B1E38]"
                      />
                      <input
                        type="text"
                        value={member.nit}
                        onChange={(e) => handleUpdateMember(idx, { nit: e.target.value })}
                        placeholder="NIT Socio"
                        className="col-span-3 px-2 py-1.5 text-xs border border-slate-300 rounded-lg font-mono text-[#0B1E38]"
                      />
                      <div className="col-span-2">
                        <CreatableSelect
                          value={member.role}
                          onChange={(v) => handleUpdateMember(idx, { role: (v || 'miembro') as 'lider' | 'miembro' })}
                          options={[
                            { id: 'lider', name: 'Líder' },
                            { id: 'miembro', name: 'Miembro' },
                          ]}
                          allowCustomText={false}
                        />
                      </div>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={member.participationPct || ''}
                        placeholder="%"
                        onChange={(e) => handleUpdateMember(idx, { participationPct: Number(e.target.value) || 0 })}
                        className="col-span-2 px-2 py-1.5 text-xs bg-[#1E222B] rounded-lg text-right font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(idx)}
                        className="col-span-1 p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer flex justify-center"
                        title="Quitar socio"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddMember}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#262B38] hover:bg-[#323846] text-[#38BDF8] text-[11px] font-bold cursor-pointer"
                  >
                    <Plus size={12} />
                    <span>Agregar Socio Consorciado</span>
                  </button>
                </div>
              )}
            </div>

            {!contractComplianceGate.allowed && (
              <div className="p-3.5 rounded-xl bg-rose-500/15 text-rose-200 space-y-2 text-xs">
                <div className="flex items-start gap-2">
                  <ShieldAlert size={16} className="text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5 flex-1">
                    <p className="font-bold text-rose-950">Compuerta SAGRILAFT / PTEE Bloqueada</p>
                    <p className="text-[11px] text-rose-800">{contractComplianceGate.reason}</p>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setIsContractModalOpen(false);
                      navigateWithContext('cumplimiento', 'open_sagrilaft', {
                        entityId: contractComplianceGate.targetKey,
                        entityName: contractComplianceGate.targetName,
                      });
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                  >
                    <span>Ir a Debida Diligencia (SAGRILAFT)</span>
                    <ExternalLink size={12} />
                  </button>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsContractModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#262B38] text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!isConsortiumPctValid}
                className="px-5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
              >
                Guardar Contrato
              </button>
            </div>
          </form>
        </div>
      )}

      {isPolicyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form onSubmit={onCreatePolicy} className="bg-[#1E222B] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-base font-extrabold text-white">Registrar / Editar Póliza Contractual</h3>
              <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F97316] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Sparkles size={12} />
                <span>{aiLoading === 'poliza' ? 'Analizando...' : 'Autocompletar con IA'}</span>
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      setAiLoading('poliza');
                      const data = await extractLegalDocumentWithAI(file, 'poliza');
                      setPolicyForm((prev) => ({
                        ...prev,
                        pendingFile: file,
                        policyNumber: data.policyNumber || prev.policyNumber,
                        insurerName: data.insurer || prev.insurerName,
                        policyType: (data.policyType || prev.policyType) as ContractPolicyType,
                        porcentajeAmparo: Number(data.coveragePercentage) || prev.porcentajeAmparo,
                        insuredAmountCOP: Number(data.insuredAmountCOP) || prev.insuredAmountCOP,
                        valorPrimaCOP: Number(data.premiumAmountCOP) || prev.valorPrimaCOP,
                        issueDate: data.issueDate || prev.issueDate,
                        expiryDate: data.expiryDate || prev.expiryDate,
                      }));
                    } finally {
                      setAiLoading(null);
                    }
                  }}
                />
              </label>
            </div>
            <CreatableSelect
              label="Contrato"
              value={policyForm.contractId}
              onChange={(v) => {
                const ctr = contracts.find((c) => c.id === v);
                setPolicyForm({
                  ...policyForm,
                  contractId: v,
                  beneficiaryName: policyForm.beneficiaryName || ctr?.clientName || '',
                });
              }}
              options={contracts.map((c) => ({ id: c.id, name: `${c.contractNumber} — ${c.title}` }))}
              placeholder="Seleccionar contrato..."
              isClearable={true}
            />
            <div className="grid grid-cols-2 gap-3">
              <CreatableSelect
                label="Tipo de Amparo Legal"
                value={policyForm.policyType}
                onChange={(v) => {
                  const nextType = (v || 'cumplimiento') as ContractPolicyType;
                  const pctMap: Record<ContractPolicyType, number> = {
                    seriedad: 10,
                    cumplimiento: 20,
                    buen_manejo_anticipo: 100,
                    salarios_prestaciones: 10,
                    estabilidad_obra: 20,
                    calidad_servicio: 20,
                    rce: 10,
                  };
                  const pct = pctMap[nextType] ?? 20;
                  const ctr = contracts.find((c) => c.id === policyForm.contractId);
                  const base = Number(ctr?.contractValueCOP) || 0;
                  setPolicyForm({
                    ...policyForm,
                    policyType: nextType,
                    porcentajeAmparo: pct,
                    insuredAmountCOP: base > 0 ? Math.round(base * (pct / 100)) : policyForm.insuredAmountCOP,
                  });
                }}
                options={Object.entries(POLICY_TYPE_LABELS).map(([k, lbl]) => ({ id: k, name: lbl }))}
                placeholder="Amparo..."
                allowCustomText={false}
              />
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">N° Póliza</label>
                <input
                  type="text"
                  value={policyForm.policyNumber}
                  onChange={(e) => setPolicyForm({ ...policyForm, policyNumber: e.target.value })}
                  placeholder="N° Póliza"
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl font-mono text-white outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Aseguradora</label>
                <input
                  type="text"
                  list="colombia-insurers"
                  value={policyForm.insurerName === 'Por asignar aseguradora' ? '' : policyForm.insurerName}
                  onChange={(e) => setPolicyForm({ ...policyForm, insurerName: e.target.value })}
                  placeholder="Por asignar aseguradora (Seguros SURA, Bolívar, Estado...)"
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                />
                <datalist id="colombia-insurers">
                  <option value="Seguros SURA" />
                  <option value="Seguros del Estado" />
                  <option value="Seguros Bolívar" />
                  <option value="Liberty Seguros" />
                  <option value="AXA Colpatria" />
                  <option value="Seguros Mundial" />
                  <option value="La Previsora" />
                  <option value="Aseguradora Confianza" />
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Beneficiario / Entidad Asegurada</label>
                <input
                  type="text"
                  value={policyForm.beneficiaryName || ''}
                  onChange={(e) => setPolicyForm({ ...policyForm, beneficiaryName: e.target.value })}
                  placeholder="Entidad contratante"
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">% de Amparo</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={policyForm.porcentajeAmparo ?? ''}
                  placeholder="20"
                  onChange={(e) => {
                    const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                    const ctr = contracts.find((c) => c.id === policyForm.contractId);
                    const base = Number(ctr?.contractValueCOP) || 0;
                    setPolicyForm({
                      ...policyForm,
                      porcentajeAmparo: pct,
                      insuredAmountCOP: base > 0 ? Math.round(base * (pct / 100)) : policyForm.insuredAmountCOP,
                    });
                  }}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-right font-bold text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Valor Asegurado (COP)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatCopInput(policyForm.insuredAmountCOP)}
                  placeholder="$ 0"
                  onChange={(e) =>
                    setPolicyForm({ ...policyForm, insuredAmountCOP: parseCopInput(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-right font-bold text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Valor Prima Pagada (COP)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatCopInput(policyForm.valorPrimaCOP)}
                  placeholder="$ 0"
                  onChange={(e) =>
                    setPolicyForm({ ...policyForm, valorPrimaCOP: parseCopInput(e.target.value) })
                  }
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-right font-bold text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Fecha de Expedición</label>
                <input
                  type="date"
                  value={policyForm.issueDate || ''}
                  onChange={(e) => setPolicyForm({ ...policyForm, issueDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Inicio Vigencia</label>
                <input
                  type="date"
                  value={policyForm.startDate}
                  onChange={(e) => setPolicyForm({ ...policyForm, startDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Vencimiento</label>
                <input
                  type="date"
                  value={policyForm.expiryDate}
                  onChange={(e) => setPolicyForm({ ...policyForm, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPolicyModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#262B38] text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button type="submit" className="px-5 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white text-xs font-bold cursor-pointer">
                Guardar Póliza
              </button>
            </div>
          </form>
        </div>
      )}

      {isAddendumModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form onSubmit={onApproveAddendum} className="bg-[#1E222B] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-base font-extrabold text-white">Aprobar Otrosí / Orden de Cambio</h3>
            {!canApproveAddendum && (
              <div className="p-3 rounded-xl bg-amber-500/15 text-amber-300 text-xs font-semibold">
                Separación de Funciones (SoD): Solo Gerencia General, Administrativa, Proyectos, Coord. Administrativo o Admin Sistemas pueden aprobar Otrosíes.
              </div>
            )}
            <CreatableSelect
              label="Contrato"
              value={addendumForm.contractId}
              onChange={(v) => setAddendumForm({ ...addendumForm, contractId: v })}
              options={contracts.map((c) => ({ id: c.id, name: `${c.contractNumber} — ${c.title}` }))}
              placeholder="Seleccionar contrato..."
              isClearable={true}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Código del Otrosí</label>
                <input
                  type="text"
                  value={addendumForm.code}
                  onChange={(e) => setAddendumForm({ ...addendumForm, code: e.target.value })}
                  placeholder="Código (Ej. OTROSI-01)"
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl font-mono text-white outline-none"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Tipo de Modificación</label>
                <CreatableSelect
                  value={addendumForm.type}
                  onChange={(v) => setAddendumForm({ ...addendumForm, type: (v || 'valor') as ContractAddendum['type'] })}
                  options={[
                    { id: 'valor', name: 'Adición en Valor' },
                    { id: 'plazo', name: 'Prórroga en Plazo' },
                    { id: 'ambos', name: 'Valor y Plazo' },
                    { id: 'alcance', name: 'Cambio de Alcance' },
                  ]}
                  allowCustomText={false}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-300 mb-1">Título / Motivo del Otrosí</label>
              <input
                type="text"
                value={addendumForm.title}
                onChange={(e) => setAddendumForm({ ...addendumForm, title: e.target.value })}
                placeholder="Título / Motivo del Otrosí"
                className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Adición / Delta Valor (COP)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={formatCopInput(addendumForm.valueDeltaCOP)}
                  placeholder="$ 0"
                  onChange={(e) => setAddendumForm({ ...addendumForm, valueDeltaCOP: parseCopInput(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-right font-bold text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Días Prórroga</label>
                <input
                  type="number"
                  min={0}
                  value={addendumForm.diasProrroga || ''}
                  placeholder="0"
                  onChange={(e) => {
                    const days = Math.max(0, Number(e.target.value) || 0);
                    const ctr = contracts.find((c) => c.id === addendumForm.contractId);
                    const base = ctr?.endDate ? new Date(`${ctr.endDate}T00:00:00`) : new Date();
                    base.setDate(base.getDate() + days);
                    setAddendumForm({
                      ...addendumForm,
                      diasProrroga: days,
                      newEndDate: days > 0 ? base.toISOString().split('T')[0] : addendumForm.newEndDate,
                    });
                  }}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-right font-bold text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">Nueva Fecha Terminación</label>
                <input
                  type="date"
                  value={addendumForm.newEndDate}
                  onChange={(e) => setAddendumForm({ ...addendumForm, newEndDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-[#262B38] rounded-xl text-white outline-none"
                />
              </div>
            </div>
            {(() => {
              const target = contracts.find((c) => c.id === addendumForm.contractId);
              if (!target) return null;
              const nextVal = (Number(target.contractValueCOP) || 0) + (Number(addendumForm.valueDeltaCOP) || 0);
              const nextEnd = addendumForm.newEndDate || target.endDate;
              const activePols = (target.policies || []).filter((p) => p.status !== 'vencida').length;
              return (
                <div className="p-3 rounded-xl bg-[#161920] text-[11px] space-y-1 text-slate-300">
                  <div className="font-bold text-[#38BDF8]">Vista Previa de Impacto</div>
                  <div>Nuevo valor vigente: <strong className="text-white">${nextVal.toLocaleString('es-CO')} COP</strong></div>
                  <div>Nueva fecha fin: <strong className="text-white">{nextEnd || 'Sin definir'}</strong></div>
                  <div>Pólizas que pasarán a Requiere Ampliación: <strong className="text-[#F97316]">{activePols}</strong></div>
                </div>
              );
            })()}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAddendumModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#262B38] text-xs font-bold text-slate-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!canApproveAddendum}
                className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer"
              >
                Aprobar Otrosí
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
