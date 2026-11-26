import React from 'react';
import { Clock, Award, MapPin, CheckCircle2, AlertTriangle, Info, Trash2 } from 'lucide-react';
import { ProjectTimesheetEntry } from '../../../../types/ProjectSchema';

interface HojaHorasTableProps {
  entries: ProjectTimesheetEntry[];
  onSelectDetail: (entry: ProjectTimesheetEntry) => void;
  onApprove: (entryId: string) => void;
  onDelete: (entry: ProjectTimesheetEntry) => void;
}

export const HojaHorasTable: React.FC<HojaHorasTableProps> = ({
  entries,
  onSelectDetail,
  onApprove,
  onDelete,
}) => {
  if (entries.length === 0) {
    return (
      <div className="p-8 text-center">
        <Clock className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
        <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
          No hay horas registradas aún para este proyecto
        </p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          Haz clic en "Registrar Horas de Campo" para cargar jornadas técnicas vinculadas a la EDT y certificar la competencia del inspector.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold uppercase tracking-wider">
          <tr>
            <th className="py-3 px-4">Fecha / Técnico</th>
            <th className="py-3 px-4">Ítem / Actividad WBS</th>
            <th className="py-3 px-4">Horas</th>
            <th className="py-3 px-4">Acreditación END (HR)</th>
            <th className="py-3 px-4">GPS en Montaña</th>
            <th className="py-3 px-4">Descripción de Actividad</th>
            <th className="py-3 px-4 text-right">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {entries.map((entry) => (
            <tr
              key={entry.id}
              onClick={() => onSelectDetail(entry)}
              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 cursor-pointer group transition-colors"
            >
              <td className="py-3 px-4">
                <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#00668F] transition-colors">{entry.userName}</div>
                <div className="text-[11px] text-slate-400">{entry.date} • {entry.userRole}</div>
              </td>
              <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                {entry.itemCode && (
                  <span className="inline-block px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 font-bold text-[10px] mr-1.5 mb-0.5">
                    {entry.itemCode}
                  </span>
                )}
                <span className="font-medium">{entry.taskName}</span>
              </td>
              <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                {entry.hours} hrs
              </td>
              <td className="py-3 px-4">
                {entry.isEndTask ? (
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200">
                    <Award className="w-3.5 h-3.5 text-[#00668F]" />
                    <span>{entry.inspectorCertLevel} ({entry.endMethod})</span>
                  </div>
                ) : (
                  <span className="text-slate-400">Montaje general</span>
                )}
              </td>
              <td className="py-3 px-4">
                {entry.geolocation ? (
                  <div className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-mono">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{entry.geolocation.latitude}, {entry.geolocation.longitude}</span>
                  </div>
                ) : (
                  <span className="text-slate-400 italic">Sin GPS</span>
                )}
              </td>
              <td className="py-3 px-4 max-w-xs text-slate-600 dark:text-slate-400 truncate">
                {entry.workDescription}
              </td>
              <td className="py-3 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center justify-end gap-1">
                  {entry.status === 'borrador' && (
                    <button
                      type="button"
                      onClick={() => onApprove(entry.id)}
                      className="px-2 py-1 text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-md transition-colors cursor-pointer mr-1"
                      title="Aprobar horas e imputar costo laboral al proyecto"
                    >
                      Aprobar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectDetail(entry)}
                    className="p-1 text-slate-400 hover:text-[#00668F] hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                    title="Ver detalle del reporte"
                  >
                    <Info size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(entry)}
                    className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors"
                    title="Eliminar reporte de horas"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
