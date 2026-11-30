// Display helpers for money. The server is the source of truth for every amount:
// it parses input (MoneyParser.php) and computes all figures. parseAmount() here only
// powers the live "= 1.500.000 ₫" preview while typing and mirrors MoneyParser.php.

export type CurrencyCode = 'VND' | 'USD';
export type Locale = 'vi' | 'en';

export const CURRENCY_EXPONENT: Record<CurrencyCode, number> = {
    VND: 0,
    USD: 2,
};
const MAX_AMOUNT = 100_000_000_000_000;

const SUFFIX: Record<string, number> = {
    k: 3,
    n: 3,
    nghin: 3,
    nghìn: 3,
    tr: 6,
    m: 6,
    trieu: 6,
    triệu: 6,
    ty: 9,
    tỷ: 9,
    b: 9,
};

export function parseAmount(
    input: string,
    currency: CurrencyCode,
): number | null {
    const exp = CURRENCY_EXPONENT[currency];
    const raw = input
        .trim()
        .toLowerCase()
        .replace(/[\s ₫$đ]/g, '')
        .replace(/vnd|usd/g, '');
    if (!raw) return null;
    const m = raw.match(/^(\d[\d.,]*)(\p{L}*)$/u);
    if (!m) return null;
    const [, numPart, suffix] = m;
    let scale = 0;
    if (suffix) {
        if (!(suffix in SUFFIX)) return null;
        scale = SUFFIX[suffix];
    }
    let intDigits: string;
    let fracDigits = '';
    const lastSep = Math.max(
        numPart.lastIndexOf('.'),
        numPart.lastIndexOf(','),
    );
    if (lastSep === -1) {
        intDigits = numPart;
    } else {
        const tail = numPart.slice(lastSep + 1);
        const sepChar = numPart[lastSep];
        const sepCount = numPart.split(sepChar).length - 1;
        const otherSep = numPart.includes(sepChar === '.' ? ',' : '.');
        const isDecimal =
            scale > 0
                ? true
                : exp > 0 &&
                  tail.length > 0 &&
                  tail.length <= exp &&
                  (sepCount === 1 || otherSep);
        if (isDecimal) {
            intDigits = numPart.slice(0, lastSep).replace(/[.,]/g, '');
            fracDigits = tail;
        } else {
            const groups = numPart.split(/[.,]/);
            if (groups.slice(1).some((g) => g.length !== 3)) return null;
            intDigits = groups.join('');
        }
    }
    if (!/^\d+$/.test(intDigits) || (fracDigits && !/^\d+$/.test(fracDigits)))
        return null;
    const shift = scale + exp;
    if (fracDigits.length > shift) {
        if (/[1-9]/.test(fracDigits.slice(shift))) return null;
        fracDigits = fracDigits.slice(0, shift);
    }
    const digits = (intDigits + fracDigits.padEnd(shift, '0')).replace(
        /^0+/,
        '',
    );
    if (!digits || digits.length > 15) return null;
    const value = Number(digits);
    return value > 0 && value <= MAX_AMOUNT ? value : null;
}

function toDecimalString(minor: number, exp: number): string {
    const neg = minor < 0;
    const s = String(Math.abs(minor)).padStart(exp + 1, '0');
    const out = exp === 0 ? s : `${s.slice(0, -exp)}.${s.slice(-exp)}`;
    return neg ? `-${out}` : out;
}

const intlLocale = (l: Locale) => (l === 'vi' ? 'vi-VN' : 'en-US');

export function formatMoney(
    minor: number,
    currency: CurrencyCode,
    locale: Locale,
    opts: { sign?: boolean } = {},
): string {
    const exp = CURRENCY_EXPONENT[currency];
    return new Intl.NumberFormat(intlLocale(locale), {
        style: 'currency',
        currency,
        minimumFractionDigits: exp,
        maximumFractionDigits: exp,
        signDisplay: opts.sign ? 'exceptZero' : 'auto',
    }).format(toDecimalString(minor, exp) as unknown as number);
}

/** Plain number for pre-filling inputs, e.g. "1.500.000". */
/** Compact axis labels: "12,5 tr" / "850k" / "1,2 tỷ" (display only). */
export function formatCompact(
    minor: number,
    currency: CurrencyCode,
    locale: Locale,
): string {
    const major = minor / 10 ** CURRENCY_EXPONENT[currency]; // display-only conversion
    const abs = Math.abs(major);
    const nf = new Intl.NumberFormat(intlLocale(locale), {
        maximumFractionDigits: 1,
    });
    const [b, m, k] = locale === 'vi' ? [' tỷ', ' tr', 'k'] : ['B', 'M', 'K'];
    if (abs >= 1e9) return `${nf.format(major / 1e9)}${b}`;
    if (abs >= 1e6) return `${nf.format(major / 1e6)}${m}`;
    if (abs >= 1e3) return `${nf.format(major / 1e3)}${k}`;
    return nf.format(major);
}

export function formatPlain(
    minor: number,
    currency: CurrencyCode,
    locale: Locale,
): string {
    const exp = CURRENCY_EXPONENT[currency];
    return new Intl.NumberFormat(intlLocale(locale), {
        maximumFractionDigits: exp,
    }).format(toDecimalString(minor, exp) as unknown as number);
}

export function formatDate(
    date: string,
    locale: Locale,
    opts: Intl.DateTimeFormatOptions = {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    },
): string {
    const [y, m, d] = date.split('-').map(Number);
    return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
        ...opts,
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function addMonths(month: string, delta: number): string {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function addDays(date: string, days: number): string {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function monthLabel(month: string, locale: Locale): string {
    const [y, m] = month.split('-').map(Number);
    if (locale === 'vi') return `Tháng ${m}/${y}`;
    return new Intl.DateTimeFormat('en-US', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(Date.UTC(y, m - 1, 1)));
}
