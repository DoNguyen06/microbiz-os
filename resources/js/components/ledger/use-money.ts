import { usePage } from '@inertiajs/react';
import { useLocale } from '@/lib/i18n';
import { formatMoney, formatPlain, parseAmount } from '@/lib/money';
import type { CurrencyCode } from '@/lib/money';

/** Money helpers bound to the current workspace currency and UI language. */
export function useMoney() {
    const locale = useLocale();
    const currency: CurrencyCode = usePage().props.workspace?.currency ?? 'VND';

    return {
        locale,
        currency,
        money: (minor: number, opts?: { sign?: boolean }) =>
            formatMoney(minor, currency, locale, opts),
        plain: (minor: number) => formatPlain(minor, currency, locale),
        parse: (input: string) => parseAmount(input, currency),
    };
}
