import { useState } from 'react';
import type { Minor } from '../domain/types';
import { useApp } from '../store';
import { cx } from '../ui';

export interface BarGroup {
  label: string;
  a: Minor; // series A (income / money in)
  b: Minor; // series B (expense / money out)
}

/** Grouped bars, two series, one axis, hover tooltip, optional table view. */
export function GroupedBars({ data, labels, height = 220 }: { data: BarGroup[]; labels: [string, string]; height?: number }) {
  const { compact, money, t } = useApp();
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  const W = 640;
  const H = height;
  const padL = 52;
  const padB = 26;
  const padT = 8;
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  // nice max: round up to 1/2/5 × 10^n
  const mag = 10 ** Math.floor(Math.log10(max));
  const niceMax = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((v) => v >= max) ?? max;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(niceMax * f));
  const plotH = H - padB - padT;
  const y = (v: number) => padT + plotH - (v / niceMax) * plotH;
  const groupW = (W - padL) / data.length;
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
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-2">
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-income" />{labels[0]}</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-expense" />{labels[1]}</span>
        <button className="ml-auto text-xs font-medium text-brand hover:underline" onClick={() => setTable((v) => !v)}>
          {table ? t('showChart') : t('showTable')}
        </button>
      </div>
      {table ? (
        <div className="overflow-x-auto">
          <table className="tnum w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted">
                <th className="py-1.5 font-medium">{t('month')}</th>
                <th className="py-1.5 text-right font-medium">{labels[0]}</th>
                <th className="py-1.5 text-right font-medium">{labels[1]}</th>
                <th className="py-1.5 text-right font-medium">±</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.label} className="border-t border-line">
                  <td className="py-2">{d.label}</td>
                  <td className="py-2 text-right">{money(d.a)}</td>
                  <td className="py-2 text-right">{money(d.b)}</td>
                  <td className={cx('py-2 text-right font-medium', d.a - d.b >= 0 ? 'text-pos' : 'text-neg')}>{money(d.a - d.b, { sign: true })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${labels[0]} / ${labels[1]}`}>
            {ticks.map((tv) => (
              <g key={tv}>
                <line x1={padL} x2={W} y1={y(tv)} y2={y(tv)} stroke="var(--grid)" strokeWidth={tv === 0 ? 1 : 0.75} />
                <text x={padL - 8} y={y(tv) + 4} textAnchor="end" className="tnum fill-muted text-[11px]">{compact(tv)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx0 = padL + groupW * i + groupW / 2;
              return (
                <g key={d.label}>
                  {hover === i && <rect x={padL + groupW * i + 2} y={padT} width={groupW - 4} height={plotH} rx={8} fill="var(--surface-2)" />}
                  {bar(cx0 - barW - 1, d.a, 'fill-income')}
                  {bar(cx0 + 1, d.b, 'fill-expense')}
                  <text x={cx0} y={H - 8} textAnchor="middle" className={cx('text-[11px]', hover === i ? 'fill-ink' : 'fill-muted')}>{d.label}</text>
                  <rect
                    x={padL + groupW * i}
                    y={0}
                    width={groupW}
                    height={H}
                    fill="transparent"
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    onClick={() => setHover(hover === i ? null : i)}
                  />
                </g>
              );
            })}
          </svg>
          {hover !== null && (
            <div
              className="pointer-events-none absolute top-1 z-10 min-w-40 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-lg"
              style={{ left: `clamp(0px, calc(${((padL + groupW * hover + groupW / 2) / W) * 100}% - 80px), calc(100% - 170px))` }}
            >
              <div className="mb-1 font-semibold text-ink">{data[hover].label}</div>
              <div className="tnum flex justify-between gap-4 text-ink-2"><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-income" />{labels[0]}</span>{money(data[hover].a)}</div>
              <div className="tnum flex justify-between gap-4 text-ink-2"><span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-sm bg-expense" />{labels[1]}</span>{money(data[hover].b)}</div>
              <div className="tnum mt-1 flex justify-between gap-4 border-t border-line pt-1 font-medium text-ink"><span>±</span>{money(data[hover].a - data[hover].b, { sign: true })}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Horizontal share bars for a single series (category breakdown). */
export function ShareBars({ rows, tone }: { rows: { label: string; value: Minor; count: number }[]; tone: 'income' | 'expense' }) {
  const { money, t } = useApp();
  const total = rows.reduce((s, r) => s + r.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-ink">{r.label} <span className="text-xs text-muted">· {r.count} {t('txCount')}</span></span>
            <span className="tnum shrink-0 font-medium">{money(r.value)}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
              <div className={cx('h-full rounded-full', tone === 'income' ? 'bg-income' : 'bg-expense')} style={{ width: `${(r.value / max) * 100}%` }} />
            </div>
            <span className="tnum w-10 text-right text-xs text-muted">{total ? Math.round((r.value * 100) / total) : 0}%</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
