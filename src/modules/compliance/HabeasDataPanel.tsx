import React, { useState } from 'react';
import { FileCheck2, Clock, AlertTriangle, Plus, CheckCircle2 } from 'lucide-react';
import { saveGranularRecord } from '../../core/services/bloqueB2Repositories';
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
      await saveGranularRecord('privacy_consents', record, currentUser.name, 'consent_recorded', currentUser.id);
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
        assignedTo: currentUser.name,
      };
      await saveGranularRecord('arco_requests', record, currentUser.name, 'arco_created', currentUser.id);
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
      await saveGranularRecord('arco_requests', updated, currentUser.name, 'arco_status_updated', currentUser.id);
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
      await saveGranularRecord('privacy_incidents', record, currentUser.name, 'privacy_incident_logged', currentUser.id);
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
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setSubTab('consents')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            subTab === 'consents' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          Autorizaciones ({consents.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('arco')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            subTab === 'arco' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Solicitudes ARCO ({arcoRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('incidents')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
            subTab === 'incidents' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Incidentes SIC ({incidents.length})
        </button>
      </div>

      {subTab === 'consents' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Registro de Autorizaciones de Datos Personales</h3>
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
            <form onSubmit={handleSaveConsent} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Tipo de Titular</label>
                <select
                  value={subjectType}
                  onChange={(e) => setSubjectType(e.target.value as ConsentSubjectType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="employee">Empleado</option>
                  <option value="candidate">Candidato</option>
                  <option value="client">Cliente</option>
                  <option value="supplier">Proveedor</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Canal de Recolección</label>
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as 'digital' | 'fisico' | 'portal')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="digital">Digital</option>
                  <option value="fisico">Físico</option>
                  <option value="portal">Portal Web</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Nombre Completo / Razón Social</label>
                <input
                  type="text"
                  required
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Nombre del titular"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Documento / NIT</label>
                <input
                  type="text"
                  required
                  value={subjectDocument}
                  onChange={(e) => setSubjectDocument(e.target.value)}
                  placeholder="Cédula o NIT"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Correo Electrónico</label>
                <input
                  type="email"
                  value={subjectEmail}
                  onChange={(e) => setSubjectEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Finalidad Autorizada</label>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Ej. Gestión contractual, nómina y SST"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <button type="button" onClick={() => setShowConsentForm(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                  Cancelar
                </button>
                <button type="submit" className="rounded-lg bg-[#0B1E38] px-4 py-1.5 text-xs font-bold text-white">
                  Guardar Autorización
                </button>
              </div>
            </form>
          )}

          {consents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
              No hay autorizaciones Ley 1581 registradas aún. Use "Registrar Autorización" para ingresar datos reales.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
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
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-semibold text-slate-800">{c.subjectType}</td>
                      <td className="px-3 py-2.5 text-slate-900">{c.subjectName}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-700">{c.subjectDocument}</td>
                      <td className="px-3 py-2.5 text-slate-600">{c.purpose}</td>
                      <td className="px-3 py-2.5 text-slate-500">{c.grantedAt.slice(0, 10)}</td>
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
            <h3 className="text-sm font-bold text-slate-900">Gestor de Solicitudes ARCO (Ley 1581)</h3>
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
            <form onSubmit={handleCreateArco} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Tipo de Solicitud</label>
                <select
                  value={arcoType}
                  onChange={(e) => setArcoType(e.target.value as ArcoRequestType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="consulta">Consulta (10 días hábiles)</option>
                  <option value="rectificacion">Rectificación (15 días hábiles)</option>
                  <option value="supresion">Supresión (15 días hábiles)</option>
                  <option value="revocatoria">Revocatoria (15 días hábiles)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Nombre del Solicitante</label>
                <input
                  type="text"
                  required
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  placeholder="Nombre completo"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Documento</label>
                <input
                  type="text"
                  required
                  value={requesterDocument}
                  onChange={(e) => setRequesterDocument(e.target.value)}
                  placeholder="Cédula o NIT"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Correo de Notificación</label>
                <input
                  type="email"
                  required
                  value={requesterEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">Detalle de la Solicitud</label>
                <textarea
                  rows={2}
                  required
                  value={arcoDesc}
                  onChange={(e) => setArcoDesc(e.target.value)}
                  placeholder="Descripción de la consulta, corrección o supresión solicitada"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <button type="button" onClick={() => setShowArcoForm(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                  Cancelar
                </button>
                <button type="submit" className="rounded-lg bg-[#0B1E38] px-4 py-1.5 text-xs font-bold text-white">
                  Radicar ARCO
                </button>
              </div>
            </form>
          )}

          {arcoRequests.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
              No hay solicitudes ARCO radicadas.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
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
                    <tr key={req.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-bold uppercase text-slate-800">{req.requestType}</td>
                      <td className="px-3 py-2.5 text-slate-900">{req.requesterName}</td>
                      <td className="px-3 py-2.5 font-mono text-rose-700">{req.legalDeadlineAt}</td>
                      <td className="px-3 py-2.5 font-semibold text-slate-700">{req.status}</td>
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
            <h3 className="text-sm font-bold text-slate-900">Bitácora de Incidentes de Privacidad (SIC)</h3>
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
            <form onSubmit={handleSaveIncident} className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Título del Incidente</label>
                <input
                  type="text"
                  required
                  value={incTitle}
                  onChange={(e) => setIncTitle(e.target.value)}
                  placeholder="Descripción breve"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Severidad</label>
                <select
                  value={incSeverity}
                  onChange={(e) => setIncSeverity(e.target.value as IncidentSeverity)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="baja">Baja</option>
                  <option value="media">Media</option>
                  <option value="alta">Alta</option>
                  <option value="critica">Crítica</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Titulares Afectados</label>
                <input
                  type="number"
                  min={0}
                  value={incAffected || ''}
                  onChange={(e) => setIncAffected(Number(e.target.value))}
                  placeholder="0"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Radicado SIC (si aplica)</label>
                <input
                  type="text"
                  value={incRadicado}
                  onChange={(e) => setIncRadicado(e.target.value)}
                  placeholder="Número de radicado"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">Descripción y Contención</label>
                <textarea
                  rows={2}
                  required
                  value={incDesc}
                  onChange={(e) => setIncDesc(e.target.value)}
                  placeholder="Detalle técnico del incidente"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </div>
              <div className="md:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={incReportedSic}
                    onChange={(e) => setIncReportedSic(e.target.checked)}
                  />
                  Notificado ante la Superintendencia de Industria y Comercio (SIC)
                </label>
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <button type="button" onClick={() => setShowIncidentForm(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700">
                  Cancelar
                </button>
                <button type="submit" className="rounded-lg bg-[#0B1E38] px-4 py-1.5 text-xs font-bold text-white">
                  Guardar Incidente
                </button>
              </div>
            </form>
          )}

          {incidents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
              No hay incidentes de privacidad registrados ante la SIC.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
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
                    <tr key={inc.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-semibold text-slate-900">{inc.title}</td>
                      <td className="px-3 py-2.5 uppercase text-slate-700">{inc.severity}</td>
                      <td className="px-3 py-2.5 text-slate-700">{inc.status}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-600">{inc.sicRadicado || 'Pendiente'}</td>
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
