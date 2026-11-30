import { Head, router, usePage } from '@inertiajs/react';
import { LifeBuoy, ShieldCheck } from 'lucide-react';
import { formatDateTime } from '@/components/admin/admin-nav';
import { Button } from '@/components/ui/button';
import { useLocale, useT } from '@/lib/i18n';
import { grant, revoke } from '@/routes/workspace/support';

type Props = {
    grant: { expires_at: string } | null;
    hours: number;
    canManage: boolean;
    views: { id: number; by: string; at: string | null }[];
};

export default function SupportSettings({
    grant: active,
    hours,
    canManage,
    views,
}: Props) {
    const t = useT();
    const locale = useLocale();
    const workspace = usePage().props.workspace!;
    const ws = { workspace: workspace.slug };

    return (
        <>
            <Head title={t('nav_support')} />
            <div className="mx-auto w-full max-w-3xl space-y-4 p-4 md:p-6">
                <h1 className="text-2xl font-semibold tracking-tight">
                    {t('support_title')}
                </h1>
                <p className="text-sm text-muted-foreground">
                    {t('support_intro')}
                </p>

                <section className="space-y-4 rounded-xl border p-4">
                    <div className="flex items-start gap-3">
                        {active ? (
                            <LifeBuoy className="mt-0.5 size-5 shrink-0 text-warning" />
                        ) : (
                            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-positive" />
                        )}
                        <p className="text-sm">
                            {active ? (
                                <>
                                    {t('support_active_until')}{' '}
                                    <b>
                                        {formatDateTime(
                                            active.expires_at,
                                            locale,
                                        )}
                                    </b>
                                </>
                            ) : (
                                t('support_inactive')
                            )}
                        </p>
                    </div>

                    {canManage ? (
                        <div className="flex flex-wrap gap-2">
                            <Button
                                variant={active ? 'outline' : 'default'}
                                onClick={() =>
                                    router.post(
                                        grant.url(ws),
                                        {},
                                        { preserveScroll: true },
                                    )
                                }
                                data-test="grant-support"
                            >
                                {t('support_grant')} {hours} {t('hours')}
                            </Button>
                            {active && (
                                <Button
                                    variant="destructive"
                                    onClick={() =>
                                        router.delete(revoke.url(ws), {
                                            preserveScroll: true,
                                        })
                                    }
                                    data-test="revoke-support"
                                >
                                    {t('support_revoke')}
                                </Button>
                            )}
                        </div>
                    ) : (
                        <p className="text-xs text-muted-foreground">
                            {t('support_owner_only')}
                        </p>
                    )}
                </section>

                <section className="rounded-xl border p-4">
                    <h2 className="mb-2 text-sm font-semibold">
                        {t('support_views')}
                    </h2>
                    {views.length === 0 ? (
                        <p className="py-4 text-sm text-muted-foreground">
                            {t('support_no_views')}
                        </p>
                    ) : (
                        <ul className="divide-y text-sm">
                            {views.map((v) => (
                                <li
                                    key={v.id}
                                    className="flex justify-between gap-4 py-2"
                                >
                                    <span>{v.by}</span>
                                    <span className="text-muted-foreground">
                                        {formatDateTime(v.at, locale)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </>
    );
}
