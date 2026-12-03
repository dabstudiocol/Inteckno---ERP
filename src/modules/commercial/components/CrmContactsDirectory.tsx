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

const firstNonEmpty = (...vals: any[]): string =>
  vals.find((v) => typeof v === 'string' && v.trim().length > 0)?.trim() || '';

const getTipoBadgeLabel = (tipo?: string): string => {
  switch (tipo) {
    case 'persona':
      return 'Persona';
    case 'proveedor':
      return 'Proveedor';
    case 'ambos':
      return 'Cliente y Proveedor';
    case 'aliado':
      return 'Aliado';
    default:
      return 'Cliente';
  }
};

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
          const isPersona = c.tipo === 'persona';
          const titleLabel = isPersona
            ? firstNonEmpty(c.contactoPrincipal, c.name, c.nombre, c.correo, 'Persona sin nombre')
            : firstNonEmpty(c.nombre, c.razonSocial, c.company, c.contactoPrincipal, c.name, c.correo, 'Cliente sin nombre');
          const linkedCompany = firstNonEmpty(c.empresaVinculadaNombre, c.nombre, c.razonSocial, c.company);
          const primaryContact = firstNonEmpty(c.contactoPrincipal, c.name);
          const subtitleLabel = isPersona
            ? linkedCompany && linkedCompany.toLowerCase() !== titleLabel.toLowerCase()
              ? `Empresa: ${linkedCompany}`
              : 'Persona Natural / Independiente'
            : primaryContact && primaryContact.toLowerCase() !== titleLabel.toLowerCase()
              ? `Contacto: ${primaryContact}`
              : 'Sin contacto principal';
          const rawCargo = firstNonEmpty(c.contactoCargo, c.role);
          const roleLabel = rawCargo ? `Cargo: ${rawCargo}` : 'Sin cargo especificado';
          const countryLabel = resolveCatalogLabel(c.pais || c.country || 'Colombia', 'Colombia');
          const tipoBadgeLabel = getTipoBadgeLabel(c.tipo);
          return (
          <div
            key={cnt.id}
            className="bg-[#262930] p-5 sm:p-6 rounded-3xl transition-all space-y-4 flex flex-col justify-between h-full border-none"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-white text-base truncate">{titleLabel}</h4>
                  <p className="text-xs text-sky-400 font-semibold truncate">{subtitleLabel}</p>
                  <p className="text-xs text-neutral-400 font-medium truncate flex items-center gap-1.5 mt-0.5">
                    <Building2 size={13} className="text-neutral-400 shrink-0" />
                    <span>{roleLabel}</span>
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#262B38] text-neutral-300 border-none">
                    {countryLabel}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border-none ${
                      isPersona ? 'bg-orange-500/15 text-orange-300' : 'bg-sky-500/15 text-sky-300'
                    }`}
                  >
                    {tipoBadgeLabel}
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
              <div className="bg-[#31353F] p-3.5 rounded-2xl border-none">
                <div className="grid grid-cols-[92px_1fr] items-center gap-x-2 gap-y-2.5">
                  <span className="text-neutral-400 text-xs font-medium">NIT / Tax ID:</span>
                  <span className="text-white font-semibold text-sm truncate">{c.nit || c.taxId || 'Sin NIT'}</span>

                  <span className="text-neutral-400 text-xs font-medium">STC:</span>
                  <span className="text-white font-semibold text-sm truncate">{c.sistemaStc || c.stcSystem || c.tipoSistema || c.cableType || c.systemType || cnt.stcSystem || 'Sin sistema asignado'}</span>

                  <span className="text-neutral-400 text-xs font-medium">Correo:</span>
                  <span className="text-neutral-200 text-sm truncate">{c.correo || c.contactoCorreo || cnt.email || 'Sin correo'}</span>

                  <span className="text-neutral-400 text-xs font-medium">Teléfono:</span>
                  <span className="text-neutral-200 text-sm truncate">{c.telefono || c.contactoTelefono || cnt.phone || 'Sin teléfono'}</span>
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
