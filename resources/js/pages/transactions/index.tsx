import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Landmark,
    Plus,
    Search,
    Smartphone,
    Upload,
    Wallet,
    Download,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { QuickAdd } from '@/components/ledger/quick-add';
import { Segmented } from '@/components/ledger/segmented';
import { TxDetail } from '@/components/ledger/tx-detail';
import { TxRow } from '@/components/ledger/tx-row';
import { useMoney } from '@/components/ledger/use-money';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useT } from '@/lib/i18n';
import { addMonths, monthLabel } from '@/lib/money';
import { transactions as exportTransactions } from '@/routes/workspace/exports';
import { create as importCreate } from '@/routes/workspace/imports';
import { index as transactionsIndex } from '@/routes/workspace/transactions';

function lastDayOf(month: string): string {
    const [y, m] = month.split('-').map(Number);
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
import type { LedgerOptions, LedgerTransaction } from '@/types/ledger';

type Filter = 'all' | 'income' | 'expense' | 'open';

type Props = {
    transactions: LedgerTransaction[];
    totals: { income: number; expense: number };
    filters: { month: string; filter: Filter; q: string; voided: boolean };
    options: LedgerOptions;
};

const ACCOUNT_ICON: Record<string, typeof Wallet> = {
    cash: Wallet,
    bank: Landmark,
    ewallet: Smartphone,
};

export default function TransactionsIndex({
    transactions,
    totals,
    filters,
    options,
}: Props) {
    const t = useT();
    const { money, locale } = useMoney();
    const workspace = usePage().props.workspace!;
    const [adding, setAdding] = useState(false);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [q, setQ] = useState(filters.q);

    const visit = (patch: Partial<Props['filters']>) => {
        const next = { ...filters, ...patch };
        router.get(
            transactionsIndex.url({ workspace: workspace.slug }),
            {
                month: next.month,
                filter: next.filter === 'all' ? undefined : next.filter,
                q: next.q || undefined,
                voided: next.voided ? 1 : undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    // debounce search
    useEffect(() => {
        if (q === filters.q) return;
        const id = setTimeout(() => visit({ q }), 300);
        return () => clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q]);

    const groups = useMemo(() => {
        const map = new Map<string, LedgerTransaction[]>();
        for (const tx of transactions)
            map.set(tx.date, [...(map.get(tx.date) ?? []), tx]);
        return [...map.entries()];
    }, [transactions]);

    const selected = transactions.find((x) => x.id === selectedId) ?? null;
    const currentMonth = workspace.today.slice(0, 7);
    const ws = { workspace: workspace.slug };

    const dayLabel = (d: string) => {
        const [y, m, dd] = d.split('-').map(Number);
        return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
            weekday: 'long',
            day: 'numeric',
            month: 'numeric',
            timeZone: 'UTC',
        }).format(new Date(Date.UTC(y, m - 1, dd)));
    };

    return (
        <>
            <Head title={t('nav_transactions')} />
            <div className="mx-auto w-full max-w-5xl space-y-4 p-4 pb-24 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {t('nav_transactions')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {workspace.name}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        {filters.filter !== 'open' && (
                            <div className="inline-flex items-center rounded-lg border">
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Previous month"
                                    onClick={() =>
                                        visit({
                                            month: addMonths(filters.month, -1),
                                        })
                                    }
                                >
                                    <ChevronLeft />
                                </Button>
                                <span className="min-w-28 text-center text-sm font-medium">
                                    {monthLabel(filters.month, locale)}
                                </span>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Next month"
                                    disabled={filters.month >= currentMonth}
                                    onClick={() =>
                                        visit({
                                            month: addMonths(filters.month, 1),
                                        })
                                    }
                                >
                                    <ChevronRight />
                                </Button>
                            </div>
                        )}
                        <Button variant="outline" asChild>
                            <a
                                href={exportTransactions.url(ws, {
                                    query: {
                                        from: `${filters.month}-01`,
                                        to: lastDayOf(filters.month),
                                    },
                                })}
                                data-test="export-csv"
                            >
                                <Download />
                                <span className="hidden sm:inline">
                                    {t('export_csv')}
                                </span>
                            </a>
                        </Button>
                        {workspace.canWrite && (
                            <Button variant="outline" asChild>
                                <Link href={importCreate.url(ws)}>
                                    <Upload />
                                    <span className="hidden sm:inline">
                                        {t('import_csv')}
                                    </span>
                                </Link>
                            </Button>
                        )}
                        {workspace.canWrite && (
                            <Button
                                onClick={() => setAdding(true)}
                                className="hidden md:inline-flex"
                                data-test="open-quick-add"
                            >
                                <Plus />
                                {t('add')}
                            </Button>
                        )}
                    </div>
                </div>

                {!workspace.canWrite && (
                    <p className="rounded-lg border bg-muted/50 px-4 py-2 text-sm text-muted-foreground">
                        {t('read_only')}
                    </p>
                )}

                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <div className="rounded-xl border p-4">
                        <div className="text-xs text-muted-foreground">
                            {t('total_income')}
                        </div>
                        <div className="mt-1 text-lg font-semibold text-positive tabular-nums">
                            {money(totals.income)}
                        </div>
                    </div>
                    <div className="rounded-xl border p-4">
                        <div className="text-xs text-muted-foreground">
                            {t('total_expense')}
                        </div>
                        <div className="mt-1 text-lg font-semibold tabular-nums">
                            {money(totals.expense)}
                        </div>
                    </div>
                    <div className="col-span-2 rounded-xl border p-4">
                        <div className="mb-2 text-xs text-muted-foreground">
                            {t('accounts')}
                        </div>
                        <ul className="grid gap-1.5 sm:grid-cols-2">
                            {options.accounts.map((a) => {
                                const Icon = ACCOUNT_ICON[a.type] ?? Wallet;
                                return (
                                    <li
                                        key={a.id}
                                        className="flex items-center gap-2 text-sm"
                                    >
                                        <Icon className="size-4 text-muted-foreground" />
                                        <span className="flex-1 truncate">
                                            {a.name}
                                        </span>
                                        <span className="font-medium tabular-nums">
                                            {money(a.balance_minor)}
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Segmented
                        label="Filter"
                        value={filters.filter}
                        onChange={(f) => visit({ filter: f })}
                        options={[
                            { value: 'all', label: t('all') },
                            { value: 'income', label: t('income') },
                            { value: 'expense', label: t('expense') },
                            { value: 'open', label: t('open_only') },
                        ]}
                    />
                    <div className="relative flex-1">
                        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            className="pl-9"
                            placeholder={t('search')}
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                        />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                        <input
                            type="checkbox"
                            checked={filters.voided}
                            onChange={(e) =>
                                visit({ voided: e.target.checked })
                            }
                        />
                        {t('show_voided')}
                    </label>
                </div>

                <div className="rounded-xl border p-2">
                    {groups.length === 0 ? (
                        <div className="px-4 py-12 text-center">
                            <p className="font-medium">{t('no_results')}</p>
                            {workspace.canWrite && (
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {t('no_results_hint')}
                                </p>
                            )}
                        </div>
                    ) : (
                        groups.map(([date, list]) => (
                            <div key={date} className="mb-1">
                                <div className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground capitalize">
                                    {dayLabel(date)}
                                </div>
                                {list.map((tx) => (
                                    <TxRow
                                        key={tx.id}
                                        tx={tx}
                                        onClick={() => setSelectedId(tx.id)}
                                    />
                                ))}
                            </div>
                        ))
                    )}
                </div>
            </div>

            {workspace.canWrite && (
                <Button
                    onClick={() => setAdding(true)}
                    size="icon"
                    aria-label={t('add')}
                    className="fixed right-5 bottom-5 z-30 size-14 rounded-2xl shadow-lg md:hidden"
                >
                    <Plus className="size-6" />
                </Button>
            )}

            <QuickAdd
                open={adding}
                onOpenChange={setAdding}
                options={options}
            />
            <TxDetail
                tx={selected}
                options={options}
                onClose={() => setSelectedId(null)}
            />
        </>
    );
}
