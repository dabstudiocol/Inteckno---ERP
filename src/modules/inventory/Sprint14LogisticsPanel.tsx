import React, { useState, useEffect } from 'react';
import {
  subscribeGranularCollection,
  saveGranularRecord,
  confirmWarehouseTransferAtomic,
  recordKardexAndStockAtomic,
} from '../../core/services/bloqueB2Repositories';
import {
  Warehouse as WarehouseIcon,
  ArrowLeftRight,
  Ship,
  ShieldCheck,
  Plus,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  Warehouse,
  WarehouseType,
  WarehouseTransfer,
  OemImportShipment,
  QcQuarantineRecord,
  SupplierEvaluation,
} from '../../types';
import { useErp } from '../../core/storage/erpStore';
import { formatCOP, getStoredTRM } from '../../core/services/trmService';
import { calculateOemLandedCost, calculateWeightedAverageCostCOP } from '../../core/services/inventoryCostEngine';
import { useModuleCatalog } from '../../core/services/moduleConfigService';
import { COLECCIONES_V3 } from '../../core/services/spanishSchemaV3';
import { CreatableSelect } from '../../components/common/CreatableSelect';

const WAREHOUSE_TYPES: WarehouseType[] = [
  'Central',
  'Taller',
  'Proyecto/Obra',
  'Móvil/Camioneta',
  'Cuarentena',
  'RESPEL',
];

export const Sprint14LogisticsPanel: React.FC<{ onOpenSettings?: () => void }> = ({ onOpenSettings }) => {
  const { currentUser, notify, products, partners } = useErp();
  const catalogWarehouses = useModuleCatalog('inventario', 'warehouses');
  const [tab, setTab] = useState<'bodegas' | 'importaciones' | 'qc_otif'>('bodegas');

  // Bodegas y Traslados (Firestore en tiempo real)
  const [firestoreWarehouses, setFirestoreWarehouses] = useState<Warehouse[]>([]);
  const warehouses = React.useMemo(() => {
    const WAREHOUSE_TYPE_BY_CODE: Record<string, string> = {
      'BOD-MED-01': 'Central',
      'TAL-GBL-02': 'Taller',
      'BOD-METRO-03': 'Obra',
      'BOD-BOL-04': 'Internacional',
      'BOD-RD-05': 'Internacional',
      'BOD-MOV-06': 'Móvil',
    };
    const map = new Map<string, any>();
    catalogWarehouses.forEach((cw: any) => {
      const code = cw.value || cw.code || cw.id;
      map.set(code, {
        id: code,
        code,
        name: cw.label || cw.name || code,
        type: cw.tipo || cw.type || WAREHOUSE_TYPE_BY_CODE[code] || 'Bodega',
      });
    });
    firestoreWarehouses.forEach((fw: any) => {
      const code = fw.code || fw.id;
      const existing = map.get(code) || {};
      map.set(code, {
        ...existing,
        ...fw,
        code,
        type: fw.tipo || fw.type || existing.type || WAREHOUSE_TYPE_BY_CODE[code] || 'Bodega',
      });
    });
    return Array.from(map.values());
  }, [catalogWarehouses, firestoreWarehouses]);

  const [transfers, setTransfers] = useState<WarehouseTransfer[]>([]);
  const [trFrom, setTrFrom] = useState('');
  const [trTo, setTrTo] = useState('');
  const [trSku, setTrSku] = useState('');
  const [trQty, setTrQty] = useState<number>(0);

  // Importaciones OEM Landed Cost
  const [shipments, setShipments] = useState<OemImportShipment[]>([]);
  const [bl, setBl] = useState('');
  const [impSupplier, setImpSupplier] = useState('');
  const [impSku, setImpSku] = useState('');
  const [hsCode, setHsCode] = useState('');
  const [impQty, setImpQty] = useState<number>(0);
  const [fobUsd, setFobUsd] = useState<number>(0);
  const [freightUsd, setFreightUsd] = useState<number>(0);
  const [insuranceUsd, setInsuranceUsd] = useState<number>(0);
  const [tariffCop, setTariffCop] = useState<number>(0);
  const [importVatCop, setImportVatCop] = useState<number>(0);
  const [customsBrokerCop, setCustomsBrokerCop] = useState<number>(0);
  const [localCop, setLocalCop] = useState<number>(0);

  // Compuerta QC & Evaluación OTIF
  const [qcRecords, setQcRecords] = useState<QcQuarantineRecord[]>([]);
  const [qcSku, setQcSku] = useState('');
  const [qcQty, setQcQty] = useState<number>(0);
  const [qcCert, setQcCert] = useState('');

  const [evals, setEvals] = useState<SupplierEvaluation[]>([]);
  const [evSupplier, setEvSupplier] = useState('');
  const [evOtif, setEvOtif] = useState<number>(0);
  const [evQual, setEvQual] = useState<number>(5);

  useEffect(() => {
    const u1 = subscribeGranularCollection<Warehouse>(COLECCIONES_V3.bodegas, (list) => {
      setFirestoreWarehouses(list);
      if (list.length > 0 && !trFrom) setTrFrom(list[0].id);
      if (list.length > 1 && !trTo) setTrTo(list[1].id);
    });
    const u2 = subscribeGranularCollection<WarehouseTransfer>(COLECCIONES_V3.trasladosBodega, setTransfers);
    const u3 = subscribeGranularCollection<OemImportShipment>(COLECCIONES_V3.importaciones, setShipments);
    const u4 = subscribeGranularCollection<SupplierEvaluation>(COLECCIONES_V3.evaluacionesProveedores, setEvals);
    const u5 = subscribeGranularCollection<QcQuarantineRecord>(COLECCIONES_V3.cuarentenaCalidad, setQcRecords);
    return () => { u1(); u2(); u3(); u4(); u5(); };
  }, []);

  const handleAddTransfer = async () => {
    if (!trSku.trim() || trQty <= 0) return;
    const prod = products.find((p) => p.sku.toLowerCase() === trSku.trim().toLowerCase());
    if (!prod) {
      notify('urgent', 'Producto no encontrado', 'Selecciona un producto válido del catálogo.');
      return;
    }
    if (trQty > (prod.availableStock ?? 0)) {
      notify('urgent', 'Stock Insuficiente', `Stock disponible de ${prod.sku}: ${prod.availableStock ?? 0} ${prod.unit}. No puedes trasladar ${trQty}.`);
      return;
    }
    const next: WarehouseTransfer = {
      id: `tr-${Date.now()}`,
      transferNumber: `TR-${String(transfers.length + 1).padStart(3, '0')}`,
      fromWarehouseId: trFrom,
      toWarehouseId: trTo,
      sku: trSku.trim(),
      productName: trSku.trim(),
      quantity: trQty,
      status: 'solicitado',
      requestedBy: currentUser?.name || 'Almacén',
      createdAt: new Date().toISOString(),
    };
    await saveGranularRecord(COLECCIONES_V3.trasladosBodega, next, currentUser?.name, 'CREAR_TRASLADO');
    setTrSku('');
    setTrQty(0);
    notify('success', 'Traslado', `${next.transferNumber} guardado en estado solicitado.`);
  };

  const advanceTransfer = async (id: string) => {
    const tr = transfers.find((t) => t.id === id);
    if (!tr) return;
    if (tr.status === 'solicitado') {
      await saveGranularRecord(COLECCIONES_V3.trasladosBodega, { ...tr, status: 'en_transito' }, currentUser?.name);
    } else if (tr.status === 'en_transito') {
      await confirmWarehouseTransferAtomic({
        transferId: tr.id,
        fromWarehouseId: tr.fromWarehouseId,
        toWarehouseId: tr.toWarehouseId,
        sku: tr.sku,
        quantity: tr.quantity,
        actorName: currentUser?.name || 'Almacén',
      });
      notify('success', 'Traslado Recibido', `${tr.transferNumber} recibido con asiento en Kardex.`);
    }
  };

  const handleAddShipment = async () => {
    if (!bl.trim() || impQty <= 0) return;
    const trm = getStoredTRM();
    const { totalLandedCostCOP, unitLandedCostCOP } = calculateOemLandedCost({
      fobUsd,
      freightUsd,
      insuranceUsd,
      trm,
      tariffCop,
      importVatCop,
      customsBrokerCop,
      localFreightCop: localCop,
      unitsReceived: impQty,
    });
    const cleanSku = impSku.trim() || 'SKU-OEM';
    const existingProd = products.find((p) => p.sku.toLowerCase() === cleanSku.toLowerCase());
    const weightedAvgCostCOP = calculateWeightedAverageCostCOP({
      prevQty: existingProd?.realStock || 0,
      prevUnitCostCOP: existingProd?.costPriceCOP || 0,
      incomingQty: impQty,
      incomingUnitCostCOP: unitLandedCostCOP,
    });
    const supplierLabel = impSupplier.trim() || 'OEM Internacional';

    const rec: OemImportShipment = {
      id: `imp-${Date.now()}`,
      blOrAwb: bl.trim(),
      supplierName: supplierLabel,
      sku: cleanSku,
      hsCode: hsCode.trim() || undefined,
      quantity: impQty,
      fobTotalUSD: fobUsd,
      intlFreightUSD: freightUsd,
      insuranceUSD: insuranceUsd,
      customsTariffCOP: tariffCop,
      importVatCOP: importVatCop,
      customsBrokerCOP: customsBrokerCop,
      localFreightCOP: localCop,
      trm,
      totalLandedCostCOP,
      unitLandedCostCOP,
      weightedAvgCostCOP,
      createdAt: new Date().toISOString(),
    };
    await saveGranularRecord(COLECCIONES_V3.importaciones, rec, currentUser?.name, 'REGISTRAR_LANDED_COST');
    await recordKardexAndStockAtomic({
      warehouseId: warehouses[0]?.id || 'wh-central',
      sku: rec.sku,
      productId: existingProd?.id,
      productName: existingProd?.name || rec.sku,
      deltaQty: rec.quantity,
      unitCost: weightedAvgCostCOP,
      type: 'ENTRADA_LANDED_COST',
      referenceId: rec.id,
      actorName: currentUser?.name || 'Almacén',
      actorUserId: currentUser?.id,
    });
    setBl('');
    setImpSupplier('');
    setImpSku('');
    setHsCode('');
    setImpQty(0);
    setFobUsd(0);
    setFreightUsd(0);
    setInsuranceUsd(0);
    setTariffCop(0);
    setImportVatCop(0);
    setCustomsBrokerCop(0);
    setLocalCop(0);
    notify(
      'success',
      'Landed Cost OEM',
      `Unitario importación: ${formatCOP(unitLandedCostCOP)} | Promedio ponderado: ${formatCOP(weightedAvgCostCOP)}`
    );
  };

  const handleAddQc = async () => {
    if (!qcSku.trim() || qcQty <= 0) return;
    const isReleased = Boolean(qcCert.trim());
    const rec: QcQuarantineRecord = {
      id: `qc-${Date.now()}`,
      sku: qcSku.trim(),
      productName: qcSku.trim(),
      quantity: qcQty,
      cert31OrCalibrationRef: qcCert.trim(),
      released: isReleased,
      releasedAt: isReleased ? new Date().toISOString() : undefined,
    };
    await saveGranularRecord(COLECCIONES_V3.cuarentenaCalidad, rec, currentUser?.name, isReleased ? 'LIBERAR_QC' : 'CUARENTENA_QC');
    if (isReleased) {
      await recordKardexAndStockAtomic({
        warehouseId: warehouses[0]?.id || 'wh-central',
        sku: rec.sku,
        productName: rec.productName,
        deltaQty: rec.quantity,
        type: 'LIBERACION_QC',
        referenceId: rec.id,
        actorName: currentUser?.name || 'Calidad / Almacén',
        actorUserId: currentUser?.id,
      });
    }
    setQcSku('');
    setQcQty(0);
    setQcCert('');
    notify('success', 'Compuerta QC', isReleased ? 'Registro QC liberado e ingresado a stock.' : 'Registro ingresado en cuarentena QC.');
  };

  const [releasingQc, setReleasingQc] = useState<QcQuarantineRecord | null>(null);
  const [releaseCertRef, setReleaseCertRef] = useState('');

  const handleReleaseQc = (q: QcQuarantineRecord) => {
    setReleasingQc(q);
    setReleaseCertRef(q.cert31OrCalibrationRef || '');
  };

  const handleConfirmReleaseQc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!releasingQc || !releaseCertRef.trim()) return;
    const updated: QcQuarantineRecord = {
      ...releasingQc,
      cert31OrCalibrationRef: releaseCertRef.trim(),
      released: true,
      releasedAt: new Date().toISOString(),
    };
    await saveGranularRecord(COLECCIONES_V3.cuarentenaCalidad, updated, currentUser?.name, 'LIBERAR_QC');
    await recordKardexAndStockAtomic({
      warehouseId: warehouses[0]?.id || 'wh-central',
      sku: updated.sku,
      productName: updated.productName,
      deltaQty: updated.quantity,
      type: 'LIBERACION_QC',
      referenceId: updated.id,
      actorName: currentUser?.name || 'Calidad / Almacén',
      actorUserId: currentUser?.id,
    });
    notify('success', 'Liberación QC', `${updated.sku} (x${updated.quantity}) liberado con certificado ${updated.cert31OrCalibrationRef}.`);
    setReleasingQc(null);
    setReleaseCertRef('');
  };

  const handleAddEval = async () => {
    if (!evSupplier.trim()) return;
    await saveGranularRecord(COLECCIONES_V3.evaluacionesProveedores, {
      id: `ev-${Date.now()}`,
      supplierName: evSupplier.trim(),
      otifPct: evOtif,
      qualityScore: evQual,
      evaluatedAt: new Date().toISOString(),
    }, currentUser?.name, 'EVALUAR_PROVEEDOR');
    setEvSupplier('');
    setEvOtif(0);
  };

  return (
    <div className="bg-[#1E222B] rounded-2xl   p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2   pb-3">
        <h3 className="text-sm font-extrabold text-[#F8FAFC]">
          Logística Multi-Bodega, Landed Cost OEM & Compuerta QC
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab('bodegas')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'bodegas' ? 'bg-[#161920] text-white' : 'bg-[#262B38] text-[#94A3B8]'
            }`}
          >
            <WarehouseIcon size={13} /> Multi-Bodega & Traslados
          </button>
          <button
            type="button"
            onClick={() => setTab('importaciones')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'importaciones' ? 'bg-[#161920] text-white' : 'bg-[#262B38] text-[#94A3B8]'
            }`}
          >
            <Ship size={13} /> Importaciones & Landed Cost
          </button>
          <button
            type="button"
            onClick={() => setTab('qc_otif')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'qc_otif' ? 'bg-[#161920] text-white' : 'bg-[#262B38] text-[#94A3B8]'
            }`}
          >
            <ShieldCheck size={13} /> Compuerta QC & OTIF
          </button>
        </div>
      </div>

      {tab === 'bodegas' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold text-[#F8FAFC] uppercase">Bodegas Activas ({warehouses.length})</h4>
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="px-3 py-1.5 bg-[#0284C7] hover:bg-[#0284C7]/90 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Administrar Bodegas
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {warehouses.map((w) => (
                <div key={w.id} className="p-2.5 rounded-xl bg-[#161920] text-xs flex justify-between">
                  <span className="font-bold text-[#F8FAFC]">{w.code} — {w.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#262B38] text-[#94A3B8] font-bold text-[10px]">
                    {(w as any).tipo || (w as any).categoria || (w as any).clasificacion || w.type || 'Bodega'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-slate-200 uppercase flex items-center gap-1.5">
              <ArrowLeftRight size={13} /> Traslados entre Bodegas
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
              <div>
                <CreatableSelect
                  label="Bodega Origen"
                  value={trFrom}
                  onChange={(val) => setTrFrom(val)}
                  options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
                  placeholder="Origen..."
                  allowCreate={false}
                />
              </div>
              <div>
                <CreatableSelect
                  label="Bodega Destino"
                  value={trTo}
                  onChange={(val) => setTrTo(val)}
                  options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
                  placeholder="Destino..."
                  allowCreate={false}
                />
              </div>
              <div>
                <CreatableSelect
                  label="Producto / SKU"
                  value={trSku}
                  onChange={(val) => setTrSku(val)}
                  options={products.map((p) => ({ value: p.sku, label: `${p.sku} — ${p.name}` }))}
                  placeholder="Seleccionar artículo..."
                  allowCreate={false}
                />
              </div>
              <div className="flex gap-1 items-end">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1">Cant.</label>
                  {(() => {
                    const selectedProd = products.find((p) => p.sku.toLowerCase() === trSku.trim().toLowerCase());
                    const maxDisp = selectedProd?.availableStock;
                    const exceeds = selectedProd !== undefined && trQty > (maxDisp ?? 0);
                    return (
                      <>
                        <input
                          type="number"
                          min="1"
                          max={maxDisp}
                          value={trQty || ''}
                          placeholder="0"
                          onChange={(e) => setTrQty(Number(e.target.value) || 0)}
                          className={`w-full px-2 py-1.5 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs ${exceeds ? 'ring-1 ring-rose-500' : ''}`}
                        />
                        {selectedProd && (
                          <span className={`block text-[10px] mt-0.5 ${exceeds ? 'text-rose-400 font-bold' : 'text-[#94A3B8]'}`}>
                            Disp: {maxDisp ?? 0} {selectedProd.unit}
                          </span>
                        )}
                      </>
                    );
                  })()}
                </div>
                <button
                  type="button"
                  onClick={handleAddTransfer}
                  disabled={(() => {
                    const selectedProd = products.find((p) => p.sku.toLowerCase() === trSku.trim().toLowerCase());
                    return selectedProd !== undefined && trQty > (selectedProd.availableStock ?? 0);
                  })()}
                  className="px-2.5 py-1.5 bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  <Plus size={13} />
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              {transfers.map((t) => (
                <div key={t.id} className="p-2.5 rounded-xl   text-xs flex items-center justify-between">
                  <span className="font-bold text-[#F8FAFC]">{t.transferNumber}: {t.sku} (x{t.quantity})</span>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px] uppercase">{t.status}</span>
                    {t.status !== 'recibido' && (
                      <button type="button" onClick={() => advanceTransfer(t.id)} className="px-2 py-1 bg-[#161920] text-white rounded-lg text-[10px] font-bold cursor-pointer">
                        Avanzar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'importaciones' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Referencia / BL o AWB</label>
              <input value={bl} placeholder="BL / AWB" onChange={(e) => setBl(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <CreatableSelect
                label="Proveedor OEM"
                value={impSupplier}
                onChange={(val) => setImpSupplier(val)}
                options={partners
                  .filter((p) => p.type === 'supplier' || p.type === 'both')
                  .map((p) => ({ value: p.name, label: p.name }))}
                placeholder="Proveedor OEM..."
                allowCreate={false}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">SKU OEM</label>
              <input value={impSku} placeholder="SKU OEM" onChange={(e) => setImpSku(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Partida Arancelaria</label>
              <input value={hsCode} placeholder="Partida Arancelaria" onChange={(e) => setHsCode(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Cantidad Recibida</label>
              <input type="number" value={impQty || ''} placeholder="0" onChange={(e) => setImpQty(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Valor FOB Total (USD)</label>
              <input type="number" value={fobUsd || ''} placeholder="0" onChange={(e) => setFobUsd(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Flete Internacional (USD)</label>
              <input type="number" value={freightUsd || ''} placeholder="0" onChange={(e) => setFreightUsd(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Seguro Internacional (USD)</label>
              <input type="number" value={insuranceUsd || ''} placeholder="0" onChange={(e) => setInsuranceUsd(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Arancel ($ COP)</label>
              <input type="number" value={tariffCop || ''} placeholder="0" onChange={(e) => setTariffCop(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">IVA Importación ($ COP)</label>
              <input type="number" value={importVatCop || ''} placeholder="0" onChange={(e) => setImportVatCop(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Agente Aduanero ($ COP)</label>
              <input type="number" value={customsBrokerCop || ''} placeholder="0" onChange={(e) => setCustomsBrokerCop(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1">Flete Local ($ COP)</label>
              <input type="number" value={localCop || ''} placeholder="0" onChange={(e) => setLocalCop(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={handleAddShipment} className="px-4 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">
              Calcular Landed Cost & Promedio Ponderado
            </button>
          </div>
          <div className="space-y-1.5">
            {shipments.map((s) => (
              <div key={s.id} className="p-3 rounded-xl   text-xs flex flex-wrap justify-between gap-2">
                <span className="font-extrabold text-[#F8FAFC]">
                  BL/AWB: {s.blOrAwb} — {s.supplierName} — {s.sku} (x{s.quantity}){s.hsCode ? ` • P.A. ${s.hsCode}` : ''}
                </span>
                <span className="font-bold text-emerald-700">
                  Landed Total: {formatCOP(s.totalLandedCostCOP)} | Unitario: {formatCOP(s.unitLandedCostCOP)}
                  {s.weightedAvgCostCOP ? ` | Prom. Pond.: ${formatCOP(s.weightedAvgCostCOP)}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'qc_otif' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-[#F8FAFC] uppercase">Compuerta QC / Cuarentena (Certificado 3.1)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
              <div>
                <CreatableSelect
                  label="Producto / SKU"
                  value={qcSku}
                  onChange={(val) => setQcSku(val)}
                  options={products.map((p) => ({ value: p.sku, label: `${p.sku} — ${p.name}` }))}
                  placeholder="Seleccionar producto..."
                  allowCreate={false}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1">Cantidad</label>
                <input type="number" value={qcQty || ''} placeholder="0" onChange={(e) => setQcQty(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1">Ref. Cert 3.1 / Calib.</label>
                <input value={qcCert} placeholder="Ref. Cert 3.1 / Calib." onChange={(e) => setQcCert(e.target.value)} className="w-full px-2 py-1.5 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
              </div>
              <button type="button" onClick={handleAddQc} className="px-3 py-1.5 bg-[#0284C7] text-white rounded-xl text-xs font-bold cursor-pointer">Registrar</button>
            </div>
            {qcRecords.map((q) => (
              <div key={q.id} className="p-2.5 rounded-xl   text-xs flex justify-between items-center gap-2">
                <span className="font-bold text-[#F8FAFC]">{q.sku} (x{q.quantity})</span>
                {q.released ? (
                  <span className="text-emerald-700 font-bold flex items-center gap-1"><CheckCircle2 size={13} /> Liberado ({q.cert31OrCalibrationRef})</span>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-red-600 font-bold flex items-center gap-1"><AlertTriangle size={13} /> En Cuarentena</span>
                    <button
                      type="button"
                      onClick={() => handleReleaseQc(q)}
                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] cursor-pointer"
                    >
                      Liberar QC
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-[#F8FAFC] uppercase">Evaluación Periódica Proveedores (OTIF / Calidad)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-end">
              <div>
                <CreatableSelect
                  label="Proveedor"
                  value={evSupplier}
                  onChange={(val) => setEvSupplier(val)}
                  options={partners
                    .filter((p) => p.type === 'supplier' || p.type === 'both')
                    .map((p) => ({ value: p.name, label: p.nit ? `${p.nit} — ${p.name}` : p.name }))}
                  placeholder="Seleccionar proveedor..."
                  allowCreate={false}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1">OTIF (%)</label>
                <input type="number" value={evOtif || ''} placeholder="0" onChange={(e) => setEvOtif(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1 whitespace-nowrap">Calificación (1–5)</label>
                <input type="number" min="1" max="5" value={evQual || ''} placeholder="5" onChange={(e) => setEvQual(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded-xl bg-[#161920] text-[#F8FAFC] text-xs" />
              </div>
              <button type="button" onClick={handleAddEval} className="px-3 py-1.5 bg-[#F97316] text-white rounded-xl text-xs font-bold cursor-pointer">Evaluar</button>
            </div>
            {evals.map((e) => (
              <div key={e.id} className="p-2.5 rounded-xl   text-xs flex justify-between">
                <span className="font-bold text-[#F8FAFC]">{e.supplierName}</span>
                <span className="font-bold text-[#00668F]">OTIF: {e.otifPct}% | Calidad: {e.qualityScore}/5</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {releasingQc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <form onSubmit={handleConfirmReleaseQc} className="w-full max-w-md bg-[#1E222B] rounded-2xl p-5 space-y-4">
            <div>
              <h4 className="text-sm font-bold text-[#F8FAFC]">Liberar QC — {releasingQc.sku}</h4>
              <p className="text-xs text-[#94A3B8] mt-1">Ingresa la referencia del Certificado 3.1 o Calibración para liberar QC:</p>
            </div>
            <input
              type="text"
              required
              value={releaseCertRef}
              onChange={(e) => setReleaseCertRef(e.target.value)}
              placeholder="Ej. CERT-3.1-2026-001"
              className="w-full p-2.5 rounded-xl bg-[#262B38] text-[#F8FAFC] placeholder-[#94A3B8] text-xs focus:outline-hidden"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReleasingQc(null)}
                className="px-3 py-1.5 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#94A3B8] text-xs font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={!releaseCertRef.trim()}
                className="px-3 py-1.5 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Liberar a Stock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
