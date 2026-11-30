// Realistic, deterministic sample data for two workspaces (tenants), relative to "today".
import { addDays, addMonths, dayOfWeek, monthKey, monthRange } from '../domain/dates';
import { accountBalance } from '../domain/finance';
import type { CashMovement, Category, Ledger, LocalDate, Transaction } from '../domain/types';

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** random integer amount between lo and hi, rounded to `step` (integers only) */
const between = (r: () => number, lo: number, hi: number, step = 1000) => Math.round((lo + r() * (hi - lo)) / step) * step;

const cat = (id: string, kind: 'income' | 'expense', code: string, vi: string, en: string): Category => ({ id, kind, code, name: { vi, en } });

const EXPENSE_CATS: Category[] = [
  cat('e_rent', 'expense', 'rent', 'Thuê mặt bằng', 'Rent'),
  cat('e_salary', 'expense', 'salary', 'Lương', 'Salary'),
  cat('e_supplies', 'expense', 'supplies', 'Nguyên vật liệu', 'Supplies'),
  cat('e_software', 'expense', 'software', 'Phần mềm', 'Software'),
  cat('e_transport', 'expense', 'transport', 'Đi lại', 'Transportation'),
  cat('e_marketing', 'expense', 'marketing', 'Marketing', 'Marketing'),
  cat('e_utilities', 'expense', 'utilities', 'Điện, nước, Internet', 'Utilities'),
  cat('e_contractor', 'expense', 'contractor', 'Thuê ngoài / CTV', 'Contractors'),
  cat('e_other', 'expense', 'other', 'Khác', 'Other'),
];

class Builder {
  tx: Transaction[] = [];
  mv: CashMovement[] = [];
  private n = 0;
  constructor(private ws: string) {}
  id(p: string) {
    return `${this.ws}_${p}${(this.n++).toString(36)}`;
  }
  add(t: Omit<Transaction, 'id' | 'currency'>, pay?: { account: string; date?: LocalDate; amount?: number }[]) {
    const id = this.id('t');
    this.tx.push({ ...t, id, currency: 'VND' });
    for (const p of pay ?? []) {
      this.mv.push({
        id: this.id('m'),
        accountId: p.account,
        direction: t.kind === 'income' ? 'in' : 'out',
        kind: 'transaction_payment',
        amount: p.amount ?? t.amount,
        currency: 'VND',
        date: p.date ?? t.date,
        transactionId: id,
      });
    }
    return id;
  }
  transfer(from: string, to: string, amount: number, date: LocalDate, description: string) {
    const transferId = this.id('tr');
    for (const [acc, dir] of [[from, 'out'], [to, 'in']] as const)
      this.mv.push({ id: this.id('m'), accountId: acc, direction: dir, kind: 'transfer', amount, currency: 'VND', date, transferId, description });
  }
  owner(dir: 'in' | 'out', account: string, amount: number, date: LocalDate, description: string) {
    this.mv.push({ id: this.id('m'), accountId: account, direction: dir, kind: dir === 'in' ? 'owner_contribution' : 'owner_withdrawal', amount, currency: 'VND', date, description });
  }
}

/** ── Mộc Coffee: a small coffee shop in Đà Lạt ── */
function coffeeShop(today: LocalDate): Ledger {
  const r = rng(42);
  const b = new Builder('moc');
  const start = monthRange(addMonths(monthKey(today), -5)).from;
  const accounts = [
    { id: 'moc_cash', name: 'Két tiền mặt', type: 'cash' as const, currency: 'VND' as const, openingBalance: 5_000_000, openingDate: start },
    { id: 'moc_bank', name: 'Vietcombank', type: 'bank' as const, currency: 'VND' as const, openingBalance: 42_000_000, openingDate: start },
    { id: 'moc_momo', name: 'Ví MoMo', type: 'ewallet' as const, currency: 'VND' as const, openingBalance: 1_200_000, openingDate: start },
  ];
  const contacts = [
    { id: 'moc_c1', kind: 'client' as const, name: 'Công ty Du lịch Đồi Thông', phone: '0263 382 1122' },
    { id: 'moc_c2', kind: 'client' as const, name: 'Homestay Mây Lang Thang' },
    { id: 'moc_s1', kind: 'supplier' as const, name: 'Cà phê hạt Cầu Đất Farm' },
    { id: 'moc_s2', kind: 'supplier' as const, name: 'Sữa tươi Long Thành' },
  ];

  for (let d = start; d <= today; d = addDays(d, 1)) {
    const dow = dayOfWeek(d);
    const weekend = dow === 0 || dow === 6;
    const sales = between(r, weekend ? 4_200_000 : 2_600_000, weekend ? 6_400_000 : 4_100_000, 5_000);
    const cashPart = Math.round((sales * 0.42) / 1000) * 1000;
    const momoPart = Math.round((sales * 0.18) / 1000) * 1000;
    b.add({ kind: 'income', amount: sales, date: d, categoryId: 'moc_i_sales', description: 'Doanh thu bán hàng trong ngày' }, [
      { account: 'moc_cash', amount: cashPart },
      { account: 'moc_momo', amount: momoPart },
      { account: 'moc_bank', amount: sales - cashPart - momoPart },
    ]);
    const day = Number(d.slice(8));
    if (day === 1) b.add({ kind: 'expense', amount: 18_000_000, date: d, categoryId: 'e_rent', description: 'Tiền thuê mặt bằng tháng' }, [{ account: 'moc_bank' }]);
    if (day === 5) {
      b.add({ kind: 'expense', amount: 7_500_000, date: d, categoryId: 'e_salary', description: 'Lương barista — Tuấn' }, [{ account: 'moc_bank' }]);
      b.add({ kind: 'expense', amount: 6_800_000, date: d, categoryId: 'e_salary', description: 'Lương phục vụ — Vy' }, [{ account: 'moc_bank' }]);
      b.add({ kind: 'expense', amount: 4_200_000, date: d, categoryId: 'e_salary', description: 'Lương part-time cuối tuần — Khoa' }, [{ account: 'moc_bank' }]);
    }
    if (day === 10) b.add({ kind: 'expense', amount: between(r, 2_400_000, 3_300_000), date: d, categoryId: 'e_utilities', description: 'Tiền điện, nước, Internet' }, [{ account: 'moc_bank' }]);
    if (day === 12) b.add({ kind: 'expense', amount: 349_000, date: d, categoryId: 'e_software', description: 'Phần mềm order & Canva Pro' }, [{ account: 'moc_bank' }]);
    if (dow === 2) b.add({ kind: 'expense', amount: between(r, 5_200_000, 7_800_000), date: d, categoryId: 'e_supplies', contactId: 'moc_s1', description: 'Cà phê hạt Arabica Cầu Đất' }, [{ account: 'moc_bank' }]);
    if (dow === 4) b.add({ kind: 'expense', amount: between(r, 2_200_000, 3_400_000), date: d, categoryId: 'e_supplies', contactId: 'moc_s2', description: 'Sữa tươi, kem, đường' }, [{ account: 'moc_cash' }]);
    if (dow === 6) b.add({ kind: 'expense', amount: between(r, 800_000, 1_600_000), date: d, categoryId: 'e_supplies', description: 'Bánh ngọt, trái cây, đá viên' }, [{ account: 'moc_cash' }]);
    if (day === 15 && r() < 0.8) b.add({ kind: 'expense', amount: between(r, 1_000_000, 2_200_000, 100_000), date: d, categoryId: 'e_marketing', description: 'Quảng cáo Facebook & Google Maps' }, [{ account: 'moc_bank' }]);
    if (day === 20 && r() < 0.6) b.add({ kind: 'expense', amount: between(r, 120_000, 380_000), date: d, categoryId: 'e_transport', description: 'Phí ship nguyên liệu' }, [{ account: 'moc_cash' }]);
    if (day === 25) b.owner('out', 'moc_bank', 25_000_000, d, 'Chủ quán rút tiền chi tiêu cá nhân');
    // Sunday: deposit the cash drawer to the bank (keep a 3tr float) and sweep MoMo (keep 1tr)
    if (dow === 0) {
      const cashDep = Math.floor((accountBalance(accounts[0], b.mv, d) - 3_000_000) / 100_000) * 100_000;
      if (cashDep > 0) b.transfer('moc_cash', 'moc_bank', cashDep, d, 'Nộp tiền két vào ngân hàng');
      const momoSweep = Math.floor((accountBalance(accounts[2], b.mv, d) - 1_000_000) / 100_000) * 100_000;
      if (momoSweep > 0) b.transfer('moc_momo', 'moc_bank', momoSweep, d, 'Rút tiền MoMo về ngân hàng');
    }
  }
  // Open receivables & payables
  b.add({ kind: 'income', amount: 6_500_000, date: addDays(today, -9), dueDate: addDays(today, -2), categoryId: 'moc_i_catering', contactId: 'moc_c1', description: 'Tiệc trà chiều đoàn khách 40 người' });
  b.add({ kind: 'income', amount: 3_200_000, date: addDays(today, -4), dueDate: addDays(today, 10), categoryId: 'moc_i_catering', contactId: 'moc_c2', description: 'Cung cấp cà phê túi lọc cho homestay' }, [{ account: 'moc_bank', amount: 1_000_000, date: addDays(today, -3) }]);
  b.add({ kind: 'expense', amount: 4_850_000, date: addDays(today, -6), dueDate: addDays(today, 8), categoryId: 'e_supplies', contactId: 'moc_s1', description: 'Lô hạt Honey process (công nợ 15 ngày)' });

  return {
    workspace: { id: 'ws_moc', slug: 'moc-coffee', name: 'Mộc Coffee', profile: 'small_business', currency: 'VND', timezone: 'Asia/Ho_Chi_Minh' },
    accounts,
    categories: [
      cat('moc_i_sales', 'income', 'sales', 'Bán hàng', 'Sales'),
      cat('moc_i_catering', 'income', 'service', 'Đặt tiệc / Dịch vụ', 'Catering & services'),
      cat('moc_i_other', 'income', 'other', 'Thu khác', 'Other income'),
      ...EXPENSE_CATS,
    ],
    contacts,
    projects: [],
    transactions: b.tx,
    movements: b.mv,
    audit: [],
  };
}

/** ── Linh Nguyễn Studio: freelance brand & UI designer in Sài Gòn ── */
function freelancer(today: LocalDate): Ledger {
  const r = rng(7);
  const b = new Builder('lin');
  const m0 = addMonths(monthKey(today), -5);
  const start = monthRange(m0).from;
  const at = (monthOffset: number, day: number) => `${addMonths(m0, monthOffset)}-${String(day).padStart(2, '0')}`;
  const clamp = (d: LocalDate) => (d > today ? today : d);

  const contacts = [
    { id: 'lin_c1', kind: 'client' as const, name: 'Công ty Trà Lá Xanh', email: 'marketing@laxanh.vn' },
    { id: 'lin_c2', kind: 'client' as const, name: 'Nhà hàng Bếp Nhà Mây', email: 'hello@bepnhamay.vn' },
    { id: 'lin_c3', kind: 'client' as const, name: 'FinNow (startup fintech)', email: 'product@finnow.io' },
    { id: 'lin_c4', kind: 'client' as const, name: 'Tiệm hoa Mimosa' },
    { id: 'lin_c5', kind: 'client' as const, name: 'Sóng Creative Agency', email: 'ops@song.agency' },
  ];
  const projects = [
    { id: 'lin_p1', name: 'Website Bếp Nhà Mây', contactId: 'lin_c2', status: 'completed' as const, budget: 32_000_000 },
    { id: 'lin_p2', name: 'Bộ nhận diện thương hiệu Lá Xanh', contactId: 'lin_c1', status: 'active' as const, budget: 45_000_000 },
    { id: 'lin_p3', name: 'UI/UX app FinNow v2', contactId: 'lin_c3', status: 'active' as const, budget: 60_000_000 },
    { id: 'lin_p4', name: 'Bao bì Tết Mimosa', contactId: 'lin_c4', status: 'active' as const, budget: 18_000_000 },
    { id: 'lin_p5', name: 'Retainer thiết kế Sóng Agency', contactId: 'lin_c5', status: 'active' as const },
  ];

  // Project p1 — completed & fully paid
  b.add({ kind: 'income', amount: 16_000_000, date: at(0, 8), categoryId: 'lin_i_fee', contactId: 'lin_c2', projectId: 'lin_p1', description: 'Cọc 50% website' }, [{ account: 'lin_bank', date: at(0, 9) }]);
  b.add({ kind: 'income', amount: 16_000_000, date: at(1, 20), categoryId: 'lin_i_fee', contactId: 'lin_c2', projectId: 'lin_p1', description: 'Thanh toán nghiệm thu website' }, [{ account: 'lin_bank', date: at(1, 27) }]);
  b.add({ kind: 'expense', amount: 2_900_000, date: at(0, 15), categoryId: 'e_software', projectId: 'lin_p1', description: 'Theme + hosting 1 năm cho khách' }, [{ account: 'lin_bank' }]);
  // Project p2 — deposit received, balance pending
  b.add({ kind: 'income', amount: 22_500_000, date: at(3, 3), categoryId: 'lin_i_fee', contactId: 'lin_c1', projectId: 'lin_p2', description: 'Cọc 50% bộ nhận diện' }, [{ account: 'lin_bank', date: at(3, 5) }]);
  b.add({ kind: 'income', amount: 22_500_000, date: clamp(at(5, 18)), dueDate: addDays(clamp(at(5, 18)), 14), categoryId: 'lin_i_fee', contactId: 'lin_c1', projectId: 'lin_p2', description: 'Thanh toán đợt 2 — bàn giao logo & guideline' });
  b.add({ kind: 'expense', amount: 1_350_000, date: at(3, 12), categoryId: 'e_other', projectId: 'lin_p2', description: 'Mua ảnh stock & font bản quyền' }, [{ account: 'lin_bank' }]);
  // Project p3 — milestones, one overdue
  b.add({ kind: 'income', amount: 18_000_000, date: at(2, 10), categoryId: 'lin_i_fee', contactId: 'lin_c3', projectId: 'lin_p3', description: 'Milestone 1 — research & wireframe' }, [{ account: 'lin_bank', date: at(2, 24) }]);
  b.add({ kind: 'income', amount: 24_000_000, date: at(4, 6), dueDate: at(4, 21), categoryId: 'lin_i_fee', contactId: 'lin_c3', projectId: 'lin_p3', description: 'Milestone 2 — UI 40 màn hình' }, [{ account: 'lin_bank', date: at(4, 28), amount: 10_000_000 }]);
  b.add({ kind: 'expense', amount: 8_000_000, date: at(3, 25), categoryId: 'e_contractor', projectId: 'lin_p3', description: 'CTV vẽ illustration onboarding' }, [{ account: 'lin_bank' }]);
  // Project p4 — new
  b.add({ kind: 'income', amount: 9_000_000, date: clamp(at(5, 4)), categoryId: 'lin_i_fee', contactId: 'lin_c4', projectId: 'lin_p4', description: 'Cọc 50% thiết kế bao bì' }, [{ account: 'lin_cash' }]);
  b.add({ kind: 'expense', amount: 2_400_000, date: clamp(at(5, 11)), categoryId: 'e_supplies', projectId: 'lin_p4', description: 'In mẫu thử bao bì' }, [{ account: 'lin_cash' }]);

  for (let i = 0; i <= 5; i++) {
    const first = at(i, 1);
    if (first > today) break;
    // Retainer from Sóng — paid a few days later; current month not yet paid
    const retainerDate = at(i, 1);
    b.add(
      { kind: 'income', amount: 12_000_000, date: retainerDate, dueDate: at(i, 10), categoryId: 'lin_i_retainer', contactId: 'lin_c5', projectId: 'lin_p5', description: 'Retainer thiết kế social hằng tháng' },
      i < 5 ? [{ account: 'lin_bank', date: at(i, 7) }] : [],
    );
    b.add({ kind: 'expense', amount: 2_500_000, date: at(i, 2), categoryId: 'e_rent', description: 'Chỗ ngồi coworking Toong' }, [{ account: 'lin_bank' }]);
    b.add({ kind: 'expense', amount: 1_190_000, date: at(i, 3), categoryId: 'e_software', description: 'Adobe Creative Cloud' }, [{ account: 'lin_bank' }]);
    b.add({ kind: 'expense', amount: 380_000, date: at(i, 3), categoryId: 'e_software', description: 'Figma Professional' }, [{ account: 'lin_bank' }]);
    b.add({ kind: 'expense', amount: 320_000, date: at(i, 9), categoryId: 'e_utilities', description: 'Internet & 4G' }, [{ account: 'lin_bank' }]);
    for (let k = 0; k < 3; k++) {
      const d = at(i, 5 + k * 8);
      if (d <= today) b.add({ kind: 'expense', amount: between(r, 60_000, 240_000), date: d, categoryId: 'e_transport', description: 'Grab gặp khách' }, [{ account: 'lin_cash' }]);
    }
    if (i % 2 === 1) b.add({ kind: 'expense', amount: 1_500_000, date: at(i, 14), categoryId: 'e_marketing', description: 'Quảng cáo portfolio Behance/Instagram' }, [{ account: 'lin_bank' }]);
    const wd = at(i, 28);
    if (wd <= today) b.owner('out', 'lin_bank', 15_000_000, wd, 'Rút về tài khoản cá nhân (chi tiêu gia đình)');
    if (i === 2) b.transfer('lin_bank', 'lin_cash', 2_000_000, at(i, 15), 'Rút tiền mặt tiêu vặt công việc');
  }
  // small one-off income (no project)
  b.add({ kind: 'income', amount: 3_500_000, date: at(2, 18), categoryId: 'lin_i_other', description: 'Bán template Notion trên Gumroad' }, [{ account: 'lin_bank', date: at(2, 21) }]);

  return {
    workspace: { id: 'ws_lin', slug: 'linh-studio', name: 'Linh Nguyễn Studio', profile: 'freelancer', currency: 'VND', timezone: 'Asia/Ho_Chi_Minh' },
    accounts: [
      { id: 'lin_bank', name: 'Techcombank', type: 'bank', currency: 'VND', openingBalance: 18_000_000, openingDate: start },
      { id: 'lin_cash', name: 'Tiền mặt', type: 'cash', currency: 'VND', openingBalance: 1_500_000, openingDate: start },
    ],
    categories: [
      cat('lin_i_fee', 'income', 'project_fee', 'Phí dự án', 'Project fees'),
      cat('lin_i_retainer', 'income', 'retainer', 'Retainer hằng tháng', 'Monthly retainer'),
      cat('lin_i_other', 'income', 'other', 'Thu khác', 'Other income'),
      ...EXPENSE_CATS,
    ],
    contacts,
    projects,
    transactions: b.tx,
    movements: b.mv,
    audit: [],
  };
}

export function seedLedgers(today: LocalDate): Record<string, Ledger> {
  const a = coffeeShop(today);
  const b = freelancer(today);
  return { [a.workspace.id]: a, [b.workspace.id]: b };
}
