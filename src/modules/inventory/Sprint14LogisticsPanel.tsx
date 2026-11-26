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

const WAREHOUSE_TYPES: WarehouseType[] = [
  'Central',
  'Taller',
  'Proyecto/Obra',
  'Móvil/Camioneta',
  'Cuarentena',
  'RESPEL',
];

export const Sprint14LogisticsPanel: React.FC = () => {
  const { currentUser, notify, products, partners } = useErp();
  const [tab, setTab] = useState<'bodegas' | 'importaciones' | 'qc_otif'>('bodegas');

  // Bodegas y Traslados (Firestore en tiempo real)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [whName, setWhName] = useState('');
  const [whType, setWhType] = useState<WarehouseType>('Proyecto/Obra');
  const [whLoc, setWhLoc] = useState('');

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
    const u1 = subscribeGranularCollection<Warehouse>('warehouses', (list) => {
      setWarehouses(list);
      if (list.length > 0 && !trFrom) setTrFrom(list[0].id);
      if (list.length > 1 && !trTo) setTrTo(list[1].id);
    });
    const u2 = subscribeGranularCollection<WarehouseTransfer>('warehouse_transfers', setTransfers);
    const u3 = subscribeGranularCollection<OemImportShipment>('import_shipments', setShipments);
    const u4 = subscribeGranularCollection<SupplierEvaluation>('supplier_evaluations', setEvals);
    const u5 = subscribeGranularCollection<QcQuarantineRecord>('qc_quarantine', setQcRecords);
    return () => { u1(); u2(); u3(); u4(); u5(); };
  }, []);

  const handleAddWarehouse = async () => {
    if (!whName.trim()) return;
    const next: Warehouse = {
      id: `wh-${Date.now()}`,
      code: `BOD-${String(warehouses.length + 1).padStart(2, '0')}`,
      name: whName.trim(),
      type: whType,
      location: whLoc.trim() || 'Colombia',
      active: true,
    };
    await saveGranularRecord('warehouses', next, currentUser?.name, 'CREAR_BODEGA');
    setWhName('');
    setWhLoc('');
    notify('success', 'Multi-Bodega', `Bodega ${next.name} (${next.type}) guardada en la nube.`);
  };

  const handleAddTransfer = async () => {
    if (!trSku.trim() || trQty <= 0) return;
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
    await saveGranularRecord('warehouse_transfers', next, currentUser?.name, 'CREAR_TRASLADO');
    setTrSku('');
    setTrQty(0);
    notify('success', 'Traslado', `${next.transferNumber} guardado en estado solicitado.`);
  };

  const advanceTransfer = async (id: string) => {
    const tr = transfers.find((t) => t.id === id);
    if (!tr) return;
    if (tr.status === 'solicitado') {
      await saveGranularRecord('warehouse_transfers', { ...tr, status: 'en_transito' }, currentUser?.name);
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
    await saveGranularRecord('import_shipments', rec, currentUser?.name, 'REGISTRAR_LANDED_COST');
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
    await saveGranularRecord('qc_quarantine', rec, currentUser?.name, isReleased ? 'LIBERAR_QC' : 'CUARENTENA_QC');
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

  const handleReleaseQc = async (q: QcQuarantineRecord) => {
    const certRef = window.prompt('Ingresa la referencia del Certificado 3.1 o Calibración para liberar QC:', q.cert31OrCalibrationRef || '');
    if (!certRef || !certRef.trim()) return;
    const updated: QcQuarantineRecord = {
      ...q,
      cert31OrCalibrationRef: certRef.trim(),
      released: true,
      releasedAt: new Date().toISOString(),
    };
    await saveGranularRecord('qc_quarantine', updated, currentUser?.name, 'LIBERAR_QC');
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
  };

  const handleAddEval = async () => {
    if (!evSupplier.trim()) return;
    await saveGranularRecord('supplier_evaluations', {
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
    <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <h3 className="text-sm font-extrabold text-slate-800">
          Logística Multi-Bodega, Landed Cost OEM & Compuerta QC
        </h3>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab('bodegas')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'bodegas' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <WarehouseIcon size={13} /> Multi-Bodega & Traslados
          </button>
          <button
            type="button"
            onClick={() => setTab('importaciones')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'importaciones' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <Ship size={13} /> Importaciones & Landed Cost
          </button>
          <button
            type="button"
            onClick={() => setTab('qc_otif')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'qc_otif' ? 'bg-[#0B1E38] text-white' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <ShieldCheck size={13} /> Compuerta QC & OTIF
          </button>
        </div>
      </div>

      {tab === 'bodegas' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-slate-700 uppercase">Bodegas Activas ({warehouses.length})</h4>
            <div className="grid grid-cols-3 gap-2">
              <input
                value={whName}
                placeholder="Nombre bodega..."
                onChange={(e) => setWhName(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs"
              />
              <select
                value={whType}
                onChange={(e) => setWhType(e.target.value as WarehouseType)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold"
              >
                {WAREHOUSE_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddWarehouse}
                className="px-3 py-1.5 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer"
              >
                + Bodega
              </button>
            </div>
            <div className="space-y-1.5">
              {warehouses.map((w) => (
                <div key={w.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
                  <span className="font-bold text-slate-800">{w.code} — {w.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold text-[10px]">{w.type}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-slate-700 uppercase flex items-center gap-1.5">
              <ArrowLeftRight size={13} /> Traslados entre Bodegas
            </h4>
            <div className="grid grid-cols-4 gap-2">
              <select value={trFrom} onChange={(e) => setTrFrom(e.target.value)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs">
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <select value={trTo} onChange={(e) => setTrTo(e.target.value)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs">
                {warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
              <input value={trSku} placeholder="SKU / Ítem" onChange={(e) => setTrSku(e.target.value)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs" />
              <div className="flex gap-1">
                <input type="number" value={trQty || ''} placeholder="Cant." onChange={(e) => setTrQty(Number(e.target.value) || 0)} className="w-16 px-2 py-1.5 rounded-xl border border-slate-200 text-xs" />
                <button type="button" onClick={handleAddTransfer} className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold cursor-pointer">
                  <Plus size={13} />
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              {transfers.map((t) => (
                <div key={t.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex items-center justify-between">
                  <span className="font-bold text-slate-800">{t.transferNumber}: {t.sku} (x{t.quantity})</span>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px] uppercase">{t.status}</span>
                    {t.status !== 'recibido' && (
                      <button type="button" onClick={() => advanceTransfer(t.id)} className="px-2 py-1 bg-[#0B1E38] text-white rounded-lg text-[10px] font-bold cursor-pointer">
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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <input value={bl} placeholder="BL / AWB" onChange={(e) => setBl(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <select value={impSupplier} onChange={(e) => setImpSupplier(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white">
              <option value="">Proveedor OEM...</option>
              {partners.filter((p) => p.type === 'supplier' || p.type === 'both').map((p) => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
            <input value={impSku} placeholder="SKU OEM" onChange={(e) => setImpSku(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input value={hsCode} placeholder="Partida Arancelaria" onChange={(e) => setHsCode(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={impQty || ''} placeholder="Cantidad" onChange={(e) => setImpQty(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={fobUsd || ''} placeholder="FOB Total (USD)" onChange={(e) => setFobUsd(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={freightUsd || ''} placeholder="Flete Intl (USD)" onChange={(e) => setFreightUsd(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={insuranceUsd || ''} placeholder="Seguro Intl (USD)" onChange={(e) => setInsuranceUsd(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={tariffCop || ''} placeholder="Arancel (COP)" onChange={(e) => setTariffCop(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={importVatCop || ''} placeholder="IVA Importación (COP)" onChange={(e) => setImportVatCop(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={customsBrokerCop || ''} placeholder="Agente Aduanero (COP)" onChange={(e) => setCustomsBrokerCop(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
            <input type="number" value={localCop || ''} placeholder="Flete Local (COP)" onChange={(e) => setLocalCop(Number(e.target.value) || 0)} className="px-3 py-2 rounded-xl border border-slate-200 text-xs" />
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={handleAddShipment} className="px-4 py-2 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">
              Calcular Landed Cost & Promedio Ponderado
            </button>
          </div>
          <div className="space-y-1.5">
            {shipments.map((s) => (
              <div key={s.id} className="p-3 rounded-xl border border-slate-200 text-xs flex flex-wrap justify-between gap-2">
                <span className="font-extrabold text-slate-800">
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
            <h4 className="text-xs font-extrabold text-slate-700 uppercase">Compuerta QC / Cuarentena (Certificado 3.1)</h4>
            <div className="grid grid-cols-4 gap-2">
              <input value={qcSku} placeholder="SKU" onChange={(e) => setQcSku(e.target.value)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs" />
              <input type="number" value={qcQty || ''} placeholder="Cant." onChange={(e) => setQcQty(Number(e.target.value) || 0)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs" />
              <input value={qcCert} placeholder="Ref. Cert 3.1 / Calib." onChange={(e) => setQcCert(e.target.value)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs" />
              <button type="button" onClick={handleAddQc} className="px-2 py-1.5 bg-[#00668F] text-white rounded-xl text-xs font-bold cursor-pointer">Registrar</button>
            </div>
            {qcRecords.map((q) => (
              <div key={q.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between items-center gap-2">
                <span className="font-bold text-slate-800">{q.sku} (x{q.quantity})</span>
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
            <h4 className="text-xs font-extrabold text-slate-700 uppercase">Evaluación Periódica Proveedores (OTIF / Calidad)</h4>
            <div className="grid grid-cols-4 gap-2">
              <input value={evSupplier} placeholder="Proveedor" onChange={(e) => setEvSupplier(e.target.value)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs" />
              <input type="number" value={evOtif || ''} placeholder="OTIF %" onChange={(e) => setEvOtif(Number(e.target.value) || 0)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs" />
              <input type="number" value={evQual || ''} placeholder="Calidad 1-5" onChange={(e) => setEvQual(Number(e.target.value) || 0)} className="px-2 py-1.5 rounded-xl border border-slate-200 text-xs" />
              <button type="button" onClick={handleAddEval} className="px-2 py-1.5 bg-[#0B1E38] text-white rounded-xl text-xs font-bold cursor-pointer">Evaluar</button>
            </div>
            {evals.map((e) => (
              <div key={e.id} className="p-2.5 rounded-xl border border-slate-200 text-xs flex justify-between">
                <span className="font-bold text-slate-800">{e.supplierName}</span>
                <span className="font-bold text-[#00668F]">OTIF: {e.otifPct}% | Calidad: {e.qualityScore}/5</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
