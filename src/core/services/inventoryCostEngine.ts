import type { Product, PurchaseOrder } from '../../types';
import { getStoredTRM } from './trmService';

export interface WeightedAvgParams {
  prevQty: number;
  prevUnitCostCOP: number;
  incomingQty: number;
  incomingUnitCostCOP: number;
}

export interface OemLandedCostParams {
  fobUsd: number;
  freightUsd: number;
  insuranceUsd: number;
  trm: number;
  tariffCop: number;
  importVatCop: number;
  customsBrokerCop: number;
  localFreightCop: number;
  unitsReceived: number;
}

export interface ThreeWayMatchParams {
  po: PurchaseOrder;
  itemReceipts: Array<{ sku: string; receivedQty: number }>;
  invoiceNumber: string;
  invoiceTotalCOP: number;
  qtyTolerancePct?: number;
  priceTolerancePct?: number;
}

export interface ThreeWayMatchResult {
  matched: boolean;
  reason?: string;
  receivedValueCOP: number;
}

/**
 * Calcula el Costo Promedio Ponderado unitario en COP.
 */
export function calculateWeightedAverageCostCOP(params: WeightedAvgParams): number {
  const prevQty = Math.max(0, Number(params.prevQty) || 0);
  const prevUnit = Math.max(0, Number(params.prevUnitCostCOP) || 0);
  const incomingQty = Math.max(0, Number(params.incomingQty) || 0);
  const incomingUnit = Math.max(0, Number(params.incomingUnitCostCOP) || 0);

  const totalQty = prevQty + incomingQty;
  if (totalQty <= 0) return Math.round(incomingUnit || prevUnit);
  return Math.round((prevQty * prevUnit + incomingQty * incomingUnit) / totalQty);
}

/**
 * Resuelve el costo unitario en COP usando TRM dinámica cuando el origen es USD.
 */
export function resolveUnitCostCOP(params: {
  currency?: string;
  unitPriceCOP?: number;
  unitPriceUSD?: number;
  trm?: number;
}): number {
  const cop = Number(params.unitPriceCOP) || 0;
  const usd = Number(params.unitPriceUSD) || 0;
  if (params.currency === 'USD' || (cop <= 0 && usd > 0)) {
    const activeTrm = Number(params.trm) || getStoredTRM();
    return usd > 0 ? Math.round(usd * activeTrm) : Math.round(cop);
  }
  return Math.round(cop);
}

/**
 * Fórmula completa de Landed Cost OEM:
 * ((fobUsd + freightUsd + insuranceUsd) * trm + tariffCop + importVatCop + customsBrokerCop + localFreightCop) / unitsReceived
 */
export function calculateOemLandedCost(params: OemLandedCostParams): {
  totalLandedCostCOP: number;
  unitLandedCostCOP: number;
} {
  const trm = Number(params.trm) || getStoredTRM();
  const cifCop =
    ((Number(params.fobUsd) || 0) +
      (Number(params.freightUsd) || 0) +
      (Number(params.insuranceUsd) || 0)) *
    trm;
  const localChargesCop =
    (Number(params.tariffCop) || 0) +
    (Number(params.importVatCop) || 0) +
    (Number(params.customsBrokerCop) || 0) +
    (Number(params.localFreightCop) || 0);

  const totalLandedCostCOP = Math.round(cifCop + localChargesCop);
  const units = Number(params.unitsReceived) || 0;
  const unitLandedCostCOP = units > 0 ? Math.round(totalLandedCostCOP / units) : 0;

  return { totalLandedCostCOP, unitLandedCostCOP };
}

/**
 * Valida el cruce 3-Way Match (OC vs. Remisión/GRN vs. Factura proveedor) con tolerancia de cantidad y precio.
 */
export function validateThreeWayMatch(params: ThreeWayMatchParams): ThreeWayMatchResult {
  const {
    po,
    itemReceipts,
    invoiceNumber,
    invoiceTotalCOP,
    qtyTolerancePct = 0.05,
    priceTolerancePct = 0.05,
  } = params;

  if (!invoiceNumber || !invoiceNumber.trim()) {
    return {
      matched: false,
      reason: 'Debe registrar el número de factura del proveedor para el cruce 3-Way Match.',
      receivedValueCOP: 0,
    };
  }

  let totalReceivedQty = 0;
  let receivedValueCOP = 0;
  const trm = getStoredTRM();

  for (const r of itemReceipts) {
    const qty = Number(r.receivedQty) || 0;
    if (qty < 0) {
      return {
        matched: false,
        reason: `Cantidad negativa inválida para SKU ${r.sku}.`,
        receivedValueCOP: 0,
      };
    }
    if (qty === 0) continue;

    const poItem = po.items.find((it) => it.sku === r.sku);
    if (!poItem) {
      return {
        matched: false,
        reason: `El SKU ${r.sku} no pertenece a la Orden de Compra ${po.orderNumber}.`,
        receivedValueCOP: 0,
      };
    }

    const orderedQty = Number(poItem.orderedQty ?? poItem.qty) || 0;
    const alreadyReceived = Number(poItem.receivedQty) || 0;
    const maxAllowed = (orderedQty - alreadyReceived) * (1 + qtyTolerancePct);
    if (qty > maxAllowed + 0.0001) {
      return {
        matched: false,
        reason: `La cantidad recibida de ${r.sku} (${qty}) supera el saldo pendiente autorizado con tolerancia (${Math.round(maxAllowed * 100) / 100}).`,
        receivedValueCOP: 0,
      };
    }

    const unitCOP = resolveUnitCostCOP({
      currency: po.currency,
      unitPriceCOP: poItem.unitPriceCOP,
      unitPriceUSD: poItem.unitPriceUSD,
      trm,
    });
    totalReceivedQty += qty;
    receivedValueCOP += qty * unitCOP;
  }

  if (totalReceivedQty <= 0) {
    return {
      matched: false,
      reason: 'Debe ingresar al menos 1 unidad física para registrar la recepción.',
      receivedValueCOP: 0,
    };
  }

  receivedValueCOP = Math.round(receivedValueCOP);
  const invTotal = Number(invoiceTotalCOP) || 0;
  if (invTotal <= 0) {
    return {
      matched: false,
      reason: 'El valor total de la factura del proveedor debe ser mayor a $0 COP.',
      receivedValueCOP,
    };
  }

  if (receivedValueCOP > 0) {
    const diffRatio = Math.abs(invTotal - receivedValueCOP) / receivedValueCOP;
    if (diffRatio > priceTolerancePct) {
      return {
        matched: false,
        reason: `Discrepancia 3-Way Match: Factura (${invTotal.toLocaleString('es-CO')} COP) difiere ${(diffRatio * 100).toFixed(1)}% del valor recibido en OC (${receivedValueCOP.toLocaleString('es-CO')} COP).`,
        receivedValueCOP,
      };
    }
  }

  return { matched: true, receivedValueCOP };
}

/**
 * Reconcilia existencias y costo promedio ponderado (costPriceCOP) al recibir una OC.
 */
export function reconcileStockReceipt(params: {
  currentProducts: Product[];
  itemsReceived: Array<{
    productId?: string;
    sku: string;
    name?: string;
    qty: number;
    unitPriceCOP?: number;
    unitPriceUSD?: number;
    unit?: string;
  }>;
  currency?: string;
  trm?: number;
  warehouseName?: string;
}): { updatedProducts: Product[]; newProductsToAdd: Product[] } {
  const { currentProducts, itemsReceived, currency, trm, warehouseName } = params;
  const newProductsToAdd: Product[] = [];

  const updatedProducts = currentProducts.map((prod) => {
    const matchedItem = itemsReceived.find(
      (it) => (it.productId && it.productId === prod.id) || (it.sku && it.sku === prod.sku)
    );
    if (!matchedItem) return prod;

    const addedStock = Number(matchedItem.qty) || 0;
    if (addedStock <= 0) return prod;

    const incomingUnitCOP = resolveUnitCostCOP({
      currency,
      unitPriceCOP: matchedItem.unitPriceCOP,
      unitPriceUSD: matchedItem.unitPriceUSD,
      trm,
    });
    const weightedCostCOP = calculateWeightedAverageCostCOP({
      prevQty: prod.realStock,
      prevUnitCostCOP: prod.costPriceCOP || 0,
      incomingQty: addedStock,
      incomingUnitCostCOP: incomingUnitCOP,
    });

    const newStock = prod.realStock + addedStock;
    return {
      ...prod,
      realStock: newStock,
      availableStock: newStock - prod.reservedStock,
      costPriceCOP: weightedCostCOP > 0 ? weightedCostCOP : prod.costPriceCOP,
    };
  });

  itemsReceived.forEach((it) => {
    const qty = Number(it.qty) || 0;
    if (qty <= 0 || !it.sku) return;
    const exists = currentProducts.some(
      (p) => (it.productId && p.id === it.productId) || (it.sku && p.sku === it.sku)
    );
    const alreadyQueued = newProductsToAdd.some(
      (p) => (it.productId && p.id === it.productId) || (it.sku && p.sku === it.sku)
    );
    if (!exists && !alreadyQueued) {
      const unitCOP = resolveUnitCostCOP({
        currency,
        unitPriceCOP: it.unitPriceCOP,
        unitPriceUSD: it.unitPriceUSD,
        trm,
      });
      newProductsToAdd.push({
        id: it.productId || `PRD-${Date.now()}-${it.sku}`,
        sku: it.sku,
        name: it.name || it.sku,
        category: 'Repuestos & Fabricación STC',
        unit: it.unit || 'unid',
        costPriceCOP: unitCOP,
        costPriceUSD: it.unitPriceUSD || 0,
        realStock: qty,
        reservedStock: 0,
        availableStock: qty,
        minStock: 1,
        isCriticalSpare: false,
        isHomologatedITK: true,
        locationName: warehouseName || 'Almacén Central Medellín (Sede Poblado)',
        shelf: 'A-01',
      });
    }
  });

  return { updatedProducts, newProductsToAdd };
}
