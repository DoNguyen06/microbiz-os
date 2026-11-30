import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { outstandingAmount, paymentStatus } from '../domain/finance';
import type { Transaction } from '../domain/types';
import { categoryName, useApp } from '../store';
import { Badge, cx } from '../ui';

export function formatDate(date: string, locale: 'vi' | 'en', opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit' }) {
  const [y, m, d] = date.split('-').map(Number);
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { ...opts, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function StatusBadge({ tx }: { tx: Transaction }) {
  const { ledger, t, today } = useApp();
  if (tx.voidedAt) return <Badge>{t('voided')}</Badge>;
  const st = paymentStatus(tx, ledger.movements);
  if (st === 'paid') return null;
  const overdue = tx.dueDate && tx.dueDate < today;
  const label = st === 'partial' ? t('partial') : tx.kind === 'income' ? t('notReceived') : t('notPaid');
  return <Badge tone={overdue ? 'neg' : 'warn'}>{overdue ? `${t('overdue')} · ${label}` : label}</Badge>;
}

export function TxRow({ tx, onClick }: { tx: Transaction; onClick?: () => void }) {
  const { ledger, locale, money } = useApp();
  const contact = ledger.contacts.find((c) => c.id === tx.contactId);
  const project = ledger.projects.find((p) => p.id === tx.projectId);
  const open = outstandingAmount(tx, ledger.movements);
  const isIn = tx.kind === 'income';
  return (
    <button onClick={onClick} className={cx('flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2', tx.voidedAt && 'opacity-55')}>
      <span className={cx('grid h-9 w-9 shrink-0 place-items-center rounded-full', isIn ? 'bg-income/12 text-income' : 'bg-expense/12 text-expense')}>
        {isIn ? <ArrowDownLeft size={17} /> : <ArrowUpRight size={17} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block truncate text-sm font-medium text-ink', tx.voidedAt && 'line-through')}>{tx.description || categoryName(ledger, tx.categoryId, locale)}</span>
        <span className="block truncate text-xs text-muted">
          {formatDate(tx.date, locale)} · {categoryName(ledger, tx.categoryId, locale)}
          {contact ? ` · ${contact.name}` : ''}
          {project ? ` · ${project.name}` : ''}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className={cx('tnum text-sm font-semibold', isIn ? 'text-pos' : 'text-ink')}>
          {isIn ? '+' : '−'}
          {money(tx.amount)}
        </span>
        {open > 0 || tx.voidedAt ? <StatusBadge tx={tx} /> : null}
      </span>
    </button>
  );
}
