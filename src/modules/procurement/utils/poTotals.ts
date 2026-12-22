export interface PurchaseOrderTotals {
  subtotalBruto: number;
  discountCOP: number;
  baseGravable: number;
  ivaCOP: number;
  retentionCOP: number;
  invoicedTotal: number;
  netTotal: number;
}

export function calculatePurchaseOrderTotals(po: any): PurchaseOrderTotals {
  const items = Array.isArray(po?.items) ? po.items : [];
  const subtotalBruto = items.length > 0
    ? items.reduce(
        (acc: number, it: any) =>
          acc + Number(it.subtotalCOP || (Number(it.unitPriceCOP ?? it.unitPrice ?? 0) * Number(it.orderedQty ?? it.qty ?? 0))),
        0
      )
    : Number(po?.subtotalCOP || po?.totalAmountCOP || 0);

  const discountCOP = Number(po?.discountAmount ?? po?.discountCOP ?? 0);
  const retentionCOP = Number(po?.retentionAmount ?? po?.retentionCOP ?? 0);
  const baseGravable = Math.max(0, subtotalBruto - discountCOP);
  const discountFactor = subtotalBruto > 0 ? baseGravable / subtotalBruto : 1;
  const hasIvaFlag = po?.hasIva !== false;
  const defaultIvaRate = Number(po?.ivaRate ?? 19);

  const ivaCOP = items.length > 0
    ? Math.round(
        items.reduce((acc: number, it: any) => {
          const lineSub = Number(
            it.subtotalCOP || (Number(it.unitPriceCOP ?? it.unitPrice ?? 0) * Number(it.orderedQty ?? it.qty ?? 0))
          );
          const rate = it.ivaRate !== undefined
            ? Number(it.ivaRate)
            : it.ivaPercent !== undefined
            ? Number(it.ivaPercent)
            : hasIvaFlag
            ? defaultIvaRate
            : 0;
          return acc + (lineSub * discountFactor * rate) / 100;
        }, 0)
      )
    : Number(po?.ivaAmount ?? po?.ivaCOP ?? (hasIvaFlag ? Math.round((baseGravable * defaultIvaRate) / 100) : 0));

  const invoicedTotal = Math.round(baseGravable + ivaCOP);
  const netTotal = Math.round(invoicedTotal - retentionCOP);

  return {
    subtotalBruto,
    discountCOP,
    baseGravable,
    ivaCOP,
    retentionCOP,
    invoicedTotal,
    netTotal,
  };
}
