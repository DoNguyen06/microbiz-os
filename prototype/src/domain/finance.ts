// Deterministic financial engine — reference specification for the Laravel `Ledger` module.
// Rules:
//  • Revenue / expenses / estimated profit come from TRANSACTIONS by transaction date.
//  • Cash flow / balances come from CASH MOVEMENTS by the date money actually moved.
//  • Transfers and owner contributions/withdrawals never touch profit.
//  • Integer arithmetic only.

import { inRange } from './dates';
import { sum } from './money';
import type { Account, CashMovement, DateRange, Ledger, LocalDate, Minor, Transaction, TxKind } from './types';

const live = <T extends { voidedAt?: string }>(x: T) => !x.voidedAt;

export function paidAmount(tx: Transaction, movements: CashMovement[], asOf?: LocalDate): Minor {
  return sum(
    movements
      .filter((m) => live(m) && m.transactionId === tx.id && (!asOf || m.date <= asOf))
      .map((m) => m.amount),
  );
}

export function outstandingAmount(tx: Transaction, movements: CashMovement[], asOf?: LocalDate): Minor {
  if (tx.voidedAt) return 0;
  return Math.max(0, tx.amount - paidAmount(tx, movements, asOf));
}

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';

export function paymentStatus(tx: Transaction, movements: CashMovement[]): PaymentStatus {
  const paid = paidAmount(tx, movements);
  if (paid === 0) return 'unpaid';
  return paid >= tx.amount ? 'paid' : 'partial';
}

export function accountBalance(account: Account, movements: CashMovement[], asOf?: LocalDate): Minor {
  const own = movements.filter((m) => live(m) && m.accountId === account.id && (!asOf || m.date <= asOf));
  return (
    account.openingBalance +
    sum(own.filter((m) => m.direction === 'in').map((m) => m.amount)) -
    sum(own.filter((m) => m.direction === 'out').map((m) => m.amount))
  );
}

export function cashBalance(ledger: Ledger, asOf?: LocalDate): Minor {
  return sum(ledger.accounts.map((a) => accountBalance(a, ledger.movements, asOf)));
}

function totalTx(txs: Transaction[], kind: TxKind, range: DateRange): Minor {
  return sum(txs.filter((t) => live(t) && t.kind === kind && inRange(t.date, range)).map((t) => t.amount));
}

export interface CashFlow {
  /** money in, excluding internal transfers */
  inflow: Minor;
  /** money out, excluding internal transfers */
  outflow: Minor;
  net: Minor;
  fromCustomers: Minor;
  toSuppliers: Minor;
  ownerContributions: Minor;
  ownerWithdrawals: Minor;
  transfers: Minor;
}

export function cashFlow(ledger: Ledger, range: DateRange): CashFlow {
  const ms = ledger.movements.filter((m) => live(m) && inRange(m.date, range));
  const pick = (dir: 'in' | 'out', kind?: CashMovement['kind']) =>
    sum(ms.filter((m) => m.direction === dir && (kind ? m.kind === kind : m.kind !== 'transfer')).map((m) => m.amount));
  const inflow = pick('in');
  const outflow = pick('out');
  return {
    inflow,
    outflow,
    net: inflow - outflow,
    fromCustomers: pick('in', 'transaction_payment'),
    toSuppliers: pick('out', 'transaction_payment'),
    ownerContributions: pick('in', 'owner_contribution'),
    ownerWithdrawals: pick('out', 'owner_withdrawal'),
    transfers: pick('out', 'transfer'),
  };
}

export interface Summary {
  revenue: Minor;
  expenses: Minor;
  estimatedProfit: Minor;
  cashBalance: Minor;
  receivables: Minor;
  payables: Minor;
  cash: CashFlow;
}

/** The dashboard numbers. `asOf` is the point-in-time for balances (end of range or today). */
export function summarize(ledger: Ledger, range: DateRange, asOf: LocalDate): Summary {
  const revenue = totalTx(ledger.transactions, 'income', range);
  const expenses = totalTx(ledger.transactions, 'expense', range);
  const openAsOf = (kind: TxKind) =>
    sum(
      ledger.transactions
        .filter((t) => live(t) && t.kind === kind && t.date <= asOf)
        .map((t) => outstandingAmount(t, ledger.movements, asOf)),
    );
  return {
    revenue,
    expenses,
    estimatedProfit: revenue - expenses,
    cashBalance: cashBalance(ledger, asOf),
    receivables: openAsOf('income'),
    payables: openAsOf('expense'),
    cash: cashFlow(ledger, range),
  };
}

export interface MonthPoint {
  month: string;
  revenue: Minor;
  expenses: Minor;
  profit: Minor;
  inflow: Minor;
  outflow: Minor;
}

export function monthlySeries(ledger: Ledger, months: string[], rangeOf: (m: string) => DateRange): MonthPoint[] {
  return months.map((month) => {
    const r = rangeOf(month);
    const revenue = totalTx(ledger.transactions, 'income', r);
    const expenses = totalTx(ledger.transactions, 'expense', r);
    const cf = cashFlow(ledger, r);
    return { month, revenue, expenses, profit: revenue - expenses, inflow: cf.inflow, outflow: cf.outflow };
  });
}

export interface CategoryTotal {
  categoryId: string;
  total: Minor;
  count: number;
}

export function categoryBreakdown(ledger: Ledger, range: DateRange, kind: TxKind): CategoryTotal[] {
  const map = new Map<string, CategoryTotal>();
  for (const t of ledger.transactions) {
    if (!live(t) || t.kind !== kind || !inRange(t.date, range)) continue;
    const row = map.get(t.categoryId) ?? { categoryId: t.categoryId, total: 0, count: 0 };
    row.total += t.amount;
    row.count += 1;
    map.set(t.categoryId, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export interface ProjectResult {
  projectId: string;
  revenue: Minor;
  expenses: Minor;
  estimatedProfit: Minor;
  received: Minor;
  outstanding: Minor;
  /** profit margin in basis points (1% = 100), null when no revenue */
  marginBps: number | null;
}

export function projectProfitability(ledger: Ledger): ProjectResult[] {
  return ledger.projects.map((p) => {
    const txs = ledger.transactions.filter((t) => live(t) && t.projectId === p.id);
    const inc = txs.filter((t) => t.kind === 'income');
    const revenue = sum(inc.map((t) => t.amount));
    const expenses = sum(txs.filter((t) => t.kind === 'expense').map((t) => t.amount));
    const received = sum(inc.map((t) => paidAmount(t, ledger.movements)));
    const profit = revenue - expenses;
    return {
      projectId: p.id,
      revenue,
      expenses,
      estimatedProfit: profit,
      received,
      outstanding: revenue - received,
      marginBps: revenue > 0 ? Math.round((profit * 10_000) / revenue) : null,
    };
  });
}

export interface ContactBalance {
  contactId: string;
  owedToUs: Minor;
  weOwe: Minor;
  overdue: Minor;
  totalBilled: Minor;
}

export function contactBalances(ledger: Ledger, today: LocalDate): ContactBalance[] {
  return ledger.contacts.map((c) => {
    const txs = ledger.transactions.filter((t) => live(t) && t.contactId === c.id);
    const open = (k: TxKind) => sum(txs.filter((t) => t.kind === k).map((t) => outstandingAmount(t, ledger.movements)));
    const overdue = sum(
      txs
        .filter((t) => t.kind === 'income' && t.dueDate && t.dueDate < today)
        .map((t) => outstandingAmount(t, ledger.movements)),
    );
    return {
      contactId: c.id,
      owedToUs: open('income'),
      weOwe: open('expense'),
      overdue,
      totalBilled: sum(txs.filter((t) => t.kind === 'income').map((t) => t.amount)),
    };
  });
}
