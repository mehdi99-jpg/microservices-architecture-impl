const DECIMAL_PRICE_REGEX = /^\d+(?:\.\d{1,2})?$/;
const WHOLE_NUMBER_REGEX = /^\d+$/;
const EMAIL_WITH_DOMAIN_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeDecimalInput(raw: string): string {
  return String(raw ?? '').trim().replace(',', '.');
}

export function parseStrictPrice(raw: string): { valid: boolean; value: number; reason?: string } {
  const normalized = normalizeDecimalInput(raw);
  if (!normalized) {
    return { valid: false, value: NaN, reason: 'required' };
  }
  if (/[eE]/.test(normalized)) {
    return { valid: false, value: NaN, reason: 'format' };
  }
  if (normalized.startsWith('-')) {
    return { valid: false, value: NaN, reason: 'min' };
  }
  if (!DECIMAL_PRICE_REGEX.test(normalized)) {
    return { valid: false, value: NaN, reason: 'decimals' };
  }
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0.01) {
    return { valid: false, value: NaN, reason: 'min' };
  }
  return { valid: true, value: num };
}

export function parseStrictWholeNumber(
  raw: string,
  minValue: number,
): { valid: boolean; value: number; reason?: string } {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    return { valid: false, value: NaN, reason: 'required' };
  }
  if (!WHOLE_NUMBER_REGEX.test(trimmed)) {
    return { valid: false, value: NaN, reason: 'integer' };
  }
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < minValue) {
    return { valid: false, value: NaN, reason: 'min' };
  }
  return { valid: true, value: num };
}

export function isValidTrimmedEmail(raw: string): boolean {
  return EMAIL_WITH_DOMAIN_REGEX.test(String(raw ?? '').trim());
}
