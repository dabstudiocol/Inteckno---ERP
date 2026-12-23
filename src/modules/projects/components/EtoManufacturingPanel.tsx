import React, { useState, useMemo } from 'react';
import { Factory, Plus, CheckCircle2, Clock, ShoppingCart, ClipboardCheck, Trash2 } from 'lucide-react';
import { useErp } from '../../../core/storage/erpStore';
import { saveGranularRecord } from '../../../core/services/bloqueB2Repositories';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { getFirebaseDb } from '../../../core/services/firebaseClient';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';
import { ConfirmDeleteModal } from '../../../components/common/ConfirmDeleteModal';
import { CreatableSelect } from '../../../components/common/CreatableSelect';
import {
  EtoBomItem,
  EtoManufacturingOrder,
  EtoManufacturingStatus,
  EtoQcTest,
} from '../../../types/ProjectSchema';

interface EtoManufacturingPanelProps {
  projectId?: string;
  etos: EtoManufacturingOrder[];
  afcDocs?: Array<{ id: string; code: string; title: string; revision: string }>;
}

const ETO_STATUS_LABELS: Record<EtoManufacturingStatus, { label: string; color: string }> = {
  diseno: { label: 'Diseño', color: 'bg-slate-100 text-slate-700' },
  bom_pendiente: { label: 'BOM Pendiente', color: 'bg-amber-100 text-amber-800' },
  en_fabricacion: { label: 'En Fabricación', color: 'bg-sky-100 text-sky-800' },
  pruebas_fat: { label: 'Pruebas FAT', color: 'bg-indigo-100 text-indigo-800' },
  liberado: { label: 'Liberado para Despacho', color: 'bg-emerald-100 text-emerald-800' },
};

export const EtoManufacturingPanel: React.FC<EtoManufacturingPanelProps> = ({ projectId, etos, afcDocs = [] }) => {
  const { projects, products, partners, notify, navigateWithContext, currentUser } = useErp();

  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const activeProject = useMemo(
    () => projects.find((p) => p.id === (projectId || selectedProjectId)),
    [projects, projectId, selectedProjectId]
  );
  const costItems = useMemo(() => {
    const matrix = (activeProject as any)?.costMatrix;
    if (Array.isArray(matrix) && matrix.length > 0) {
      return matrix.map((m: any) => ({
        code: m.itemCode || m.code || '01',
        label: `${m.itemCode || m.code || '01'} — ${m.name || m.description || 'Partida'}`,
      }));
    }
    return [{ code: '01', label: '01 — Suministros y Mano de Obra Técnica' }];
  }, [activeProject]);
  const [selectedAfcDocCode, setSelectedAfcDocCode] = useState('');
  const [itemCode, setItemCode] = useState('');
  const [partName, setPartName] = useState('');
  const [bomRef, setBomRef] = useState('');
  const [workshopHours, setWorkshopHours] = useState<number>(0);
  const [dueDate, setDueDate] = useState('');
  const [requiresSubcontract, setRequiresSubcontract] = useState(false);

  const [bomDesc, setBomDesc] = useState('');
  const [bomQty, setBomQty] = useState<number>(0);
  const [bomUnit, setBomUnit] = useState('UND');
  const [draftBomItems, setDraftBomItems] = useState<EtoBomItem[]>([]);
  const [newQcName, setNewQcName] = useState<Record<string, string>>({});
  const [etoToDelete, setEtoToDelete] = useState<EtoManufacturingOrder | null>(null);

  const visibleEtos = useMemo(() => {
    const activeProjectId = projectId || selectedProjectId;
    const filtered = projectId
      ? etos.filter((e) => e.projectId === projectId)
      : activeProjectId
        ? etos.filter((e) => !e.projectId || e.projectId === activeProjectId)
        : etos;
    return filtered;
  }, [etos, projectId, selectedProjectId]);

  const normalizeOrder = (raw: Partial<EtoManufacturingOrder> & { id: string; partName: string; bomRef: string }): EtoManufacturingOrder => ({
    id: raw.id,
    partName: raw.partName,
    bomRef: raw.bomRef,
    projectId: raw.projectId || '',
    projectCode: raw.projectCode || '',
    itemCode: raw.itemCode,
    status: raw.status || (raw.fatPassed ? 'liberado' : 'diseno'),
    bomItems: Array.isArray(raw.bomItems) ? raw.bomItems : [],
    workshopHours: Number(raw.workshopHours) || 0,
    qcTests: Array.isArray(raw.qcTests) ? raw.qcTests : [],
    fatPassed: Boolean(raw.fatPassed),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  });

  const handleAddDraftBom = () => {
    if (!bomDesc.trim() || bomQty <= 0) return;
    setDraftBomItems((prev) => [
      ...prev,
      {
        id: `bom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description: bomDesc.trim(),
        quantity: bomQty,
        unit: bomUnit.trim() || 'UND',
      },
    ]);
    setBomDesc('');
    setBomQty(0);
  };

  const handleCreateOrder = async () => {
    const effectiveProjectId = (projectId || selectedProjectId).trim();
    const proj = projects.find((p) => p.id === effectiveProjectId);
    if (!effectiveProjectId || !proj || !partName.trim()) {
      notify('warning', 'Datos Incompletos', 'Selecciona un proyecto STC y especifica el nombre del repuesto o herramienta ETO.');
      return;
    }

    const now = new Date().toISOString();
    const newOrder: EtoManufacturingOrder = {
      id: `eto-${Date.now()}`,
      partName: partName.trim(),
      bomRef: bomRef.trim() || 'BOM-STD',
      projectId: proj.id,
      projectCode: proj.code,
      itemCode: itemCode.trim() || undefined,
      status: draftBomItems.length > 0 ? 'bom_pendiente' : 'diseno',
      bomItems: draftBomItems,
      workshopHours: Number(workshopHours) || 0,
      qcTests: [],
      fatPassed: false,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Firestore no disponible');
      const cleanOrder = JSON.parse(JSON.stringify({ ...newOrder, docScope: 'eto' }));
      await setDoc(doc(db, COLECCIONES_V3.ordenesTrabajo, newOrder.id), cleanOrder);
      if (requiresSubcontract) {
        const reqId = `solped-eto-${Date.now()}`;
        await saveGranularRecord(
          'requisitions',
          {
            id: reqId,
            code: `SOL-MAQ-${String(Date.now()).slice(-4)}`,
            projectId: proj.id,
            projectCode: proj.code,
            costCenter: proj.code,
            requesterName: currentUser?.name || currentUser?.email || 'Ingeniería ETO',
            requestDate: now.slice(0, 10),
            neededByDate: dueDate || now.slice(0, 10),
            status: 'pending',
            priority: 'alta',
            justification: `Solicitud automática de Maquila Externa para orden ETO: ${newOrder.partName} (${newOrder.bomRef})`,
            items: [
              {
                id: `item-${Date.now()}`,
                description: `Servicio de Maquila Externa — ${newOrder.partName}`,
                quantity: 1,
                unit: 'SRV',
              },
            ],
          },
          currentUser?.id,
          'CREAR_SOLPED_MAQUILA_ETO'
        );
      }
      setPartName('');
      setBomRef('');
      setItemCode('');
      setWorkshopHours(0);
      setDueDate('');
      setRequiresSubcontract(false);
      setDraftBomItems([]);
      notify(
        'success',
        'Orden ETO Creada',
        requiresSubcontract
          ? `Orden ${newOrder.partName} y solicitud de maquila creadas para ${proj.code}.`
          : `Orden ${newOrder.partName} persistida para ${proj.code}.`
      );
    } catch (err) {
      console.error('[EtoManufacturingPanel] Error creando orden ETO:', err);
      notify('urgent', 'Error al guardar', 'No se pudo persistir la orden de fabricación ETO.');
    }
  };

  const persistOrderUpdate = async (order: EtoManufacturingOrder, patch: Partial<EtoManufacturingOrder>, actionLabel: string) => {
    const updated: EtoManufacturingOrder = {
      ...order,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    try {
      const db = getFirebaseDb();
      if (!db) throw new Error('Firestore no disponible');
      const cleanUpdated = JSON.parse(JSON.stringify({ ...updated, docScope: 'eto' }));
      await setDoc(doc(db, COLECCIONES_V3.ordenesTrabajo, updated.id), cleanUpdated, { merge: true });
    } catch (err) {
      console.error(`[EtoManufacturingPanel] Error en ${actionLabel}:`, err);
      notify('urgent', 'Error de Sincronización', 'No se pudo guardar la actualización de la orden ETO.');
    }
  };

  return (
    <div className="space-y-3">
      <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
          {!projectId && (
            <div className="flex flex-col gap-0.5">
              <label className="text-[10px] font-bold text-slate-500 px-1">Proyecto *</label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="">Proyecto STC...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-0.5">
            <label className="text-[10px] font-bold text-slate-500 px-1">Ítem Presupuestal</label>
            <select
              value={itemCode}
              onChange={(e) => setItemCode(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
            >
              <option value="">Seleccionar ítem...</option>
              {costItems.map((ci) => (
                <option key={ci.code} value={ci.code}>
                  {ci.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-0.5">
            <CreatableSelect
              label="Repuesto / Herramienta ETO *"
              value={partName}
              onChange={(val) => setPartName(val)}
              options={products.map((p) => ({ id: p.name, name: `${p.sku ? `${p.sku} — ` : ''}${p.name}` }))}
              placeholder="Seleccionar o escribir repuesto..."
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <CreatableSelect
              label="Ref. BOM / Maquila"
              value={bomRef}
              onChange={(val) => setBomRef(val)}
              options={partners
                .filter((p: any) => p.type === 'supplier' || p.type === 'proveedor' || p.isSupplier)
                .map((s) => ({ id: s.name, name: `${s.nit ? `${s.nit} — ` : ''}${s.name}` }))}
              placeholder="Proveedor maquila o ref. BOM..."
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <label className="text-[10px] font-bold text-slate-500 px-1">Plano AFC</label>
            <select
              value={selectedAfcDocCode}
              onChange={(e) => {
                setSelectedAfcDocCode(e.target.value);
                if (e.target.value && !bomRef) setBomRef(e.target.value);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
            >
              <option value="">Plano AFC...</option>
              {afcDocs.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.code} — {d.title} ({d.revision})
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-0.5">
            <label className="text-[10px] font-bold text-slate-500 px-1">Horas taller</label>
            <input
              type="number"
              min="0"
              value={workshopHours || ''}
              placeholder="0"
              onChange={(e) => setWorkshopHours(Number(e.target.value) || 0)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <label className="text-[10px] font-bold text-slate-500 px-1">Fecha Compromiso</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
            />
          </div>
          <label className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={requiresSubcontract}
              onChange={(e) => setRequiresSubcontract(e.target.checked)}
              className="rounded border-slate-300 text-[#00668F]"
            />
            Requiere Maquila Externa
          </label>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[220px]">
            <CreatableSelect
              label="Insumo / Material"
              value={bomDesc}
              onChange={(val) => {
                setBomDesc(val);
                const prod = products.find((p) => p.name === val || p.sku === val);
                if (prod?.unit) setBomUnit(prod.unit);
              }}
              options={products.map((p) => ({ id: p.name, name: `${p.sku ? `${p.sku} — ` : ''}${p.name}` }))}
              placeholder="Buscar insumo en Inventario..."
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <label className="text-[10px] font-bold text-slate-500 px-1">Cantidad</label>
            <input
              type="number"
              min="0"
              value={bomQty || ''}
              onChange={(e) => setBomQty(Number(e.target.value) || 0)}
              placeholder="0"
              className="w-20 px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
          <div className="flex flex-col gap-0.5">
            <label className="text-[10px] font-bold text-slate-500 px-1">Unidad</label>
            <input
              value={bomUnit}
              onChange={(e) => setBomUnit(e.target.value)}
              placeholder="UND"
              className="w-20 px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-xs"
            />
          </div>
          <button
            type="button"
            onClick={handleAddDraftBom}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            + Ítem BOM
          </button>
          <button
            type="button"
            onClick={handleCreateOrder}
            className="px-3.5 py-1.5 bg-[#0B1E38] text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus size={14} /> Orden Fabricación ETO
          </button>
        </div>

        {draftBomItems.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {draftBomItems.map((b) => (
              <span key={b.id} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-medium text-slate-700">
                {b.description} ({b.quantity} {b.unit})
              </span>
            ))}
          </div>
        )}
      </div>

      {visibleEtos.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
          <Factory className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
          No hay órdenes de manufactura ETO registradas para este alcance.
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleEtos.map((raw) => {
            const order = normalizeOrder(raw);
            const badge = ETO_STATUS_LABELS[order.status] || ETO_STATUS_LABELS.diseno;
            return (
              <div key={order.id} className="p-3 rounded-xl border border-slate-200 text-xs space-y-2 bg-white">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <span className="font-bold text-slate-900">{order.partName}</span>
                    <span className="text-slate-500 ml-1.5">({order.bomRef})</span>
                    {order.projectCode && (
                      <span className="ml-2 px-1.5 py-0.5 rounded bg-sky-50 text-[#00668F] font-bold text-[10px]">
                        {order.projectCode}{order.itemCode ? ` • ${order.itemCode}` : ''}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.color}`}>
                      {badge.label}
                    </span>
                    <select
                      value={order.status}
                      onChange={(e) => {
                        const nextStatus = e.target.value as EtoManufacturingStatus;
                        persistOrderUpdate(
                          order,
                          { status: nextStatus, fatPassed: nextStatus === 'liberado' ? true : order.fatPassed },
                          'ACTUALIZAR_ESTADO_ETO'
                        );
                      }}
                      className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold bg-slate-50"
                    >
                      <option value="diseno">Diseño</option>
                      <option value="bom_pendiente">BOM Pendiente</option>
                      <option value="en_fabricacion">En Fabricación</option>
                      <option value="pruebas_fat">Pruebas FAT</option>
                      <option value="liberado">Liberado para Despacho</option>
                    </select>
                    {order.status !== 'liberado' && (
                      <button
                        type="button"
                        onClick={() =>
                          persistOrderUpdate(
                            order,
                            {
                              status: 'liberado',
                              fatPassed: true,
                              fatReleasedAt: new Date().toISOString(),
                              fatReleasedBy: currentUser?.name || currentUser?.email || 'Usuario',
                            } as Partial<EtoManufacturingOrder>,
                            'LIBERAR_FAT_ETO'
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 cursor-pointer flex items-center gap-1"
                      >
                        <CheckCircle2 size={12} /> Liberar FAT
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        persistOrderUpdate(
                          order,
                          {
                            fatPassed: !order.fatPassed,
                            status: !order.fatPassed ? 'liberado' : order.status === 'liberado' ? 'pruebas_fat' : order.status,
                          },
                          'TOGGLE_FAT_ETO'
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                        order.fatPassed ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      <CheckCircle2 size={12} />
                      {order.fatPassed ? 'Prueba FAT Aprobada' : 'Pendiente Prueba FAT'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEtoToDelete(order)}
                      title="Eliminar Orden ETO"
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-[11px] text-slate-600">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <Clock size={12} className="text-slate-400" />
                      Horas taller: {order.workshopHours} h
                    </span>
                    <span>BOM: {order.bomItems.length} ítem(s)</span>
                    <span>Pruebas QC: {order.qcTests.filter((t) => t.passed).length}/{order.qcTests.length} OK</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1">
                      <input
                        value={newQcName[order.id] || ''}
                        onChange={(e) => setNewQcName((prev) => ({ ...prev, [order.id]: e.target.value }))}
                        placeholder="Agregar prueba QC..."
                        className="px-2 py-1 rounded border border-slate-200 text-[11px] w-36"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const testName = (newQcName[order.id] || '').trim();
                          if (!testName) return;
                          const nextTest: EtoQcTest = {
                            id: `qc-${Date.now()}`,
                            name: testName,
                            passed: true,
                            testedAt: new Date().toISOString().split('T')[0],
                            inspector: currentUser?.name,
                          };
                          setNewQcName((prev) => ({ ...prev, [order.id]: '' }));
                          persistOrderUpdate(order, { qcTests: [...order.qcTests, nextTest] }, 'AGREGAR_QC_ETO');
                        }}
                        className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ClipboardCheck size={11} /> + QC
                      </button>
                    </div>
                    {order.projectId && (
                      <button
                        type="button"
                        onClick={() =>
                          navigateWithContext('requisitions', 'create_from_eto_bom', {
                            projectId: order.projectId,
                            etoId: order.id,
                            bomItems: order.bomItems,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-sky-50 text-[#00668F] border border-sky-200 hover:bg-sky-100 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ShoppingCart size={11} /> Solicitar BOM (SOLPED)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEtoToDelete(order)}
                      title="Eliminar Orden ETO"
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <ConfirmDeleteModal
        isOpen={Boolean(etoToDelete)}
        onClose={() => setEtoToDelete(null)}
        onConfirm={async () => {
          if (!etoToDelete) return;
          const db = getFirebaseDb();
          if (!db) return;
          await deleteDoc(doc(db, COLECCIONES_V3.ordenesTrabajo, etoToDelete.id));
          notify('success', 'Orden Eliminada', `Orden ETO ${etoToDelete.partName} eliminada.`);
          setEtoToDelete(null);
        }}
        title="Eliminar Orden ETO"
        message={`¿Deseas eliminar permanentemente la orden de manufactura "${etoToDelete?.partName || ''}"?`}
        requireConfirmWord={true}
      />
    </div>
  );
};
