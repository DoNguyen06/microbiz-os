import { useState } from 'react';
import { useMoney } from '@/components/ledger/use-money';
import { useT } from '@/lib/i18n';
import { formatCompact } from '@/lib/money';
import { cn } from '@/lib/utils';

export type BarGroup = { label: string; a: number; b: number };

/**
 * Two series (income/expense or in/out) as grouped bars on ONE axis.
 * Hover/tap shows a tooltip; a table view is always available.
 */
export function GroupedBars({
    data,
    labels,
    height = 220,
}: {
    data: BarGroup[];
    labels: [string, string];
    height?: number;
}) {
    const t = useT();
    const { money, currency, locale } = useMoney();
    const [hover, setHover] = useState<number | null>(null);
    const [table, setTable] = useState(false);

    const W = 640;
    const H = height;
    const padL = 56;
    const padB = 26;
    const padT = 8;
    const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
    const mag = 10 ** Math.floor(Math.log10(max));
    const niceMax =
        [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= max) ?? max;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(niceMax * f));
    const plotH = H - padB - padT;
    const y = (v: number) => padT + plotH - (v / niceMax) * plotH;
    const groupW = (W - padL) / Math.max(1, data.length);
    const barW = Math.min(22, groupW * 0.28);

    const bar = (x: number, v: number, cls: string) => {
        const top = y(v);
        const h = H - padB - top;
        if (h <= 0) return null;
        const r = Math.min(4, h, barW / 2);
        return (
            <path
                className={cls}
                d={`M${x},${H - padB} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${H - padB} Z`}
            />
        );
    };

    return (
        <div>
            <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                    <i className="size-2.5 rounded-sm bg-income" />
                    {labels[0]}
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <i className="size-2.5 rounded-sm bg-expense" />
                    {labels[1]}
                </span>
                <button
                    type="button"
                    className="ml-auto font-medium text-foreground underline-offset-4 hover:underline"
                    onClick={() => setTable((v) => !v)}
                >
                    {table ? t('show_chart') : t('show_table')}
                </button>
            </div>

            {table ? (
                <div className="overflow-x-auto">
                    <table className="w-full text-sm tabular-nums">
                        <thead>
                            <tr className="text-left text-xs text-muted-foreground">
                                <th className="py-1.5 font-medium">
                                    {t('month')}
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    {labels[0]}
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    {labels[1]}
                                </th>
                                <th className="py-1.5 text-right font-medium">
                                    ±
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.map((d) => (
                                <tr key={d.label} className="border-t">
                                    <td className="py-2">{d.label}</td>
                                    <td className="py-2 text-right">
                                        {money(d.a)}
                                    </td>
                                    <td className="py-2 text-right">
                                        {money(d.b)}
                                    </td>
                                    <td
                                        className={cn(
                                            'py-2 text-right font-medium',
                                            d.a - d.b >= 0
                                                ? 'text-positive'
                                                : 'text-destructive',
                                        )}
                                    >
                                        {money(d.a - d.b, { sign: true })}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="relative">
                    <svg
                        viewBox={`0 0 ${W} ${H}`}
                        className="block h-auto w-full"
                        role="img"
                        aria-label={`${labels[0]} / ${labels[1]}`}
                    >
                        {ticks.map((tv) => (
                            <g key={tv}>
                                <line
                                    x1={padL}
                                    x2={W}
                                    y1={y(tv)}
                                    y2={y(tv)}
                                    className="stroke-border"
                                    strokeWidth={tv === 0 ? 1 : 0.75}
                                />
                                <text
                                    x={padL - 8}
                                    y={y(tv) + 4}
                                    textAnchor="end"
                                    className="fill-muted-foreground text-[11px] tabular-nums"
                                >
                                    {formatCompact(tv, currency, locale)}
                                </text>
                            </g>
                        ))}
                        {data.map((d, i) => {
                            const cx = padL + groupW * i + groupW / 2;
                            return (
                                <g key={d.label}>
                                    {hover === i && (
                                        <rect
                                            x={padL + groupW * i + 2}
                                            y={padT}
                                            width={groupW - 4}
                                            height={plotH}
                                            rx={8}
                                            className="fill-muted"
                                        />
                                    )}
                                    {bar(cx - barW - 1, d.a, 'fill-income')}
                                    {bar(cx + 1, d.b, 'fill-expense')}
                                    <text
                                        x={cx}
                                        y={H - 8}
                                        textAnchor="middle"
                                        className={cn(
                                            'text-[11px]',
                                            hover === i
                                                ? 'fill-foreground'
                                                : 'fill-muted-foreground',
                                        )}
                                    >
                                        {d.label}
                                    </text>
                                    <rect
                                        x={padL + groupW * i}
                                        y={0}
                                        width={groupW}
                                        height={H}
                                        fill="transparent"
                                        onMouseEnter={() => setHover(i)}
                                        onMouseLeave={() => setHover(null)}
                                        onClick={() =>
                                            setHover(hover === i ? null : i)
                                        }
                                    />
                                </g>
                            );
                        })}
                    </svg>
                    {hover !== null && (
                        <div
                            className="pointer-events-none absolute top-1 z-10 min-w-44 rounded-lg border bg-popover px-3 py-2 text-xs shadow-md"
                            style={{
                                left: `clamp(0px, calc(${((padL + groupW * hover + groupW / 2) / W) * 100}% - 88px), calc(100% - 180px))`,
                            }}
                        >
                            <div className="mb-1 font-semibold">
                                {data[hover].label}
                            </div>
                            <div className="flex justify-between gap-4 tabular-nums">
                                <span className="inline-flex items-center gap-1.5">
                                    <i className="size-2 rounded-sm bg-income" />
                                    {labels[0]}
                                </span>
                                {money(data[hover].a)}
                            </div>
                            <div className="flex justify-between gap-4 tabular-nums">
                                <span className="inline-flex items-center gap-1.5">
                                    <i className="size-2 rounded-sm bg-expense" />
                                    {labels[1]}
                                </span>
                                {money(data[hover].b)}
                            </div>
                            <div className="mt-1 flex justify-between gap-4 border-t pt-1 font-medium tabular-nums">
                                <span>±</span>
                                {money(data[hover].a - data[hover].b, {
                                    sign: true,
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

/** Single-series horizontal share bars (category breakdown). */
export function ShareBars({
    rows,
    tone,
}: {
    rows: { label: string; value: number; count: number }[];
    tone: 'income' | 'expense';
}) {
    const t = useT();
    const { money } = useMoney();
    const total = rows.reduce((s, r) => s + r.value, 0);
    const max = Math.max(1, ...rows.map((r) => r.value));

    return (
        <ul className="space-y-3">
            {rows.map((r) => (
                <li key={r.label}>
                    <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate">
                            {r.label}{' '}
                            <span className="text-xs text-muted-foreground">
                                · {r.count} {t('tx_count')}
                            </span>
                        </span>
                        <span className="shrink-0 font-medium tabular-nums">
                            {money(r.value)}
                        </span>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                                className={cn(
                                    'h-full rounded-full',
                                    tone === 'income'
                                        ? 'bg-income'
                                        : 'bg-expense',
                                )}
                                style={{ width: `${(r.value / max) * 100}%` }}
                            />
                        </div>
                        <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                            {total ? Math.round((r.value * 100) / total) : 0}%
                        </span>
                    </div>
                </li>
            ))}
        </ul>
    );
}
