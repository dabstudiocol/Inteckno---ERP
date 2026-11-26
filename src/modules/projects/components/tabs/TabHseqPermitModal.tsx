import React from 'react';
import { Mountain } from 'lucide-react';
import { TelefericoPermitType } from '../../../../types/ProjectSchema';
import { SmartEmployeeSelect } from '../../../../components/common/SmartEmployeeSelect';

interface TabHseqPermitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  permitType: TelefericoPermitType;
  setPermitType: (t: TelefericoPermitType) => void;
  taskDescription: string;
  setTaskDescription: (v: string) => void;
  workLocation: string;
  setWorkLocation: (v: string) => void;
  towerNumber: string;
  setTowerNumber: (v: string) => void;
  heightMeters: string;
  setHeightMeters: (v: string) => void;
  windKmh: number;
  setWindKmh: (v: number) => void;
  supervisorName: string;
  onSelectCoordinator: (id: string, name: string) => void;
  personnelName: string;
  onSelectExecutor: (id: string, name: string) => void;
  selectedPersonnelHseqIssue: string | null;
  safetyChecklist: {
    heightEquipmentInspected: boolean;
    rescueKitOnSite: boolean;
    lifelineAnchored: boolean;
    radioCommunicationsVerified: boolean;
    weatherPermitConfirmed: boolean;
    lockoutTagoutApplied: boolean;
    extinguisherAvailable: boolean;
  };
  setSafetyChecklist: React.Dispatch<
    React.SetStateAction<{
      heightEquipmentInspected: boolean;
      rescueKitOnSite: boolean;
      lifelineAnchored: boolean;
      radioCommunicationsVerified: boolean;
      weatherPermitConfirmed: boolean;
      lockoutTagoutApplied: boolean;
      extinguisherAvailable: boolean;
    }>
  >;
  workerSignatureConfirmed: boolean;
  setWorkerSignatureConfirmed: (v: boolean) => void;
  supervisorApprovedChecked: boolean;
  setSupervisorApprovedChecked: (v: boolean) => void;
}

export const TabHseqPermitModal: React.FC<TabHseqPermitModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  permitType,
  setPermitType,
  taskDescription,
  setTaskDescription,
  workLocation,
  setWorkLocation,
  towerNumber,
  setTowerNumber,
  heightMeters,
  setHeightMeters,
  windKmh,
  setWindKmh,
  supervisorName,
  onSelectCoordinator,
  personnelName,
  onSelectExecutor,
  selectedPersonnelHseqIssue,
  safetyChecklist,
  setSafetyChecklist,
  workerSignatureConfirmed,
  setWorkerSignatureConfirmed,
  supervisorApprovedChecked,
  setSupervisorApprovedChecked,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-2xl p-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Mountain className="w-5 h-5 text-[#00668F]" />
            <h3 className="font-bold text-base text-slate-900 dark:text-slate-100">
              Emitir Permiso de Trabajo en Alturas / ARO STC
            </h3>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 font-bold">
            ×
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tipo de Actividad Crítica en Teleférico *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { type: 'trabajo_en_alturas_pilonas', label: 'Alturas en Pilona / Torre' },
                  { type: 'rescate_en_linea', label: 'Plan de Rescate en Línea' },
                  { type: 'intervencion_volante_reductor', label: 'LOTO Volante / Reductor' },
                  { type: 'empalme_cable_tension', label: 'Empalme de Cable con Tensión' },
                ] as { type: TelefericoPermitType; label: string }[]
              ).map((t) => (
                <button
                  key={t.type}
                  type="button"
                  onClick={() => setPermitType(t.type)}
                  className={`p-2 rounded-lg border text-xs font-medium text-left transition-all ${
                    permitType === t.type
                      ? 'border-[#00668F] bg-blue-50 dark:bg-blue-950/40 text-[#00668F] font-semibold ring-1 ring-[#00668F]'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Descripción del Trabajo Crítico *
            </label>
            <input
              type="text"
              required
              value={taskDescription}
              onChange={(e) => setTaskDescription(e.target.value)}
              placeholder="Ej. Intervención en balancín de torre 6"
              className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Ubicación / Tramo</label>
              <input type="text" value={workLocation} onChange={(e) => setWorkLocation(e.target.value)} placeholder="Pilona 7" className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Torre N°</label>
              <input type="text" value={towerNumber} onChange={(e) => setTowerNumber(e.target.value)} placeholder="Torre 07" className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Altura (m)</label>
              <input type="number" value={heightMeters || ''} onChange={(e) => setHeightMeters(e.target.value)} placeholder="0" className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">Viento (km/h) *</label>
              <input type="number" min={0} value={windKmh || ''} onChange={(e) => setWindKmh(Number(e.target.value) || 0)} placeholder="0" className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SmartEmployeeSelect
              label="Coordinador / Supervisor HSEQ *"
              value={supervisorName}
              onChange={(id, emp) => onSelectCoordinator(emp?.employeeId || id, emp?.name || id)}
              placeholder="Seleccionar coordinador (RRHH)..."
            />
            <SmartEmployeeSelect
              label="Ejecutor Autorizado en Alturas *"
              value={personnelName}
              isHeightTask={true}
              onChange={(id, emp) => onSelectExecutor(emp?.employeeId || id, emp?.name || id)}
              placeholder="Seleccionar técnico (RRHH)..."
            />
          </div>

          {selectedPersonnelHseqIssue && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              ⚠️ Bloqueo / Alerta HSEQ: {selectedPersonnelHseqIssue}. No apto para trabajo en alturas hasta renovar vigencia.
            </div>
          )}

          <div className="space-y-2 border-t pt-3 border-slate-200 dark:border-slate-800">
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Lista de Verificación de Seguridad y Rescate en Pilona
            </span>
            {(
              [
                { key: 'heightEquipmentInspected', label: 'Arnés integral clase A y eslingas inspeccionados' },
                { key: 'rescueKitOnSite', label: 'Kit de rescate y evacuación disponible en la pilona/estación' },
                { key: 'radioCommunicationsVerified', label: 'Comunicación por radio verificada entre torre y control' },
                { key: 'weatherPermitConfirmed', label: 'Condiciones meteorológicas seguras (Viento < 40 km/h)' },
                { key: 'lockoutTagoutApplied', label: 'Bloqueo y etiquetado (LOTO) aplicado al accionamiento' },
              ] as const
            ).map((chk) => (
              <label key={chk.key} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={safetyChecklist[chk.key]}
                  onChange={(e) => setSafetyChecklist({ ...safetyChecklist, [chk.key]: e.target.checked })}
                  className="rounded border-slate-300 text-[#00668F]"
                />
                <span>{chk.label}</span>
              </label>
            ))}

            <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-700 space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input type="checkbox" checked={workerSignatureConfirmed} onChange={(e) => setWorkerSignatureConfirmed(e.target.checked)} className="rounded border-slate-300 text-emerald-600" />
                <span>Confirmo socialización de ATS y firma del personal autorizado en campo</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-[#00668F] cursor-pointer">
                <input type="checkbox" checked={supervisorApprovedChecked} onChange={(e) => setSupervisorApprovedChecked(e.target.checked)} className="rounded border-slate-300 text-[#00668F]" />
                <span>Aprobación explícita de Supervisor / Coordinador de Trabajo en Alturas *</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg">
              Cancelar
            </button>
            <button type="submit" className="px-5 py-2 text-xs font-semibold text-white bg-[#00668F] hover:bg-[#005273] rounded-lg shadow-sm">
              Aprobar y Emitir Permiso ARO
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
