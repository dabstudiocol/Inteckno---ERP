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
            className="bg-[rgba(15,23,42,0.11)] p-5 sm:p-6 rounded-3xl transition-all space-y-4 flex flex-col justify-between border-none"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-[#0F172A] text-sm truncate">{cnt.name}</h4>
                  <p className="text-xs text-[#1E3A8A] font-semibold truncate">{cnt.role}</p>
                  <p className="text-xs text-[#334155] font-bold truncate flex items-center gap-1.5 mt-0.5">
                    <Building2 size={13} className="text-[#475569] shrink-0" />
                    <span>{cnt.company}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[rgba(15,23,42,0.14)] text-[#1E293B] border-none">
                    {cnt.country}
                  </span>
                  {cnt.dianBilling?.isLargeTaxpayer && (
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-[rgba(217,119,6,0.16)] text-[#92400E] border-none">
                      ★ Gran Contribuyente
                    </span>
                  )}
                </div>
              </div>

              {cnt.tags && cnt.tags.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {cnt.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[rgba(37,99,235,0.12)] text-[#1E3A8A] border-none"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {/* Bloque de datos fiscales y de contacto con fondo blanco translúcido */}
              <div className="text-[11px] text-[#334155] bg-[rgba(255,255,255,0.72)] p-3.5 rounded-2xl space-y-1.5 border-none">
                {cnt.nit && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B] font-medium">NIT / Tax ID:</span>
                    <span className="font-mono font-bold text-[#0F172A]">{cnt.nit}</span>
                  </div>
                )}
                {cnt.dunsId && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B] font-medium">DUNS:</span>
                    <span className="font-mono font-bold text-[#0F172A]">{cnt.dunsId}</span>
                  </div>
                )}
                {cnt.website && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#64748B] font-medium">Sitio Web:</span>
                    <a
                      href={cnt.website.startsWith('http') ? cnt.website : `https://${cnt.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1E3A8A] hover:underline font-semibold flex items-center gap-1 truncate max-w-[170px]"
                    >
                      <span>{cnt.website.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink size={10} />
                    </a>
                  </div>
                )}
                <div className="pt-1.5 space-y-1 text-[#1E293B]">
                  <div className="truncate">🚡 <span className="font-semibold text-[#0F172A]">{cnt.stcSystem}</span></div>
                  <div className="truncate">✉️ <span className="text-[#334155]">{cnt.email}</span></div>
                  <div className="truncate">📞 <span className="text-[#334155]">{cnt.phone}</span></div>
                </div>
              </div>

              {cnt.notes && (
                <div className="text-[11px] text-[#1E293B] italic p-3 rounded-2xl bg-[rgba(255,255,255,0.60)] line-clamp-2 border-none">
                  "{cnt.notes}"
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center gap-2 border-none">
              <button
                onClick={() => onEditContact(cnt)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-[rgba(37,99,235,0.16)] hover:bg-[rgba(37,99,235,0.26)] text-[#1E3A8A] rounded-2xl text-xs font-bold transition-all cursor-pointer group whitespace-nowrap border-none"
              >
                <Maximize2 size={13} className="shrink-0 transition-transform group-hover:scale-110" />
                <span className="whitespace-nowrap">Ver Ficha</span>
              </button>
              <button
                onClick={() => onCreateOppForContact(cnt)}
                title={`Crear nueva oportunidad para ${cnt.company || cnt.name}`}
                className="flex items-center justify-center gap-1 px-3 py-2 bg-[rgba(5,150,105,0.17)] hover:bg-[rgba(5,150,105,0.26)] text-[#065F46] rounded-2xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap border-none"
              >
                <Plus size={13} className="shrink-0" />
                <span className="whitespace-nowrap">+ Oportunidad</span>
              </button>
              <button
                onClick={() => onEditContact(cnt)}
                title="Editar Ficha"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-[#475569] hover:text-[#1E3A8A] hover:bg-[rgba(37,99,235,0.12)] transition-colors cursor-pointer border-none shrink-0"
              >
                <Pencil size={14} />
              </button>
              <button
                onClick={() => onDeleteContact(cnt)}
                title="Eliminar Contacto"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-[#475569] hover:text-[#991B1B] hover:bg-[rgba(220,38,38,0.14)] transition-colors cursor-pointer border-none shrink-0"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
