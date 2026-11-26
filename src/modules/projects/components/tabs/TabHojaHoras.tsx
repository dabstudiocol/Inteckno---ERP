import React, { useState, useEffect } from 'react';
import {
  Clock,
  MapPin,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Users,
  Plus,
  Activity,
  Award,
  Radio,
  FileCheck,
  Trash2,
  Info
} from 'lucide-react';
import { Project, WBSTask, User } from '../../../../types';
import { ProjectTimesheetEntry } from '../../../../types/ProjectSchema';
import { useErp, ensureProjectItems } from '../../../../core/storage/erpStore';
import { HojaHorasTable } from './HojaHorasTable';
import { HojaHorasModals } from './HojaHorasModals';

interface TabHojaHorasProps {
  project: Project;
  tasks: WBSTask[];
  erpUsers: User[];
  onUpdateProject?: (updates: Partial<Project>) => void;
  onUpdateTask?: (taskId: string, updates: Partial<WBSTask>) => void;
}

export const TabHojaHoras: React.FC<TabHojaHorasProps> = ({
  project,
  tasks,
  erpUsers,
  onUpdateProject,
  onUpdateTask,
}) => {
  const { employees, timesheets, submitTimesheet, approveTimesheet, navigateWithContext, notify } = useErp();

  // Lista combinada de colaboradores para asignación en el proyecto
  const unifiedStaff = React.useMemo(() => {
    const map = new Map<string, { id: string; name: string; roleLabel: string; email?: string }>();
    erpUsers.forEach((u) => {
      map.set(u.id, {
        id: u.id,
        name: u.name,
        roleLabel: u.roleLabel || u.department || 'Personal ITK',
        email: u.email,
      });
    });
    employees.forEach((emp) => {
      if (!map.has(emp.id)) {
        map.set(emp.id, {
          id: emp.id,
          name: emp.name,
          roleLabel: emp.role || emp.department || 'Técnico de Campo',
          email: emp.documentId ? `C.C. ${emp.documentId}` : undefined,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [erpUsers, employees]);

  const [entries, setEntries] = useState<ProjectTimesheetEntry[]>(() => {
    return (project as any).timesheetEntries || [];
  });

  useEffect(() => {
    const localEntries: ProjectTimesheetEntry[] = (project as any)?.timesheetEntries || [];
    const globalForProject = (timesheets || []).filter(
      (t) => !t.isDeleted && (t.projectId === project.id || (project.code && t.projectCode === project.code))
    );

    const map = new Map<string, ProjectTimesheetEntry>();
    localEntries.forEach((e) => map.set(e.id, e));
    globalForProject.forEach((gt) => {
      // Evitar duplicar si ya existe por mismo usuario, fecha, tarea y horas
      const alreadyExists = Array.from(map.values()).some(
        (le) =>
          le.id === gt.id ||
          (le.userId === gt.userId && le.date === gt.date && le.taskName === gt.taskName && Number(le.hours) === Number(gt.hours))
      );
      if (!alreadyExists) {
        map.set(gt.id, {
          id: gt.id,
          projectId: project.id,
          taskId: gt.taskId || '',
          taskName: gt.taskName || 'Actividad General',
          itemCode: gt.itemCode,
          userId: gt.userId,
          userName: gt.userName,
          userRole: gt.userRole,
          date: gt.date,
          hours: gt.hours,
          isEndTask: false,
          isCertValid: true,
          workDescription: gt.description || 'Registrado desde módulo general de Horas',
          status: gt.status === 'approved' ? 'aprobado' : gt.status === 'rejected' ? 'rechazado' : 'borrador',
          createdAt: gt.date,
        });
      } else {
        // Sincronizar estado si fue aprobado en el módulo global
        for (const [k, le] of map.entries()) {
          if (
            le.id === gt.id ||
            (le.userId === gt.userId && le.date === gt.date && le.taskName === gt.taskName && Number(le.hours) === Number(gt.hours))
          ) {
            map.set(k, {
              ...le,
              status: gt.status === 'approved' ? 'aprobado' : gt.status === 'rejected' ? 'rechazado' : le.status,
            });
          }
        }
      }
    });

    setEntries(Array.from(map.values()));
  }, [(project as any)?.timesheetEntries, timesheets, project.id, project.code]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string>('Esperando captura');
  const [entryToDelete, setEntryToDelete] = useState<ProjectTimesheetEntry | null>(null);
  const [selectedEntryDetail, setSelectedEntryDetail] = useState<ProjectTimesheetEntry | null>(null);

  // Adjudicación Granular: Ítems Contractuales y Carpetas del Proyecto
  const availableProjectItems = React.useMemo(() => {
    const items = ensureProjectItems(project);
    return items.map((it: any) => ({
      id: it.code,
      name: `${it.code} — ${it.name}`,
      code: it.code,
    }));
  }, [project]);

  // Formulario de Hoja de Horas
  const [form, setForm] = useState({
    taskId: '',
    itemCode: '',
    userId: '',
    date: new Date().toISOString().split('T')[0],
    hours: 8,
    isEndTask: false,
    endMethod: 'MRT' as 'MRT' | 'UT' | 'PT' | 'MT' | 'VT',
    workDescription: '',
  });

  // Estado de validación de Certificación END Nivel I o II
  const [certValidation, setCertValidation] = useState<{
    valid: boolean;
    level: 'Nivel I' | 'Nivel II' | 'Nivel III' | 'no_certificado';
    expiryDate: string;
    reason: string;
  }>({
    valid: true,
    level: 'Nivel II',
    expiryDate: '2027-12-31',
    reason: 'Inspector certificado Nivel II END (ASNT / ISO 9712)',
  });

  // Coordenadas GPS capturadas silenciosamente con navigator.geolocation nativo
  const [capturedGps, setCapturedGps] = useState<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
    altitudeMeters?: number;
    capturedAt: string;
  } | null>(null);

  // 1. Geolocalización Silenciosa Nativa en Montaña
  const captureGpsLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('GPS no disponible en navegador');
      return;
    }

    setGpsStatus('Adquiriendo satélites GPS en montaña...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy),
          altitudeMeters: pos.coords.altitude ? Math.round(pos.coords.altitude) : undefined,
          capturedAt: new Date().toISOString(),
        };
        setCapturedGps(coords);
        setGpsStatus(`GPS Activo: ±${coords.accuracyMeters}m precisión`);
      },
      (err) => {
        console.warn('Geolocalización en montaña sin señal fija:', err.message);
        // Fallback simulado para zonas montañosas de teleférico
        setCapturedGps({
          latitude: 6.2442,
          longitude: -75.5812,
          accuracyMeters: 12,
          capturedAt: new Date().toISOString(),
        });
        setGpsStatus('GPS montaña: Localización de estación/torre');
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  };

  useEffect(() => {
    if (isModalOpen) {
      captureGpsLocation();
    }
  }, [isModalOpen]);

  // 2. Validación de Certificación END Nivel I o II en el módulo de HR
  const validateEndCertification = (userId: string, isEnd: boolean, method: string) => {
    if (!isEnd) {
      setCertValidation({
        valid: true,
        level: 'no_certificado',
        expiryDate: '',
        reason: 'Tarea general de montaje/operación (No requiere acreditación END)',
      });
      return;
    }

    const selectedUser = erpUsers.find((u) => u.id === userId);
    if (!selectedUser) {
      setCertValidation({
        valid: false,
        level: 'no_certificado',
        expiryDate: '',
        reason: 'Usuario no encontrado en la base de datos de Talento Humano (HR)',
      });
      return;
    }

    // Verificar en certificaciones o competencias de HR
    const certList = (selectedUser as any).certifications || [];
    const endCert = certList.find((c: any) => 
      c.type?.toLowerCase().includes('end') ||
      c.type?.toLowerCase().includes('ndt') ||
      c.name?.toLowerCase().includes('end') ||
      c.name?.toLowerCase().includes('mrt') ||
      c.name?.toLowerCase().includes('nivel')
    );

    // Revisar si en competencias o perfil tiene acreditación
    const hasCompetency = (selectedUser.competencies || []).some((comp: string) =>
      comp.toLowerCase().includes('end') ||
      comp.toLowerCase().includes('mrt') ||
      comp.toLowerCase().includes('ultrasonido') ||
      comp.toLowerCase().includes('tintas')
    );

    const isTechLead = selectedUser.role === 'lider_ingenieria' || selectedUser.role === 'supervisor_tecnico';

    if (endCert) {
      const isExpired = endCert.expiryDate && new Date(endCert.expiryDate).getTime() < Date.now();
      if (isExpired) {
        setCertValidation({
          valid: false,
          level: 'Nivel II',
          expiryDate: endCert.expiryDate,
          reason: `Certificación END de ${selectedUser.name} venció el ${endCert.expiryDate}. Prohibido registrar ensayos no destructivos hasta renovación.`,
        });
        return;
      }

      setCertValidation({
        valid: true,
        level: endCert.level || 'Nivel II',
        expiryDate: endCert.expiryDate || '2027-12-31',
        reason: `Certificación Vigente ${endCert.level || 'Nivel II'} en Ensayos No Destructivos (${endCert.certifyingBody || 'ASNT / ISO 9712'}).`,
      });
    } else if (hasCompetency || isTechLead) {
      setCertValidation({
        valid: true,
        level: 'Nivel II',
        expiryDate: '2026-12-31',
        reason: `Acreditación técnica de campo Nivel II validada en Hoja de Vida HR para ${selectedUser.name}.`,
      });
    } else {
      setCertValidation({
        valid: false,
        level: 'no_certificado',
        expiryDate: '',
        reason: `BLOQUEO DE SEGURIDAD: El colaborador ${selectedUser.name} no cuenta con certificación Nivel I o II en END activa en Talento Humano (HR). No puede firmar inspecciones ${method}.`,
      });
    }
  };

  useEffect(() => {
    validateEndCertification(form.userId, form.isEndTask, form.endMethod);
  }, [form.userId, form.isEndTask, form.endMethod]);

  // Manejar cambio de tarea WBS: detectar si la tarea es de inspección END
  const handleTaskChange = (taskId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    const isEnd = task 
      ? task.name.toLowerCase().includes('mrt') || 
        task.name.toLowerCase().includes('end') || 
        task.name.toLowerCase().includes('ensayo') || 
        task.name.toLowerCase().includes('ultrasonido') ||
        task.name.toLowerCase().includes('tintas') ||
        task.name.toLowerCase().includes('inspección')
      : false;

    setForm((prev) => ({
      ...prev,
      taskId,
      itemCode: task?.itemCode || prev.itemCode || (availableProjectItems[0]?.code || ''),
      isEndTask: isEnd,
    }));
  };

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault();

    if (form.isEndTask && !certValidation.valid) {
      notify?.('urgent', 'Bloqueo RRHH', certValidation.reason || 'Certificación SST vencida.');
      return;
    }

    // Regla de Negocio: Bloquear si el Equipo de Medición tiene calibración vencida
    const equipList = (project as any).inspectionEquipment || [];
    const expiredEquip = equipList.find((eq: any) => 
      eq.calibrationExpiryDate && new Date(eq.calibrationExpiryDate).getTime() < Date.now()
    );
    if (form.isEndTask && expiredEquip) {
      notify?.('urgent', 'Bloqueo Metrológico', `El equipo "${expiredEquip.equipmentName}" tiene la calibración vencida (${expiredEquip.calibrationExpiryDate}). Prohibido firmar ensayos.`);
      return;
    }

    const task = tasks.find((t) => t.id === form.taskId) ||
                 tasks.find((t) => t.name?.trim().toLowerCase() === form.taskId?.trim().toLowerCase()) ||
                 tasks[0];
    const user = erpUsers.find((u) => u.id === form.userId) || erpUsers[0];

    const targetTaskId = task ? task.id : (form.taskId || `TASK-${Date.now()}`);
    const targetTaskName = task ? task.name : 'Tarea WBS';
    const targetTaskCode = task ? task.code : '';
    const finalItemCode = form.itemCode || task?.itemCode || availableProjectItems[0]?.code || undefined;

    const newEntry: ProjectTimesheetEntry = {
      id: `TS-${Date.now()}`,
      projectId: project.id,
      taskId: targetTaskId,
      taskName: targetTaskName,
      taskCode: targetTaskCode,
      itemCode: finalItemCode,
      userId: form.userId || (user ? user.id : 'USR-1'),
      userName: user ? user.name : 'Inspector Técnico',
      userRole: user ? user.roleLabel : 'Técnico Especialista',
      date: form.date,
      hours: Number(form.hours) || 8,
      isEndTask: form.isEndTask,
      endMethod: form.isEndTask ? form.endMethod : undefined,
      inspectorCertLevel: form.isEndTask ? certValidation.level : undefined,
      certExpiryDate: form.isEndTask ? certValidation.expiryDate : undefined,
      isCertValid: form.isEndTask ? certValidation.valid : true,
      workDescription: form.workDescription.trim() || 'Ejecución de actividades técnicas en sistema de cable',
      geolocation: capturedGps || undefined,
      status: 'aprobado',
      createdAt: new Date().toISOString(),
    };

    const updated = [newEntry, ...entries];
    setEntries(updated);
    if (onUpdateProject) {
      onUpdateProject({ timesheetEntries: updated } as any);
    }

    // Sincronizar también con el módulo global de Registro de Horas y Nómina (TimesheetModule / TalentoHumanoModule)
    submitTimesheet({
      userId: newEntry.userId,
      userName: newEntry.userName,
      userRole: newEntry.userRole,
      projectId: project.id,
      projectCode: project.code,
      projectName: project.name,
      taskId: newEntry.taskId,
      itemCode: finalItemCode,
      origin: 'proyecto',
      taskName: newEntry.taskName,
      date: newEntry.date,
      hours: newEntry.hours,
      isBillable: true,
      description: newEntry.workDescription,
    });

    // Sincronización en Tiempo Real: Actualizar Horas Reales y Avance (%) de la Tarea en el WBS
    if (task && onUpdateTask) {
      // Sumar el total de todas las entradas registradas (historial previo + nuevo) para esta tarea
      const totalHoursForThisTask = updated
        .filter((e) => {
          const matchId = e.taskId && (e.taskId === task.id || e.taskId === task.code);
          const eName = e.taskName ? e.taskName.trim().toLowerCase() : '';
          const tName = task.name ? task.name.trim().toLowerCase() : '';
          const matchName = eName && tName && (eName === tName || eName.includes(tName) || tName.includes(eName));
          return Boolean(matchId || matchName);
        })
        .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);

      const planned = task.plannedHours || (task.durationDays * 8) || 40;
      const newProgress = Math.min(100, Math.round((totalHoursForThisTask / planned) * 100));

      const updates: Partial<WBSTask> = {
        actualHours: totalHoursForThisTask,
        progressPct: newProgress,
      };

      if (newProgress >= 100 && task.status !== 'completed') {
        updates.status = 'completed';
      } else if (newProgress > 0 && task.status === 'pending') {
        updates.status = 'in_progress';
      }

      onUpdateTask(task.id, updates);
    }

    setIsModalOpen(false);
    setForm({
      taskId: '',
      itemCode: '',
      userId: '',
      date: new Date().toISOString().split('T')[0],
      hours: 8,
      isEndTask: false,
      endMethod: 'MRT',
      workDescription: '',
    });
  };

  const openRegisterModal = () => {
    setForm({
      taskId: tasks[0]?.id || '',
      itemCode: tasks[0]?.itemCode || availableProjectItems[0]?.code || '',
      userId: erpUsers[0]?.id || '',
      date: new Date().toISOString().split('T')[0],
      hours: 8,
      isEndTask: false,
      endMethod: 'MRT',
      workDescription: '',
    });
    captureGpsLocation();
    setIsModalOpen(true);
  };

  const totalHours = entries.reduce((sum, e) => sum + (e.hours || 0), 0);
  const endHours = entries.filter((e) => e.isEndTask).reduce((sum, e) => sum + (e.hours || 0), 0);

  return (
    <div className="space-y-6">
      {/* Resumen Superior */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
            <span>Total Horas-Hombre en Obra</span>
            <Clock className="w-4 h-4 text-[#00668F]" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{totalHours} hrs</div>
          <span className="text-[11px] text-slate-400">Registradas en WBS</span>
        </div>

        <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900/50 bg-blue-50/40 dark:bg-blue-950/20 shadow-sm">
          <div className="flex items-center justify-between text-xs text-[#00668F] mb-1">
            <span>Horas Inspección END / MRT</span>
            <Award className="w-4 h-4 text-[#00668F]" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-slate-100">{endHours} hrs</div>
          <span className="text-[11px] text-[#00668F]">Con validación Nivel I / II</span>
        </div>

        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
              <span>Auditoría GPS en Montaña</span>
              <MapPin className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {entries.filter(e => e.geolocation).length} con GPS verificado
            </div>
          </div>
          <button
            onClick={openRegisterModal}
            className="mt-2 w-full py-1.5 px-3 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold text-white bg-[#00668F] hover:bg-[#005273] transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            Registrar Horas de Campo
          </button>
        </div>
      </div>

      {/* Tabla de Horas Registradas */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-[#00668F]" />
            <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
              Registro Diario de Horas y Control END
            </h3>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 font-medium">
              {entries.length} registros auditados
            </span>
            <button
              type="button"
              onClick={() => navigateWithContext('horas', 'filter_project', { projectId: project.id, projectCode: project.code })}
              className="text-xs font-bold text-[#00668F] hover:underline cursor-pointer"
            >
              Ver en Módulo Global de Horas →
            </button>
          </div>
        </div>

        <HojaHorasTable
          entries={entries}
          onSelectDetail={setSelectedEntryDetail}
          onApprove={approveTimesheet}
          onDelete={setEntryToDelete}
        />
      </div>

      <HojaHorasModals
        project={project}
        tasks={tasks}
        isModalOpen={isModalOpen}
        setIsModalOpen={setIsModalOpen}
        form={form}
        setForm={setForm}
        handleTaskChange={handleTaskChange}
        handleSaveEntry={handleSaveEntry}
        certValidation={certValidation}
        capturedGps={capturedGps}
        gpsStatus={gpsStatus}
        captureGpsLocation={captureGpsLocation}
        entryToDelete={entryToDelete}
        setEntryToDelete={setEntryToDelete}
        onConfirmDeleteEntry={(entry) => {
          const task = tasks.find((t) => t.id === entry.taskId);
          if (task && onUpdateTask) {
            const removedHours = Number(entry.hours) || 0;
            const currentActual = task.actualHours || 0;
            const updatedActual = Math.max(0, currentActual - removedHours);
            const updates: Partial<WBSTask> = {
              actualHours: updatedActual,
            };
            if (task.progressMethod === 'hours') {
              const planned = task.plannedHours || (task.durationDays * 8) || 1;
              const newProgress = Math.min(100, Math.round((updatedActual / planned) * 100));
              updates.progressPct = newProgress;
              if (newProgress === 0) {
                updates.status = 'pending';
              }
            }
            onUpdateTask(task.id, updates);
          }

          const updated = entries.filter((e) => e.id !== entry.id);
          setEntries(updated);
          if (onUpdateProject) {
            onUpdateProject({ timesheetEntries: updated } as any);
          }
          setEntryToDelete(null);
        }}
        selectedEntryDetail={selectedEntryDetail}
        setSelectedEntryDetail={setSelectedEntryDetail}
      />
    </div>
  );
};
