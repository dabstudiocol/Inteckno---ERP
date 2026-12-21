// Generador de PDF Oficial de Orden de Compra para Proveedor

/**
 * Genera e imprime/descarga el documento PDF oficial de la Orden de Compra para el Proveedor,
 * siguiendo el formato corporativo de Inteckno (ej. OC-1-785) y omitiendo estrictamente
 * información interna (ID de SOLPED, centro de costo, notas internas o historial de edición).
 */
export function openPurchaseOrderSupplierPdf(
  po: any,
  supplierInfo?: { nit?: string; address?: string }
): void {
  const esc = (str: string | undefined | null) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const cur = po.currency || 'COP';
  const fmtMoney = (val: number) => {
    const n = Number(val) || 0;
    return `$ ${n.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const rawDate = po.createdDate || po.date || new Date().toISOString().split('T')[0];
  const formattedDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate)
    ? rawDate.slice(0, 10).split('-').reverse().join('/')
    : rawDate;

  const subtotal = (po.items || []).reduce((acc, it) => {
    const unit = cur === 'USD' ? (it.unitPriceUSD || 0) : (it.unitPriceCOP || 0);
    return acc + unit * (it.qty || 0);
  }, 0);

  const ivaRate = (po as any).hasIva === false ? 0 : ((po as any).ivaRate ?? 19);
  const discountRaw = (po as any).discountAmount ?? 0;
  const discountAmount =
    (po as any).discountMode === 'percent' ? Math.round(subtotal * (discountRaw / 100)) : discountRaw;
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const ivaAmount =
    (po as any).ivaAmount ??
    Math.round(
      (po.items || []).reduce((acc, it) => {
        const unitPrice = cur === 'USD' ? (it.unitPriceUSD || 0) : (it.unitPriceCOP || 0);
        const lineSub = unitPrice * (it.qty || 0);
        const rate = (it as any).ivaRate !== undefined ? Number((it as any).ivaRate) : (po as any).hasIva !== false ? ivaRate : 0;
        return acc + (lineSub * rate) / 100;
      }, 0)
    );
  const retentionRaw = (po as any).retentionAmount ?? 0;
  const retentionAmount =
    (po as any).retentionMode === 'percent' ? Math.round(subtotalAfterDiscount * (retentionRaw / 100)) : retentionRaw;
  const grandTotal = Math.round(Math.max(0, subtotalAfterDiscount + ivaAmount - retentionAmount));

  const deliveryAddress = (po as any).deliveryAddress || 'Calle 31 # 65F - 71 - Belén Malibu';
  const isApproved = Boolean(po.gmApproved || po.status === 'ordered' || po.status === 'received');
  const authorizedBy =
    (po as any).authorizedBy ||
    (po as any).gmApprovedBy ||
    po.approvedBy ||
    (isApproved ? 'Dirección de Proyecto / Gerencia' : 'Pendiente de Aprobación');
  const observations =
    ((po as any).notes || '').replace(/\[EXCEPCIÓN GERENCIA PRESUPUESTO:[^\]]*\]/g, '').trim() ||
    'TODA FACTURA DEBE LLEVAR RELACIONADO EL NUMERO DE OC';

  const itemsRows = (po.items || [])
    .map((it, idx) => {
      const unitPrice = cur === 'USD' ? (it.unitPriceUSD || 0) : (it.unitPriceCOP || 0);
      const lineTotal = unitPrice * (it.qty || 0);
      return `
        <tr>
          <td class="c-item">${idx + 1}</td>
          <td class="c-desc">${esc(it.name).replace(/\n/g, '<br/>')}</td>
          <td class="c-qty">${it.qty}</td>
          <td class="c-unit">${esc(it.unit || 'UNIDAD')}</td>
          <td class="c-price">${fmtMoney(unitPrice)}</td>
          <td class="c-sub">${fmtMoney(lineTotal)}</td>
        </tr>
      `;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${esc(po.orderNumber || po.id)} - ${esc(po.supplierName)}</title>
  <style>
    @page { size: letter; margin: 12mm; }
    * { box-sizing: border-box; font-family: 'Calibri', 'Arial Narrow', Arial, Helvetica, sans-serif; }
    body { margin: 0; color: #111; font-size: 11px; }
    .sheet { border: 1.5px solid #1e3a5f; padding: 14px; }
    .top { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
    .brand h1 { margin: 0; font-size: 20px; color: #0b4a75; letter-spacing: 0.5px; }
    .brand .sub { font-size: 10px; font-weight: bold; margin: 2px 0 6px; }
    .brand p { margin: 1px 0; font-size: 10px; line-height: 1.35; }
    .meta-box { width: 250px; }
    .meta-title { text-align: center; font-weight: bold; color: #c59b27; font-size: 13px; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; }
    .meta-table td, .prov-table td { border: 1px solid #333; padding: 3px 6px; font-size: 10px; }
    .navy-hdr { background: #1e3a5f; color: #fff; font-weight: bold; text-align: center; }
    .prov-wrap { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
    .prov-left { flex: 1.3; }
    .prov-right { flex: 0.9; display: flex; flex-direction: column; gap: 8px; }
    .box-hdr { background: #1e3a5f; color: #fff; font-weight: bold; text-align: center; padding: 3px 6px; font-size: 10px; border: 1px solid #1e3a5f; }
    .box-body { border: 1px solid #333; padding: 5px 8px; text-align: center; font-weight: bold; font-size: 10.5px; }
    .items-table th { background: #1e3a5f; color: #fff; border: 1px solid #333; padding: 5px 6px; font-size: 10px; }
    .items-table td { border: 1px solid #333; padding: 5px 6px; font-size: 10px; vertical-align: top; }
    .c-item, .c-qty, .c-unit { text-align: center; }
    .c-price, .c-sub { text-align: right; white-space: nowrap; }
    .c-desc { white-space: pre-wrap; }
    .bottom-table { width: 100%; table-layout: fixed; border-collapse: collapse; }
    .bottom-table td { border: 1px solid #333; padding: 4px 6px; font-size: 10px; }
    .obs-cell { vertical-align: top; width: 62%; font-weight: bold; }
    .tot-lbl { font-weight: bold; text-align: right; padding-right: 10px; width: 18%; white-space: nowrap; }
    .tot-val { text-align: right; width: 20%; white-space: nowrap; }
    .grand { font-weight: bold; font-size: 11px; }
    @media print {
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="padding:8px;text-align:right;background:#f1f5f9;margin-bottom:8px;">
    <button onclick="window.print()" style="padding:6px 14px;background:#00668F;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">Imprimir / Guardar PDF</button>
  </div>
  <div class="sheet">
    <div class="top">
      <div class="brand">
        <img src="${window.location.origin}/inteckno-logo-oc.png" alt="INTECKNO" style="height:66px;width:auto;object-fit:contain;margin-bottom:4px;display:block;" />
        <p>NIT : 901.166.216-5</p>
        <p>Calle 31 # 65F - 71 - Belén Malibu</p>
        <p>Medellín - Colombia</p>
        <p>Tel : (604) 775 13 86</p>
      </div>
      <div class="meta-box">
        <div class="meta-title">ORDEN DE COMPRA</div>
        <table class="meta-table">
          <tr><td class="navy-hdr">Fecha</td><td style="text-align:center;">${esc(formattedDate)}</td></tr>
          <tr><td class="navy-hdr">N° Orden</td><td style="text-align:center;font-weight:bold;">${esc(po.orderNumber || po.id)}</td></tr>
          <tr><td class="navy-hdr">Forma de pago</td><td style="text-align:center;">${esc(po.paymentTerms || 'Contado')}</td></tr>
          <tr><td class="navy-hdr">Código proyecto</td><td style="text-align:center;">${esc(po.projectCode || 'OFICINA')}</td></tr>
        </table>
      </div>
    </div>

    <div class="prov-wrap">
      <div class="prov-left">
        <div class="box-hdr">Proveedor</div>
        <table class="prov-table">
          <tr><td style="font-weight:bold;width:85px;">Nombre</td><td style="text-align:center;">${esc(po.supplierName)}</td></tr>
          <tr><td style="font-weight:bold;">NIT</td><td style="text-align:center;">${esc(supplierInfo?.nit || (po as any).supplierNit || '—')}</td></tr>
          <tr><td style="font-weight:bold;">Dirección</td><td style="text-align:center;">${esc(supplierInfo?.address || (po as any).supplierAddress || '—')}</td></tr>
        </table>
      </div>
      <div class="prov-right">
        <div>
          <div class="box-hdr">Dirección de entrega</div>
          <div class="box-body">${esc(deliveryAddress)}</div>
        </div>
        <div>
          <div class="box-hdr">Autorizado por:</div>
          <div class="box-body">${esc(authorizedBy).toUpperCase()}</div>
        </div>
      </div>
    </div>

    <table class="items-table">
      <thead>
        <tr>
          <th style="width:45px;">Ítem</th>
          <th>Descripción</th>
          <th style="width:65px;">Cantidad</th>
          <th style="width:70px;">Unidad</th>
          <th style="width:105px;">Precio unitario</th>
          <th style="width:110px;">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRows}
      </tbody>
    </table>

    <table class="bottom-table" style="margin-top:-1px;">
      <colgroup>
        <col style="width:62%;" />
        <col style="width:18%;" />
        <col style="width:20%;" />
      </colgroup>
      <tr>
        <td class="box-hdr" style="text-align:center;">OBSERVACIONES</td>
        <td class="tot-lbl">SUBTOTAL</td>
        <td class="tot-val">${fmtMoney(subtotal)}</td>
      </tr>
      <tr>
        <td rowspan="4" class="obs-cell">${esc(observations).replace(/\n/g, '<br/>')}</td>
        <td class="tot-lbl">IVA (${ivaRate} %)</td>
        <td class="tot-val">${ivaAmount > 0 ? fmtMoney(ivaAmount) : '—'}</td>
      </tr>
      <tr>
        <td class="tot-lbl">DESCUENTO</td>
        <td class="tot-val">${discountAmount > 0 ? `- ${fmtMoney(discountAmount)}` : '—'}</td>
      </tr>
      <tr>
        <td class="tot-lbl">RETENC.</td>
        <td class="tot-val">${retentionAmount > 0 ? `- ${fmtMoney(retentionAmount)}` : '—'}</td>
      </tr>
      <tr>
        <td class="tot-lbl grand">TOTAL (${esc(cur)})</td>
        <td class="tot-val grand">${fmtMoney(grandTotal)}</td>
      </tr>
    </table>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=780');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
