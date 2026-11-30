import { Head, Link, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    AdminHeader,
    formatDateTime,
    Pager,
} from '@/components/admin/admin-nav';
import type { Paginated } from '@/components/admin/admin-nav';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useLocale, useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { index, show } from '@/routes/admin/workspaces';
import type { BusinessProfile } from '@/types/ledger';

export type AdminWorkspace = {
    id: string;
    slug: string;
    name: string;
    profile: BusinessProfile;
    currency: string;
    owner_email: string;
    members_count: number;
    transactions_count: number;
    last_activity_at: string | null;
    support_active: boolean;
    created_at: string | null;
};

export default function AdminWorkspaces({
    workspaces,
    filters,
}: {
    workspaces: Paginated<AdminWorkspace>;
    filters: { q: string };
}) {
    const t = useT();
    const locale = useLocale();
    const [q, setQ] = useState(filters.q);

    useEffect(() => {
        if (q === filters.q) return;
        const id = setTimeout(
            () =>
                router.get(
                    index.url(),
                    { q: q || undefined },
                    { preserveState: true, replace: true },
                ),
            300,
        );
        return () => clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q]);

    return (
        <>
            <Head title={t('admin_workspaces')} />
            <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
                <AdminHeader title="admin_workspaces" />

                <div className="relative max-w-sm">
                    <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        className="pl-9"
                        placeholder={t('search_admin')}
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                    />
                </div>

                <div className="overflow-x-auto rounded-xl border">
                    <table className="w-full min-w-[820px] text-sm">
                        <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="px-4 py-3 font-medium">
                                    {t('name')}
                                </th>
                                <th className="px-4 py-3 font-medium">
                                    {t('owner_col')}
                                </th>
                                <th className="px-4 py-3 text-right font-medium">
                                    {t('members')}
                                </th>
                                <th className="px-4 py-3 text-right font-medium">
                                    {t('transactions_count')}
                                </th>
                                <th className="px-4 py-3 font-medium">
                                    {t('last_activity')}
                                </th>
                                <th className="px-4 py-3 font-medium">
                                    {t('created')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {workspaces.data.map((w) => (
                                <tr
                                    key={w.id}
                                    className="border-b last:border-0 hover:bg-muted/40"
                                >
                                    <td className="px-4 py-3">
                                        <Link
                                            href={show.url(w.id)}
                                            className="font-medium underline-offset-4 hover:underline"
                                        >
                                            {w.name}
                                        </Link>
                                        <div className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
                                            {t(
                                                `profile_${w.profile}` as MsgKey,
                                            )}{' '}
                                            · {w.currency}
                                            {w.support_active && (
                                                <Badge variant="outline">
                                                    {t('support_on')}
                                                </Badge>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                        {w.owner_email}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums">
                                        {w.members_count}
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums">
                                        {w.transactions_count}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                        {w.last_activity_at
                                            ? formatDateTime(
                                                  w.last_activity_at,
                                                  locale,
                                              )
                                            : t('never')}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                        {formatDateTime(w.created_at, locale)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pager page={workspaces} />
            </div>
        </>
    );
}
