import { Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { addContact, addProject } from '../domain/actions';
import { contactBalances, projectProfitability } from '../domain/finance';
import { parseAmount } from '../domain/money';
import type { MsgKey } from '../i18n';
import { useApp } from '../store';
import { Badge, Button, Card, cx, Empty, Field, inputCls, Segmented, Sheet } from '../ui';

export function ClientsProjects() {
  const { ledger, t, money, today, locale } = useApp();
  const [tab, setTab] = useState<'projects' | 'clients'>(ledger.projects.length ? 'projects' : 'clients');
  const [form, setForm] = useState<'project' | 'client' | null>(null);

  const results = useMemo(() => projectProfitability(ledger), [ledger]);
  const balances = useMemo(() => contactBalances(ledger, today).sort((a, b) => b.owedToUs - a.owedToUs || b.totalBilled - a.totalBilled), [ledger, today]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('nav_clients')}</h1>
        <Button size="sm" onClick={() => setForm(tab === 'projects' ? 'project' : 'client')}><Plus size={15} />{tab === 'projects' ? t('newProject') : t('newClient')}</Button>
      </div>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'projects', label: t('projects') }, { value: 'clients', label: t('clients') }]} />

      {tab === 'projects' ? (
        ledger.projects.length === 0 ? (
          <Empty>{t('noProjects')}</Empty>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {ledger.projects.map((p) => {
              const r = results.find((x) => x.projectId === p.id)!;
              const client = ledger.contacts.find((c) => c.id === p.contactId);
              const budgetPct = p.budget ? Math.min(100, Math.round((r.revenue * 100) / p.budget)) : null;
              return (
                <Card key={p.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold">{p.name}</h3>
                      <p className="truncate text-xs text-muted">{client?.name ?? '—'}</p>
                    </div>
                    <Badge tone={p.status === 'completed' ? 'pos' : p.status === 'active' ? 'brand' : 'neutral'}>{t(`st_${p.status}` as MsgKey)}</Badge>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                    <div><div className="text-[11px] text-muted">{t('kpi_revenue')}</div><div className="tnum text-sm font-semibold">{money(r.revenue)}</div></div>
                    <div><div className="text-[11px] text-muted">{t('kpi_expenses')}</div><div className="tnum text-sm font-semibold">{money(r.expenses)}</div></div>
                    <div><div className="text-[11px] text-muted">{t('kpi_profit')}</div><div className={cx('tnum text-sm font-semibold', r.estimatedProfit >= 0 ? 'text-pos' : 'text-neg')}>{money(r.estimatedProfit)}</div></div>
                  </div>
                  <div className="mt-4 space-y-1.5 text-xs">
                    <div className="flex justify-between text-muted">
                      <span>{locale === 'vi' ? 'Đã thu' : 'Collected'} <b className="tnum text-ink">{money(r.received)}</b></span>
                      {r.marginBps !== null && <span>{t('margin')} <b className="text-ink">{Math.round(r.marginBps / 100)}%</b></span>}
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-brand" style={{ width: `${r.revenue ? (r.received * 100) / r.revenue : 0}%` }} /></div>
                    {r.outstanding > 0 && <div className="tnum text-warn">{t('remaining')}: {money(r.outstanding)}</div>}
                    {budgetPct !== null && <div className="text-muted">{t('budget').replace(/ \(.*\)/, '')}: {money(p.budget!)} · {budgetPct}%</div>}
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        <Card pad={false}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="px-4 py-3 font-medium">{t('name')}</th>
                  <th className="px-4 py-3 text-right font-medium">{t('billed')}</th>
                  <th className="px-4 py-3 text-right font-medium">{t('owed')}</th>
                  <th className="px-4 py-3 text-right font-medium">{t('weOwe')}</th>
                </tr>
              </thead>
              <tbody className="tnum">
                {balances.map((b) => {
                  const c = ledger.contacts.find((x) => x.id === b.contactId)!;
                  return (
                    <tr key={c.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3">
                        <div className="font-medium">{c.name}</div>
                        <div className="text-xs text-muted">{c.kind === 'supplier' ? t('supplier') : c.email ?? c.phone ?? t('clients')}</div>
                      </td>
                      <td className="px-4 py-3 text-right">{money(b.totalBilled)}</td>
                      <td className="px-4 py-3 text-right">
                        {b.owedToUs > 0 ? <span className="font-semibold text-warn">{money(b.owedToUs)}</span> : <span className="text-muted">—</span>}
                        {b.overdue > 0 && <div><Badge tone="neg">{t('overdue')} {money(b.overdue)}</Badge></div>}
                      </td>
                      <td className="px-4 py-3 text-right">{b.weOwe > 0 ? money(b.weOwe) : <span className="text-muted">—</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <NewEntity kind={form} onClose={() => setForm(null)} />
    </div>
  );
}

function NewEntity({ kind, onClose }: { kind: 'project' | 'client' | null; onClose: () => void }) {
  const { ledger, t, run, notify } = useApp();
  const [name, setName] = useState('');
  const [contactId, setContactId] = useState('');
  const [budget, setBudget] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<MsgKey | null>(null);
  const close = () => { setName(''); setBudget(''); setEmail(''); setContactId(''); setError(null); onClose(); };
  const save = () => {
    let err: MsgKey | null;
    if (kind === 'project') {
      const b = budget.trim() ? parseAmount(budget, ledger.workspace.currency) : undefined;
      if (b === null) return setError('err_invalid_amount');
      err = run((l) => addProject(l, { name, contactId: contactId || undefined, budget: b }));
    } else {
      err = run((l) => addContact(l, { name, kind: 'client', email: email || undefined }));
    }
    if (err) return setError(err);
    notify(t('saved'));
    close();
  };
  return (
    <Sheet open={kind !== null} onClose={close} title={kind === 'project' ? t('newProject') : t('newClient')} footer={<div className="flex gap-2 pb-1"><Button variant="outline" className="flex-1" onClick={close}>{t('cancel')}</Button><Button className="flex-[2]" onClick={save}>{t('save')}</Button></div>}>
      <div className="space-y-4">
        <Field label={t('name')} error={error ? t(error) : null}><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoFocus /></Field>
        {kind === 'project' ? (
          <>
            <Field label={t('clients')}>
              <select className={inputCls} value={contactId} onChange={(e) => setContactId(e.target.value)}>
                <option value="">{t('none')}</option>
                {ledger.contacts.filter((c) => c.kind === 'client').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label={t('budget')} hint={t('amountHelp')}><input className={inputCls} inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} /></Field>
          </>
        ) : (
          <Field label={t('email')}><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        )}
      </div>
    </Sheet>
  );
}
