import React, { useState, useMemo, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
  recordKardexAndStockAtomic,
} from '../../../core/services/bloqueB2Repositories';
import { HardHat, Shirt, FileCheck2, AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { Warehouse } from '../../../types';
import { PpeDeliveryAct, WorkerSizingProfile } from '../../../types/hseq';
import { SmartEmployeeSelect } from '../../../components/common/SmartEmployeeSelect';
import { CreatableSelect, CreatableSelectOption } from '../../../components/common/CreatableSelect';

interface StockBalanceRow {
  id: string;
  warehouseId: string;
  sku: string;
  quantity: number;
}

const SMMLV_STORAGE_KEY = 'itk_hseq_smmlv_cop';

export const HseqPpeTab: React.FC = () => {
  const { employees = [], products = [], currentUser, notify } = useErp();
  const [tab, setTab] = useState<'tallaje' | 'entregas' | 'alertas'>('tallaje');

  const [smmlv, setSmmlv] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(SMMLV_STORAGE_KEY);
      const parsed = saved ? Number(saved) : 0;
      return parsed > 0 ? parsed : 1423500;
    } catch {
      return 1423500;
    }
  });

  const [profiles, setProfiles] = useState<WorkerSizingProfile[]>([]);
  const [profEmpId, setProfEmpId] = useState('');
  const [profEmpName, setProfEmpName] = useState('');
  const [profSalary, setProfSalary] = useState<number>(0);
  const [shirt, setShirt] = useState('M');
  const [pants, setPants] = useState('32');
  const [boot, setBoot] = useState('41');
  const [harness, setHarness] = useState('M/L');

  const [acts, setActs] = useState<PpeDeliveryAct[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [balances, setBalances] = useState<StockBalanceRow[]>([]);

  const [actEmpId, setActEmpId] = useState('');
  const [actEmpName, setActEmpName] = useState('');
  const [actCat, setActCat] = useState<'Dotación Legal' | 'EPP'>('EPP');
  const [actWarehouseId, setActWarehouseId] = useState('');
  const [actProductId, setActProductId] = useState('');
  const [actQty, setActQty] = useState<number>(1);
  const [actSerial, setActSerial] = useState('');
  const [actLife, setActLife] = useState<number>(12);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const u1 = subscribeGranularCollection<PpeDeliveryAct>('ppe_deliveries', setActs);
    const u2 = subscribeGranularCollection<WorkerSizingProfile>('worker_sizing_profiles', setProfiles);
    const u3 = subscribeGranularCollection<Warehouse>('warehouses', setWarehouses);
    const u4 = subscribeGranularCollection<StockBalanceRow>('stock_balances', setBalances);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  const handleSmmlvChange = (val: number) => {
    setSmmlv(val);
    try {
      if (val > 0) localStorage.setItem(SMMLV_STORAGE_KEY, String(val));
    } catch {
      // Sin persistencia local disponible
    }
  };

  const warehouseOptions = useMemo<CreatableSelectOption[]>(
    () =>
      warehouses.map((w) => ({
        value: w.id,
        label: `${w.name} (${w.code || w.type})`,
      })),
    [warehouses]
  );

  const productOptions = useMemo<CreatableSelectOption[]>(() => {
    return products.map((p) => {
      const bal = balances.find((b) => b.warehouseId === actWarehouseId && b.sku === p.sku);
      const stockLabel = actWarehouseId
        ? `Disp: ${bal ? bal.quantity : 0}`
        : `Global: ${p.availableStock ?? p.realStock ?? 0}`;
      return {
        value: p.id,
        label: `${p.sku} — ${p.name} (${stockLabel})`,
      };
    });
  }, [products, balances, actWarehouseId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === actProductId),
    [products, actProductId]
  );

  const selectedBalanceQty = useMemo(() => {
    if (!actWarehouseId || !selectedProduct) return null;
    const row = balances.find(
      (b) => b.warehouseId === actWarehouseId && b.sku === selectedProduct.sku
    );
    return row ? row.quantity : 0;
  }, [balances, actWarehouseId, selectedProduct]);

  const handleAddProfile = async () => {
    if (!profEmpId || !profEmpName.trim()) {
      notify('urgent', 'Tallaje', 'Seleccione un trabajador real desde RRHH.');
      return;
    }
    const eligibleLegalDotation = profSalary > 0 && smmlv > 0 && profSalary <= smmlv * 2;
    const record: WorkerSizingProfile = {
      id: profEmpId,
      employeeId: profEmpId,
      employeeName: profEmpName.trim(),
      shirtSize: shirt,
      pantsSize: pants,
      bootSize: boot,
      harnessSize: harness,
      salary: profSalary,
      eligibleLegalDotation,
    };
    await saveGranularRecord(
      'worker_sizing_profiles',
      record,
      currentUser?.name || 'HSEQ',
      'GUARDAR_TALLAJE_EPP',
      currentUser?.id
    );
    setProfEmpId('');
    setProfEmpName('');
    setProfSalary(0);
    notify('success', 'Tallaje', 'Perfil de tallaje guardado en worker_sizing_profiles.');
  };

  const handleAddAct = async () => {
    if (!actEmpId || !actEmpName.trim()) {
      notify('urgent', 'Entrega EPP', 'Seleccione el trabajador receptor desde RRHH.');
      return;
    }
    if (!actWarehouseId) {
      notify('urgent', 'Entrega EPP', 'Seleccione la bodega real de despacho.');
      return;
    }
    if (!selectedProduct) {
      notify('urgent', 'Entrega EPP', 'Seleccione el artículo del inventario.');
      return;
    }
    if (!Number.isFinite(actQty) || actQty <= 0) {
      notify('urgent', 'Entrega EPP', 'La cantidad a entregar debe ser mayor a 0.');
      return;
    }

    const actId = `ppe-${Date.now()}`;
    setSubmitting(true);
    try {
      // Orden transaccional estricto: primero descontar inventario atómicamente
      await recordKardexAndStockAtomic({
        warehouseId: actWarehouseId,
        sku: selectedProduct.sku,
        productId: selectedProduct.id,
        productName: selectedProduct.name,
        deltaQty: -actQty,
        type: 'ENTREGA_DOTACION_EPP',
        referenceId: actId,
        actorName: currentUser?.name || 'Coordinador HSEQ',
        actorUserId: currentUser?.id,
      });

      const next: PpeDeliveryAct = {
        id: actId,
        employeeId: actEmpId,
        employeeName: actEmpName.trim(),
        category: actCat,
        itemName: `${selectedProduct.sku} - ${selectedProduct.name} (x${actQty})`,
        ...(actSerial.trim() ? { serial: actSerial.trim() } : {}),
        lifeMonths: actLife || 12,
        deliveredAt: new Date().toISOString().slice(0, 10),
        signatureConfirmed: true,
      };
      await saveGranularRecord(
        'ppe_deliveries',
        next,
        currentUser?.name || 'Coordinador HSEQ',
        'ENTREGA_DOTACION_EPP',
        currentUser?.id
      );

      setActEmpId('');
      setActEmpName('');
      setActProductId('');
      setActQty(1);
      setActSerial('');
      notify('success', 'Acta EPP / Dotación', 'Stock descontado en Kardex y acta firmada en la nube.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error descontando inventario para entrega de EPP.';
      notify('urgent', 'Bloqueo Inventario EPP', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkFallDestroyed = async (act: PpeDeliveryAct) => {
    await saveGranularRecord(
      'ppe_deliveries',
      { ...act, fallArrestDestroyed: true },
      currentUser?.name || 'HSEQ',
      'DESTRUCCION_EPP_CAIDA',
      currentUser?.id
    );
    notify('urgent', 'Destrucción Obligatoria', `Equipo ${act.itemName} marcado como destruido por detención de caída.`);
  };

  const expiringAlerts = useMemo(() => {
    const now = Date.now();
    return acts.filter((a) => {
      if (a.fallArrestDestroyed) return false;
      const delivered = new Date(a.deliveredAt).getTime();
      const expiryMs = delivered + a.lifeMonths * 30 * 86400000;
      const daysLeft = Math.ceil((expiryMs - now) / 86400000);
      return daysLeft <= 30;
    });
  }, [acts]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-extrabold text-[#0B1E38]">
            Dotación Legal (CST) & EPP Trabajo en Alturas (Res. 4272)
          </h3>
          <p className="text-[11px] text-slate-500">
            Descuento atómico en bodega (`ENTREGA_DOTACION_EPP`) y trazabilidad en `ppe_deliveries`
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'tallaje', label: 'Perfiles de Tallaje', icon: Shirt },
            { id: 'entregas', label: 'Entregas & Kardex', icon: FileCheck2 },
            { id: 'alertas', label: `Reposición (${expiringAlerts.length})`, icon: AlertTriangle },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as 'tallaje' | 'entregas' | 'alertas')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  tab === t.id ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                <Icon size={13} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'tallaje' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
            <div className="md:col-span-2">
              <SmartEmployeeSelect
                label="Colaborador (RRHH) *"
                value={profEmpName}
                onChange={(id, emp) => {
                  setProfEmpId(emp?.employeeId || id);
                  setProfEmpName(emp?.name || '');
                  const rawEmp = employees.find((e) => e.id === (emp?.employeeId || id));
                  setProfSalary(Number(emp?.baseSalaryCOP || rawEmp?.baseSalaryCOP || 0));
                }}
                placeholder="Seleccionar colaborador..."
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">SMMLV Vigente (COP)</label>
              <input
                type="number"
                value={smmlv || ''}
                onChange={(e) => handleSmmlvChange(Number(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Camisa / Pantalón</label>
              <div className="grid grid-cols-2 gap-1">
                <input value={shirt} onChange={(e) => setShirt(e.target.value)} placeholder="M" className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
                <input value={pants} onChange={(e) => setPants(e.target.value)} placeholder="32" className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Botas / Arnés</label>
              <div className="grid grid-cols-2 gap-1">
                <input value={boot} onChange={(e) => setBoot(e.target.value)} placeholder="41" className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
                <input value={harness} onChange={(e) => setHarness(e.target.value)} placeholder="M/L" className="px-2 py-2 text-xs border border-slate-300 rounded-lg bg-white" />
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddProfile}
              className="px-3 py-2 bg-[#00668F] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer h-[36px]"
            >
              <Plus size={14} /> Guardar Tallaje
            </button>
          </div>

          <div className="space-y-1.5">
            {profiles.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                Sin perfiles de tallaje registrados en `worker_sizing_profiles`.
              </p>
            ) : (
              profiles.map((p) => (
                <div key={p.id || p.employeeId} className="p-2.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
                  <div>
                    <span className="font-bold text-slate-800">{p.employeeName}</span>
                    <span className="text-slate-500 ml-2">
                      Camisa: {p.shirtSize} · Pantalón: {p.pantsSize} · Botas: {p.bootSize} · Arnés: {p.harnessSize}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    p.eligibleLegalDotation ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {p.eligibleLegalDotation ? 'Aplica Dotación Legal (≤ 2 SMMLV)' : 'Solo EPP Técnico (> 2 SMMLV)'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'entregas' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-6 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 items-end">
            <div className="md:col-span-2">
              <SmartEmployeeSelect
                label="Trabajador Receptor *"
                value={actEmpName}
                isHeightTask={actCat === 'EPP'}
                onChange={(id, emp) => {
                  setActEmpId(emp?.employeeId || id);
                  setActEmpName(emp?.name || '');
                }}
                placeholder="Seleccionar trabajador (RRHH)..."
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Categoría</label>
              <select
                value={actCat}
                onChange={(e) => setActCat(e.target.value as 'Dotación Legal' | 'EPP')}
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="EPP">EPP (Alturas / Técnico)</option>
                <option value="Dotación Legal">Dotación Legal</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Bodega Origen *</label>
              <CreatableSelect
                options={warehouseOptions}
                value={actWarehouseId}
                onChange={(val) => setActWarehouseId(val)}
                placeholder="Seleccionar bodega..."
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                Artículo de Inventario * {selectedBalanceQty !== null ? `(Stock bodega: ${selectedBalanceQty})` : ''}
              </label>
              <CreatableSelect
                options={productOptions}
                value={actProductId}
                onChange={(val) => setActProductId(val)}
                placeholder="Buscar SKU o nombre de EPP..."
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Cantidad *</label>
              <input
                type="number"
                min={1}
                value={actQty || ''}
                onChange={(e) => setActQty(Number(e.target.value) || 0)}
                placeholder="1"
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Serial / Lote</label>
              <input
                value={actSerial}
                onChange={(e) => setActSerial(e.target.value)}
                placeholder="SN-..."
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">Vida Útil (meses)</label>
              <input
                type="number"
                min={1}
                value={actLife || ''}
                onChange={(e) => setActLife(Number(e.target.value) || 12)}
                placeholder="12"
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleAddAct}
              className="md:col-span-3 px-4 py-2 bg-[#0B1E38] disabled:opacity-50 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer h-[36px]"
            >
              <HardHat size={14} /> {submitting ? 'Procesando Kardex...' : 'Descontar Stock y Emitir Acta'}
            </button>
          </div>

          <div className="space-y-1.5">
            {acts.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-6">
                Sin actas de entrega registradas aún.
              </p>
            ) : (
              acts.map((a) => (
                <div key={a.id} className="p-2.5 rounded-xl border border-slate-200 flex flex-wrap justify-between items-center text-xs gap-2">
                  <div>
                    <span className="font-bold text-slate-800">{a.employeeName}</span>
                    <span className="text-slate-600 ml-2">{a.itemName}</span>
                    {a.serial && <span className="text-slate-400 ml-2 font-mono">S/N: {a.serial}</span>}
                    <span className="text-slate-400 ml-2">({a.deliveredAt} · Vida {a.lifeMonths}m)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.fallArrestDestroyed ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                        Destruido por Caída
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMarkFallDestroyed(a)}
                        className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10px] font-bold cursor-pointer"
                      >
                        Reportar Caída / Destruir
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'alertas' && (
        <div className="space-y-2">
          {expiringAlerts.length === 0 ? (
            <div className="p-6 text-center text-xs text-emerald-700 bg-emerald-50 rounded-xl border border-emerald-200 flex items-center justify-center gap-2">
              <CheckCircle2 size={16} /> Todos los EPP entregados se encuentran dentro de su vida útil vigente.
            </div>
          ) : (
            expiringAlerts.map((a) => (
              <div key={a.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs flex justify-between items-center">
                <div>
                  <span className="font-bold text-amber-900">{a.employeeName}</span> — {a.itemName}
                  <span className="text-amber-700 ml-2">(Entregado: {a.deliveredAt}, vida {a.lifeMonths} meses)</span>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-200 text-amber-900 font-bold text-[10px]">
                  Reposición Requerida
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
