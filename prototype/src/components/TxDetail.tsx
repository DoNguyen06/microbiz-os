import { useEffect, useState, type ReactNode } from 'react';
import { recordPayment, voidTransaction } from '../domain/actions';
import { outstandingAmount, paidAmount } from '../domain/finance';
import { formatNumber, parseAmount } from '../domain/money';
import type { MsgKey } from '../i18n';
import { categoryName, useApp } from '../store';
import { Button, Field, inputCls, Sheet } from '../ui';
import { AccountSelect } from './QuickAdd';
import { formatDate, StatusBadge } from './TxRow';

export function TxDetail({ txId, onClose }: { txId: string | null; onClose: () => void }) {
  const { ledger, t, locale, money, today, run, notify } = useApp();
  const tx = ledger.transactions.find((x) => x.id === txId);
  const [mode, setMode] = useState<'view' | 'pay' | 'void'>('view');
  const [amountText, setAmountText] = useState('');
  const [accountId, setAccountId] = useState(ledger.accounts[0]?.id ?? '');
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<MsgKey | null>(null);

  useEffect(() => {
    setMode('view');
    setError(null);
    setReason('');
    setDate(today);
  }, [txId, today]);

  if (!tx) return null;
  const open = outstandingAmount(tx, ledger.movements);
  const paid = paidAmount(tx, ledger.movements);
  const payments = ledger.movements.filter((m) => m.transactionId === tx.id && !m.voidedAt);
  const contact = ledger.contacts.find((c) => c.id === tx.contactId);
  const project = ledger.projects.find((p) => p.id === tx.projectId);
  const cur = ledger.workspace.currency;

  const startPay = () => {
    setAmountText(formatNumber(open, cur, locale));
    setMode('pay');
  };
  const pay = () => {
    const amount = parseAmount(amountText, cur);
    if (amount === null) return setError('err_invalid_amount');
    const err = run((l) => recordPayment(l, tx.id, { amount, accountId, date }));
    if (err) return setError(err);
    notify(`${t('saved')} · ${money(amount)}`);
    setMode('view');
  };
  const doVoid = () => {
    const err = run((l) => voidTransaction(l, tx.id, reason.trim() || '—'));
    if (err) return setError(err);
    onClose();
  };

  const row = (k: string, v: ReactNode) => (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 text-sm last:border-0">
      <span className="text-muted">{k}</span>
      <span className="text-right text-ink">{v}</span>
    </div>
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title={t('details')}
      footer={
        tx.voidedAt ? undefined : mode === 'view' ? (
          <div className="flex gap-2 pb-1">
            <Button variant="outline" className="flex-1 text-neg" onClick={() => setMode('void')}>{t('voidTx')}</Button>
            {open > 0 && <Button className="flex-[2]" onClick={startPay}>{t('recordPayment')}</Button>}
          </div>
        ) : mode === 'pay' ? (
          <div className="flex gap-2 pb-1">
            <Button variant="outline" className="flex-1" onClick={() => setMode('view')}>{t('cancel')}</Button>
            <Button className="flex-[2]" onClick={pay}>{t('save')}</Button>
          </div>
        ) : (
          <div className="flex gap-2 pb-1">
            <Button variant="outline" className="flex-1" onClick={() => setMode('view')}>{t('cancel')}</Button>
            <Button variant="danger" className="flex-[2]" onClick={doVoid}>{t('voidTx')}</Button>
          </div>
        )
      }
    >
      <div className="mb-4 text-center">
        <div className="text-xs font-medium tracking-wide text-muted uppercase">{tx.kind === 'income' ? t('incomeLong') : t('expenseLong')}</div>
        <div className={`tnum mt-1 text-3xl font-semibold ${tx.kind === 'income' ? 'text-pos' : 'text-ink'} ${tx.voidedAt ? 'line-through opacity-60' : ''}`}>{money(tx.amount)}</div>
        <div className="mt-2 flex justify-center"><StatusBadge tx={tx} /></div>
      </div>

      {mode === 'view' && (
        <>
          <div>
            {row(t('description'), tx.description || '—')}
            {row(t('category'), categoryName(ledger, tx.categoryId, locale))}
            {row(t('date'), formatDate(tx.date, locale, { day: '2-digit', month: '2-digit', year: 'numeric' }))}
            {tx.dueDate && open > 0 && row(t('dueDate'), formatDate(tx.dueDate, locale, { day: '2-digit', month: '2-digit', year: 'numeric' }))}
            {contact && row(t('client'), contact.name)}
            {project && row(t('project'), project.name)}
            {row(t('paidSoFar'), <span className="tnum">{money(paid)}</span>)}
            {row(t('remaining'), <span className="tnum font-semibold">{money(open)}</span>)}
            {tx.voidedAt && row(t('voidReason'), tx.voidReason)}
          </div>
          {payments.length > 0 && (
            <div className="mt-4">
              <h3 className="mb-1 text-xs font-medium text-muted uppercase">{t('paymentHistory')}</h3>
              {payments.map((p) => (
                <div key={p.id} className="flex justify-between py-1.5 text-sm">
                  <span className="text-ink-2">{formatDate(p.date, locale, { day: '2-digit', month: '2-digit', year: 'numeric' })} · {ledger.accounts.find((a) => a.id === p.accountId)?.name}</span>
                  <span className="tnum">{money(p.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {mode === 'pay' && (
        <div className="space-y-4">
          <Field label={`${t('amount')} (${t('remaining')}: ${money(open)})`} error={error ? t(error) : null}>
            <input className={`${inputCls} tnum text-lg font-semibold`} inputMode="decimal" value={amountText} onChange={(e) => { setAmountText(e.target.value); setError(null); }} autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('paidDate')}><input type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label={t('account')}><AccountSelect value={accountId} onChange={setAccountId} /></Field>
          </div>
        </div>
      )}

      {mode === 'void' && (
        <div className="space-y-3">
          <p className="rounded-xl bg-neg-soft p-3 text-sm text-neg">{t('voidConfirm')}</p>
          <Field label={t('voidReason')}><input className={inputCls} value={reason} placeholder={t('voidReasonPh')} onChange={(e) => setReason(e.target.value)} autoFocus /></Field>
        </div>
      )}
    </Sheet>
  );
}
