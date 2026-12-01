import { Head, router, usePage } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Download, Info } from 'lucide-react';
import { ShareBars } from '@/components/ledger/charts';
import { Segmented } from '@/components/ledger/segmented';
import { useMoney } from '@/components/ledger/use-money';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { addDays, addMonths, formatDate } from '@/lib/money';
import { cn } from '@/lib/utils';
import { reports } from '@/routes/workspace';
import { transactions as exportTransactions } from '@/routes/workspace/exports';

type Period = 'day' | 'week' | 'month';
type Row = { category: string; total: number; count: number };

type Props = {
    period: Period;
    date: string;
    range: { from: string; to: string };
    hasNext: boolean;
    summary: {
        revenue: number;
        expenses: number;
        estimated_profit: number;
        inflow: number;
        outflow: number;
        net: number;
    };
    income: Row[];
    expense: Row[];
};

export default function Reports({
    period,
    date,
    range,
    hasNext,
    summary: s,
    income,
    expense,
}: Props) {
    const t = useT();
    const { money, locale } = useMoney();
    const workspace = usePage().props.workspace!;

    const go = (next: { period?: Period; date?: string }) =>
        router.get(
            reports.url({ workspace: workspace.slug }),
            { period: next.period ?? period, date: next.date ?? date },
            { preserveScroll: true },
        );

    const step = (dir: 1 | -1) =>
        go({
            date:
                period === 'day'
                    ? addDays(date, dir)
                    : period === 'week'
                      ? addDays(date, 7 * dir)
                      : `${addMonths(date.slice(0, 7), dir)}-01`,
        });

    const full = (d: string) => formatDate(d, locale);
    const rangeLabel =
        range.from === range.to
            ? full(range.from)
            : `${full(range.from)} – ${full(range.to)}`;
    const toRows = (rows: Row[]) =>
        rows.map((r) => ({
            label: r.category,
            value: r.total,
            count: r.count,
        }));

    return (
        <>
            <Head title={t('nav_reports')} />
            <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        {t('nav_reports')}
                    </h1>
                    <Button variant="outline" asChild>
                        <a
                            href={exportTransactions.url(
                                { workspace: workspace.slug },
                                { query: { from: range.from, to: range.to } },
                            )}
                            data-test="export-report-csv"
                        >
                            <Download />
                            {t('export_csv')}
                        </a>
                    </Button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <Segmented
                        label="Period"
                        value={period}
                        onChange={(p) =>
                            go({ period: p, date: workspace.today })
                        }
                        options={[
                            { value: 'day', label: t('period_day') },
                            { value: 'week', label: t('period_week') },
                            { value: 'month', label: t('period_month') },
                        ]}
                    />
                    <div className="inline-flex items-center rounded-lg border">
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Previous"
                            onClick={() => step(-1)}
                        >
                            <ChevronLeft />
                        </Button>
                        <span className="px-1 text-sm font-medium tabular-nums">
                            {rangeLabel}
                        </span>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label="Next"
                            disabled={!hasNext}
                            onClick={() => step(1)}
                        >
                            <ChevronRight />
                        </Button>
                    </div>
                </div>

                <section className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-xl border p-4 sm:grid-cols-3 lg:grid-cols-6">
                    {(
                        [
                            [t('kpi_revenue'), s.revenue, ''],
                            [t('kpi_expenses'), s.expenses, ''],
                            [
                                t('kpi_profit'),
                                s.estimated_profit,
                                s.estimated_profit >= 0
                                    ? 'text-positive'
                                    : 'text-destructive',
                            ],
                            [t('cf_in'), s.inflow, ''],
                            [t('cf_out'), s.outflow, ''],
                            [
                                t('cf_net'),
                                s.net,
                                s.net >= 0
                                    ? 'text-positive'
                                    : 'text-destructive',
                            ],
                        ] as const
                    ).map(([label, value, cls]) => (
                        <div key={label}>
                            <div className="text-xs text-muted-foreground">
                                {label}
                            </div>
                            <div
                                className={cn(
                                    'mt-1 text-lg font-semibold tabular-nums',
                                    cls,
                                )}
                            >
                                {money(value)}
                            </div>
                        </div>
                    ))}
                </section>

                <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-xl border p-4">
                        <h2 className="mb-3 text-sm font-semibold">
                            {t('breakdown_income')}
                        </h2>
                        {income.length ? (
                            <ShareBars rows={toRows(income)} tone="income" />
                        ) : (
                            <p className="py-8 text-center text-sm text-muted-foreground">
                                {t('no_data')}
                            </p>
                        )}
                    </section>
                    <section className="rounded-xl border p-4">
                        <h2 className="mb-3 text-sm font-semibold">
                            {t('breakdown_expense')}
                        </h2>
                        {expense.length ? (
                            <ShareBars rows={toRows(expense)} tone="expense" />
                        ) : (
                            <p className="py-8 text-center text-sm text-muted-foreground">
                                {t('no_data')}
                            </p>
                        )}
                    </section>
                </div>

                <p className="flex gap-2 text-xs text-muted-foreground">
                    <Info className="mt-px size-3.5 shrink-0" />
                    {t('report_disclaimer')}
                </p>
            </div>
        </>
    );
}
