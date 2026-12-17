import React, { useState } from 'react';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { ShieldCheck, Plus, CheckCircle2, XCircle, Search, Eye, Trash2 } from 'lucide-react';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { saveGranularRecord, softDeleteGranularDoc, uploadInventoryDocument } from '../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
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
  const { currentUser, notify, partners, employees = [] } = useErp();
  const [nivelRiesgo, setNivelRiesgo] = useState<'Bajo' | 'Medio' | 'Alto'>('Bajo');
  const [tipoDebidaDiligencia, setTipoDebidaDiligencia] = useState<'ordinaria' | 'intensificada'>('ordinaria');
  const [conceptoOficial, setConceptoOficial] = useState<'Aprobado' | 'En Monitoreo' | 'Rechazado'>('Aprobado');
  const [sagrilaftFile, setSagrilaftFile] = useState<File | null>(null);
  const [rutFile, setRutFile] = useState<File | null>(null);
  const [camaraFile, setCamaraFile] = useState<File | null>(null);
  const [listasFile, setListasFile] = useState<File | null>(null);
  const [origenFile, setOrigenFile] = useState<File | null>(null);
  const [conflictoInteres, setConflictoInteres] = useState(false);
  const [detalleConflictoInteres, setDetalleConflictoInteres] = useState('');
  const [esIntermediarioEstado, setEsIntermediarioEstado] = useState(false);
  const [renewTarget, setRenewTarget] = useState<DueDiligenceRecord | null>(null);
  const [nextVersion, setNextVersion] = useState(1);
  const [editingDdId, setEditingDdId] = useState<string | null>(null);
  const [inheritedUrls, setInheritedUrls] = useState<{
    rutUrl?: string;
    camaraComercioUrl?: string;
    certificadoListasUrl?: string;
    declaracionOrigenUrl?: string;
  }>({});
  const [fechaConsultaListas, setFechaConsultaListas] = useState(() => new Date().toISOString().slice(0, 16));
  const [sinBeneficiariosMayor5, setSinBeneficiariosMayor5] = useState(false);
  const [autorizacionHabeasData, setAutorizacionHabeasData] = useState(false);
  const [ddFilter, setDdFilter] = useState<'Todos' | 'Vigentes' | 'Por Vencer' | 'Vencidos' | 'En Revisión' | 'Histórico'>('Todos');
  const canApproveOrReject = ['oficial_cumplimiento', 'admin_sistemas', 'gerente_general'].includes(
    currentUser.role
  );
  const canDeleteDd = currentUser.role === 'admin_sistemas' || currentUser.role === 'gerente_general';
  const [deleteTarget, setDeleteTarget] = useState<DueDiligenceRecord | null>(null);
  const [rejectTarget, setRejectTarget] = useState<DueDiligenceRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');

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
  const [ownerCountry, setOwnerCountry] = useState('Colombia');
  const [ownerPct, setOwnerPct] = useState(0);
  const [ownerIsPep, setOwnerIsPep] = useState(false);
  const [owners, setOwners] = useState<BeneficialOwner[]>([]);

  const handleAddOwner = () => {
    if (!ownerName.trim() || !ownerIdNumber.trim()) return;
    const nextPct = Number(ownerPct) || 0;
    const currentTotal = owners.reduce((acc, o) => acc + (Number(o.ownershipPct) || 0), 0);
    if (currentTotal + nextPct > 100) {
      notify('warning', 'Porcentaje excedido', 'La suma de % Participación de los beneficiarios no puede superar 100%.');
      return;
    }
    const trimmedCountry = ownerCountry.trim() || 'Colombia';
    const isForeign = trimmedCountry.toLowerCase() !== 'colombia';
    setOwners((prev) => [
      ...prev,
      {
        name: ownerName.trim(),
        idType: ownerIdType,
        documentType: ownerIdType,
        idNumber: ownerIdNumber.trim(),
        country: trimmedCountry,
        ownershipPct: nextPct,
        isPep: ownerIsPep,
      },
    ]);
    if (ownerIsPep || isForeign) {
      setNivelRiesgo('Alto');
      setTipoDebidaDiligencia('intensificada');
    }
    setOwnerName('');
    setOwnerIdNumber('');
    setOwnerCountry('Colombia');
    setOwnerPct(0);
    setOwnerIsPep(false);
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entityName.trim() || !entityDocument.trim()) {
      notify('warning', 'Campos requeridos', 'Selecciona o ingresa la Contraparte y su NIT/Documento.');
      return;
    }
    try {
      const screeningChecks = await screeningProvider.runScreening({
        entityName: entityName.trim(),
        entityDocument: entityDocument.trim(),
        lists: selectedLists,
        actorName: currentUser.name,
        evidenceRef: evidenceRef.trim() || undefined,
      });

      const id = editingDdId || `DD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const hasPep = owners.some((o) => o.isPep);
      const isIntensificada = tipoDebidaDiligencia === 'intensificada' || nivelRiesgo === 'Alto' || hasPep;
      const effectiveTipoDd: 'ordinaria' | 'intensificada' = isIntensificada ? 'intensificada' : 'ordinaria';
      const effectiveNivelRiesgo = hasPep ? 'Alto' : nivelRiesgo;
      const isAutoApproved = currentUser.role === 'admin_sistemas' || currentUser.role === 'gerente_general';

      const expDate = new Date();
      expDate.setFullYear(expDate.getFullYear() + (isIntensificada ? 1 : 2));
      const expiresAt = expDate.toISOString().slice(0, 10);

      let urlArchivo = '';
      let storagePath = '';
      if (sagrilaftFile) {
        const up = await uploadInventoryDocument(`cumplimiento/sagrilaft/${id}`, sagrilaftFile);
        urlArchivo = up.urlArchivo;
        storagePath = up.storagePath;
      }
      const rutUrl = rutFile ? (await uploadInventoryDocument(`cumplimiento/sagrilaft/${id}/rut`, rutFile)).urlArchivo : (inheritedUrls.rutUrl || '');
      const camaraComercioUrl = camaraFile ? (await uploadInventoryDocument(`cumplimiento/sagrilaft/${id}/camara`, camaraFile)).urlArchivo : (inheritedUrls.camaraComercioUrl || '');
      const certificadoListasUrl = listasFile ? (await uploadInventoryDocument(`cumplimiento/sagrilaft/${id}/listas`, listasFile)).urlArchivo : (inheritedUrls.certificadoListasUrl || '');
      const declaracionOrigenUrl = origenFile ? (await uploadInventoryDocument(`cumplimiento/sagrilaft/${id}/origen`, origenFile)).urlArchivo : (inheritedUrls.declaracionOrigenUrl || '');

      const record: DueDiligenceRecord = {
        id,
        entityId: entityDocument.trim(),
        entityName: entityName.trim(),
        entityDocument: entityDocument.trim(),
        counterpartyType,
        status: isAutoApproved ? 'APROBADO' : 'EN_REVISION',
        beneficialOwners: owners,
        originOfFundsDeclared,
        originOfFundsNotes: originOfFundsNotes.trim() || undefined,
        screeningChecks,
        riskLevel: hasPep ? 'alto' : effectiveNivelRiesgo === 'Alto' ? 'alto' : effectiveNivelRiesgo === 'Medio' ? 'medio' : 'bajo',
        tipoDebidaDiligencia: effectiveTipoDd,
        fechaConsultaListas: fechaConsultaListas ? new Date(fechaConsultaListas).toISOString() : new Date().toISOString(),
        autorizacionHabeasData,
        ...(owners.length === 0 && sinBeneficiariosMayor5 ? { sinBeneficiariosMayor5: true } : {}),
        conflictoInteres,
        ...(conflictoInteres && detalleConflictoInteres.trim() ? { detalleConflictoInteres: detalleConflictoInteres.trim() } : {}),
        esIntermediarioEstado,
        expiresAt,
        ...(rutUrl ? { rutUrl } : {}),
        ...(camaraComercioUrl ? { camaraComercioUrl } : {}),
        ...(certificadoListasUrl ? { certificadoListasUrl } : {}),
        ...(declaracionOrigenUrl ? { declaracionOrigenUrl } : {}),
        createdBy: currentUser.name,
        createdAt: new Date().toISOString(),
        version: nextVersion,
      };

      const res = await saveGranularRecord(
        COLECCIONES_V3.debidaDiligencia,
        JSON.parse(JSON.stringify({
          ...record,
          nivelRiesgo: effectiveNivelRiesgo,
          fechaVigencia: expiresAt,
          conceptoOficial,
          ...(urlArchivo ? { urlArchivo, storagePath } : {}),
        })),
        currentUser.name,
        'due_diligence_created',
        currentUser.id
      );
      if (res && res.ok === false) {
        notify('urgent', 'Error al guardar expediente', res.userMessage || 'Error en Firestore');
        return;
      }
      if (String(counterpartyType).toLowerCase() !== 'empleado') {
        const normDoc = entityDocument.trim().toLowerCase();
        const exists = partners.some((p) => (p.taxId || '').trim().toLowerCase() === normDoc);
        if (!exists && normDoc) {
          void saveGranularRecord(
            COLECCIONES_V3.terceros,
            {
              id: `TER-${Date.now()}`,
              name: entityName.trim(),
              taxId: entityDocument.trim(),
              type: String(counterpartyType).toLowerCase() === 'cliente' ? 'client' : 'supplier',
              homologationStatus: 'PROSPECTO',
              isHomologatedLegal: false,
              isHomologatedTechnical: false,
              isDeleted: false,
            },
            currentUser.name,
            'auto_created_from_sagrilaft',
            currentUser.id
          );
        }
      }

      if (renewTarget) {
        await saveGranularRecord(
          COLECCIONES_V3.debidaDiligencia,
          JSON.parse(JSON.stringify({ ...renewTarget, status: 'HISTORICO' })),
          currentUser.name,
          'due_diligence_renewed',
          currentUser.id
        );
      }

      setEntityName('');
      setEntityDocument('');
      setOriginOfFundsDeclared(false);
      setOriginOfFundsNotes('');
      setEvidenceRef('');
      setConflictoInteres(false);
      setDetalleConflictoInteres('');
      setEsIntermediarioEstado(false);
      setRutFile(null);
      setCamaraFile(null);
      setListasFile(null);
      setOrigenFile(null);
      setRenewTarget(null);
      setNextVersion(1);
      setEditingDdId(null);
      setInheritedUrls({});
      setSinBeneficiariosMayor5(false);
      setAutorizacionHabeasData(false);
      setOwners([]);
      setShowForm(false);
      notify('success', 'Debida Diligencia Creada', `Registro ${id} en estado PENDIENTE.`);
    } catch (err: any) {
      notify('urgent', 'Error Creando Debida Diligencia', err?.message || 'Error inesperado.');
    }
  };

  const handleTransition = async (record: DueDiligenceRecord, nextStatus: DueDiligenceStatus, reason?: string) => {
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
        ...(reason ? { rejectionReason: reason } : {}),
        expiresAt: nextStatus === 'APROBADO' ? oneYearLater.toISOString().slice(0, 10) : record.expiresAt,
      };
      await saveGranularRecord(
        COLECCIONES_V3.debidaDiligencia,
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

  const handleRenewRecord = (rec: DueDiligenceRecord) => {
    setEditingDdId(null);
    setRenewTarget(rec);
    setNextVersion((rec.version || 1) + 1);
    setInheritedUrls({
      rutUrl: rec.rutUrl,
      camaraComercioUrl: rec.camaraComercioUrl,
      certificadoListasUrl: rec.certificadoListasUrl,
      declaracionOrigenUrl: rec.declaracionOrigenUrl,
    });
    setEntityName(rec.entityName);
    setEntityDocument(rec.entityDocument);
    setCounterpartyType(rec.counterpartyType);
    setOwners(rec.beneficialOwners || []);
    setConflictoInteres(Boolean(rec.conflictoInteres));
    setDetalleConflictoInteres(rec.detalleConflictoInteres || '');
    setEsIntermediarioEstado(Boolean(rec.esIntermediarioEstado));
    setNivelRiesgo(rec.riskLevel === 'alto' ? 'Alto' : rec.riskLevel === 'medio' ? 'Medio' : 'Bajo');
    setTipoDebidaDiligencia(rec.tipoDebidaDiligencia || 'ordinaria');
    setShowForm(true);
  };

  const handleEditRecord = (rec: DueDiligenceRecord) => {
    setRenewTarget(null);
    setEditingDdId(rec.id);
    setNextVersion(rec.version || 1);
    setInheritedUrls({
      rutUrl: rec.rutUrl,
      camaraComercioUrl: rec.camaraComercioUrl,
      certificadoListasUrl: rec.certificadoListasUrl,
      declaracionOrigenUrl: rec.declaracionOrigenUrl,
    });
    setEntityName(rec.entityName);
    setEntityDocument(rec.entityDocument);
    setCounterpartyType(rec.counterpartyType);
    setOwners(rec.beneficialOwners || []);
    setConflictoInteres(Boolean(rec.conflictoInteres));
    setDetalleConflictoInteres(rec.detalleConflictoInteres || '');
    setEsIntermediarioEstado(Boolean(rec.esIntermediarioEstado));
    setNivelRiesgo(rec.riskLevel === 'alto' ? 'Alto' : rec.riskLevel === 'medio' ? 'Medio' : 'Bajo');
    setTipoDebidaDiligencia(rec.tipoDebidaDiligencia || 'ordinaria');
    setAutorizacionHabeasData(Boolean(rec.autorizacionHabeasData));
    setShowForm(true);
  };

  const handleExportExpedientePdf = (rec: DueDiligenceRecord) => {
    const win = window.open('', '_blank', 'width=880,height=740');
    if (!win) return;
    const ownersHtml = (rec.beneficialOwners || []).length
      ? rec.beneficialOwners
          .map(
            (o) =>
              `<li>${o.name} — ${o.documentType || o.idType} ${o.idNumber} (${o.country || 'Colombia'}) · ${o.ownershipPct}% ${o.isPep ? '<strong>[PEP]</strong>' : ''}</li>`
          )
          .join('')
      : '<li>Sin beneficiarios finales registrados</li>';
    const livePartner = partners.find(
      (p) => p.id === (rec as any).entityId || (rec.entityName && p.name.toLowerCase() === rec.entityName.toLowerCase())
    );
    const liveName = livePartner?.name || rec.entityName;
    const liveDoc = livePartner?.taxId || rec.entityDocument;
    win.document.write(`
      <html>
        <head>
          <title>Expediente SAGRILAFT - ${liveName}</title>
          <style>
            @page { margin: 15mm; }
            body { font-family: Arial, sans-serif; color: #0f172a; padding: 24px; line-height: 1.45; }
            h1 { margin: 0; font-size: 18px; color: #0B1E38; }
            .sub { font-size: 12px; color: #475569; margin-bottom: 16px; }
            table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12px; }
            th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; vertical-align: top; }
            th { background: #f1f5f9; width: 220px; }
            .sig { margin-top: 42px; padding-top: 8px; border-top: 1px solid #475569; width: 320px; font-size: 11px; color: #334155; }
          </style>
        </head>
        <body>
          <h1>INTECKNO S.A.S. — EXPEDIENTE DEBIDA DILIGENCIA SAGRILAFT / PTEE</h1>
          <div class="sub">
            Expediente: <strong>${rec.id}</strong> (v${rec.version || 1}) · Estado: <strong>${rec.status}</strong><br/>
            Generado: ${new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' })} COT
          </div>
          <table>
            <tr><th>Contraparte / NIT</th><td>${liveName} (${liveDoc})</td></tr>
            <tr><th>Tipo / Nivel de Riesgo</th><td>${rec.tipoDebidaDiligencia || 'ordinaria'} · ${rec.riskLevel.toUpperCase()}</td></tr>
            <tr><th>Vigencia</th><td>${rec.expiresAt || 'N/D'}</td></tr>
            <tr><th>Beneficiarios Finales</th><td><ul>${ownersHtml}</ul></td></tr>
            <tr><th>Bloque PTEE</th><td>Conflicto de interés: ${rec.conflictoInteres ? `Sí (${rec.detalleConflictoInteres || 'Sin detalle'})` : 'No'} · Intermediario Estado: ${rec.esIntermediarioEstado ? 'Sí' : 'No'}</td></tr>
            <tr><th>Soportes en Storage</th><td>
              RUT: ${rec.rutUrl ? `Adjunto ✓ (<a href="${rec.rutUrl}" target="_blank">Ver</a>)` : 'No adjunto'}<br/>
              Cámara de Comercio: ${rec.camaraComercioUrl ? `Adjunto ✓ (<a href="${rec.camaraComercioUrl}" target="_blank">Ver</a>)` : 'No adjunto'}<br/>
              Listas Restrictivas: ${rec.certificadoListasUrl ? `Adjunto ✓ (<a href="${rec.certificadoListasUrl}" target="_blank">Ver</a>)` : 'No adjunto'}<br/>
              Origen de Fondos / PTEE: ${rec.declaracionOrigenUrl ? `Adjunto ✓ (<a href="${rec.declaracionOrigenUrl}" target="_blank">Ver</a>)` : 'No adjunto'}
            </td></tr>
            <tr><th>Listas Consultadas</th><td>${(rec.screeningChecks || []).map((c) => c.listName).join(', ') || 'N/D'}${rec.fechaConsultaListas ? ` (${new Date(rec.fechaConsultaListas).toLocaleString('es-CO', { timeZone: 'America/Bogota' })} COT)` : ''}</td></tr>
            <tr><th>Autorización Ley 1581</th><td>${rec.autorizacionHabeasData ? 'Verificada ✓' : 'No registrada'}</td></tr>
            <tr><th>${rec.status === 'RECHAZADO' ? 'Decisión / Rechazo Oficial' : 'Aprobación Oficial'}</th><td>${
              rec.status === 'RECHAZADO'
                ? `${rec.reviewedBy || 'Oficialía'} (${(rec.reviewedAt || '').slice(0, 10)})${rec.rejectionReason ? ` — Motivo: ${rec.rejectionReason}` : ''}`
                : rec.reviewedBy
                ? `${rec.reviewedBy} (${(rec.reviewedAt || '').slice(0, 10)})`
                : rec.status === 'APROBADO'
                ? 'Aprobado por: Dirección / Admin Sistemas'
                : 'Pendiente de aprobación'
            }</td></tr>
          </table>
          <div class="sig">Firma Oficial de Cumplimiento<br/>INTECKNO S.A.S.</div>
          <script>window.onload = () => window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#F8FAFC]">Debida Diligencia SAGRILAFT / PTEE</h3>
          <p className="text-xs text-[#94A3B8]">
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
        <form onSubmit={handleCreateRecord} className="space-y-4 rounded-2xl bg-[#161920] p-4">
          <div className="space-y-0.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
              1. Identificación y Perfil de Riesgo
            </h4>
            <p className="text-[11px] text-[#94A3B8]">
              Selecciona la contraparte (cliente, proveedor o contratista). El sistema calcula la vigencia automáticamente (1 año si es Riesgo Alto, 2 años si es Bajo/Medio).
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <CreatableSelect
                label="Contraparte"
                value={entityName}
                onChange={(val) => {
                  setEntityName(val);
                  if (counterpartyType === 'employee') {
                    const emp: any = employees.find((e: any) => (e.name || e.fullName || '').toLowerCase() === val.toLowerCase());
                    if (emp) setEntityDocument(emp.nationalId || emp.cedula || emp.documentId || '');
                  } else {
                    const found = partners.find((p) => p.name.toLowerCase() === val.toLowerCase());
                    if (found) setEntityDocument(found.taxId || found.nit || '');
                  }
                }}
                options={
                  counterpartyType === 'employee'
                    ? employees.map((e: any) => ({
                        id: e.id,
                        name: e.name || e.fullName || '',
                        code: e.nationalId || e.cedula || e.documentId || '',
                      }))
                    : partners.map((p) => ({ id: p.id, name: p.name, code: p.taxId || p.nit }))
                }
                allowCustomText={true}
                placeholder={counterpartyType === 'employee' ? 'Seleccionar colaborador o escribir...' : 'Seleccionar tercero o escribir...'}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#94A3B8]">NIT / Documento</label>
              <input
                type="text"
                required
                value={entityDocument}
                onChange={(e) => setEntityDocument(e.target.value)}
                placeholder="900123456-1"
                className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
              />
            </div>
            <div>
              <CreatableSelect
                label="Tipo de Contraparte"
                value={
                  counterpartyType === 'supplier'
                    ? 'Proveedor'
                    : counterpartyType === 'client'
                    ? 'Cliente'
                    : counterpartyType === 'employee'
                    ? 'Empleado'
                    : 'Consorcio / Aliado'
                }
                onChange={(val) => {
                  const map: Record<string, CounterpartyType> = {
                    Proveedor: 'supplier',
                    Cliente: 'client',
                    Empleado: 'employee',
                    'Consorcio / Aliado': 'consortium',
                  };
                  setCounterpartyType(map[val] || 'supplier');
                }}
                options={['Proveedor', 'Cliente', 'Empleado', 'Consorcio / Aliado']}
                allowCustomText={false}
                placeholder="Seleccionar tipo..."
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div>
              <CreatableSelect
                label="Nivel de Riesgo"
                value={nivelRiesgo}
                onChange={(val) => setNivelRiesgo((val || 'Bajo') as 'Bajo' | 'Medio' | 'Alto')}
                options={['Bajo', 'Medio', 'Alto']}
                allowCustomText={false}
                placeholder="Seleccionar riesgo..."
              />
            </div>
            <div>
              <CreatableSelect
                label="Concepto Oficial"
                value={canApproveOrReject ? conceptoOficial : 'En Revisión'}
                disabled={!canApproveOrReject}
                onChange={(val) => setConceptoOficial((val || 'Aprobado') as 'Aprobado' | 'En Monitoreo' | 'Rechazado')}
                options={['Aprobado', 'En Monitoreo', 'Rechazado']}
                allowCustomText={false}
                placeholder="Seleccionar concepto..."
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Vigencia Calculada</label>
              <input
                type="text"
                readOnly
                key={nivelRiesgo}
                value={(() => {
                  const d = new Date();
                  d.setFullYear(d.getFullYear() + (nivelRiesgo === 'Alto' ? 1 : 2));
                  return d.toISOString().slice(0, 10);
                })()}
                className="w-full rounded-lg bg-[#1E222B] px-3 py-2 text-xs font-mono text-[#38BDF8] cursor-default"
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#1E222B] p-3 space-y-2">
            <div className="space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                2. Beneficiarios Finales (Participación ≥ 5% o Control Efectivo) ({owners.length})
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                Registra las personas naturales con 5 % o más de participación. Si algún beneficiario es PEP o extranjero, el riesgo sube automáticamente a Alto.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2 md:grid-cols-6 items-end">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Nombre del Beneficiario</label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="Nombre completo"
                  className="w-full h-[38px] rounded-lg bg-[#262B38] text-[#F8FAFC] px-2.5 text-xs"
                />
              </div>
              <div>
                <CreatableSelect
                  label="Tipo Doc."
                  value={ownerIdType}
                  onChange={setOwnerIdType}
                  options={['CC', 'CE', 'Pasaporte']}
                  allowCustomText={false}
                  inputClassName="rounded-lg h-[38px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Número de Documento</label>
                <input
                  type="text"
                  value={ownerIdNumber}
                  onChange={(e) => setOwnerIdNumber(e.target.value)}
                  placeholder="Documento"
                  className="w-full h-[38px] rounded-lg bg-[#262B38] text-[#F8FAFC] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">País / Jurisdicción</label>
                <input
                  type="text"
                  value={ownerCountry}
                  onChange={(e) => setOwnerCountry(e.target.value)}
                  placeholder="País / Jurisdicción"
                  className="w-full h-[38px] rounded-lg bg-[#262B38] text-[#F8FAFC] px-2.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">% Participación</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={ownerPct || ''}
                  onChange={(e) => setOwnerPct(Number(e.target.value))}
                  placeholder="% Participación"
                  className="w-full h-[38px] rounded-lg bg-[#262B38] text-[#F8FAFC] px-2.5 text-xs"
                />
              </div>
              <div className="flex h-[38px] items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8]">
                  <input
                    type="checkbox"
                    checked={ownerIsPep}
                    onChange={(e) => setOwnerIsPep(e.target.checked)}
                  />
                  PEP
                </label>
                <button
                  type="button"
                  onClick={handleAddOwner}
                  className="h-[38px] rounded-lg bg-[#0284C7] px-3 text-xs font-bold text-white hover:bg-[#0284C7]/90 cursor-pointer"
                >
                  + Agregar
                </button>
              </div>
            </div>
            {owners.length === 0 && (
              <label className="inline-flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={sinBeneficiariosMayor5}
                  onChange={(e) => setSinBeneficiariosMayor5(e.target.checked)}
                />
                Sin beneficiarios con &gt;= 5% / Sociedad listada en bolsa
              </label>
            )}
          </div>

          <div className="rounded-xl bg-[#1E222B] p-3 space-y-2">
            <div className="space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                3. Bloque PTEE (Prevención de Corrupción y Soborno)
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                Declara si existen conflictos de interés con personal de Inteckno o si actúa como intermediario ante entidades públicas / licitaciones.
              </p>
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={conflictoInteres}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setConflictoInteres(checked);
                    if (checked) {
                      setNivelRiesgo('Alto');
                      setTipoDebidaDiligencia('intensificada');
                    }
                  }}
                />
                ¿Existe conflicto de interés con empleados/directivos?
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={esIntermediarioEstado}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEsIntermediarioEstado(checked);
                    if (checked) {
                      setNivelRiesgo('Alto');
                      setTipoDebidaDiligencia('intensificada');
                    }
                  }}
                />
                ¿Actúa como intermediario ante entidades públicas o en licitaciones?
              </label>
            </div>
            {(conflictoInteres || esIntermediarioEstado) && (
              <input
                type="text"
                required
                value={detalleConflictoInteres}
                onChange={(e) => setDetalleConflictoInteres(e.target.value)}
                placeholder="Detalle obligatorio del conflicto de interés o intermediación..."
                className="w-full rounded bg-[#262B38] text-[#F8FAFC] px-2.5 py-1.5 text-xs"
              />
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 rounded-xl bg-[#1E222B] p-3">
            <div className="md:col-span-2 space-y-0.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                4. Soportes Documentales y Consulta en Listas Restrictivas
              </p>
              <p className="text-[11px] text-[#94A3B8]">
                Adjunta los soportes vigentes (PDF o imagen) y registra la fecha de verificación en listas vinculantes (OFAC, ONU, Procuraduría, Contraloría, Policía).
              </p>
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-bold text-[#94A3B8]">RUT (PDF/Imagen)</label>
                {rutFile && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.open(URL.createObjectURL(rutFile), '_blank', 'noopener,noreferrer')}
                      className="inline-flex items-center gap-1 bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      Ver
                    </button>
                    <button type="button" onClick={() => setRutFile(null)} className="text-[10px] font-bold text-rose-300 hover:underline cursor-pointer">
                      Quitar
                    </button>
                  </div>
                )}
              </div>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setRutFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl bg-[#262B38] p-1.5 text-xs text-[#F8FAFC] file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-bold text-[#94A3B8]">Cámara de Comercio (PDF/Imagen)</label>
                {camaraFile && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.open(URL.createObjectURL(camaraFile), '_blank', 'noopener,noreferrer')}
                      className="inline-flex items-center gap-1 bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      Ver
                    </button>
                    <button type="button" onClick={() => setCamaraFile(null)} className="text-[10px] font-bold text-rose-300 hover:underline cursor-pointer">
                      Quitar
                    </button>
                  </div>
                )}
              </div>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setCamaraFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl bg-[#262B38] p-1.5 text-xs text-[#F8FAFC] file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-bold text-[#94A3B8]">Certificado Listas Restrictivas (PDF/Imagen)</label>
                {listasFile && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.open(URL.createObjectURL(listasFile), '_blank', 'noopener,noreferrer')}
                      className="inline-flex items-center gap-1 bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      Ver
                    </button>
                    <button type="button" onClick={() => setListasFile(null)} className="text-[10px] font-bold text-rose-300 hover:underline cursor-pointer">
                      Quitar
                    </button>
                  </div>
                )}
              </div>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setListasFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl bg-[#262B38] p-1.5 text-xs text-[#F8FAFC] file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
              />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-bold text-[#94A3B8]">Declaración Origen de Fondos / PTEE (PDF/Imagen)</label>
                {origenFile && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.open(URL.createObjectURL(origenFile), '_blank', 'noopener,noreferrer')}
                      className="inline-flex items-center gap-1 bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      <Eye className="h-3 w-3" />
                      Ver
                    </button>
                    <button type="button" onClick={() => setOrigenFile(null)} className="text-[10px] font-bold text-rose-300 hover:underline cursor-pointer">
                      Quitar
                    </button>
                  </div>
                )}
              </div>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => setOrigenFile(e.target.files?.[0] || null)}
                className="w-full rounded-xl bg-[#262B38] p-1.5 text-xs text-[#F8FAFC] file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
              />
            </div>
            <div className="rounded-lg bg-[#262B38]/60 p-3 space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#F8FAFC]">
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
                className="w-full rounded-lg bg-[#161920] text-[#F8FAFC] px-2.5 py-1.5 text-xs"
              />
            </div>

            <div className="rounded-lg bg-[#262B38]/60 p-3 space-y-2">
              <p className="text-xs font-bold text-[#F8FAFC] flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-[#00668F]" />
                Consulta en Listas Restrictivas
              </p>
              <div className="flex flex-wrap gap-2">
                {RESTRICTIVE_LISTS.map((list) => (
                  <label key={list} className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#94A3B8]">
                    <input
                      type="checkbox"
                      checked={selectedLists.includes(list)}
                      onChange={() => toggleList(list)}
                    />
                    {list}
                  </label>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#94A3B8]">Fecha y Hora de Consulta</label>
                <input
                  type="datetime-local"
                  value={fechaConsultaListas}
                  onChange={(e) => setFechaConsultaListas(e.target.value)}
                  className="w-full rounded-lg bg-[#161920] text-[#F8FAFC] px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F8FAFC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={autorizacionHabeasData}
                  onChange={(e) => setAutorizacionHabeasData(e.target.checked)}
                />
                El tercero autorizó el tratamiento de datos personales y consulta en listas restrictivas (Ley 1581 de 2012)
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="rounded-lg   bg-[#1E222B] px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">
              Cancelar
            </button>
            <button type="submit" className="rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 px-4 py-2 text-xs font-bold text-white cursor-pointer">
              Radicar Debida Diligencia
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-1.5">
        {(['Todos', 'Vigentes', 'Por Vencer', 'Vencidos', 'En Revisión', 'Histórico'] as const).map((pill) => (
          <button
            key={pill}
            type="button"
            onClick={() => setDdFilter(pill)}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
              ddFilter === pill ? 'bg-[#0B1E38] text-white' : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
            }`}
          >
            {pill}
          </button>
        ))}
      </div>

      {records.length === 0 ? (
        <div className="rounded-xl  -dashed  bg-[#161920] p-8 text-center text-xs text-[#94A3B8]">
          No existen expedientes de Debida Diligencia SAGRILAFT/PTEE registrados.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl   bg-[#1E222B]">
          <table className="w-full table-fixed text-left text-xs">
            <thead>
              <tr className="bg-[#0B1E38] text-white">
                <th className="px-3 py-2.5 font-bold">Contraparte / NIT</th>
                <th className="w-36 px-3 py-2.5 font-bold">Tipo / Riesgo</th>
                <th className="w-28 px-3 py-2.5 font-bold">Vigencia</th>
                <th className="w-28 px-3 py-2.5 font-bold">Estado</th>
                <th className="w-36 px-3 py-2.5 font-bold">Soportes</th>
                <th className="w-44 px-3 py-2.5 font-bold">Decisión Oficial</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#262B38]">
              {records
                .filter((rec) => {
                  if (ddFilter === 'Todos') return rec.status !== 'HISTORICO';
                  if (ddFilter === 'En Revisión') return rec.status === 'EN_REVISION' || rec.status === 'PENDIENTE';
                  if (ddFilter === 'Histórico') return rec.status === 'HISTORICO';
                  const days = rec.expiresAt ? Math.ceil((new Date(rec.expiresAt).getTime() - Date.now()) / 86400000) : 999;
                  if (ddFilter === 'Vencidos') return rec.status === 'VENCIDO' || (Boolean(rec.expiresAt) && days <= 0);
                  if (ddFilter === 'Por Vencer') return Boolean(rec.expiresAt) && days > 0 && days <= 30;
                  if (ddFilter === 'Vigentes') return rec.status === 'APROBADO' && days > 30;
                  return true;
                })
                .map((rec) => {
                const livePartner = partners.find(
                  (p) => p.id === (rec as any).entityId || (rec.entityName && p.name.toLowerCase() === rec.entityName.toLowerCase())
                );
                const liveName = livePartner?.name || rec.entityName;
                const liveDoc = livePartner?.taxId || rec.entityDocument;
                return (
                <tr key={rec.id} className="hover:bg-[#161920]">
                  <td className="px-3 py-2.5 text-[#F8FAFC]">
                    <div className="font-semibold">
                      {liveName}{' '}
                      <span className="ml-1 rounded bg-[#262B38] px-1.5 py-0.5 font-mono text-[10px] text-[#38BDF8]">
                        v{rec.version || 1}
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-[#94A3B8]">{liveDoc}</div>
                  </td>
                  <td className="px-3 py-2.5 text-[#94A3B8]">
                    <div className="capitalize">{rec.tipoDebidaDiligencia || 'ordinaria'}</div>
                    <div className="text-[11px] uppercase font-bold">{rec.riskLevel}</div>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-[#94A3B8]">
                    <div>{rec.expiresAt || '—'}</div>
                    {rec.status !== 'APROBADO' ? (
                      <span className="mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold bg-[#262B38] text-[#94A3B8]">
                        No aplica / Inactivo
                      </span>
                    ) : rec.expiresAt && (() => {
                      const days = Math.ceil((new Date(rec.expiresAt).getTime() - Date.now()) / 86400000);
                      const cls =
                        days <= 0
                          ? 'bg-rose-500/20 text-rose-300'
                          : days <= 30
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-emerald-500/20 text-emerald-300';
                      const label = days <= 0 ? 'Vencido' : days <= 30 ? `Por vencer (${days}d)` : 'Vigente';
                      return <span className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[10px] font-bold ${cls}`}>{label}</span>;
                    })()}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        rec.status === 'APROBADO'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : rec.status === 'HISTORICO'
                          ? 'bg-[#262B38] text-[#94A3B8]'
                          : rec.status === 'RECHAZADO' || rec.status === 'ALERTA' || rec.status === 'VENCIDO'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {rec.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                      {rec.rutUrl && <a href={rec.rutUrl} target="_blank" rel="noopener noreferrer" className="text-[#38BDF8] hover:underline">RUT</a>}
                      {rec.camaraComercioUrl && <a href={rec.camaraComercioUrl} target="_blank" rel="noopener noreferrer" className="text-[#38BDF8] hover:underline">Cámara</a>}
                      {rec.certificadoListasUrl && <a href={rec.certificadoListasUrl} target="_blank" rel="noopener noreferrer" className="text-[#38BDF8] hover:underline">Listas</a>}
                      {rec.declaracionOrigenUrl && <a href={rec.declaracionOrigenUrl} target="_blank" rel="noopener noreferrer" className="text-[#38BDF8] hover:underline">Origen</a>}
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {canApproveOrReject && rec.status !== 'HISTORICO' && rec.status !== 'APROBADO' && rec.status !== 'RECHAZADO' && (
                        <>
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
                            onClick={() => {
                              setRejectTarget(rec);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-rose-700"
                          >
                            <XCircle className="h-3 w-3" />
                            Rechazar
                          </button>
                        </>
                      )}
                      {rec.status === 'EN_REVISION' && (
                        <button
                          type="button"
                          onClick={() => handleEditRecord(rec)}
                          className="rounded bg-[#262B38] px-2 py-1 text-[10px] font-bold text-[#F8FAFC] hover:bg-[#323846] cursor-pointer"
                        >
                          Editar
                        </button>
                      )}
                      {(rec.status === 'APROBADO' || rec.status === 'VENCIDO' || rec.status === 'RECHAZADO') && (
                        <button
                          type="button"
                          onClick={() => handleRenewRecord(rec)}
                          className="rounded bg-[#0284C7] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#0284C7]/90 cursor-pointer"
                        >
                          Renovar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleExportExpedientePdf(rec)}
                        className="rounded bg-[#262B38] px-2 py-1 text-[10px] font-bold text-[#F8FAFC] hover:bg-[#323846] cursor-pointer"
                      >
                        Expediente PDF
                      </button>
                      {canDeleteDd && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rec)}
                          className="rounded bg-rose-500/20 p-1 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                          title="Eliminar expediente"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!rejectReason.trim()) return;
              await handleTransition(rejectTarget, 'RECHAZADO', rejectReason.trim());
              setRejectTarget(null);
              setRejectReason('');
            }}
            className="w-full max-w-md bg-[#161920] rounded-2xl p-6 space-y-4"
          >
            <div>
              <h4 className="text-sm font-bold text-[#F8FAFC]">Rechazar Expediente {rejectTarget.entityName}</h4>
              <p className="text-xs text-[#94A3B8] mt-1">Indica el motivo oficial del rechazo SAGRILAFT / PTEE.</p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Motivo del Rechazo</label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Describe el motivo del rechazo..."
                className="w-full rounded-lg bg-[#262B38] p-2.5 text-xs text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-hidden"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                className="rounded-lg bg-[#262B38] px-3 py-2 text-xs font-bold text-[#94A3B8] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!rejectReason.trim()}
                className="rounded-lg bg-rose-600 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer"
              >
                Confirmar Rechazo
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Eliminar expediente SAGRILAFT/PTEE"
        message={`¿Seguro que deseas eliminar el expediente "${deleteTarget?.entityName || ''}"?`}
        requireConfirmWord={true}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await softDeleteGranularDoc(COLECCIONES_V3.debidaDiligencia, deleteTarget.id, currentUser.name, currentUser.id);
            notify('info', 'Expediente eliminado', `${deleteTarget.entityName} eliminado correctamente.`);
            setDeleteTarget(null);
          } catch (err: any) {
            notify('urgent', 'Error al eliminar', err?.message || 'No se pudo eliminar el expediente.');
          }
        }}
      />
    </div>
  );
};
