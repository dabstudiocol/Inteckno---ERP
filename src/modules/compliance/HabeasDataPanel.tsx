import React, { useState } from 'react';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { FileCheck2, Clock, AlertTriangle, Plus, CheckCircle2 } from 'lucide-react';
import { saveGranularRecord, uploadInventoryDocument } from '../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { calculateArcoDeadline } from '../../core/services/complianceGateService';
import { useErp } from '../../core/storage/erpStore';
import type {
  ArcoRequestRecord,
  ArcoRequestStatus,
  ArcoRequestType,
  ConsentSubjectType,
  IncidentSeverity,
  PrivacyConsentRecord,
  PrivacyIncidentRecord,
} from '../../types/compliance';

interface HabeasDataPanelProps {
  consents: PrivacyConsentRecord[];
  arcoRequests: ArcoRequestRecord[];
  incidents: PrivacyIncidentRecord[];
}

export const HabeasDataPanel: React.FC<HabeasDataPanelProps> = ({
  consents,
  arcoRequests,
  incidents,
}) => {
  const { currentUser, notify } = useErp();
  const [subTab, setSubTab] = useState<'consents' | 'arco' | 'incidents'>('consents');

  // Formulario Autorización Ley 1581
  const [showConsentForm, setShowConsentForm] = useState(false);
  const [subjectType, setSubjectType] = useState<ConsentSubjectType>('employee');
  const [subjectName, setSubjectName] = useState('');
  const [subjectDocument, setSubjectDocument] = useState('');
  const [subjectEmail, setSubjectEmail] = useState('');
  const [purpose, setPurpose] = useState('');
  const [channel, setChannel] = useState<'digital' | 'fisico' | 'portal'>('digital');

  // Formulario ARCO
  const [showArcoForm, setShowArcoForm] = useState(false);
  const [arcoType, setArcoType] = useState<ArcoRequestType>('consulta');
  const [requesterName, setRequesterName] = useState('');
  const [requesterDocument, setRequesterDocument] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [arcoDesc, setArcoDesc] = useState('');
  const [arcoFile, setArcoFile] = useState<File | null>(null);

  // Formulario Incidentes SIC
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [incTitle, setIncTitle] = useState('');
  const [incSeverity, setIncSeverity] = useState<IncidentSeverity>('media');
  const [incAffected, setIncAffected] = useState(0);
  const [incDesc, setIncDesc] = useState('');
  const [incActions, setIncActions] = useState('');
  const [incReportedSic, setIncReportedSic] = useState(false);
  const [incRadicado, setIncRadicado] = useState('');

  const handleSaveConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim() || !subjectDocument.trim() || !purpose.trim()) return;
    try {
      const id = `CONS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const record: PrivacyConsentRecord = {
        id,
        subjectType,
        subjectName: subjectName.trim(),
        subjectDocument: subjectDocument.trim(),
        subjectEmail: subjectEmail.trim() || undefined,
        purpose: purpose.trim(),
        channel,
        granted: true,
        grantedAt: new Date().toISOString(),
        recordedBy: currentUser.name,
      };
      await saveGranularRecord(COLECCIONES_V3.autorizacionesHabeasData, record, currentUser.name, 'consent_recorded', currentUser.id);
      setSubjectName('');
      setSubjectDocument('');
      setSubjectEmail('');
      setPurpose('');
      setShowConsentForm(false);
      notify('success', 'Autorización Registrada', 'Consentimiento Ley 1581 guardado en Firestore.');
    } catch (err: any) {
      notify('urgent', 'Error Guardando Consentimiento', err?.message || 'Error inesperado.');
    }
  };

  const handleCreateArco = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requesterName.trim() || !requesterDocument.trim() || !arcoDesc.trim()) return;
    try {
      const now = new Date().toISOString();
      const id = `ARCO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      let urlArchivo = '';
      let storagePath = '';
      if (arcoFile) {
        const up = await uploadInventoryDocument(`cumplimiento/habeas_data/${id}`, arcoFile);
        urlArchivo = up.urlArchivo;
        storagePath = up.storagePath;
      }
      const record: ArcoRequestRecord = {
        id,
        requestType: arcoType,
        requesterName: requesterName.trim(),
        requesterDocument: requesterDocument.trim(),
        requesterEmail: requesterEmail.trim(),
        description: arcoDesc.trim(),
        receivedAt: now,
        legalDeadlineAt: calculateArcoDeadline(now, arcoType),
        status: 'radicada',
        ...(urlArchivo ? { urlArchivo, storagePath } : {}),
        assignedTo: currentUser.name,
      };
      await saveGranularRecord(COLECCIONES_V3.solicitudesArco, record, currentUser.name, 'arco_created', currentUser.id);
      setRequesterName('');
      setRequesterDocument('');
      setRequesterEmail('');
      setArcoDesc('');
      setShowArcoForm(false);
      notify('success', 'Solicitud ARCO Radicada', `Fecha límite legal: ${record.legalDeadlineAt}`);
    } catch (err: any) {
      notify('urgent', 'Error Radicando ARCO', err?.message || 'Error inesperado.');
    }
  };

  const handleUpdateArcoStatus = async (req: ArcoRequestRecord, nextStatus: ArcoRequestStatus) => {
    try {
      const updated: ArcoRequestRecord = {
        ...req,
        status: nextStatus,
        respondedAt: nextStatus === 'respondida' ? new Date().toISOString() : req.respondedAt,
      };
      await saveGranularRecord(COLECCIONES_V3.solicitudesArco, updated, currentUser.name, 'arco_status_updated', currentUser.id);
      notify('success', 'Estado ARCO Actualizado', `Solicitud ${req.id} marcada como ${nextStatus}.`);
    } catch (err: any) {
      notify('urgent', 'Error Actualizando ARCO', err?.message || 'Error inesperado.');
    }
  };

  const handleSaveIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incTitle.trim() || !incDesc.trim()) return;
    try {
      const now = new Date().toISOString();
      const id = `INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const record: PrivacyIncidentRecord = {
        id,
        title: incTitle.trim(),
        detectedAt: now,
        severity: incSeverity,
        affectedSubjectsCount: Number(incAffected) || 0,
        description: incDesc.trim(),
        containmentActions: incActions.trim(),
        reportedToSic: incReportedSic,
        sicRadicado: incRadicado.trim() || undefined,
        sicReportedAt: incReportedSic ? now : undefined,
        status: incReportedSic ? 'notificado_sic' : 'abierto',
        reportedBy: currentUser.name,
      };
      await saveGranularRecord(COLECCIONES_V3.incidentesPrivacidad, record, currentUser.name, 'privacy_incident_logged', currentUser.id);
      setIncTitle('');
      setIncAffected(0);
      setIncDesc('');
      setIncActions('');
      setIncReportedSic(false);
      setIncRadicado('');
      setShowIncidentForm(false);
      notify('success', 'Incidente Registrado', 'Bitácora de incidentes SIC actualizada.');
    } catch (err: any) {
      notify('urgent', 'Error Registrando Incidente', err?.message || 'Error inesperado.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 -b  pb-3">
        <button
          type="button"
          onClick={() => setSubTab('consents')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            subTab === 'consents' ? 'bg-[#0B1E38] text-white' : 'bg-[#262B38] text-[#94A3B8] hover:bg-slate-200'
          }`}
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          Autorizaciones ({consents.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('arco')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            subTab === 'arco' ? 'bg-[#0B1E38] text-white' : 'bg-[#262B38] text-[#94A3B8] hover:bg-slate-200'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Solicitudes ARCO ({arcoRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('incidents')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            subTab === 'incidents' ? 'bg-[#0B1E38] text-white' : 'bg-[#262B38] text-[#94A3B8] hover:bg-slate-200'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Incidentes SIC ({incidents.length})
        </button>
      </div>

      {subTab === 'consents' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Registro de Autorizaciones de Datos Personales</h3>
            <button
              type="button"
              onClick={() => setShowConsentForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00668F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0B1E38]"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar Autorización
            </button>
          </div>

          {showConsentForm && (
            <form onSubmit={handleSaveConsent} className="grid grid-cols-1 gap-3 rounded-xl   bg-[#161920] p-4 md:grid-cols-2">
              <div>
                <CreatableSelect
                  label="Tipo de Titular"
                  value={subjectType === 'employee' ? 'Empleado' : subjectType === 'candidate' ? 'Candidato' : subjectType === 'client' ? 'Cliente' : 'Proveedor'}
                  onChange={(val) => {
                    const map: Record<string, ConsentSubjectType> = {
                      Empleado: 'employee',
                      Candidato: 'candidate',
                      Cliente: 'client',
                      Proveedor: 'supplier',
                    };
                    setSubjectType(map[val] || 'supplier');
                  }}
                  options={['Empleado', 'Candidato', 'Cliente', 'Proveedor']}
                  allowCustomText={false}
                  placeholder="Seleccionar tipo..."
                />
              </div>
              <div>
                <CreatableSelect
                  label="Canal de Recolección"
                  value={channel === 'digital' ? 'Digital' : channel === 'fisico' ? 'Físico' : 'Portal Web'}
                  onChange={(val) => {
                    const map: Record<string, 'digital' | 'fisico' | 'portal'> = {
                      Digital: 'digital',
                      Físico: 'fisico',
                      'Portal Web': 'portal',
                    };
                    setChannel(map[val] || 'digital');
                  }}
                  options={['Digital', 'Físico', 'Portal Web']}
                  allowCustomText={false}
                  placeholder="Seleccionar canal..."
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Nombre Completo / Razón Social</label>
                <input
                  type="text"
                  required
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Nombre del titular"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Documento / NIT</label>
                <input
                  type="text"
                  required
                  value={subjectDocument}
                  onChange={(e) => setSubjectDocument(e.target.value)}
                  placeholder="Cédula o NIT"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Correo Electrónico</label>
                <input
                  type="email"
                  value={subjectEmail}
                  onChange={(e) => setSubjectEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Finalidad Autorizada</label>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Ej. Gestión contractual, nómina y SST"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <button type="button" onClick={() => setShowConsentForm(false)} className="rounded-lg   bg-[#1E222B] px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">
                  Cancelar
                </button>
                <button type="submit" className="rounded-lg bg-[#0B1E38] px-4 py-1.5 text-xs font-bold text-white">
                  Guardar Autorización
                </button>
              </div>
            </form>
          )}

          {consents.length === 0 ? (
            <div className="rounded-xl  -dashed  bg-[#161920] p-8 text-center text-xs text-[#94A3B8]">
              No hay autorizaciones Ley 1581 registradas aún. Use "Registrar Autorización" para ingresar datos reales.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl   bg-[#1E222B]">
              <table className="w-full table-fixed text-left text-xs">
                <thead>
                  <tr className="bg-[#0B1E38] text-white">
                    <th className="w-32 px-3 py-2.5 font-bold">ID / Tipo</th>
                    <th className="px-3 py-2.5 font-bold">Titular</th>
                    <th className="w-36 px-3 py-2.5 font-bold">Documento</th>
                    <th className="px-3 py-2.5 font-bold">Finalidad</th>
                    <th className="w-28 px-3 py-2.5 font-bold">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {consents.map((c) => (
                    <tr key={c.id} className="hover:bg-[#161920]">
                      <td className="px-3 py-2.5 font-semibold text-[#F8FAFC]">{c.subjectType}</td>
                      <td className="px-3 py-2.5 text-[#F8FAFC]">{c.subjectName}</td>
                      <td className="px-3 py-2.5 font-mono text-[#94A3B8]">{c.subjectDocument}</td>
                      <td className="px-3 py-2.5 text-[#94A3B8]">{c.purpose}</td>
                      <td className="px-3 py-2.5 text-[#94A3B8]">{c.grantedAt.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'arco' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Gestor de Solicitudes ARCO (Ley 1581)</h3>
            <button
              type="button"
              onClick={() => setShowArcoForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00668F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0B1E38]"
            >
              <Plus className="h-3.5 w-3.5" />
              Radicar Solicitud ARCO
            </button>
          </div>

          {showArcoForm && (
            <form onSubmit={handleCreateArco} className="grid grid-cols-1 gap-3 rounded-xl   bg-[#161920] p-4 md:grid-cols-2">
              <div>
                <CreatableSelect
                  label="Tipo de Solicitud"
                  value={
                    arcoType === 'consulta'
                      ? 'Consulta (10 días hábiles)'
                      : arcoType === 'rectificacion'
                      ? 'Rectificación (15 días hábiles)'
                      : arcoType === 'supresion'
                      ? 'Supresión (15 días hábiles)'
                      : 'Revocatoria (15 días hábiles)'
                  }
                  onChange={(val) => {
                    if (val.startsWith('Consulta')) setArcoType('consulta');
                    else if (val.startsWith('Rectificación')) setArcoType('rectificacion');
                    else if (val.startsWith('Supresión')) setArcoType('supresion');
                    else setArcoType('revocatoria');
                  }}
                  options={[
                    'Consulta (10 días hábiles)',
                    'Rectificación (15 días hábiles)',
                    'Supresión (15 días hábiles)',
                    'Revocatoria (15 días hábiles)',
                  ]}
                  allowCustomText={false}
                  placeholder="Seleccionar tipo..."
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Nombre del Solicitante</label>
                <input
                  type="text"
                  required
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  placeholder="Nombre completo"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Documento</label>
                <input
                  type="text"
                  required
                  value={requesterDocument}
                  onChange={(e) => setRequesterDocument(e.target.value)}
                  placeholder="Cédula o NIT"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Correo de Notificación</label>
                <input
                  type="email"
                  required
                  value={requesterEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Detalle de la Solicitud</label>
                <textarea
                  rows={2}
                  required
                  value={arcoDesc}
                  onChange={(e) => setArcoDesc(e.target.value)}
                  placeholder="Descripción de la consulta, corrección o supresión solicitada"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Soporte / Respuesta ARCO (PDF/Imagen)</label>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setArcoFile(e.target.files?.[0] || null)}
                  className="w-full rounded-lg bg-[#1E222B] px-2 py-1.5 text-xs text-[#F8FAFC] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
                />
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <button type="button" onClick={() => setShowArcoForm(false)} className="rounded-lg   bg-[#1E222B] px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">
                  Cancelar
                </button>
                <button type="submit" className="rounded-lg bg-[#0B1E38] px-4 py-1.5 text-xs font-bold text-white">
                  Radicar ARCO
                </button>
              </div>
            </form>
          )}

          {arcoRequests.length === 0 ? (
            <div className="rounded-xl  -dashed  bg-[#161920] p-8 text-center text-xs text-[#94A3B8]">
              No hay solicitudes ARCO radicadas.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl   bg-[#1E222B]">
              <table className="w-full table-fixed text-left text-xs">
                <thead>
                  <tr className="bg-[#0B1E38] text-white">
                    <th className="w-28 px-3 py-2.5 font-bold">Tipo</th>
                    <th className="px-3 py-2.5 font-bold">Solicitante</th>
                    <th className="w-28 px-3 py-2.5 font-bold">Límite Legal</th>
                    <th className="w-28 px-3 py-2.5 font-bold">Estado</th>
                    <th className="w-36 px-3 py-2.5 font-bold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {arcoRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-[#161920]">
                      <td className="px-3 py-2.5 font-bold uppercase text-[#F8FAFC]">{req.requestType}</td>
                      <td className="px-3 py-2.5 text-[#F8FAFC]">{req.requesterName}</td>
                      <td className="px-3 py-2.5 font-mono text-rose-700">{req.legalDeadlineAt}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#94A3B8]">{req.status}</td>
                      <td className="px-3 py-2.5">
                        {req.status !== 'respondida' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateArcoStatus(req, 'respondida')}
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Marcar Respondida
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'incidents' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#F8FAFC]">Bitácora de Incidentes de Privacidad (SIC)</h3>
            <button
              type="button"
              onClick={() => setShowIncidentForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00668F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0B1E38]"
            >
              <Plus className="h-3.5 w-3.5" />
              Registrar Incidente
            </button>
          </div>

          {showIncidentForm && (
            <form onSubmit={handleSaveIncident} className="grid grid-cols-1 gap-3 rounded-xl   bg-[#161920] p-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Título del Incidente</label>
                <input
                  type="text"
                  required
                  value={incTitle}
                  onChange={(e) => setIncTitle(e.target.value)}
                  placeholder="Descripción breve"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <CreatableSelect
                  label="Severidad"
                  value={incSeverity === 'baja' ? 'Baja' : incSeverity === 'media' ? 'Media' : incSeverity === 'alta' ? 'Alta' : 'Crítica'}
                  onChange={(val) => {
                    const map: Record<string, IncidentSeverity> = {
                      Baja: 'baja',
                      Media: 'media',
                      Alta: 'alta',
                      Crítica: 'critica',
                    };
                    setIncSeverity(map[val] || 'media');
                  }}
                  options={['Baja', 'Media', 'Alta', 'Crítica']}
                  allowCustomText={false}
                  placeholder="Seleccionar severidad..."
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Titulares Afectados</label>
                <input
                  type="number"
                  min={0}
                  value={incAffected || ''}
                  onChange={(e) => setIncAffected(Number(e.target.value))}
                  placeholder="0"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Radicado SIC (si aplica)</label>
                <input
                  type="text"
                  value={incRadicado}
                  onChange={(e) => setIncRadicado(e.target.value)}
                  placeholder="Número de radicado"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Descripción y Contención</label>
                <textarea
                  rows={2}
                  required
                  value={incDesc}
                  onChange={(e) => setIncDesc(e.target.value)}
                  placeholder="Detalle técnico del incidente"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div className="md:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#94A3B8]">
                  <input
                    type="checkbox"
                    checked={incReportedSic}
                    onChange={(e) => setIncReportedSic(e.target.checked)}
                  />
                  Notificado ante la Superintendencia de Industria y Comercio (SIC)
                </label>
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <button type="button" onClick={() => setShowIncidentForm(false)} className="rounded-lg   bg-[#1E222B] px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">
                  Cancelar
                </button>
                <button type="submit" className="rounded-lg bg-[#0B1E38] px-4 py-1.5 text-xs font-bold text-white">
                  Guardar Incidente
                </button>
              </div>
            </form>
          )}

          {incidents.length === 0 ? (
            <div className="rounded-xl  -dashed  bg-[#161920] p-8 text-center text-xs text-[#94A3B8]">
              No hay incidentes de privacidad registrados ante la SIC.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl   bg-[#1E222B]">
              <table className="w-full table-fixed text-left text-xs">
                <thead>
                  <tr className="bg-[#0B1E38] text-white">
                    <th className="px-3 py-2.5 font-bold">Incidente</th>
                    <th className="w-24 px-3 py-2.5 font-bold">Severidad</th>
                    <th className="w-28 px-3 py-2.5 font-bold">Estado</th>
                    <th className="w-32 px-3 py-2.5 font-bold">Radicado SIC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {incidents.map((inc) => (
                    <tr key={inc.id} className="hover:bg-[#161920]">
                      <td className="px-3 py-2.5 font-semibold text-[#F8FAFC]">{inc.title}</td>
                      <td className="px-3 py-2.5 uppercase text-[#94A3B8]">{inc.severity}</td>
                      <td className="px-3 py-2.5 text-[#94A3B8]">{inc.status}</td>
                      <td className="px-3 py-2.5 font-mono text-[#94A3B8]">{inc.sicRadicado || 'Pendiente'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
