import React, { useState } from 'react';
import { Info, Users, Phone, MessageSquare, Mail, Trash2 } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { CRMContact, Opportunity, OpportunityStakeholder } from '../../../types';
import { openOutlookWebCompose } from '../../../core/services/m365Sync';

interface OppBuyingCenterTabProps {
  editingOpp: Opportunity;
  setEditingOpp: React.Dispatch<React.SetStateAction<Opportunity | null>>;
  contacts: CRMContact[];
  currentUserName: string;
  currentUserRoleLabel?: string;
  onQuickCall: (opp: Opportunity) => void;
  notify?: (type: 'success' | 'info' | 'warning' | 'urgent', title: string, message: string) => void;
}

export const OppBuyingCenterTab: React.FC<OppBuyingCenterTabProps> = ({
  editingOpp,
  setEditingOpp,
  contacts,
  currentUserName,
  currentUserRoleLabel,
  onQuickCall,
  notify,
}) => {
  const [selectedContactIdForStakeholder, setSelectedContactIdForStakeholder] = useState('');
  const [stakeholderRole, setStakeholderRole] = useState('Decisor');
  const [stakeholderNotes, setStakeholderNotes] = useState('');

  const shList = editingOpp.stakeholders || [];
  const hasDecisor = shList.some(
    (s) => s.role.toLowerCase().includes('decisor') || s.role.toLowerCase().includes('gerente')
  );
  const hasTecnico = shList.some(
    (s) =>
      s.role.toLowerCase().includes('téc') ||
      s.role.toLowerCase().includes('tec') ||
      s.role.toLowerCase().includes('ingenier') ||
      s.role.toLowerCase().includes('mantenimiento')
  );
  const hasComprador = shList.some(
    (s) =>
      s.role.toLowerCase().includes('compra') ||
      s.role.toLowerCase().includes('licita') ||
      s.role.toLowerCase().includes('adquisic') ||
      s.role.toLowerCase().includes('intervent')
  );

  const health =
    hasDecisor && hasTecnico && hasComprador
      ? {
          label: 'Cobertura Completa del Comité del Cliente',
          desc: `Tienes identificados al Decisor Económico, al Evaluador Técnico y al área de Compras de ${editingOpp.clientName}. Tu propuesta tiene la máxima probabilidad de blindar la adjudicación.`,
          color: 'bg-emerald-50 border-emerald-200 text-emerald-900',
          badge: 'bg-emerald-100 text-emerald-800',
        }
      : hasDecisor || (hasTecnico && hasComprador)
      ? {
          label: 'Cobertura Parcial del Comité del Cliente',
          desc: `Falta mapear al menos un rol clave en ${editingOpp.clientName} (Decisor Económico o Compras). Existe riesgo de que la propuesta técnica se estanque sin patrocinador financiero.`,
          color: 'bg-amber-50 border-amber-200 text-amber-900',
          badge: 'bg-amber-100 text-amber-800',
        }
      : {
          label: 'Riesgo Comercial Alto: Sin Tomadores de Decisión del Cliente',
          desc: `No has vinculado interlocutores clave de ${editingOpp.clientName}. En proyectos STC, las propuestas sin relacionamiento directo con los tomadores de decisión tienen una tasa de pérdida superior al 80%.`,
          color: 'bg-rose-50 border-rose-200 text-rose-900',
          badge: 'bg-rose-100 text-rose-800',
        };

  const clientFilter = (editingOpp.clientName || '').toLowerCase().trim();
  const clientContacts = (contacts || []).filter((c) => {
    const companyName = (c.company ?? c.name ?? '').toLowerCase();
    return Boolean(clientFilter && companyName && (companyName.includes(clientFilter) || clientFilter.includes(companyName)));
  });
  const otherContacts = contacts.filter((c) => !clientContacts.includes(c));

  return (
    <div className="space-y-4">
      <div className="p-4 bg-sky-50 border border-sky-200 rounded-2xl space-y-2.5">
        <div className="flex items-center gap-2 text-[#00668F] font-bold text-xs uppercase tracking-wide">
          <Info size={16} className="shrink-0" />
          <span>¿Por qué este mapa vincula contactos de tu CLIENTE ({editingOpp.clientName}) y NO gente de Inteckno?</span>
        </div>
        <p className="text-xs text-sky-950 leading-relaxed">
          En contratos de ingeniería y mantenimiento de teleféricos (Metro de Medellín, Mi Teleférico La Paz, TransMiCable, Doppelmayr, Leitner), <strong>la decisión de compra NUNCA depende de una sola persona</strong>. Inteckno no le vende a un logotipo o edificio: le vende a un <strong>Comité de Decisión (Buying Center)</strong> dentro de la organización del cliente.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px]">
          <div className="p-2.5 rounded-xl bg-white border border-sky-100 shadow-2xs">
            <strong className="text-gray-900 block font-bold">👑 Decisor Económico</strong>
            <span className="text-gray-600">Gerente General o Director Financiero del cliente. Autoriza la partida presupuestal y estampa la firma del contrato.</span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-sky-100 shadow-2xs">
            <strong className="text-gray-900 block font-bold">⚙️ Evaluador Técnico</strong>
            <span className="text-gray-600">Jefe de Mantenimiento STC del cliente. Revisa cumplimiento de norma EN 12927, certificados MRT y calibración.</span>
          </div>
          <div className="p-2.5 rounded-xl bg-white border border-sky-100 shadow-2xs">
            <strong className="text-gray-900 block font-bold">💼 Compras & Licitaciones</strong>
            <span className="text-gray-600">Director de Adquisiciones del cliente. Negocia Incoterms DDP, pólizas de seguro, garantías y términos de pago.</span>
          </div>
        </div>
      </div>

      <div className={`p-4 rounded-2xl border ${health.color} space-y-2`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold ${health.badge}`}>
              {health.label}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className={hasDecisor ? 'text-emerald-700' : 'text-gray-400'}>
              👑 Decisor {hasDecisor ? '✓' : '✗'}
            </span>
            <span>•</span>
            <span className={hasTecnico ? 'text-emerald-700' : 'text-gray-400'}>
              ⚙️ Evaluador Técnico {hasTecnico ? '✓' : '✗'}
            </span>
            <span>•</span>
            <span className={hasComprador ? 'text-emerald-700' : 'text-gray-400'}>
              💼 Compras / Interventoría {hasComprador ? '✓' : '✗'}
            </span>
          </div>
        </div>
        <p className="text-xs leading-relaxed">{health.desc}</p>
      </div>

      <div className="p-4 rounded-2xl bg-white border border-gray-200 space-y-3 shadow-2xs">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wide">
            Vincular Contacto del Cliente ({editingOpp.clientName})
          </h4>
          <span className="text-[10px] text-gray-400 font-medium">Directorio de Contactos</span>
        </div>
        <p className="text-xs text-gray-600">
          Selecciona un contacto perteneciente a la empresa cliente y asígnale su rol de influencia en el proceso de compra.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
              Contacto del Directorio (Prioridad: {editingOpp.clientName})
            </label>
            <CreatableSelect
              value={
                contacts.find((c) => c.id === selectedContactIdForStakeholder)
                  ? `${contacts.find((c) => c.id === selectedContactIdForStakeholder)!.name} - ${contacts.find((c) => c.id === selectedContactIdForStakeholder)!.role} (${contacts.find((c) => c.id === selectedContactIdForStakeholder)!.company})`
                  : ''
              }
              onChange={(val) => {
                const found = contacts.find(
                  (c) =>
                    `${c.name} - ${c.role} (${c.company})` === val ||
                    `${c.name} - ${c.company} (${c.role})` === val ||
                    c.id === val
                );
                setSelectedContactIdForStakeholder(found ? found.id : '');
              }}
              options={[
                ...clientContacts.map((cnt: any) => {
                  const nombrePersona = String(cnt.contactoPrincipal || cnt.nombre || cnt.name || cnt.razonSocial || cnt.company || 'Contacto sin nombre').trim();
                  const cargoPersona = String(cnt.contactoCargo || cnt.cargo || cnt.role || 'Contacto Comercial').trim();
                  const nombreEmpresa = String(cnt.razonSocial || cnt.nombre || cnt.company || 'Empresa sin nombre').trim();
                  return {
                    id: cnt.id,
                    name: `${nombrePersona} — ${cargoPersona} (${nombreEmpresa})`,
                    code: 'Cliente',
                  };
                }),
                ...otherContacts.map((cnt: any) => {
                  const nombrePersona = String(cnt.contactoPrincipal || cnt.nombre || cnt.name || cnt.razonSocial || cnt.company || 'Contacto sin nombre').trim();
                  const cargoPersona = String(cnt.contactoCargo || cnt.cargo || cnt.role || 'Contacto Comercial').trim();
                  const nombreEmpresa = String(cnt.razonSocial || cnt.nombre || cnt.company || 'Empresa sin nombre').trim();
                  return {
                    id: cnt.id,
                    name: `${nombrePersona} — ${cargoPersona} (${nombreEmpresa})`,
                    code: 'Otro',
                  };
                }),
              ]}
              placeholder="Seleccionar contacto del cliente..."
              allowCustomText={false}
              isClearable={true}
              inputClassName="w-full text-xs p-2 rounded-xl border border-gray-300 bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-gray-600 mb-1">
              Rol en el Comité del Cliente
            </label>
            <CreatableSelect
              value={stakeholderRole}
              onChange={(val) => setStakeholderRole(val || '👑 Decisor Económico (Gerente / Finanzas)')}
              options={[
                '👑 Decisor Económico (Gerente / Finanzas)',
                '⚙️ Evaluador Técnico (Jefe STC / Mantenimiento)',
                '💼 Comprador (Licitaciones / Adquisiciones)',
                '🌟 Campeón Interno (Aliado que apoya a Inteckno)',
                '🔍 Interventor / Auditor Externo',
                '🚠 Operaciones de Campo (Jefe de Estación)',
                '⚠️ Detractor / Reticente (Preferencia por OEM)',
              ]}
              placeholder="Rol en el comité..."
              allowCustomText={true}
              inputClassName="w-full text-xs p-2 rounded-xl border border-gray-300 bg-white"
            />
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                const cnt = contacts.find((c) => c.id === selectedContactIdForStakeholder);
                if (!cnt) {
                  notify?.('warning', 'Selecciona un Contacto', 'Elige un contacto del cliente para vincular.');
                  return;
                }
                const newStakeholder: OpportunityStakeholder = {
                  contactId: cnt.id,
                  name: cnt.name,
                  role: stakeholderRole,
                  email: cnt.email,
                  phone: cnt.phone,
                  notes:
                    stakeholderNotes ||
                    `Contacto de ${cnt.company} (${cnt.role}) vinculado al comité de compra como ${stakeholderRole}`,
                };
                const updatedStakeholders = [...(editingOpp.stakeholders || []), newStakeholder];
                setEditingOpp({ ...editingOpp, stakeholders: updatedStakeholders });
                setSelectedContactIdForStakeholder('');
                setStakeholderNotes('');
                notify?.('success', 'Contacto Vinculado al Comité', `${cnt.name} registrado como ${stakeholderRole}.`);
              }}
              className="w-full px-4 py-2 bg-[#00668F] hover:bg-[#005273] text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-2xs"
            >
              Vincular al Comité
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-[11px] font-bold text-gray-500 uppercase tracking-wider block">
          Miembros del Comité del Cliente Vinculados ({editingOpp.stakeholders?.length || 0})
        </span>

        {(!editingOpp.stakeholders || editingOpp.stakeholders.length === 0) && (
          <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-gray-200">
            <Users size={24} className="mx-auto text-gray-400 mb-2" />
            <p className="text-xs font-bold text-gray-700">Sin comité de decisión mapeado para {editingOpp.clientName}</p>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Vincula al menos al Gerente/Decisor Económico y al Ingeniero de Mantenimiento de cables para asegurar el cierre de la oportunidad.
            </p>
          </div>
        )}

        {editingOpp.stakeholders &&
          editingOpp.stakeholders.map((sh, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-2xl bg-white border border-gray-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-[#00668F] aspect-square shrink-0">
                  {sh.name.charAt(0)}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-gray-900">{sh.name}</span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#00668F]/10 text-[#00668F]">
                      {sh.role}
                    </span>
                  </div>
                  <p className="text-gray-500 text-[11px] mt-0.5">
                    {sh.email || 'Sin correo registrado'} • {sh.phone || 'Sin teléfono'}
                  </p>
                  {sh.notes && <p className="text-[10px] text-gray-600 mt-0.5 italic">{sh.notes}</p>}
                </div>
              </div>

              <div className="flex items-center gap-1.5 self-end sm:self-center">
                {sh.phone && (
                  <button
                    type="button"
                    onClick={() => onQuickCall(editingOpp)}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-[#00668F] hover:text-white text-gray-700 transition-colors cursor-pointer"
                    title="Registrar llamada comercial"
                  >
                    <Phone size={13} />
                  </button>
                )}

                {sh.phone && (
                  <button
                    type="button"
                    onClick={() => {
                      const clean = sh.phone!.replace(/\D/g, '');
                      window.open(
                        `https://wa.me/${clean}?text=${encodeURIComponent(
                          `Hola ${sh.name}, le saludo cordialmente desde INTECKNO S.A.S. en relación al proyecto ${editingOpp.code} - ${editingOpp.title}.`
                        )}`,
                        '_blank'
                      );
                    }}
                    className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-700 transition-colors cursor-pointer"
                    title="Enviar mensaje por WhatsApp Web"
                  >
                    <MessageSquare size={13} />
                  </button>
                )}

                {sh.email && (
                  <button
                    type="button"
                    onClick={() =>
                      openOutlookWebCompose(
                        sh.email!,
                        `[${editingOpp.code}] ${editingOpp.title} - Inteckno S.A.S.`,
                        `Estimado(a) ${sh.name},\n\nLe contactamos cordialmente desde Inteckno S.A.S. para presentar avances y coordinar la propuesta técnica y económica referente a ${editingOpp.title}.\n\nQuedamos a su entera disposición para cualquier aclaración o mesa técnica de trabajo.\n\nCordialmente,\n${currentUserName}\n${currentUserRoleLabel || 'Ingeniería Comercial STC'}\nINTECKNO S.A.S.`
                      )
                    }
                    className="p-2 rounded-xl bg-sky-50 hover:bg-sky-600 hover:text-white text-sky-700 transition-colors cursor-pointer"
                    title="Redactar correo en Outlook Web"
                  >
                    <Mail size={13} />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const updated = editingOpp.stakeholders?.filter((_, i) => i !== idx);
                    setEditingOpp({ ...editingOpp, stakeholders: updated });
                  }}
                  className="p-2 rounded-xl text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  title="Desvincular del Comité"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))}
      </div>

      <div className="p-4 bg-slate-50 border border-gray-200 rounded-2xl space-y-2 text-xs text-gray-600">
        <span className="font-bold text-gray-800 uppercase text-[10px] tracking-wide block">
          Metodología B2B: Gestión del Buying Center en Teleféricos
        </span>
        <p className="leading-relaxed text-[11px]">
          Para asegurar la adjudicación en licitaciones o contratos privados STC, el equipo de ventas de Inteckno debe alinear la propuesta con los dolores específicos de cada miembro del cliente:
        </p>
        <ul className="list-disc pl-5 space-y-1 text-[11px]">
          <li>Al <strong>Evaluador Técnico</strong> se le entregan los informes de calibración de los equipos magneto-inductivos (MRT) y la calificación EN 12927 de los empalmadores.</li>
          <li>Al <strong>Comprador</strong> se le garantiza el Incoterm DDP en sitio de estación y pólizas de cumplimiento expedidas por aseguradoras de primer nivel.</li>
          <li>Al <strong>Decisor Económico</strong> se le presenta el análisis de retorno de inversión, prevención de paradas no programadas y disponibilidad operativa del teleférico.</li>
        </ul>
      </div>
    </div>
  );
};
