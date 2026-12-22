import React, { useEffect, useState } from 'react';
import {
  Users,
  Palmtree,
  Coins,
  Globe2,
  ClipboardList,
  Settings,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { hasSubPermission } from '../../core/auth/rbac';
import { UniversalModuleConfigModal } from '../../components/common/UniversalModuleConfigModal';
import { Sprint16HrOperationsPanel } from './Sprint16HrOperationsPanel';
import { HrDirectoryTab } from './components/HrDirectoryTab';
import { HrNoveltiesVacationsTab } from './components/HrNoveltiesVacationsTab';
import { HrPayrollTab } from './components/HrPayrollTab';
import { HrInternationalMobilityTab } from './components/HrInternationalMobilityTab';

export type TalentoHumanoTab = 'empleados' | 'vacaciones' | 'nomina' | 'movilidad' | 'encuestas';

interface TalentoHumanoProps {
  initialTab?: TalentoHumanoTab;
}

export const TalentoHumanoModule: React.FC<TalentoHumanoProps> = ({ initialTab = 'empleados' }) => {
  const {
    currentUser,
    activeModuleId,
    navigationContext,
    clearNavigationContext,
    navigateWithContext,
    notify,
  } = useErp();

  const resolveInitialTab = (): TalentoHumanoTab => {
    if (
      activeModuleId === 'vacaciones' ||
      activeModuleId === 'encuestas' ||
      activeModuleId === 'nomina' ||
      activeModuleId === 'empleados' ||
      activeModuleId === 'movilidad'
    ) {
      return activeModuleId;
    }
    return initialTab;
  };

  const [activeTab, setActiveTab] = useState<TalentoHumanoTab>(resolveInitialTab);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [climateRating, setClimateRating] = useState(5);
  const [climateFeedback, setClimateFeedback] = useState('');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    } else if (
      activeModuleId &&
      ['empleados', 'vacaciones', 'nomina', 'movilidad', 'encuestas'].includes(activeModuleId)
    ) {
      setActiveTab(activeModuleId as TalentoHumanoTab);
    }
  }, [initialTab, activeModuleId]);

  useEffect(() => {
    if (!navigationContext || navigationContext.targetModule !== 'talento') return;
    const action = navigationContext.action;
    if (action === 'open_payroll' || action === 'nomina') setActiveTab('nomina');
    if (action === 'open_vacations' || action === 'vacaciones') setActiveTab('vacaciones');
    if (action === 'open_mobility' || action === 'movilidad') setActiveTab('movilidad');
    if (action === 'open_directory' || action === 'empleados') setActiveTab('empleados');
    clearNavigationContext();
  }, [navigationContext, clearNavigationContext]);

  const handleSendClimateSurvey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!climateFeedback.trim()) return;
    notify('success', 'Encuesta Registrada', 'Gracias por tu retroalimentación anónima de clima laboral.');
    setClimateFeedback('');
    setClimateRating(5);
  };

  const tabs: Array<{ id: TalentoHumanoTab; label: string; icon: React.ElementType }> = [
    { id: 'empleados', label: 'Directorio & Contratos', icon: Users },
    { id: 'vacaciones', label: 'Novedades & Vacaciones', icon: Palmtree },
    { id: 'nomina', label: 'Nómina, PILA & Liquidación', icon: Coins },
    { id: 'movilidad', label: 'Movilidad Internacional', icon: Globe2 },
    { id: 'encuestas', label: 'Clima Laboral', icon: ClipboardList },
  ];

  return (
    <div className="space-y-5 min-w-0">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200">
        <div className="flex items-center gap-2 overflow-x-auto min-w-0 pb-1 lg:pb-0">
          {tabs.filter((t) => hasSubPermission(currentUser?.role || '', 'empleados', t.id)).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all border-none ${
                  active ? 'bg-[#19679E] text-white' : 'bg-[#323640] text-[#E5E7EB] hover:bg-[#3E4350]'
                }`}
              >
                <Icon size={14} /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigateWithContext('hseq', 'open_permits')}
            className="px-3.5 py-2 rounded-xl bg-[rgba(16,185,129,0.26)] hover:bg-[rgba(16,185,129,0.36)] text-[#6EE7B7] text-xs font-bold flex items-center gap-1.5 cursor-pointer border-none"
          >
            <ShieldCheck size={14} /> Módulo HSEQ
          </button>
          <button
            type="button"
            onClick={() => setIsConfigModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-[#323640] hover:bg-[#3E4350] text-[#E5E7EB] text-xs font-bold flex items-center gap-1.5 cursor-pointer border-none"
          >
            <Settings size={14} /> Catálogos
          </button>
        </div>
      </div>

      {activeTab === 'empleados' && <HrDirectoryTab />}
      {activeTab === 'vacaciones' && <HrNoveltiesVacationsTab />}
      {activeTab === 'nomina' && (
        <div className="space-y-5">
          <HrPayrollTab />
          <Sprint16HrOperationsPanel />
        </div>
      )}
      {activeTab === 'movilidad' && <HrInternationalMobilityTab />}

      {activeTab === 'encuestas' && (
        <form onSubmit={handleSendClimateSurvey} className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4 max-w-2xl">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Encuesta Anónima de Clima Laboral</h3>
            <p className="text-xs text-slate-500">Comparte tu valoración sobre bienestar, herramientas y entorno de trabajo.</p>
          </div>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setClimateRating(n)}
                className={`w-9 h-9 rounded-xl text-xs font-extrabold cursor-pointer ${
                  climateRating === n ? 'bg-[#00668F] text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <textarea
            rows={3}
            value={climateFeedback}
            onChange={(e) => setClimateFeedback(e.target.value)}
            placeholder="Escribe tus comentarios o sugerencias de mejora..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            required
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#00668F] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Send size={13} /> Enviar Retroalimentación
          </button>
        </form>
      )}

      <UniversalModuleConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        moduleId="empleados"
        moduleTitle="Talento Humano"
      />
    </div>
  );
};
