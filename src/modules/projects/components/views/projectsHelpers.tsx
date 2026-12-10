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
        color: 'bg-[rgba(52,211,153,0.18)] text-[#34D399] border-none',
      };
    case 'in_adjustments':
    case 'kickoff':
    case 'prospecting':
      return {
        label: 'En ajustes',
        description: 'Se modifica tras encontrar observaciones o en preparación inicial.',
        color: 'bg-[rgba(25,103,158,0.28)] text-[#93C5FD] border-none',
      };
    case 'on_hold':
      return {
        label: 'En espera (En pausa)',
        description: 'Las actividades se detuvieron temporalmente.',
        color: 'bg-[rgba(217,130,43,0.22)] text-[#FBBF24] border-none',
      };
    case 'cancelled':
      return {
        label: 'Cancelado',
        description: 'El proyecto se terminó antes de completarse.',
        color: 'bg-rose-900/40 text-rose-300 border-none',
      };
    case 'completed':
    case 'closed':
    case 'in_closing':
      return {
        label: 'Cerrado / Finalizado',
        description: 'Se completaron los objetivos y se entregaron los resultados.',
        color: 'bg-purple-900/40 text-purple-300 border-none',
      };
    case 'archived':
      return {
        label: 'Archivado',
        description: 'El proyecto terminó o se canceló, y sus registros se guardan para consulta.',
        color: 'bg-[#31353F] text-[#A1A7B3] border-none',
      };
    default:
      return { label: status, description: '', color: 'bg-[#31353F] text-[#E5E7EB] border-none' };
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
