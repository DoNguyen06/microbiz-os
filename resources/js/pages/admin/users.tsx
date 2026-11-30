import { Head, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    AdminHeader,
    formatDateTime,
    Pager,
} from '@/components/admin/admin-nav';
import type { Paginated } from '@/components/admin/admin-nav';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useLocale, useT } from '@/lib/i18n';
import { index, suspend, unsuspend, verification } from '@/routes/admin/users';

type AdminUser = {
    id: number;
    name: string;
    email: string;
    verified: boolean;
    two_factor: boolean;
    is_platform_admin: boolean;
    suspended_at: string | null;
    suspension_reason: string | null;
    workspaces_count: number;
    created_at: string | null;
};

export default function AdminUsers({
    users,
    filters,
}: {
    users: Paginated<AdminUser>;
    filters: { q: string };
}) {
    const t = useT();
    const locale = useLocale();
    const [q, setQ] = useState(filters.q);
    const [suspending, setSuspending] = useState<AdminUser | null>(null);
    const [reason, setReason] = useState('');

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
            <Head title={t('admin_users')} />
            <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
                <AdminHeader title="admin_users" />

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
                    <table className="w-full min-w-[760px] text-sm">
                        <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                                <th className="px-4 py-3 font-medium">
                                    {t('name')}
                                </th>
                                <th className="px-4 py-3 font-medium">
                                    {t('account_status')}
                                </th>
                                <th className="px-4 py-3 text-right font-medium">
                                    {t('stat_workspaces')}
                                </th>
                                <th className="px-4 py-3 font-medium">
                                    {t('created')}
                                </th>
                                <th className="px-4 py-3 text-right font-medium">
                                    {t('actions')}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.data.map((u) => (
                                <tr
                                    key={u.id}
                                    className="border-b last:border-0"
                                >
                                    <td className="px-4 py-3">
                                        <div className="font-medium">
                                            {u.name}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {u.email}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-1">
                                            {u.suspended_at ? (
                                                <Badge
                                                    variant="destructive"
                                                    title={
                                                        u.suspension_reason ??
                                                        ''
                                                    }
                                                >
                                                    {t('suspended')}
                                                </Badge>
                                            ) : (
                                                <Badge variant="secondary">
                                                    {t('active')}
                                                </Badge>
                                            )}
                                            <Badge variant="outline">
                                                {u.verified
                                                    ? t('verified')
                                                    : t('unverified')}
                                            </Badge>
                                            {u.two_factor && (
                                                <Badge variant="outline">
                                                    {t('two_factor')}
                                                </Badge>
                                            )}
                                            {u.is_platform_admin && (
                                                <Badge>
                                                    {t('platform_admin')}
                                                </Badge>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3 text-right tabular-nums">
                                        {u.workspaces_count}
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">
                                        {formatDateTime(u.created_at, locale)}
                                    </td>
                                    <td className="px-4 py-3">
                                        <div className="flex justify-end gap-2">
                                            {!u.verified && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        router.post(
                                                            verification.url(
                                                                u.id,
                                                            ),
                                                            {},
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    {t('resend_verification')}
                                                </Button>
                                            )}
                                            {u.suspended_at ? (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        router.post(
                                                            unsuspend.url(u.id),
                                                            {},
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                >
                                                    {t('unsuspend')}
                                                </Button>
                                            ) : (
                                                !u.is_platform_admin && (
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        className="text-destructive"
                                                        onClick={() => {
                                                            setReason('');
                                                            setSuspending(u);
                                                        }}
                                                    >
                                                        {t('suspend')}
                                                    </Button>
                                                )
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <Pager page={users} />
            </div>

            <Dialog
                open={suspending !== null}
                onOpenChange={(o) => !o && setSuspending(null)}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {t('suspend')}: {suspending?.email}
                        </DialogTitle>
                        <DialogDescription>
                            {suspending?.name}
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        id="suspend-form"
                        className="grid gap-2"
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!suspending) return;
                            router.post(
                                suspend.url(suspending.id),
                                { reason },
                                {
                                    preserveScroll: true,
                                    onSuccess: () => setSuspending(null),
                                },
                            );
                        }}
                    >
                        <Label htmlFor="reason">{t('suspend_reason')}</Label>
                        <Input
                            id="reason"
                            required
                            maxLength={255}
                            autoFocus
                            placeholder={t('suspend_reason_ph')}
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                        />
                    </form>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setSuspending(null)}
                        >
                            {t('cancel')}
                        </Button>
                        <Button
                            type="submit"
                            form="suspend-form"
                            variant="destructive"
                        >
                            {t('suspend')}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
