import React from 'react';
import { Briefcase, Plus, ArrowRight, CreditCard } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { useErp } from '../../../core/storage/erpStore';
import { CRMContact, Opportunity, User as ErpUser } from '../../../types';

const INDUSTRIES_PRESETS = [
  'Transporte por Cable / STC',
  'Tecnología & Telecomunicaciones',
  'Infraestructura & Construcción',
  'Gobierno & Sector Público',
  'Agro & Agroindustria',
  'Educación & Academia',
  'Minería & Energía',
  'Manufactura & Industria Pesada',
  'Servicios & Consultoría',
];

const INCOTERMS_PRESETS = [
  { code: 'EXW', name: 'EXW - En Fábrica (Ex Works)' },
  { code: 'FCA', name: 'FCA - Franco Porteador (Free Carrier)' },
  { code: 'CPT', name: 'CPT - Transporte Pagado Hasta' },
  { code: 'CIP', name: 'CIP - Transporte y Seguro Pagados' },
  { code: 'DAP', name: 'DAP - Entregado en Lugar' },
  { code: 'DPU', name: 'DPU - Entregado en Lugar Descargado' },
  { code: 'DDP', name: 'DDP - Entregado Derechos Pagados' },
  { code: 'FAS', name: 'FAS - Franco al Costado del Buque' },
  { code: 'FOB', name: 'FOB - Franco a Bordo' },
  { code: 'CFR', name: 'CFR - Coste y Flete' },
  { code: 'CIF', name: 'CIF - Coste, Seguro y Flete' },
];

const PAYMENT_TERMS_PRESETS = [
  'Pago Inmediato',
  '15 días',
  '21 días',
  '30 días',
  '45 días',
  '60 días',
  '90 días',
  '50% Anticipo / 50% Contra Entrega',
  '30% Anticipo / 60% Avance / 10% Retención',
];

interface ContactSalesPurchasesTabProps {
  formData: CRMContact;
  setFormData: React.Dispatch<React.SetStateAction<CRMContact>>;
  erpUsers: ErpUser[];
  opportunities: Opportunity[];
  onClose: () => void;
  navigateWithContext: (targetModule: string, action: string, data?: any) => void;
}

export const ContactSalesPurchasesTab: React.FC<ContactSalesPurchasesTabProps> = ({
  formData,
  setFormData,
  erpUsers,
  opportunities,
  onClose,
  navigateWithContext,
}) => {
  const { employees } = useErp();
  const catalogCurrencies = useModuleCatalog('crm', 'currencies');
  const catalogPaymentTerms = useModuleCatalog('crm', 'paymentTerms');
  const catalogPaymentMethods = useModuleCatalog('crm', 'paymentMethods');

  const linkedOpps = (opportunities || []).filter((o: any) => {
    const fId = String(formData.id || '').trim();
    const oTercero = String(o.terceroId || o.clientId || '').trim();
    const oContacto = String(o.contactoId || o.contactId || '').trim();
    const oName = String(o.clienteNombre || o.clientName || '').trim().toLowerCase();
    const fName = String((formData as any).nombre || (formData as any).razonSocial || formData.company || formData.name || '').trim().toLowerCase();
    return (fId && (oTercero === fId || oContacto === fId)) || (fName && oName && oName === fName);
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="bg-white p-6 rounded-2xl shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              <Briefcase size={16} />
            </div>
            <div>
              <h4 className="text-sm font-bold text-gray-900">Oportunidades Comerciales en Pipeline</h4>
              <p className="text-xs text-gray-500">Historial y estado de propuestas vinculadas a este cliente u operador.</p>
            </div>
          </div>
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
            className="px-3 py-1.5 bg-[#00668F] hover:bg-[#005073] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
          >
            <Plus size={13} />
            <span>Nueva Oportunidad</span>
          </button>
        </div>

        {linkedOpps.length === 0 ? (
          <div className="p-4 text-center text-xs text-gray-400 bg-slate-50 rounded-xl">
            No hay oportunidades comerciales activas para este cliente en el pipeline.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {linkedOpps.map((opp) => (
              <div key={opp.id} className="py-2.5 flex items-center justify-between text-xs hover:bg-slate-50/80 px-2 rounded-lg transition-colors">
                <div>
                  <div className="font-bold text-gray-900 flex items-center gap-2">
                    <span className="font-mono text-[#00668F]">{opp.code}</span>
                    <span>{opp.title}</span>
                  </div>
                  <div className="text-[11px] text-gray-500 font-medium mt-0.5">
                    Etapa: <strong className="text-gray-700 uppercase">{opp.stage}</strong> · Cierre est.: {opp.expectedCloseDate || 'N/D'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigateWithContext('crm', 'view_opportunity', { oppId: opp.id });
                  }}
                  className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-[#00668F] rounded-lg font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>Ver en CRM</span>
                  <ArrowRight size={11} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2">
          <div className="w-8 h-8 rounded-lg bg-sky-100 text-[#00668F] flex items-center justify-center font-bold">
            <Briefcase size={16} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-gray-900">Configuración Comercial de Ventas</h4>
            <p className="text-xs text-gray-500">Parámetros de cotización, listas de precios e Incoterms para este cliente.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
          <div>
            <CreatableSelect
              label="Vendedor Asignado"
              value={formData.salesPurchases?.assignedSalespersonName || (formData as any).vendedorAsignadoNombre || ''}
              onChange={(val) => {
                const activeEmps = (employees || []).filter((e: any) => e.activo !== false);
                const pool = activeEmps.length > 0 ? activeEmps : erpUsers;
                const user = pool.find((u: any) => String(u.name || u.nombre || '').toLowerCase() === (val || '').toLowerCase() || u.id === val);
                const resolvedName = (user as any)?.name || (user as any)?.nombre || val;
                const resolvedId = user?.id || val;
                setFormData({
                  ...formData,
                  vendedorAsignadoId: resolvedId,
                  vendedorAsignadoNombre: resolvedName,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    assignedSalespersonId: resolvedId,
                    assignedSalespersonName: resolvedName,
                  },
                } as any);
              }}
              options={((employees || []).filter((e: any) => e.activo !== false).length > 0
                ? (employees || []).filter((e: any) => e.activo !== false)
                : erpUsers
              ).map((u: any) => ({
                id: u.id,
                name: u.name || u.nombre,
                code: u.role,
              }))}
              placeholder="Seleccionar o escribir vendedor..."
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>

          <div>
            <label className="block text-gray-700 font-bold mb-1">Lista de Precios / Moneda</label>
            <CreatableSelect
              value={formData.salesPurchases?.priceListCurrency || ''}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    priceListCurrency: val,
                  },
                })
              }
              options={
                catalogCurrencies.length > 0
                  ? catalogCurrencies.map((c) => ({ id: c.code || c.id, name: c.name, code: c.code }))
                  : [
                      { id: 'USD', name: 'USD ($ - Dólar Estadounidense)', code: 'USD' },
                      { id: 'COP', name: 'COP ($ - Peso Colombiano)', code: 'COP' },
                      { id: 'EUR', name: 'EUR (€ - Euro Europeo)', code: 'EUR' },
                      { id: 'MXN', name: 'MXN ($ - Peso Mexicano)', code: 'MXN' },
                      { id: 'BOB', name: 'BOB (Bs - Boliviano)', code: 'BOB' },
                      { id: 'CLP', name: 'CLP ($ - Peso Chileno)', code: 'CLP' },
                      { id: 'PEN', name: 'PEN (S/ - Sol Peruano)', code: 'PEN' },
                      { id: 'CHF', name: 'CHF (Fr - Franco Suizo)', code: 'CHF' },
                    ]
              }
              placeholder="Buscar o escribir moneda..."
              moduleId="crm"
              catalogKey="currencies"
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>

          <div>
            <label className="block text-gray-700 font-bold mb-1">Términos de Pago (Ventas)</label>
            <CreatableSelect
              value={formData.salesPurchases?.paymentTermsSales || '30 días'}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    paymentTermsSales: val,
                  },
                })
              }
              options={
                catalogPaymentTerms.length > 0
                  ? catalogPaymentTerms.map((pt) => ({ id: pt.id, name: pt.name, code: pt.code }))
                  : PAYMENT_TERMS_PRESETS.map((p) => ({ id: p, name: p }))
              }
              placeholder="Seleccionar o escribir término de pago..."
              moduleId="crm"
              catalogKey="paymentTerms"
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>

          <div>
            <CreatableSelect
              label="Método de Pago (Ventas)"
              value={formData.salesPurchases?.paymentMethodSales || 'Transferencia Bancaria Electrónica'}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    paymentMethodSales: val,
                  },
                })
              }
              options={
                catalogPaymentMethods.length > 0
                  ? catalogPaymentMethods.map((pm) => ({ id: pm.id, name: pm.name, code: pm.code }))
                  : [
                      { id: 'TRANSF', name: 'Transferencia Bancaria Electrónica', code: 'TRANSF' },
                      { id: 'CONSIG', name: 'Consignación Bancaria Directa', code: 'CONSIG' },
                      { id: 'CHEQUE', name: 'Cheque de Gerencia / Cruzado', code: 'CHEQUE' },
                      { id: 'LC-STBY', name: 'Carta de Crédito Standby (Internacional)', code: 'LC-STBY' },
                      { id: 'SWIFT', name: 'Giro Internacional (SWIFT / ACH)', code: 'SWIFT' },
                    ]
              }
              placeholder="Seleccionar o escribir método de pago..."
              moduleId="crm"
              catalogKey="paymentMethods"
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>

          <div>
            <CreatableSelect
              label="Incoterm Internacional"
              value={formData.salesPurchases?.incoterm || 'DDP'}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    incoterm: val,
                  },
                })
              }
              options={INCOTERMS_PRESETS.map((inc) => ({
                id: inc.code,
                name: inc.name,
                code: inc.code,
              }))}
              placeholder="Seleccionar Incoterm..."
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>

          <div>
            <label className="block text-gray-700 font-bold mb-1">Ubicación Incoterm</label>
            <input
              type="text"
              placeholder="Ej: Estación Acevedo / Puerto Buenaventura"
              value={formData.salesPurchases?.incotermLocation || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    incotermLocation: e.target.value,
                  },
                })
              }
              className="w-full p-2.5 rounded-xl bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
            <CreditCard size={16} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-gray-900">Condiciones de Compras & Proveeduría</h4>
            <p className="text-xs text-gray-500">Aplica cuando la entidad opera también como proveedor de repuestos o servicios.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <CreatableSelect
              label="Términos de Pago (Compras)"
              value={formData.salesPurchases?.paymentTermsPurchases || '30 días fecha factura (30 F/F)'}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    paymentTermsPurchases: val,
                  },
                })
              }
              options={
                catalogPaymentTerms.length > 0
                  ? catalogPaymentTerms.map((pt) => ({ id: pt.id, name: pt.name, code: pt.code }))
                  : PAYMENT_TERMS_PRESETS.map((p) => ({ id: p, name: p }))
              }
              placeholder="Seleccionar o escribir término de pago compras..."
              moduleId="crm"
              catalogKey="paymentTerms"
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>

          <div>
            <CreatableSelect
              label="Método de Pago (Compras)"
              value={formData.salesPurchases?.paymentMethodPurchases || 'Transferencia Bancaria Electrónica'}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    paymentMethodPurchases: val,
                  },
                })
              }
              options={
                catalogPaymentMethods.length > 0
                  ? catalogPaymentMethods.map((pm) => ({ id: pm.id, name: pm.name, code: pm.code }))
                  : [
                      { id: 'TRANSF', name: 'Transferencia Bancaria Electrónica', code: 'TRANSF' },
                      { id: 'CONSIG', name: 'Consignación Bancaria Directa', code: 'CONSIG' },
                      { id: 'CHEQUE', name: 'Cheque de Gerencia / Cruzado', code: 'CHEQUE' },
                    ]
              }
              placeholder="Seleccionar o escribir método de pago compras..."
              moduleId="crm"
              catalogKey="paymentMethods"
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-xs space-y-4">
        <h4 className="text-sm font-bold text-gray-900">Información Fiscal & Clasificación Sectorial</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <CreatableSelect
              label="Posición Fiscal"
              value={formData.salesPurchases?.fiscalPosition || 'Régimen Ordinario / Común'}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    fiscalPosition: val,
                  },
                })
              }
              options={[
                { id: 'reg-ord', name: 'Régimen Ordinario / Común' },
                { id: 'reg-simp', name: 'Régimen Simple de Tributación (RST)' },
                { id: 'gran-cont', name: 'Gran Contribuyente' },
                { id: 'autoretenedor', name: 'Autorretenedor' },
                { id: 'no-responsable', name: 'Persona Natural No Responsable de IVA' },
                { id: 'extranjero', name: 'Extranjero / No Residente Fiscal' },
              ]}
              placeholder="Seleccionar o escribir posición fiscal..."
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>

          <div>
            <label className="block text-gray-700 font-bold mb-1">Referencia / Código Interno</label>
            <input
              type="text"
              value={formData.salesPurchases?.internalReference || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    internalReference: e.target.value,
                  },
                })
              }
              className="w-full p-2.5 rounded-xl bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#00668F] font-mono"
            />
          </div>

          <div>
            <CreatableSelect
              label="Industria / Sector"
              value={formData.salesPurchases?.industry || 'Transporte por Cable / STC'}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  salesPurchases: {
                    ...formData.salesPurchases,
                    industry: val,
                  },
                })
              }
              options={INDUSTRIES_PRESETS.map((ind) => ({ id: ind, name: ind }))}
              placeholder="Seleccionar o escribir sector..."
              allowCustomText={true}
              inputClassName="bg-[#323846]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
