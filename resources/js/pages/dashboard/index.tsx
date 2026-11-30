import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ChevronRight,
    HelpCircle,
    Landmark,
    Smartphone,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { GroupedBars } from '@/components/ledger/charts';
import { MonthPicker, shortMonth } from '@/components/ledger/month-picker';
import { TxDetail } from '@/components/ledger/tx-detail';
import { TxRow } from '@/components/ledger/tx-row';
import { useMoney } from '@/components/ledger/use-money';
import { Badge } from '@/components/ui/badge';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { formatDate } from '@/lib/money';
import { cn } from '@/lib/utils';
import { cashFlow, dashboard } from '@/routes/workspace';
import { index as transactionsIndex } from '@/routes/workspace/transactions';
import type { LedgerTransaction } from '@/types/ledger';

type Summary = {
    revenue: number;
    expenses: number;
    estimated_profit: number;
    cash_balance: number;
    receivables: number;
    payables: number;
};

type Props = {
    month: string;
    asOf: string;
    summary: Summary;
    previous: Summary;
    series: { month: string; a: number; b: number }[];
    accounts: {
        id: string;
        name: string;
        type: string;
        balance_minor: number;
    }[];
    recent: LedgerTransaction[];
    openItems: LedgerTransaction[];
    overdueTotal: number;
    projects:
        | {
              project_id: string;
              name: string;
              revenue: number;
              estimated_profit: number;
              received: number;
              outstanding: number;
          }[]
        | null;
};

const ACCOUNT_ICON: Record<string, typeof Wallet> = {
    cash: Wallet,
    bank: Landmark,
    ewallet: Smartphone,
};

function Delta({
    now,
    prev,
    invert = false,
}: {
    now: number;
    prev: number;
    invert?: boolean;
}) {
    const t = useT();
    if (prev === 0) return null;
    const pct = Math.round(((now - prev) * 100) / Math.abs(prev));
    const good = invert ? pct <= 0 : pct >= 0;
    return (
        <span
            className={cn(
                'text-xs font-medium',
                good ? 'text-positive' : 'text-destructive',
            )}
        >
            {pct >= 0 ? '▲' : '▼'} {Math.abs(pct)}%{' '}
            <span className="font-normal text-muted-foreground">
                {t('vs_last_month')}
            </span>
        </span>
    );
}

function Kpi({
    label,
    hint,
    value,
    accent,
    children,
}: {
    label: MsgKey;
    hint: MsgKey;
    value: string;
    accent?: boolean;
    children?: ReactNode;
}) {
    const t = useT();
    return (
        <div
            className={cn(
                'flex flex-col rounded-xl border p-4',
                accent && 'border-primary/30 bg-primary/5',
            )}
        >
            <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
                {t(label)}
                <Tooltip>
                    <TooltipTrigger aria-label={t(hint)}>
                        <HelpCircle className="size-3.5" />
                    </TooltipTrigger>
                    <TooltipContent>{t(hint)}</TooltipContent>
                </Tooltip>
            </div>
            <div className="mt-1.5 text-lg font-semibold tracking-tight tabular-nums sm:text-xl xl:text-2xl">
                {value}
            </div>
            <div className="mt-1 min-h-4 text-xs text-muted-foreground">
                {children}
            </div>
        </div>
    );
}

export default function Dashboard(props: Props) {
    const {
        month,
        asOf,
        summary: s,
        previous: p,
        series,
        accounts,
        recent,
        openItems,
        overdueTotal,
        projects,
    } = props;
    const t = useT();
    const { money, locale } = useMoney();
    const workspace = usePage().props.workspace!;
    const ws = { workspace: workspace.slug };
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const selected =
        [...recent, ...openItems].find((x) => x.id === selectedId) ?? null;

    return (
        <>
            <Head title={t('nav_dashboard')} />
            <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {t('nav_dashboard')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {workspace.name} ·{' '}
                            {t(`profile_${workspace.profile}` as MsgKey)}
                        </p>
                    </div>
                    <MonthPicker
                        month={month}
                        maxMonth={workspace.today.slice(0, 7)}
                        onChange={(m) =>
                            router.get(
                                dashboard.url(ws),
                                { month: m },
                                { preserveScroll: true },
                            )
                        }
                    />
                </div>

                {overdueTotal > 0 && (
                    <Link
                        href={transactionsIndex.url(ws, {
                            query: { filter: 'open' },
                        })}
                        className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                    >
                        <AlertCircle className="size-4 shrink-0" />
                        <span>
                            <b className="tabular-nums">
                                {money(overdueTotal)}
                            </b>{' '}
                            {t('overdue_banner')}
                        </span>
                        <ChevronRight className="ml-auto size-4" />
                    </Link>
                )}

                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    <Kpi
                        label="kpi_revenue"
                        hint="kpi_revenue_hint"
                        value={money(s.revenue)}
                    >
                        <Delta now={s.revenue} prev={p.revenue} />
                    </Kpi>
                    <Kpi
                        label="kpi_expenses"
                        hint="kpi_expenses_hint"
                        value={money(s.expenses)}
                    >
                        <Delta now={s.expenses} prev={p.expenses} invert />
                    </Kpi>
                    <Kpi
                        label="kpi_profit"
                        hint="kpi_profit_hint"
                        value={money(s.estimated_profit)}
                    >
                        {s.revenue > 0 && (
                            <span>
                                {t('margin')}{' '}
                                <b
                                    className={
                                        s.estimated_profit >= 0
                                            ? 'text-positive'
                                            : 'text-destructive'
                                    }
                                >
                                    {Math.round(
                                        (s.estimated_profit * 100) / s.revenue,
                                    )}
                                    %
                                </b>
                            </span>
                        )}
                    </Kpi>
                    <Kpi
                        label="kpi_cash"
                        hint="kpi_cash_hint"
                        value={money(s.cash_balance)}
                        accent
                    >
                        {t('as_of')}{' '}
                        {formatDate(asOf, locale, {
                            day: '2-digit',
                            month: '2-digit',
                        })}
                    </Kpi>
                </div>

                <div className="grid gap-4 xl:grid-cols-3">
                    <section className="rounded-xl border p-4 xl:col-span-2">
                        <h2 className="text-sm font-semibold">
                            {t('chart_title')}
                        </h2>
                        <p className="mb-3 text-xs text-muted-foreground">
                            {t('chart_sub')}
                        </p>
                        <GroupedBars
                            data={series.map((x) => ({
                                label: shortMonth(x.month, locale),
                                a: x.a,
                                b: x.b,
                            }))}
                            labels={[t('kpi_revenue'), t('kpi_expenses')]}
                        />
                    </section>

                    <div className="grid content-start gap-4 sm:grid-cols-2 xl:grid-cols-1">
                        <section className="space-y-3 rounded-xl border p-4">
                            <div className="flex items-baseline justify-between gap-3">
                                <span className="text-sm font-medium text-muted-foreground">
                                    {t('kpi_receivables')}
                                </span>
                                <span className="text-lg font-semibold text-warning tabular-nums">
                                    {money(s.receivables)}
                                </span>
                            </div>
                            <div className="flex items-baseline justify-between gap-3 border-t pt-3">
                                <span className="text-sm font-medium text-muted-foreground">
                                    {t('kpi_payables')}
                                </span>
                                <span className="text-lg font-semibold tabular-nums">
                                    {money(s.payables)}
                                </span>
                            </div>
                        </section>
                        <section className="rounded-xl border p-4">
                            <div className="mb-3 flex items-center justify-between">
                                <h2 className="text-sm font-semibold">
                                    {t('accounts')}
                                </h2>
                                <Link
                                    href={cashFlow.url(ws)}
                                    className="text-xs font-medium underline-offset-4 hover:underline"
                                >
                                    {t('nav_cash_flow')}
                                </Link>
                            </div>
                            <ul className="space-y-2.5">
                                {accounts.map((a) => {
                                    const Icon = ACCOUNT_ICON[a.type] ?? Wallet;
                                    return (
                                        <li
                                            key={a.id}
                                            className="flex items-center gap-3 text-sm"
                                        >
                                            <span className="grid size-8 place-items-center rounded-lg bg-muted text-muted-foreground">
                                                <Icon className="size-4" />
                                            </span>
                                            <span className="flex-1 truncate">
                                                {a.name}
                                            </span>
                                            <span
                                                className={cn(
                                                    'font-medium tabular-nums',
                                                    a.balance_minor < 0 &&
                                                        'text-destructive',
                                                )}
                                            >
                                                {money(a.balance_minor)}
                                            </span>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    </div>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-xl border p-4">
                        <div className="mb-2 flex items-center justify-between">
                            <h2 className="text-sm font-semibold">
                                {t('recent')}
                            </h2>
                            <Link
                                href={transactionsIndex.url(ws)}
                                className="text-xs font-medium underline-offset-4 hover:underline"
                            >
                                {t('view_all')}
                            </Link>
                        </div>
                        {recent.length === 0 ? (
                            <p className="py-6 text-center text-sm text-muted-foreground">
                                {t('no_results')}
                            </p>
                        ) : (
                            <div className="-mx-2">
                                {recent.map((x) => (
                                    <TxRow
                                        key={x.id}
                                        tx={x}
                                        onClick={() => setSelectedId(x.id)}
                                    />
                                ))}
                            </div>
                        )}
                    </section>

                    {projects && projects.length > 0 ? (
                        <section className="rounded-xl border p-4">
                            <h2 className="text-sm font-semibold">
                                {t('projects')}
                            </h2>
                            <p className="mb-3 text-xs text-muted-foreground">
                                {t('projects_sub')}
                            </p>
                            <ul className="space-y-3">
                                {projects.map((pr) => {
                                    const pct = pr.revenue
                                        ? Math.round(
                                              (pr.received * 100) / pr.revenue,
                                          )
                                        : 0;
                                    return (
                                        <li key={pr.project_id}>
                                            <div className="flex items-baseline justify-between gap-3 text-sm">
                                                <span className="truncate font-medium">
                                                    {pr.name}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'shrink-0 font-semibold tabular-nums',
                                                        pr.estimated_profit >= 0
                                                            ? 'text-positive'
                                                            : 'text-destructive',
                                                    )}
                                                >
                                                    {money(pr.estimated_profit)}
                                                </span>
                                            </div>
                                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-primary"
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                            <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                                                <span>
                                                    {t('collected')} {pct}%
                                                </span>
                                                {pr.outstanding > 0 && (
                                                    <span className="tabular-nums">
                                                        {t('remaining')}{' '}
                                                        {money(pr.outstanding)}
                                                    </span>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    ) : (
                        <section className="rounded-xl border p-4">
                            <h2 className="text-sm font-semibold">
                                {t('open_items')}
                            </h2>
                            <p className="mb-2 text-xs text-muted-foreground">
                                {t('open_items_sub')}
                            </p>
                            {openItems.length === 0 ? (
                                <p className="py-6 text-center text-sm text-muted-foreground">
                                    {t('nothing_open')}
                                </p>
                            ) : (
                                <div className="-mx-2">
                                    {openItems.map((x) => (
                                        <button
                                            key={x.id}
                                            type="button"
                                            onClick={() => setSelectedId(x.id)}
                                            className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-muted/60"
                                        >
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate text-sm font-medium">
                                                    {x.description ||
                                                        x.category}
                                                </span>
                                                <span className="block truncate text-xs text-muted-foreground">
                                                    {x.contact ?? '—'}
                                                </span>
                                            </span>
                                            <span className="flex flex-col items-end gap-1">
                                                <span
                                                    className={cn(
                                                        'text-sm font-semibold tabular-nums',
                                                        x.kind === 'income' &&
                                                            'text-positive',
                                                    )}
                                                >
                                                    {money(x.outstanding_minor)}
                                                </span>
                                                {x.due_date && (
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            x.due_date <
                                                            workspace.today
                                                                ? 'border-destructive/40 text-destructive'
                                                                : 'border-warning/40 text-warning'
                                                        }
                                                    >
                                                        {x.due_date <
                                                        workspace.today
                                                            ? t('overdue')
                                                            : t('due_on')}{' '}
                                                        {formatDate(
                                                            x.due_date,
                                                            locale,
                                                            {
                                                                day: '2-digit',
                                                                month: '2-digit',
                                                            },
                                                        )}
                                                    </Badge>
                                                )}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </section>
                    )}
                </div>
            </div>

            <TxDetail
                tx={selected}
                options={{
                    accounts,
                    categories: [],
                    contacts: [],
                    projects: [],
                }}
                onClose={() => setSelectedId(null)}
            />
        </>
    );
}
