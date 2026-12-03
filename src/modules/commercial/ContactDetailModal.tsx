import React, { useState } from 'react';
import {
  ArrowLeft,
  User,
  Tag,
  Globe,
  FileText,
  CreditCard,
  Plus,
  ExternalLink,
  Landmark,
  Users,
  Save,
  Briefcase,
  Sparkles,
  Loader2,
  Settings,
} from 'lucide-react';
import { useErp } from '../../core/storage/erpStore';
import { useModuleCatalog } from '../../core/services/moduleConfigService';
import { resolveCatalogLabel } from '../../core/services/spanishSchemaV3';
import { CreatableSelect } from '../../components/common/CreatableSelect';
import { EntityCommentsPanel } from '../../components/common/EntityCommentsPanel';
import { CRMContact, User as ErpUser } from '../../types';
import { enrichContactWithAI } from '../../core/services/lucianaService';
import { ContactRelatedTab } from './components/ContactRelatedTab';
import { ContactSalesPurchasesTab } from './components/ContactSalesPurchasesTab';
import { ContactBillingBankTab } from './components/ContactBillingBankTab';
import { ContactNotesTab } from './components/ContactNotesTab';
import { ContactDianTab } from './components/ContactDianTab';

interface ContactDetailModalProps {
  contact: CRMContact;
  allContacts?: CRMContact[];
  erpUsers?: ErpUser[];
  onClose: () => void;
  onSave: (updatedContact: CRMContact) => void;
}

const TAG_COLOR_PALETTES = [
  'bg-sky-100 text-sky-800',
  'bg-emerald-100 text-emerald-800',
  'bg-amber-100 text-amber-800',
  'bg-purple-100 text-purple-800',
  'bg-rose-100 text-rose-800',
  'bg-indigo-100 text-indigo-800',
];

export const ContactDetailModal: React.FC<ContactDetailModalProps> = ({
  contact,
  allContacts = [],
  erpUsers = [],
  onClose,
  onSave,
}) => {
  const { navigateWithContext, opportunities } = useErp();
  const catalogCountries = useModuleCatalog('crm', 'countries');

  const [activeTab, setActiveTab] = useState<
    'contactos' | 'ventas_compras' | 'facturacion' | 'notas' | 'dian'
  >('contactos');

  const buildHydratedForm = (c: any): CRMContact => ({
    ...c,
    name: c.contactoPrincipal || c.name || '',
    company: c.nombre || c.razonSocial || c.company || '',
    role: c.contactoCargo || c.role || '',
    stcSystem: c.sistemaStc || c.stcSystem || c.tipoSistema || c.cableType || '',
    email: c.correo || c.contactoCorreo || c.email || '',
    phone: c.telefono || c.contactoTelefono || c.phone || '',
    country: c.pais || c.country || 'Colombia',
    notes: c.notasInternas || c.notes || '',
    tags: c.etiquetas || c.tags || [],
    nit: c.nit || c.taxId || '',
    dunsId: c.duns || c.dunsId || '',
    website: c.sitioWeb || c.website || '',
    contactos: c.contactos ?? c.relatedContacts ?? [],
    relatedContacts: c.contactos ?? c.relatedContacts ?? [],
    linkedContactIds: c.aliadosVinculados || c.linkedContactIds || [],
    salesPurchases: {
      assignedSalespersonId: c.vendedorAsignadoId || c.salesPurchases?.assignedSalespersonId || erpUsers?.[0]?.id || '',
      assignedSalespersonName: c.vendedorAsignadoNombre || c.salesPurchases?.assignedSalespersonName || erpUsers?.[0]?.name || '',
      priceListCurrency: c.monedaListaPrecios || c.salesPurchases?.priceListCurrency || 'USD ($ - Dólar Estadounidense)',
      paymentTermsSales: c.condicionesPago || c.salesPurchases?.paymentTermsSales || '30 días',
      paymentMethodSales: c.metodoPagoVentas || c.salesPurchases?.paymentMethodSales || 'Transferencia Bancaria Electrónica',
      incoterm: c.incoterm || c.salesPurchases?.incoterm || 'DDP',
      incotermLocation: c.ubicacionIncoterm || c.salesPurchases?.incotermLocation || '',
      paymentTermsPurchases: c.condicionesPagoCompras || c.salesPurchases?.paymentTermsPurchases || '30 días fecha factura (30 F/F)',
      paymentMethodPurchases: c.metodoPagoCompras || c.salesPurchases?.paymentMethodPurchases || 'Transferencia Bancaria Electrónica',
      fiscalPosition: c.posicionFiscal || c.salesPurchases?.fiscalPosition || 'Régimen Ordinario / Común',
      internalReference: c.referenciaInterna || c.salesPurchases?.internalReference || `REF-${c.id}`,
      industry: c.industria || c.salesPurchases?.industry || 'Transporte por Cable / STC',
    },
    billing: {
      bankAccounts: c.cuentasBancarias || c.billing?.bankAccounts || c.bankAccounts || [],
      qrCodePaymentUrl: c.qrPagoUrl || c.billing?.qrCodePaymentUrl || c.paymentQrUrl || '',
      routingId: c.swiftRoutingId || c.billing?.routingId || '',
    },
    internalNotes: c.notasInternas || c.internalNotes || c.notes || '',
    dianBilling: {
      responsibilities: Array.isArray(c.obligacionesDian) && c.obligacionesDian.length > 0
        ? c.obligacionesDian
        : (c.dianBilling?.responsibilities || ['O-13']),
      fiscalRegime: c.regimenFiscal || c.dianBilling?.fiscalRegime || 'IVA',
      isLargeTaxpayer: Boolean(c.granContribuyente ?? c.dianBilling?.isLargeTaxpayer),
      commercialName: c.nombreComercialDian || c.dianBilling?.commercialName || c.nombre || c.company || '',
    },
  });

  const [formData, setFormData] = useState<CRMContact>(() => buildHydratedForm(contact));

  React.useEffect(() => {
    setFormData(buildHydratedForm(contact));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contact.id]);

  const [newTagInput, setNewTagInput] = useState('');
  const [isEnriching, setIsEnriching] = useState(false);
  const [enrichNotification, setEnrichNotification] = useState<string | null>(null);

  const handleAddTag = (tagToAdd?: string) => {
    const tag = (tagToAdd || newTagInput).trim();
    if (!tag) return;
    if (!formData.tags?.includes(tag)) {
      setFormData((prev) => ({
        ...prev,
        tags: [...(prev.tags || []), tag],
      }));
    }
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData((prev) => ({
      ...prev,
      tags: prev.tags?.filter((t) => t !== tagToRemove) || [],
    }));
  };

  const handleEnrichWithLuciana = async () => {
    setIsEnriching(true);
    try {
      const suggestions = await enrichContactWithAI(formData);
      setFormData((prev) => ({
        ...prev,
        stcSystem: prev.stcSystem || suggestions.stcSystem || '',
        country: prev.country || suggestions.country || 'Colombia',
        tags: suggestions.tags || prev.tags,
        notes: suggestions.notes || prev.notes,
        salesPurchases: {
          ...prev.salesPurchases,
          fiscalPosition: suggestions.salesPurchases?.fiscalPosition || prev.salesPurchases?.fiscalPosition,
          paymentTermsSales: suggestions.salesPurchases?.paymentTermsSales || prev.salesPurchases?.paymentTermsSales,
          priceListCurrency: suggestions.salesPurchases?.priceListCurrency || prev.salesPurchases?.priceListCurrency,
          incoterm: suggestions.salesPurchases?.incoterm || prev.salesPurchases?.incoterm,
        },
      }));
      setEnrichNotification('¡Ficha enriquecida exitosamente con LUC-IA-NA!');
      setTimeout(() => setEnrichNotification(null), 4000);
    } catch (err) {
      console.error('Error enriqueciendo contacto:', err);
    } finally {
      setIsEnriching(false);
    }
  };

  const handleSave = () => {
    const f = formData as any;
    const isPersona = f.tipo === 'persona';
    onSave({
      ...f,
      empresaVinculadaId: isPersona ? (f.empresaVinculadaId || '') : '',
      empresaVinculadaNombre: isPersona ? (f.empresaVinculadaNombre || '') : '',
      nombre: f.company || '',
      razonSocial: f.company || '',
      company: f.company || '',
      contactoPrincipal: f.name || '',
      name: f.name || '',
      contactoCargo: f.role || '',
      role: f.role || '',
      sistemaStc: f.stcSystem || '',
      stcSystem: f.stcSystem || '',
      tipoSistema: f.stcSystem || '',
      correo: f.email || '',
      email: f.email || '',
      telefono: f.phone || '',
      phone: f.phone || '',
      pais: f.country || 'Colombia',
      country: f.country || 'Colombia',
      nit: f.nit || '',
      taxId: f.nit || '',
      duns: f.dunsId || '',
      sitioWeb: f.website || '',
      website: f.website || '',
      etiquetas: f.tags || [],
      tags: f.tags || [],
      contactos: f.contactos ?? f.relatedContacts ?? [],
      relatedContacts: f.contactos ?? f.relatedContacts ?? [],
      vendedorAsignadoId: f.vendedorAsignadoId || f.salesPurchases?.assignedSalespersonId || '',
      vendedorAsignadoNombre: f.vendedorAsignadoNombre || f.salesPurchases?.assignedSalespersonName || '',
      monedaListaPrecios: f.salesPurchases?.priceListCurrency || f.salesPurchases?.priceList || 'USD ($ - Dólar Estadounidense)',
      condicionesPago: resolveCatalogLabel(f.salesPurchases?.paymentTermsSales || f.salesPurchases?.paymentTerms || '30 días', '30 días'),
      metodoPagoVentas: resolveCatalogLabel(f.salesPurchases?.paymentMethodSales || f.salesPurchases?.paymentMethod || 'Transferencia Bancaria'),
      incoterm: f.salesPurchases?.incoterm || 'DDP - Entregado Derechos Pagados',
      ubicacionIncoterm: f.salesPurchases?.incotermLocation || '',
      condicionesPagoCompras: resolveCatalogLabel(f.salesPurchases?.paymentTermsPurchases || f.salesPurchases?.purchasePaymentTerms || '30 días'),
      metodoPagoCompras: resolveCatalogLabel(f.salesPurchases?.paymentMethodPurchases || f.salesPurchases?.purchasePaymentMethod || 'Transferencia Bancaria'),
      posicionFiscal: f.salesPurchases?.fiscalPosition || 'Régimen Ordinario / Común',
      referenciaInterna: f.salesPurchases?.internalReference || `REF-${f.id}`,
      industria: f.salesPurchases?.industry || 'Transporte por Cable / STC',
      cuentasBancarias: f.billing?.bankAccounts || f.bankAccounts || [],
      bankAccounts: f.billing?.bankAccounts || f.bankAccounts || [],
      qrPagoUrl: f.billing?.qrCodePaymentUrl || f.paymentQrUrl || '',
      swiftRoutingId: f.billing?.routingId || f.swiftRoutingId || '',
      aliadosVinculados: f.linkedContactIds || [],
      notasInternas: f.internalNotes || '',
      nombreComercialDian: f.dianBilling?.commercialName || f.company || '',
      regimenFiscal: f.dianBilling?.fiscalRegime || 'IVA',
      granContribuyente: Boolean(f.dianBilling?.isLargeTaxpayer),
      obligacionesDian: f.dianBilling?.responsibilities || [],
    } as any);
    onClose();
  };

  return (
    <div className="bg-[#161920] text-neutral-100 rounded-2xl flex flex-col min-h-[600px] overflow-hidden">
      <div className="bg-[#161922] text-white px-6 py-5 shrink-0 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#252B3B] hover:bg-[#2F364A] text-neutral-100 text-xs font-bold transition-colors cursor-pointer"
            title="Volver al Directorio"
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Volver</span>
          </button>
          <div className="w-10 h-10 rounded-xl bg-[#0284C7]/20 flex items-center justify-center text-[#38BDF8] shrink-0">
            <User size={20} />
          </div>
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#38BDF8] block">
              Ficha de Tercero • {formData.id}
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-white truncate">
              {(formData as any).tipo === 'persona'
                ? (formData.name || formData.company || 'Nuevo Contacto')
                : (formData.company || formData.name || 'Nuevo Contacto')}
            </h2>
            <span className="text-xs text-sky-100 block truncate">
              {(formData as any).tipo === 'persona'
                ? (((formData as any).empresaVinculadaNombre || formData.company) &&
                  ((formData as any).empresaVinculadaNombre || formData.company).toLowerCase() !==
                    (formData.name || '').toLowerCase()
                    ? ((formData as any).empresaVinculadaNombre || formData.company)
                    : 'Persona Natural / Independiente')
                : (formData.name && formData.name.toLowerCase() !== (formData.company || '').toLowerCase()
                    ? formData.name
                    : 'Sin contacto principal')}{' '}
              {formData.role ? `• ${formData.role}` : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigateWithContext('crm', 'create_opportunity', {
                clientId: formData.id,
                clientName: formData.company || formData.name,
                contactPerson: formData.name,
                contactEmail: formData.email,
                contactPhone: formData.phone,
                country: formData.country,
                cableType: formData.stcSystem,
              });
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 text-xs font-bold transition-colors cursor-pointer"
            title="Crear nueva oportunidad comercial para este cliente"
          >
            <Plus size={14} />
            <span className="hidden sm:inline">Nueva Oportunidad</span>
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('inteckno:open-module-config', { detail: { moduleId: 'crm' } }))}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
            title="Personalizar catálogos y opciones comerciales (Países, Monedas, Términos de Pago)"
          >
            <Settings size={14} />
            <span className="hidden sm:inline">Configurar Opciones</span>
          </button>
          <button
            type="button"
            onClick={handleEnrichWithLuciana}
            disabled={isEnriching}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition-transform active:scale-95 cursor-pointer disabled:opacity-60"
            title="Enriquecer ficha técnica y comercial con LUC-IA-NA"
          >
            {isEnriching ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            <span className="hidden md:inline">Enriquecer con IA</span>
          </button>
          <button
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-white/90 hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-transform active:scale-95 cursor-pointer"
          >
            <Save size={15} />
            <span>Guardar Ficha</span>
          </button>
        </div>
      </div>

      {enrichNotification && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 flex items-center gap-2 text-emerald-800 text-xs font-semibold animate-fadeIn">
          <Sparkles size={15} className="text-emerald-600" />
          <span>{enrichNotification}</span>
        </div>
      )}

      <div className="bg-slate-50 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-700">
            Información Principal de la Entidad y Contacto
          </h3>
          <span className="text-[11px] text-gray-500 font-mono">
            ID: {formData.id}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Empresa / Operador STC <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.company}
              onChange={(e) => setFormData({ ...formData, company: e.target.value })}
              placeholder="Ej: Metro de Medellín Ltda."
              className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] text-gray-900 font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Nombre de Contacto Principal <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ej: Ing. Carlos Mendoza"
              className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] text-gray-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Cargo / Puesto
            </label>
            <input
              type="text"
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              placeholder="Ej: Gerente de Mantenimiento Cables"
              className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] text-gray-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Sistema STC / Teleférico
            </label>
            <input
              type="text"
              value={formData.stcSystem}
              onChange={(e) => setFormData({ ...formData, stcSystem: e.target.value })}
              placeholder="Ej: Metrocable Líneas K, J, L, H, M, P"
              className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] text-gray-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Email Corporativo
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="cmendoza@metrodemedellin.gov.co"
              className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] text-gray-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              Teléfono / Celular
            </label>
            <input
              type="text"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+57 310 456 7890"
              className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] text-gray-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              País
            </label>
            <CreatableSelect
              value={formData.country || ''}
              onChange={(val) => setFormData({ ...formData, country: val })}
              options={catalogCountries.map((c) => ({ id: c.id, name: c.name, code: c.code }))}
              placeholder="Seleccionar o escribir país..."
              moduleId="crm"
              catalogKey="countries"
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-neutral-200 mb-1">
              Tipo de Tercero
            </label>
            <CreatableSelect
              value={(formData as any).tipo || 'cliente'}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  tipo: val,
                  ...(val !== 'persona' ? { empresaVinculadaId: '', empresaVinculadaNombre: '' } : {}),
                } as any)
              }
              options={[
                { id: 'cliente', name: 'Cliente' },
                { id: 'proveedor', name: 'Proveedor' },
                { id: 'ambos', name: 'Cliente y Proveedor' },
                { id: 'aliado', name: 'Aliado / Contratista' },
                { id: 'persona', name: 'Persona' },
              ]}
              placeholder="Tipo de tercero..."
              allowCustomText={false}
              inputClassName="bg-[#323846]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-200 mb-1">
              Ciudad
            </label>
            <input
              type="text"
              value={(formData as any).ciudad || ''}
              onChange={(e) => setFormData({ ...formData, ciudad: e.target.value } as any)}
              placeholder="Ej: Medellín / Envigado"
              className="w-full text-xs p-2.5 h-11 rounded-xl bg-[#323846] text-white placeholder-neutral-400 focus:bg-[#3A4152] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-200 mb-1">
              Dirección Física
            </label>
            <input
              type="text"
              value={(formData as any).direccion || ''}
              onChange={(e) => setFormData({ ...formData, direccion: e.target.value } as any)}
              placeholder="Ej: Calle 44 # 46-001"
              className="w-full text-xs p-2.5 h-11 rounded-xl bg-[#323846] text-white placeholder-neutral-400 focus:bg-[#3A4152] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-200 mb-1">
              Criticidad Operativa
            </label>
            <CreatableSelect
              value={(formData as any).criticidad || 'media'}
              onChange={(val) => setFormData({ ...formData, criticidad: val } as any)}
              options={[
                { id: 'alta', name: 'Alta' },
                { id: 'media', name: 'Media' },
                { id: 'baja', name: 'Baja' },
              ]}
              placeholder="Criticidad..."
              allowCustomText={false}
              inputClassName="bg-[#323846]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex items-center gap-3 bg-[#323846] rounded-xl px-4 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean((formData as any).homologadoLegal)}
              onChange={(e) => setFormData({ ...formData, homologadoLegal: e.target.checked } as any)}
              className="w-4 h-4 rounded accent-[#0284C7]"
            />
            <span className="text-xs font-semibold text-white">Homologación Legal</span>
          </label>
          <label className="flex items-center gap-3 bg-[#323846] rounded-xl px-4 py-3 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean((formData as any).homologadoTecnico)}
              onChange={(e) => setFormData({ ...formData, homologadoTecnico: e.target.checked } as any)}
              className="w-4 h-4 rounded accent-[#0284C7]"
            />
            <span className="text-xs font-semibold text-white">Homologación Técnica</span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              NIT / Identificación Tributaria
            </label>
            <input
              type="text"
              value={formData.nit || ''}
              onChange={(e) => setFormData({ ...formData, nit: e.target.value })}
              placeholder="Ej: 890.905.211-1"
              className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] font-mono text-gray-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">
              DUNS / ID Empresa
            </label>
            <input
              type="text"
              value={formData.dunsId || ''}
              onChange={(e) => setFormData({ ...formData, dunsId: e.target.value })}
              placeholder="Ej: 85-234-9871"
              className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] font-mono text-gray-900"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-gray-700">
                Sitio Web Oficial
              </label>
              {formData.website && (
                <a
                  href={formData.website.startsWith('http') ? formData.website : `https://${formData.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#00668F] hover:underline flex items-center gap-1 font-semibold"
                >
                  <span>Visitar</span>
                  <ExternalLink size={11} />
                </a>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Globe size={15} className="text-gray-400 shrink-0" />
              <input
                type="text"
                value={formData.website || ''}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                placeholder="https://www.metrodemedellin.gov.co"
                className="w-full text-xs p-2.5 rounded-xl bg-white focus:outline-hidden focus:ring-2 focus:ring-[#00668F] text-gray-900"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
              <Tag size={13} className="text-[#00668F]" />
              Etiquetas de Clasificación
            </label>
            <span className="text-[11px] text-gray-400">
              {formData.tags?.length || 0} asignadas
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {formData.tags?.map((tag, idx) => (
              <span
                key={tag}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                  TAG_COLOR_PALETTES[idx % TAG_COLOR_PALETTES.length]
                }`}
              >
                {tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="hover:text-red-700 ml-1 text-xs font-black cursor-pointer"
                  title="Eliminar etiqueta"
                >
                  ×
                </button>
              </span>
            ))}

            <div className="flex items-center gap-1">
              <input
                type="text"
                placeholder="Añadir etiqueta..."
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                className="text-xs px-2.5 py-1 bg-white rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#00668F] w-36"
              />
              <button
                type="button"
                onClick={() => handleAddTag()}
                className="px-2.5 py-1 bg-[#00668F] text-white rounded-lg text-xs font-bold hover:bg-[#005273] cursor-pointer"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white px-3 sm:px-6 shrink-0 grid grid-cols-2 sm:grid-cols-3 lg:flex lg:items-center gap-2 pt-3 w-full">
        <button
          onClick={() => setActiveTab('contactos')}
          className={`py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center ${
            activeTab === 'contactos'
              ? 'bg-[#00668F] text-white shadow-xs'
              : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
          }`}
        >
          <Users size={14} className="shrink-0" />
          <span className="truncate">Contactos ({formData.relatedContacts?.length || ((formData.name || formData.email || formData.phone) ? 1 : 0)})</span>
        </button>

        <button
          onClick={() => setActiveTab('ventas_compras')}
          className={`py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center ${
            activeTab === 'ventas_compras'
              ? 'bg-[#00668F] text-white shadow-xs'
              : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
          }`}
        >
          <Briefcase size={14} className="shrink-0" />
          <span className="truncate">Ventas y Compras</span>
        </button>

        <button
          onClick={() => setActiveTab('facturacion')}
          className={`py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center ${
            activeTab === 'facturacion'
              ? 'bg-[#00668F] text-white shadow-xs'
              : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
          }`}
        >
          <CreditCard size={14} className="shrink-0" />
          <span className="truncate">Facturación & Bancos</span>
        </button>

        <button
          onClick={() => setActiveTab('notas')}
          className={`py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center ${
            activeTab === 'notas'
              ? 'bg-[#00668F] text-white shadow-xs'
              : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
          }`}
        >
          <FileText size={14} className="shrink-0" />
          <span className="truncate">Notas Internas</span>
        </button>

        <button
          onClick={() => setActiveTab('dian')}
          className={`py-2 px-3 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer text-center ${
            activeTab === 'dian'
              ? 'bg-[#00668F] text-white shadow-xs'
              : 'bg-slate-100 text-gray-600 hover:bg-slate-200'
          }`}
        >
          <Landmark size={14} className="shrink-0" />
          <span className="truncate">Facturación DIAN</span>
          {formData.dianBilling?.isLargeTaxpayer && (
            <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-6 bg-slate-50">
        {activeTab === 'contactos' && (
          <ContactRelatedTab
            formData={formData}
            setFormData={setFormData}
            allContacts={allContacts}
          />
        )}

        {activeTab === 'ventas_compras' && (
          <ContactSalesPurchasesTab
            formData={formData}
            setFormData={setFormData}
            erpUsers={erpUsers}
            opportunities={opportunities}
            onClose={onClose}
            navigateWithContext={navigateWithContext}
          />
        )}

        {activeTab === 'facturacion' && (
          <ContactBillingBankTab
            formData={formData}
            setFormData={setFormData}
          />
        )}

        {activeTab === 'notas' && (
          <div className="space-y-6 max-w-4xl mx-auto">
            <ContactNotesTab
              formData={formData}
              setFormData={setFormData}
            />
            <EntityCommentsPanel
              entityType="contact"
              entityId={contact.id}
              title={`Comentarios del Contacto (${formData.company || formData.name})`}
            />
          </div>
        )}

        {activeTab === 'dian' && (
          <ContactDianTab
            formData={formData}
            setFormData={setFormData}
          />
        )}
      </div>
    </div>
  );
};
