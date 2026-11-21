"use strict";
/**
 * Servicio de Enmascaramiento PII (Personally Identifiable Information)
 * - Protege datos personales y sensibles (cédulas, correos, teléfonos, cuentas bancarias, claves)
 *   antes de enviar prompts a APIs externas de LLM o registrar logs en `ai_audit_log`.
 * - Mantiene un mapa efímero por petición para restaurar referencias legítimas cuando aplique.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.maskPiiText = maskPiiText;
exports.maskGeminiPayloadPii = maskGeminiPayloadPii;
exports.unmaskPiiText = unmaskPiiText;
exports.buildSafeAuditSummary = buildSafeAuditSummary;
const REGEX_EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const REGEX_PHONE_CO = /(?:\+?57[\s.-]?)?(?:3\d{2}[\s.-]?\d{3}[\s.-]?\d{4})\b/g;
const REGEX_LABELED_ID = /\b((?:c\.?c\.?|cédula|cedula|documento|identificaci[oó]n|pasaporte)\s*(?:no\.?|n[°º]|#|:)?\s*)(\d{6,12}(?:-\d)?)\b/gi;
const REGEX_BANK_ACCOUNT = /\b((?:cuenta(?:\s+de)?\s+(?:ahorros|corriente|bancaria)?|iban|tarjeta|pan)\s*(?:no\.?|n[°º]|#|:)?\s*)([A-Z0-9-]{8,26})\b/gi;
const REGEX_API_SECRET = /\b(AIza[0-9A-Za-z_-]{25,}|sk-[0-9A-Za-z_-]{20,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g;
/**
 * Enmascara PII dentro de un texto manteniendo trazabilidad efímera por petición
 */
function maskPiiText(input, options) {
    if (!input || typeof input !== 'string') {
        return { maskedText: '', maskedCount: 0, replacements: options?.existingReplacements || new Map() };
    }
    const replacements = options?.existingReplacements || new Map();
    const reverse = new Map();
    replacements.forEach((orig, token) => reverse.set(orig, token));
    let seq = replacements.size;
    let maskedCount = 0;
    const assignToken = (prefix, original) => {
        const existing = reverse.get(original);
        if (existing)
            return existing;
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
    result = result.replace(REGEX_BANK_ACCOUNT, (_full, label, acct) => {
        return `${label}${assignToken('CUENTA', acct)}`;
    });
    // 3. Cédulas / documentos personales etiquetados
    result = result.replace(REGEX_LABELED_ID, (_full, label, docNum) => {
        return `${label}${assignToken('DOC_ID', docNum)}`;
    });
    if (!options?.preserveBusinessContacts) {
        // 4. Correos electrónicos personales/corporativos
        result = result.replace(REGEX_EMAIL, (email) => assignToken('EMAIL', email));
        // 5. Teléfonos móviles (+57 3xx...)
        result = result.replace(REGEX_PHONE_CO, (phone) => assignToken('TEL', phone));
    }
    return { maskedText: result, maskedCount, replacements };
}
/**
 * Enmascara recursivamente partes de texto en payloads estilo Gemini `contents` / `systemInstruction`
 */
function maskGeminiPayloadPii(params) {
    // Para OCR tributario DIAN RUT o comprobantes de gasto y agenda se preservan correos/teléfonos de negocio
    const preserveBusinessContacts = params.taskType === 'rut_dian' ||
        params.taskType === 'vision_expense' ||
        params.taskType === 'calendar';
    const replacements = new Map();
    let totalMaskedCount = 0;
    const maskPartsArray = (parts) => {
        if (!Array.isArray(parts))
            return [];
        return parts.map((part) => {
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
        }
        else if (Array.isArray(params.systemInstruction.parts)) {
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
function unmaskPiiText(text, replacements) {
    if (!text || replacements.size === 0)
        return text;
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
function buildSafeAuditSummary(rawPromptPreview, taskType) {
    const { maskedText } = maskPiiText((rawPromptPreview || '').slice(0, 180), {
        preserveBusinessContacts: false,
    });
    return `[${taskType}] ${maskedText.replace(/\s+/g, ' ').trim()}`;
}
//# sourceMappingURL=piiMaskingService.js.map