/**
 * Servicio de Enmascaramiento PII (Personally Identifiable Information)
 * - Protege datos personales y sensibles (cédulas, correos, teléfonos, cuentas bancarias, claves)
 *   antes de enviar prompts a APIs externas de LLM o registrar logs en `ai_audit_log`.
 * - Mantiene un mapa efímero por petición para restaurar referencias legítimas cuando aplique.
 */

export type AiTaskType =
  | 'chat'
  | 'document'
  | 'vision_expense'
  | 'international'
  | 'rut_dian'
  | 'calendar'
  | 'engineering'
  | 'hr';

export interface PiiMaskResult {
  maskedText: string;
  maskedCount: number;
  replacements: Map<string, string>;
}

const REGEX_EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const REGEX_PHONE_CO = /(?:\+?57[\s.-]?)?(?:3\d{2}[\s.-]?\d{3}[\s.-]?\d{4})\b/g;
const REGEX_PHONE_LATAM = /\+(?:57|52|51|56|54|55|58|591|593|595|598|507|1[-.\s]?(?:809|829|849))[\s.-]?\d[\d\s.-]{5,12}\d\b/g;
const REGEX_NIT_CO = /\b(?:8\d{2}|9\d{2})\.?\d{3}\.?\d{3}-\d\b/g;
const REGEX_LABELED_ID = /\b((?:c\.?c\.?|cédula|cedula|documento|identificaci[oó]n|pasaporte)\s*(?:no\.?|n[°º]|#|:)?\s*)(\d{6,12}(?:-\d)?)\b/gi;
const REGEX_CEDULA_CO_NUMERIC = /\b(?:1\.\d{3}\.\d{3}\.\d{3}|[789]\d\.\d{3}\.\d{3}|1\d{9})\b/g;
const REGEX_BANK_ACCOUNT = /\b((?:cuenta(?:\s+de)?\s+(?:ahorros|corriente|bancaria)?|iban|tarjeta|pan)\s*(?:no\.?|n[°º]|#|:)?\s*)([A-Z0-9-]{8,26})\b/gi;
const REGEX_API_SECRET = /\b(AIza[0-9A-Za-z_-]{25,}|sk-[0-9A-Za-z_-]{20,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g;
const AUTHORIZED_OCR_TASKS = new Set<AiTaskType>(['vision_expense', 'rut_dian', 'document']);

/**
 * Enmascara PII dentro de un texto manteniendo trazabilidad efímera por petición
 */
export function maskPiiText(
  input: string,
  options?: { preserveBusinessContacts?: boolean; existingReplacements?: Map<string, string> }
): PiiMaskResult {
  if (!input || typeof input !== 'string') {
    return { maskedText: '', maskedCount: 0, replacements: options?.existingReplacements || new Map() };
  }

  const replacements = options?.existingReplacements || new Map<string, string>();
  const reverse = new Map<string, string>();
  replacements.forEach((orig, token) => reverse.set(orig, token));

  let seq = replacements.size;
  let maskedCount = 0;

  const assignToken = (prefix: string, original: string): string => {
    const existing = reverse.get(original);
    if (existing) return existing;
    seq += 1;
    const token = `[${prefix}_${seq}]`;
    replacements.set(token, original);
    reverse.set(original, token);
    maskedCount += 1;
    return token;
  };

  let result = input;

  // 1. Claves o tokens JWT filtrados accidentalmente (irreversible / siempre redacción dura)
  result = result.replace(REGEX_API_SECRET, () => {
    maskedCount += 1;
    return '[REDACTED_SECRET]';
  });

  // 2. Cuentas bancarias / tarjetas
  result = result.replace(REGEX_BANK_ACCOUNT, (_full, label: string, acct: string) => {
    return `${label}${assignToken('CUENTA', acct)}`;
  });

  // 3. Cédulas / documentos personales etiquetados y numéricos sin etiqueta
  result = result.replace(REGEX_LABELED_ID, (_full, label: string, docNum: string) => {
    return `${label}${assignToken('DOC_ID', docNum)}`;
  });
  result = result.replace(REGEX_CEDULA_CO_NUMERIC, (docNum) => assignToken('DOC_ID', docNum));

  if (!options?.preserveBusinessContacts) {
    // 4. NITs colombianos (8xx/9xx)
    result = result.replace(REGEX_NIT_CO, (nit) => assignToken('NIT', nit));

    // 5. Correos electrónicos personales/corporativos
    result = result.replace(REGEX_EMAIL, (email) => assignToken('EMAIL', email));

    // 6. Teléfonos internacionales LatAm y móviles CO
    result = result.replace(REGEX_PHONE_LATAM, (phone) => assignToken('TEL', phone));
    result = result.replace(REGEX_PHONE_CO, (phone) => assignToken('TEL', phone));
  }

  return { maskedText: result, maskedCount, replacements };
}

/**
 * Enmascara recursivamente partes de texto en payloads estilo Gemini `contents` / `systemInstruction`
 */
export function maskGeminiPayloadPii(params: {
  contents: any[];
  systemInstruction?: any;
  taskType: AiTaskType;
}): {
  maskedContents: any[];
  maskedSystemInstruction?: any;
  totalMaskedCount: number;
  replacements: Map<string, string>;
} {
  // Para OCR tributario DIAN RUT o comprobantes de gasto y agenda se preservan correos/teléfonos de negocio
  const preserveBusinessContacts =
    params.taskType === 'rut_dian' ||
    params.taskType === 'vision_expense' ||
    params.taskType === 'calendar';

  const replacements = new Map<string, string>();
  let totalMaskedCount = 0;

  const maskPartsArray = (parts: any[]): any[] => {
    if (!Array.isArray(parts)) return [];
    return parts.map((part) => {
      if (part && part.inlineData && !AUTHORIZED_OCR_TASKS.has(params.taskType)) {
        totalMaskedCount += 1;
        return { text: '[INLINE_DATA_BLOCKED_BY_PII_POLICY]' };
      }
      if (part && typeof part.text === 'string') {
        const res = maskPiiText(part.text, {
          preserveBusinessContacts,
          existingReplacements: replacements,
        });
        totalMaskedCount += res.maskedCount;
        return { ...part, text: res.maskedText };
      }
      return part;
    });
  };

  const maskedContents = Array.isArray(params.contents)
    ? params.contents.map((item) => {
        if (item && Array.isArray(item.parts)) {
          return { ...item, parts: maskPartsArray(item.parts) };
        }
        return item;
      })
    : [];

  let maskedSystemInstruction = params.systemInstruction;
  if (params.systemInstruction) {
    if (typeof params.systemInstruction === 'string') {
      const res = maskPiiText(params.systemInstruction, {
        preserveBusinessContacts,
        existingReplacements: replacements,
      });
      totalMaskedCount += res.maskedCount;
      maskedSystemInstruction = res.maskedText;
    } else if (Array.isArray(params.systemInstruction.parts)) {
      maskedSystemInstruction = {
        ...params.systemInstruction,
        parts: maskPartsArray(params.systemInstruction.parts),
      };
    }
  }

  return {
    maskedContents,
    maskedSystemInstruction,
    totalMaskedCount,
    replacements,
  };
}

/**
 * Restaura tokens efímeros en la respuesta para mantener usabilidad interna sin haber expuesto PII al LLM
 */
export function unmaskPiiText(text: string, replacements: Map<string, string>): string {
  if (!text || replacements.size === 0) return text;
  let output = text;
  replacements.forEach((original, token) => {
    if (output.includes(token)) {
      output = output.split(token).join(original);
    }
  });
  return output;
}

/**
 * Resumen seguro para escritura en `ai_audit_log` (siempre enmascara todo PII de forma irreversible)
 */
export function buildSafeAuditSummary(rawPromptPreview: string, taskType: AiTaskType): string {
  const { maskedText } = maskPiiText((rawPromptPreview || '').slice(0, 180), {
    preserveBusinessContacts: false,
  });
  return `[${taskType}] ${maskedText.replace(/\s+/g, ' ').trim()}`;
}
