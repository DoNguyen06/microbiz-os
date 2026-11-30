import { Link } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { overview } from '@/routes/admin';
import { index as usersIndex } from '@/routes/admin/users';
import { index as workspacesIndex } from '@/routes/admin/workspaces';

/** Header + tabs shared by every /admin page. */
export function AdminHeader({ title }: { title: MsgKey }) {
    const t = useT();
    const { isCurrentUrl } = useCurrentUrl();
    const tabs: { key: MsgKey; href: string }[] = [
        { key: 'admin_overview', href: overview.url() },
        { key: 'admin_users', href: usersIndex.url() },
        { key: 'admin_workspaces', href: workspacesIndex.url() },
    ];

    return (
        <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                <ShieldCheck className="size-4" />
                {t('nav_admin')}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">
                {t(title)}
            </h1>
            <nav className="flex gap-1 border-b">
                {tabs.map((tab) => (
                    <Link
                        key={tab.key}
                        href={tab.href}
                        className={cn(
                            '-mb-px border-b-2 px-3 py-2 text-sm font-medium',
                            isCurrentUrl(tab.href)
                                ? 'border-primary text-foreground'
                                : 'border-transparent text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {t(tab.key)}
                    </Link>
                ))}
            </nav>
            <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                {t('admin_privacy')}
            </p>
        </div>
    );
}

export type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};

export function Pager({ page }: { page: Paginated<unknown> }) {
    const t = useT();
    if (page.last_page <= 1) return null;
    return (
        <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
                {page.current_page} / {page.last_page} · {page.total}
            </span>
            <div className="flex gap-2">
                {page.prev_page_url && (
                    <Link
                        href={page.prev_page_url}
                        className="rounded-md border px-3 py-1 hover:bg-muted"
                    >
                        {t('previous')}
                    </Link>
                )}
                {page.next_page_url && (
                    <Link
                        href={page.next_page_url}
                        className="rounded-md border px-3 py-1 hover:bg-muted"
                    >
                        {t('next')}
                    </Link>
                )}
            </div>
        </div>
    );
}

export function formatDateTime(
    iso: string | null,
    locale: 'vi' | 'en',
): string {
    if (!iso) return '—';
    return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(iso));
}
