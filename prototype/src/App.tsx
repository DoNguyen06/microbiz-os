import { ArrowLeftRight, BarChart3, ChevronDown, FileText, LayoutDashboard, Plus, Settings as SettingsIcon, Users, Wallet } from 'lucide-react';
import { useState } from 'react';
import { QuickAdd } from './components/QuickAdd';
import { TxDetail } from './components/TxDetail';
import type { MsgKey } from './i18n';
import { AppProvider, useApp, type View } from './store';
import { cx, Sheet } from './ui';
import { CashFlow } from './views/CashFlow';
import { ClientsProjects } from './views/ClientsProjects';
import { Dashboard } from './views/Dashboard';
import { Reports } from './views/Reports';
import { Settings } from './views/Settings';
import { Transactions } from './views/Transactions';

const NAV: { view: View; key: MsgKey; icon: typeof LayoutDashboard }[] = [
  { view: 'dashboard', key: 'nav_dashboard', icon: LayoutDashboard },
  { view: 'transactions', key: 'nav_transactions', icon: ArrowLeftRight },
  { view: 'cashflow', key: 'nav_cashflow', icon: Wallet },
  { view: 'clients', key: 'nav_clients', icon: Users },
  { view: 'reports', key: 'nav_reports', icon: FileText },
  { view: 'settings', key: 'nav_settings', icon: SettingsIcon },
];

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand text-brand-fg"><BarChart3 size={17} /></span>
      <span className="leading-tight">
        <span className="block text-sm font-bold tracking-tight">MicroBiz OS</span>
      </span>
    </div>
  );
}

function WorkspaceSwitcher() {
  const { ledger, workspaces, switchWorkspace, t } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="flex w-full items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-left hover:bg-surface-2">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-soft text-xs font-bold text-brand">{ledger.workspace.name.slice(0, 1)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{ledger.workspace.name}</span>
          <span className="block truncate text-[11px] text-muted">{t(`profile_${ledger.workspace.profile}`)}</span>
        </span>
        <ChevronDown size={15} className="text-muted" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('switchWorkspace')}>
        <div className="space-y-2 pb-2">
          {workspaces.map((w) => (
            <button key={w.id} onClick={() => { switchWorkspace(w.id); setOpen(false); }} className={cx('flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left', w.id === ledger.workspace.id ? 'border-brand bg-brand-soft' : 'border-line hover:bg-surface-2')}>
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-surface font-bold text-brand">{w.name.slice(0, 1)}</span>
              <span><b className="block text-sm">{w.name}</b><span className="text-xs text-muted">{t(`profile_${w.profile}`)} · {w.currency}</span></span>
            </button>
          ))}
          <p className="pt-2 text-xs text-muted">{t('tenantNote')}</p>
        </div>
      </Sheet>
    </>
  );
}

function Shell() {
  const { view, go, t, locale, setLocale, toast } = useApp();
  const [adding, setAdding] = useState<null | 'income' | 'transfer' | 'owner'>(null);
  const [txId, setTxId] = useState<string | null>(null);

  const page = {
    dashboard: <Dashboard onOpenTx={setTxId} />,
    transactions: <Transactions onOpenTx={setTxId} />,
    cashflow: <CashFlow onAdd={setAdding} />,
    clients: <ClientsProjects />,
    reports: <Reports />,
    settings: <Settings />,
  }[view];

  const mobileNav = NAV.filter((n) => ['dashboard', 'transactions', 'cashflow', 'reports'].includes(n.view));

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface p-4 lg:flex">
        <Logo />
        <div className="mt-5"><WorkspaceSwitcher /></div>
        <button onClick={() => setAdding('income')} className="mt-4 flex h-11 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-brand-fg hover:bg-brand-hover">
          <Plus size={18} />{t('add')}
        </button>
        <nav className="mt-5 space-y-0.5">
          {NAV.map(({ view: v, key, icon: Icon }) => (
            <button key={v} onClick={() => go(v)} className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium', view === v ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-surface-2 hover:text-ink')}>
              <Icon size={18} />{t(key)}
            </button>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <div className="flex gap-1 rounded-xl bg-surface-2 p-1 text-xs">
            {(['vi', 'en'] as const).map((l) => (
              <button key={l} onClick={() => setLocale(l)} className={cx('flex-1 rounded-lg py-1.5 font-medium', locale === l ? 'bg-surface shadow-sm' : 'text-muted')}>{l === 'vi' ? 'Tiếng Việt' : 'English'}</button>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-muted">{t('demoBanner')}</p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur lg:hidden">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-brand text-brand-fg"><BarChart3 size={17} /></span>
        <div className="min-w-0 flex-1"><MobileWs /></div>
        <button onClick={() => setLocale(locale === 'vi' ? 'en' : 'vi')} className="rounded-lg border border-line px-2 py-1 text-xs font-semibold text-ink-2">{locale === 'vi' ? 'EN' : 'VI'}</button>
        <button onClick={() => go('reports')} className={cx('p-1', view === 'reports' ? 'text-brand' : 'text-ink-2')} aria-label={t('nav_reports')}><FileText size={19} /></button>
        <button onClick={() => go('settings')} className={cx('p-1', view === 'settings' ? 'text-brand' : 'text-ink-2')} aria-label={t('nav_settings')}><SettingsIcon size={19} /></button>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">{page}</main>

      {/* Mobile bottom nav */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
        <div className="grid grid-cols-5 items-end px-2 pt-1.5">
          {mobileNav.slice(0, 2).map((n) => <MobileTab key={n.view} icon={n.icon} active={view === n.view} onClick={() => go(n.view)} label={t(n.key)} />)}
          <div className="flex justify-center">
            <button onClick={() => setAdding('income')} aria-label={t('add')} className="-mt-6 grid h-14 w-14 place-items-center rounded-2xl bg-brand text-brand-fg shadow-lg shadow-brand/30 active:scale-95">
              <Plus size={26} />
            </button>
          </div>
          {[mobileNav[2], NAV.find((n) => n.view === 'clients')!].map((n) => <MobileTab key={n.view} icon={n.icon} active={view === n.view} onClick={() => go(n.view)} label={t(n.key)} />)}
        </div>
      </nav>

      <QuickAdd open={adding !== null} initialMode={adding ?? 'income'} onClose={() => setAdding(null)} />
      {txId && <TxDetail txId={txId} onClose={() => setTxId(null)} />}

      {toast && (
        <div className="fixed inset-x-0 bottom-24 z-[60] flex justify-center px-4 lg:bottom-8">
          <div className="sheet-in rounded-xl bg-ink px-4 py-2.5 text-sm font-medium text-page shadow-lg">{toast}</div>
        </div>
      )}
    </div>
  );
}

function MobileWs() {
  const { ledger, workspaces, switchWorkspace } = useApp();
  return (
    <select
      value={ledger.workspace.id}
      onChange={(e) => switchWorkspace(e.target.value)}
      className="w-full truncate bg-transparent text-sm font-semibold focus:outline-none"
      aria-label="Workspace"
    >
      {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
    </select>
  );
}

function MobileTab({ icon: Icon, label, active, onClick }: { icon: typeof LayoutDashboard; label: string; active: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cx('flex flex-col items-center gap-0.5 py-1 text-[10.5px] font-medium', active ? 'text-brand' : 'text-muted')}>
      <Icon size={21} strokeWidth={active ? 2.3 : 1.9} />
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
