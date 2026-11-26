import React, { useState, useEffect, useMemo } from 'react';
import { Clock, CheckCircle2, Zap, Settings } from 'lucide-react';
import { useErp, ensureProjectItems } from '../../core/storage/erpStore';
import { subscribeGranularCollection } from '../../core/services/bloqueB2Repositories';
import { useModuleCatalog, useLaborRates } from '../../core/services/moduleConfigService';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { SmartEmployeeSelect } from '../../components/common/SmartEmployeeSelect';
import { SmartProjectItemSelect } from '../../components/common/SmartProjectItemSelect';
import { calculateColombiaHourlyRateCOP } from '../eam/engines/eamEngine';
import type { EamWorkOrderRecord } from '../eam/types';
import { TimesheetRatesModal } from './TimesheetRatesModal';
import { TimesheetTableSection } from './TimesheetTableSection';

interface TimesheetModuleProps {
  initialProjectId?: string;
  hideSidebarHeader?: boolean;
}

export const TimesheetModule: React.FC<TimesheetModuleProps> = ({ initialProjectId }) => {
  const {
    timesheets,
    projects,
    tasks,
    users,
    employees,
    currentUser,
    submitTimesheet,
    approveTimesheet,
    rejectTimesheet,
    deleteTimesheet,
    notify,
    navigationContext,
    clearNavigationContext,
    navigateWithContext,
  } = useErp();

  const [selectedProjectId, setSelectedProjectId] = useState(() => initialProjectId || '');
  const [selectedItemCode, setSelectedItemCode] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState('');
  const [workOrders, setWorkOrders] = useState<EamWorkOrderRecord[]>([]);
  const [hours, setHours] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [taskName, setTaskName] = useState('');
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);

  const [isDetailedLaborMode, setIsDetailedLaborMode] = useState(false);
  const [quickHourMultiplier, setQuickHourMultiplier] = useState<number>(1.0);
  const [hodHours, setHodHours] = useState<number>(0);
  const [hedHours, setHedHours] = useState<number>(0);
  const [rnHours, setRnHours] = useState<number>(0);
  const [henHours, setHenHours] = useState<number>(0);
  const [domHours, setDomHours] = useState<number>(0);
  const [heddHours, setHeddHours] = useState<number>(0);
  const [hendHours, setHendHours] = useState<number>(0);

  useEffect(() => {
    if (initialProjectId) setSelectedProjectId(initialProjectId);
  }, [initialProjectId]);

  useEffect(() => {
    const unsub = subscribeGranularCollection<EamWorkOrderRecord>('work_orders', setWorkOrders);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (navigationContext?.targetModule === 'registro-horas' && navigationContext.action === 'impute_hours') {
      const pid = navigationContext.data?.projectId;
      if (pid) {
        setSelectedProjectId(pid);
        if (navigationContext.data?.itemCode) setSelectedItemCode(navigationContext.data.itemCode);
        if (navigationContext.data?.workOrderId) setSelectedWorkOrderId(navigationContext.data.workOrderId);
        clearNavigationContext();
      }
    }
  }, [navigationContext, clearNavigationContext]);

  const collaboratorsList = useMemo(() => {
    const map = new Map<string, { id: string; name: string; role: string; email?: string }>();
    users.forEach((u) => {
      map.set(u.id, { id: u.id, name: u.name, role: u.roleLabel || u.department || 'Colaborador ITK', email: u.email });
    });
    employees.forEach((emp) => {
      if (!map.has(emp.id)) {
        map.set(emp.id, { id: emp.id, name: emp.name, role: emp.role || emp.department || 'Técnico de Campo' });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [users, employees]);

  const internalProjectsMap: Record<string, { id: string; code: string; name: string }> = {
    'PRJ-INTERNAL-TALLER': { id: 'PRJ-INTERNAL-TALLER', code: 'ITK-TALLER', name: 'Taller Central Guayabal' },
    'PRJ-INTERNAL-SST': { id: 'PRJ-INTERNAL-SST', code: 'ITK-SST', name: 'Capacitación y Certificación SST' },
    'PRJ-INTERNAL-SEDE': { id: 'PRJ-INTERNAL-SEDE', code: 'ITK-ADMIN', name: 'Soporte Operativo de Sede' },
  };

  const selectedProject = selectedProjectId
    ? projects.find((p) => p.id === selectedProjectId) || internalProjectsMap[selectedProjectId]
    : undefined;

  const availableProjectItems = useMemo(() => {
    if (!selectedProject) return [];
    if (selectedProjectId.startsWith('PRJ-INTERNAL')) {
      return [{ id: 'INTERNO', name: '[ Actividad Interna Sede / Taller ]', code: 'INTERNO' }];
    }
    const items = ensureProjectItems(selectedProject as never);
    return [
      ...items.map((it: { code: string; name: string }) => ({ id: it.code, name: `${it.code} — ${it.name}`, code: it.code })),
      { id: 'INDIRECTO', name: '[ Costo Indirecto / Soporte General ]', code: 'INDIRECTO' },
    ];
  }, [selectedProject, selectedProjectId]);

  useEffect(() => {
    if (availableProjectItems.length > 0) {
      if (!availableProjectItems.some((i) => i.id === selectedItemCode)) {
        setSelectedItemCode(availableProjectItems[0]?.id || '');
      }
    } else {
      setSelectedItemCode('');
    }
  }, [selectedProjectId, availableProjectItems, selectedItemCode]);

  const catalogLaborTypes = useModuleCatalog('registro-horas', 'laborTypes');
  const projectWbsTasks = useMemo(() => tasks.filter((t) => t.projectId === selectedProjectId), [tasks, selectedProjectId]);
  const combinedLaborOptions = useMemo(
    () => [
      ...projectWbsTasks.map((t) => ({ id: t.name, name: `[WBS ${t.code}] ${t.name}`, code: t.code })),
      ...catalogLaborTypes.map((lt) => ({ id: lt.name, name: lt.name, code: lt.code })),
    ],
    [projectWbsTasks, catalogLaborTypes]
  );

  const workOrderOptions = useMemo(
    () =>
      workOrders
        .filter((w) => !selectedProjectId || !w.projectId || w.projectId === selectedProjectId)
        .map((w) => ({ id: w.id, value: w.id, label: `${w.orderNumber} — ${w.title} (${w.assetName})` })),
    [workOrders, selectedProjectId]
  );

  const selectedCollaborator = selectedUserId ? collaboratorsList.find((c) => c.id === selectedUserId) : undefined;
  const [laborRates] = useLaborRates();

  const collaboratorEmployee = useMemo(() => {
    if (!selectedUserId) return undefined;
    return employees.find(
      (e) =>
        e.id === selectedUserId ||
        e.userId === selectedUserId ||
        e.employeeId === selectedUserId ||
        (selectedCollaborator && e.name.toLowerCase() === selectedCollaborator.name.toLowerCase())
    );
  }, [employees, selectedUserId, selectedCollaborator]);

  const baseSalaryCOP = collaboratorEmployee?.baseSalaryCOP || 0;
  const baseHourlyRateCOP = calculateColombiaHourlyRateCOP(baseSalaryCOP, 1.52, 210);

  const totalDetailedHours = hodHours + hedHours + henHours + domHours + heddHours + hendHours;
  const effectiveHours = isDetailedLaborMode ? totalDetailedHours || hours : hours;

  const calculatedLaborCostCOP = useMemo(() => {
    if (!isDetailedLaborMode) {
      return Math.round(effectiveHours * baseHourlyRateCOP * (quickHourMultiplier || 1.0));
    }
    const cost =
      baseHourlyRateCOP *
      (hodHours * laborRates.hod +
        hedHours * laborRates.hed +
        rnHours * laborRates.rn +
        henHours * laborRates.hen +
        domHours * laborRates.dom +
        heddHours * laborRates.hedd +
        hendHours * laborRates.hend);
    return Math.round(cost);
  }, [isDetailedLaborMode, effectiveHours, baseHourlyRateCOP, quickHourMultiplier, hodHours, hedHours, rnHours, henHours, domHours, heddHours, hendHours, laborRates]);

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCollaborator) {
      notify('warning', 'Colaborador Requerido', 'Debes seleccionar el colaborador o técnico antes de registrar horas.');
      return;
    }
    if (!selectedProject) {
      notify('warning', 'Proyecto Requerido', 'Debes seleccionar el proyecto al cual imputar las horas.');
      return;
    }
    if (baseSalaryCOP <= 0 || baseHourlyRateCOP <= 0) {
      notify('urgent', 'Tarifa Pendiente en RRHH', 'El colaborador no tiene salario base parametrizado en Talento Humano (Ley 2101: 1.52 / 210).');
      return;
    }
    if (!effectiveHours || effectiveHours <= 0) {
      notify('warning', 'Horas Requeridas', 'Debes ingresar una cantidad de horas mayor a 0.');
      return;
    }

    const matchedTask = projectWbsTasks.find(
      (t) => t.id === taskName || t.name === taskName || `[WBS ${t.code}] ${t.name}` === taskName || t.code === taskName
    );
    const finalItemCode = selectedItemCode || matchedTask?.itemCode || undefined;

    submitTimesheet({
      userId: selectedCollaborator.id,
      userName: selectedCollaborator.name,
      userRole: selectedCollaborator.role,
      projectId: selectedProject.id,
      projectCode: selectedProject.code,
      projectName: selectedProject.name,
      taskId: matchedTask?.id || undefined,
      workOrderId: selectedWorkOrderId || undefined,
      itemCode: finalItemCode,
      origin: 'global',
      taskName: taskName || 'Labores en Teleférico',
      date: new Date().toISOString().split('T')[0],
      hours: Number(effectiveHours),
      isBillable: !selectedProjectId.startsWith('PRJ-INTERNAL'),
      description: description || 'Labores técnicas en Sistema de Transporte por Cable según programación.',
      hoursBreakdown: isDetailedLaborMode
        ? { hod: hodHours, hed: hedHours, rn: rnHours, hen: henHours, dom: domHours, hedd: heddHours, hend: hendHours }
        : undefined,
      hourlyRateCOP: baseHourlyRateCOP,
      totalCostCOP: calculatedLaborCostCOP,
    });

    setDescription('');
    setSelectedWorkOrderId('');
    setHours(0);
    setHodHours(0);
    setHedHours(0);
    setRnHours(0);
    setHenHours(0);
    setDomHours(0);
    setHeddHours(0);
    setHendHours(0);
  };

  const isLeader = ['admin_sistemas', 'lider_proyectos', 'gerente_proyectos', 'gerente_general', 'gerente_administrativa', 'supervisor_tecnico'].includes(currentUser.role);

  return (
    <div className="space-y-4 w-full max-w-full min-w-0 animate-in fade-in duration-200">
      <div className="p-4 sm:p-5 bg-white rounded-xl space-y-4 w-full max-w-full min-w-0 shadow-2xs border border-slate-200/80">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 gap-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#EBF5FA] text-[#00668F] flex items-center justify-center shrink-0">
              <Clock size={16} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">Radicación de Horas con Adjudicación Granular</h3>
              <p className="text-xs text-slate-500">Imputación por ÍTEM Contractual, Orden de Trabajo EAM y recargos (Ley 2101/2021)</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsDetailedLaborMode(!isDetailedLaborMode)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border transition-all cursor-pointer ${
                isDetailedLaborMode ? 'bg-sky-50 text-[#00668F] border-sky-300 shadow-xs' : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
              }`}
            >
              <Zap size={14} className={isDetailedLaborMode ? 'text-[#00668F]' : 'text-slate-500'} />
              <span>{isDetailedLaborMode ? 'Desglose Ley 2101 Activo' : 'Activar Desglose Recargos'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsConfigModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl transition-all cursor-pointer shadow-2xs"
            >
              <Settings size={14} className="text-[#00668F]" />
              <span>Configuración</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleQuickSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">1. Colaborador / Técnico Responsable</label>
              <SmartEmployeeSelect
                value={selectedUserId}
                isHeightTask={/altura|pilona|polea|cable|torre/i.test(taskName)}
                showHourlyCostBadge={true}
                onChange={(empId, empObj) => setSelectedUserId(empObj?.userId || empObj?.employeeId || empId)}
                placeholder="Seleccionar técnico del directorio..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">2. Proyecto STC Asignado</label>
              <CreatableSelect
                options={[
                  ...projects.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}`, code: p.code })),
                  { id: 'PRJ-INTERNAL-TALLER', name: 'ITK-TALLER — Taller Guayabal', code: 'ITK-TALLER' },
                  { id: 'PRJ-INTERNAL-SST', name: 'ITK-SST — Capacitación SST', code: 'ITK-SST' },
                  { id: 'PRJ-INTERNAL-SEDE', name: 'ITK-ADMIN — Soporte de Sede', code: 'ITK-ADMIN' },
                ]}
                value={selectedProjectId}
                onChange={setSelectedProjectId}
                placeholder="Seleccionar o buscar proyecto..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">3. Ítem Contractual / Carpeta de Obra</label>
              <SmartProjectItemSelect
                projectId={selectedProject?.id || selectedProjectId}
                value={selectedItemCode}
                onChange={setSelectedItemCode}
                placeholder="Seleccionar ítem contractual..."
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">4. Labor Técnica / Tarea WBS</label>
              <CreatableSelect
                key={selectedProjectId}
                value={taskName}
                onChange={setTaskName}
                options={combinedLaborOptions}
                placeholder="Seleccionar tarea WBS o labor..."
                moduleId="registro-horas"
                catalogKey="laborTypes"
                allowCustomText={true}
              />
            </div>

            <div className="md:col-span-2">
              <CreatableSelect
                label="Orden de Trabajo EAM (opcional)"
                value={selectedWorkOrderId}
                onChange={setSelectedWorkOrderId}
                options={workOrderOptions}
                placeholder="Vincular a Orden de Trabajo (workOrderId)..."
                allowCreate={false}
              />
            </div>
          </div>

          <TimesheetRatesModal
            isDetailedLaborMode={isDetailedLaborMode}
            laborRates={laborRates}
            baseSalaryCOP={baseSalaryCOP}
            baseHourlyRateCOP={baseHourlyRateCOP}
            calculatedLaborCostCOP={calculatedLaborCostCOP}
            hours={hours}
            setHours={setHours}
            quickHourMultiplier={quickHourMultiplier}
            setQuickHourMultiplier={setQuickHourMultiplier}
            hodHours={hodHours}
            setHodHours={setHodHours}
            hedHours={hedHours}
            setHedHours={setHedHours}
            rnHours={rnHours}
            setRnHours={setRnHours}
            henHours={henHours}
            setHenHours={setHenHours}
            domHours={domHours}
            setDomHours={setDomHours}
            heddHours={heddHours}
            setHeddHours={setHeddHours}
            hendHours={hendHours}
            setHendHours={setHendHours}
            isConfigModalOpen={isConfigModalOpen}
            setIsConfigModalOpen={setIsConfigModalOpen}
          />

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center pt-1">
            <div className="md:col-span-3">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detalle de labores técnicas (ej. Calibración de pinzas vano P04-P05, torque pernos...)"
                className="w-full p-2.5 rounded-xl border border-gray-200 text-xs focus:outline-hidden focus:border-[#00668F]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 size={15} />
              <span>Radicar Horas ({effectiveHours}h)</span>
            </button>
          </div>
        </form>
      </div>

      <TimesheetTableSection
        timesheets={timesheets}
        baseHourlyRateCOP={baseHourlyRateCOP}
        currentUser={currentUser}
        isLeader={isLeader}
        approveTimesheet={approveTimesheet}
        rejectTimesheet={rejectTimesheet}
        deleteTimesheet={deleteTimesheet}
        navigateWithContext={navigateWithContext}
      />
    </div>
  );
};
