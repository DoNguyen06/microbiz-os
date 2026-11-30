import { usePage } from '@inertiajs/react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useMoney } from '@/components/ledger/use-money';
import { Badge } from '@/components/ui/badge';
import { useT } from '@/lib/i18n';
import { formatDate } from '@/lib/money';
import { cn } from '@/lib/utils';
import type { LedgerTransaction } from '@/types/ledger';

export function StatusBadge({ tx }: { tx: LedgerTransaction }) {
    const t = useT();
    const today = usePage().props.workspace?.today ?? '';
    if (tx.voided_at) return <Badge variant="secondary">{t('voided')}</Badge>;
    if (tx.outstanding_minor <= 0) return null;
    const overdue = !!tx.due_date && tx.due_date < today;
    const label =
        tx.payment_status === 'partial'
            ? t('partial')
            : tx.kind === 'income'
              ? t('not_received')
              : t('not_paid');
    return (
        <Badge
            variant="outline"
            className={cn(
                overdue
                    ? 'border-destructive/40 text-destructive'
                    : 'border-warning/40 text-warning',
            )}
        >
            {overdue ? `${t('overdue')} · ${label}` : label}
        </Badge>
    );
}

export function TxRow({
    tx,
    onClick,
}: {
    tx: LedgerTransaction;
    onClick: () => void;
}) {
    const { money, locale } = useMoney();
    const isIn = tx.kind === 'income';
    const meta = [
        formatDate(tx.date, locale, { day: '2-digit', month: '2-digit' }),
        tx.category,
        tx.contact,
        tx.project,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left hover:bg-muted/60',
                tx.voided_at && 'opacity-55',
            )}
        >
            <span
                className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-full',
                    isIn
                        ? 'bg-income/12 text-income'
                        : 'bg-expense/12 text-expense',
                )}
            >
                {isIn ? (
                    <ArrowDownLeft className="size-4" />
                ) : (
                    <ArrowUpRight className="size-4" />
                )}
            </span>
            <span className="min-w-0 flex-1">
                <span
                    className={cn(
                        'block truncate text-sm font-medium',
                        tx.voided_at && 'line-through',
                    )}
                >
                    {tx.description || tx.category}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                    {meta}
                </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
                <span
                    className={cn(
                        'text-sm font-semibold tabular-nums',
                        isIn && 'text-positive',
                    )}
                >
                    {isIn ? '+' : '−'}
                    {money(tx.amount_minor)}
                </span>
                <StatusBadge tx={tx} />
            </span>
        </button>
    );
}
