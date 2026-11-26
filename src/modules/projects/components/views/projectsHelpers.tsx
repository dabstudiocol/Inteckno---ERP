import React from 'react';
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  GraduationCap,
  Layers,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Project } from '../../../../types';

export type GlobalViewMode = 'table' | 'kanban' | 'gantt';
export type InternalTab =
  | 'dashboard'
  | 'wbs'
  | 'costos'
  | 'cuadrilla'
  | 'suministros'
  | 'horas'
  | 'hseq'
  | 'cambios'
  | 'documentos'
  | 'asistentes';

export function getStatusBadge(status: string) {
  switch (status) {
    case 'active':
    case 'in_progress':
      return {
        label: 'En ejecución',
        description: 'El plan ya se puso en marcha y se están realizando las actividades.',
        color: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300',
      };
    case 'in_adjustments':
    case 'kickoff':
    case 'prospecting':
      return {
        label: 'En ajustes',
        description: 'Se modifica tras encontrar observaciones o en preparación inicial.',
        color: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300',
      };
    case 'on_hold':
      return {
        label: 'En espera (En pausa)',
        description: 'Las actividades se detuvieron temporalmente.',
        color: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300',
      };
    case 'cancelled':
      return {
        label: 'Cancelado',
        description: 'El proyecto se terminó antes de completarse.',
        color: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300',
      };
    case 'completed':
    case 'closed':
    case 'in_closing':
      return {
        label: 'Cerrado / Finalizado',
        description: 'Se completaron los objetivos y se entregaron los resultados.',
        color: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300',
      };
    case 'archived':
      return {
        label: 'Archivado',
        description: 'El proyecto terminó o se canceló, y sus registros se guardan para consulta.',
        color: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300',
      };
    default:
      return { label: status, description: '', color: 'bg-slate-50 text-slate-700 border-slate-200' };
  }
}

export function getProjectPortfolioCategory(p: Project): string {
  if (p.categoryId) return p.categoryId;
  if (p.dynamicData?.categoryId) return p.dynamicData.categoryId;
  if (p.serviceCategory) return p.serviceCategory;

  const st = (p.serviceType || '').toUpperCase();
  const lob = (p.lineOfBusiness || '').toUpperCase();

  if (st.includes('INSPECCIÓN') || st.includes('PREDICTIVO') || st.includes('MRT') || st.includes('END') || lob === 'DIAGNÓSTICO') {
    return 'INSPECCIONES Y MANTENIMIENTO PREDICTIVO';
  }
  if (st.includes('FORMACIÓN') || st.includes('CAPACITACIÓN') || st.includes('ENTRENAMIENTO')) {
    return 'FORMACIÓN TÉCNICA ESPECIALIZADA';
  }
  if (st.includes('CONSULTORÍA') || st.includes('PREFACTIBILIDAD') || lob === 'CONSULTORÍA' || lob === 'DISEÑO') {
    return 'CONSULTORIA';
  }
  if (st.includes('HERRAMIENTAS') || st.includes('EQUIPOS')) {
    return 'PROYECTOS ESPECIALES DE HERRAMIENTAS Y EQUIPOS';
  }
  if (st.includes('IMPLEMENTACIÓN') || lob === 'MONTAJE') {
    return 'IMPLEMENTACIÓN DE PROYECTOS EN SISTEMAS DE TRANSPORTE POR CABLE';
  }
  return 'MANTENIMIENTO Y MONTAJE ESPECIALIZADO';
}

export function getVisibleTabs(category: string): { id: InternalTab; label: string; icon: React.ReactNode }[] {
  const baseTabs: { id: InternalTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Panel de Control', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'wbs', label: 'Plan y Cronograma', icon: <Layers className="w-4 h-4" /> },
    { id: 'costos', label: 'Costos y Presupuesto', icon: <DollarSign className="w-4 h-4" /> },
    { id: 'cuadrilla', label: 'Personal & Staffing (S1..S52)', icon: <Users className="w-4 h-4" /> },
    { id: 'horas', label: 'Registro de Horas (HH)', icon: <Clock className="w-4 h-4" /> },
  ];

  if (
    category === 'MANTENIMIENTO Y MONTAJE ESPECIALIZADO' ||
    category === 'IMPLEMENTACIÓN DE PROYECTOS EN SISTEMAS DE TRANSPORTE POR CABLE'
  ) {
    return [
      ...baseTabs,
      { id: 'suministros', label: 'Suministros y Equipos QC', icon: <CheckCircle2 className="w-4 h-4" /> },
      { id: 'hseq', label: 'Seguridad y Salud (SST)', icon: <ShieldCheck className="w-4 h-4" /> },
      { id: 'cambios', label: 'Órdenes de Cambio (Otro Sí)', icon: <FileText className="w-4 h-4" /> },
    ];
  }

  if (category === 'INSPECCIONES Y MANTENIMIENTO PREDICTIVO') {
    return [
      ...baseTabs,
      { id: 'suministros', label: 'Equipos MRT y Ensayos END', icon: <CheckCircle2 className="w-4 h-4" /> },
      { id: 'hseq', label: 'Seguridad y Salud (SST)', icon: <ShieldCheck className="w-4 h-4" /> },
      { id: 'cambios', label: 'Órdenes de Cambio (Otro Sí)', icon: <FileText className="w-4 h-4" /> },
    ];
  }

  if (category === 'CONSULTORIA' || category === 'PROYECTOS ESPECIALES DE HERRAMIENTAS Y EQUIPOS') {
    return [
      ...baseTabs,
      { id: 'documentos', label: 'Entregables y Documentos', icon: <BookOpen className="w-4 h-4" /> },
      { id: 'suministros', label: 'Equipos y Herramientas', icon: <CheckCircle2 className="w-4 h-4" /> },
      { id: 'cambios', label: 'Órdenes de Cambio (Otro Sí)', icon: <FileText className="w-4 h-4" /> },
    ];
  }

  if (category === 'FORMACIÓN TÉCNICA ESPECIALIZADA') {
    return [
      ...baseTabs,
      { id: 'asistentes', label: 'Lista de Asistentes', icon: <GraduationCap className="w-4 h-4" /> },
      { id: 'cambios', label: 'Órdenes de Cambio (Otro Sí)', icon: <FileText className="w-4 h-4" /> },
    ];
  }

  return [
    ...baseTabs,
    { id: 'suministros', label: 'Suministros y Equipos', icon: <CheckCircle2 className="w-4 h-4" /> },
    { id: 'hseq', label: 'Seguridad y Salud (SST)', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'cambios', label: 'Órdenes de Cambio (Otro Sí)', icon: <FileText className="w-4 h-4" /> },
  ];
}
