import { ensureProjectItems } from '../../../core/storage/erpStore';
import { formatCOP } from '../../../core/services/trmService';
import type { InternalRequisition, Product, Project, PurchaseOrder, PurchaseOrderItem } from '../../../types';
import type { PoModalItemRow } from './PoModalItemsAndTaxesSection';

export function buildAvailableProjectItemOptions(
  selectedProject: Project | undefined,
  supplierCategoriesOptions: { name: string }[]
): { id: string; name: string; code: string }[] {
  if (!selectedProject) return [];
  const projectItems = ensureProjectItems(selectedProject);
  const matrixItems = selectedProject.costMatrix || [];
  const list: { id: string; name: string; code: string }[] = [];

  projectItems.forEach((it) => {
    list.push({
      id: it.code,
      code: it.code,
      name: `${it.code} — ${it.name}${it.budgetPlanned ? ` (Ppto: ${formatCOP(it.budgetPlanned)})` : ''}`,
    });
  });

  matrixItems.forEach((cm) => {
    if (!list.some((l) => l.id === cm.id || (cm.itemCode && l.code === cm.itemCode))) {
      list.push({
        id: cm.id,
        code: cm.itemCode || '',
        name: `${cm.itemCode ? `[${cm.itemCode}] ` : ''}${cm.concept} (${cm.category})`,
      });
    }
  });

  if (list.length === 0) {
    return supplierCategoriesOptions.length > 0
      ? supplierCategoriesOptions.map((cat) => ({ id: cat.name, name: cat.name, code: '' }))
      : [
          { id: 'Repuestos & Fabricación STC', name: 'Repuestos & Fabricación STC', code: '' },
          { id: 'Consumibles & EPP', name: 'Consumibles & EPP', code: '' },
          { id: 'Viáticos & Movilidad', name: 'Viáticos & Movilidad', code: '' },
          { id: 'Inspección Cables (MRT)', name: 'Inspección Cables (MRT)', code: '' },
          { id: 'Ensayos NDT / END', name: 'Ensayos NDT / END', code: '' },
          { id: 'Mano de Obra ITK', name: 'Mano de Obra ITK', code: '' },
          { id: 'Subcontratos & Grúas', name: 'Subcontratos & Grúas', code: '' },
        ];
  }

  return list;
}

export function getPoSignatureRequirement(
  amountCOP: number,
  currency: string,
  selectedProject?: Project,
  currentUserName?: string
) {
  if (amountCOP < 2000000) {
    return {
      level: 'Director de Proyecto',
      person: selectedProject?.supervisorName || (selectedProject as any)?.manager || 'Director de Proyecto Asignado',
      badgeColor: 'bg-emerald-100 text-emerald-800',
    };
  }
  if (amountCOP <= 20000000 && currency === 'COP') {
    return {
      level: 'Gerencia de Operaciones',
      person: selectedProject?.supervisorName || currentUserName || 'Coordinación de Operaciones',
      badgeColor: 'bg-sky-100 text-[#003650]',
    };
  }
  return {
    level: 'Gerencia General / Presidencia',
    person: 'Gerencia General',
    badgeColor: 'bg-purple-100 text-purple-900',
  };
}

export function buildFormattedPoItems(
  items: PoModalItemRow[],
  req: InternalRequisition | undefined,
  selectedItemCode: string,
  selectedCostItemId: string
): PurchaseOrderItem[] {
  return items.map((it) => {
    const origReqItem = req?.items?.find((ri) => ri.productId === it.productId || ri.productSku === it.sku);
    return {
      productId: it.productId || `PRD-${it.sku}`,
      sku: it.sku,
      name: it.name,
      qty: it.qty,
      orderedQty: it.qty,
      receivedQty: 0,
      unitPriceUSD: it.unitPriceUSD,
      unitPriceCOP: it.unitPriceCOP,
      subtotalUSD: it.unitPriceUSD * it.qty,
      subtotalCOP: it.unitPriceCOP * it.qty,
      historicalPriceCOP: it.historicalPriceCOP,
      itemCode: it.itemCode || origReqItem?.itemCode || selectedItemCode || req?.itemCode,
      costMatrixItemId: it.costMatrixItemId || origReqItem?.costMatrixItemId || selectedCostItemId || undefined,
    };
  });
}

export function resolvePoItemCode(
  selectedItemCode: string,
  selectedCostItemId: string,
  selectedProject?: Project,
  req?: InternalRequisition
): string | undefined {
  if (selectedItemCode) return selectedItemCode;
  if (selectedCostItemId) {
    const found = selectedProject?.costMatrix?.find((cm) => cm.id === selectedCostItemId);
    if (found?.itemCode) return found.itemCode;
  }
  return req?.itemCode || undefined;
}

export function getIsoWeekOfYear(dateStr: string): number {
  const d = new Date(dateStr);
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - start.getTime()) / 86400000 + start.getDay() + 1) / 7);
}

export function resolvePaymentTermType(val: string): 'contado' | 'anticipo' | 'credito' {
  const lower = val.toLowerCase();
  if (lower.includes('contado')) return 'contado';
  if (lower.includes('anticipo')) return 'anticipo';
  return 'credito';
}

export function buildPoItemsFromRequisition(
  req: InternalRequisition,
  products: Product[],
  purchaseOrders: PurchaseOrder[],
  currentTrm: number
): PoModalItemRow[] {
  const enrichedReqItems = req.items.map((it) => {
    const prod = products.find(
      (p) =>
        (it.productId && p.id === it.productId) ||
        (it.productSku && p.sku.toLowerCase() === it.productSku.trim().toLowerCase())
    );
    const avail = prod ? Math.max(0, prod.availableStock || 0) : 0;
    const reqQty = Math.max(1, Number(it.qtyRequested) || 1);
    const dispatchedQty = Number((it as any).qtyDispatched) || 0;
    const alreadyOrderedQty = (purchaseOrders || [])
      .filter((po: any) => po.requisitionId === req.id)
      .reduce(
        (sum, po) =>
          sum +
          (po.items || [])
            .filter(
              (pi) =>
                (pi.productId && pi.productId === it.productId) ||
                pi.name.trim().toLowerCase() === it.productName.trim().toLowerCase()
            )
            .reduce((s, pi) => s + (Number(pi.qty) || 0), 0),
        0
      );
    const pendingAfterDispatchAndPOs = Math.max(0, reqQty - dispatchedQty - alreadyOrderedQty);
    const netShortage =
      dispatchedQty > 0 || alreadyOrderedQty > 0
        ? pendingAfterDispatchAndPOs
        : it.qtyToPurchase !== undefined
        ? Math.max(0, it.qtyToPurchase)
        : Math.max(0, reqQty - Math.min(reqQty, avail));
    return { it, prod, netShortage, reqQty };
  });

  const hasShortages = enrichedReqItems.some((e) => e.netShortage > 0);
  const targetRows = hasShortages
    ? enrichedReqItems.filter((e) => e.netShortage > 0)
    : enrichedReqItems;

  return targetRows.map(({ it, prod, netShortage, reqQty }, idx) => {
    const estimatedCop = Number((it as any).estimatedPrice || 0);
    const cop = estimatedCop > 0 ? estimatedCop : (prod?.costPriceCOP || (it.unitCostUSD ? Math.round(it.unitCostUSD * currentTrm) : 0));
    return {
      id: `req-row-${idx}-${Date.now()}`,
      productId: prod?.id || it.productId,
      sku: prod?.sku || it.productSku,
      name: it.productName,
      unit: it.unit || 'unid',
      qty: netShortage > 0 ? netShortage : reqQty,
      unitPriceCOP: cop,
      unitPriceUSD: Number((cop / currentTrm).toFixed(2)),
      historicalPriceCOP: cop,
    };
  });
}
