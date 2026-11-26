import React from 'react';
import { Clock, Award, CheckCircle2, AlertTriangle, MapPin } from 'lucide-react';
import { Project, WBSTask } from '../../../../types';
import { ProjectTimesheetEntry } from '../../../../types/ProjectSchema';
import { ConfirmDeleteModal } from '../../../../components/common/ConfirmDeleteModal';
import { DetailModal } from '../../../../components/common/DetailModal';
import { CreatableSelect } from '../../../../components/common/CreatableSelect';
import { SmartEmployeeSelect } from '../../../../components/common/SmartEmployeeSelect';
import { SmartProjectItemSelect } from '../../../../components/common/SmartProjectItemSelect';

export interface HojaHorasFormState {
  itemCode: string;
  taskId: string;
  userId: string;
  date: string;
  hours: number;
  isEndTask: boolean;
  endMethod: 'MRT' | 'UT' | 'PT' | 'MT' | 'VT';
  workDescription: string;
}

interface HojaHorasModalsProps {
  project: Project;
  tasks: WBSTask[];
  isModalOpen: boolean;
  setIsModalOpen: (v: boolean) => void;
  form: HojaHorasFormState;
  setForm: React.Dispatch<React.SetStateAction<HojaHorasFormState>>;
  handleTaskChange: (val: string) => void;
  handleSaveEntry: (e: React.FormEvent) => void;
  certValidation: { valid: boolean; level: string; reason: string };
  capturedGps: { latitude: number; longitude: number; accuracyMeters: number } | null;
  gpsStatus: string;
  captureGpsLocation: () => void;
  entryToDelete: ProjectTimesheetEntry | null;
  setEntryToDelete: (e: ProjectTimesheetEntry | null) => void;
  onConfirmDeleteEntry: (entry: ProjectTimesheetEntry) => void;
  selectedEntryDetail: ProjectTimesheetEntry | null;
  setSelectedEntryDetail: (e: ProjectTimesheetEntry | null) => void;
}

export const HojaHorasModals: React.FC<HojaHorasModalsProps> = ({
  project,
  tasks,
  isModalOpen,
  setIsModalOpen,
  form,
  setForm,
  handleTaskChange,
  handleSaveEntry,
  certValidation,
  capturedGps,
  gpsStatus,
  captureGpsLocation,
  entryToDelete,
  setEntryToDelete,
  onConfirmDeleteEntry,
  selectedEntryDetail,
  setSelectedEntryDetail,
}) => {
  return (
    <>
      {isModalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg max-h-[90vh] flex flex-col overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#00668F]" />
                <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  Registrar Horas de Campo y Control END
                </h3>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold">×</button>
            </div>

            <form onSubmit={handleSaveEntry} className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Ítem Contractual / Carpeta *
                  </label>
                  <SmartProjectItemSelect
                    projectId={project.id}
                    value={form.itemCode}
                    onChange={(val) => setForm({ ...form, itemCode: val })}
                    includeIndirectOption={false}
                    placeholder="Seleccionar ítem contractual..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Actividad del Plan de Trabajo (WBS) *
                  </label>
                  <CreatableSelect
                    options={tasks.map((t) => ({
                      id: t.id,
                      name: `${t.code} - ${t.name}`,
                      code: t.code,
                    }))}
                    value={form.taskId}
                    onChange={(val) => handleTaskChange(val)}
                    placeholder="Seleccionar actividad WBS..."
                    isClearable={true}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Técnico / Inspector *
                  </label>
                  <SmartEmployeeSelect
                    value={form.userId}
                    onChange={(empId) => setForm({ ...form, userId: empId })}
                    showHourlyCostBadge={true}
                    isHeightTask={(() => {
                      const selTask = tasks.find((t) => t.id === form.taskId);
                      const taskName = (selTask?.name || '').toLowerCase();
                      return (
                        taskName.includes('pilona') ||
                        taskName.includes('altura') ||
                        taskName.includes('torre') ||
                        taskName.includes('polea') ||
                        taskName.includes('cable') ||
                        taskName.includes('balanc')
                      );
                    })()}
                    placeholder="Seleccionar técnico..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fecha de Jornada *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Horas Ejecutadas *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="16"
                    required
                    value={form.hours || ''}
                    placeholder="0"
                    onChange={(e) => setForm({ ...form, hours: Number(e.target.value) })}
                    className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer pb-2">
                    <input
                      type="checkbox"
                      checked={form.isEndTask}
                      onChange={(e) => setForm({ ...form, isEndTask: e.target.checked })}
                      className="rounded border-slate-300 text-[#00668F]"
                    />
                    <span>¿Es Inspección END / NDT?</span>
                  </label>
                </div>
              </div>

              {form.isEndTask && (
                <div className="p-3 bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/50 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#00668F]">
                      <Award className="w-4 h-4" />
                      <span>Validación de Competencia END en HR (ASNT / ISO 9712)</span>
                    </div>
                    <div className="w-56 shrink-0">
                      <CreatableSelect
                        value={
                          form.endMethod === 'MRT' ? 'MRT (Magneto-inductivo)' :
                          form.endMethod === 'UT' ? 'UT (Ultrasonido)' :
                          form.endMethod === 'PT' ? 'PT (Tintas Penetrantes)' :
                          form.endMethod === 'MT' ? 'MT (Partículas Magnéticas)' :
                          form.endMethod === 'VT' ? 'VT (Visual)' :
                          form.endMethod
                        }
                        onChange={(val) => {
                          const method = val.split(' ')[0] as any;
                          setForm({ ...form, endMethod: method });
                        }}
                        options={[
                          'MRT (Magneto-inductivo)',
                          'UT (Ultrasonido)',
                          'PT (Tintas Penetrantes)',
                          'MT (Partículas Magnéticas)',
                          'VT (Visual)',
                        ]}
                        placeholder="Método END..."
                        allowCustomText={false}
                        inputClassName="text-[11px] font-bold px-2 py-1 border rounded bg-white dark:bg-slate-800 border-blue-300"
                      />
                    </div>
                  </div>

                  {certValidation.valid ? (
                    <div className="flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 rounded-lg border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">{certValidation.level} VIGENTE</span>
                        <p className="text-[11px] mt-0.5">{certValidation.reason}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 text-xs text-red-800 dark:text-red-300 bg-red-50 dark:bg-red-950/40 p-2.5 rounded-lg border border-red-300">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold">BLOQUEO DE SEGURIDAD EN CALIDAD</span>
                        <p className="text-[11px] mt-0.5">{certValidation.reason}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <div>
                    <span className="font-semibold text-slate-800 dark:text-slate-200 block">GPS Nativo en Montaña</span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      {capturedGps ? `${capturedGps.latitude}, ${capturedGps.longitude} (±${capturedGps.accuracyMeters}m)` : gpsStatus}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={captureGpsLocation}
                  className="px-2 py-1 text-[11px] font-medium text-[#00668F] hover:underline"
                >
                  Recapturar
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Descripción Técnica de las Actividades Ejecutadas
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.workDescription}
                  onChange={(e) => setForm({ ...form, workDescription: e.target.value })}
                  placeholder="Detalla las torres intervenidas, metraje de cable o componentes regulados..."
                  className="w-full text-xs px-3 py-2 border rounded-lg border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={form.isEndTask && !certValidation.valid}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#00668F] hover:bg-[#005273] rounded-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Guardar Horas Auditadas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={Boolean(entryToDelete)}
        title="¿Eliminar Reporte de Horas?"
        itemName={entryToDelete ? `${entryToDelete.userName} - ${entryToDelete.hours} hrs (${entryToDelete.date})` : ''}
        description="Esta acción eliminará el registro de horas técnicas y su auditoría de campo de este proyecto. ¿Confirmas la eliminación?"
        requireConfirmWord={true}
        confirmWord="BORRAR"
        confirmText="Eliminar Reporte"
        onConfirm={() => {
          if (entryToDelete) {
            onConfirmDeleteEntry(entryToDelete);
          }
        }}
        onCancel={() => setEntryToDelete(null)}
      />

      <DetailModal
        isOpen={Boolean(selectedEntryDetail)}
        title={selectedEntryDetail ? `Reporte de Horas: ${selectedEntryDetail.userName}` : 'Ficha de Registro'}
        subtitle={selectedEntryDetail ? `Fecha: ${selectedEntryDetail.date} | Proyecto: ${project.name}` : ''}
        badge={selectedEntryDetail ? {
          label: selectedEntryDetail.isEndTask ? `END: ${selectedEntryDetail.inspectorCertLevel}` : 'Montaje STC',
          color: selectedEntryDetail.isEndTask ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-50 text-slate-700 border-slate-200',
        } : undefined}
        onClose={() => setSelectedEntryDetail(null)}
        fields={selectedEntryDetail ? [
          { label: 'Técnico / Inspector', value: selectedEntryDetail.userName },
          { label: 'Rol / Cargo', value: selectedEntryDetail.userRole },
          { label: 'Paquete de Trabajo (WBS)', value: selectedEntryDetail.taskName, colSpan: 2 },
          { label: 'Horas Trabajadas', value: `${selectedEntryDetail.hours} hrs`, isMono: true },
          { label: 'Fecha de Ejecución', value: selectedEntryDetail.date },
          { label: 'Es Actividad END / NDT', value: selectedEntryDetail.isEndTask ? `SÍ (${selectedEntryDetail.endMethod})` : 'No (Mecánica general)' },
          { label: 'Nivel Certificación HR', value: selectedEntryDetail.inspectorCertLevel || 'N/A' },
          { label: 'Coordenadas GPS', value: selectedEntryDetail.geolocation ? `${selectedEntryDetail.geolocation.latitude}, ${selectedEntryDetail.geolocation.longitude}` : 'Sin captura GPS', isMono: true },
          { label: 'Descripción Técnica', value: selectedEntryDetail.workDescription, colSpan: 2 },
        ] : []}
      />
    </>
  );
};
