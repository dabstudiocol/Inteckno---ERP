import React from 'react';
import { Building2, ExternalLink, Maximize2, Plus, Pencil, Trash2 } from 'lucide-react';
import { CRMContact } from '../../../types';

interface CrmContactsDirectoryProps {
  contacts: CRMContact[];
  onEditContact: (contact: CRMContact) => void;
  onCreateOppForContact: (contact: CRMContact) => void;
  onDeleteContact: (contact: CRMContact) => void;
}

export const CrmContactsDirectory: React.FC<CrmContactsDirectoryProps> = ({
  contacts,
  onEditContact,
  onCreateOppForContact,
  onDeleteContact,
}) => {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {contacts.map((cnt) => (
          <div
            key={cnt.id}
            className="bg-white p-5 rounded-2xl shadow-xs hover:shadow-md transition-all space-y-3 flex flex-col justify-between"
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-gray-900 text-sm truncate">{cnt.name}</h4>
                  <p className="text-xs text-[#00668F] font-semibold truncate">{cnt.role}</p>
                  <p className="text-xs text-gray-600 font-bold truncate flex items-center gap-1.5 mt-0.5">
                    <Building2 size={13} className="text-gray-400 shrink-0" />
                    <span>{cnt.company}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {cnt.country}
                  </span>
                  {cnt.dianBilling?.isLargeTaxpayer && (
                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900">
                      ★ Gran Contribuyente
                    </span>
                  )}
                </div>
              </div>

              {cnt.tags && cnt.tags.length > 0 && (
                <div className="flex items-center gap-1 flex-wrap">
                  {cnt.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-sky-100 text-[#00668F]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              <div className="text-[11px] text-gray-600 bg-slate-50 p-3 rounded-xl space-y-1.5">
                {cnt.nit && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-400 font-medium">NIT / Tax ID:</span>
                    <span className="font-mono font-bold text-gray-800">{cnt.nit}</span>
                  </div>
                )}
                {cnt.dunsId && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 font-medium">DUNS:</span>
                    <span className="font-mono font-bold text-gray-800">{cnt.dunsId}</span>
                  </div>
                )}
                {cnt.website && (
                  <div className="flex items-center justify-between">
                    <span className="text-gray-400 font-medium">Sitio Web:</span>
                    <a
                      href={cnt.website.startsWith('http') ? cnt.website : `https://${cnt.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#00668F] hover:underline font-semibold flex items-center gap-1 truncate max-w-[170px]"
                    >
                      <span>{cnt.website.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink size={10} />
                    </a>
                  </div>
                )}
                <div className="pt-1.5 space-y-1">
                  <div className="truncate">🚡 <span className="font-medium text-gray-700">{cnt.stcSystem}</span></div>
                  <div className="truncate">✉️ <span className="text-gray-700">{cnt.email}</span></div>
                  <div className="truncate">📞 <span className="text-gray-700">{cnt.phone}</span></div>
                </div>
              </div>

              {cnt.notes && (
                <div className="text-[11px] text-[#475569] italic p-2 rounded-xl bg-[rgba(15,23,42,0.06)] line-clamp-2 border-none">
                  "{cnt.notes}"
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center gap-1.5 border-none">
              <button
                onClick={() => onEditContact(cnt)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-[rgba(37,99,235,0.14)] hover:bg-[rgba(37,99,235,0.22)] text-[#1E3A8A] rounded-xl text-xs font-bold transition-all cursor-pointer group truncate border-none"
              >
                <Maximize2 size={13} className="shrink-0 transition-transform group-hover:scale-110" />
                <span className="truncate">Ver Ficha</span>
              </button>
              <button
                onClick={() => onCreateOppForContact(cnt)}
                title={`Crear nueva oportunidad para ${cnt.company || cnt.name}`}
                className="flex items-center justify-center gap-1 px-3 py-2 bg-[rgba(5,150,105,0.15)] hover:bg-[rgba(5,150,105,0.24)] text-[#065F46] rounded-xl text-xs font-bold transition-all cursor-pointer border-none"
              >
                <Plus size={13} className="shrink-0" />
                <span className="hidden sm:inline">Oportunidad</span>
              </button>
              <button
                onClick={() => onEditContact(cnt)}
                title="Editar Ficha"
                className="p-2 rounded-xl text-gray-500 hover:text-[#1E3A8A] hover:bg-[rgba(37,99,235,0.10)] transition-colors cursor-pointer border-none"
              >
                <Pencil size={13} />
              </button>
              <button
                onClick={() => onDeleteContact(cnt)}
                title="Eliminar Contacto"
                className="p-2 rounded-xl text-gray-500 hover:text-[#991B1B] hover:bg-[rgba(220,38,38,0.10)] transition-colors cursor-pointer border-none"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
