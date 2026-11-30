import { ChevronLeft, ChevronRight, Download, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ShareBars } from '../components/BarChart';
import { formatDate } from '../components/TxRow';
import { addDays, addMonths, dayRange, inRange, monthKey, monthRange, weekRange } from '../domain/dates';
import { categoryBreakdown, paidAmount, summarize } from '../domain/finance';
import { CURRENCY_EXPONENT } from '../domain/money';
import type { DateRange } from '../domain/types';
import { categoryName, useApp } from '../store';
import { Button, Card, CardHeader, cx, Empty, Segmented } from '../ui';

type Period = 'daily' | 'weekly' | 'monthly';

/** Prevent spreadsheet formula injection and quote fields. */
function csvCell(v: string | number): string {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && typeof v === 'string') s = `'${s}`;
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function Reports() {
  const { ledger, t, locale, money, today, notify } = useApp();
  const [period, setPeriod] = useState<Period>('monthly');
  const [anchor, setAnchor] = useState(today);

  const range: DateRange = period === 'daily' ? dayRange(anchor) : period === 'weekly' ? weekRange(anchor) : monthRange(monthKey(anchor));
  const step = (dir: 1 | -1) => setAnchor(period === 'daily' ? addDays(anchor, dir) : period === 'weekly' ? addDays(anchor, 7 * dir) : `${addMonths(monthKey(anchor), dir)}-01`);
  const canNext = range.to < today;

  const s = useMemo(() => summarize(ledger, range, range.to < today ? range.to : today), [ledger, range.from, range.to, today]);
  const inc = useMemo(() => categoryBreakdown(ledger, range, 'income'), [ledger, range.from, range.to]);
  const exp = useMemo(() => categoryBreakdown(ledger, range, 'expense'), [ledger, range.from, range.to]);
  const toRows = (rows: typeof inc) => rows.map((r) => ({ label: categoryName(ledger, r.categoryId, locale), value: r.total, count: r.count }));

  const fmtFull = (d: string) => formatDate(d, locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  const rangeLabel = range.from === range.to ? fmtFull(range.from) : `${fmtFull(range.from)} – ${fmtFull(range.to)}`;

  const exportCsv = () => {
    const exp10 = CURRENCY_EXPONENT[ledger.workspace.currency];
    const amt = (m: number) => (exp10 === 0 ? String(m) : `${Math.trunc(m / 10 ** exp10)}.${String(Math.abs(m) % 10 ** exp10).padStart(exp10, '0')}`);
    const header = ['date', 'type', 'category', 'description', 'client', 'project', 'amount', 'paid', 'outstanding', 'currency', 'due_date'];
    const rows = ledger.transactions
      .filter((x) => !x.voidedAt && inRange(x.date, range))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((x) => {
        const paid = paidAmount(x, ledger.movements);
        return [
          x.date,
          x.kind,
          categoryName(ledger, x.categoryId, locale),
          x.description,
          ledger.contacts.find((c) => c.id === x.contactId)?.name ?? '',
          ledger.projects.find((p) => p.id === x.projectId)?.name ?? '',
          amt(x.amount),
          amt(paid),
          amt(x.amount - paid),
          x.currency,
          x.dueDate ?? '',
        ];
      });
    const csv = '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${ledger.workspace.slug}_${range.from}_${range.to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`CSV · ${rows.length} ${t('txCount')}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('nav_reports')}</h1>
        <Button size="sm" variant="outline" onClick={exportCsv}><Download size={15} />{t('exportCsv')}</Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Segmented value={period} onChange={(p) => { setPeriod(p); setAnchor(today); }} options={[{ value: 'daily', label: t('daily') }, { value: 'weekly', label: t('weekly') }, { value: 'monthly', label: t('monthly') }]} />
        <div className="inline-flex items-center rounded-xl border border-line bg-surface">
          <button className="p-2 text-ink-2 hover:text-ink" onClick={() => step(-1)} aria-label="Previous"><ChevronLeft size={18} /></button>
          <span className="tnum px-1 text-sm font-medium">{rangeLabel}</span>
          <button className="p-2 text-ink-2 hover:text-ink disabled:opacity-30" disabled={!canNext} onClick={() => step(1)} aria-label="Next"><ChevronRight size={18} /></button>
        </div>
      </div>

      <Card>
        <div className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            [t('kpi_revenue'), s.revenue, ''],
            [t('kpi_expenses'), s.expenses, ''],
            [t('kpi_profit'), s.estimatedProfit, s.estimatedProfit >= 0 ? 'text-pos' : 'text-neg'],
            [t('cf_in'), s.cash.inflow, ''],
            [t('cf_out'), s.cash.outflow, ''],
            [t('cf_net'), s.cash.net, s.cash.net >= 0 ? 'text-pos' : 'text-neg'],
          ].map(([k, v, c]) => (
            <div key={k as string}>
              <div className="text-xs text-muted">{k}</div>
              <div className={cx('tnum mt-1 text-lg font-semibold', c as string)}>{money(v as number)}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('breakdownIncome')} />
          {inc.length ? <ShareBars rows={toRows(inc)} tone="income" /> : <Empty>{t('noResults')}</Empty>}
        </Card>
        <Card>
          <CardHeader title={t('breakdownExpense')} />
          {exp.length ? <ShareBars rows={toRows(exp)} tone="expense" /> : <Empty>{t('noResults')}</Empty>}
        </Card>
      </div>

      <p className="flex gap-2 text-xs text-muted"><Info size={14} className="mt-px shrink-0" />{t('reportDisclaimer')}</p>
    </div>
  );
}
