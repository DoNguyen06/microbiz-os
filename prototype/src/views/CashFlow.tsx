import { ArrowLeftRight, Info } from 'lucide-react';
import { useMemo, useState } from 'react';
import { GroupedBars } from '../components/BarChart';
import { formatDate } from '../components/TxRow';
import { addDays, lastMonths, monthKey, monthRange } from '../domain/dates';
import { accountBalance, cashFlow, cashBalance } from '../domain/finance';
import type { CashMovement } from '../domain/types';
import { categoryName, useApp } from '../store';
import { Button, Card, CardHeader, cx } from '../ui';
import { MonthPicker, monthLabel } from './Dashboard';

export function CashFlow({ onAdd }: { onAdd: (mode: 'transfer' | 'owner') => void }) {
  const { ledger, t, locale, money, today } = useApp();
  const [month, setMonth] = useState(monthKey(today));
  const range = monthRange(month);
  const end = month === monthKey(today) ? today : range.to;
  const cf = useMemo(() => cashFlow(ledger, range), [ledger, range.from]);
  const opening = cashBalance(ledger, addDays(range.from, -1));
  const closing = cashBalance(ledger, end);

  const series = useMemo(
    () => lastMonths(month, 6).map((m) => { const c = cashFlow(ledger, monthRange(m)); return { label: monthLabel(m, locale), a: c.inflow, b: c.outflow }; }),
    [ledger, month, locale],
  );

  const movements = useMemo(
    () => ledger.movements.filter((m) => !m.voidedAt && m.date >= range.from && m.date <= range.to).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40),
    [ledger.movements, range.from, range.to],
  );

  const label = (m: CashMovement) => {
    if (m.kind === 'transaction_payment') {
      const tx = ledger.transactions.find((x) => x.id === m.transactionId);
      return tx ? tx.description || categoryName(ledger, tx.categoryId, locale) : '—';
    }
    if (m.kind === 'transfer') return `${t('transfer')} · ${m.description ?? ''}`;
    if (m.kind === 'owner_withdrawal') return `${t('ownerOut')}${m.description ? ` · ${m.description}` : ''}`;
    if (m.kind === 'owner_contribution') return `${t('ownerIn')}${m.description ? ` · ${m.description}` : ''}`;
    return m.description ?? m.kind;
  };

  const line = (k: string, v: number, strong = false, muted = false) => (
    <div className={cx('flex justify-between py-2 text-sm', strong && 'border-t border-line font-semibold', muted && 'text-muted')}>
      <span>{k}</span>
      <span className="tnum">{money(v, { sign: !strong })}</span>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('nav_cashflow')}</h1>
        <div className="flex items-center gap-2">
          <MonthPicker month={month} onChange={setMonth} />
        </div>
      </div>
      <p className="flex gap-2 text-sm text-ink-2"><Info size={16} className="mt-0.5 shrink-0 text-brand" />{t('cf_explain')}</p>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          [t('cf_in'), cf.inflow, 'text-pos'],
          [t('cf_out'), cf.outflow, 'text-ink'],
          [t('cf_net'), cf.net, cf.net >= 0 ? 'text-pos' : 'text-neg'],
          [t('cf_position'), closing, 'text-ink'],
        ].map(([k, v, c]) => (
          <Card key={k as string}>
            <div className="text-xs font-medium text-ink-2">{k}</div>
            <div className={cx('tnum mt-1.5 text-lg font-semibold sm:text-xl 2xl:text-2xl', c as string)}>{money(v as number)}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title={t('cf_monthly')} />
          <GroupedBars data={series} labels={[t('cf_in'), t('cf_out')]} />
        </Card>
        <Card>
          <CardHeader title={monthLabel(month, locale, true)} />
          {line(t('opening'), opening, true)}
          {line(t('cf_fromCustomers'), cf.fromCustomers)}
          {line(t('cf_toSuppliers'), -cf.toSuppliers)}
          {line(t('cf_ownerIn'), cf.ownerContributions)}
          {line(t('cf_ownerOut'), -cf.ownerWithdrawals)}
          {line(t('closing'), closing, true)}
          <div className="mt-1 flex justify-between text-xs text-muted"><span>{t('cf_transfers')}</span><span className="tnum">{money(cf.transfers)}</span></div>
          <div className="mt-4 flex gap-2">
            <Button variant="outline" size="sm" className="flex-1" onClick={() => onAdd('transfer')}><ArrowLeftRight size={14} />{t('transfer')}</Button>
            <Button variant="outline" size="sm" className="flex-1" onClick={() => onAdd('owner')}>{t('owner')}</Button>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader title={t('accounts')} />
          <ul className="space-y-3">
            {ledger.accounts.map((a) => {
              const bal = accountBalance(a, ledger.movements, end);
              return (
                <li key={a.id} className="flex items-center justify-between text-sm">
                  <span>{a.name}</span>
                  <span className={cx('tnum font-semibold', bal < 0 && 'text-neg')}>{money(bal)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
        <Card className="xl:col-span-2" pad={false}>
          <div className="p-4 pb-2 sm:p-5 sm:pb-2"><CardHeader title={t('movements')} /></div>
          <ul className="max-h-[420px] overflow-y-auto px-4 pb-4 sm:px-5">
            {movements.map((m) => (
              <li key={m.id} className="flex items-center gap-3 border-b border-line py-2.5 text-sm last:border-0">
                <span className="w-12 shrink-0 text-xs text-muted">{formatDate(m.date, locale)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{label(m)}</span>
                  <span className="block text-xs text-muted">{ledger.accounts.find((a) => a.id === m.accountId)?.name}</span>
                </span>
                <span className={cx('tnum shrink-0 font-medium', m.direction === 'in' ? 'text-pos' : 'text-ink', m.kind === 'transfer' && 'text-muted')}>
                  {m.direction === 'in' ? '+' : '−'}{money(m.amount)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
