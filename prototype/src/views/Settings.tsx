import { RotateCcw, ShieldCheck } from 'lucide-react';
import { useApp } from '../store';
import { Button, Card, CardHeader, Segmented } from '../ui';

export function Settings() {
  const { ledger, t, locale, setLocale, reset, workspaces, wsId, switchWorkspace } = useApp();
  const w = ledger.workspace;
  const row = (k: string, v: string) => (
    <div className="flex justify-between gap-4 border-b border-line py-3 text-sm last:border-0">
      <span className="text-muted">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  );
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{t('nav_settings')}</h1>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('settings_ws')} />
          {row(t('businessName'), w.name)}
          {row(t('businessType'), t(`profile_${w.profile}`))}
          {row(t('currency'), w.currency)}
          {row(t('timezone'), w.timezone)}
          {row(t('accounts'), ledger.accounts.map((a) => a.name).join(', '))}
        </Card>
        <Card>
          <CardHeader title={t('language')} />
          <Segmented value={locale} onChange={setLocale} options={[{ value: 'vi', label: 'Tiếng Việt' }, { value: 'en', label: 'English' }]} />
          <div className="mt-6">
            <CardHeader title={t('switchWorkspace')} sub={<span className="inline-flex items-center gap-1"><ShieldCheck size={13} className="text-brand" />{t('tenantNote')}</span>} />
            <div className="space-y-2">
              {workspaces.map((ws) => (
                <button key={ws.id} onClick={() => switchWorkspace(ws.id)} className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left text-sm ${ws.id === wsId ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2'}`}>
                  <span><b>{ws.name}</b><span className="block text-xs text-muted">{t(`profile_${ws.profile}`)}</span></span>
                  {ws.id === wsId && <span className="text-xs font-medium text-brand">✓</span>}
                </button>
              ))}
            </div>
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title={t('audit')} />
          {ledger.audit.length === 0 ? (
            <p className="text-sm text-muted">{t('auditEmpty')}</p>
          ) : (
            <ul className="tnum space-y-1.5 text-xs">
              {ledger.audit.slice(0, 30).map((a, i) => (
                <li key={i} className="flex gap-3 border-b border-line pb-1.5 last:border-0">
                  <span className="w-36 shrink-0 text-muted">{new Date(a.at).toLocaleString(locale === 'vi' ? 'vi-VN' : 'en-GB')}</span>
                  <span className="w-28 shrink-0 font-medium">{a.action}</span>
                  <span className="min-w-0 truncate text-ink-2">{a.subject} · {a.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Button variant="outline" onClick={() => { if (window.confirm(t('resetConfirm'))) reset(); }}><RotateCcw size={15} />{t('resetDemo')}</Button>
    </div>
  );
}
