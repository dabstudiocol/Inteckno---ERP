import React, { useEffect, useState } from 'react';
import { Settings, Warehouse, Plus, Trash2, Save } from 'lucide-react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { saveGranularRecord, softDeleteGranularDoc, subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { useModuleCatalog } from '../../../core/services/moduleConfigService';

interface InventorySettingsTabProps {
  actorName: string;
  notify: (type: 'success' | 'warning' | 'urgent' | 'info', title: string, message: string) => void;
  onClose?: () => void;
}

export interface InventoryCatalogConfig {
  categorias: string[];
  unidades: string[];
  motivosBajaAjuste: string[];
  diasAlertaCalibracion: number;
  prefijoRemisiones: string;
  prefijoBajas: string;
  prefijoAjustes: string;
}

const DEFAULT_CONFIG: InventoryCatalogConfig = {
  categorias: ['Repuestos STC', 'Herramientas', 'EPP y Alturas', 'Consumibles', 'Equipos END'],
  unidades: ['und', 'm', 'kg', 'rollo', 'kit', 'gl', 'caja'],
  motivosBajaAjuste: ['Obsolescencia', 'Daño en obra', 'Merma operativa', 'Diferencia de conteo', 'Vencimiento'],
  diasAlertaCalibracion: 30,
  prefijoRemisiones: 'REM-OUT',
  prefijoBajas: 'BAJ',
  prefijoAjustes: 'AJU-FIS',
};

export const InventorySettingsTab: React.FC<InventorySettingsTabProps> = ({ actorName, notify, onClose }) => {
  const catalogWarehouses = useModuleCatalog('inventario', 'warehouses');
  const catalogCategories = useModuleCatalog('inventario', 'categories');
  const catalogUnits = useModuleCatalog('inventario', 'units');
  const [firestoreWarehouses, setFirestoreWarehouses] = useState<any[]>([]);
  const [config, setConfig] = useState<InventoryCatalogConfig>(DEFAULT_CONFIG);

  const warehouses = React.useMemo(() => {
    const map = new Map<string, any>();
    catalogWarehouses.forEach((cw: any) => {
      const code = cw.value || cw.code || cw.id;
      map.set(code, { id: code, code, name: cw.label || cw.name || code, responsable: 'Almacén', esPrincipal: false });
    });
    firestoreWarehouses.forEach((fw: any) => {
      const code = fw.code || fw.id;
      map.set(code, { ...map.get(code), ...fw, code });
    });
    return Array.from(map.values());
  }, [catalogWarehouses, firestoreWarehouses]);
  const [newWhName, setNewWhName] = useState('');
  const [newWhResp, setNewWhResp] = useState('');
  const [newWhPrincipal, setNewWhPrincipal] = useState(false);
  const [newShelfByWh, setNewShelfByWh] = useState<Record<string, string>>({});

  const handleAddWarehouseShelf = async (w: any) => {
    const val = (newShelfByWh[w.id] || '').trim();
    if (!val) return;
    const current: string[] = Array.isArray(w.estantes) ? w.estantes : [];
    if (current.some((s) => s.toLowerCase() === val.toLowerCase())) return;
    const nextEstantes = [...current, val];
    try {
      await saveGranularRecord(
        COLECCIONES_V3.bodegas,
        {
          ...w,
          id: w.id,
          code: w.code || w.id,
          name: w.name,
          responsable: w.responsable || actorName,
          esPrincipal: Boolean(w.esPrincipal),
          activa: true,
          estantes: nextEstantes,
        },
        actorName,
        'ACTUALIZAR_ESTANTES_BODEGA'
      );
      setNewShelfByWh((prev) => ({ ...prev, [w.id]: '' }));
    } catch (err: any) {
      notify('urgent', 'Error al guardar estante', err?.message || 'No se pudo guardar el estante en Firestore.');
    }
  };

  const handleRemoveWarehouseShelf = async (w: any, shelf: string) => {
    const current: string[] = Array.isArray(w.estantes) ? w.estantes : [];
    const nextEstantes = current.filter((s) => s !== shelf);
    try {
      await saveGranularRecord(
        COLECCIONES_V3.bodegas,
        {
          ...w,
          id: w.id,
          code: w.code || w.id,
          name: w.name,
          responsable: w.responsable || actorName,
          esPrincipal: Boolean(w.esPrincipal),
          activa: true,
          estantes: nextEstantes,
        },
        actorName,
        'ACTUALIZAR_ESTANTES_BODEGA'
      );
    } catch (err: any) {
      notify('urgent', 'Error al guardar estante', err?.message || 'No se pudo eliminar el estante en Firestore.');
    }
  };

  const [newCat, setNewCat] = useState('');
  const [newUnit, setNewUnit] = useState('');
  const [newMotivo, setNewMotivo] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{ kind: 'bodega' | 'categoria' | 'unidad' | 'motivo'; idOrValue: string; label: string } | null>(null);

  useEffect(() => {
    const unsubWh = subscribeGranularCollection<any>(COLECCIONES_V3.bodegas, setFirestoreWarehouses);
    const db = getFirebaseDb();
    let unsubCfg = () => {};
    if (db) {
      unsubCfg = onSnapshot(doc(db, COLECCIONES_V3.configuracionErp, 'inventario_catalogos'), (snap) => {
        if (snap.exists()) {
          const d = snap.data() as Partial<InventoryCatalogConfig>;
          setConfig({
            categorias: d.categorias?.length
              ? d.categorias
              : catalogCategories.length
              ? catalogCategories.map((c: any) => c.label || c.value)
              : DEFAULT_CONFIG.categorias,
            unidades: d.unidades?.length
              ? d.unidades
              : catalogUnits.length
              ? catalogUnits.map((u: any) => u.label || u.value)
              : DEFAULT_CONFIG.unidades,
            motivosBajaAjuste: d.motivosBajaAjuste?.length ? d.motivosBajaAjuste : DEFAULT_CONFIG.motivosBajaAjuste,
            diasAlertaCalibracion: Number(d.diasAlertaCalibracion ?? 30),
            prefijoRemisiones: d.prefijoRemisiones || 'REM-OUT',
            prefijoBajas: d.prefijoBajas || 'BAJ',
            prefijoAjustes: d.prefijoAjustes || 'AJU-FIS',
          });
        }
      });
    }
    return () => {
      unsubWh();
      unsubCfg();
    };
  }, []);

  const persistConfig = async (next: InventoryCatalogConfig) => {
    const db = getFirebaseDb();
    if (!db) return;
    await setDoc(doc(db, COLECCIONES_V3.configuracionErp, 'inventario_catalogos'), {
      ...next,
      updatedAt: new Date().toISOString(),
      updatedBy: actorName,
    }, { merge: true });
    setConfig(next);
    notify('success', 'Configuración Guardada', 'Catálogos y parámetros de Inventario actualizados en Firestore.');
  };

  const handleAddWarehouse = async () => {
    if (!newWhName.trim()) return;
    const id = `BOD-${Date.now().toString().slice(-5)}`;
    await saveGranularRecord(
      COLECCIONES_V3.bodegas,
      {
        id,
        code: id,
        name: newWhName.trim(),
        responsable: newWhResp.trim() || actorName,
        esPrincipal: newWhPrincipal,
        activa: true,
      },
      actorName
    );
    setNewWhName('');
    setNewWhResp('');
    setNewWhPrincipal(false);
    notify('success', 'Bodega Creada', `${id} registrada en ${COLECCIONES_V3.bodegas}.`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === 'bodega') {
      await softDeleteGranularDoc(COLECCIONES_V3.bodegas, deleteTarget.idOrValue, actorName, 'Eliminación desde Configuración de Inventario');
      notify('info', 'Bodega Eliminada', `${deleteTarget.label} eliminada.`);
    } else if (deleteTarget.kind === 'categoria') {
      await persistConfig({ ...config, categorias: config.categorias.filter((c) => c !== deleteTarget.idOrValue) });
    } else if (deleteTarget.kind === 'unidad') {
      await persistConfig({ ...config, unidades: config.unidades.filter((u) => u !== deleteTarget.idOrValue) });
    } else if (deleteTarget.kind === 'motivo') {
      await persistConfig({ ...config, motivosBajaAjuste: config.motivosBajaAjuste.filter((m) => m !== deleteTarget.idOrValue) });
    }
    setDeleteTarget(null);
  };

  return (
    <div className="bg-[#1E222B] rounded-xl p-4 sm:p-5 space-y-6 text-xs">
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#262B38] text-[#F97316]">
            <Settings size={18} />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#F8FAFC]">Configuración y Catálogos de Inventario</h3>
            <p className="text-[11px] text-[#94A3B8]">
              Administra bodegas, categorías, unidades de medida, motivos de baja/ajuste y parámetros globales.
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-xs font-bold cursor-pointer shrink-0"
          >
            Cerrar ✕
          </button>
        )}
      </div>

      {/* Bodegas */}
      <div className="p-4 rounded-xl bg-[#161920] space-y-3">
        <div className="flex items-center gap-2 text-[#F8FAFC] font-bold">
          <Warehouse size={15} className="text-[#0284C7]" />
          <span>Bodegas y Almacenes ({warehouses.length})</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Nombre de Bodega</label>
            <input
              type="text"
              value={newWhName}
              onChange={(e) => setNewWhName(e.target.value)}
              placeholder="Ej. Bodega Central Medellín"
              className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Responsable</label>
            <input
              type="text"
              value={newWhResp}
              onChange={(e) => setNewWhResp(e.target.value)}
              placeholder="Nombre del almacenista"
              className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"
            />
          </div>
          <div className="flex items-end gap-2">
            <label className="flex items-center gap-1.5 text-[#94A3B8] cursor-pointer pb-2">
              <input
                type="checkbox"
                checked={newWhPrincipal}
                onChange={(e) => setNewWhPrincipal(e.target.checked)}
              />
              <span>Principal</span>
            </label>
            <button
              type="button"
              onClick={handleAddWarehouse}
              className="ml-auto px-4 py-2 rounded-xl bg-[#0284C7] hover:bg-[#0284C7]/90 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> Agregar Bodega
            </button>
          </div>
        </div>
        <div className="space-y-1.5">
          {warehouses.map((w) => {
            const estantes: string[] = Array.isArray((w as any).estantes) ? (w as any).estantes : [];
            return (
              <div key={w.id} className="px-3 py-2.5 rounded-lg bg-[#1E222B] space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-[#0284C7] mr-2">{w.code || w.id}</span>
                    <span className="font-bold text-[#F8FAFC]">{w.name}</span>
                    <span className="text-[#94A3B8] ml-2">({w.responsable || 'Sin responsable'})</span>
                    {w.esPrincipal && (
                      <span className="ml-2 px-2 py-0.5 rounded-full bg-[#F97316]/20 text-[#F97316] text-[10px] font-bold">
                        Principal
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ kind: 'bodega', idOrValue: w.id, label: w.name })}
                    className="p-1.5 rounded-lg text-rose-400 hover:bg-[#262B38] cursor-pointer"
                    title="Eliminar bodega"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] text-[#94A3B8] mr-1">Estantes:</span>
                  {estantes.map((s) => (
                    <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#262B38] text-[#F8FAFC] text-[11px]">
                      {s}
                      <button
                        type="button"
                        onClick={() => handleRemoveWarehouseShelf(w, s)}
                        className="text-[#94A3B8] hover:text-rose-400 cursor-pointer"
                        title="Quitar estante"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <div className="inline-flex items-center gap-1">
                    <input
                      type="text"
                      value={newShelfByWh[w.id] || ''}
                      onChange={(e) => setNewShelfByWh((prev) => ({ ...prev, [w.id]: e.target.value }))}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddWarehouseShelf(w); } }}
                      placeholder="+ Estante (ej. A-01)"
                      className="px-2 py-0.5 rounded-md bg-[#161920] text-[#F8FAFC] placeholder-[#94A3B8] text-[11px] w-32 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddWarehouseShelf(w)}
                      className="px-2 py-0.5 rounded-md bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-[11px] font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Catálogos */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[#161920] space-y-2.5">
          <label className="block text-xs font-bold text-[#F8FAFC]">Categorías de Productos</label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="Nueva categoría..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1E222B] text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => {
                if (!newCat.trim()) return;
                void persistConfig({ ...config, categorias: [...config.categorias, newCat.trim()] });
                setNewCat('');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#0284C7] text-white font-bold cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {config.categorias.map((c) => (
              <span key={c} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#262B38] text-[#F8FAFC]">
                {c}
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'categoria', idOrValue: c, label: c })}
                  className="text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#161920] space-y-2.5">
          <label className="block text-xs font-bold text-[#F8FAFC]">Unidades de Medida</label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value)}
              placeholder="Ej. rollo, kit..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1E222B] text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => {
                if (!newUnit.trim()) return;
                void persistConfig({ ...config, unidades: [...config.unidades, newUnit.trim()] });
                setNewUnit('');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#0284C7] text-white font-bold cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {config.unidades.map((u) => (
              <span key={u} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#262B38] text-[#F8FAFC]">
                {u}
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'unidad', idOrValue: u, label: u })}
                  className="text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#161920] space-y-2.5">
          <label className="block text-xs font-bold text-[#F8FAFC]">Motivos de Baja y Ajuste</label>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newMotivo}
              onChange={(e) => setNewMotivo(e.target.value)}
              placeholder="Nuevo motivo..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#1E222B] text-[#F8FAFC]"
            />
            <button
              type="button"
              onClick={() => {
                if (!newMotivo.trim()) return;
                void persistConfig({ ...config, motivosBajaAjuste: [...config.motivosBajaAjuste, newMotivo.trim()] });
                setNewMotivo('');
              }}
              className="px-2.5 py-1.5 rounded-lg bg-[#0284C7] text-white font-bold cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {config.motivosBajaAjuste.map((m) => (
              <span key={m} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#262B38] text-[#F8FAFC]">
                {m}
                <button
                  type="button"
                  onClick={() => setDeleteTarget({ kind: 'motivo', idOrValue: m, label: m })}
                  className="text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Parámetros Globales */}
      <div className="p-4 rounded-xl bg-[#161920] space-y-3">
        <span className="block text-xs font-bold text-[#F8FAFC]">Parámetros Globales de Inventario</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Días Alerta Calibración</label>
            <input
              type="number"
              value={config.diasAlertaCalibracion}
              onChange={(e) => setConfig({ ...config, diasAlertaCalibracion: Number(e.target.value || 30) })}
              className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Prefijo Remisiones</label>
            <input
              type="text"
              value={config.prefijoRemisiones}
              onChange={(e) => setConfig({ ...config, prefijoRemisiones: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Prefijo Bajas</label>
            <input
              type="text"
              value={config.prefijoBajas}
              onChange={(e) => setConfig({ ...config, prefijoBajas: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-[#94A3B8] mb-1">Prefijo Ajustes</label>
            <input
              type="text"
              value={config.prefijoAjustes}
              onChange={(e) => setConfig({ ...config, prefijoAjustes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-[#1E222B] text-[#F8FAFC]"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void persistConfig(config)}
            className="px-4 py-2 rounded-xl bg-[#F97316] hover:bg-[#F97316]/90 text-white font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save size={14} /> Guardar Parámetros
          </button>
        </div>
      </div>

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Confirmar Eliminación"
        itemName={deleteTarget?.label || ''}
        description="Esta acción eliminará el registro de la configuración de Inventario."
        confirmText="Eliminar"
        requireConfirmWord={true}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
