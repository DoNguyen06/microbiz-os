import { Info } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { recordOwnerMovement, recordTransaction, recordTransfer } from '../domain/actions';
import { addDays } from '../domain/dates';
import { parseAmount } from '../domain/money';
import type { TxKind } from '../domain/types';
import type { MsgKey } from '../i18n';
import { useApp } from '../store';
import { Button, cx, Field, inputCls, Segmented, Sheet } from '../ui';

type Mode = TxKind | 'transfer' | 'owner';

export function QuickAdd({ open, onClose, initialMode = 'income' }: { open: boolean; onClose: () => void; initialMode?: Mode }) {
  const { ledger, t, locale, today, run, money, notify } = useApp();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(today);
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [settled, setSettled] = useState(true);
  const [accountId, setAccountId] = useState(ledger.accounts[0]?.id ?? '');
  const [toAccountId, setToAccountId] = useState(ledger.accounts[1]?.id ?? '');
  const [dueDate, setDueDate] = useState(addDays(today, 14));
  const [contactId, setContactId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [ownerDir, setOwnerDir] = useState<'in' | 'out'>('out');
  const [error, setError] = useState<MsgKey | null>(null);
  const amountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setAmountText('');
    setDate(today);
    setDescription('');
    setSettled(true);
    setContactId('');
    setProjectId('');
    setError(null);
    setAccountId(ledger.accounts[0]?.id ?? '');
    setToAccountId(ledger.accounts[1]?.id ?? '');
    setTimeout(() => amountRef.current?.focus(), 50);
  }, [open, initialMode, today, ledger.accounts]);

  const isTx = mode === 'income' || mode === 'expense';
  const cats = useMemo(() => ledger.categories.filter((c) => c.kind === mode), [ledger.categories, mode]);
  useEffect(() => {
    if (isTx) setCategoryId(cats[0]?.id ?? '');
  }, [cats, isTx]);

  const amount = parseAmount(amountText, ledger.workspace.currency);

  const submit = () => {
    if (amount === null) return setError('err_invalid_amount');
    let err: MsgKey | null;
    if (isTx) {
      err = run((l) =>
        recordTransaction(l, {
          kind: mode,
          amount,
          date,
          categoryId,
          description,
          settled,
          accountId: settled ? accountId : undefined,
          dueDate: settled ? undefined : dueDate,
          contactId: contactId || undefined,
          projectId: projectId || undefined,
        }),
      );
    } else if (mode === 'transfer') {
      err = run((l) => recordTransfer(l, { fromAccountId: accountId, toAccountId, amount, date, description: description || undefined }));
    } else {
      err = run((l) => recordOwnerMovement(l, { direction: ownerDir, accountId, amount, date, description: description || undefined }));
    }
    if (err) return setError(err);
    notify(`${t('saved')} · ${money(amount)}`);
    onClose();
  };

  const quickChips = ledger.workspace.profile === 'small_business' ? ['50k', '200k', '500k', '1tr', '5tr'] : ['500k', '1tr', '5tr', '10tr', '20tr'];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t('add')}
      footer={
        <div className="flex gap-2 pb-1">
          <Button variant="outline" className="flex-1" onClick={onClose}>{t('cancel')}</Button>
          <Button className="flex-[2]" onClick={submit} disabled={amount === null}>{t('save')}{amount !== null && ` · ${money(amount)}`}</Button>
        </div>
      }
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <Segmented
          className="w-full"
          value={mode}
          onChange={(m) => { setMode(m); setError(null); }}
          options={[
            { value: 'income', label: t('income') },
            { value: 'expense', label: t('expense') },
            { value: 'transfer', label: t('transfer') },
            { value: 'owner', label: t('owner') },
          ]}
        />

        <Field label={t('amount')} hint={t('amountHelp')} error={error ? t(error) : null}>
          <div className="relative">
            <input
              ref={amountRef}
              inputMode="decimal"
              autoComplete="off"
              className={cx(inputCls, 'tnum h-14 pr-10 text-2xl font-semibold', mode === 'income' && 'text-pos')}
              placeholder="0"
              value={amountText}
              onChange={(e) => { setAmountText(e.target.value); setError(null); }}
            />
            <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">{ledger.workspace.currency === 'VND' ? '₫' : '$'}</span>
          </div>
          {amount !== null && amountText && !/^\d+$/.test(amountText.replace(/[.,\s]/g, '')) && (
            <span className="mt-1 block text-xs font-medium text-brand">= {money(amount)}</span>
          )}
        </Field>
        <div className="-mt-2 flex flex-wrap gap-1.5">
          {quickChips.map((c) => (
            <button type="button" key={c} onClick={() => setAmountText(c)} className="rounded-full border border-line px-2.5 py-1 text-xs text-ink-2 hover:bg-surface-2">{c}</button>
          ))}
        </div>

        {isTx && (
          <Field label={t('category')}>
            <div className="flex flex-wrap gap-1.5">
              {cats.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => setCategoryId(c.id)}
                  className={cx(
                    'rounded-full border px-3 py-1.5 text-sm transition-colors',
                    categoryId === c.id ? 'border-brand bg-brand-soft font-medium text-brand' : 'border-line text-ink-2 hover:bg-surface-2',
                  )}
                >
                  {c.name[locale]}
                </button>
              ))}
            </div>
          </Field>
        )}

        {mode === 'owner' && (
          <Segmented className="w-full" value={ownerDir} onChange={setOwnerDir} options={[{ value: 'out', label: t('ownerOut') }, { value: 'in', label: t('ownerIn') }]} />
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label={isTx ? t('date') : t('paidDate')}>
            <input type="date" className={inputCls} value={date} max={addDays(today, 365)} onChange={(e) => setDate(e.target.value)} />
          </Field>
          {isTx ? (
            <Field label={t('status')}>
              <Segmented
                className="h-11 w-full"
                value={settled ? 'y' : 'n'}
                onChange={(v) => setSettled(v === 'y')}
                options={[
                  { value: 'y', label: mode === 'income' ? t('received') : t('paid') },
                  { value: 'n', label: mode === 'income' ? t('notReceived') : t('notPaid') },
                ]}
              />
            </Field>
          ) : (
            <Field label={mode === 'transfer' ? t('fromAccount') : t('account')}>
              <AccountSelect value={accountId} onChange={setAccountId} />
            </Field>
          )}
        </div>

        {isTx && settled && (
          <Field label={t('account')}>
            <AccountSelect value={accountId} onChange={setAccountId} />
          </Field>
        )}
        {isTx && !settled && (
          <Field label={t('dueDate')}>
            <input type="date" className={inputCls} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        )}
        {mode === 'transfer' && (
          <Field label={t('toAccount')} error={accountId === toAccountId ? t('err_same_account') : null}>
            <AccountSelect value={toAccountId} onChange={setToAccountId} />
          </Field>
        )}

        <Field label={t('description')}>
          <input className={inputCls} placeholder={t('descriptionPh')} value={description} maxLength={255} onChange={(e) => setDescription(e.target.value)} />
        </Field>

        {isTx && (ledger.contacts.length > 0 || ledger.projects.length > 0) && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('client')}>
              <select className={inputCls} value={contactId} onChange={(e) => setContactId(e.target.value)}>
                <option value="">{t('none')}</option>
                {ledger.contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={t('project')}>
              <select className={inputCls} value={projectId} onChange={(e) => {
                setProjectId(e.target.value);
                const p = ledger.projects.find((x) => x.id === e.target.value);
                if (p?.contactId && !contactId) setContactId(p.contactId);
              }}>
                <option value="">{t('none')}</option>
                {ledger.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </Field>
          </div>
        )}

        {(mode === 'owner' || mode === 'transfer' || (isTx && !settled)) && (
          <p className="flex gap-2 rounded-xl bg-surface-2 p-3 text-xs text-ink-2">
            <Info size={15} className="mt-px shrink-0 text-brand" />
            {mode === 'owner' ? t('ownerNote') : mode === 'transfer' ? t('transferNote') : t('pendingNote')}
          </p>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

export function AccountSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { ledger } = useApp();
  return (
    <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value)}>
      {ledger.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  );
}
