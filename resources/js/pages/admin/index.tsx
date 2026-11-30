import { Head } from '@inertiajs/react';
import { AdminHeader } from '@/components/admin/admin-nav';
import { useLocale, useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { formatDate } from '@/lib/money';
import type { BusinessProfile } from '@/types/ledger';

type Props = {
    stats: {
        users: number;
        users_verified: number;
        users_new_30d: number;
        users_suspended: number;
        workspaces: number;
        workspaces_new_30d: number;
        workspaces_active_30d: number;
        transactions: number;
        support_grants_active: number;
    };
    profiles: { profile: BusinessProfile; count: number }[];
    signups: { week: string; users: number }[];
};

export default function AdminOverview({ stats, profiles, signups }: Props) {
    const t = useT();
    const locale = useLocale();
    const nf = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US');
    const maxProfile = Math.max(1, ...profiles.map((p) => p.count));
    const maxWeek = Math.max(1, ...signups.map((w) => w.users));

    const tiles: [MsgKey, number][] = [
        ['stat_users', stats.users],
        ['stat_verified', stats.users_verified],
        ['stat_new_30d', stats.users_new_30d],
        ['stat_suspended', stats.users_suspended],
        ['stat_workspaces', stats.workspaces],
        ['stat_active_30d', stats.workspaces_active_30d],
        ['stat_transactions', stats.transactions],
        ['stat_support_active', stats.support_grants_active],
    ];

    return (
        <>
            <Head title={t('nav_admin')} />
            <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-6">
                <AdminHeader title="admin_overview" />

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {tiles.map(([key, value]) => (
                        <div key={key} className="rounded-xl border p-4">
                            <div className="text-xs text-muted-foreground">
                                {t(key)}
                            </div>
                            <div className="mt-1 text-2xl font-semibold tabular-nums">
                                {nf.format(value)}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-xl border p-4">
                        <h2 className="mb-3 text-sm font-semibold">
                            {t('by_profile')}
                        </h2>
                        <ul className="space-y-3">
                            {profiles.map((p) => (
                                <li key={p.profile}>
                                    <div className="mb-1 flex justify-between text-sm">
                                        <span>
                                            {t(
                                                `profile_${p.profile}` as MsgKey,
                                            )}
                                        </span>
                                        <span className="font-medium tabular-nums">
                                            {nf.format(p.count)}
                                        </span>
                                    </div>
                                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                                        <div
                                            className="h-full rounded-full bg-income"
                                            style={{
                                                width: `${(p.count / maxProfile) * 100}%`,
                                            }}
                                        />
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </section>

                    <section className="rounded-xl border p-4">
                        <h2 className="mb-3 text-sm font-semibold">
                            {t('signups_8w')}
                        </h2>
                        <div
                            className="flex h-40 items-end gap-2"
                            role="img"
                            aria-label={t('signups_8w')}
                        >
                            {signups.map((w) => (
                                <div
                                    key={w.week}
                                    className="flex flex-1 flex-col items-center gap-1"
                                    title={`${t('week_of')} ${w.week}: ${w.users}`}
                                >
                                    <span className="text-xs text-muted-foreground tabular-nums">
                                        {w.users}
                                    </span>
                                    <div
                                        className="w-full rounded-t bg-income"
                                        style={{
                                            height: `${Math.max(2, (w.users / maxWeek) * 120)}px`,
                                        }}
                                    />
                                    <span className="text-[10px] text-muted-foreground">
                                        {formatDate(w.week, locale, {
                                            day: '2-digit',
                                            month: '2-digit',
                                        })}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </section>
                </div>
            </div>
        </>
    );
}
