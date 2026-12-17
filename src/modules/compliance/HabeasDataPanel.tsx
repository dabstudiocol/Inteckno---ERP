import React, { useMemo, useState } from 'react';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { FileCheck2, Clock, AlertTriangle, Plus, CheckCircle2, Trash2, Eye } from 'lucide-react';
import { ConfirmDeleteModal } from '../../components/common/ConfirmDeleteModal';
import { saveGranularRecord, softDeleteGranularDoc, uploadInventoryDocument } from '../../core/services/bloqueB2Repositories';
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
  const { currentUser, notify, partners = [], employees = [] } = useErp();
  const canDeleteCompliance = currentUser?.role === 'admin_sistemas' || currentUser?.role === 'gerente_general';
  const [deleteTarget, setDeleteTarget] = useState<{ col: string; id: string; label: string } | null>(null);
  const [subTab, setSubTab] = useState<'consents' | 'arco' | 'incidents'>('consents');

  // Formulario Autorización Ley 1581
  const [showConsentForm, setShowConsentForm] = useState(false);
  const [subjectType, setSubjectType] = useState<ConsentSubjectType>('employee');
  const [subjectName, setSubjectName] = useState('');
  const [subjectDocument, setSubjectDocument] = useState('');
  const [subjectEmail, setSubjectEmail] = useState('');
  const [purpose, setPurpose] = useState('');
  const [channel, setChannel] = useState<'digital' | 'fisico' | 'portal'>('digital');
  const [baseDatosRnbd, setBaseDatosRnbd] = useState('BD Gestión Humana');
  const [versionPolitica, setVersionPolitica] = useState('Política v2.1 - Vigente 2026');
  const [selectedFinalidades, setSelectedFinalidades] = useState<string[]>([]);
  const [datosSensibles, setDatosSensibles] = useState(false);
  const [consentGrantedDate, setConsentGrantedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [consentLogTarget, setConsentLogTarget] = useState<PrivacyConsentRecord | null>(null);

  // Formulario ARCO
  const [showArcoForm, setShowArcoForm] = useState(false);
  const [arcoType, setArcoType] = useState<ArcoRequestType>('consulta');
  const [derechoEspecifico, setDerechoEspecifico] = useState<'Acceso' | 'Rectificación' | 'Cancelación' | 'Oposición'>('Acceso');
  const [calidadSolicitante, setCalidadSolicitante] = useState<
    'Titular de los datos' | 'Apoderado / Representante' | 'Causahabiente (Heredero)'
  >('Titular de los datos');
  const [arcoReceivedDate, setArcoReceivedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [canalEntrada, setCanalEntrada] = useState('Correo electrónico');
  const [requesterName, setRequesterName] = useState('');
  const [requesterDocument, setRequesterDocument] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [arcoDesc, setArcoDesc] = useState('');
  const [arcoFile, setArcoFile] = useState<File | null>(null);
  const [prorrogaTarget, setProrrogaTarget] = useState<ArcoRequestRecord | null>(null);
  const [prorrogaReason, setProrrogaReason] = useState('');
  const [responseTarget, setResponseTarget] = useState<ArcoRequestRecord | null>(null);
  const [responseSummary, setResponseSummary] = useState('');
  const [responseFile, setResponseFile] = useState<File | null>(null);

  const getBusinessDaysRemaining = (deadlineIso: string): number => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(deadlineIso);
    end.setHours(0, 0, 0, 0);
    if (Number.isNaN(end.getTime())) return 0;
    if (end <= start) return 0;
    let count = 0;
    const cur = new Date(start);
    while (cur < end) {
      cur.setDate(cur.getDate() + 1);
      const day = cur.getDay();
      if (day !== 0 && day !== 6) count++;
    }
    return count;
  };

  const addBusinessDays = (isoDate: string, days: number): string => {
    const d = new Date(isoDate);
    if (Number.isNaN(d.getTime())) return isoDate;
    let added = 0;
    while (added < days) {
      d.setDate(d.getDate() + 1);
      const day = d.getDay();
      if (day !== 0 && day !== 6) added++;
    }
    return d.toISOString().slice(0, 10);
  };

  const handleConfirmProrroga = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prorrogaTarget || !prorrogaReason.trim() || !prorrogaNotificada) return;
    const extraDays = prorrogaTarget.requestType === 'consulta' ? 5 : 8;
    const newDeadline = addBusinessDays(prorrogaTarget.legalDeadlineAt, extraDays);
    const updated: ArcoRequestRecord = {
      ...prorrogaTarget,
      status: 'prorrogada',
      legalDeadlineAt: newDeadline,
      prorrogaJustificacion: prorrogaReason.trim(),
      fechaProrroga: new Date().toISOString().slice(0, 10),
      notificadoProrrogaAt: new Date().toISOString(),
    };
    await saveGranularRecord(COLECCIONES_V3.solicitudesArco, updated, currentUser.name, 'arco_prorrogada', currentUser.id);
    notify('info', 'Prórroga Registrada', `${prorrogaTarget.id} prorrogada (+${extraDays} días hábiles) hasta ${newDeadline}.`);
    setProrrogaTarget(null);
    setProrrogaReason('');
    setProrrogaNotificada(false);
  };

  const handleConfirmResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!responseTarget || !responseSummary.trim()) return;
    if (!responseFile && !responseTarget.urlArchivo) {
      notify('warning', 'Soporte requerido', 'Adjunta el archivo soporte de respuesta antes de cerrar.');
      return;
    }
    let urlArchivo = responseTarget.urlArchivo || '';
    let storagePath = responseTarget.storagePath || '';
    if (responseFile) {
      const up = await uploadInventoryDocument(`cumplimiento/habeas_data/${responseTarget.id}`, responseFile);
      urlArchivo = up.urlArchivo;
      storagePath = up.storagePath;
    }
    const updated: ArcoRequestRecord = {
      ...responseTarget,
      status: 'respondida',
      sentidoRespuesta,
      responseSummary: responseSummary.trim(),
      respondedAt: new Date().toISOString(),
      closedBy: currentUser.name,
      closedById: currentUser.id,
      closedAt: new Date().toISOString(),
      ...(urlArchivo ? { urlArchivo, storagePath } : {}),
    };
    await saveGranularRecord(COLECCIONES_V3.solicitudesArco, updated, currentUser.name, 'arco_respondida', currentUser.id);
    notify('success', 'Solicitud ARCO Respondida', `${responseTarget.id} cerrada con soporte.`);
    setResponseTarget(null);
    setResponseSummary('');
    setResponseFile(null);
  };

  // Formulario Incidentes SIC
  const [showIncidentForm, setShowIncidentForm] = useState(false);
  const [incTitle, setIncTitle] = useState('');
  const [incFechaOcurrencia, setIncFechaOcurrencia] = useState(() => new Date().toISOString().slice(0, 16));
  const [incFechaDeteccion, setIncFechaDeteccion] = useState(() => new Date().toISOString().slice(0, 16));
  const [incBaseDatos, setIncBaseDatos] = useState('BD Clientes / CRM');
  const [incTipo, setIncTipo] = useState('Violación de seguridad');
  const [incDimensiones, setIncDimensiones] = useState<string[]>(['Confidencialidad']);
  const [incSensibles, setIncSensibles] = useState(false);
  const [incTerceroId, setIncTerceroId] = useState('');
  const [incCorrectivas, setIncCorrectivas] = useState('');
  const [incEstado, setIncEstado] = useState<
    'en_investigacion' | 'contencion_aplicada' | 'pendiente_sic' | 'reportado_cerrado'
  >('en_investigacion');
  const [incNotifTitulares, setIncNotifTitulares] = useState(false);
  const [incFechaNotifTitulares, setIncFechaNotifTitulares] = useState(() => new Date().toISOString().slice(0, 10));
  const [incTiposDatos, setIncTiposDatos] = useState<string[]>([]);
  const [incDraftId, setIncDraftId] = useState(() => `INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`);
  const [incSaving, setIncSaving] = useState(false);
  const [editingIncidentId, setEditingIncidentId] = useState<string | null>(null);
  const [incSeverity, setIncSeverity] = useState<IncidentSeverity>('media');
  const [incAffected, setIncAffected] = useState(0);
  const [incDesc, setIncDesc] = useState('');
  const [incActions, setIncActions] = useState('');
  const [incReportedSic, setIncReportedSic] = useState(false);
  const [incRadicado, setIncRadicado] = useState('');
  const [consentFile, setConsentFile] = useState<File | null>(null);
  const [incFile, setIncFile] = useState<File | null>(null);
  const [prorrogaNotificada, setProrrogaNotificada] = useState(false);
  const [sentidoRespuesta, setSentidoRespuesta] = useState<
    'Accedida / Procedente' | 'Parcial' | 'Negada por deber legal / contractual'
  >('Accedida / Procedente');

  const handleSaveConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim() || !subjectDocument.trim() || selectedFinalidades.length === 0) {
      notify('warning', 'Campos requeridos', 'Completa el nombre, documento y al menos una finalidad autorizada.');
      return;
    }
    try {
      const id = `CONS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      let urlArchivo = '';
      let storagePath = '';
      if (consentFile) {
        const up = await uploadInventoryDocument(`cumplimiento/habeas_data/autorizaciones/${id}`, consentFile);
        urlArchivo = up.urlArchivo;
        storagePath = up.storagePath;
      }
      const record: PrivacyConsentRecord = {
        id,
        subjectType,
        subjectName: subjectName.trim(),
        subjectDocument: subjectDocument.trim(),
        subjectEmail: subjectEmail.trim() || undefined,
        purpose: selectedFinalidades.join(', '),
        finalidades: selectedFinalidades,
        baseDatosRnbd,
        versionPolitica,
        datosSensibles,
        estado: 'vigente',
        channel,
        granted: true,
        grantedAt: consentGrantedDate
          ? new Date(`${consentGrantedDate}T12:00:00`).toISOString()
          : new Date().toISOString(),
        createdAt: new Date().toISOString(),
        registradoPor: currentUser.name,
        ...(urlArchivo ? { urlArchivo, storagePath } : {}),
        recordedBy: currentUser.name,
      };
      const prevVigentes = consents.filter(
        (c) =>
          c.subjectDocument.trim().toLowerCase() === subjectDocument.trim().toLowerCase() &&
          (c.baseDatosRnbd || 'BD Clientes / CRM') === baseDatosRnbd &&
          (c.estado === 'vigente' || (!c.estado && c.granted !== false))
      );
      for (const old of prevVigentes) {
        await saveGranularRecord(
          COLECCIONES_V3.autorizacionesHabeasData,
          { ...old, estado: 'sustituida', granted: false },
          currentUser.name,
          'consent_superseded',
          currentUser.id
        );
      }
      await saveGranularRecord(COLECCIONES_V3.autorizacionesHabeasData, record, currentUser.name, 'consent_recorded', currentUser.id);
      if (String(subjectType).toLowerCase() !== 'empleado' && String(subjectType).toLowerCase() !== 'visitante') {
        const normDoc = subjectDocument.trim().toLowerCase();
        const exists = partners.some((p) => (p.taxId || '').trim().toLowerCase() === normDoc);
        if (!exists && normDoc) {
          void saveGranularRecord(
            COLECCIONES_V3.terceros,
            {
              id: `TER-${Date.now()}`,
              name: subjectName.trim(),
              taxId: subjectDocument.trim(),
              email: subjectEmail || '',
              type: String(subjectType).toLowerCase() === 'cliente' ? 'client' : 'supplier',
              homologationStatus: 'PROSPECTO',
              isHomologatedLegal: false,
              isHomologatedTechnical: false,
              isDeleted: false,
            },
            currentUser.name,
            'auto_created_from_habeas',
            currentUser.id
          );
        }
      }
      setSubjectName('');
      setSubjectDocument('');
      setSubjectEmail('');
      setPurpose('');
      setSelectedFinalidades([]);
      setDatosSensibles(false);
      setConsentFile(null);
      setShowConsentForm(false);
      notify('success', 'Autorización Registrada', 'Consentimiento Ley 1581 guardado en Firestore.');
    } catch (err: any) {
      notify('urgent', 'Error Guardando Consentimiento', err?.message || 'Error inesperado.');
    }
  };

  const handleRevokeConsent = async (c: PrivacyConsentRecord) => {
    try {
      const now = new Date().toISOString();
      const updated: PrivacyConsentRecord = {
        ...c,
        estado: 'revocada_total',
        granted: false,
        revocadoPor: currentUser.name,
        revocadoAt: now,
        revokedAt: now,
      };
      await saveGranularRecord(COLECCIONES_V3.autorizacionesHabeasData, updated, currentUser.name, 'consent_revoked', currentUser.id);
      notify('info', 'Autorización Revocada', `${c.subjectName} marcada como Revocada.`);
    } catch (err: any) {
      notify('urgent', 'Error Revocando Autorización', err?.message || 'Error inesperado.');
    }
  };

  const matchedModules = useMemo(() => {
    const docNorm = requesterDocument.trim().toLowerCase();
    const emailNorm = requesterEmail.trim().toLowerCase();
    if (!docNorm && !emailNorm) return [];
    const found: string[] = [];
    const inPartners = partners.some((p: any) => {
      const pDoc = String(p.taxId || p.documentId || '').trim().toLowerCase();
      const pEmail = String(p.email || '').trim().toLowerCase();
      return (docNorm && pDoc === docNorm) || (emailNorm && pEmail === emailNorm);
    });
    if (inPartners) found.push('Terceros (Clientes/Proveedores)');

    const inEmployees = employees.some((emp: any) => {
      const eDoc = String(emp.nationalId || emp.cedula || emp.documentId || '').trim().toLowerCase();
      const eEmail = String(emp.email || '').trim().toLowerCase();
      return (docNorm && eDoc === docNorm) || (emailNorm && eEmail === emailNorm);
    });
    if (inEmployees) found.push('Talento Humano (Colaboradores)');
    return found;
  }, [requesterDocument, requesterEmail, partners, employees]);

  const handleCreateArco = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requesterName.trim() || !requesterDocument.trim() || !arcoDesc.trim()) {
      notify('warning', 'Campos requeridos', 'Completa el nombre, documento y detalle de la solicitud ARCO.');
      return;
    }
    try {
      const receivedAt = arcoReceivedDate
        ? new Date(`${arcoReceivedDate}T12:00:00`).toISOString()
        : new Date().toISOString();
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
        derechoEspecifico,
        calidadSolicitante,
        canalEntrada,
        requesterName: requesterName.trim(),
        requesterDocument: requesterDocument.trim(),
        requesterEmail: requesterEmail.trim(),
        description: arcoDesc.trim(),
        receivedAt,
        legalDeadlineAt: calculateArcoDeadline(receivedAt, arcoType),
        status: 'radicada',
        ...(matchedModules.length > 0 ? { titularEncontradoEn: matchedModules } : {}),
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
      const now = new Date();
      const desistimientoDate = new Date(now);
      desistimientoDate.setMonth(desistimientoDate.getMonth() + 2);
      const updated: ArcoRequestRecord = {
        ...req,
        status: nextStatus,
        respondedAt: nextStatus === 'respondida' ? now.toISOString() : req.respondedAt,
        ...(nextStatus === 'incompleta_requerida'
          ? {
              requeridoAt: now.toISOString(),
              desistimientoAt: desistimientoDate.toISOString().slice(0, 10),
            }
          : {}),
      };
      await saveGranularRecord(COLECCIONES_V3.solicitudesArco, updated, currentUser.name, 'arco_status_updated', currentUser.id);
      notify('success', 'Estado ARCO Actualizado', `Solicitud ${req.id} marcada como ${nextStatus}.`);
    } catch (err: any) {
      notify('urgent', 'Error Actualizando ARCO', err?.message || 'Error inesperado.');
    }
  };

  const handleSaveIncident = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!incTitle.trim() || !incDesc.trim()) {
      notify('warning', 'Campos requeridos', 'Completa el título y descripción del incidente.');
      return;
    }
    if ((incEstado === 'reportado_cerrado' || incReportedSic) && !incRadicado.trim()) {
      notify('warning', 'Radicado SIC requerido', 'Para marcar como Notificado / Cerrado ante SIC debes ingresar el Radicado SIC.');
      return;
    }
    setIncSaving(true);
    try {
      const now = new Date().toISOString();
      const detDate = incFechaDeteccion ? new Date(incFechaDeteccion) : null;
      const detIso = detDate && !Number.isNaN(detDate.getTime()) ? detDate.toISOString() : now;
      const ocDate = incFechaOcurrencia ? new Date(incFechaOcurrencia) : null;
      const ocIso = ocDate && !Number.isNaN(ocDate.getTime()) ? ocDate.toISOString() : detIso;
      const id = incDraftId;
      let urlArchivo = '';
      let storagePath = '';
      if (incFile) {
        try {
          const up = await Promise.race([
            uploadInventoryDocument(`cumplimiento/habeas_data/incidentes/${id}`, incFile),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error('Tiempo de espera agotado (15s) al subir soporte a Storage.')), 15000)
            ),
          ]);
          urlArchivo = up.urlArchivo;
          storagePath = up.storagePath;
        } catch (uploadErr: any) {
          console.error('[INCIDENTE-ERROR] Storage upload failed:', uploadErr);
          notify('warning', 'Soporte no subido', `${uploadErr?.message || 'Error en Storage.'} El incidente se guardará sin soporte.`);
        }
      }
      const tercero: any = partners.find((p: any) => p.id === incTerceroId);
      const hasRadicado = Boolean(incRadicado.trim());
      const finalEstado = editingIncidentId ? incEstado : (hasRadicado ? 'reportado_cerrado' : incEstado);
      const finalReportedSic = hasRadicado ? true : incReportedSic;
      const record: PrivacyIncidentRecord = {
        id,
        title: incTitle.trim(),
        detectedAt: detIso,
        fechaOcurrencia: ocIso,
        fechaDeteccion: detIso,
        baseDatosAfectada: incBaseDatos,
        tipoIncidente: incTipo,
        dimensionAfectada: incDimensiones,
        tiposDatosComprometidos: incTiposDatos,
        involucraDatosSensibles: incSensibles,
        severity: incSeverity,
        affectedSubjectsCount: Number(incAffected) || 0,
        description: incDesc.trim(),
        containmentActions: incActions.trim(),
        medidasContencion: incActions.trim(),
        medidasCorrectivas: incCorrectivas.trim(),
        estadoIncidente: finalEstado,
        notificadoTitulares: incNotifTitulares,
        ...(incNotifTitulares && incFechaNotifTitulares ? { fechaNotificacionTitulares: incFechaNotifTitulares } : {}),
        ...(tercero ? { terceroInvolucradoId: tercero.id, terceroInvolucradoNombre: tercero.name || tercero.companyName || '' } : {}),
        reportedToSic: finalReportedSic,
        ...(hasRadicado ? { sicRadicado: incRadicado.trim() } : {}),
        ...(finalReportedSic ? { sicReportedAt: now, fechaReporteSic: now } : {}),
        fechaLimiteSic: calculateArcoDeadline(detIso, 'rectificacion'),
        ...(urlArchivo ? { urlArchivo, storagePath } : {}),
        status: finalEstado === 'reportado_cerrado' ? 'cerrado' : finalReportedSic ? 'notificado_sic' : 'abierto',
        reportedBy: currentUser.name,
      };
      const cleanRecord = JSON.parse(JSON.stringify(record));
      const res = await saveGranularRecord(COLECCIONES_V3.incidentesPrivacidad, cleanRecord, currentUser.name, 'incident_created', currentUser.id);
      if (res && res.ok === false) {
        console.error('[INCIDENTE-ERROR] Firestore save failed:', res);
        notify('urgent', 'Error guardando incidente', res.userMessage || 'No se pudo guardar en Firestore.');
        return;
      }
      setIncTitle('');
      setIncAffected(0);
      setIncDesc('');
      setIncActions('');
      setIncCorrectivas('');
      setIncReportedSic(false);
      setIncRadicado('');
      setIncTerceroId('');
      setIncNotifTitulares(false);
      setIncTiposDatos([]);
      setIncFile(null);
      setEditingIncidentId(null);
      setIncDraftId(`INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`);
      setShowIncidentForm(false);
      notify(
        'success',
        editingIncidentId ? 'Incidente Actualizado' : 'Incidente Registrado',
        `Incidente ${id} guardado en bitácora SIC.`
      );
    } catch (err: any) {
      console.error('[INCIDENTE-ERROR] Unexpected:', err);
      notify('urgent', 'Error guardando incidente', err?.message || 'Error inesperado.');
    } finally {
      setIncSaving(false);
    }
  };

  const handleUpdateIncidentStatus = async (
    inc: PrivacyIncidentRecord,
    nextEstado: 'en_investigacion' | 'contencion_aplicada' | 'pendiente_sic' | 'reportado_cerrado'
  ) => {
    if (nextEstado === 'reportado_cerrado' && !inc.sicRadicado?.trim()) {
      notify('warning', 'Radicado SIC requerido', 'No puedes marcar como Reportado / Cerrado sin Radicado SIC.');
      return;
    }
    try {
      const updated: PrivacyIncidentRecord = {
        ...inc,
        estadoIncidente: nextEstado,
        status: nextEstado === 'reportado_cerrado' ? 'cerrado' : inc.status,
      };
      await saveGranularRecord(COLECCIONES_V3.incidentesPrivacidad, updated, currentUser.name, 'privacy_incident_updated', currentUser.id);
      notify('success', 'Estado actualizado', `Incidente ${inc.id} actualizado.`);
    } catch (err: any) {
      notify('urgent', 'Error actualizando incidente', err?.message || 'Error inesperado.');
    }
  };

  const handleEditIncident = (inc: PrivacyIncidentRecord) => {
    setEditingIncidentId(inc.id);
    setIncDraftId(inc.id);
    setIncTitle(inc.title);
    setIncSeverity(inc.severity);
    setIncFechaOcurrencia((inc.fechaOcurrencia || inc.detectedAt).slice(0, 16));
    setIncFechaDeteccion((inc.fechaDeteccion || inc.detectedAt).slice(0, 16));
    setIncBaseDatos(inc.baseDatosAfectada || 'BD Clientes / CRM');
    setIncTipo(inc.tipoIncidente || 'Violación de seguridad');
    setIncDimensiones(inc.dimensionAfectada || ['Confidencialidad']);
    setIncTiposDatos(inc.tiposDatosComprometidos || []);
    setIncSensibles(Boolean(inc.involucraDatosSensibles));
    setIncAffected(inc.affectedSubjectsCount || 0);
    setIncTerceroId(inc.terceroInvolucradoId || '');
    setIncDesc(inc.description || '');
    setIncActions(inc.medidasContencion || inc.containmentActions || '');
    setIncCorrectivas(inc.medidasCorrectivas || '');
    setIncEstado(inc.estadoIncidente || 'en_investigacion');
    setIncRadicado(inc.sicRadicado || '');
    setIncNotifTitulares(Boolean(inc.notificadoTitulares));
    setIncFechaNotifTitulares(inc.fechaNotificacionTitulares || new Date().toISOString().slice(0, 10));
    setIncReportedSic(Boolean(inc.reportedToSic));
    setIncFile(null);
    setShowIncidentForm(true);
  };

  const handleExportSicSummary = (inc: PrivacyIncidentRecord) => {
    const limite = inc.fechaLimiteSic || calculateArcoDeadline(inc.detectedAt, 'rectificacion');
    const win = window.open('', '_blank', 'width=860,height=720');
    if (!win) return;
    win.document.write(`
      <html>
        <head>
          <title>Resumen RNBD - ${inc.id}</title>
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
          <h1>INTECKNO S.A.S. — BORRADOR DE REPORTE DE INCIDENTE RNBD (SIC)</h1>
          <div class="sub">
            <strong>Rol:</strong> Responsable del Tratamiento · <strong>Oficial que genera el reporte:</strong> ${currentUser.name}<br/>
            Generado: ${new Date().toLocaleString('es-CO', { timeZone: 'America/Bogota' })} COT
          </div>
          <table>
            <tr><th>ID Incidente</th><td>${inc.id}</td></tr>
            <tr><th>Título / Tipología</th><td>${inc.title} (${inc.tipoIncidente || 'N/D'})</td></tr>
            <tr><th>Base de Datos Afectada</th><td>${inc.baseDatosAfectada || 'N/D'}</td></tr>
            <tr><th>Fecha Ocurrencia / Detección</th><td>${(inc.fechaOcurrencia || inc.detectedAt).slice(0, 16).replace('T', ' ')} / ${inc.detectedAt.slice(0, 16).replace('T', ' ')}</td></tr>
            <tr><th>Plazo Máximo Legal SIC (15d háb.)</th><td>${limite}</td></tr>
            <tr><th>Titulares Afectados / Sensibles</th><td>${inc.affectedSubjectsCount} · Datos sensibles: ${inc.involucraDatosSensibles ? 'Sí' : 'No'}</td></tr>
            <tr><th>Notificación a Titulares</th><td>${inc.notificadoTitulares ? 'Sí' : 'No'}${inc.fechaNotificacionTitulares ? ` (${inc.fechaNotificacionTitulares})` : ''}</td></tr>
            <tr><th>Dimensión CIA</th><td>${(inc.dimensionAfectada || []).join(', ') || 'N/D'}</td></tr>
            <tr><th>Descripción de los Hechos</th><td>${inc.description}</td></tr>
            <tr><th>Medidas de Contención</th><td>${inc.medidasContencion || inc.containmentActions || 'N/D'}</td></tr>
            <tr><th>Medidas Correctivas</th><td>${inc.medidasCorrectivas || 'N/D'}</td></tr>
            <tr><th>Radicado SIC</th><td>${inc.sicRadicado || 'Pendiente'}</td></tr>
          </table>
          <div class="sig">Firma Responsable / Oficial de Protección de Datos<br/>INTECKNO S.A.S.</div>
          <script>window.onload = () => window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 -b  pb-3">
        <button
          type="button"
          onClick={() => setSubTab('consents')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
            subTab === 'consents' ? 'bg-[#0284C7] text-white' : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
          }`}
        >
          <FileCheck2 className="h-3.5 w-3.5" />
          Autorizaciones ({consents.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('arco')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
            subTab === 'arco' ? 'bg-[#0284C7] text-white' : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          Solicitudes ARCO ({arcoRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('incidents')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
            subTab === 'incidents' ? 'bg-[#0284C7] text-white' : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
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
                    const nextType = map[val] || 'supplier';
                    setSubjectType(nextType);
                    if (nextType === 'employee' || nextType === 'candidate') setBaseDatosRnbd('BD Gestión Humana');
                    else if (nextType === 'supplier') setBaseDatosRnbd('BD Proveedores');
                    else if (nextType === 'client') setBaseDatosRnbd('BD Clientes / CRM');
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
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Nombre Completo del Titular</label>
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
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Documento de Identidad (CC / CE / Pasaporte)</label>
                <input
                  type="text"
                  required
                  value={subjectDocument}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSubjectDocument(val);
                    const norm = val.trim().toLowerCase();
                    if (!norm) return;
                    const p: any = partners.find((x: any) => String(x.taxId || x.documentId || '').trim().toLowerCase() === norm);
                    if (p) {
                      if (!subjectName.trim()) setSubjectName(p.name || p.companyName || '');
                      if (!subjectEmail.trim() && p.email) setSubjectEmail(p.email);
                      return;
                    }
                    const emp: any = employees.find((x: any) => String(x.nationalId || x.cedula || x.documentId || '').trim().toLowerCase() === norm);
                    if (emp) {
                      if (!subjectName.trim()) setSubjectName(emp.name || emp.fullName || '');
                      if (!subjectEmail.trim() && emp.email) setSubjectEmail(emp.email);
                    }
                  }}
                  placeholder="Número de documento (CC / CE / Pasaporte)"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Correo Electrónico</label>
                <input
                  type="email"
                  value={subjectEmail}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSubjectEmail(val);
                    const norm = val.trim().toLowerCase();
                    if (!norm) return;
                    const p: any = partners.find((x: any) => String(x.email || '').trim().toLowerCase() === norm);
                    if (p) {
                      if (!subjectName.trim()) setSubjectName(p.name || p.companyName || '');
                      if (!subjectDocument.trim()) setSubjectDocument(p.taxId || p.documentId || '');
                      return;
                    }
                    const emp: any = employees.find((x: any) => String(x.email || '').trim().toLowerCase() === norm);
                    if (emp) {
                      if (!subjectName.trim()) setSubjectName(emp.name || emp.fullName || '');
                      if (!subjectDocument.trim()) setSubjectDocument(emp.nationalId || emp.cedula || emp.documentId || '');
                    }
                  }}
                  placeholder="correo@ejemplo.com"
                  className="w-full rounded-lg   bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Fecha de Otorgamiento</label>
                <input
                  type="date"
                  required
                  value={consentGrantedDate}
                  onChange={(e) => setConsentGrantedDate(e.target.value)}
                  className="w-full rounded-lg bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <CreatableSelect
                  label="Base de Datos RNBD"
                  value={baseDatosRnbd}
                  onChange={setBaseDatosRnbd}
                  options={['BD Gestión Humana', 'BD Proveedores', 'BD Clientes / CRM', 'BD Visitantes & SST']}
                  allowCustomText={false}
                />
              </div>
              <div>
                <CreatableSelect
                  label="Versión de Política"
                  value={versionPolitica}
                  onChange={setVersionPolitica}
                  options={['Política v2.1 - Vigente 2026', 'Política v2.0 - 2025']}
                  allowCustomText={true}
                />
              </div>
              <div className="md:col-span-2">
                <label className="mb-1.5 block text-xs font-bold text-[#94A3B8]">Finalidades Autorizadas (Selección múltiple)</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    'Gestión Contractual y Facturación',
                    'Nómina, RRHH y SST',
                    'Comunicaciones Comerciales',
                    'Control de Acceso y Videovigilancia',
                  ].map((fin) => {
                    const active = selectedFinalidades.includes(fin);
                    return (
                      <button
                        key={fin}
                        type="button"
                        onClick={() =>
                          setSelectedFinalidades((prev) =>
                            prev.includes(fin) ? prev.filter((x) => x !== fin) : [...prev, fin]
                          )
                        }
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                          active
                            ? 'bg-[#0284C7] text-white'
                            : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
                        }`}
                      >
                        {active ? '✓ ' : ''}{fin}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="md:col-span-2 space-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F8FAFC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={datosSensibles}
                    onChange={(e) => setDatosSensibles(e.target.checked)}
                  />
                  ¿Incluye autorización explícita para Datos Sensibles (SST / Biometría / Salud)?
                </label>
                {datosSensibles && (
                  <div className="flex items-start gap-2 rounded-lg bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>Ley 1581 (Art. 6): Se informó al titular que no está obligado a autorizar el tratamiento de datos sensibles.</span>
                  </div>
                )}
              </div>
              <div className="md:col-span-2">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-bold text-[#94A3B8]">Prueba de Autorización (PDF/Imagen)</label>
                  {consentFile && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => window.open(URL.createObjectURL(consentFile), '_blank', 'noopener,noreferrer')}
                        className="inline-flex items-center gap-1 bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        Ver
                      </button>
                      <button type="button" onClick={() => setConsentFile(null)} className="text-[10px] font-bold text-rose-300 hover:underline cursor-pointer">
                        Quitar
                      </button>
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setConsentFile(e.target.files?.[0] || null)}
                  className="w-full rounded-xl bg-[#1E222B] p-1.5 text-xs text-[#F8FAFC] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
                />
              </div>
              <div className="flex justify-end gap-2 md:col-span-2">
                <button type="button" onClick={() => setShowConsentForm(false)} className="rounded-lg   bg-[#1E222B] px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">
                  Cancelar
                </button>
                <button type="submit" className="rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 px-4 py-2 text-xs font-bold text-white cursor-pointer">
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
                    <th className="px-3 py-2.5 font-bold">Titular / Documento</th>
                    <th className="w-36 px-3 py-2.5 font-bold">BD RNBD</th>
                    <th className="px-3 py-2.5 font-bold">Finalidades / Sensibles</th>
                    <th className="w-40 px-3 py-2.5 font-bold">Fecha / Política</th>
                    <th className="w-28 px-3 py-2.5 font-bold">Estado</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262B38]">
                  {consents.map((c) => {
                    const isSustituida = c.estado === 'sustituida';
                    const isRevoked = !isSustituida && (c.estado === 'revocada_total' || c.estado === 'revocada_parcial' || c.granted === false);
                    return (
                    <tr key={c.id} className="hover:bg-[#161920]">
                      <td className="px-3 py-2.5 text-[#F8FAFC]">
                        <div className="font-semibold">{c.subjectName}</div>
                        <div className="text-[11px] font-mono text-[#94A3B8]">{c.subjectDocument}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[#94A3B8]">{c.baseDatosRnbd || 'BD General'}</td>
                      <td className="px-3 py-2.5 text-[#94A3B8]">
                        <div>{c.finalidades?.length ? c.finalidades.join(', ') : c.purpose}</div>
                        {c.datosSensibles && (
                          <span className="mt-1 inline-block rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            Datos Sensibles
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[#94A3B8]">
                        <div className="font-mono">{c.grantedAt.slice(0, 10)}</div>
                        <div className="text-[10px]">{c.versionPolitica || 'Política v2.1'}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            isSustituida
                              ? 'bg-[#262B38] text-[#94A3B8]'
                              : isRevoked
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {isSustituida ? 'Sustituida / Histórica' : isRevoked ? 'Revocada' : 'Vigente'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {c.urlArchivo && (
                            <a href={c.urlArchivo} target="_blank" rel="noopener noreferrer" className="text-[#38BDF8] font-bold hover:underline">
                              Ver Prueba
                            </a>
                          )}
                          {!isRevoked && !isSustituida && (
                            <button
                              type="button"
                              onClick={() => handleRevokeConsent(c)}
                              className="rounded bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-700 cursor-pointer"
                            >
                              Revocar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setSubTab('arco');
                              setShowArcoForm(true);
                              setRequesterName(c.subjectName);
                              setRequesterDocument(c.subjectDocument);
                              setRequesterEmail(c.subjectEmail || '');
                            }}
                            className="rounded bg-[#0284C7] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#0284C7]/90 cursor-pointer"
                          >
                            Crear Solicitud ARCO
                          </button>
                          <button
                            type="button"
                            onClick={() => setConsentLogTarget(c)}
                            className="rounded bg-[#262B38] px-2 py-1 text-[10px] font-bold text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
                          >
                            Historial / Log
                          </button>
                          {canDeleteCompliance && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ col: COLECCIONES_V3.autorizacionesHabeasData, id: c.id, label: c.subjectName })}
                              className="rounded bg-rose-500/20 p-1 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                              title="Eliminar autorización"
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
                    if (val.startsWith('Consulta')) {
                      setArcoType('consulta');
                      setDerechoEspecifico('Acceso');
                    } else if (val.startsWith('Rectificación')) {
                      setArcoType('rectificacion');
                      setDerechoEspecifico('Rectificación');
                    } else if (val.startsWith('Supresión')) {
                      setArcoType('supresion');
                      setDerechoEspecifico('Cancelación');
                    } else {
                      setArcoType('revocatoria');
                      setDerechoEspecifico('Oposición');
                    }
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
                <CreatableSelect
                  label="Derecho Específico (ARCO)"
                  value={derechoEspecifico}
                  onChange={(val) => {
                    if (val === 'Acceso' || val === 'Rectificación' || val === 'Cancelación' || val === 'Oposición') {
                      setDerechoEspecifico(val);
                    }
                  }}
                  options={['Acceso', 'Rectificación', 'Cancelación', 'Oposición']}
                  allowCustomText={false}
                  placeholder="Seleccionar derecho..."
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
                  onChange={(e) => {
                    const val = e.target.value;
                    setRequesterDocument(val);
                    const norm = val.trim().toLowerCase();
                    if (!norm) return;
                    const p: any = partners.find((x: any) => String(x.taxId || x.documentId || '').trim().toLowerCase() === norm);
                    if (p) {
                      if (!requesterName.trim()) setRequesterName(p.name || p.companyName || '');
                      if (!requesterEmail.trim() && p.email) setRequesterEmail(p.email);
                      return;
                    }
                    const emp: any = employees.find((x: any) => String(x.nationalId || x.cedula || x.documentId || '').trim().toLowerCase() === norm);
                    if (emp) {
                      if (!requesterName.trim()) setRequesterName(emp.name || emp.fullName || '');
                      if (!requesterEmail.trim() && emp.email) setRequesterEmail(emp.email);
                    }
                  }}
                  placeholder="Número de documento (CC / CE / Pasaporte)"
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
              <div>
                <CreatableSelect
                  label="Calidad del Solicitante"
                  value={calidadSolicitante}
                  onChange={(val) => {
                    if (
                      val === 'Titular de los datos' ||
                      val === 'Apoderado / Representante' ||
                      val === 'Causahabiente (Heredero)'
                    ) {
                      setCalidadSolicitante(val);
                    }
                  }}
                  options={[
                    'Titular de los datos',
                    'Apoderado / Representante',
                    'Causahabiente (Heredero)',
                  ]}
                  allowCustomText={false}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Fecha de Recepción</label>
                <input
                  type="date"
                  required
                  value={arcoReceivedDate}
                  onChange={(e) => setArcoReceivedDate(e.target.value)}
                  className="w-full rounded-lg bg-[#1E222B] px-3 py-2 text-xs text-[#F8FAFC]"
                />
              </div>
              <div>
                <CreatableSelect
                  label="Canal de Entrada"
                  value={canalEntrada}
                  onChange={setCanalEntrada}
                  options={['Correo electrónico', 'Portal Web', 'Físico / Ventanilla', 'Llamada']}
                  allowCustomText={false}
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
              {matchedModules.length > 0 && (
                <div className="md:col-span-2 space-y-2">
                  <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                    <span>✓ Titular encontrado en: {matchedModules.join(' · ')}</span>
                  </div>
                  {arcoType === 'supresion' && (
                    <div className="flex items-start gap-2 rounded-lg bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>Aplica deber legal de conservación (DIAN / Contratos / Laboral): no borrar físicamente; usar respuesta de conservación.</span>
                    </div>
                  )}
                </div>
              )}
              {arcoType !== 'consulta' && (
                <div className="md:col-span-2 flex items-start gap-2 rounded-lg bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Al radicar este reclamo, el sistema marcará al titular como 'Reclamo en trámite' (plazo máximo legal: 2 días hábiles).</span>
                </div>
              )}
              <div className="md:col-span-2">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-bold text-[#94A3B8]">Soporte de la Solicitud / Identidad (PDF/Imagen)</label>
                  {arcoFile && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => window.open(URL.createObjectURL(arcoFile), '_blank', 'noopener,noreferrer')}
                        className="inline-flex items-center gap-1 bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        <Eye className="h-3 w-3" />
                        Ver
                      </button>
                      <button type="button" onClick={() => setArcoFile(null)} className="text-[10px] font-bold text-rose-300 hover:underline cursor-pointer">
                        Quitar
                      </button>
                    </div>
                  )}
                </div>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setArcoFile(e.target.files?.[0] || null)}
                  className="w-full rounded-xl bg-[#1E222B] p-1.5 text-xs text-[#F8FAFC] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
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
            <div className="overflow-x-auto overflow-y-visible rounded-xl bg-[#1E222B]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#0B1E38] text-white">
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Radicado</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Tipo / Derecho</th>
                    <th className="px-3 py-2.5 font-bold">Solicitante / ID</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Radicación</th>
                    <th className="whitespace-nowrap min-w-[140px] px-3 py-2.5 font-bold">Límite Legal</th>
                    <th className="min-w-[190px] px-3 py-2.5 font-bold">Estado</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262B38]">
                  {arcoRequests.map((req) => {
                    const isConsulta = req.requestType === 'consulta';
                    const effectiveStatus: ArcoRequestStatus =
                      isConsulta && (req.status === 'incompleta_requerida' || req.status === 'desistida')
                        ? 'en_tramite'
                        : req.status;
                    const isFinalStatus = effectiveStatus === 'respondida' || effectiveStatus === 'desistida';
                    const isAdminOrGerencia =
                      currentUser?.role === 'admin_sistemas' || currentUser?.role === 'gerente_general';
                    const daysLeft = getBusinessDaysRemaining(req.legalDeadlineAt);
                    const semaforoCls =
                      effectiveStatus === 'respondida'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : daysLeft <= 0
                        ? 'bg-rose-500/20 text-rose-300'
                        : daysLeft <= 3
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300';
                    const statusLabelMap: Record<string, string> = {
                      radicada: 'Radicada',
                      en_tramite: isConsulta ? 'En Trámite' : 'En Trámite (Reclamo en trámite)',
                      incompleta_requerida: 'Incompleta / Requerida',
                      prorrogada: 'Prorrogada',
                      respondida: 'Respondida',
                      desistida: 'Desistida (Cerrada por abandono)',
                      rechazada: 'Rechazada',
                    };
                    const statusOptions = isConsulta
                      ? ['Radicada', 'En Trámite', 'Prorrogada', 'Respondida']
                      : [
                          'Radicada',
                          'En Trámite (Reclamo en trámite)',
                          'Incompleta / Requerida',
                          'Prorrogada',
                          'Respondida',
                          'Desistida (Cerrada por abandono)',
                        ];
                    const derechoLabel =
                      req.derechoEspecifico ||
                      (req.requestType === 'consulta'
                        ? 'Acceso'
                        : req.requestType === 'rectificacion'
                        ? 'Rectificación'
                        : req.requestType === 'supresion'
                        ? 'Cancelación'
                        : 'Oposición');
                    const desistimientoFecha =
                      req.desistimientoAt ||
                      (() => {
                        const d = new Date(req.requeridoAt || req.receivedAt || new Date().toISOString());
                        d.setMonth(d.getMonth() + 2);
                        return d.toISOString().slice(0, 10);
                      })();
                    return (
                    <tr key={req.id} className="hover:bg-[#161920]">
                      <td className="px-3 py-2.5 font-mono font-bold whitespace-nowrap text-[#F8FAFC]">{req.id}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-bold uppercase text-[#F8FAFC]">{req.requestType}</div>
                        <span className="mt-0.5 inline-block rounded bg-[#262B38] px-1.5 py-0.5 text-[10px] font-semibold text-[#94A3B8]">
                          {derechoLabel}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[#F8FAFC]">
                        <div className="font-semibold">{req.requesterName}</div>
                        <div className="text-[11px] font-mono text-[#94A3B8]">{req.requesterDocument}</div>
                        {req.titularEncontradoEn && req.titularEncontradoEn.length > 0 && (
                          <div className="mt-0.5 text-[10px] text-[#38BDF8]">
                            {req.titularEncontradoEn.join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-mono whitespace-nowrap text-[#94A3B8]">
                        {req.receivedAt?.slice(0, 10) || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono whitespace-nowrap min-w-[140px]">
                        {effectiveStatus === 'incompleta_requerida' ? (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                            Desistimiento: {desistimientoFecha}
                          </span>
                        ) : (
                          <>
                            <span className="text-[#F8FAFC] mr-2">{req.legalDeadlineAt}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${semaforoCls}`}>
                              {effectiveStatus === 'respondida'
                                ? 'Cerrada'
                                : effectiveStatus === 'desistida'
                                ? 'Desistida'
                                : daysLeft <= 0
                                ? 'Vencida'
                                : `${daysLeft}d háb.`}
                            </span>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-2.5 min-w-[190px]">
                        <CreatableSelect
                          value={statusLabelMap[effectiveStatus] || effectiveStatus}
                          disabled={isFinalStatus && !isAdminOrGerencia}
                          onChange={(val) => {
                            const revMap: Record<string, ArcoRequestStatus> = {
                              Radicada: 'radicada',
                              'En Trámite': 'en_tramite',
                              'En Trámite (Reclamo en trámite)': 'en_tramite',
                              'Incompleta / Requerida': 'incompleta_requerida',
                              Prorrogada: 'prorrogada',
                              Respondida: 'respondida',
                              Desistida: 'desistida',
                              'Desistida (Cerrada por abandono)': 'desistida',
                            };
                            if (revMap[val]) handleUpdateArcoStatus(req, revMap[val]);
                          }}
                          options={statusOptions}
                          allowCustomText={false}
                        />
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {!isFinalStatus && (
                            <>
                              {effectiveStatus !== 'prorrogada' && !req.fechaProrroga && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setProrrogaTarget(req);
                                    setProrrogaReason('');
                                  }}
                                  className="inline-flex items-center gap-1 rounded bg-[#F97316] px-2 py-1 text-[11px] font-bold text-white hover:bg-[#EA580C] cursor-pointer"
                                >
                                  <Clock className="h-3 w-3" />
                                  Prorrogar
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setResponseTarget(req);
                                  setResponseSummary(req.responseSummary || '');
                                  setResponseFile(null);
                                }}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Responder / Cerrar
                              </button>
                            </>
                          )}
                          {req.urlArchivo && (
                            <a
                              href={req.urlArchivo}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] font-bold text-[#0284C7] hover:underline"
                            >
                              Ver Soporte
                            </a>
                          )}
                          {canDeleteCompliance && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ col: COLECCIONES_V3.solicitudesArco, id: req.id, label: `${req.id} (${req.requesterName})` })}
                              className="rounded bg-rose-500/20 p-1 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                              title="Eliminar solicitud ARCO"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );})}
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
            <form noValidate onSubmit={handleSaveIncident} className="rounded-2xl bg-[#161920] p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#F8FAFC]">
                  {editingIncidentId ? `Editar Incidente ${editingIncidentId}` : 'Nuevo Registro de Incidente'}
                </span>
                <span className="rounded bg-[#262B38] px-2 py-0.5 font-mono text-[11px] font-bold text-[#38BDF8]">
                  {incDraftId}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#1E222B] p-4 md:grid-cols-2">
                <div className="md:col-span-2 text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                  1. Detección y Alcance
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Título del Incidente</label>
                  <input
                    type="text"
                    required
                    value={incTitle}
                    onChange={(e) => setIncTitle(e.target.value)}
                    placeholder="Descripción breve"
                    className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <CreatableSelect
                    label="Severidad"
                    value={incSeverity === 'baja' ? 'Baja' : incSeverity === 'media' ? 'Media' : incSeverity === 'alta' ? 'Alta' : 'Crítica'}
                    onChange={(val) => {
                      const map: Record<string, IncidentSeverity> = { Baja: 'baja', Media: 'media', Alta: 'alta', Crítica: 'critica' };
                      setIncSeverity(map[val] || 'media');
                    }}
                    options={['Baja', 'Media', 'Alta', 'Crítica']}
                    allowCustomText={false}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Fecha/Hora Ocurrencia</label>
                  <input
                    type="datetime-local"
                    value={incFechaOcurrencia}
                    onChange={(e) => setIncFechaOcurrencia(e.target.value)}
                    className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Fecha/Hora Detección (Plazo SIC +15d háb.)</label>
                  <input
                    type="datetime-local"
                    value={incFechaDeteccion}
                    onChange={(e) => setIncFechaDeteccion(e.target.value)}
                    className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                  <div className="mt-1 text-[11px] font-mono text-[#38BDF8]">
                    Límite legal de reporte: {calculateArcoDeadline(incFechaDeteccion ? new Date(incFechaDeteccion).toISOString() : new Date().toISOString(), 'rectificacion')} (15 días hábiles)
                  </div>
                </div>
                <div>
                  <CreatableSelect
                    label="Base de Datos Afectada"
                    value={incBaseDatos}
                    onChange={setIncBaseDatos}
                    options={['BD Gestión Humana', 'BD Proveedores', 'BD Clientes / CRM', 'BD Visitantes & SST']}
                    allowCustomText={true}
                  />
                </div>
                <div>
                  <CreatableSelect
                    label="Tipo de Incidente"
                    value={incTipo}
                    onChange={setIncTipo}
                    options={['Violación de seguridad', 'Acceso no autorizado', 'Pérdida / Robo', 'Adulteración', 'Divulgación indebida']}
                    allowCustomText={false}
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
                    className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <CreatableSelect
                    label="Tercero Involucrado (Opcional)"
                    value={(partners.find((p: any) => p.id === incTerceroId) as any)?.name || ''}
                    onChange={(val) => {
                      const found: any = partners.find((p: any) => (p.name || p.companyName) === val);
                      setIncTerceroId(found?.id || '');
                    }}
                    options={partners.map((p: any) => p.name || p.companyName).filter(Boolean)}
                    placeholder="Seleccionar tercero..."
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold text-[#94A3B8]">Dimensión CIA</label>
                  <div className="flex flex-wrap gap-3">
                    {['Confidencialidad', 'Integridad', 'Disponibilidad'].map((dim) => (
                      <label key={dim} className="inline-flex items-center gap-1.5 text-xs text-[#F8FAFC] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={incDimensiones.includes(dim)}
                          onChange={(e) =>
                            setIncDimensiones((prev) =>
                              e.target.checked ? [...prev, dim] : prev.filter((x) => x !== dim)
                            )
                          }
                        />
                        {dim}
                      </label>
                    ))}
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-xs font-bold text-[#94A3B8]">Tipos de Datos Comprometidos</label>
                  <div className="flex flex-wrap gap-2">
                    {['Identificación', 'Ubicación / Contacto', 'Financieros', 'Salud / Biométricos', 'Laborales'].map((td) => {
                      const active = incTiposDatos.includes(td);
                      return (
                        <button
                          key={td}
                          type="button"
                          onClick={() =>
                            setIncTiposDatos((prev) => (prev.includes(td) ? prev.filter((x) => x !== td) : [...prev, td]))
                          }
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                            active ? 'bg-[#0284C7] text-white' : 'bg-[#262B38] text-[#94A3B8] hover:bg-[#323846]'
                          }`}
                        >
                          {active ? '✓ ' : ''}{td}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F8FAFC] cursor-pointer">
                    <input type="checkbox" checked={incSensibles} onChange={(e) => setIncSensibles(e.target.checked)} />
                    ¿Involucra datos sensibles?
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#1E222B] p-4">
                <div className="text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                  2. Análisis y Contención
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-bold text-[#94A3B8]">
                    <span>Descripción de los Hechos</span>
                    <span className={incDesc.length < 50 ? 'text-amber-300' : incDesc.length > 1000 ? 'text-rose-300' : 'text-emerald-300'}>
                      {incDesc.length}/1000 (mín. 50)
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={incDesc}
                    onChange={(e) => setIncDesc(e.target.value)}
                    placeholder="Detalle técnico del incidente para reporte RNBD..."
                    className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Medidas de Contención Inmediata</label>
                  <textarea
                    rows={2}
                    value={incActions}
                    onChange={(e) => setIncActions(e.target.value)}
                    placeholder="Acciones inmediatas de aislamiento o bloqueo..."
                    className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Medidas Correctivas</label>
                  <textarea
                    rows={2}
                    value={incCorrectivas}
                    onChange={(e) => setIncCorrectivas(e.target.value)}
                    placeholder="Acciones definitivas para evitar recurrencia..."
                    className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-xl bg-[#1E222B] p-4 md:grid-cols-2">
                <div className="md:col-span-2 text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                  3. Gestión Regulatoria
                </div>
                <div>
                  <CreatableSelect
                    label="Estado del Incidente"
                    value={
                      incEstado === 'en_investigacion'
                        ? 'En Investigación'
                        : incEstado === 'contencion_aplicada'
                        ? 'Contención Aplicada'
                        : incEstado === 'pendiente_sic'
                        ? 'Pendiente SIC'
                        : 'Reportado / Cerrado'
                    }
                    onChange={(val) => {
                      const map: Record<string, typeof incEstado> = {
                        'En Investigación': 'en_investigacion',
                        'Contención Aplicada': 'contencion_aplicada',
                        'Pendiente SIC': 'pendiente_sic',
                        'Reportado / Cerrado': 'reportado_cerrado',
                      };
                      setIncEstado(map[val] || 'en_investigacion');
                    }}
                    options={['En Investigación', 'Contención Aplicada', 'Pendiente SIC', 'Reportado / Cerrado']}
                    allowCustomText={false}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-[#94A3B8]">
                    Radicado SIC {incReportedSic ? '(Obligatorio)' : '(si aplica)'}
                  </label>
                  <input
                    type="text"
                    required={incReportedSic}
                    value={incRadicado}
                    onChange={(e) => setIncRadicado(e.target.value)}
                    placeholder="Número de radicado"
                    className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                  />
                </div>
                <div className="md:col-span-2 flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F8FAFC] cursor-pointer">
                    <input type="checkbox" checked={incNotifTitulares} onChange={(e) => setIncNotifTitulares(e.target.checked)} />
                    Notificado a Titulares
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#F8FAFC] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={incReportedSic}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setIncReportedSic(checked);
                        if (checked) setIncEstado('reportado_cerrado');
                      }}
                    />
                    Notificado ante la SIC
                  </label>
                </div>
                {incNotifTitulares && (
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#94A3B8]">Fecha Notificación a Titulares</label>
                    <input
                      type="date"
                      value={incFechaNotifTitulares}
                      onChange={(e) => setIncFechaNotifTitulares(e.target.value)}
                      className="w-full rounded-lg bg-[#262B38] px-3 py-2 text-xs text-[#F8FAFC]"
                    />
                  </div>
                )}
                <div className="md:col-span-2">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-bold text-[#94A3B8]">
                      Soporte / Radicado SIC <span className="font-normal text-[#94A3B8]">— Máx. 3 MB (PDF/Imagen)</span>
                    </label>
                    {incFile && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => window.open(URL.createObjectURL(incFile), '_blank', 'noopener,noreferrer')}
                          className="inline-flex items-center gap-1 bg-[#262B38] text-[#38BDF8] hover:bg-[#323846] rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer"
                        >
                          <Eye className="h-3 w-3" />
                          Ver
                        </button>
                        <button type="button" onClick={() => setIncFile(null)} className="text-[10px] font-bold text-rose-300 hover:underline cursor-pointer">
                          Quitar
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    onChange={(e) => setIncFile(e.target.files?.[0] || null)}
                    className="w-full rounded-xl bg-[#262B38] p-1.5 text-xs text-[#F8FAFC] file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button type="button" onClick={() => setShowIncidentForm(false)} className="rounded-lg bg-[#262B38] px-3 py-1.5 text-xs font-semibold text-[#94A3B8]">
                  Cancelar
                </button>
                <button type="button" onClick={() => handleSaveIncident()} disabled={incSaving} className="rounded-lg bg-[#0284C7] hover:bg-[#0284C7]/90 disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer">
                  {incSaving ? 'Guardando...' : 'Guardar Incidente'}
                </button>
              </div>
            </form>
          )}

          {incidents.length === 0 ? (
            <div className="rounded-xl  -dashed  bg-[#161920] p-8 text-center text-xs text-[#94A3B8]">
              No hay incidentes de privacidad registrados ante la SIC.
            </div>
          ) : (
            <div className="overflow-x-auto overflow-y-visible rounded-xl bg-[#1E222B]">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-[#0B1E38] text-white">
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">ID</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Detección</th>
                    <th className="px-3 py-2.5 font-bold">Incidente / BD</th>
                    <th className="w-24 px-3 py-2.5 font-bold">Severidad</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Plazo SIC (15d háb.)</th>
                    <th className="min-w-[180px] px-3 py-2.5 font-bold">Estado</th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-bold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262B38]">
                  {incidents.map((inc) => {
                    const limite = inc.fechaLimiteSic || calculateArcoDeadline(inc.detectedAt, 'rectificacion');
                    const incDays = getBusinessDaysRemaining(limite);
                    const incCls =
                      inc.estadoIncidente === 'reportado_cerrado' || inc.status === 'cerrado' || inc.reportedToSic
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : incDays <= 0
                        ? 'bg-rose-500/20 text-rose-300'
                        : incDays <= 3
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-300';
                    const estLabelMap: Record<string, string> = {
                      en_investigacion: 'En Investigación',
                      contencion_aplicada: 'Contención Aplicada',
                      pendiente_sic: 'Pendiente SIC',
                      reportado_cerrado: 'Reportado / Cerrado',
                    };
                    return (
                    <tr key={inc.id} className="hover:bg-[#161920]">
                      <td className="px-3 py-2.5 font-mono font-bold whitespace-nowrap text-[#F8FAFC]">{inc.id}</td>
                      <td className="px-3 py-2.5 font-mono whitespace-nowrap text-[#94A3B8]">{inc.detectedAt.slice(0, 10)}</td>
                      <td className="px-3 py-2.5 text-[#F8FAFC]">
                        <div className="font-semibold">{inc.title}</div>
                        <div className="text-[11px] text-[#94A3B8]">{inc.baseDatosAfectada || 'BD General'}</div>
                      </td>
                      <td className="px-3 py-2.5 uppercase text-[#94A3B8]">{inc.severity}</td>
                      <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                        <span className="text-[#F8FAFC] mr-1.5">{limite}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${incCls}`}>
                          {inc.sicRadicado
                            ? `Reportado SIC #${inc.sicRadicado}`
                            : inc.estadoIncidente === 'reportado_cerrado' || inc.reportedToSic
                            ? 'Notificado'
                            : incDays <= 0
                            ? 'Vencido'
                            : `${incDays}d`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 min-w-[180px]">
                        {(() => {
                          const hasRadicado = Boolean(inc.sicRadicado?.trim());
                          const effectiveEstado = inc.estadoIncidente || (hasRadicado ? 'reportado_cerrado' : 'en_investigacion');
                          return (
                            <CreatableSelect
                              value={estLabelMap[effectiveEstado] || 'En Investigación'}
                              disabled={hasRadicado}
                              onChange={(val) => {
                                const rev: Record<string, 'en_investigacion' | 'contencion_aplicada' | 'pendiente_sic' | 'reportado_cerrado'> = {
                                  'En Investigación': 'en_investigacion',
                                  'Contención Aplicada': 'contencion_aplicada',
                                  'Pendiente SIC': 'pendiente_sic',
                                  'Reportado / Cerrado': 'reportado_cerrado',
                                };
                                if (rev[val]) handleUpdateIncidentStatus(inc, rev[val]);
                              }}
                              options={['En Investigación', 'Contención Aplicada', 'Pendiente SIC', 'Reportado / Cerrado']}
                              allowCustomText={false}
                            />
                          );
                        })()}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEditIncident(inc)}
                            className="rounded bg-[#262B38] px-2 py-1 text-[10px] font-bold text-[#F8FAFC] hover:bg-[#323846] cursor-pointer"
                          >
                            Editar / Gestionar
                          </button>
                          {inc.urlArchivo && (
                            <a href={inc.urlArchivo} target="_blank" rel="noopener noreferrer" className="text-[#38BDF8] font-bold hover:underline">
                              Ver Soporte
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleExportSicSummary(inc)}
                            className="rounded bg-[#0284C7] px-2 py-1 text-[10px] font-bold text-white hover:bg-[#0284C7]/90 cursor-pointer"
                          >
                            Exportar Resumen SIC
                          </button>
                          {canDeleteCompliance && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget({ col: COLECCIONES_V3.incidentesPrivacidad, id: inc.id, label: inc.title })}
                              className="rounded bg-rose-500/20 p-1 text-rose-300 hover:bg-rose-500/30 cursor-pointer"
                              title="Eliminar incidente"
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
        </div>
      )}

      {prorrogaTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <form onSubmit={handleConfirmProrroga} className="w-full max-w-md bg-[#1E222B] rounded-2xl p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-[#F8FAFC]">Prorrogar Solicitud {prorrogaTarget.id}</h4>
              <p className="text-xs text-[#94A3B8] mt-1">
                Sumará +{prorrogaTarget.requestType === 'consulta' ? 5 : 8} días hábiles a {prorrogaTarget.legalDeadlineAt}.
              </p>
            </div>
            <textarea
              required
              rows={3}
              value={prorrogaReason}
              onChange={(e) => setProrrogaReason(e.target.value)}
              placeholder="Justificación legal/operativa de la prórroga..."
              className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] placeholder-[#94A3B8] text-xs focus:outline-hidden"
            />
            <label className="flex items-start gap-2 text-xs text-[#F8FAFC] cursor-pointer">
              <input
                type="checkbox"
                checked={prorrogaNotificada}
                onChange={(e) => setProrrogaNotificada(e.target.checked)}
                className="mt-0.5"
              />
              <span>Confirmo que se notificó la prórroga al titular antes del vencimiento inicial</span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setProrrogaTarget(null)} className="px-3 py-1.5 rounded-xl bg-[#262B38] text-[#94A3B8] text-xs font-bold cursor-pointer">
                Cancelar
              </button>
              <button type="submit" disabled={!prorrogaReason.trim() || !prorrogaNotificada} className="px-3 py-1.5 rounded-xl bg-[#F97316] disabled:opacity-50 text-white text-xs font-bold cursor-pointer">
                Confirmar Prórroga
              </button>
            </div>
          </form>
        </div>
      )}

      {responseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <form onSubmit={handleConfirmResponse} className="w-full max-w-md bg-[#1E222B] rounded-2xl p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-[#F8FAFC]">Responder y Cerrar {responseTarget.id}</h4>
              <p className="text-xs text-[#94A3B8] mt-1">Registra el resumen de respuesta y adjunta el soporte PDF/imagen:</p>
            </div>
            <CreatableSelect
              label="Sentido de la Respuesta"
              value={sentidoRespuesta}
              onChange={(val) => {
                if (
                  val === 'Accedida / Procedente' ||
                  val === 'Parcial' ||
                  val === 'Negada por deber legal / contractual'
                ) {
                  setSentidoRespuesta(val);
                }
              }}
              options={[
                'Accedida / Procedente',
                'Parcial',
                'Negada por deber legal / contractual',
              ]}
              allowCustomText={false}
            />
            <textarea
              required
              rows={3}
              value={responseSummary}
              onChange={(e) => setResponseSummary(e.target.value)}
              placeholder="Resumen de la respuesta entregada al titular..."
              className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] placeholder-[#94A3B8] text-xs focus:outline-hidden"
            />
            <input
              type="file"
              accept=".pdf,image/*"
              onChange={(e) => setResponseFile(e.target.files?.[0] || null)}
              className="w-full rounded-xl bg-[#262B38] p-1.5 text-xs text-[#F8FAFC] file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-[#0284C7] file:text-white file:font-bold cursor-pointer"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResponseTarget(null)} className="px-3 py-1.5 rounded-xl bg-[#262B38] text-[#94A3B8] text-xs font-bold cursor-pointer">
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!responseSummary.trim() || (!responseFile && !responseTarget.urlArchivo)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Guardar Respuesta
              </button>
            </div>
          </form>
        </div>
      )}
      {consentLogTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[#1E222B] rounded-2xl p-5 space-y-3 text-xs">
            <h4 className="text-sm font-bold text-[#F8FAFC]">Historial de Autorización {consentLogTarget.id}</h4>
            <div className="space-y-1.5 text-[#94A3B8] bg-[#161920] p-3 rounded-xl">
              <p><strong className="text-[#F8FAFC]">Titular:</strong> {consentLogTarget.subjectName} ({consentLogTarget.subjectDocument})</p>
              <p><strong className="text-[#F8FAFC]">Registrado por:</strong> {consentLogTarget.registradoPor || consentLogTarget.recordedBy}</p>
              <p><strong className="text-[#F8FAFC]">Fecha registro:</strong> {(consentLogTarget.createdAt || consentLogTarget.grantedAt) ? `${new Date(consentLogTarget.createdAt || consentLogTarget.grantedAt).toLocaleString('es-CO', { timeZone: 'America/Bogota' })} COT` : '—'}</p>
              {(consentLogTarget.estado === 'revocada_total' ||
                consentLogTarget.estado === 'revocada_parcial' ||
                consentLogTarget.revocadoPor ||
                consentLogTarget.revokedAt) && (
                <>
                  <p><strong className="text-rose-300">Revocado por:</strong> {consentLogTarget.revocadoPor || 'Sistema'}</p>
                  <p><strong className="text-rose-300">Fecha revocatoria:</strong> {(consentLogTarget.revocadoAt || consentLogTarget.revokedAt) ? `${new Date(consentLogTarget.revocadoAt || consentLogTarget.revokedAt || '').toLocaleString('es-CO', { timeZone: 'America/Bogota' })} COT` : '—'}</p>
                </>
              )}
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={() => setConsentLogTarget(null)} className="px-3 py-1.5 rounded-xl bg-[#262B38] text-[#F8FAFC] font-bold cursor-pointer">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Eliminar registro de cumplimiento"
        message={`¿Seguro que deseas eliminar "${deleteTarget?.label || ''}"? Esta acción quedará registrada en auditoría.`}
        requireConfirmWord={true}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await softDeleteGranularDoc(deleteTarget.col, deleteTarget.id, currentUser.name, currentUser.id);
            notify('info', 'Registro eliminado', `${deleteTarget.label} eliminado correctamente.`);
            setDeleteTarget(null);
          } catch (err: any) {
            notify('urgent', 'Error al eliminar', err?.message || 'No se pudo eliminar el registro.');
          }
        }}
      />
    </div>
  );
};
