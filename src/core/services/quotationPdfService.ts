import { INTECKNO_COMPANY_INFO } from '../config/intecknoCompanyInfo';

/**
 * Genera e imprime/descarga el documento PDF oficial de la Cotización Comercial para el Cliente,
 * con branding corporativo de Inteckno, datos del cliente, versión de oferta, tabla de ítems y totales.
 */
export function openQuotationClientPdf(
  opp: any,
  version?: {
    versionLabel?: string;
    date?: string;
    validityDays?: number;
    items?: { description: string; qty: number; unit: string; unitPrice: number }[];
    hasIva?: boolean;
    ivaRate?: number;
    notes?: string;
  }
): void {
  const esc = (str: string | undefined | null) =>
    String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const cur = opp.currency || 'COP';
  const fmtMoney = (val: number) => {
    const n = Number(val) || 0;
    return `$ ${n.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const items =
    version?.items && version.items.length > 0
      ? version.items
      : [
          {
            description: opp.title || opp.name || 'Servicios de Ingeniería y Mantenimiento STC',
            qty: 1,
            unit: 'GLOBAL',
            unitPrice: Number(opp.valueCOP || opp.amount || 0),
          },
        ];

  const subtotal = items.reduce((acc, it) => acc + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);
  const hasIva = version?.hasIva !== false;
  const ivaRate = hasIva ? version?.ivaRate ?? 19 : 0;
  const ivaAmount = subtotal * (ivaRate / 100);
  const total = subtotal + ivaAmount;

  const rawDate = version?.date || new Date().toISOString().split('T')[0];
  const formattedDate = /^\d{4}-\d{2}-\d{2}/.test(rawDate)
    ? rawDate.slice(0, 10).split('-').reverse().join('/')
    : rawDate;

  const rowsHtml = items
    .map(
      (it, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td style="white-space:pre-wrap;">${esc(it.description)}</td>
        <td style="text-align:center;">${it.qty}</td>
        <td style="text-align:center;">${esc(it.unit || 'UNIDAD')}</td>
        <td style="text-align:right;white-space:nowrap;">${fmtMoney(it.unitPrice)}</td>
        <td style="text-align:right;white-space:nowrap;">${fmtMoney(it.qty * it.unitPrice)}</td>
      </tr>
    `
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Cotización ${esc(opp.code || opp.id)} - ${esc(version?.versionLabel || 'v1')}</title>
  <style>
    @page { size: letter; margin: 12mm; }
    * { box-sizing: border-box; font-family: 'Calibri', 'Arial Narrow', Arial, Helvetica, sans-serif; }
    body { margin: 0; color: #111; font-size: 11px; }
    .sheet { border: 1.5px solid #1e3a5f; padding: 14px; }
    .top { display: flex; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
    .brand p { margin: 1px 0; font-size: 10px; line-height: 1.35; }
    .meta-box { width: 250px; }
    .meta-title { text-align: center; font-weight: bold; color: #00668F; font-size: 13px; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; }
    td, th { border: 1px solid #333; padding: 4px 6px; font-size: 10px; }
    .navy-hdr { background: #1e3a5f; color: #fff; font-weight: bold; text-align: center; }
    .items-table th { background: #1e3a5f; color: #fff; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="padding:8px;text-align:right;background:#f1f5f9;margin-bottom:8px;">
    <button onclick="window.print()" style="padding:6px 14px;background:#00668F;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer;">Imprimir / Guardar PDF</button>
  </div>
  <div class="sheet">
    <div class="top">
      <div class="brand">
        <img src="${window.location.origin}/inteckno-logo-oc.png" alt="INTECKNO" style="height:64px;width:auto;object-fit:contain;margin-bottom:4px;display:block;" />
        <p>NIT : ${INTECKNO_COMPANY_INFO.nit}</p>
        <p>${INTECKNO_COMPANY_INFO.address}</p>
        <p>Tel : ${INTECKNO_COMPANY_INFO.phone}</p>
      </div>
      <div class="meta-box">
        <div class="meta-title">COTIZACIÓN COMERCIAL</div>
        <table>
          <tr><td class="navy-hdr">Fecha</td><td style="text-align:center;">${esc(formattedDate)}</td></tr>
          <tr><td class="navy-hdr">N° Oferta</td><td style="text-align:center;font-weight:bold;">${esc(opp.code || opp.id)}</td></tr>
          <tr><td class="navy-hdr">Versión</td><td style="text-align:center;font-weight:bold;">${esc(version?.versionLabel || 'v1')}</td></tr>
          <tr><td class="navy-hdr">Validez</td><td style="text-align:center;">${version?.validityDays || 30} días</td></tr>
        </table>
      </div>
    </div>

    <table style="margin-bottom:12px;">
      <tr><td class="navy-hdr" colspan="2">Información del Cliente</td></tr>
      <tr><td style="font-weight:bold;width:110px;">Cliente / Empresa</td><td>${esc(opp.clientName || opp.partnerName || '—')}</td></tr>
      <tr><td style="font-weight:bold;">Proyecto / Alcance</td><td>${esc(opp.title || opp.name || '—')}</td></tr>
    </table>

    <table class="items-table">
      <thead>
        <tr>
          <th style="width:45px;">Ítem</th>
          <th>Descripción del Alcance</th>
          <th style="width:65px;">Cantidad</th>
          <th style="width:70px;">Unidad</th>
          <th style="width:110px;">Precio Unitario</th>
          <th style="width:110px;">Subtotal</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <table style="margin-top:-1px;">
      <tr>
        <td class="navy-hdr" style="width:62%;">CONDICIONES COMERCIALES</td>
        <td style="font-weight:bold;text-align:center;width:18%;">SUBTOTAL</td>
        <td style="text-align:right;width:20%;white-space:nowrap;">${fmtMoney(subtotal)}</td>
      </tr>
      <tr>
        <td rowspan="2" style="vertical-align:top;white-space:pre-wrap;">${esc(version?.notes || 'Oferta válida por 30 días calendario. Precios sujetos a confirmación de alcance técnico en sitio.')}</td>
        <td style="font-weight:bold;text-align:center;">IVA (${ivaRate} %)</td>
        <td style="text-align:right;white-space:nowrap;">${ivaAmount > 0 ? fmtMoney(ivaAmount) : '—'}</td>
      </tr>
      <tr>
        <td style="font-weight:bold;text-align:center;font-size:11px;">TOTAL (${esc(cur)})</td>
        <td style="font-weight:bold;text-align:right;font-size:11px;white-space:nowrap;">${fmtMoney(total)}</td>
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
