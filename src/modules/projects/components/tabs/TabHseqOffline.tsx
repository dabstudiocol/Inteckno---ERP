import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  Wifi,
  WifiOff,
  Plus,
  FileCheck,
  Flame,
  Compass,
  Radio,
  UserCheck,
  CheckCircle2,
  Calendar,
  Clock,
  Mountain,
  Trash2,
  Info
} from 'lucide-react';
import { Project } from '../../../../types';
import { TelefericoPermitType } from '../../../../types/ProjectSchema';
import { MedicalAptitude, WorkPermit, WorkerCertification } from '../../../../types/hseq';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import { DetailModal } from '../../../../components/common/DetailModal';
import { TabHseqPermitModal } from './TabHseqPermitModal';
import { useErp } from '../../../../core/storage/erpStore';
import { subscribeGranularCollection } from '../../../../core/services/bloqueB2Repositories';
import { validateWorkPermitHardGates } from '../../../hseq/engines/hseqEngine';
import {
  saveOrEnqueueWorkPermit,
  getOfflinePermitsByProject,
  syncOfflinePermitsToFirebase,
  StoredPermitRecord,
} from '../../../../core/services/hseqOfflineService';

interface TabHseqOfflineProps {
  project: Project;
}

export const TabHseqOffline: React.FC<TabHseqOfflineProps> = ({ project }) => {
  const { users, employees, currentUser } = useErp();

  const [cloudPermits, setCloudPermits] = useState<WorkPermit[]>([]);
  const [offlinePermits, setOfflinePermits] = useState<StoredPermitRecord[]>([]);
  const [aptitudes, setAptitudes] = useState<MedicalAptitude[]>([]);
  const [certs, setCerts] = useState<WorkerCertification[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [showModal, setShowModal] = useState<boolean>(false);
  const [msg, setMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [permitToDelete, setPermitToDelete] = useState<StoredPermitRecord | null>(null);
  const [selectedPermitDetail, setSelectedPermitDetail] = useState<StoredPermitRecord | null>(null);

  // Form State
  const [permitType, setPermitType] = useState<TelefericoPermitType>('trabajo_en_alturas_pilonas');
  const [workLocation, setWorkLocation] = useState<string>('');
  const [towerNumber, setTowerNumber] = useState<string>('');
  const [heightMeters, setHeightMeters] = useState<string>('');
  const [windKmh, setWindKmh] = useState<number>(0);
  const [taskDescription, setTaskDescription] = useState<string>('');
  const [coordinatorId, setCoordinatorId] = useState<string>(currentUser?.id || '');
  const [supervisorName, setSupervisorName] = useState<string>(project.supervisorName || currentUser?.name || '');
  const [executorId, setExecutorId] = useState<string>('');
  const [personnelName, setPersonnelName] = useState<string>('');

  const permits = useMemo<StoredPermitRecord[]>(() => {
    const map = new Map<string, StoredPermitRecord>();
    for (const p of offlinePermits) map.set(p.id, p);
    for (const p of cloudPermits) {
      if (p.projectId === project.id) map.set(p.id, { ...p, syncedToFirebase: true });
    }
    return Array.from(map.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
  }, [cloudPermits, offlinePermits, project.id]);

  const selectedPersonnelHseqIssue = React.useMemo(() => {
    if (!personnelName.trim()) return null;
    const emp = (employees || []).find(
      (e: any) => (e.fullName || e.name || '').toLowerCase() === personnelName.trim().toLowerCase()
    );
    if (!emp) return null;
    const today = new Date().toISOString().split('T')[0];
    const issues: string[] = [];
    if (emp.heightCertStatus === 'vencido' || (emp.heightCertExpiry && emp.heightCertExpiry < today)) {
      issues.push(`Curso de Alturas vencido (${emp.heightCertExpiry || 'sin fecha'})`);
    }
    if (emp.medicalExamStatus === 'vencido' || (emp.medicalExamExpiry && emp.medicalExamExpiry < today)) {
      issues.push(`Examen Médico vencido (${emp.medicalExamExpiry || 'sin fecha'})`);
    }
    return issues.length > 0 ? issues.join(' • ') : null;
  }, [personnelName, employees]);
  const [supervisorApprovedChecked, setSupervisorApprovedChecked] = useState<boolean>(false);
  const [workerSignatureConfirmed, setWorkerSignatureConfirmed] = useState<boolean>(false);
  const [startTime, setStartTime] = useState<string>('');
  const [endTime, setEndTime] = useState<string>('');

  // Checklist de Seguridad Crítica en Teleféricos
  const [safetyChecklist, setSafetyChecklist] = useState({
    heightEquipmentInspected: false,
    rescueKitOnSite: false,
    lifelineAnchored: false,
    radioCommunicationsVerified: false,
    weatherPermitConfirmed: false,
    lockoutTagoutApplied: false,
    extinguisherAvailable: false,
  });

  const loadPermits = async () => {
    try {
      const offlineList = await getOfflinePermitsByProject(project.id);
      setOfflinePermits(offlineList);
    } catch {
      setOfflinePermits([]);
    }
  };

  useEffect(() => {
    loadPermits();
    const uPermits = subscribeGranularCollection<WorkPermit>('work_permits', setCloudPermits);
    const uAptitudes = subscribeGranularCollection<MedicalAptitude>('medical_aptitudes', setAptitudes);
    const uCerts = subscribeGranularCollection<WorkerCertification>('worker_certifications', setCerts);

    const handleOnline = async () => {
      setIsOnline(true);
      setMsg({ text: 'Conexión recuperada. Sincronizando permisos HSEQ hacia work_permits...', type: 'info' });
      const synced = await syncOfflinePermitsToFirebase(project.id, currentUser?.name, currentUser?.id);
      if (synced > 0) {
        setMsg({ text: `Se sincronizaron ${synced} permisos con work_permits exitosamente.`, type: 'success' });
        loadPermits();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setMsg({ text: 'Modo sin conexión PWA activado. Los permisos ARO se encolarán en ARO_ATS.', type: 'info' });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      uPermits();
      uAptitudes();
      uCerts();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [project.id]);

  const handleCreatePermit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supervisorName.trim() || !taskDescription.trim()) {
      setMsg({ text: 'Supervisor y Descripción de la tarea son obligatorios.', type: 'error' });
      return;
    }

    const parsedNames = personnelName
      .split(',')
      .map((n) => n.trim())
      .filter((n) => n.length > 0);

    if (parsedNames.length === 0) {
      setMsg({ text: 'Debe seleccionar al menos un técnico autorizado para emitir el permiso ARO.', type: 'error' });
      return;
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const primaryExecName = parsedNames[0];
    const resolvedExecEmp = (employees || []).find(
      (e: any) => (e.fullName || e.name || '').toLowerCase() === primaryExecName.toLowerCase()
    );
    const resolvedExecId = executorId || resolvedExecEmp?.id || primaryExecName;
    const resolvedCoordId = coordinatorId || currentUser?.id || supervisorName.trim();

    const gateResult = validateWorkPermitHardGates(
      {
        executorId: resolvedExecId,
        executorName: primaryExecName,
        coordinatorId: resolvedCoordId,
        coordinatorName: supervisorName.trim(),
        windKmh,
      },
      aptitudes,
      certs,
      todayStr
    );

    if (!gateResult.valid) {
      setMsg({
        text: `Bloqueo HSEQ (Hard Gate): ${gateResult.reasons.join(' | ')}`,
        type: 'error',
      });
      return;
    }

    const resolvedPersonnel = parsedNames.map((rawName) => {
      const emp = (employees || []).find(
        (empItem: any) => (empItem.fullName || empItem.name || '').toLowerCase() === rawName.toLowerCase()
      );
      const usr = (users || []).find((u) => (u.name || '').toLowerCase() === rawName.toLowerCase());
      return {
        employeeId: emp?.id || usr?.id || rawName,
        name: rawName,
        idNumber: emp?.documentId || usr?.nationalId || 'SIN-DOC',
        heightCertStatus: 'vigente' as const,
        signatureCaptured: workerSignatureConfirmed,
      };
    });

    if (!supervisorApprovedChecked) {
      setMsg({
        text: 'El Coordinador/Supervisor HSEQ debe confirmar explícitamente la verificación en sitio antes de aprobar el permiso.',
        type: 'error',
      });
      return;
    }

    const newPermit: WorkPermit = {
      id: `ARO-${Date.now()}`,
      projectId: project.id,
      permitNumber: `ARO-STC-${String(permits.length + 1).padStart(3, '0')}`,
      permitType,
      date: todayStr,
      startTime,
      endTime,
      workLocation: workLocation.trim() || project.location || 'Línea de Cable',
      ...(towerNumber.trim() ? { towerNumber: towerNumber.trim() } : {}),
      ...(heightMeters ? { heightMeters: Number(heightMeters) } : {}),
      taskDescription: taskDescription.trim(),
      executorId: resolvedExecId,
      executorName: primaryExecName,
      coordinatorId: resolvedCoordId,
      coordinatorName: supervisorName.trim(),
      windKmh,
      status: 'activo',
      approved: true,
      aptitudeChecks: gateResult.aptitudeChecks,
      safetyChecklist,
      authorizedPersonnel: resolvedPersonnel,
      isOfflineDraft: !navigator.onLine,
      syncedToFirebase: navigator.onLine,
      createdAt: Date.now(),
    };

    const resultStatus = await saveOrEnqueueWorkPermit(
      newPermit,
      currentUser?.name,
      currentUser?.id
    );

    setShowModal(false);
    setExecutorId('');
    setPersonnelName('');
    setTaskDescription('');
    setWorkLocation('');
    setTowerNumber('');
    setHeightMeters('');
    setWindKmh(0);
    setSupervisorApprovedChecked(false);
    setWorkerSignatureConfirmed(false);

    setMsg({
      text: resultStatus === 'synced'
        ? 'Permiso de Trabajo en Alturas validado y sincronizado en work_permits.'
        : 'Permiso validado y encolado en ARO_ATS (se sincronizará automáticamente al reconectar).',
      type: 'success',
    });

    loadPermits();
  };

  const getPermitBadge = (type: TelefericoPermitType) => {
    switch (type) {
      case 'trabajo_en_alturas_pilonas':
        return { label: 'Alturas en Pilona/Torre', icon: Mountain, color: 'text-blue-700 bg-blue-50 dark:bg-blue-950/40 border-blue-300' };
      case 'rescate_en_linea':
        return { label: 'Plan Rescate en Línea', icon: ShieldCheck, color: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300' };
      case 'intervencion_volante_reductor':
        return { label: 'Bloqueo LOTO Volante/Reductor', icon: Radio, color: 'text-amber-700 bg-amber-50 dark:bg-amber-950/40 border-amber-300' };
      case 'empalme_cable_tension':
        return { label: 'Empalme Cable con Tensión', icon: Compass, color: 'text-purple-700 bg-purple-50 dark:bg-purple-950/40 border-purple-300' };
      case 'trabajo_en_caliente':
        return { label: 'Trabajo en Caliente', icon: Flame, color: 'text-red-700 bg-red-50 dark:bg-red-950/40 border-red-300' };
      default:
        return { label: 'Riesgo General STC', icon: ShieldCheck, color: 'text-slate-700 bg-slate-50 border-slate-300' };
    }
  };

  return (
    <div className="space-y-6">
      {/* Network & PWA Status Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-lg flex items-center justify-center ${
            isOnline ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600'
          }`}>
            {isOnline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {isOnline ? 'Conexión a la Nube Activa' : 'Modo Sin Conexión Activo (Trabajo en Campo)'}
              </span>
              <span className={`inline-flex px-2 py-0.5 text-xs rounded-full font-medium ${
                isOnline ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'
              }`}>
                {isOnline ? 'En línea' : 'Almacenamiento Local'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isOnline 
                ? 'Los permisos de seguridad se respaldan en la nube y en la base local del dispositivo.' 
                : 'En campo montañoso sin señal celular, emite los permisos en la tablet; se sincronizarán al reconectar.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#00668F] hover:bg-[#005273] rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Emitir Permiso ARO</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className={`p-3 text-xs rounded-lg border flex items-center justify-between ${
          msg.type === 'success' 
            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 text-emerald-800 dark:text-emerald-200' 
            : msg.type === 'error'
            ? 'bg-red-50 dark:bg-red-950/30 border-red-300 text-red-800 dark:text-red-200'
            : 'bg-blue-50 dark:bg-blue-950/30 border-blue-300 text-blue-800 dark:text-blue-200'
        }`}>
          <span>{msg.text}</span>
          <button onClick={() => setMsg(null)} className="text-slate-400 hover:text-slate-600 font-bold ml-2">×</button>
        </div>
      )}

      {/* Grid de Permisos Emitidos */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#00668F]" />
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">
              Permisos de Trabajo en Alturas Crítico y ARO en Teleféricos
            </h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            {permits.length} registrados
          </span>
        </div>

        {permits.length === 0 ? (
          <div className="p-8 text-center">
            <FileCheck className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 mb-3" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No hay permisos ARO emitidos para este proyecto
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Emite permisos para ascenso a pilonas, rescate en línea, bloqueo LOTO o empalme de cable con soporte offline PWA.
            </p>
            <button
              onClick={() => setShowModal(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#00668F] bg-blue-50 dark:bg-blue-950/30 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Emitir primer permiso de alturas
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {permits.map((permit) => {
              const badge = getPermitBadge(permit.permitType as TelefericoPermitType);
              const BadgeIcon = badge.icon;
              const checklist = permit.safetyChecklist || {};
              const coordLabel = (permit as WorkPermit).coordinatorName || (permit as any).supervisorName || 'Sin asignar';
              return (
                <div key={permit.id} className="p-4 sm:p-5 hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`p-2 rounded-lg border ${badge.color}`}>
                        <BadgeIcon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                            {badge.label}
                          </span>
                          <span className="text-xs font-mono text-slate-400">
                            #{permit.permitNumber}
                          </span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                            permit.syncedToFirebase 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {permit.syncedToFirebase ? 'Nube Sincronizada' : 'IndexedDB Local'}
                          </span>
                        </div>

                        <p className="text-xs text-slate-700 dark:text-slate-300 mt-1">
                          {permit.taskDescription}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 mt-2 text-xs text-slate-600 dark:text-slate-400">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span>Fecha: {permit.date}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>Horario: {permit.startTime} - {permit.endTime}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                            <span>Sup: {coordLabel}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Mountain className="w-3.5 h-3.5 text-slate-400" />
                            <span>Ubicación: {permit.workLocation} ({permit.heightMeters || 0}m altura)</span>
                          </div>
                        </div>

                        {/* Checklist pills */}
                        <div className="flex items-center gap-2 mt-2 flex-wrap text-[11px]">
                          {checklist.rescueKitOnSite && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Kit de Rescate en Sitio
                            </span>
                          )}
                          {checklist.weatherPermitConfirmed && (
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                              Clima Seguro (Viento &lt; 40km/h)
                            </span>
                          )}
                          {checklist.lockoutTagoutApplied && (
                            <span className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                              LOTO en Sala Máquinas
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 text-right">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        FIRMADO & VIGENTE
                      </span>

                      <div className="flex items-center gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setSelectedPermitDetail(permit)}
                          className="p-1.5 text-slate-400 hover:text-[#00668F] hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                          title="Ver detalle del permiso"
                        >
                          <Info size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPermitToDelete(permit)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                          title="Eliminar permiso"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL EMITIR PERMISO ARO */}
      <TabHseqPermitModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSubmit={handleCreatePermit}
        permitType={permitType}
        setPermitType={setPermitType}
        taskDescription={taskDescription}
        setTaskDescription={setTaskDescription}
        workLocation={workLocation}
        setWorkLocation={setWorkLocation}
        towerNumber={towerNumber}
        setTowerNumber={setTowerNumber}
        heightMeters={heightMeters}
        setHeightMeters={setHeightMeters}
        windKmh={windKmh}
        setWindKmh={setWindKmh}
        supervisorName={supervisorName}
        onSelectCoordinator={(id, name) => {
          setCoordinatorId(id);
          setSupervisorName(name);
        }}
        personnelName={personnelName}
        onSelectExecutor={(id, name) => {
          setExecutorId(id);
          setPersonnelName(name);
        }}
        selectedPersonnelHseqIssue={selectedPersonnelHseqIssue}
        safetyChecklist={safetyChecklist}
        setSafetyChecklist={setSafetyChecklist}
        workerSignatureConfirmed={workerSignatureConfirmed}
        setWorkerSignatureConfirmed={setWorkerSignatureConfirmed}
        supervisorApprovedChecked={supervisorApprovedChecked}
        setSupervisorApprovedChecked={setSupervisorApprovedChecked}
      />

      {/* Modal Confirmación de Eliminación de Permiso ARO */}
      <ConfirmDeleteModal
        isOpen={Boolean(permitToDelete)}
        title="¿Eliminar Permiso HSEQ / ARO?"
        itemName={permitToDelete ? `Permiso #${permitToDelete.permitNumber} - ${permitToDelete.workLocation}` : ''}
        description="Esta acción eliminará el permiso de trabajo en alturas y su registro de seguridad. ¿Deseas confirmar la eliminación?"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Permiso"
        onConfirm={() => {
          if (permitToDelete) {
            setOfflinePermits((prev) => prev.filter((p) => p.id !== permitToDelete.id));
            setCloudPermits((prev) => prev.filter((p) => p.id !== permitToDelete.id));
            setPermitToDelete(null);
          }
        }}
        onCancel={() => setPermitToDelete(null)}
      />

      {/* Modal Detalle Completo de Permiso */}
      <DetailModal
        isOpen={Boolean(selectedPermitDetail)}
        title={selectedPermitDetail ? `Permiso ARO #${selectedPermitDetail.permitNumber}` : 'Ficha de Permiso'}
        subtitle={selectedPermitDetail ? `Ubicación: ${selectedPermitDetail.workLocation} | Proyecto: ${project.name}` : ''}
        badge={selectedPermitDetail ? {
          label: selectedPermitDetail.syncedToFirebase ? 'Sincronizado Nube' : 'IndexedDB Local',
          color: selectedPermitDetail.syncedToFirebase ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
        } : undefined}
        onClose={() => setSelectedPermitDetail(null)}
        fields={selectedPermitDetail ? [
          { label: 'Tipo de Permiso', value: selectedPermitDetail.permitType.replace(/_/g, ' ').toUpperCase(), colSpan: 2 },
          { label: 'Ubicación / Tramo', value: selectedPermitDetail.workLocation },
          { label: 'N° Torre / Pilona', value: selectedPermitDetail.towerNumber || 'N/A', isMono: true },
          { label: 'Altura Estimada', value: `${selectedPermitDetail.heightMeters || 0} metros`, isMono: true },
          { label: 'Supervisor HSEQ Emisor', value: (selectedPermitDetail as WorkPermit).coordinatorName || (selectedPermitDetail as any).supervisorName || 'No especificado' },
          { label: 'Fecha y Horario', value: `${selectedPermitDetail.date} (${selectedPermitDetail.startTime} - ${selectedPermitDetail.endTime})` },
          { label: 'Personal Ejecutor', value: selectedPermitDetail.authorizedPersonnel?.map((p) => p.name).join(', ') || (selectedPermitDetail as any).personnelNames?.join(', ') || 'No especificado' },
          { label: 'Descripción de Actividad', value: selectedPermitDetail.taskDescription, colSpan: 2 },
        ] : []}
      />
    </div>
  );
};
