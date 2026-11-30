import { describe, expect, it } from 'vitest';
import { recordOwnerMovement, recordPayment, recordTransaction, recordTransfer, voidTransaction, DomainError } from './actions';
import { monthRange, weekRange } from './dates';
import { accountBalance, cashBalance, contactBalances, paymentStatus, projectProfitability, summarize } from './finance';
import { formatMoney, parseAmount } from './money';
import type { Ledger } from './types';

function emptyLedger(): Ledger {
  return {
    workspace: { id: 'ws1', slug: 'test', name: 'Test', profile: 'freelancer', currency: 'VND', timezone: 'Asia/Ho_Chi_Minh' },
    accounts: [
      { id: 'cash', name: 'Tiền mặt', type: 'cash', currency: 'VND', openingBalance: 1_000_000, openingDate: '2026-01-01' },
      { id: 'bank', name: 'Ngân hàng', type: 'bank', currency: 'VND', openingBalance: 10_000_000, openingDate: '2026-01-01' },
    ],
    categories: [
      { id: 'inc', kind: 'income', code: 'project_fee', name: { vi: 'Phí dự án', en: 'Project fee' } },
      { id: 'exp', kind: 'expense', code: 'software', name: { vi: 'Phần mềm', en: 'Software' } },
    ],
    contacts: [{ id: 'c1', kind: 'client', name: 'Lá Xanh' }],
    projects: [{ id: 'p1', name: 'Branding', contactId: 'c1', status: 'active' }],
    transactions: [],
    movements: [],
    audit: [],
  };
}
const NOV = monthRange('2026-11');
const END = '2026-11-30';

describe('money parsing (no floats)', () => {
  it.each([
    ['1.250.000', 1_250_000],
    ['1,250,000', 1_250_000],
    ['1250000', 1_250_000],
    ['150k', 150_000],
    ['1,5tr', 1_500_000],
    ['2.25tr', 2_250_000],
    ['1 tỷ', 1_000_000_000],
    ['45.000 ₫', 45_000],
  ])('VND %s → %i', (input, expected) => expect(parseAmount(input, 'VND')).toBe(expected));

  it.each([
    ['1,250.50', 125_050],
    ['12.5', 1_250],
    ['0.1', 10],
    ['1,250', 125_000],
  ])('USD %s → %i cents', (input, expected) => expect(parseAmount(input, 'USD')).toBe(expected));

  it.each(['', '0', '-500', 'abc', '1.5', '12.3456', '1.2345tr5'])('rejects %s (VND)', (input) =>
    expect(parseAmount(input, 'VND')).toBeNull(),
  );

  it('0.1 + 0.2 style errors cannot happen: 10 cents + 20 cents = 30 cents', () => {
    expect(parseAmount('0.1', 'USD')! + parseAmount('0.2', 'USD')!).toBe(30);
  });

  it('formats VND without decimals', () => {
    expect(formatMoney(1_250_000, 'VND', 'vi').replace(/\s/g, ' ')).toBe('1.250.000 ₫');
  });
});

describe('revenue ≠ profit ≠ cash', () => {
  it('unpaid income raises revenue and receivables, not cash', () => {
    const l = recordTransaction(emptyLedger(), { kind: 'income', amount: 20_000_000, date: '2026-11-10', categoryId: 'inc', description: 'Branding', settled: false, contactId: 'c1', projectId: 'p1' });
    const s = summarize(l, NOV, END);
    expect(s.revenue).toBe(20_000_000);
    expect(s.estimatedProfit).toBe(20_000_000);
    expect(s.cashBalance).toBe(11_000_000); // unchanged
    expect(s.receivables).toBe(20_000_000);
  });

  it('partial payments reduce receivables and raise cash, revenue unchanged', () => {
    let l = recordTransaction(emptyLedger(), { kind: 'income', amount: 20_000_000, date: '2026-11-10', categoryId: 'inc', description: 'x', settled: false });
    const tx = l.transactions[0];
    l = recordPayment(l, tx.id, { amount: 10_000_000, accountId: 'bank', date: '2026-11-12' });
    expect(paymentStatus(tx, l.movements)).toBe('partial');
    let s = summarize(l, NOV, END);
    expect([s.revenue, s.receivables, s.cashBalance]).toEqual([20_000_000, 10_000_000, 21_000_000]);
    l = recordPayment(l, tx.id, { amount: 10_000_000, accountId: 'cash', date: '2026-12-02' });
    expect(paymentStatus(tx, l.movements)).toBe('paid');
    s = summarize(l, NOV, END); // as of end of Nov the December payment hasn't happened yet
    expect(s.receivables).toBe(10_000_000);
  });

  it('rejects overpayment', () => {
    const l = recordTransaction(emptyLedger(), { kind: 'income', amount: 1_000, date: '2026-11-10', categoryId: 'inc', description: 'x', settled: false });
    expect(() => recordPayment(l, l.transactions[0].id, { amount: 1_001, accountId: 'bank', date: '2026-11-11' })).toThrow(DomainError);
  });

  it('owner withdrawal lowers cash but is not an expense', () => {
    const l = recordOwnerMovement(emptyLedger(), { direction: 'out', accountId: 'bank', amount: 5_000_000, date: '2026-11-15' });
    const s = summarize(l, NOV, END);
    expect(s.expenses).toBe(0);
    expect(s.estimatedProfit).toBe(0);
    expect(s.cashBalance).toBe(6_000_000);
    expect(s.cash.ownerWithdrawals).toBe(5_000_000);
  });

  it('transfers move money between accounts without changing totals or cash flow', () => {
    const l = recordTransfer(emptyLedger(), { fromAccountId: 'cash', toAccountId: 'bank', amount: 800_000, date: '2026-11-20' });
    expect(accountBalance(l.accounts[0], l.movements)).toBe(200_000);
    expect(accountBalance(l.accounts[1], l.movements)).toBe(10_800_000);
    expect(cashBalance(l)).toBe(11_000_000);
    const s = summarize(l, NOV, END);
    expect([s.cash.inflow, s.cash.outflow, s.estimatedProfit]).toEqual([0, 0, 0]);
  });

  it('revenue follows transaction date, cash follows payment date', () => {
    const l = recordTransaction(emptyLedger(), { kind: 'income', amount: 3_000_000, date: '2026-10-28', categoryId: 'inc', description: 'x', settled: true, accountId: 'bank', paidDate: '2026-11-03' });
    expect(summarize(l, monthRange('2026-10'), '2026-10-31').revenue).toBe(3_000_000);
    expect(summarize(l, monthRange('2026-10'), '2026-10-31').cash.inflow).toBe(0);
    expect(summarize(l, NOV, END).revenue).toBe(0);
    expect(summarize(l, NOV, END).cash.inflow).toBe(3_000_000);
  });

  it('voiding removes the transaction and its payments from every figure', () => {
    let l = recordTransaction(emptyLedger(), { kind: 'expense', amount: 500_000, date: '2026-11-05', categoryId: 'exp', description: 'Figma', settled: true, accountId: 'bank' });
    l = voidTransaction(l, l.transactions[0].id, 'nhập nhầm');
    const s = summarize(l, NOV, END);
    expect([s.expenses, s.cashBalance]).toEqual([0, 11_000_000]);
    expect(l.audit[0].action).toBe('voided');
  });

  it('rejects category of the wrong kind and unknown (foreign) ids', () => {
    const l = emptyLedger();
    expect(() => recordTransaction(l, { kind: 'income', amount: 1, date: '2026-11-01', categoryId: 'exp', description: '', settled: false })).toThrow('invalid_category');
    expect(() => recordTransaction(l, { kind: 'income', amount: 1, date: '2026-11-01', categoryId: 'inc', description: '', settled: true, accountId: 'other-workspace-account' })).toThrow('unknown_account');
    expect(() => recordTransaction(l, { kind: 'income', amount: 1.5, date: '2026-11-01', categoryId: 'inc', description: '', settled: false })).toThrow('invalid_amount');
  });
});

describe('projects & clients', () => {
  it('computes project profitability and client receivables', () => {
    let l = emptyLedger();
    l = recordTransaction(l, { kind: 'income', amount: 40_000_000, date: '2026-11-01', categoryId: 'inc', description: 'Phase 1', settled: false, contactId: 'c1', projectId: 'p1', dueDate: '2026-11-15' });
    l = recordPayment(l, l.transactions[0].id, { amount: 20_000_000, accountId: 'bank', date: '2026-11-02' });
    l = recordTransaction(l, { kind: 'expense', amount: 6_000_000, date: '2026-11-08', categoryId: 'exp', description: 'Freelancer', settled: true, accountId: 'bank', projectId: 'p1' });
    const [p] = projectProfitability(l);
    expect(p).toMatchObject({ revenue: 40_000_000, expenses: 6_000_000, estimatedProfit: 34_000_000, received: 20_000_000, outstanding: 20_000_000, marginBps: 8_500 });
    const [c] = contactBalances(l, '2026-11-30');
    expect(c).toMatchObject({ owedToUs: 20_000_000, overdue: 20_000_000 });
  });
});

describe('dates', () => {
  it('weeks start on Monday', () => {
    expect(weekRange('2026-11-30')).toEqual({ from: '2026-11-30', to: '2026-12-06' }); // 30/11/2026 is a Monday
    expect(weekRange('2026-11-29')).toEqual({ from: '2026-11-23', to: '2026-11-29' });
  });
  it('month ranges handle leap years', () => {
    expect(monthRange('2028-02')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  });
});
