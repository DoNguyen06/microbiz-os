import type { CurrencyCode } from '@/lib/money';

export type BusinessProfile =
    | 'small_business'
    | 'freelancer'
    | 'solo_entrepreneur';

export type CurrentWorkspace = {
    slug: string;
    name: string;
    profile: BusinessProfile;
    currency: CurrencyCode;
    timezone: string;
    today: string;
    role: 'owner' | 'admin' | 'member' | 'viewer' | null;
    canWrite: boolean;
};

export type WorkspaceSummary = {
    slug: string;
    name: string;
    profile: BusinessProfile;
};

export type TxKind = 'income' | 'expense';

export type LedgerTransaction = {
    id: string;
    kind: TxKind;
    amount_minor: number;
    paid_minor: number;
    outstanding_minor: number;
    payment_status: 'unpaid' | 'partial' | 'paid';
    date: string;
    due_date: string | null;
    description: string | null;
    category: string | null;
    contact: string | null;
    project: string | null;
    voided_at: string | null;
    void_reason: string | null;
    payments: {
        id: string;
        amount_minor: number;
        date: string;
        account: string | null;
    }[];
};

export type LedgerOptions = {
    categories: { id: string; kind: TxKind; name: string }[];
    accounts: {
        id: string;
        name: string;
        type: string;
        balance_minor: number;
    }[];
    contacts: { id: string; name: string; kind: string }[];
    projects: { id: string; name: string; contact_id: string | null }[];
};
