import React from 'react';
import { Landmark, Check } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { CRMContact } from '../../../types';

const DIAN_RESPONSIBILITIES_PRESETS = [
  { code: 'O-13', label: 'Gran contribuyente' },
  { code: 'O-15', label: 'Autorretenedor' },
  { code: 'O-23', label: 'Agente de retención IVA' },
  { code: 'O-47', label: 'Régimen simple de tributación' },
  { code: 'R-99-PN', label: 'No responsable' },
];

const FISCAL_REGIME_OPTIONS = ['IVA', 'No aplica', 'IC', 'IVA e IC'];

interface ContactDianTabProps {
  formData: CRMContact;
  setFormData: React.Dispatch<React.SetStateAction<CRMContact>>;
}

export const ContactDianTab: React.FC<ContactDianTabProps> = ({
  formData,
  setFormData,
}) => {
  const toggleDianResponsibility = (code: string) => {
    const current = formData.dianBilling?.responsibilities || [];
    const exists = current.includes(code);
    const updated = exists ? current.filter((c) => c !== code) : [...current, code];
    const isLarge = code === 'O-13' ? !exists : formData.dianBilling?.isLargeTaxpayer;

    setFormData((prev) => ({
      ...prev,
      dianBilling: {
        ...prev.dianBilling,
        responsibilities: updated,
        isLargeTaxpayer: isLarge,
      },
    }));
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="bg-white p-6 rounded-2xl shadow-xs space-y-6">
        <div className="flex items-center gap-3 pb-2">
          <div className="w-9 h-9 rounded-full shrink-0 aspect-square bg-sky-100 text-[#00668F] flex items-center justify-center font-bold shadow-2xs">
            <Landmark size={20} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-gray-900">Facturación Electrónica DIAN & Responsabilidades</h4>
            <p className="text-xs text-gray-500">
              RUT y datos fiscales obligatorios para emisión y recepción de facturas en Colombia.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-gray-700 font-bold mb-1">Nombre Comercial Registrado</label>
            <input
              type="text"
              placeholder="Ej: Metrocable / Cablebús Línea 1"
              value={formData.dianBilling?.commercialName || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  dianBilling: {
                    ...formData.dianBilling,
                    commercialName: e.target.value,
                  },
                })
              }
              className="w-full p-2.5 rounded-xl bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#00668F] font-semibold text-gray-900"
            />
            <p className="text-[11px] text-gray-500 mt-1">
              Nombre comercial o de operación ante el público.
            </p>
          </div>

          <div>
            <CreatableSelect
              label="Régimen Fiscal (IVA, No aplica, IC, IVA e IC)"
              value={formData.dianBilling?.fiscalRegime || ''}
              onChange={(val) =>
                setFormData({
                  ...formData,
                  dianBilling: {
                    ...formData.dianBilling,
                    fiscalRegime: val,
                  },
                })
              }
              options={FISCAL_REGIME_OPTIONS.map((regime) => ({ id: regime, name: regime }))}
              placeholder="Seleccionar régimen fiscal..."
              allowCustomText={true}
              inputClassName="bg-[#323846] font-semibold"
            />
            <p className="text-[11px] text-gray-500 mt-1">
              Régimen de impuesto sobre las ventas e impuesto nacional al consumo.
            </p>
          </div>
        </div>

        <div className="bg-amber-50 rounded-xl p-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={formData.dianBilling?.isLargeTaxpayer || false}
              onChange={(e) => {
                const checked = e.target.checked;
                const current = formData.dianBilling?.responsibilities || [];
                const updated = checked
                  ? current.includes('O-13')
                    ? current
                    : [...current, 'O-13']
                  : current.filter((c) => c !== 'O-13');

                setFormData({
                  ...formData,
                  dianBilling: {
                    ...formData.dianBilling,
                    isLargeTaxpayer: checked,
                    responsibilities: updated,
                  },
                });
              }}
              className="w-5 h-5 rounded text-[#00668F] focus:ring-[#00668F] cursor-pointer"
            />
            <div>
              <span className="text-sm font-semibold text-[#F97316] block">
                Calidad de Gran Contribuyente (DIAN - Código O-13)
              </span>
              <span className="text-xs text-neutral-200 mt-0.5 block">
                Aplica retención en la fuente especial según resolución oficial de la DIAN.
              </span>
            </div>
          </label>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-gray-800 uppercase tracking-wide">
              Obligaciones y Responsabilidades Tributarias DIAN (5 Oficiales)
            </label>
            <span className="text-[11px] text-gray-500">
              {formData.dianBilling?.responsibilities?.length || 0} seleccionadas
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DIAN_RESPONSIBILITIES_PRESETS.map((resp) => {
              const isSelected = formData.dianBilling?.responsibilities?.includes(resp.code);
              return (
                <button
                  key={resp.code}
                  type="button"
                  onClick={() => toggleDianResponsibility(resp.code)}
                  className={`flex items-center justify-between p-3.5 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#00668F] text-white font-semibold'
                      : 'bg-slate-100 text-gray-700 hover:bg-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`font-mono font-bold text-[11px] px-2 py-0.5 rounded ${
                        isSelected ? 'bg-white/20 text-white' : 'bg-white text-gray-800'
                      }`}
                    >
                      {resp.code}
                    </span>
                    <span>{resp.label}</span>
                  </div>
                  {isSelected && <Check size={16} className="text-white" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
