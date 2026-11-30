import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Eye, Lock } from 'lucide-react';
import { AdminHeader, formatDateTime } from '@/components/admin/admin-nav';
import { Badge } from '@/components/ui/badge';
import { useLocale, useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import type { CurrencyCode } from '@/lib/money';
import { index } from '@/routes/admin/workspaces';
import type { AdminWorkspace } from './index';

type Props = {
    workspace: AdminWorkspace & { timezone: string };
    members: {
        id: number;
        name: string;
        email: string;
        role: string;
        joined_at: string;
    }[];
    support: { expires_at: string; granted_by: string | null } | null;
    finances: {
        month: string;
        revenue: number;
        expenses: number;
        estimated_profit: number;
        cash_balance: number;
        receivables: number;
        payables: number;
    } | null;
};

export default function AdminWorkspaceShow({
    workspace: w,
    members,
    support,
    finances,
}: Props) {
    const t = useT();
    const locale = useLocale();
    const money = (m: number) =>
        formatMoney(m, w.currency as CurrencyCode, locale);

    const facts: [MsgKey, string][] = [
        ['owner_col', w.owner_email],
        ['members', String(w.members_count)],
        ['transactions_count', String(w.transactions_count)],
        [
            'last_activity',
            w.last_activity_at
                ? formatDateTime(w.last_activity_at, locale)
                : t('never'),
        ],
        ['created', formatDateTime(w.created_at, locale)],
        ['timezone', w.timezone],
    ];

    return (
        <>
            <Head title={w.name} />
            <div className="mx-auto w-full max-w-5xl space-y-5 p-4 md:p-6">
                <AdminHeader title="admin_workspaces" />
                <Link
                    href={index.url()}
                    className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {t('back')}
                </Link>

                <div>
                    <h2 className="text-xl font-semibold">{w.name}</h2>
                    <p className="text-sm text-muted-foreground">
                        {t(`profile_${w.profile}` as MsgKey)} · {w.currency} ·
                        /w/{w.slug}
                    </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-xl border p-4">
                        <dl className="divide-y text-sm">
                            {facts.map(([k, v]) => (
                                <div
                                    key={k}
                                    className="flex justify-between gap-4 py-2"
                                >
                                    <dt className="text-muted-foreground">
                                        {t(k)}
                                    </dt>
                                    <dd className="text-right">{v}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                    <section className="rounded-xl border p-4">
                        <h3 className="mb-2 text-sm font-semibold">
                            {t('members')}
                        </h3>
                        <ul className="divide-y text-sm">
                            {members.map((m) => (
                                <li
                                    key={m.id}
                                    className="flex items-center justify-between gap-3 py-2"
                                >
                                    <span>
                                        <span className="block font-medium">
                                            {m.name}
                                        </span>
                                        <span className="block text-xs text-muted-foreground">
                                            {m.email}
                                        </span>
                                    </span>
                                    <Badge variant="outline">{m.role}</Badge>
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>

                {finances && support ? (
                    <section className="space-y-3 rounded-xl border border-warning/40 p-4">
                        <p className="flex items-start gap-2 text-sm text-warning">
                            <Eye className="mt-0.5 size-4 shrink-0" />
                            {t('finances_visible')} ({t('support_active_until')}{' '}
                            {formatDateTime(support.expires_at, locale)})
                        </p>
                        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                            {(
                                [
                                    ['kpi_revenue', finances.revenue],
                                    ['kpi_expenses', finances.expenses],
                                    ['kpi_profit', finances.estimated_profit],
                                    ['kpi_cash', finances.cash_balance],
                                    ['kpi_receivables', finances.receivables],
                                    ['kpi_payables', finances.payables],
                                ] as [MsgKey, number][]
                            ).map(([k, v]) => (
                                <div
                                    key={k}
                                    className="rounded-lg bg-muted/50 p-3"
                                >
                                    <div className="text-xs text-muted-foreground">
                                        {t(k)}
                                    </div>
                                    <div className="mt-1 font-semibold tabular-nums">
                                        {money(v)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                ) : (
                    <section className="flex items-start gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                        <Lock className="mt-0.5 size-4 shrink-0" />
                        {t('finances_locked')}
                    </section>
                )}
            </div>
        </>
    );
}
