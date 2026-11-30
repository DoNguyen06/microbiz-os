import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TxRow } from '../components/TxRow';
import { monthKey, monthRange, inRange } from '../domain/dates';
import { outstandingAmount } from '../domain/finance';
import { categoryName, useApp } from '../store';
import { Card, Empty, inputCls, Segmented } from '../ui';
import { MonthPicker } from './Dashboard';

export function Transactions({ onOpenTx }: { onOpenTx: (id: string) => void }) {
  const { ledger, t, locale, money, today } = useApp();
  const [month, setMonth] = useState(monthKey(today));
  const [kind, setKind] = useState<'all' | 'income' | 'expense' | 'open'>('all');
  const [q, setQ] = useState('');
  const [showVoided, setShowVoided] = useState(false);

  const rows = useMemo(() => {
    const r = monthRange(month);
    const needle = q.trim().toLowerCase();
    return ledger.transactions
      .filter((x) => (showVoided || !x.voidedAt) && (kind === 'open' ? outstandingAmount(x, ledger.movements) > 0 : inRange(x.date, r)))
      .filter((x) => kind === 'all' || kind === 'open' || x.kind === kind)
      .filter((x) => {
        if (!needle) return true;
        const hay = [x.description, categoryName(ledger, x.categoryId, locale), ledger.contacts.find((c) => c.id === x.contactId)?.name, ledger.projects.find((p) => p.id === x.projectId)?.name]
          .join(' ')
          .toLowerCase();
        return hay.includes(needle);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [ledger, month, kind, q, showVoided, locale]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof rows>();
    for (const r of rows) map.set(r.date, [...(map.get(r.date) ?? []), r]);
    return [...map.entries()];
  }, [rows]);

  const live = rows.filter((r) => !r.voidedAt);
  const inc = live.filter((r) => r.kind === 'income').reduce((s, r) => s + r.amount, 0);
  const exp = live.filter((r) => r.kind === 'expense').reduce((s, r) => s + r.amount, 0);

  const dayLabel = (d: string) => {
    const [y, m, dd] = d.split('-').map(Number);
    return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, dd)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('nav_transactions')}</h1>
        {kind !== 'open' && <MonthPicker month={month} onChange={setMonth} />}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Segmented
          value={kind}
          onChange={setKind}
          className="overflow-x-auto"
          options={[
            { value: 'all', label: t('all') },
            { value: 'income', label: t('income') },
            { value: 'expense', label: t('expense') },
            { value: 'open', label: t('pendingOnly') },
          ]}
        />
        <div className="relative flex-1">
          <Search size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} pl-9`} placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <span className="text-muted">{t('income')}: <b className="tnum text-pos">{money(inc)}</b></span>
        <span className="text-muted">{t('expense')}: <b className="tnum text-ink">{money(exp)}</b></span>
        <label className="ml-auto inline-flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={showVoided} onChange={(e) => setShowVoided(e.target.checked)} className="accent-[var(--brand)]" />
          {t('showVoided')}
        </label>
      </div>

      <Card pad={false} className="p-2 sm:p-3">
        {groups.length === 0 ? (
          <Empty>{t('noResults')}</Empty>
        ) : (
          groups.map(([d, list]) => (
            <div key={d} className="mb-1">
              <div className="sticky top-14 z-[1] bg-surface px-2 pt-2 pb-1 text-xs font-medium text-muted capitalize lg:top-0">{dayLabel(d)}</div>
              {list.map((x) => <TxRow key={x.id} tx={x} onClick={() => onOpenTx(x.id)} />)}
            </div>
          ))
        )}
      </Card>
    </div>
  );
}
