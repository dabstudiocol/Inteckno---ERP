import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FolderKanban,
  Plus,
  Search,
  LayoutList,
  Kanban,
  GanttChartSquare,
  DollarSign,
  Layers,
  Clock,
  ShieldCheck,
  BarChart3,
  CheckCircle2,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { hasSubPermission } from '../../core/auth/rbac';
import { Project } from '../../types';
import { TabDashboard } from './components/tabs/TabDashboard';
import { TabWbsGantt } from './components/tabs/TabWbsGantt';
import { TabCostosPresupuesto } from './components/tabs/TabCostosPresupuesto';
import { TabSuministrosQC } from './components/tabs/TabSuministrosQC';
import { TabHojaHoras } from './components/tabs/TabHojaHoras';
import { TimesheetModule } from '../timesheet/TimesheetModule';
import { TabHseqOffline } from './components/tabs/TabHseqOffline';
import { TabOrdenesCambio } from './components/tabs/TabOrdenesCambio';
import { TabDocumentosEntregables } from './components/tabs/TabDocumentosEntregables';
import { TabAsistentesCapacitacion } from './components/tabs/TabAsistentesCapacitacion';
import { TabCuadrilla } from './components/tabs/TabCuadrilla';
import { INTECKNO_PORTFOLIO } from '../../core/config/portfolioCatalog';
import { formatCOP, getStoredTRM } from '../../core/services/trmService';

export const formatProjectStatus = (status?: string): string => {
  switch (String(status || '').trim().toLowerCase()) {
    case 'planificacion':
    case 'kickoff':
      return 'Inicio (Kickoff)';
    case 'en_ejecucion':
    case 'ejecucion':
      return 'En ejecución';
    case 'pausado':
    case 'suspendido':
      return 'En pausa';
    case 'completado':
    case 'cerrado':
      return 'Cerrado';
    default:
      return status ? String(status) : 'Inicio (Kickoff)';
  }
};
import { calculateProjectFinancials } from '../../core/services/projectFinancialEngine';
import { computeTaskTimesheetHours } from '../../core/services/wbsCpmEngine';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { ProjectDetailHeader } from './components/views/ProjectDetailHeader';
import { ProjectsTableView } from './components/views/ProjectsTableView';
import { ProjectsKanbanView } from './components/views/ProjectsKanbanView';
import { ProjectsGanttView } from './components/views/ProjectsGanttView';
import { ProjectsModals } from './components/views/ProjectsModals';
import {
  GlobalViewMode,
  InternalTab,
  getProjectPortfolioCategory,
  getStatusBadge,
  getVisibleTabs,
} from './components/views/projectsHelpers';

export interface ProjectsModuleProps {
  initialView?: 'gantt' | 'list' | 'engineering' | 'table' | 'kanban';
}

export const ProjectsModule: React.FC<ProjectsModuleProps> = ({ initialView }) => {
  const {
    projects,
    navigationContext,
    clearNavigationContext,
    tasks,
    timesheets = [],
    opportunities,
    users,
    partners,
    createProject,
    updateProject,
    deleteProject,
    addWbsTask,
    updateTask,
    deleteTask,
    currentUser,
    purchaseOrders = [],
    requisitions = [],
    milestones = [],
  } = useErp();
  const [quickFilter, setQuickFilter] = useState<'all' | 'risk' | 'to_bill' | 'expiring'>('all');

  const currentTrm = getStoredTRM();

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  
  const getInitialViewMode = (): GlobalViewMode => {
    if (initialView === 'gantt') return 'gantt';
    if (initialView === 'kanban') return 'kanban';
    return 'table';
  };

  const [viewMode, setViewMode] = useState<GlobalViewMode>(getInitialViewMode());
  const [activeTab, setActiveTab] = useState<InternalTab>('dashboard');
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [isModuleConfigOpen, setIsModuleConfigOpen] = useState<boolean>(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [isHistoricalCostModalOpen, setIsHistoricalCostModalOpen] = useState(false);
  const [histCostInput, setHistCostInput] = useState<number>(0);
  const [histCutoffInput, setHistCutoffInput] = useState<string>(new Date().toISOString().split('T')[0]);
  const [histNotesInput, setHistNotesInput] = useState<string>('');
  const [detailProject, setDetailProject] = useState<Project | null>(null);
  const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState<boolean>(false);

  useEffect(() => {
    if (initialView === 'gantt') {
      setViewMode('gantt');
      setActiveTab('wbs');
    } else if (initialView === 'kanban') {
      setViewMode('kanban');
    } else if (initialView === 'list' || initialView === 'table') {
      setViewMode('table');
    }
  }, [initialView]);

  // Sincronización del Proyecto Seleccionado con window.history y URL
  const isNavigatingProjectHistoryRef = useRef(false);

  useEffect(() => {
    // Si viene por acción de contexto interna
    if (navigationContext && (navigationContext.targetModule === 'proyectos' || navigationContext.targetModule === 'projects')) {
      if (navigationContext.action === 'view_project') {
        const pid = navigationContext.data?.projectId;
        if (pid) {
          isNavigatingProjectHistoryRef.current = true;
          setSelectedProjectId(pid);
          if (navigationContext.data?.tab) {
            const tabMap: Record<string, InternalTab> = {
              costs: 'costos',
              costos: 'costos',
              wbs: 'wbs',
              gantt: 'wbs',
              hours: 'horas',
              horas: 'horas',
              hseq: 'hseq',
              billing: 'costos',
            };
            setActiveTab(tabMap[navigationContext.data.tab] || 'dashboard');
          }
          clearNavigationContext();
        }
      } else if (navigationContext.action === 'close_project') {
        setSelectedProjectId(null);
        clearNavigationContext();
      }
    }
  }, [navigationContext, clearNavigationContext]);

  // Actualizar la URL / History cuando se entra o sale de un proyecto
  const handleSelectProject = (projectId: string | null, tab?: InternalTab) => {
    setSelectedProjectId(projectId);
    if (tab) setActiveTab(tab);

    const params = new URLSearchParams(window.location.search);
    params.set('area', 'operaciones');
    params.set('module', 'proyectos');

    if (projectId) {
      params.set('projectId', projectId);
      if (tab) params.set('tab', tab);
      const nextUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.pushState(
        {
          area: 'operaciones',
          module: 'proyectos',
          projectId,
          tab: tab || activeTab,
        },
        '',
        nextUrl
      );
    } else {
      params.delete('projectId');
      params.delete('tab');
      const nextUrl = `${window.location.pathname}?${params.toString()}`;
      window.history.pushState(
        {
          area: 'operaciones',
          module: 'proyectos',
        },
        '',
        nextUrl
      );
    }
  };

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [pmFilter, setPmFilter] = useState<string>('all');
  const [clientFilter, setClientFilter] = useState<string>('all');
  const [countryFilter, setCountryFilter] = useState<string>('all');

  const selectedProject = projects.find(p => p.id === selectedProjectId) || null;
  const rawProjectTasks = selectedProject ? tasks.filter(t => t.projectId === selectedProject.id) : [];

  const projectTasks = useMemo(() => {
    if (!selectedProject) return [];

    return rawProjectTasks.map((t) => {
      const taskTimesheetHours = computeTaskTimesheetHours(t, timesheets);

      const effectiveActual = Math.max(t.actualHours || 0, taskTimesheetHours);
      const planned = t.plannedHours || (t.durationDays * 8) || 40;
      const computedPct = planned > 0
        ? Math.min(100, Math.round((effectiveActual / planned) * 100))
        : 0;

      const effectivePct = (t.progressMethod === 'hours' || !t.progressPct || t.progressPct === 0)
        ? computedPct
        : Math.max(t.progressPct, computedPct);

      let effectiveStatus = t.status;
      if (effectivePct >= 100) {
        effectiveStatus = 'completed';
      } else if (effectivePct > 0 && effectiveStatus === 'pending') {
        effectiveStatus = 'in_progress';
      }

      return {
        ...t,
        actualHours: effectiveActual,
        progressPct: effectivePct,
        status: effectiveStatus,
      };
    });
  }, [selectedProject, rawProjectTasks]);

  // Unique lists for filters
  const uniquePMs = Array.from(new Set(projects.map(p => p.supervisorName).filter(Boolean))).sort();
  const uniqueClients = Array.from(new Set(projects.map(p => p.clientName).filter(Boolean))).sort();
  const uniqueCountries = Array.from(new Set(projects.map(p => p.clientCountry || 'Colombia').filter(Boolean))).sort();

  // Filtered projects
  const filteredProjects = projects.filter(p => {
    const matchesSearch = 
      p.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.clientName?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchesPM = pmFilter === 'all' || p.supervisorName === pmFilter;
    const matchesClient = clientFilter === 'all' || p.clientName === clientFilter;
    const matchesCountry = countryFilter === 'all' || (p.clientCountry || 'Colombia') === countryFilter;

    return matchesSearch && matchesStatus && matchesPM && matchesClient && matchesCountry;
  });

  const handleUpdateCurrentProject = (updates: Partial<Project>) => {
    if (selectedProject) {
      updateProject(selectedProject.id, updates);
    }
  };

  const renderModals = () => (
    <ProjectsModals
      selectedProject={selectedProject}
      opportunities={opportunities || []}
      users={users || []}
      partners={partners || []}
      tasks={tasks || []}
      currentTrm={currentTrm}
      showCreateModal={showCreateModal}
      onCloseCreateModal={() => setShowCreateModal(false)}
      onCreateProject={(data) => createProject(data)}
      editingProject={editingProject}
      onCloseEditModal={() => setEditingProject(null)}
      onUpdateProject={(id, data) => updateProject(id, data)}
      isModuleConfigOpen={isModuleConfigOpen}
      onCloseModuleConfig={() => setIsModuleConfigOpen(false)}
      isHistoricalCostModalOpen={isHistoricalCostModalOpen}
      onCloseHistoricalCost={() => setIsHistoricalCostModalOpen(false)}
      histCostInput={histCostInput}
      setHistCostInput={setHistCostInput}
      histCutoffInput={histCutoffInput}
      setHistCutoffInput={setHistCutoffInput}
      histNotesInput={histNotesInput}
      setHistNotesInput={setHistNotesInput}
      projectToDelete={projectToDelete}
      onCancelDeleteProject={() => setProjectToDelete(null)}
      onConfirmDeleteProject={(id) => {
        deleteProject(id);
        if (selectedProjectId === id) setSelectedProjectId(null);
        setProjectToDelete(null);
      }}
      detailProject={detailProject}
      onCloseDetailProject={() => setDetailProject(null)}
      onOpenProjectWorkspace={(id) => setSelectedProjectId(id)}
      getStatusBadge={getStatusBadge}
      getProjectPortfolioCategory={getProjectPortfolioCategory}
      isTemplateManagerOpen={isTemplateManagerOpen}
      onCloseTemplateManager={() => setIsTemplateManagerOpen(false)}
      onAddWbsTask={(task) => addWbsTask(task)}
    />
  );

  // If a project is selected, render the dynamic internal tabs detail view
  if (selectedProject) {
    const projectCategory = getProjectPortfolioCategory(selectedProject);
    const visibleTabs = getVisibleTabs(projectCategory).filter((tab) =>
      hasSubPermission(currentUser?.role || '', 'proyectos', tab.id)
    );
    const currentTab = visibleTabs.some(t => t.id === activeTab) ? activeTab : 'dashboard';

    return (
      <div className="space-y-6 animate-fadeIn pb-12">
        {/* Detail Top Navigation */}
        <ProjectDetailHeader
          selectedProject={selectedProject}
          projectCategory={projectCategory}
          projectTasks={projectTasks}
          getStatusBadge={getStatusBadge}
          onBack={() => handleSelectProject(null)}
          onUpdateProject={handleUpdateCurrentProject}
          onEditProject={() => setEditingProject(selectedProject)}
          onOpenDetail={() => setDetailProject(selectedProject)}
          onOpenTemplates={() => setIsTemplateManagerOpen(true)}
          onOpenConfig={() => setIsModuleConfigOpen(true)}
          onOpenHistoricalCost={() => {
            setHistCostInput(selectedProject.historicalCostCOP || 0);
            setHistCutoffInput(selectedProject.historicalCostCutoffDate || new Date().toISOString().split('T')[0]);
            setHistNotesInput(selectedProject.historicalCostNotes || '');
            setIsHistoricalCostModalOpen(true);
          }}
          onDeleteProject={() => setProjectToDelete(selectedProject)}
        />



        {/* Dynamic Internal Tabs Navigation */}
        <div className="flex flex-wrap items-center justify-start gap-2 w-full pb-2">
          {visibleTabs.map(tab => {
            const isTabActive = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-full whitespace-nowrap transition-all cursor-pointer border-none ${
                  isTabActive
                    ? 'bg-[#19679E] text-white font-bold'
                    : 'bg-[#262930] text-[#9CA3AF] hover:bg-[#31353F] hover:text-[#F3F4F6]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content Display */}
        <div>
          {currentTab === 'dashboard' && (
            <TabDashboard 
              project={selectedProject} 
              tasks={projectTasks} 
              currentTrm={currentTrm}
              onNavigateTab={(tab) => setActiveTab(tab as any)}
            />
          )}

          {currentTab === 'wbs' && (
            <TabWbsGantt 
              project={selectedProject} 
              tasks={projectTasks}
              erpUsers={users || []}
              onAddTask={(newTask) => addWbsTask({ ...newTask, projectId: selectedProject.id })}
              onUpdateTask={(taskId, updates) => updateTask(taskId, updates)}
              onDeleteTask={(taskId) => deleteTask(taskId)}
            />
          )}

          {currentTab === 'costos' && (
            <TabCostosPresupuesto 
              project={selectedProject} 
              currentTrm={currentTrm} 
              onUpdateProject={handleUpdateCurrentProject}
            />
          )}

          {currentTab === 'cuadrilla' && (
            <TabCuadrilla 
              project={selectedProject} 
              onUpdateProject={handleUpdateCurrentProject}
            />
          )}

          {currentTab === 'suministros' && (
            <TabSuministrosQC 
              project={selectedProject} 
              onUpdateProject={handleUpdateCurrentProject}
            />
          )}

          {currentTab === 'horas' && (
            <div className="space-y-4">
              <TimesheetModule initialProjectId={selectedProject.id} hideSidebarHeader={true} />
            </div>
          )}

          {currentTab === 'hseq' && (
            <TabHseqOffline 
              project={selectedProject} 
            />
          )}

          {currentTab === 'cambios' && (
            <TabOrdenesCambio 
              project={selectedProject} 
              currentTrm={currentTrm}
              onUpdateProject={handleUpdateCurrentProject}
            />
          )}

          {currentTab === 'documentos' && (
            <TabDocumentosEntregables 
              project={selectedProject} 
              onUpdateProject={handleUpdateCurrentProject}
            />
          )}

          {currentTab === 'asistentes' && (
            <TabAsistentesCapacitacion 
              project={selectedProject} 
              onUpdateProject={handleUpdateCurrentProject}
            />
          )}
        </div>

        {renderModals()}
      </div>
    );
  }

  // Global Project Listing View
  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-50 dark:bg-blue-950/40 rounded-xl text-[#00668F]">
              <FolderKanban className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Gestión de Proyectos STC
              </h1>
              <p className="text-xs text-slate-500">
                Sistemas de Transporte por Cable (STC) • Ensayos No Destructivos (END / MRT)
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Mode Switcher */}
          <div className="flex items-center bg-[rgba(15,23,42,0.12)] p-1 rounded-2xl border-none">
            <button
              onClick={() => setViewMode('table')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border-none ${
                viewMode === 'table'
                  ? 'bg-[#111827] text-[#E7FA70] font-bold'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
              title="Vista de Tabla"
            >
              <LayoutList className="w-4 h-4" />
              <span className="hidden sm:inline">Tabla</span>
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border-none ${
                viewMode === 'kanban'
                  ? 'bg-[#111827] text-[#E7FA70] font-bold'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
              title="Vista Kanban"
            >
              <Kanban className="w-4 h-4" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
            <button
              onClick={() => setViewMode('gantt')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border-none ${
                viewMode === 'gantt'
                  ? 'bg-[#111827] text-[#E7FA70] font-bold'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
              title="Vista Cronograma de Actividades"
            >
              <GanttChartSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Cronograma</span>
            </button>
          </div>

          <button
            onClick={() => setIsTemplateManagerOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1E3A8A] bg-[rgba(37,99,235,0.14)] hover:bg-[rgba(37,99,235,0.22)] rounded-2xl transition-colors cursor-pointer border-none"
            title="Gestionar plantillas WBS oficiales (Ver, Editar, Duplicar)"
          >
            <FolderKanban className="w-4 h-4 text-[#1E3A8A]" />
            <span className="hidden sm:inline">Plantillas WBS</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-[#E7FA70] bg-[#111827] hover:bg-[#1E293B] rounded-2xl transition-all cursor-pointer border-none"
          >
            <Plus className="w-4 h-4 text-[#E7FA70]" />
            <span>Nuevo Proyecto STC</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm">
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar código, nombre o cliente..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-[#323846] hover:bg-[#3A4152] text-white placeholder-neutral-400 focus:outline-none"
          />
        </div>

        {/* Status Filter */}
        <div>
          <CreatableSelect
            value={
              statusFilter === 'all' ? 'Todos los Estados' :
              statusFilter === 'active' ? 'En ejecución' :
              statusFilter === 'in_adjustments' ? 'En ajustes' :
              statusFilter === 'on_hold' ? 'En espera (En pausa)' :
              statusFilter === 'cancelled' ? 'Cancelado' :
              statusFilter === 'completed' ? 'Cerrado / Finalizado' :
              'Archivado'
            }
            onChange={(val) => {
              if (val === 'En ejecución') setStatusFilter('active');
              else if (val === 'En ajustes') setStatusFilter('in_adjustments');
              else if (val === 'En espera (En pausa)') setStatusFilter('on_hold');
              else if (val === 'Cancelado') setStatusFilter('cancelled');
              else if (val === 'Cerrado / Finalizado') setStatusFilter('completed');
              else if (val === 'Archivado') setStatusFilter('archived');
              else setStatusFilter('all');
            }}
            options={[
              'Todos los Estados',
              'En ejecución',
              'En ajustes',
              'En espera (En pausa)',
              'Cancelado',
              'Cerrado / Finalizado',
              'Archivado',
            ]}
            placeholder="Filtrar por estado..."
            allowCustomText={false}
            
            inputClassName="text-xs px-3 py-2 rounded-xl bg-[#323846] text-white"
          />
        </div>

        {/* PM Filter */}
        <div>
          <CreatableSelect
            value={pmFilter === 'all' ? 'Todos los Responsables' : pmFilter}
            onChange={(val) => setPmFilter(!val || val === 'Todos los Responsables' ? 'all' : val)}
            options={['Todos los Responsables', ...uniquePMs]}
            placeholder="Filtrar por responsable..."
            allowCustomText={false}
            
            inputClassName="text-xs px-3 py-2 rounded-xl bg-[#323846] text-white"
          />
        </div>

        {/* Cliente Filter */}
        <div>
          <CreatableSelect
            value={clientFilter === 'all' ? `Todos los Clientes (${uniqueClients.length})` : clientFilter}
            onChange={(val) => setClientFilter(!val || val.startsWith('Todos los Clientes') ? 'all' : val)}
            options={[`Todos los Clientes (${uniqueClients.length})`, ...uniqueClients]}
            placeholder="Filtrar por cliente..."
            allowCustomText={false}
            
            inputClassName="text-xs px-3 py-2 rounded-xl bg-[#323846] text-white"
          />
        </div>

        {/* País / Jurisdicción Filter */}
        <div>
          <CreatableSelect
            value={countryFilter === 'all' ? `Todos los Países (${uniqueCountries.length})` : countryFilter}
            onChange={(val) => setCountryFilter(!val || val.startsWith('Todos los Países') ? 'all' : val)}
            options={[`Todos los Países (${uniqueCountries.length})`, ...uniqueCountries]}
            placeholder="Filtrar por país..."
            allowCustomText={false}
            
            inputClassName="text-xs px-3 py-2 rounded-xl bg-[#323846] text-white"
          />
        </div>
      </div>

      {/* Barra de 4 KPIs Ejecutivos + Pills de Filtros Rápidos */}
      {(() => {
        const now = new Date();
        const getMetrics = (proj: Project) => {
          const contractVal = Number((proj as any).contractValueCOP || (proj as any).contractValue || proj.budgetPV || 0);
          const projPos = purchaseOrders.filter((po: any) => !po.isDeleted && po.projectId === proj.id);
          const committedCost = projPos.reduce((s: number, po: any) => s + Number(po.totalAmountCOP || po.totalCOP || 0), 0);
          const executedCost = Number(proj.actualCostAC || (proj as any).executedCostCOP || 0);
          const totalCost = Math.max(executedCost, committedCost);
          const marginPct = contractVal > 0 ? ((contractVal - totalCost) / contractVal) * 100 : 0;
          const physicalProgressPct =
            proj.budgetPV > 0
              ? Math.round(((proj.earnedValueEV || 0) / proj.budgetPV) * 100)
              : Number((proj as any).progressPercent || 0);
          const budgetConsumedPct = contractVal > 0 ? Math.round((totalCost / contractVal) * 100) : 0;
          const isOverBudget = contractVal > 0 ? (totalCost > contractVal || budgetConsumedPct - physicalProgressPct > 15) : false;
          const pendingToBill = milestones
            .filter((m: any) => !m.isDeleted && m.projectId === proj.id && (m.status === 'approved' || m.status === 'pending_billing'))
            .reduce((s: number, m: any) => s + Number(m.amountCOP || m.valueCOP || 0), 0);
          let daysRemaining: number | null = null;
          if (proj.endDate) {
            const end = new Date(proj.endDate);
            if (!isNaN(end.getTime())) {
              daysRemaining = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
            }
          }
          const isExpiring = daysRemaining !== null && daysRemaining <= 15 && proj.status !== 'completed' && proj.status !== 'cancelled';
          return { contractVal, totalCost, marginPct, isOverBudget, pendingToBill, isExpiring };
        };

        const activeProjs = filteredProjects.filter(
          (p) => !['completed', 'cancelled', 'closed', 'archived', 'Finalizado', 'Cancelado', 'Cerrado', 'Archivado'].includes(String(p.status || ''))
        );
        const activePortfolioCOP = activeProjs.reduce((s, p) => s + getMetrics(p).contractVal, 0);
        const activePortfolioUSD = currentTrm > 0 ? activePortfolioCOP / currentTrm : 0;
        const avgMarginPct = activeProjs.length > 0
          ? activeProjs.reduce((s, p) => s + getMetrics(p).marginPct, 0) / activeProjs.length
          : 0;
        const riskProjects = filteredProjects.filter((p) => getMetrics(p).isOverBudget || p.status === 'on_hold');
        const toBillProjects = filteredProjects.filter((p) => getMetrics(p).pendingToBill > 0);
        const expiringProjects = filteredProjects.filter((p) => getMetrics(p).isExpiring);
        const totalPendingToBillCOP = filteredProjects.reduce((s, p) => s + getMetrics(p).pendingToBill, 0);

        const displayedProjects =
          quickFilter === 'risk'
            ? riskProjects
            : quickFilter === 'to_bill'
            ? toBillProjects
            : quickFilter === 'expiring'
            ? expiringProjects
            : filteredProjects;

        return (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
              <div className="bg-[#181B22] border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Cartera Activa</p>
                <p className="text-xl font-black text-white mt-1 tabular-nums">{formatCOP(activePortfolioCOP)}</p>
                <p className="text-[11px] text-sky-400 font-semibold mt-0.5 tabular-nums">
                  ≈ USD {activePortfolioUSD.toLocaleString('es-CO', { maximumFractionDigits: 0 })} (TRM $ {currentTrm.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                </p>
              </div>
              <div className="bg-[#181B22] border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Margen Proyectado vs. Real</p>
                <p className={`text-xl font-black mt-1 tabular-nums ${avgMarginPct >= 15 ? 'text-emerald-400' : avgMarginPct >= 0 ? 'text-amber-400' : 'text-rose-400'}`}>
                  {avgMarginPct.toFixed(1)}%
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Promedio sobre {activeProjs.length} proyectos activos</p>
              </div>
              <div className="bg-[#181B22] border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Salud Presupuestal</p>
                <p className={`text-xl font-black mt-1 tabular-nums ${riskProjects.length > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                  {riskProjects.length} {riskProjects.length === 1 ? 'Proyecto' : 'Proyectos'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">Con sobrecosto o alerta presupuestal</p>
              </div>
              <div className="bg-[#181B22] border border-slate-800 rounded-2xl p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Por Facturar</p>
                <p className="text-xl font-black text-amber-400 mt-1 tabular-nums">{formatCOP(totalPendingToBillCOP)}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{toBillProjects.length} proyectos con hitos aprobados</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-4">
              {[
                { id: 'all', label: `Todos (${filteredProjects.length})` },
                { id: 'risk', label: `En Riesgo / Sobrecosto (${riskProjects.length})` },
                { id: 'to_bill', label: `Por Facturar (${toBillProjects.length})` },
                { id: 'expiring', label: `Próximos a Vencer (${expiringProjects.length})` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setQuickFilter(pill.id as any)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    quickFilter === pill.id
                      ? 'bg-[#00668F] text-white shadow-sm'
                      : 'bg-[#262930] text-slate-300 hover:bg-[#31353F] hover:text-white'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Main Content by Selected View Mode */}
            {displayedProjects.length === 0 ? (
              <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
                <FolderKanban className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
                <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No se encontraron proyectos
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  {projects.length === 0
                    ? 'No hay proyectos registrados en la base de datos de Firebase. Haz clic en "Nuevo Proyecto STC" para crear el primero.'
                    : 'Ningún proyecto coincide con los criterios de búsqueda o filtros seleccionados.'}
                </p>
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#00668F] hover:bg-[#005273] rounded-lg transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Crear Proyecto STC
                </button>
              </div>
            ) : viewMode === 'table' ? (
              <ProjectsTableView
                filteredProjects={displayedProjects}
                tasks={tasks || []}
                purchaseOrders={purchaseOrders}
                requisitions={requisitions}
                getStatusBadge={getStatusBadge}
                onSelectProject={(projectId, initialTab) => {
                  setDetailProject(null);
                  handleSelectProject(projectId, initialTab as InternalTab | undefined);
                }}
                onUpdateProjectStatus={(projectId, status) => updateProject(projectId, { status })}
                onEditProject={(proj) => setEditingProject(proj)}
                onDeleteProject={(proj) => setProjectToDelete(proj)}
              />
            ) : viewMode === 'kanban' ? (
              <ProjectsKanbanView
                filteredProjects={displayedProjects}
                onSelectProject={(projectId) => handleSelectProject(projectId)}
                onDeleteProject={(proj) => setProjectToDelete(proj)}
              />
            ) : (
              <ProjectsGanttView
                filteredProjects={displayedProjects}
                onOpenProjectWbs={(projectId) => {
                  handleSelectProject(projectId, 'wbs');
                }}
              />
            )}
          </>
        );
      })()}

      {renderModals()}
    </div>
  );
};
