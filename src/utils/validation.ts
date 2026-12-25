/** Shared client-side validation helpers reused across ReShare portals. */

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Validates optional or required Indian mobile phone formats (+91 98450 12345 or 10 digits). */
export function isValidIndianPhone(value: string, required = false): boolean {
  const trimmed = value.trim();
  if (!trimmed) return !required;
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return /^[6-9]\d{9}$/.test(digits);
  if (digits.length === 12 && digits.startsWith('91')) {
    return /^[6-9]\d{9}$/.test(digits.slice(2));
  }
  return false;
}

export function isValidInviteCode(value: string): boolean {
  return /^[A-Z]{3}-\d{4}$/.test(value.trim().toUpperCase());
}

export function clampCurrency(value: number, min = 0, max = 500000): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}
