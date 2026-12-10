import React, { useEffect, useState } from 'react';
import {
  X,
  Package,
  ImageOff,
  Layers,
  MapPin,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  FileText,
  ShieldAlert,
  Calendar,
  Activity,
  QrCode,
  Pencil,
  ExternalLink,
  Flame,
  Droplets,
  Boxes,
  Wind,
  Info,
  Clock,
  Scissors,
  CheckSquare,
  Truck,
  RotateCcw,
} from 'lucide-react';
import { Product, PhysicalCableSegment } from '../../../types';
import { formatCOP, formatUSD, formatTRM, getStoredTRM } from '../../../core/services/trmService';
import { getCalibrationStatus } from '../../../utils/calibrationUtils';
import { ProductDetailSecondaryTabs, ProductDetailTabType } from './ProductDetailTabs';
import { subscribeGranularCollection } from '../../../core/services/bloqueB2Repositories';
import { COLECCIONES_V3 } from '../../../core/services/spanishSchemaV3';

interface ProductDetailModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onGenerateQr: (product: Product) => void;
  onRequestWriteOff?: (product: Product, tramo?: PhysicalCableSegment) => void;
}

type TabType = ProductDetailTabType;

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  onEdit,
  onGenerateQr,
  onRequestWriteOff,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('tecnica');
  const resolvedPhotoUrl = (product as any)?.photoUrl || (product as any)?.fotoUrl || '';
  const [imgError, setImgError] = useState(false);
  const [kardexTotals, setKardexTotals] = useState<{
    countIn: number;
    totalIn: number;
    lastInDate: string;
    countOut: number;
    totalOut: number;
    lastOutDate: string;
  } | null>(null);

  useEffect(() => {
    setImgError(false);
  }, [resolvedPhotoUrl]);

  useEffect(() => {
    if (!isOpen || !product) return;
    const unsub = subscribeGranularCollection<any>(COLECCIONES_V3.movimientosKardex, (rows) => {
      const matching = (rows || []).filter(
        (m: any) => m.productoId === product.id || (product.sku && m.sku === product.sku)
      );
      let countIn = 0;
      let totalIn = 0;
      let lastInDate = '';
      let countOut = 0;
      let totalOut = 0;
      let lastOutDate = '';
      matching.forEach((m: any) => {
        const qty = Math.abs(Number(m.cantidad || m.qty || 0));
        const tipo = String(m.tipo || m.type || '').toLowerCase();
        const rawDate = m.fecha || m.fechaMovimiento || m.createdAt || '';
        const dateStr = typeof rawDate === 'string' && rawDate ? rawDate.slice(0, 10) : '';
        if (tipo.includes('entrada') || tipo.includes('ingreso') || tipo.includes('compra') || tipo.includes('reingreso') || (tipo.includes('ajuste') && Number(m.cantidad || 0) > 0)) {
          countIn += 1;
          totalIn += qty;
          if (dateStr && (!lastInDate || dateStr > lastInDate)) lastInDate = dateStr;
        } else if (tipo.includes('salida') || tipo.includes('despacho') || tipo.includes('remision') || tipo.includes('baja') || (tipo.includes('ajuste') && Number(m.cantidad || 0) < 0)) {
          countOut += 1;
          totalOut += qty;
          if (dateStr && (!lastOutDate || dateStr > lastOutDate)) lastOutDate = dateStr;
        }
      });
      setKardexTotals({ countIn, totalIn, lastInDate, countOut, totalOut, lastOutDate });
    });
    return () => unsub();
  }, [isOpen, product?.id, product?.sku]);

  if (!isOpen || !product) return null;

  const currentTrm = getStoredTRM();
  const operativeStock = product.availableStock ?? ((product.stockFisico ?? product.realStock ?? 0) - (product.stockReservado ?? product.reservedStock ?? 0));
  const isLowStock = operativeStock <= (product.minStock || 0);

  // Total valorizado
  const totalValueCOP = operativeStock * (product.costPriceCOP || 0);
  const totalValueUSD = operativeStock * (product.costPriceUSD || 0);

  const isCableDimensional = Boolean(
    product.isDimensional ||
    product.category?.toLowerCase().includes('cable') ||
    product.category?.toLowerCase().includes('telef') ||
    (product.segmentosFisicos && product.segmentosFisicos.length > 0)
  );

  const isKitInspection = Boolean(
    product.isKit ||
    (product.kitItems && product.kitItems.length > 0) ||
    product.category?.toLowerCase().includes('kit')
  );

  const isChemicalOrLubricant = Boolean(
    product.isChemicalEND ||
    product.category?.toLowerCase().includes('quím') ||
    product.category?.toLowerCase().includes('quim') ||
    product.category?.toLowerCase().includes('lubric') ||
    product.physicalState === 'liquido' ||
    (product.lotesFEFO && product.lotesFEFO.length > 0)
  );

  // Icono según estado físico
  const getPhysicalStateBadge = (state?: string) => {
    if (!state) return null;
    const s = state.toLowerCase();
    if (s.includes('liq') || s.includes('líq')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700  ">
          <Droplets size={13} /> Líquido
        </span>
      );
    }
    if (s.includes('gas') || s.includes('vapor')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-700  ">
          <Wind size={13} /> Gas / Vapor
        </span>
      );
    }
    if (s.includes('sol') || s.includes('sól')) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700  ">
          <Boxes size={13} /> Sólido
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700  ">
        <Package size={13} /> {state}
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto pt-16 sm:pt-4">
      <div className="bg-[#1E222B] w-full max-w-3xl rounded-t-[28px] sm:rounded-2xl shadow-2xl   overflow-hidden flex flex-col max-h-[88vh] sm:max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        
        {/* ENCABEZADO CON COLOR SÓLIDO CORPORATIVO */}
        <div className="p-4 sm:p-5 bg-[#003650] text-white flex items-start justify-between gap-3 relative shrink-0">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-[#161920]/80 shrink-0">
            {resolvedPhotoUrl && !imgError ? (
              <a
                href={resolvedPhotoUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir foto en tamaño completo"
                className="group relative block w-full h-full"
              >
                <img
                  src={resolvedPhotoUrl}
                  alt={product.name}
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
                <span className="absolute inset-x-0 bottom-0 py-0.5 text-center text-[10px] font-bold bg-black/65 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  Ver foto
                </span>
              </a>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-[#161920]/70 text-[#64748B]">
                <ImageOff size={18} />
                <span className="text-[11px] font-medium">Sin foto</span>
              </div>
            )}
          </div>
          <div className="min-w-0 pr-3 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <span className="font-mono text-xs font-black px-2.5 py-0.5 rounded-md bg-[#1E222B]/20 text-white tracking-wider">
                {product.sku}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-md bg-sky-500/30 text-sky-100 font-semibold truncate max-w-[200px]">
                {product.category}
              </span>
              {product.isCriticalSpare && (
                <span className="inline-flex items-center gap-1 text-[11px] font-black px-2 py-0.5 rounded-md bg-rose-500 text-white animate-pulse">
                  <Flame size={12} /> REPUESTO CRÍTICO STC
                </span>
              )}
              {product.trackingType === 'SERIALIZADO' && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-500/30 text-indigo-100  ">
                  ACTIVO SERIALIZADO
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-xl font-bold mt-2 text-white leading-tight break-words">
              {product.name}
            </h2>
            <div className="mt-2 flex items-center gap-2 flex-wrap text-xs text-slate-300">
              {getPhysicalStateBadge(product.physicalState)}
              <span>
                Unidad: <strong className="text-white font-mono">{product.unit}</strong>
              </span>
              {(() => {
                const bodegaLabel = product.locationName || (product as any).warehouseName || '';
                const shelfLabel = product.shelf || '';
                const loc = bodegaLabel && shelfLabel
                  ? `${bodegaLabel} — ${shelfLabel}`
                  : (bodegaLabel || shelfLabel || 'Sin asignar');
                return (
                  <span className="flex items-center gap-1 text-slate-300">
                    <MapPin size={12} className="text-sky-300" />
                    <span>Ubicación:</span>
                    <strong className="text-white font-mono bg-[#1E222B]/10 px-1.5 py-0.5 rounded">{loc}</strong>
                  </span>
                );
              })()}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-[#1E222B]/10 hover:bg-[#1E222B]/20 text-white transition-colors cursor-pointer shrink-0"
            title="Cerrar ventana"
          >
            <X size={20} />
          </button>
        </div>

        {/* RESUMEN RÁPIDO: STOCK OPERATIVO VS FÍSICO */}
        <div className="bg-[#262B38] px-3 sm:px-4 py-2.5   flex items-center justify-between flex-wrap gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            <div>
              <span className="text-gray-500 block text-[9px] sm:text-[10px] uppercase font-bold">Disponible</span>
              <span className="text-xs sm:text-sm font-black text-[#00668F]">
                {operativeStock} {product.unit}
              </span>
            </div>
            <div className="  pl-2 sm:pl-4">
              <span className="text-gray-500 block text-[9px] sm:text-[10px] uppercase font-bold">Físico</span>
              <span className="text-xs sm:text-sm font-bold text-gray-700">
                {product.stockFisico ?? product.realStock ?? 0} {product.unit}
              </span>
            </div>
            <div className="  pl-2 sm:pl-4">
              <span className="text-gray-500 block text-[9px] sm:text-[10px] uppercase font-bold">Reservado</span>
              <span className="text-xs sm:text-sm font-bold text-amber-600">
                {product.stockReservado ?? product.reservedStock ?? 0} {product.unit}
              </span>
            </div>
          </div>

          <div>
            {isLowStock ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50   px-2 py-0.5 rounded-full">
                <AlertTriangle size={12} /> Stock Crítico
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50   px-2 py-0.5 rounded-full">
                <CheckCircle2 size={12} /> Nivel Óptimo
              </span>
            )}
          </div>
        </div>

        {/* SELECTOR DE PESTAÑAS (TABS) */}
        <div className="flex items-center   bg-[#1E222B] px-4 overflow-x-auto shrink-0 gap-1">
          <button
            onClick={() => setActiveTab('tecnica')}
            className={`py-2.5 px-3.5 text-xs font-bold  flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'tecnica'
                ? '] text-[#00668F]'
                : ' text-gray-500 hover:text-gray-700'
            }`}
          >
            <FileText size={14} /> Ficha Técnica & Costos
          </button>
          
          <button
            onClick={() => setActiveTab('hseq')}
            className={`py-2.5 px-3.5 text-xs font-bold  flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'hseq'
                ? '] text-[#00668F]'
                : ' text-gray-500 hover:text-gray-700'
            }`}
          >
            <Activity size={14} /> Seguridad (SST) & Calibración
          </button>

          <button
            onClick={() => setActiveTab('trazabilidad')}
            className={`py-2.5 px-3.5 text-xs font-bold  flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'trazabilidad'
                ? '] text-[#00668F]'
                : ' text-gray-500 hover:text-gray-700'
            }`}
          >
            <Clock size={14} /> Trazabilidad & Vencimiento (FEFO)
          </button>

          {isCableDimensional && (
            <button
              onClick={() => setActiveTab('dimensional')}
              className={`py-2.5 px-3.5 text-xs font-bold  flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'dimensional'
                  ? '] text-[#00668F]'
                  : ' text-gray-500 hover:text-gray-700'
              }`}
            >
              <Scissors size={14} /> Tramos de Cable
            </button>
          )}

          {isKitInspection && (
            <button
              onClick={() => setActiveTab('kit')}
              className={`py-2.5 px-3.5 text-xs font-bold  flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'kit'
                  ? '] text-[#00668F]'
                  : ' text-gray-500 hover:text-gray-700'
              }`}
            >
              <CheckSquare size={14} /> Maletín de Inspección END
            </button>
          )}
        </div>

        {/* CONTENIDO SCROLLEABLE POR PESTAÑAS */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-gray-800 flex-1">
          
          {/* PESTAÑA 1: TÉCNICA Y COSTOS */}
          {activeTab === 'tecnica' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Costos Oficiales COP / USD */}
              <div className="bg-emerald-50/50   rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <DollarSign size={15} className="text-emerald-600" /> Valorización Oficial (COP / USD)
                  </h3>
                  <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                    TRM: ${formatTRM(currentTrm)} COP / USD
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                  <div className="bg-[#1E222B] p-3 rounded-xl   shadow-xs">
                    <span className="text-[11px] font-bold text-gray-500 block uppercase">
                      Costo Unitario
                    </span>
                    <div className="mt-1">
                      <span className="text-xl font-black text-emerald-700 block">
                        {formatCOP(product.costPriceCOP)}
                      </span>
                      <span className="text-xs font-mono font-semibold text-gray-500 block mt-0.5">
                        ≈ {formatUSD(product.costPriceUSD)} USD
                      </span>
                    </div>
                  </div>

                  <div className="bg-[#1E222B] p-3 rounded-xl   shadow-xs">
                    <span className="text-[11px] font-bold text-gray-500 block uppercase">
                      Valor Total en Stock ({operativeStock} {product.unit})
                    </span>
                    <div className="mt-1">
                      <span className="text-xl font-black text-gray-900 block">
                        {formatCOP(totalValueCOP)}
                      </span>
                      <span className="text-xs font-mono font-semibold text-gray-500 block mt-0.5">
                        ≈ {formatUSD(totalValueUSD)} USD
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Especificaciones Técnicas */}
              <div className="bg-[#1E222B]   rounded-xl p-4 shadow-xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5 mb-3">
                  <FileText size={15} className="text-[#00668F]" /> Parámetros Técnicos y Documentales
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#161920]  ">
                    <span className="text-gray-400 font-medium block text-[11px]">Grupo / Familia de Repuesto:</span>
                    <span className="font-bold text-[#00668F] text-sm mt-0.5 block">
                      {product.category || 'General'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161920]">
                    <span className="text-[#94A3B8] font-medium block text-[11px] flex items-center gap-1">
                      <Calendar size={12} /> Fecha de Compra / Adquisición:
                    </span>
                    <span className="font-bold text-[#F8FAFC] text-sm mt-0.5 block">
                      {product.purchaseDate || product.purchaseYear || 'No registrado'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161920]">
                    <span className="text-[#94A3B8] font-medium block text-[11px] flex items-center gap-1">
                      <Truck size={12} className="text-emerald-500" /> Histórico de Entradas a Bodega:
                    </span>
                    <span className="font-bold font-mono text-emerald-400 text-xs mt-0.5 block">
                      {kardexTotals && kardexTotals.countIn > 0
                        ? `${kardexTotals.countIn} reg. · +${kardexTotals.totalIn} ${product.unit}${kardexTotals.lastInDate ? ` (Últ: ${kardexTotals.lastInDate})` : ''}`
                        : `0 entradas (0 ${product.unit})`}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161920]">
                    <span className="text-[#94A3B8] font-medium block text-[11px] flex items-center gap-1">
                      <RotateCcw size={12} className="text-amber-500" /> Histórico de Salidas / Despachos:
                    </span>
                    <span className="font-bold font-mono text-amber-400 text-xs mt-0.5 block">
                      {kardexTotals && kardexTotals.countOut > 0
                        ? `${kardexTotals.countOut} reg. · -${kardexTotals.totalOut} ${product.unit}${kardexTotals.lastOutDate ? ` (Últ: ${kardexTotals.lastOutDate})` : ''}`
                        : `0 salidas (0 ${product.unit})`}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161920]">
                    <span className="text-[#94A3B8] font-medium block text-[11px]">Proveedor Registrado:</span>
                    <span className="font-bold text-[#F8FAFC] text-sm mt-0.5 block">
                      {(product as any).proveedorNombre ||
                        (product as any).proveedor ||
                        (product as any).terceroNombre ||
                        product.providerName ||
                        'Sin proveedor asignado'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161920]">
                    <span className="text-[#94A3B8] font-medium block text-[11px]">Número de Serie / Lote Padre:</span>
                    <span className="font-mono font-bold text-[#F8FAFC] text-sm mt-0.5 block">
                      {product.serialNumber?.trim() ? product.serialNumber : 'Lote agregado (sin serie individual)'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161920]">
                    <span className="text-[#94A3B8] font-medium block text-[11px]">Stock Mínimo Configurado:</span>
                    <span className={`font-mono font-bold text-sm mt-0.5 block ${isLowStock ? 'text-rose-400' : 'text-[#F8FAFC]'}`}>
                      {product.minStock ?? 0} {product.unit || 'unid'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161920] sm:col-span-2">
                    <span className="text-[#94A3B8] font-medium block text-[11px]">Regla de Conversión de Unidad de Medida:</span>
                    <span className="font-semibold text-[#F8FAFC] text-sm mt-0.5 block">
                      {product.uomConversion ? (
                        `1 ${product.uomConversion.unidadDeCompra} = ${product.uomConversion.factorDeConversion} ${product.uomConversion.unidadDeConsumo}`
                      ) : (
                        `Unidad estándar: ${product.unit}`
                      )}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-[#161920] sm:col-span-2">
                    <span className="text-[#94A3B8] font-medium block text-[11px]">Observaciones:</span>
                    <span className="text-[#E2E8F0] text-xs mt-0.5 block whitespace-pre-wrap">
                      {product.observations || 'Sin observaciones registradas'}
                    </span>
                  </div>

                  {/* Enlace Ficha Técnica */}
                  <div className="p-2.5 rounded-lg bg-[#161920]   sm:col-span-2">
                    <span className="text-gray-400 font-medium block text-[11px] flex items-center gap-1">
                      <FileText size={12} className="text-[#00668F]" /> Ficha Técnica Oficial:
                    </span>
                    {product.technicalDataSheetUrl ? (
                      <div className="mt-1 flex items-center gap-2">
                        {product.technicalDataSheetUrl.startsWith('http') ? (
                          <a
                            href={product.technicalDataSheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 px-3 py-1.5 rounded-lg   transition-colors"
                          >
                            Abrir Ficha Técnica <ExternalLink size={13} />
                          </a>
                        ) : (
                          <span className="font-semibold text-gray-800 bg-gray-100 px-2 py-1 rounded text-xs">
                            {product.technicalDataSheetUrl}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400 italic block mt-0.5">
                        Sin ficha técnica adjunta
                      </span>
                    )}
                  </div>

                  {/* Enlace MSDS */}
                  <div className="p-2.5 rounded-lg bg-[#161920]   sm:col-span-2">
                    <span className="text-gray-400 font-medium block text-[11px] flex items-center gap-1">
                      <ShieldAlert size={12} className="text-amber-600" /> Hoja de Datos de Seguridad de Materiales:
                    </span>
                    {product.safetyDataSheetUrl ? (
                      <div className="mt-1 flex items-center gap-2">
                        {product.safetyDataSheetUrl.startsWith('http') ? (
                          <a
                            href={product.safetyDataSheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg   transition-colors"
                          >
                            Abrir Hoja de Seguridad <ExternalLink size={13} />
                          </a>
                        ) : (
                          <span className="font-semibold text-gray-800 bg-gray-100 px-2 py-1 rounded text-xs">
                            {product.safetyDataSheetUrl}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400 italic block mt-0.5">
                        Sin hoja de seguridad registrada
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Observaciones */}
              {product.observations && (
                <div className="bg-amber-50/50   rounded-xl p-3.5">
                  <span className="text-[11px] font-bold text-amber-800 block uppercase">
                    Observaciones y Notas Técnicas:
                  </span>
                  <p className="text-xs text-amber-950 mt-1 whitespace-pre-wrap">
                    {product.observations}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* PESTAÑAS SECUNDARIAS: HSEQ, TRAZABILIDAD, TRAMOS, KITTING */}
          {activeTab !== 'tecnica' && (
            <ProductDetailSecondaryTabs
              activeTab={activeTab}
              product={product}
              operativeStock={operativeStock}
              onRequestWriteOff={onRequestWriteOff}
            />
          )}

        </div>

        {/* PIE CON ACCIONES ADAPTADAS */}
        <div className="p-3 sm:p-4 bg-gray-50   flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-3 shrink-0">
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onGenerateQr(product);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
            >
              <QrCode size={14} /> Etiqueta QR
            </button>
            <button
              onClick={() => {
                onClose();
                onEdit(product);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#323846] hover:bg-[#262B38] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
            >
              <Pencil size={14} /> Editar
            </button>
            {onRequestWriteOff && (
              <button
                onClick={() => {
                  onClose();
                  onRequestWriteOff(product);
                }}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 text-xs font-bold transition-colors cursor-pointer"
              >
                <Scissors size={14} /> Solicitar Baja
              </button>
            )}
          </div>

          <button
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#262B38] hover:bg-[#323846] text-[#F8FAFC] text-xs font-bold transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
};
