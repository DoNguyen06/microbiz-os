import type { CurrencyCode, Locale, Minor } from './types';

/** ISO 4217 minor-unit exponents. */
export const CURRENCY_EXPONENT: Record<CurrencyCode, number> = { VND: 0, USD: 2 };

/** Upper bound for a single amount: 10^14 minor units (well inside Number.MAX_SAFE_INTEGER). */
export const MAX_AMOUNT: Minor = 100_000_000_000_000;

export function assertMinor(value: number): Minor {
  if (!Number.isSafeInteger(value)) throw new Error(`Not an integer minor amount: ${value}`);
  return value;
}

/** Integer-only sum. */
export function sum(values: Minor[]): Minor {
  let total = 0;
  for (const v of values) total = assertMinor(total + assertMinor(v));
  return total;
}

const SUFFIX: Record<string, number> = { k: 3, n: 3, nghin: 3, 'nghìn': 3, tr: 6, m: 6, trieu: 6, 'triệu': 6, ty: 9, 'tỷ': 9, b: 9 };

/**
 * Parse what a user types into an integer minor amount — no floating point involved.
 * VND (exp 0):  "1.250.000" | "1,250,000" | "1250000" | "150k" | "1,5tr" | "2.5m"
 * USD (exp 2):  "1,250.50" | "1250,5" | "12"
 * Returns null for invalid, zero, negative or fractional-minor input.
 */
export function parseAmount(input: string, currency: CurrencyCode): Minor | null {
  const exp = CURRENCY_EXPONENT[currency];
  const raw = input.trim().toLowerCase().replace(/[\s₫$đ]/g, '').replace(/vnd|usd/g, '');
  if (!raw) return null;

  const m = raw.match(/^(\d[\d.,]*)([a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]*)$/);
  if (!m) return null;
  const [, numPart, suffixRaw] = m;
  let scale = 0;
  if (suffixRaw) {
    if (!(suffixRaw in SUFFIX)) return null;
    scale = SUFFIX[suffixRaw];
  }

  // Decide which separator (if any) is the decimal mark.
  let intDigits: string;
  let fracDigits = '';
  const lastSep = Math.max(numPart.lastIndexOf('.'), numPart.lastIndexOf(','));
  if (lastSep === -1) {
    intDigits = numPart;
  } else {
    const tail = numPart.slice(lastSep + 1);
    const sepChar = numPart[lastSep];
    const sepCount = numPart.split(sepChar).length - 1;
    const otherSepPresent = numPart.includes(sepChar === '.' ? ',' : '.');
    const isDecimal =
      scale > 0
        ? true // "1,5tr" — with a suffix, the separator is always decimal
        : exp > 0 && tail.length > 0 && tail.length <= exp && (sepCount === 1 || otherSepPresent);
    if (isDecimal) {
      intDigits = numPart.slice(0, lastSep).replace(/[.,]/g, '');
      fracDigits = tail;
    } else {
      // grouping separators: every group after the first must be exactly 3 digits
      const groups = numPart.split(/[.,]/);
      if (groups.slice(1).some((g) => g.length !== 3)) return null;
      intDigits = groups.join('');
    }
  }
  if (!/^\d+$/.test(intDigits) || (fracDigits && !/^\d+$/.test(fracDigits))) return null;

  // value = (intDigits.fracDigits) × 10^(scale + exp)  — computed on digit strings
  const shift = scale + exp;
  if (fracDigits.length > shift) {
    const extra = fracDigits.slice(shift);
    if (/[1-9]/.test(extra)) return null; // would need sub-minor precision
    fracDigits = fracDigits.slice(0, shift);
  }
  const digits = (intDigits + fracDigits.padEnd(shift, '0')).replace(/^0+(?=\d)/, '');
  if (digits.length > 15) return null;
  const value = Number(digits);
  if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_AMOUNT) return null;
  return value;
}

function toDecimalString(minor: Minor, exp: number): string {
  const neg = minor < 0;
  const s = String(Math.abs(minor)).padStart(exp + 1, '0');
  const out = exp === 0 ? s : `${s.slice(0, -exp)}.${s.slice(-exp)}`;
  return neg ? `-${out}` : out;
}

const intlLocale = (l: Locale) => (l === 'vi' ? 'vi-VN' : 'en-US');

/** Display only. Uses Intl with a decimal *string* so no float rounding is introduced. */
export function formatMoney(minor: Minor, currency: CurrencyCode, locale: Locale, opts: { sign?: boolean } = {}): string {
  const exp = CURRENCY_EXPONENT[currency];
  const fmt = new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency,
    minimumFractionDigits: exp,
    maximumFractionDigits: exp,
    signDisplay: opts.sign ? 'exceptZero' : 'auto',
  });
  return fmt.format(toDecimalString(minor, exp) as unknown as number);
}

/** Plain grouped number without currency symbol (for inputs). */
export function formatNumber(minor: Minor, currency: CurrencyCode, locale: Locale): string {
  const exp = CURRENCY_EXPONENT[currency];
  return new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: 0, maximumFractionDigits: exp }).format(
    toDecimalString(minor, exp) as unknown as number,
  );
}

/** Compact labels for chart axes: "12,5 tr" / "850k" / "1,2 tỷ" (display only). */
export function formatCompact(minor: Minor, currency: CurrencyCode, locale: Locale): string {
  const exp = CURRENCY_EXPONENT[currency];
  const major = minor / 10 ** exp; // display-only conversion
  const abs = Math.abs(major);
  const units = locale === 'vi' ? (['tỷ', 'tr', 'k'] as const) : (['B', 'M', 'K'] as const);
  const nf = new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 });
  if (abs >= 1e9) return `${nf.format(major / 1e9)}${locale === 'vi' ? ' ' : ''}${units[0]}`;
  if (abs >= 1e6) return `${nf.format(major / 1e6)}${locale === 'vi' ? ' ' : ''}${units[1]}`;
  if (abs >= 1e3) return `${nf.format(major / 1e3)}${units[2]}`;
  return nf.format(major);
}
