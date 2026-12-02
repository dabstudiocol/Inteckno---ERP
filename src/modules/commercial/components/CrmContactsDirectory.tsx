import React from 'react';
import { Building2, ExternalLink, Maximize2, Plus, Pencil, Trash2 } from 'lucide-react';
import { resolveCatalogLabel } from '../../../core/services/spanishSchemaV3';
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
  const sortedContacts = [...(contacts || [])].sort((a: any, b: any) =>
    String(a.id || '').startsWith('TER-') ? -1 : String(b.id || '').startsWith('TER-') ? 1 : 0
  );
  const uniqueContacts = Array.from(
    sortedContacts.reduce((acc, item: any) => {
      const nameKey = String(item.nombre || item.razonSocial || item.company || item.name || '').trim().toLowerCase();
      const emailKey = String(item.correo || item.contactoCorreo || item.email || '').trim().toLowerCase();
      const key = nameKey || emailKey || String(item.id || '').trim();
      const existing = acc.get(key) as any;
      if (!existing) {
        acc.set(key, item);
      } else {
        const merged: any = { ...existing };
        for (const [k, v] of Object.entries(item)) {
          if (v !== undefined && v !== null && v !== '' && (!merged[k] || merged[k] === '')) {
            merged[k] = v;
          }
        }
        acc.set(key, merged);
      }
      return acc;
    }, new Map<string, CRMContact>()).values()
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {uniqueContacts.map((cnt) => {
          const c = cnt as any;
          const titleLabel = c.nombre || c.razonSocial || c.company || c.name || c.correo || 'Cliente sin nombre';
          const subtitleLabel = c.contactoPrincipal || c.contactName || c.contactoCargo || c.role || 'Sin contacto principal';
          const companyLabel = c.razonSocial || c.nombre || c.company || 'Empresa sin nombre';
          const countryLabel = resolveCatalogLabel(c.pais || c.country || 'Colombia', 'Colombia');
          return (
          <div
            key={cnt.id}
            className="bg-[#262930] p-5 sm:p-6 rounded-3xl transition-all space-y-4 flex flex-col justify-between border-none"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-[#FFFFFF] text-sm truncate">{titleLabel}</h4>
                  <p className="text-xs text-[#93C5FD] font-semibold truncate">{subtitleLabel}</p>
                  <p className="text-xs text-[#A1A7B3] font-medium truncate flex items-center gap-1.5 mt-0.5">
                    <Building2 size={13} className="text-[#A1A7B3] shrink-0" />
                    <span>{c.contactoCargo || c.role || c.ciudad || 'Contacto Principal'}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#31353F] text-[#A1A7B3] border-none">
                    {countryLabel}
                  </span>
                  {cnt.dianBilling?.isLargeTaxpayer && (
                    <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-[rgba(217,130,43,0.24)] text-[#FBBF24] border-none">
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
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[rgba(25,103,158,0.28)] text-[#93C5FD] border-none"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}

              {/* Bloque de datos fiscales y de contacto oscuro #31353F */}
              <div className="text-[11px] text-[#E5E7EB] bg-[#31353F] p-3.5 rounded-2xl space-y-1.5 border-none">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#7C828E] font-medium">NIT / Tax ID:</span>
                  <span className="font-mono font-bold text-[#FFFFFF]">{c.nit || c.taxId || 'Sin NIT'}</span>
                </div>
                {cnt.dunsId && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#7C828E] font-medium">DUNS:</span>
                    <span className="font-mono font-bold text-[#FFFFFF]">{cnt.dunsId}</span>
                  </div>
                )}
                {cnt.website && (
                  <div className="flex items-center justify-between">
                    <span className="text-[#7C828E] font-medium">Sitio Web:</span>
                    <a
                      href={cnt.website.startsWith('http') ? cnt.website : `https://${cnt.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#93C5FD] hover:underline font-semibold flex items-center gap-1 truncate max-w-[170px]"
                    >
                      <span>{cnt.website.replace(/^https?:\/\//, '')}</span>
                      <ExternalLink size={10} />
                    </a>
                  </div>
                )}
                <div className="pt-1.5 space-y-1 text-[#E5E7EB]">
                  <div className="truncate">🚡 <span className="font-semibold text-[#FFFFFF]">{c.sistemaStc || c.tipoSistema || c.cableType || c.systemType || cnt.stcSystem || 'Sin sistema asignado'}</span></div>
                  <div className="truncate">✉️ <span className="text-[#E5E7EB]">{(cnt as any).correo || (cnt as any).contactoCorreo || cnt.email || 'Sin correo'}</span></div>
                  <div className="truncate">📞 <span className="text-[#E5E7EB]">{(cnt as any).telefono || (cnt as any).contactoTelefono || cnt.phone || 'Sin teléfono'}</span></div>
                </div>
              </div>

              {cnt.notes && (
                <div className="text-[11px] text-[#E5E7EB] italic p-3 rounded-2xl bg-[#31353F] line-clamp-2 border-none">
                  "{cnt.notes}"
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center gap-2 border-none">
              <button
                onClick={() => onEditContact(cnt)}
                className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-[rgba(25,103,158,0.28)] hover:bg-[rgba(25,103,158,0.40)] text-[#93C5FD] rounded-2xl text-xs font-bold transition-all cursor-pointer group whitespace-nowrap border-none"
              >
                <Maximize2 size={13} className="shrink-0 transition-transform group-hover:scale-110" />
                <span className="whitespace-nowrap">Ver Ficha</span>
              </button>
              <button
                onClick={() => onCreateOppForContact(cnt)}
                title={`Crear nueva oportunidad para ${cnt.company || cnt.name}`}
                className="flex items-center justify-center gap-1 px-3 py-2 bg-[rgba(16,185,129,0.24)] hover:bg-[rgba(16,185,129,0.35)] text-[#34D399] rounded-2xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap border-none"
              >
                <Plus size={13} className="shrink-0" />
                <span className="whitespace-nowrap">Oportunidad</span>
              </button>
              <button
                onClick={() => onEditContact(cnt)}
                title="Editar Ficha"
                className="w-8 h-8 rounded-xl flex items-center justify-center bg-[#31353F] hover:bg-[#3C414E] text-[#E5E7EB] transition-colors cursor-pointer border-none shrink-0"
              >
                <Pencil size={14} />
              </button>
              <button
                onClick={() => onDeleteContact(cnt)}
                title="Eliminar Contacto"
                className="w-8 h-8 rounded-xl flex items-center justify-center bg-[#31353F] hover:bg-[rgba(239,68,68,0.22)] text-[#F87171] transition-colors cursor-pointer border-none shrink-0"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
};
