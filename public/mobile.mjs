// WhatsApp recipients are stored as international digits, never a display string.
// Validate syntax only. This cannot verify registration or number ownership.
export function validMobile(digits) {
  return typeof digits === 'string' && /^[1-9]\d{7,14}$/u.test(digits)
    && (!digits.startsWith('91') || /^91[6-9]\d{9}$/u.test(digits));
}

export function normalizeMobile(raw) {
  if (typeof raw !== 'string' || raw.length > 64) return null;
  const text = raw.trim();
  if (!text) return '';
  const number = text.replace(/[०-९]/gu, d => String('०१२३४५६७८९'.indexOf(d)))
    .replace(/[\s().\-‐‑–]/gu, '');
  if (/^0?[6-9]\d{9}$/u.test(number)) return '91' + number.slice(-10);
  if (/^91[6-9]\d{9}$/u.test(number)) return number;
  if (!/^(?:\+|00)/u.test(number)) return null;
  const digits = number.replace(/^(?:\+|00)/u, '');
  return validMobile(digits) ? digits : null;
}
