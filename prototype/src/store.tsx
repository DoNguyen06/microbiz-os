import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { seedLedgers } from './data/seed';
import { DomainError } from './domain/actions';
import { todayIn } from './domain/dates';
import { formatCompact, formatMoney } from './domain/money';
import type { Ledger, Locale, Minor } from './domain/types';
import { messages, type MsgKey } from './i18n';

const STORE_KEY = 'microbiz.prototype.v1';

interface Persisted {
  ledgers: Record<string, Ledger>;
  wsId: string;
  locale: Locale;
}

function load(): Persisted {
  const today = todayIn('Asia/Ho_Chi_Minh');
  const fresh = (): Persisted => {
    const ledgers = seedLedgers(today);
    return { ledgers, wsId: Object.keys(ledgers)[0], locale: 'vi' };
  };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return fresh();
    const p = JSON.parse(raw) as Persisted;
    if (!p.ledgers || !p.ledgers[p.wsId]) return fresh();
    return p;
  } catch {
    return fresh();
  }
}

export type View = 'dashboard' | 'transactions' | 'cashflow' | 'clients' | 'reports' | 'settings';

interface AppCtx {
  ledger: Ledger;
  workspaces: Ledger['workspace'][];
  wsId: string;
  switchWorkspace: (id: string) => void;
  /** apply a domain command to the CURRENT workspace only; returns an error key or null */
  run: (fn: (l: Ledger) => Ledger) => MsgKey | null;
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (k: MsgKey) => string;
  money: (m: Minor, opts?: { sign?: boolean }) => string;
  compact: (m: Minor) => string;
  today: string;
  view: View;
  go: (v: View) => void;
  reset: () => void;
  toast: string | null;
  notify: (msg: string) => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Persisted>(load);
  const [view, setView] = useState<View>('dashboard');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      /* storage unavailable — prototype keeps working in memory */
    }
    document.documentElement.lang = state.locale;
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(id);
  }, [toast]);

  const ledger = state.ledgers[state.wsId];
  const { locale } = state;
  const currency = ledger.workspace.currency;
  const today = todayIn(ledger.workspace.timezone);

  const run = useCallback(
    (fn: (l: Ledger) => Ledger): MsgKey | null => {
      try {
        const next = fn(state.ledgers[state.wsId]);
        setState((s) => ({ ...s, ledgers: { ...s.ledgers, [s.wsId]: next } }));
        return null;
      } catch (e) {
        const key = e instanceof DomainError ? (`err_${e.code}` as MsgKey) : 'err_generic';
        return key in messages.vi ? key : 'err_generic';
      }
    },
    [state],
  );

  const value = useMemo<AppCtx>(
    () => ({
      ledger,
      workspaces: Object.values(state.ledgers).map((l) => l.workspace),
      wsId: state.wsId,
      switchWorkspace: (id) => setState((s) => ({ ...s, wsId: id })),
      run,
      locale,
      setLocale: (l) => setState((s) => ({ ...s, locale: l })),
      t: (k) => messages[locale][k],
      money: (m, opts) => formatMoney(m, currency, locale, opts),
      compact: (m) => formatCompact(m, currency, locale),
      today,
      view,
      go: (v) => {
        setView(v);
        window.scrollTo({ top: 0 });
      },
      reset: () => {
        try {
          localStorage.removeItem(STORE_KEY);
        } catch {
          /* ignore */
        }
        const ledgers = seedLedgers(todayIn('Asia/Ho_Chi_Minh'));
        setState((s) => ({ ...s, ledgers, wsId: ledgers[s.wsId] ? s.wsId : Object.keys(ledgers)[0] }));
      },
      toast,
      notify: setToast,
    }),
    [ledger, state, run, locale, currency, today, view, toast],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp outside AppProvider');
  return c;
}

export function categoryName(l: Ledger, id: string, locale: Locale) {
  return l.categories.find((c) => c.id === id)?.name[locale] ?? '—';
}
