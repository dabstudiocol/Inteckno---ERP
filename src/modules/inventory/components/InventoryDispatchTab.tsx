import React from 'react';
import { Barcode, Plus, Trash2, PenTool, ShieldCheck, Truck } from 'lucide-react';
import { Product, Project, RemissionItem } from '../../../types';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import { SmartEmployeeSelect } from '../../../components/common/SmartEmployeeSelect';
import { SmartProjectItemSelect } from '../../../components/common/SmartProjectItemSelect';

interface InventoryDispatchTabProps {
  projects: Project[];
  products: Product[];
  dispatchProjectId: string;
  setDispatchProjectId: (id: string) => void;
  dispatchCategory: 'herramienta' | 'consumible' | 'mixta';
  setDispatchCategory: (cat: 'herramienta' | 'consumible' | 'mixta') => void;
  availableDispatchProjectItems: any[];
  dispatchItemCode: string;
  setDispatchItemCode: (code: string) => void;
  dispatchTechId: string;
  setDispatchTechId: (id: string) => void;
  departureDate: string;
  setDepartureDate: (d: string) => void;
  expectedReturnDate: string;
  setExpectedReturnDate: (d: string) => void;
  dispatchItems: RemissionItem[];
  addDispatchItemRow: () => void;
  removeDispatchItem: (id: string) => void;
  updateDispatchItem: (id: string, field: keyof RemissionItem, value: any) => void;
  dispatchNotes: string;
  setDispatchNotes: (n: string) => void;
  signatureData: { signatureUrl: string; signerName: string; signerDoc: string; timestamp: string } | null;
  defaultSignerCaption: string;
  onOpenScannerForItem: (itemId: string | null) => void;
  onOpenSignatureModal: () => void;
  pendingFile?: File | null;
  setPendingFile?: (file: File | null) => void;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export const InventoryDispatchTab: React.FC<InventoryDispatchTabProps> = ({
  projects,
  products,
  dispatchProjectId,
  setDispatchProjectId,
  dispatchCategory,
  setDispatchCategory,
  availableDispatchProjectItems,
  dispatchItemCode,
  setDispatchItemCode,
  dispatchTechId,
  setDispatchTechId,
  departureDate,
  setDepartureDate,
  expectedReturnDate,
  setExpectedReturnDate,
  dispatchItems,
  addDispatchItemRow,
  removeDispatchItem,
  updateDispatchItem,
  dispatchNotes,
  setDispatchNotes,
  signatureData,
  defaultSignerCaption,
  onOpenScannerForItem,
  onOpenSignatureModal,
  pendingFile,
  setPendingFile,
  onCancel,
  onSubmit,
}) => (
  <div className="bg-[#1E222B] rounded-xl p-3.5 sm:p-5 space-y-3.5">
    <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3   gap-2">
      <div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[#00668F]/10 text-[#00668F]">
            Logística en Campo
          </span>
          <span className="text-xs text-gray-400 font-mono">REM-OUT-2026</span>
        </div>
        <h3 className="text-xl font-black text-[#F8FAFC] mt-1">
          Generar Remisión de Salida Multi-Artículo
        </h3>
        <p className="text-xs text-gray-500">
          Despacha múltiples herramientas, equipos de medición, EPP y consumibles hacia los frentes de obra STC.
        </p>
      </div>
    </div>

    <form onSubmit={onSubmit} className="space-y-6 text-xs">
      <div className="p-4 rounded-2xl bg-[#161920]   grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <CreatableSelect
            label="Proyecto o Sede Destino STC"
            value={
              projects.find((p) => p.id === dispatchProjectId)?.name
                ? `${projects.find((p) => p.id === dispatchProjectId)?.code} — ${projects.find((p) => p.id === dispatchProjectId)?.name}`
                : dispatchProjectId === 'SEDE-MED-01'
                ? 'BOD-MED-01 — Almacén Central Medellín (Poblado)'
                : dispatchProjectId === 'TAL-GBL-02'
                ? 'TAL-GBL-02 — Taller Central Guayabal (Banco de Ensayos)'
                : dispatchProjectId === 'BOD-METRO-03'
                ? 'BOD-METRO-03 — Bodega de Campo Metro Medellín'
                : dispatchProjectId === 'BOD-BOL-04'
                ? 'BOD-BOL-04 — Bodega de Tránsito Bolivia'
                : dispatchProjectId === 'BOD-RD-05'
                ? 'BOD-RD-05 — Bodega de Tránsito República Dominicana'
                : dispatchProjectId === 'BOD-MOV-06'
                ? 'BOD-MOV-06 — Contenedor Móvil de Obra STC'
                : dispatchProjectId
            }
            onChange={(val) => {
              const match = projects.find((p) => `${p.code} — ${p.name}`.toLowerCase() === val.toLowerCase() || p.id === val);
              if (match) setDispatchProjectId(match.id);
              else if (val.includes('BOD-MED-01')) setDispatchProjectId('SEDE-MED-01');
              else if (val.includes('TAL-GBL-02')) setDispatchProjectId('TAL-GBL-02');
              else if (val.includes('BOD-METRO-03')) setDispatchProjectId('BOD-METRO-03');
              else if (val.includes('BOD-BOL-04')) setDispatchProjectId('BOD-BOL-04');
              else if (val.includes('BOD-RD-05')) setDispatchProjectId('BOD-RD-05');
              else if (val.includes('BOD-MOV-06')) setDispatchProjectId('BOD-MOV-06');
              else setDispatchProjectId(val);
            }}
            options={[
              ...projects.map((p) => ({ id: p.id, name: `${p.code} — ${p.name}`, code: p.costCenter })),
              { id: 'SEDE-MED-01', name: 'BOD-MED-01 — Almacén Central Medellín (Poblado)', code: 'BOD-01' },
              { id: 'TAL-GBL-02', name: 'TAL-GBL-02 — Taller Central Guayabal (Banco de Ensayos)', code: 'TAL-02' },
              { id: 'BOD-METRO-03', name: 'BOD-METRO-03 — Bodega de Campo Metro Medellín', code: 'BOD-03' },
              { id: 'BOD-BOL-04', name: 'BOD-BOL-04 — Bodega de Tránsito Bolivia', code: 'BOD-04' },
              { id: 'BOD-RD-05', name: 'BOD-RD-05 — Bodega de Tránsito República Dominicana', code: 'BOD-05' },
              { id: 'BOD-MOV-06', name: 'BOD-MOV-06 — Contenedor Móvil de Obra STC', code: 'BOD-06' },
            ]}
            placeholder="Seleccionar destino..."
            allowCustomText={true}
          />
          <div className="mt-3">
            <label className="block text-[11px] font-bold text-slate-200 mb-1">Tipo de Salida *</label>
            <div className="grid grid-cols-3 gap-2">
              {([
                { key: 'mixta', label: 'Mixta', activeCls: 'bg-[#0284C7] text-white' },
                { key: 'herramienta', label: 'Herramientas', activeCls: 'bg-[#00668F] text-white' },
                { key: 'consumible', label: 'Consumibles', activeCls: 'bg-[#D97706] text-white' },
              ] as const).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setDispatchCategory(opt.key)}
                  className={`h-9 px-2 rounded-xl text-[11px] font-bold  flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                    dispatchCategory === opt.key
                      ? opt.activeCls
                      : 'bg-[#1E222B] text-slate-200  hover:bg-[#161920]'
                  }`}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
          {availableDispatchProjectItems.length > 0 && (
            <div className="pt-2">
              <SmartProjectItemSelect
                label="Ítem Contractual / Carpeta de Obra (Adjudicación Plan 1)"
                projectId={dispatchProjectId}
                value={dispatchItemCode}
                onChange={(code) => setDispatchItemCode(code)}
                placeholder="Seleccionar ítem contractual (ej. ITEM 01)..."
              />
            </div>
          )}
        </div>

        <div>
          <SmartEmployeeSelect
            label="Técnico Responsable de la Herramienta / Remisión"
            value={dispatchTechId}
            onChange={(empId) => setDispatchTechId(empId)}
            placeholder="Seleccionar técnico responsable..."
          />
        </div>

        <div>
          <label className="block font-bold text-[#94A3B8] mb-1">Fecha de Salida</label>
          <input
            type="date"
            required
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            className="w-full p-2.5 rounded-xl   bg-[#1E222B] font-medium focus:outline-hidden focus:]"
          />
        </div>

        <div>
          <label className="block font-bold text-[#94A3B8] mb-1">Fecha Estimada de Retorno</label>
          <input
            type="date"
            required
            value={expectedReturnDate}
            onChange={(e) => setExpectedReturnDate(e.target.value)}
            className="w-full p-2.5 rounded-xl   bg-[#1E222B] font-medium focus:outline-hidden focus:]"
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between pb-1  ">
          <div>
            <h4 className="font-black text-sm text-[#F8FAFC]">
              Artículos y Herramientas Despachadas ({dispatchItems.length})
            </h4>
            <p className="text-[11px] text-gray-400">
              Agrega los repuestos, cables, instrumentación o herramientas que salen en la remisión.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenScannerForItem(null)}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 font-bold hover:bg-emerald-100 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
              title="Escanear con cámara para añadir artículo"
            >
              <Barcode size={14} />
              <span>Escanear Código</span>
            </button>

            <button
              type="button"
              onClick={addDispatchItemRow}
              className="px-3.5 py-1.5 rounded-xl bg-sky-50 text-[#00668F] font-bold hover:bg-sky-100 transition-colors flex items-center gap-1.5 cursor-pointer text-xs"
            >
              <Plus size={14} />
              <span>Agregar Artículo</span>
            </button>
          </div>
        </div>

        <div className="md:hidden space-y-3">
          {dispatchItems.map((item) => {
            const prod = products.find((p) => p.id === item.productId);
            return (
              <div key={item.id} className="bg-[#1E222B] p-3.5 rounded-2xl shadow-xs space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1 gap-2">
                      <label className="text-[10px] font-bold text-[#94A3B8] block">Repuesto o Artículo</label>
                      <div className="w-56">
                        <CreatableSelect
                          value={(item as any).itemType || (prod?.category?.toLowerCase().includes('herramienta') || prod?.category?.toLowerCase().includes('instrumento') ? 'herramienta' : 'consumible')}
                          onChange={(val) => updateDispatchItem(item.id, 'itemType' as any, val)}
                          options={[
                            { value: 'herramienta', label: 'Herramienta (Retorno obligatorio)' },
                            { value: 'consumible', label: 'Consumible (Retorno opcional)' },
                          ]}
                          allowCreate={false}
                          compact={true}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenScannerForItem(item.id)}
                        className="text-[10px] font-bold text-[#00668F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        title="Escanear código de barras para este renglón"
                      >
                        <Barcode size={12} />
                        <span>Escanear</span>
                      </button>
                    </div>
                    <CreatableSelect
                      value={
                        prod
                          ? `${prod.sku} — ${prod.name} (Disp: ${prod.availableStock} ${prod.unit})`
                          : ''
                      }
                      onChange={(val) => {
                        const found = products.find(
                          (p) => `${p.sku} — ${p.name} (Disp: ${p.availableStock} ${p.unit})` === val || p.id === val || p.sku === val
                        );
                        if (found) updateDispatchItem(item.id, 'productId', found.id);
                      }}
                      options={products.map((p) => ({
                        id: p.id,
                        name: `${p.sku} — ${p.name} (Disp: ${p.availableStock} ${p.unit})`,
                        code: p.sku,
                      }))}
                      placeholder="Buscar repuesto..."
                      allowCustomText={false}
                      inputClassName="w-full h-11 px-3 text-xs rounded-xl bg-[#262B38] font-semibold text-[#F8FAFC]"
                    />
                  </div>
                  {dispatchItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeDispatchItem(item.id)}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl mt-5 shrink-0"
                      title="Eliminar artículo"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="text-[10px] font-bold text-[#00668F] block mb-1">Cant. a Despachar</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        max={prod?.availableStock || 999}
                        value={item.qtyDispatched}
                        onChange={(e) => updateDispatchItem(item.id, 'qtyDispatched', Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-full h-10 px-3 text-center font-black text-xs rounded-xl bg-[#262B38] focus:bg-[#1E222B]"
                      />
                      <span className="text-xs font-bold text-[#94A3B8] shrink-0">{item.unit}</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-200 block mb-1">Costo Aprobado COP</label>
                    <input
                      type="number"
                      min="0"
                      placeholder={String(prod?.costPriceCOP || 0)}
                      value={item.approvedCostCOP !== undefined ? (item.approvedCostCOP || '') : (item.unitCostCOP || '')}
                      onChange={(e) => {
                        const val = e.target.value === '' ? 0 : Number(e.target.value);
                        updateDispatchItem(item.id, 'approvedCostCOP', val);
                        updateDispatchItem(item.id, 'unitCostCOP', val);
                      }}
                      className="w-full h-10 px-2 text-right font-mono font-bold text-xs rounded-xl bg-[#262B38] focus:bg-[#1E222B]"
                    />
                    <span className="block text-[9px] text-slate-400 text-right mt-0.5">
                      Sugerido: ${(prod?.costPriceCOP || 0).toLocaleString()} COP
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1   text-xs">
                  <span className="text-[10px] text-slate-400 font-bold uppercase">Subtotal Imputado</span>
                  <span className="font-mono font-black text-[#F8FAFC]">
                    ${((item.qtyDispatched || 1) * (item.approvedCostCOP !== undefined ? item.approvedCostCOP : (item.unitCostCOP || 0))).toLocaleString()} COP
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden md:block rounded-2xl bg-[#1E222B] shadow-2xs w-full max-w-full min-w-0">
          <div className="overflow-x-auto w-full max-w-full">
            <div className="min-w-[840px]">
              <div className="grid grid-cols-12 bg-[#161920] p-2.5 font-bold text-gray-600 text-[11px] items-center">
                <div className="col-span-4">Seleccionar del Inventario / Repuesto</div>
                <div className="col-span-1 text-center">Unidad</div>
                <div className="col-span-2 text-center">Cant. a Despachar</div>
                <div className="col-span-2 text-right">Costo Unit. COP (Aprobado)</div>
                <div className="col-span-2 text-right">Subtotal COP</div>
                <div className="col-span-1 text-center">Acción</div>
              </div>

              <div className="divide-y divide-[#262B38]">
                {dispatchItems.map((item) => {
                  const prod = products.find((p) => p.id === item.productId);
                  const effectiveCostCOP = item.approvedCostCOP !== undefined ? item.approvedCostCOP : (item.unitCostCOP || prod?.costPriceCOP || 0);

                  return (
                    <div key={item.id} className="grid grid-cols-12 gap-2 p-2.5 items-center bg-[#161920] hover:bg-[#1E222B]/80">
                      <div className="col-span-4 flex items-center gap-1.5">
                        <div className="flex-1 min-w-0 relative z-50">
                          <CreatableSelect
                            value={
                              prod
                                ? `${prod.sku} — ${prod.name} (Disp: ${prod.availableStock} ${prod.unit})`
                                : ''
                            }
                            onChange={(val) => {
                              const found = products.find(
                                (p) => `${p.sku} — ${p.name} (Disp: ${p.availableStock} ${p.unit})` === val || p.id === val || p.sku === val
                              );
                              if (found) updateDispatchItem(item.id, 'productId', found.id);
                            }}
                            options={products.map((p) => ({
                              id: p.id,
                              name: `${p.sku} — ${p.name} (Disp: ${p.availableStock} ${p.unit})`,
                              code: p.sku,
                            }))}
                            placeholder="Buscar repuesto..."
                            allowCustomText={false}
                            inputClassName="w-full h-10 px-3 text-xs rounded-xl bg-[#262B38] font-medium"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenScannerForItem(item.id)}
                          className="p-2.5 rounded-xl bg-[#262B38] hover:bg-sky-50 text-[#94A3B8] hover:text-[#00668F] transition-colors shrink-0 cursor-pointer"
                          title="Escanear con cámara"
                        >
                          <Barcode size={15} />
                        </button>
                      </div>

                      <div className="col-span-1 text-center font-mono font-bold text-[#94A3B8]">{item.unit}</div>

                      <div className="col-span-2 text-center">
                        <input
                          type="number"
                          min="1"
                          max={prod?.availableStock || 999}
                          value={item.qtyDispatched}
                          onChange={(e) => updateDispatchItem(item.id, 'qtyDispatched', Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-20 h-9 p-1.5 text-center font-bold text-xs rounded-lg bg-[#262B38]"
                        />
                      </div>

                      <div className="col-span-2">
                        <input
                          type="number"
                          min="0"
                          placeholder={String(prod?.costPriceCOP || 0)}
                          value={item.approvedCostCOP !== undefined ? (item.approvedCostCOP || '') : (item.unitCostCOP || '')}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                            updateDispatchItem(item.id, 'approvedCostCOP', val);
                            updateDispatchItem(item.id, 'unitCostCOP', val);
                          }}
                          className="w-full h-9 px-2 text-right font-mono font-bold text-xs rounded-lg bg-[#262B38]"
                        />
                        <span className="block text-[9px] text-slate-400 text-right mt-0.5">
                          Sugerido: ${(prod?.costPriceCOP || 0).toLocaleString()} COP
                        </span>
                      </div>

                      <div className="col-span-2 text-right font-mono font-bold text-[#F8FAFC] text-xs">
                        ${((item.qtyDispatched || 1) * effectiveCostCOP).toLocaleString()} COP
                      </div>

                      <div className="col-span-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeDispatchItem(item.id)}
                          disabled={dispatchItems.length <= 1}
                          className={`p-1.5 rounded-lg transition-colors ${
                            dispatchItems.length <= 1
                              ? 'text-gray-300 cursor-not-allowed'
                              : 'text-gray-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer'
                          }`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <label className="block font-bold text-[#94A3B8] mb-1">
          Observaciones del Despacho / Instrucciones de Transporte
        </label>
        <textarea
          rows={2}
          value={dispatchNotes}
          onChange={(e) => setDispatchNotes(e.target.value)}
          placeholder="Indica el transporte o condiciones especiales del traslado a estación..."
          className="w-full p-2.5 rounded-xl   focus:outline-hidden focus:]"
        />
      </div>

      <div className="p-3.5 rounded-2xl bg-[#161920]   flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-sky-100 text-[#00668F]">
            <PenTool size={16} />
          </div>
          <div>
            <span className="font-bold text-[#F8FAFC] block text-xs">Firma del Responsable de lo que sale</span>
            <p className="text-[11px] text-gray-500">
              {signatureData ? (
                <span className="text-emerald-700 font-bold inline-flex items-center gap-1">
                  <ShieldCheck size={12} /> Firmado por: {signatureData.signerName} ({signatureData.signerDoc})
                </span>
              ) : (
                defaultSignerCaption
              )}
            </p>
          </div>
        </div>

        {signatureData ? (
          <div className="flex items-center gap-2 shrink-0">
            <img
              src={signatureData.signatureUrl}
              alt="Firma"
              className="h-9 w-24 object-contain bg-[#1E222B] rounded-lg   p-0.5"
            />
            <button
              type="button"
              onClick={onOpenSignatureModal}
              className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[#323846] hover:bg-[#323846] text-slate-200 cursor-pointer"
            >
              Cambiar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenSignatureModal}
            className="px-3.5 py-2 rounded-xl bg-[#1E222B] hover:bg-sky-50 text-[#00668F]   text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 shadow-2xs"
          >
            <PenTool size={13} />
            <span>Estampar Firma Táctil</span>
          </button>
        )}
      </div>

      {setPendingFile && (
        <div className="p-3.5 rounded-2xl bg-[#161920] space-y-2">
          <label className="block text-[11px] font-bold text-[#94A3B8]">
            Acta de Remisión Firmada (PDF o Foto — Opcional, subida diferida al emitir)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-xs font-bold cursor-pointer transition-colors">
              <span>{pendingFile ? 'Cambiar Archivo' : 'Seleccionar Acta (PDF / Foto)'}</span>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setPendingFile(file);
                  e.target.value = '';
                }}
              />
            </label>
            {pendingFile && (
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#262B38] text-[11px] text-[#F8FAFC]">
                <span className="truncate max-w-[220px]">{pendingFile.name}</span>
                <button
                  type="button"
                  onClick={() => setPendingFile(null)}
                  className="text-rose-400 hover:text-rose-300 font-bold cursor-pointer"
                >
                  Quitar
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="pt-2 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-5 py-2.5 rounded-xl   text-gray-600 font-bold hover:bg-gray-50 cursor-pointer"
        >
          Cancelar
        </button>
        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-[#00668F] hover:bg-[#005073] text-white font-black shadow-md transition-all cursor-pointer flex items-center gap-2"
        >
          <Truck size={15} />
          <span>Emitir Remisión de Salida y Descontar Stock</span>
        </button>
      </div>
    </form>
  </div>
);
