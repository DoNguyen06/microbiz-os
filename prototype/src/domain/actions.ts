// Write-side commands (≙ Laravel Actions). Pure: take a ledger, return a new one or throw a DomainError.
// Every command validates tenant ownership of referenced ids and writes an audit entry.

import { outstandingAmount } from './finance';
import { MAX_AMOUNT } from './money';
import type { CashMovement, Ledger, LocalDate, Minor, Transaction, TxKind } from './types';

export class DomainError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

let seq = 0;
export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);

function requireAmount(a: Minor) {
  if (!Number.isSafeInteger(a) || a <= 0 || a > MAX_AMOUNT) throw new DomainError('invalid_amount');
}
function requireDate(d: LocalDate) {
  if (!isDate(d)) throw new DomainError('invalid_date');
}
function requireAccount(l: Ledger, id: string) {
  if (!l.accounts.some((a) => a.id === id)) throw new DomainError('unknown_account');
}

function audit(l: Ledger, action: string, subject: string, detail: string): Ledger['audit'] {
  return [{ at: new Date().toISOString(), action, subject, detail }, ...l.audit].slice(0, 200);
}

export interface RecordTransactionInput {
  kind: TxKind;
  amount: Minor;
  date: LocalDate;
  categoryId: string;
  description: string;
  contactId?: string;
  projectId?: string;
  /** settled now → creates a cash movement on `accountId` dated `paidDate ?? date` */
  settled: boolean;
  accountId?: string;
  paidDate?: LocalDate;
  dueDate?: LocalDate;
}

export function recordTransaction(l: Ledger, input: RecordTransactionInput): Ledger {
  requireAmount(input.amount);
  requireDate(input.date);
  const cat = l.categories.find((c) => c.id === input.categoryId);
  if (!cat || cat.kind !== input.kind) throw new DomainError('invalid_category');
  if (input.contactId && !l.contacts.some((c) => c.id === input.contactId)) throw new DomainError('unknown_contact');
  if (input.projectId && !l.projects.some((p) => p.id === input.projectId)) throw new DomainError('unknown_project');
  if (input.dueDate) requireDate(input.dueDate);

  const tx: Transaction = {
    id: newId('tx'),
    kind: input.kind,
    amount: input.amount,
    currency: l.workspace.currency,
    date: input.date,
    dueDate: input.settled ? undefined : input.dueDate,
    categoryId: input.categoryId,
    contactId: input.contactId || undefined,
    projectId: input.projectId || undefined,
    description: input.description.trim().slice(0, 255),
  };
  const movements = [...l.movements];
  if (input.settled) {
    if (!input.accountId) throw new DomainError('account_required');
    requireAccount(l, input.accountId);
    const paidDate = input.paidDate ?? input.date;
    requireDate(paidDate);
    movements.push({
      id: newId('mv'),
      accountId: input.accountId,
      direction: input.kind === 'income' ? 'in' : 'out',
      kind: 'transaction_payment',
      amount: input.amount,
      currency: tx.currency,
      date: paidDate,
      transactionId: tx.id,
    });
  }
  return {
    ...l,
    transactions: [...l.transactions, tx],
    movements,
    audit: audit(l, 'created', `${tx.kind}:${tx.id}`, `${tx.amount} ${tx.currency} · ${tx.description}`),
  };
}

export function recordPayment(l: Ledger, txId: string, p: { amount: Minor; accountId: string; date: LocalDate }): Ledger {
  const tx = l.transactions.find((t) => t.id === txId);
  if (!tx || tx.voidedAt) throw new DomainError('unknown_transaction');
  requireAmount(p.amount);
  requireDate(p.date);
  requireAccount(l, p.accountId);
  if (p.amount > outstandingAmount(tx, l.movements)) throw new DomainError('overpayment');
  const mv: CashMovement = {
    id: newId('mv'),
    accountId: p.accountId,
    direction: tx.kind === 'income' ? 'in' : 'out',
    kind: 'transaction_payment',
    amount: p.amount,
    currency: tx.currency,
    date: p.date,
    transactionId: tx.id,
  };
  return { ...l, movements: [...l.movements, mv], audit: audit(l, 'payment_recorded', `tx:${tx.id}`, `${p.amount}`) };
}

export function recordTransfer(l: Ledger, t: { fromAccountId: string; toAccountId: string; amount: Minor; date: LocalDate; description?: string }): Ledger {
  requireAmount(t.amount);
  requireDate(t.date);
  requireAccount(l, t.fromAccountId);
  requireAccount(l, t.toAccountId);
  if (t.fromAccountId === t.toAccountId) throw new DomainError('same_account');
  const transferId = newId('tr');
  const base = { kind: 'transfer' as const, amount: t.amount, currency: l.workspace.currency, date: t.date, transferId, description: t.description };
  return {
    ...l,
    movements: [
      ...l.movements,
      { ...base, id: newId('mv'), accountId: t.fromAccountId, direction: 'out' },
      { ...base, id: newId('mv'), accountId: t.toAccountId, direction: 'in' },
    ],
    audit: audit(l, 'transfer', `transfer:${transferId}`, `${t.amount}`),
  };
}

export function recordOwnerMovement(l: Ledger, o: { direction: 'in' | 'out'; accountId: string; amount: Minor; date: LocalDate; description?: string }): Ledger {
  requireAmount(o.amount);
  requireDate(o.date);
  requireAccount(l, o.accountId);
  const mv: CashMovement = {
    id: newId('mv'),
    accountId: o.accountId,
    direction: o.direction,
    kind: o.direction === 'in' ? 'owner_contribution' : 'owner_withdrawal',
    amount: o.amount,
    currency: l.workspace.currency,
    date: o.date,
    description: o.description,
  };
  return { ...l, movements: [...l.movements, mv], audit: audit(l, mv.kind, `mv:${mv.id}`, `${o.amount}`) };
}

/** Never hard-delete: void the transaction and every payment attached to it. */
export function voidTransaction(l: Ledger, txId: string, reason: string): Ledger {
  const now = new Date().toISOString();
  if (!l.transactions.some((t) => t.id === txId && !t.voidedAt)) throw new DomainError('unknown_transaction');
  return {
    ...l,
    transactions: l.transactions.map((t) => (t.id === txId ? { ...t, voidedAt: now, voidReason: reason } : t)),
    movements: l.movements.map((m) => (m.transactionId === txId && !m.voidedAt ? { ...m, voidedAt: now } : m)),
    audit: audit(l, 'voided', `tx:${txId}`, reason),
  };
}

export function addContact(l: Ledger, c: { name: string; kind: 'client' | 'supplier'; email?: string; phone?: string }): Ledger {
  const name = c.name.trim();
  if (!name) throw new DomainError('name_required');
  const id = newId('ct');
  return { ...l, contacts: [...l.contacts, { id, ...c, name }], audit: audit(l, 'created', `contact:${id}`, name) };
}

export function addProject(l: Ledger, p: { name: string; contactId?: string; budget?: Minor }): Ledger {
  const name = p.name.trim();
  if (!name) throw new DomainError('name_required');
  if (p.budget !== undefined) requireAmount(p.budget);
  if (p.contactId && !l.contacts.some((c) => c.id === p.contactId)) throw new DomainError('unknown_contact');
  const id = newId('pj');
  return {
    ...l,
    projects: [...l.projects, { id, name, contactId: p.contactId || undefined, budget: p.budget, status: 'active' }],
    audit: audit(l, 'created', `project:${id}`, name),
  };
}
