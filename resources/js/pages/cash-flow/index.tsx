import { Head, router, usePage } from '@inertiajs/react';
import { Info } from 'lucide-react';
import { GroupedBars } from '@/components/ledger/charts';
import { MonthPicker, shortMonth } from '@/components/ledger/month-picker';
import { useMoney } from '@/components/ledger/use-money';
import { useT } from '@/lib/i18n';
import { formatDate, monthLabel } from '@/lib/money';
import { cn } from '@/lib/utils';
import { cashFlow as cashFlowRoute } from '@/routes/workspace';

type Movement = {
    id: string;
    date: string;
    direction: 'in' | 'out';
    kind:
        | 'transaction_payment'
        | 'transfer'
        | 'owner_contribution'
        | 'owner_withdrawal'
        | 'adjustment';
    amount_minor: number;
    account: string | null;
    label: string | null;
};

type Props = {
    month: string;
    asOf: string;
    opening: number;
    closing: number;
    cashFlow: {
        inflow: number;
        outflow: number;
        net: number;
        from_customers: number;
        to_suppliers: number;
        owner_contributions: number;
        owner_withdrawals: number;
        transfers: number;
    };
    series: { month: string; a: number; b: number }[];
    accounts: {
        id: string;
        name: string;
        type: string;
        balance_minor: number;
    }[];
    movements: Movement[];
};

export default function CashFlow({
    month,
    opening,
    closing,
    cashFlow: cf,
    series,
    accounts,
    movements,
}: Props) {
    const t = useT();
    const { money, locale } = useMoney();
    const workspace = usePage().props.workspace!;

    const kindLabel = (m: Movement) =>
        m.kind === 'transfer'
            ? t('transfer')
            : m.kind === 'owner_withdrawal'
              ? t('owner_out')
              : m.kind === 'owner_contribution'
                ? t('owner_in')
                : null;

    const line = (label: string, value: number, strong = false) => (
        <div
            className={cn(
                'flex justify-between py-2 text-sm',
                strong && 'border-t font-semibold',
            )}
        >
            <span>{label}</span>
            <span className="tabular-nums">
                {money(value, { sign: !strong })}
            </span>
        </div>
    );

    return (
        <>
            <Head title={t('nav_cash_flow')} />
            <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        {t('nav_cash_flow')}
                    </h1>
                    <MonthPicker
                        month={month}
                        maxMonth={workspace.today.slice(0, 7)}
                        onChange={(m) =>
                            router.get(
                                cashFlowRoute.url({
                                    workspace: workspace.slug,
                                }),
                                { month: m },
                                { preserveScroll: true },
                            )
                        }
                    />
                </div>
                <p className="flex gap-2 text-sm text-muted-foreground">
                    <Info className="mt-0.5 size-4 shrink-0" />
                    {t('cf_explain')}
                </p>

                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {(
                        [
                            [t('cf_in'), cf.inflow, 'text-positive'],
                            [t('cf_out'), cf.outflow, ''],
                            [
                                t('cf_net'),
                                cf.net,
                                cf.net >= 0
                                    ? 'text-positive'
                                    : 'text-destructive',
                            ],
                            [t('cf_position'), closing, ''],
                        ] as const
                    ).map(([label, value, cls]) => (
                        <div key={label} className="rounded-xl border p-4">
                            <div className="text-xs font-medium text-muted-foreground">
                                {label}
                            </div>
                            <div
                                className={cn(
                                    'mt-1.5 text-lg font-semibold tabular-nums sm:text-xl',
                                    cls,
                                )}
                            >
                                {money(value)}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="grid gap-4 xl:grid-cols-3">
                    <section className="rounded-xl border p-4 xl:col-span-2">
                        <h2 className="mb-3 text-sm font-semibold">
                            {t('cf_monthly')}
                        </h2>
                        <GroupedBars
                            data={series.map((x) => ({
                                label: shortMonth(x.month, locale),
                                a: x.a,
                                b: x.b,
                            }))}
                            labels={[t('cf_in'), t('cf_out')]}
                        />
                    </section>
                    <section className="rounded-xl border p-4">
                        <h2 className="mb-1 text-sm font-semibold">
                            {monthLabel(month, locale)}
                        </h2>
                        {line(t('opening'), opening, true)}
                        {line(t('cf_from_customers'), cf.from_customers)}
                        {line(t('cf_to_suppliers'), -cf.to_suppliers)}
                        {line(t('cf_owner_in'), cf.owner_contributions)}
                        {line(t('cf_owner_out'), -cf.owner_withdrawals)}
                        {line(t('closing'), closing, true)}
                        <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                            <span>{t('cf_transfers')}</span>
                            <span className="tabular-nums">
                                {money(cf.transfers)}
                            </span>
                        </div>
                    </section>
                </div>

                <div className="grid gap-4 xl:grid-cols-3">
                    <section className="rounded-xl border p-4">
                        <h2 className="mb-3 text-sm font-semibold">
                            {t('accounts')}
                        </h2>
                        <ul className="space-y-3">
                            {accounts.map((a) => (
                                <li
                                    key={a.id}
                                    className="flex items-center justify-between text-sm"
                                >
                                    <span>{a.name}</span>
                                    <span
                                        className={cn(
                                            'font-semibold tabular-nums',
                                            a.balance_minor < 0 &&
                                                'text-destructive',
                                        )}
                                    >
                                        {money(a.balance_minor)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                    <section className="rounded-xl border p-4 xl:col-span-2">
                        <h2 className="mb-2 text-sm font-semibold">
                            {t('movements')}
                        </h2>
                        {movements.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">
                                {t('no_movements')}
                            </p>
                        ) : (
                            <ul className="max-h-[420px] overflow-y-auto">
                                {movements.map((m) => (
                                    <li
                                        key={m.id}
                                        className="flex items-center gap-3 border-b py-2.5 text-sm last:border-0"
                                    >
                                        <span className="w-12 shrink-0 text-xs text-muted-foreground">
                                            {formatDate(m.date, locale, {
                                                day: '2-digit',
                                                month: '2-digit',
                                            })}
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate">
                                                {[kindLabel(m), m.label]
                                                    .filter(Boolean)
                                                    .join(' · ') || '—'}
                                            </span>
                                            <span className="block text-xs text-muted-foreground">
                                                {m.account}
                                            </span>
                                        </span>
                                        <span
                                            className={cn(
                                                'shrink-0 font-medium tabular-nums',
                                                m.direction === 'in' &&
                                                    'text-positive',
                                                m.kind === 'transfer' &&
                                                    'text-muted-foreground',
                                            )}
                                        >
                                            {m.direction === 'in' ? '+' : '−'}
                                            {money(m.amount_minor)}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </div>
            </div>
        </>
    );
}
