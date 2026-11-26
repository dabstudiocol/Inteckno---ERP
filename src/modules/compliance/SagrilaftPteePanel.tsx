import React, { useState } from 'react';
import { ShieldCheck, Plus, CheckCircle2, XCircle, Search } from 'lucide-react';
import { saveGranularRecord } from '../../core/services/bloqueB2Repositories';
import { ManualAuditedScreeningProvider } from '../../core/services/complianceGateService';
import { useErp } from '../../core/storage/erpStore';
import type {
  BeneficialOwner,
  CounterpartyType,
  DueDiligenceRecord,
  DueDiligenceStatus,
  RestrictiveListName,
} from '../../types/compliance';

const RESTRICTIVE_LISTS: RestrictiveListName[] = [
  'OFAC',
  'ONU',
  'PROCURADURIA',
  'CONTRALORIA',
  'POLICIA',
];

const screeningProvider = new ManualAuditedScreeningProvider();

interface SagrilaftPteePanelProps {
  records: DueDiligenceRecord[];
}

export const SagrilaftPteePanel: React.FC<SagrilaftPteePanelProps> = ({ records }) => {
  const { currentUser, notify } = useErp();
  const canApproveOrReject = ['oficial_cumplimiento', 'admin_sistemas', 'gerente_general'].includes(
    currentUser.role
  );

  const [showForm, setShowForm] = useState(false);
  const [entityName, setEntityName] = useState('');
  const [entityDocument, setEntityDocument] = useState('');
  const [counterpartyType, setCounterpartyType] = useState<CounterpartyType>('supplier');
  const [originOfFundsDeclared, setOriginOfFundsDeclared] = useState(false);
  const [originOfFundsNotes, setOriginOfFundsNotes] = useState('');
  const [selectedLists, setSelectedLists] = useState<RestrictiveListName[]>([
    'OFAC',
    'ONU',
    'PROCURADURIA',
    'CONTRALORIA',
    'POLICIA',
  ]);
  const [evidenceRef, setEvidenceRef] = useState('');

  // Beneficiario final
  const [ownerName, setOwnerName] = useState('');
  const [ownerIdType, setOwnerIdType] = useState('CC');
  const [ownerIdNumber, setOwnerIdNumber] = useState('');
  const [ownerPct, setOwnerPct] = useState(0);
  const [ownerIsPep, setOwnerIsPep] = useState(false);
  const [owners, setOwners] = useState<BeneficialOwner[]>([]);

  const handleAddOwner = () => {
    if (!ownerName.trim() || !ownerIdNumber.trim()) return;
    setOwners((prev) => [
      ...prev,
      {
        name: ownerName.trim(),
        idType: ownerIdType,
        idNumber: ownerIdNumber.trim(),
        ownershipPct: Number(ownerPct) || 0,
        isPep: ownerIsPep,
      },
    ]);
    setOwnerName('');
    setOwnerIdNumber('');
    setOwnerPct(0);
    setOwnerIsPep(false);
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityName.trim() || !entityDocument.trim()) return;
    try {
      const screeningChecks = await screeningProvider.runScreening({
        entityName: entityName.trim(),
        entityDocument: entityDocument.trim(),
        lists: selectedLists,
        actorName: currentUser.name,
        evidenceRef: evidenceRef.trim() || undefined,
      });

      const id = `DD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const hasPep = owners.some((o) => o.isPep);
      const record: DueDiligenceRecord = {
        id,
        entityId: entityDocument.trim(),
        entityName: entityName.trim(),
        entityDocument: entityDocument.trim(),
        counterpartyType,
        status: 'PENDIENTE',
        beneficialOwners: owners,
        originOfFundsDeclared,
        originOfFundsNotes: originOfFundsNotes.trim() || undefined,
        screeningChecks,
        riskLevel: hasPep ? 'alto' : 'bajo',
        createdBy: currentUser.name,
        createdAt: new Date().toISOString(),
      };

      await saveGranularRecord(
        'compliance_due_diligence',
        record,
        currentUser.name,
        'due_diligence_created',
        currentUser.id
      );

      setEntityName('');
      setEntityDocument('');
      setOriginOfFundsDeclared(false);
      setOriginOfFundsNotes('');
      setEvidenceRef('');
      setOwners([]);
      setShowForm(false);
      notify('success', 'Debida Diligencia Creada', `Registro ${id} en estado PENDIENTE.`);
    } catch (err: any) {
      notify('urgent', 'Error Creando Debida Diligencia', err?.message || 'Error inesperado.');
    }
  };

  const handleTransition = async (record: DueDiligenceRecord, nextStatus: DueDiligenceStatus) => {
    if ((nextStatus === 'APROBADO' || nextStatus === 'RECHAZADO') && !canApproveOrReject) {
      notify(
        'urgent',
        'Segregación de Funciones (SoD)',
        'Solo el Oficial de Cumplimiento, Administrador TI o Gerencia General pueden aprobar o rechazar.'
      );
      return;
    }

    try {
      const now = new Date();
      const oneYearLater = new Date(now.getTime());
      oneYearLater.setUTCFullYear(oneYearLater.getUTCFullYear() + 1);

      const updated: DueDiligenceRecord = {
        ...record,
        status: nextStatus,
        reviewedBy: currentUser.name,
        reviewedAt: now.toISOString(),
        expiresAt: nextStatus === 'APROBADO' ? oneYearLater.toISOString().slice(0, 10) : record.expiresAt,
      };
      await saveGranularRecord(
        'compliance_due_diligence',
        updated,
        currentUser.name,
        `due_diligence_${nextStatus.toLowerCase()}`,
        currentUser.id
      );
      notify('success', 'Estado Actualizado', `${record.entityName} marcado como ${nextStatus}.`);
    } catch (err: any) {
      notify('urgent', 'Error Actualizando Estado', err?.message || 'Error inesperado.');
    }
  };

  const toggleList = (list: RestrictiveListName) => {
    setSelectedLists((prev) =>
      prev.includes(list) ? prev.filter((item) => item !== list) : [...prev, list]
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Debida Diligencia SAGRILAFT / PTEE</h3>
          <p className="text-xs text-slate-500">
            Validación de contrapartes, beneficiarios finales, origen de fondos y listas restrictivas.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#00668F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0B1E38]"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva Debida Diligencia
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreateRecord} className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Contraparte</label>
              <input
                type="text"
                required
                value={entityName}
                onChange={(e) => setEntityName(e.target.value)}
                placeholder="Razón social o nombre"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">NIT / Documento</label>
              <input
                type="text"
                required
                value={entityDocument}
                onChange={(e) => setEntityDocument(e.target.value)}
                placeholder="900123456-1"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Tipo de Contraparte</label>
              <select
                value={counterpartyType}
                onChange={(e) => setCounterpartyType(e.target.value as CounterpartyType)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="supplier">Proveedor</option>
                <option value="client">Cliente</option>
                <option value="consortium">Consorcio / Aliado</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
            <p className="text-xs font-bold text-slate-800">Beneficiarios Finales ({owners.length})</p>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Nombre completo"
                className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={ownerIdNumber}
                onChange={(e) => setOwnerIdNumber(e.target.value)}
                placeholder="Documento"
                className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={ownerPct || ''}
                onChange={(e) => setOwnerPct(Number(e.target.value))}
                placeholder="% Participación"
                className="rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={ownerIsPep}
                  onChange={(e) => setOwnerIsPep(e.target.checked)}
                />
                Es PEP
              </label>
              <button
                type="button"
                onClick={handleAddOwner}
                className="rounded bg-slate-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-900"
              >
                Agregar Beneficiario
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={originOfFundsDeclared}
                  onChange={(e) => setOriginOfFundsDeclared(e.target.checked)}
                />
                Declaración de Origen Lícito de Fondos Verificada
              </label>
              <input
                type="text"
                value={originOfFundsNotes}
                onChange={(e) => setOriginOfFundsNotes(e.target.value)}
                placeholder="Observaciones / soporte de origen de fondos"
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
              <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-[#00668F]" />
                Consulta en Listas Restrictivas
              </p>
              <div className="flex flex-wrap gap-2">
                {RESTRICTIVE_LISTS.map((list) => (
                  <label key={list} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedLists.includes(list)}
                      onChange={() => toggleList(list)}
                    />
                    {list}
                  </label>
                ))}
              </div>
              <input
                type="text"
                value={evidenceRef}
                onChange={(e) => setEvidenceRef(e.target.value)}
                placeholder="Referencia / URL de evidencia PDF o certificado"
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
              Cancelar
            </button>
            <button type="submit" className="rounded-lg bg-[#0B1E38] px-4 py-1.5 text-xs font-bold text-white">
              Radicar Debida Diligencia
            </button>
          </div>
        </form>
      )}

      {records.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
          No existen expedientes de Debida Diligencia SAGRILAFT/PTEE registrados.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full table-fixed text-left text-xs">
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="px-3 py-2.5 font-bold">Contraparte</th>
                <th className="w-32 px-3 py-2.5 font-bold">NIT / Doc</th>
                <th className="w-24 px-3 py-2.5 font-bold">Tipo</th>
                <th className="w-28 px-3 py-2.5 font-bold">Estado</th>
                <th className="w-28 px-3 py-2.5 font-bold">Vigencia</th>
                <th className="w-44 px-3 py-2.5 font-bold">Decisión Oficial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-semibold text-slate-900">{rec.entityName}</td>
                  <td className="px-3 py-2.5 font-mono text-slate-700">{rec.entityDocument}</td>
                  <td className="px-3 py-2.5 text-slate-600">{rec.counterpartyType}</td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        rec.status === 'APROBADO'
                          ? 'bg-emerald-100 text-emerald-800'
                          : rec.status === 'RECHAZADO' || rec.status === 'ALERTA'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-slate-600">{rec.expiresAt || '—'}</td>
                  <td className="px-3 py-2.5">
                    {canApproveOrReject ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTransition(rec, 'APROBADO')}
                          className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          Aprobar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTransition(rec, 'RECHAZADO')}
                          className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                        >
                          <XCircle className="h-3 w-3" />
                          Rechazar
                        </button>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <ShieldCheck className="h-3 w-3" /> Solo Oficialía
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
