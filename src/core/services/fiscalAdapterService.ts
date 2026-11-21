export type FiscalCountry = 'CO' | 'BO' | 'DO';

export interface FiscalInvoicePayload {
  country: FiscalCountry;
  invoiceNumber: string;
  nitEmisor: string;
  nitReceptor: string;
  subtotal: number;
  taxAmount: number;
  total: number;
  currency: 'COP' | 'USD' | 'BOB' | 'DOP';
  issueDate: string;
}

export interface FiscalSubmissionResult {
  country: FiscalCountry;
  provider: string;
  cufeOrCuf: string;
  radianEvents?: ('030' | '032' | '034')[];
  status: 'VALIDADO_ESTRUCTURA' | 'ERROR_VALIDACION';
  errors: string[];
}

export async function computeSha384Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-384', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function validateAndPrepareFiscalDocument(
  payload: FiscalInvoicePayload
): Promise<FiscalSubmissionResult> {
  const errors: string[] = [];
  if (!payload.invoiceNumber.trim()) errors.push('Número de factura requerido.');
  if (!payload.nitEmisor.trim() || !payload.nitReceptor.trim()) errors.push('NIT/RNC emisor y receptor requeridos.');
  if (payload.total <= 0) errors.push('El total debe ser mayor a cero.');

  const raw = `${payload.invoiceNumber}|${payload.issueDate}|${payload.total}|${payload.nitEmisor}|${payload.nitReceptor}`;
  const cufeOrCuf = await computeSha384Hex(raw);

  const providerMap: Record<FiscalCountry, string> = {
    CO: 'DIAN UBL 2.1 / RADIAN',
    BO: 'SIN Bolivia',
    DO: 'DGII República Dominicana (e-CF)',
  };

  return {
    country: payload.country,
    provider: providerMap[payload.country],
    cufeOrCuf,
    radianEvents: payload.country === 'CO' ? ['030', '032', '034'] : undefined,
    status: errors.length === 0 ? 'VALIDADO_ESTRUCTURA' : 'ERROR_VALIDACION',
    errors,
  };
}
