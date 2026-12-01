import { Head, Link, router, usePage } from '@inertiajs/react';
import { AlertTriangle, Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { useMoney } from '@/components/ledger/use-money';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { formatDate } from '@/lib/money';
import { cn } from '@/lib/utils';
import { create, store } from '@/routes/workspace/imports';

type Row = {
    line: number;
    status: 'ok' | 'duplicate' | 'error';
    errors: string[];
    warnings: string[];
    raw: Record<string, string>;
    amount_minor: number | null;
    kind: 'income' | 'expense' | null;
    date: string | null;
};

type Props = {
    token: string;
    filename: string;
    missing: string[];
    columns: string[];
    counts: { ok: number; duplicate: number; error: number };
    rows: Row[];
};

const STATUS: Record<
    Row['status'],
    { key: MsgKey; icon: typeof Check; cls: string }
> = {
    ok: {
        key: 'import_ok',
        icon: Check,
        cls: 'border-positive/40 text-positive',
    },
    duplicate: {
        key: 'import_duplicate',
        icon: Copy,
        cls: 'border-warning/40 text-warning',
    },
    error: {
        key: 'import_error',
        icon: X,
        cls: 'border-destructive/40 text-destructive',
    },
};

export default function ImportShow({
    token,
    filename,
    missing,
    counts,
    rows,
}: Props) {
    const t = useT();
    const { money, locale } = useMoney();
    const workspace = usePage().props.workspace!;
    const ws = { workspace: workspace.slug };
    const [withDuplicates, setWithDuplicates] = useState(false);
    const [processing, setProcessing] = useState(false);
    const total = counts.ok + (withDuplicates ? counts.duplicate : 0);

    return (
        <>
            <Head title={t('import_preview')} />
            <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        {t('import_preview')}
                    </h1>
                    <p className="text-sm text-muted-foreground">{filename}</p>
                </div>

                {missing.length > 0 ? (
                    <section className="space-y-3 rounded-xl border border-destructive/40 p-4">
                        <p className="flex items-center gap-2 text-sm text-destructive">
                            <AlertTriangle className="size-4" />
                            {t('import_missing')}: <b>{missing.join(', ')}</b>
                        </p>
                        <p className="text-xs text-muted-foreground">
                            {t('import_columns_help')}
                        </p>
                        <Button variant="outline" asChild>
                            <Link href={create.url(ws)}>
                                {t('import_again')}
                            </Link>
                        </Button>
                    </section>
                ) : (
                    <>
                        <div className="flex flex-wrap gap-2">
                            {(['ok', 'duplicate', 'error'] as const).map(
                                (s) => (
                                    <Badge
                                        key={s}
                                        variant="outline"
                                        className={cn(
                                            'px-3 py-1 text-sm',
                                            STATUS[s].cls,
                                        )}
                                    >
                                        {t(STATUS[s].key)}: {counts[s]}
                                    </Badge>
                                ),
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {t('import_note')}
                        </p>

                        <div className="overflow-x-auto rounded-xl border">
                            <table className="w-full min-w-[760px] text-sm">
                                <thead>
                                    <tr className="border-b text-left text-xs text-muted-foreground">
                                        <th className="px-3 py-2 font-medium">
                                            {t('import_line')}
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            {t('account_status')}
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            {t('date')}
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            {t('description')}
                                        </th>
                                        <th className="px-3 py-2 text-right font-medium">
                                            {t('amount')}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r) => {
                                        const S = STATUS[r.status];
                                        return (
                                            <tr
                                                key={r.line}
                                                className="border-b align-top last:border-0"
                                            >
                                                <td className="px-3 py-2 text-muted-foreground tabular-nums">
                                                    {r.line}
                                                </td>
                                                <td className="px-3 py-2">
                                                    <Badge
                                                        variant="outline"
                                                        className={S.cls}
                                                    >
                                                        <S.icon className="size-3" />
                                                        {t(S.key)}
                                                    </Badge>
                                                </td>
                                                <td className="px-3 py-2 tabular-nums">
                                                    {r.date
                                                        ? formatDate(
                                                              r.date,
                                                              locale,
                                                          )
                                                        : r.raw.date}
                                                </td>
                                                <td className="px-3 py-2">
                                                    <div>
                                                        {r.raw.description ||
                                                            r.raw.category ||
                                                            '—'}
                                                    </div>
                                                    {[
                                                        ...r.errors,
                                                        ...r.warnings,
                                                    ].map((m) => (
                                                        <div
                                                            key={m}
                                                            className={cn(
                                                                'text-xs',
                                                                r.errors.includes(
                                                                    m,
                                                                )
                                                                    ? 'text-destructive'
                                                                    : 'text-warning',
                                                            )}
                                                        >
                                                            {m}
                                                        </div>
                                                    ))}
                                                </td>
                                                <td
                                                    className={cn(
                                                        'px-3 py-2 text-right font-medium tabular-nums',
                                                        r.kind === 'income' &&
                                                            'text-positive',
                                                    )}
                                                >
                                                    {r.amount_minor !== null
                                                        ? `${r.kind === 'income' ? '+' : '−'}${money(r.amount_minor)}`
                                                        : r.raw.amount}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>

                        <section className="flex flex-wrap items-center gap-3 rounded-xl border p-4">
                            {counts.duplicate > 0 && (
                                <label className="flex items-center gap-2 text-sm">
                                    <input
                                        type="checkbox"
                                        checked={withDuplicates}
                                        onChange={(e) =>
                                            setWithDuplicates(e.target.checked)
                                        }
                                    />
                                    {t('import_include_duplicates')}
                                </label>
                            )}
                            <div className="ml-auto flex gap-2">
                                <Button variant="outline" asChild>
                                    <Link href={create.url(ws)}>
                                        {t('import_again')}
                                    </Link>
                                </Button>
                                <Button
                                    disabled={total === 0 || processing}
                                    data-test="confirm-import"
                                    onClick={() =>
                                        router.post(
                                            store.url({ ...ws, token }),
                                            {
                                                include_duplicates:
                                                    withDuplicates,
                                            },
                                            {
                                                onStart: () =>
                                                    setProcessing(true),
                                                onFinish: () =>
                                                    setProcessing(false),
                                            },
                                        )
                                    }
                                >
                                    {t('import_confirm')} {total}{' '}
                                    {t('import_rows')}
                                </Button>
                            </div>
                            {total === 0 && (
                                <p className="w-full text-sm text-muted-foreground">
                                    {t('import_nothing')}
                                </p>
                            )}
                        </section>
                    </>
                )}
            </div>
        </>
    );
}
