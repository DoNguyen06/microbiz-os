// Domain types — mirror database/schema.sql. Money is ALWAYS an integer in minor units.

export type CurrencyCode = 'VND' | 'USD';
export type BusinessProfile = 'small_business' | 'freelancer' | 'solo_entrepreneur';
export type Locale = 'vi' | 'en';
/** ISO date in the workspace's local timezone: 'YYYY-MM-DD' */
export type LocalDate = string;
/** Integer amount in minor units (VND: đồng, USD: cents). Never a float. */
export type Minor = number;

export interface Workspace {
  id: string;
  slug: string;
  name: string;
  profile: BusinessProfile;
  currency: CurrencyCode;
  timezone: string;
}

export interface Account {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'ewallet' | 'other';
  currency: CurrencyCode;
  openingBalance: Minor;
  openingDate: LocalDate;
}

export type TxKind = 'income' | 'expense';

export interface Category {
  id: string;
  kind: TxKind;
  code: string;
  name: { vi: string; en: string };
}

export interface Contact {
  id: string;
  kind: 'client' | 'supplier';
  name: string;
  email?: string;
  phone?: string;
}

export interface Project {
  id: string;
  name: string;
  contactId?: string;
  status: 'planned' | 'active' | 'completed' | 'cancelled';
  budget?: Minor;
}

/** An economic event: income earned or expense incurred (drives revenue & profit). */
export interface Transaction {
  id: string;
  kind: TxKind;
  amount: Minor;
  currency: CurrencyCode;
  date: LocalDate; // transaction_date
  dueDate?: LocalDate;
  categoryId: string;
  contactId?: string;
  projectId?: string;
  description: string;
  voidedAt?: string;
  voidReason?: string;
}

export type MovementKind =
  | 'transaction_payment'
  | 'transfer'
  | 'owner_contribution'
  | 'owner_withdrawal'
  | 'adjustment';

/** Real money moving in/out of an account (drives cash flow & balances). */
export interface CashMovement {
  id: string;
  accountId: string;
  direction: 'in' | 'out';
  kind: MovementKind;
  amount: Minor;
  currency: CurrencyCode;
  date: LocalDate; // occurred_on
  transactionId?: string;
  transferId?: string;
  description?: string;
  voidedAt?: string;
}

export interface AuditEntry {
  at: string;
  action: string;
  subject: string;
  detail: string;
}

/** Everything one workspace (tenant) owns. Nothing crosses ledgers. */
export interface Ledger {
  workspace: Workspace;
  accounts: Account[];
  categories: Category[];
  contacts: Contact[];
  projects: Project[];
  transactions: Transaction[];
  movements: CashMovement[];
  audit: AuditEntry[];
}

export interface DateRange {
  from: LocalDate; // inclusive
  to: LocalDate; // inclusive
}
