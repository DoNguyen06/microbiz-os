import { AlertCircle, ChevronLeft, ChevronRight, HelpCircle, Landmark, Smartphone, Wallet } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { GroupedBars } from '../components/BarChart';
import { formatDate, TxRow } from '../components/TxRow';
import { addMonths, lastMonths, monthKey, monthRange } from '../domain/dates';
import { accountBalance, contactBalances, outstandingAmount, projectProfitability, summarize } from '../domain/finance';
import type { Minor } from '../domain/types';
import type { MsgKey } from '../i18n';
import { useApp } from '../store';
import { Badge, Card, CardHeader, cx } from '../ui';

export function monthLabel(month: string, locale: 'vi' | 'en', long = false) {
  const [y, m] = month.split('-').map(Number);
  if (locale === 'vi') return long ? `Tháng ${m}/${y}` : `T${m}`;
  return new Intl.DateTimeFormat('en-US', { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)));
}

export function MonthPicker({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const { locale, today } = useApp();
  const current = monthKey(today);
  return (
    <div className="inline-flex items-center rounded-xl border border-line bg-surface">
      <button className="p-2 text-ink-2 hover:text-ink" onClick={() => onChange(addMonths(month, -1))} aria-label="Previous month"><ChevronLeft size={18} /></button>
      <span className="min-w-28 text-center text-sm font-medium">{monthLabel(month, locale, true)}</span>
      <button className="p-2 text-ink-2 hover:text-ink disabled:opacity-30" disabled={month >= current} onClick={() => onChange(addMonths(month, 1))} aria-label="Next month"><ChevronRight size={18} /></button>
    </div>
  );
}

function Delta({ now, prev, invert = false }: { now: Minor; prev: Minor; invert?: boolean }) {
  const { t } = useApp();
  if (prev === 0) return null;
  const pct = Math.round(((now - prev) * 100) / Math.abs(prev));
  const good = invert ? pct <= 0 : pct >= 0;
  return (
    <span className={cx('text-xs font-medium', good ? 'text-pos' : 'text-neg')}>
      {pct >= 0 ? '▲' : '▼'} {Math.abs(pct)}% <span className="font-normal text-muted">{t('vsLastMonth')}</span>
    </span>
  );
}

function Kpi({ k, value, hint, accent, children }: { k: MsgKey; value: string; hint: MsgKey; accent?: boolean; children?: ReactNode }) {
  const { t } = useApp();
  return (
    <Card className={cx('flex flex-col', accent && 'border-brand/30 bg-brand-soft')}>
      <div className="flex items-center gap-1 text-xs font-medium text-ink-2">
        {t(k)}
        <span title={t(hint)} className="cursor-help text-muted"><HelpCircle size={13} /></span>
      </div>
      <div className="tnum mt-1.5 text-lg font-semibold tracking-tight break-words sm:text-xl 2xl:text-2xl">{value}</div>
      <div className="mt-1 min-h-4 text-xs text-muted">{children ?? t(hint)}</div>
    </Card>
  );
}

const ACC_ICON = { cash: Wallet, bank: Landmark, ewallet: Smartphone, other: Wallet };

export function Dashboard({ onOpenTx }: { onOpenTx: (id: string) => void }) {
  const { ledger, t, locale, money, today, go } = useApp();
  const [month, setMonth] = useState(monthKey(today));
  const isCurrent = month === monthKey(today);
  const range = monthRange(month);
  const asOf = isCurrent ? today : range.to;

  const s = useMemo(() => summarize(ledger, range, asOf), [ledger, range.from, asOf]);
  const prevRange = monthRange(addMonths(month, -1));
  const prev = useMemo(() => summarize(ledger, prevRange, prevRange.to), [ledger, prevRange.from]);

  const series = useMemo(
    () =>
      lastMonths(month, 6).map((m) => {
        const r = summarize(ledger, monthRange(m), monthRange(m).to);
        return { label: monthLabel(m, locale), a: r.revenue, b: r.expenses };
      }),
    [ledger, month, locale],
  );

  const recent = useMemo(
    () => [...ledger.transactions].filter((x) => !x.voidedAt).sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0)).slice(0, 6),
    [ledger.transactions],
  );
  const openItems = useMemo(
    () =>
      ledger.transactions
        .filter((x) => !x.voidedAt && outstandingAmount(x, ledger.movements) > 0)
        .sort((a, b) => (a.dueDate ?? a.date).localeCompare(b.dueDate ?? b.date))
        .slice(0, 5),
    [ledger],
  );
  const isFreelancer = ledger.workspace.profile !== 'small_business';
  const projects = useMemo(() => (isFreelancer ? projectProfitability(ledger).filter((p) => p.revenue > 0) : []), [ledger, isFreelancer]);
  const overdueTotal = useMemo(() => contactBalances(ledger, today).reduce((a, c) => a + c.overdue, 0), [ledger, today]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('nav_dashboard')}</h1>
          <p className="text-sm text-muted">{ledger.workspace.name} · {t(`profile_${ledger.workspace.profile}`)}</p>
        </div>
        <MonthPicker month={month} onChange={setMonth} />
      </div>

      {overdueTotal > 0 && (
        <button onClick={() => go('clients')} className="flex w-full items-center gap-2 rounded-xl border border-neg/25 bg-neg-soft px-4 py-3 text-left text-sm text-neg">
          <AlertCircle size={17} className="shrink-0" />
          <span><b className="tnum">{money(overdueTotal)}</b> {locale === 'vi' ? 'khách nợ đã quá hạn thanh toán' : 'owed to you is overdue'}</span>
          <ChevronRight size={16} className="ml-auto" />
        </button>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi k="kpi_revenue" hint="kpi_revenue_hint" value={money(s.revenue)}><Delta now={s.revenue} prev={prev.revenue} /></Kpi>
        <Kpi k="kpi_expenses" hint="kpi_expenses_hint" value={money(s.expenses)}><Delta now={s.expenses} prev={prev.expenses} invert /></Kpi>
        <Kpi k="kpi_profit" hint="kpi_profit_hint" value={money(s.estimatedProfit)}>
          {s.revenue > 0 ? <span>{t('margin')} <b className={s.estimatedProfit >= 0 ? 'text-pos' : 'text-neg'}>{Math.round((s.estimatedProfit * 100) / s.revenue)}%</b></span> : null}
        </Kpi>
        <Kpi k="kpi_cash" hint="kpi_cash_hint" value={money(s.cashBalance)} accent>
          {locale === 'vi' ? `tính đến ${formatDate(asOf, locale)}` : `as of ${formatDate(asOf, locale)}`}
        </Kpi>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('chart_title')} sub={t('chart_sub')} />
          <GroupedBars data={series} labels={[t('kpi_revenue'), t('kpi_expenses')]} />
        </Card>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 xl:content-start">
          <Card>
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <div className="text-sm font-medium text-ink-2" title={t('kpi_receivables_hint')}>{t('kpi_receivables')}</div>
                <div className="tnum text-lg font-semibold text-warn">{money(s.receivables)}</div>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-t border-line pt-3">
                <div className="text-sm font-medium text-ink-2" title={t('kpi_payables_hint')}>{t('kpi_payables')}</div>
                <div className="tnum text-lg font-semibold">{money(s.payables)}</div>
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title={t('accounts')} action={<button className="text-xs font-medium text-brand hover:underline" onClick={() => go('cashflow')}>{t('nav_cashflow')}</button>} />
            <ul className="space-y-2.5">
              {ledger.accounts.map((a) => {
                const Icon = ACC_ICON[a.type];
                return (
                  <li key={a.id} className="flex items-center gap-3 text-sm">
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-surface-2 text-ink-2"><Icon size={16} /></span>
                    <span className="flex-1 truncate">{a.name}</span>
                    <span className="tnum font-medium">{money(accountBalance(a, ledger.movements, asOf))}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('recent')} action={<button className="text-xs font-medium text-brand hover:underline" onClick={() => go('transactions')}>{t('viewAll')}</button>} />
          <div className="-mx-2">{recent.map((x) => <TxRow key={x.id} tx={x} onClick={() => onOpenTx(x.id)} />)}</div>
        </Card>

        {isFreelancer && projects.length > 0 ? (
          <Card>
            <CardHeader title={t('projects')} sub={locale === 'vi' ? 'Lợi nhuận ước tính theo dự án' : 'Estimated profit per project'} action={<button className="text-xs font-medium text-brand hover:underline" onClick={() => go('clients')}>{t('viewAll')}</button>} />
            <ul className="space-y-3">
              {projects.slice(0, 5).map((p) => {
                const proj = ledger.projects.find((x) => x.id === p.projectId)!;
                const receivedPct = p.revenue ? Math.round((p.received * 100) / p.revenue) : 0;
                return (
                  <li key={p.projectId}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{proj.name}</span>
                      <span className="tnum shrink-0 font-semibold text-pos">{money(p.estimatedProfit)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand" style={{ width: `${receivedPct}%` }} /></div>
                    <div className="mt-1 flex justify-between text-xs text-muted">
                      <span>{locale === 'vi' ? 'Đã thu' : 'Collected'} {receivedPct}%</span>
                      {p.outstanding > 0 && <span className="tnum">{t('remaining')} {money(p.outstanding)}</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : (
          <Card>
            <CardHeader title={t('openItems')} sub={locale === 'vi' ? 'Khoản thu/chi chưa thanh toán' : 'Unpaid income & expenses'} />
            {openItems.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">✓</p>
            ) : (
              <div className="-mx-2">
                {openItems.map((x) => (
                  <button key={x.id} onClick={() => onOpenTx(x.id)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{x.description}</span>
                      <span className="block truncate text-xs text-muted">{ledger.contacts.find((c) => c.id === x.contactId)?.name ?? '—'}</span>
                    </span>
                    <span className="flex flex-col items-end gap-1">
                      <span className={cx('tnum text-sm font-semibold', x.kind === 'income' ? 'text-pos' : 'text-ink')}>{money(outstandingAmount(x, ledger.movements))}</span>
                      {x.dueDate && <Badge tone={x.dueDate < today ? 'neg' : 'warn'}>{x.dueDate < today ? t('overdue') : t('dueOn')} {formatDate(x.dueDate, locale)}</Badge>}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
