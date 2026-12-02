import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';
import { CRMContact, ContactBankAccount } from '../../../types';

interface ContactBillingBankTabProps {
  formData: CRMContact;
  setFormData: React.Dispatch<React.SetStateAction<CRMContact>>;
}

export const ContactBillingBankTab: React.FC<ContactBillingBankTabProps> = ({
  formData,
  setFormData,
}) => {
  const catalogCurrencies = useModuleCatalog('crm', 'currencies');
  const [showAddBankForm, setShowAddBankForm] = useState(false);
  const [newBankAccount, setNewBankAccount] = useState<Omit<ContactBankAccount, 'id'>>({
    bankName: '',
    accountType: 'Corriente',
    accountNumber: '',
    holderName: formData.company || '',
    currency: 'USD',
  });

  const handleAddBankAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBankAccount.bankName.trim() || !newBankAccount.accountNumber.trim()) return;
    const account: ContactBankAccount = {
      ...newBankAccount,
      id: `BA-${Date.now()}`,
    };
    setFormData((prev) => ({
      ...prev,
      billing: {
        ...prev.billing,
        bankAccounts: [...(prev.billing?.bankAccounts || []), account],
      },
    }));
    setNewBankAccount({
      bankName: '',
      accountType: 'Corriente',
      accountNumber: '',
      holderName: formData.company || '',
      currency: 'USD',
    });
    setShowAddBankForm(false);
  };

  const handleRemoveBankAccount = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      billing: {
        ...prev.billing,
        bankAccounts: prev.billing?.bankAccounts?.filter((a) => a.id !== id) || [],
      },
    }));
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="bg-white p-6 rounded-2xl shadow-xs space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h4 className="text-sm font-bold text-gray-900">Cuentas Bancarias Oficiales</h4>
            <p className="text-xs text-gray-500">Cuentas registradas para pagos y transferencias interbancarias.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddBankForm(!showAddBankForm)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00668F] text-white text-xs font-semibold rounded-xl hover:bg-[#005273] transition-colors cursor-pointer"
          >
            <Plus size={14} />
            <span>{showAddBankForm ? 'Cerrar' : 'Añadir Cuenta Bancaria'}</span>
          </button>
        </div>

        {showAddBankForm && (
          <form
            onSubmit={handleAddBankAccount}
            className="bg-slate-50 p-4 rounded-xl space-y-3 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <CreatableSelect
                  label="Banco"
                  required
                  placeholder="Ej: Bancolombia / BBVA"
                  value={newBankAccount.bankName}
                  onChange={(val) => setNewBankAccount({ ...newBankAccount, bankName: val })}
                  options={[
                    { id: 'bancolombia', name: 'Bancolombia', code: 'COL' },
                    { id: 'davivienda', name: 'Davivienda', code: 'COL' },
                    { id: 'bogota', name: 'Banco de Bogotá', code: 'COL' },
                    { id: 'bbva', name: 'BBVA Colombia', code: 'COL' },
                    { id: 'occidente', name: 'Banco de Occidente', code: 'COL' },
                    { id: 'popular', name: 'Banco Popular', code: 'COL' },
                    { id: 'chase', name: 'JPMorgan Chase (USD)', code: 'USA' },
                    { id: 'bofa', name: 'Bank of America (USD)', code: 'USA' },
                    { id: 'wells', name: 'Wells Fargo (USD)', code: 'USA' },
                    { id: 'mercantil', name: 'Banco Mercantil Santa Cruz', code: 'BOL' },
                    { id: 'bisa', name: 'Banco BISA', code: 'BOL' },
                    { id: 'bpd', name: 'Banco Popular Dominicano', code: 'DOM' },
                    { id: 'banreservas', name: 'Banreservas', code: 'DOM' },
                  ]}
                  allowCustomText={true}
                  inputClassName="bg-[#323846]"
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-1">Tipo de Cuenta</label>
                <CreatableSelect
                  options={[
                    { id: 'Corriente', name: 'Corriente' },
                    { id: 'Ahorros', name: 'Ahorros' },
                    { id: 'Internacional', name: 'Internacional (USD)' },
                  ]}
                  value={newBankAccount.accountType}
                  onChange={(val) =>
                    setNewBankAccount({
                      ...newBankAccount,
                      accountType: val as ContactBankAccount['accountType'],
                    })
                  }
                  allowCustomText={true}
                  placeholder="Tipo de cuenta..."
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-1">Número de Cuenta *</label>
                <input
                  type="text"
                  required
                  placeholder="000-000000-00"
                  value={newBankAccount.accountNumber}
                  onChange={(e) => setNewBankAccount({ ...newBankAccount, accountNumber: e.target.value })}
                  className="w-full p-2 bg-white rounded-lg focus:outline-hidden focus:ring-1 focus:ring-[#00668F] font-mono"
                />
              </div>
              <div>
                <label className="block text-gray-700 font-semibold mb-1">Moneda</label>
                <CreatableSelect
                  options={
                    catalogCurrencies.length > 0
                      ? catalogCurrencies.map((c) => ({ id: c.name, name: c.name }))
                      : [
                          { id: 'COP', name: 'COP ($)' },
                          { id: 'USD', name: 'USD ($)' },
                          { id: 'EUR', name: 'EUR (€)' },
                        ]
                  }
                  value={newBankAccount.currency}
                  onChange={(val) =>
                    setNewBankAccount({
                      ...newBankAccount,
                      currency: val as ContactBankAccount['currency'],
                    })
                  }
                  allowCustomText={true}
                  placeholder="Moneda..."
                />
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
              >
                Registrar Cuenta
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(formData.billing?.bankAccounts || []).length > 0 ? (
            formData.billing!.bankAccounts!.map((acc) => (
              <div
                key={acc.id}
                className="p-4 bg-slate-50 rounded-xl flex items-start justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-900">{acc.bankName}</span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-[#00668F]">
                      {acc.currency}
                    </span>
                  </div>
                  <p className="text-xs font-mono font-bold text-gray-700">{acc.accountNumber}</p>
                  <p className="text-[11px] text-gray-500">{acc.accountType}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveBankAccount(acc.id)}
                  className="text-gray-400 hover:text-red-500 p-1 cursor-pointer"
                  title="Eliminar cuenta"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          ) : (
            <div className="col-span-2 text-center py-5 text-gray-400 text-xs italic bg-slate-50 rounded-xl">
              No hay cuentas bancarias registradas.
            </div>
          )}
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-xs space-y-4">
        <h4 className="text-sm font-bold text-gray-900">Pasarelas de Pago & Enrutamiento de Facturas</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-gray-700 font-bold mb-1">
              Código QR de Pago (URL o Enlace)
            </label>
            <input
              type="text"
              placeholder="https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=..."
              value={formData.billing?.qrCodePaymentUrl || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  billing: {
                    ...formData.billing,
                    qrCodePaymentUrl: e.target.value,
                  },
                })
              }
              className="w-full p-2.5 rounded-xl bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#00668F]"
            />
            {formData.billing?.qrCodePaymentUrl && (
              <div className="mt-3 p-3 bg-slate-50 rounded-xl flex items-center gap-3">
                <img
                  src={formData.billing.qrCodePaymentUrl}
                  alt="QR Pago"
                  className="w-16 h-16 rounded-lg bg-white p-1"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="text-[11px] text-gray-600">
                  <p className="font-bold text-gray-800">Previsualización de Código QR</p>
                  <p className="text-gray-500">Se imprimirá en anexos de facturación comercial.</p>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-gray-700 font-bold mb-1">
              ID de Enrutamiento (SWIFT / BIC / ACH / Routing ID)
            </label>
            <input
              type="text"
              placeholder="Ej: COLBCOBM / BBVAMXMM"
              value={formData.billing?.routingId || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  billing: {
                    ...formData.billing,
                    routingId: e.target.value,
                  },
                })
              }
              className="w-full p-2.5 rounded-xl bg-slate-50 focus:outline-hidden focus:ring-1 focus:ring-[#00668F] font-mono uppercase"
            />
            <p className="text-[11px] text-gray-500 mt-1">
              Identificador de compensación interbancaria nacional o internacional.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
