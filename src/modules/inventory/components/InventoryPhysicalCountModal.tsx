import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, X } from 'lucide-react';
import { Product, StockBalance } from '../../../types';
import { formatCOP } from '../../../core/services/trmService';
import { registerPhysicalCountAdjustmentAtomic, subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { CreatableSelect } from '../../../components/common/CreatableSelect';

interface InventoryPhysicalCountModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  warehouses: Array<{ id: string; code?: string; name: string }>;
  motivosAjuste: string[];
  responsableDefault: string;
  initialProduct?: Product | null;
  notify: (type: 'success' | 'warning' | 'urgent' | 'info', title: string, message: string) => void;
}

export const InventoryPhysicalCountModal: React.FC<InventoryPhysicalCountModalProps> = ({
  isOpen,
  onClose,
  products,
  warehouses,
  motivosAjuste,
  responsableDefault,
  initialProduct,
  notify,
}) => {
  const [bodegaId, setBodegaId] = useState(warehouses[0]?.id || 'BOD-01');
  const [productoId, setProductoId] = useState(initialProduct?.id || '');
  const [conteoFisico, setConteoFisico] = useState<string>('');
  const [motivo, setMotivo] = useState(motivosAjuste[0] || 'Diferencia de conteo');
  const [responsable, setResponsable] = useState(responsableDefault);
  const [observaciones, setObservaciones] = useState('');
  const [saving, setSaving] = useState(false);
  const [saldos, setSaldos] = useState<StockBalance[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeGranularCollection<StockBalance>(COLECCIONES_V3.saldosInventario, setSaldos);
    return () => unsub();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setBodegaId(warehouses[0]?.id || 'BOD-01');
      setProductoId(initialProduct?.id || '');
      setConteoFisico(initialProduct ? String(initialProduct.availableStock ?? initialProduct.realStock ?? 0) : '');
      setMotivo(motivosAjuste[0] || 'Diferencia de conteo');
      setResponsable(responsableDefault);
      setObservaciones('');
    }
  }, [isOpen, initialProduct, warehouses, motivosAjuste, responsableDefault]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productoId),
    [products, productoId]
  );

  const saldoBodega = useMemo(() => {
    if (!selectedProduct) return undefined;
    return saldos.find(
      (s) => s.id === `${bodegaId}__${selectedProduct.sku}` || (s.warehouseId === bodegaId && s.sku === selectedProduct.sku)
    );
  }, [saldos, bodegaId, selectedProduct]);

  const stockSistema = Number(saldoBodega?.quantity ?? 0);
  const conteoNum = conteoFisico === '' ? stockSistema : Number(conteoFisico);
  const diferencia = conteoNum - stockSistema;
  const costoUnit = Number(selectedProduct?.costPriceCOP ?? 0);
  const impactoCOP = diferencia * costoUnit;

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) {
      notify('urgent', 'Producto Requerido', 'Selecciona un producto para registrar el conteo físico.');
      return;
    }
    setSaving(true);
    try {
      const res = await registerPhysicalCountAdjustmentAtomic({
        productoId: selectedProduct.id,
        sku: selectedProduct.sku,
        productoNombre: selectedProduct.name,
        bodegaId,
        stockSistema,
        conteoFisico: conteoNum,
        motivo,
        responsable: responsable || responsableDefault,
        observaciones,
      });
      if (!res.ok) {
        notify('urgent', 'Error en Ajuste', res.userMessage || 'No se pudo registrar el ajuste en Kardex.');
        return;
      }
      notify(
        'success',
        'Toma Física Registrada',
        `Asiento ${res.data?.documentoOrigen} guardado en Kardex (Diferencia: ${diferencia >= 0 ? '+' : ''}${diferencia}).`
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs">
      <div className="w-full max-w-xl bg-[#1E222B] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] text-xs">
        <div className="flex items-center justify-between px-5 py-4 bg-[#161920]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#262B38] text-[#F97316]">
              <ClipboardCheck size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#F8FAFC]">Toma Física / Conteo Cíclico (NIIF NIC 2)</h3>
              <p className="text-[11px] text-[#94A3B8]">
                Conciliación de existencias reales vs sistema con asiento automático en Kardex.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#262B38] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <CreatableSelect
                label="Bodega"
                value={bodegaId}
                onChange={(val) => setBodegaId(val)}
                options={
                  warehouses.length === 0
                    ? [{ value: 'BOD-01', label: 'BOD-01 — Bodega Principal' }]
                    : warehouses.map((w) => ({ value: w.id, label: w.code ? `${w.code} — ${w.name}` : w.name }))
                }
                placeholder="Seleccionar bodega..."
                allowCreate={false}
              />
            </div>

            <div>
              <CreatableSelect
                label="Producto"
                value={productoId}
                onChange={(nextId) => {
                  setProductoId(nextId);
                  const prod = products.find((p) => p.id === nextId);
                  setConteoFisico(prod ? String(prod.availableStock ?? prod.realStock ?? 0) : '');
                }}
                options={products.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}` }))}
                placeholder="Seleccionar producto..."
                allowCreate={false}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#161920]">
            <div>
              <span className="block text-[10px] text-[#94A3B8]">Stock en Sistema</span>
              <span className="font-mono font-bold text-sm text-[#F8FAFC]">{stockSistema}</span>
            </div>
            <div>
              <label className="block text-[10px] text-[#94A3B8] mb-0.5">Conteo Físico Real</label>
              <input
                type="number"
                min="0"
                step="any"
                value={conteoFisico}
                onChange={(e) => setConteoFisico(e.target.value)}
                placeholder="0"
                className="w-full px-2 py-1 rounded-lg bg-[#262B38] text-[#F8FAFC] font-mono font-bold"
              />
            </div>
            <div>
              <span className="block text-[10px] text-[#94A3B8]">Diferencia (+/-)</span>
              <span
                className={`font-mono font-bold text-sm ${
                  diferencia > 0 ? 'text-emerald-400' : diferencia < 0 ? 'text-rose-400' : 'text-[#94A3B8]'
                }`}
              >
                {diferencia > 0 ? `+${diferencia}` : diferencia}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#94A3B8]">Impacto Valorizado</span>
              <span className="font-mono font-bold text-sm text-[#F97316]">{formatCOP(impactoCOP)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <CreatableSelect
                label="Motivo del Ajuste"
                value={motivo}
                onChange={(val) => setMotivo(val)}
                options={motivosAjuste}
                placeholder="Seleccionar motivo..."
                allowCreate={false}
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Responsable del Conteo</label>
              <input
                type="text"
                value={responsable}
                onChange={(e) => setResponsable(e.target.value)}
                placeholder="Nombre del responsable"
                className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Observaciones</label>
            <textarea
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Detalle del hallazgo físico o evidencia..."
              className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] placeholder-[#94A3B8]/60"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] font-bold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#F97316] hover:bg-[#F97316]/90 disabled:opacity-50 text-white font-bold cursor-pointer"
            >
              {saving ? 'Registrando...' : 'Registrar Ajuste en Kardex'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
