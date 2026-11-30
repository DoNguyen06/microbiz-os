import { useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import InputError from '@/components/input-error';
import { selectClass } from '@/components/ledger/segmented';
import { StatusBadge } from '@/components/ledger/tx-row';
import { useMoney } from '@/components/ledger/use-money';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { useT } from '@/lib/i18n';
import { formatDate } from '@/lib/money';
import { cn } from '@/lib/utils';
import { voidMethod } from '@/routes/workspace/transactions';
import { store as storePayment } from '@/routes/workspace/transactions/payments';
import type { LedgerOptions, LedgerTransaction } from '@/types/ledger';

export function TxDetail({
    tx,
    options,
    onClose,
}: {
    tx: LedgerTransaction | null;
    options: LedgerOptions;
    onClose: () => void;
}) {
    const t = useT();
    const { money, plain, locale } = useMoney();
    const workspace = usePage().props.workspace!;
    const [mode, setMode] = useState<'view' | 'pay' | 'void'>('view');

    const pay = useForm({
        amount: '',
        account_id: options.accounts[0]?.id ?? '',
        paid_on: workspace.today,
    });
    const voidForm = useForm({ reason: '' });

    useEffect(() => {
        setMode('view');
        pay.clearErrors();
        voidForm.reset();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tx?.id]);

    if (!tx) return null;

    const args = { workspace: workspace.slug, transaction: tx.id };
    const canWrite = workspace.canWrite && !tx.voided_at;
    const full = (d: string) => formatDate(d, locale);

    const row = (k: string, v: ReactNode) => (
        <div className="flex justify-between gap-4 border-b py-2.5 text-sm last:border-0">
            <span className="text-muted-foreground">{k}</span>
            <span className="text-right">{v}</span>
        </div>
    );

    return (
        <Sheet open onOpenChange={(o) => !o && onClose()}>
            <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
                <SheetHeader className="border-b">
                    <SheetTitle>{t('details')}</SheetTitle>
                    <SheetDescription className="sr-only">
                        {tx.description}
                    </SheetDescription>
                </SheetHeader>

                <div className="flex-1 overflow-y-auto p-4">
                    <div className="mb-4 text-center">
                        <div className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            {tx.kind === 'income'
                                ? t('income_long')
                                : t('expense_long')}
                        </div>
                        <div
                            className={cn(
                                'mt-1 text-3xl font-semibold tabular-nums',
                                tx.kind === 'income' && 'text-positive',
                                tx.voided_at && 'line-through opacity-60',
                            )}
                        >
                            {money(tx.amount_minor)}
                        </div>
                        <div className="mt-2 flex justify-center">
                            <StatusBadge tx={tx} />
                        </div>
                    </div>

                    {mode === 'view' && (
                        <>
                            {row(t('description'), tx.description || '—')}
                            {row(t('category'), tx.category)}
                            {row(t('date'), full(tx.date))}
                            {tx.due_date &&
                                tx.outstanding_minor > 0 &&
                                row(t('due_date'), full(tx.due_date))}
                            {tx.contact && row(t('client'), tx.contact)}
                            {tx.project && row(t('project'), tx.project)}
                            {row(
                                t('paid_so_far'),
                                <span className="tabular-nums">
                                    {money(tx.paid_minor)}
                                </span>,
                            )}
                            {row(
                                t('remaining'),
                                <span className="font-semibold tabular-nums">
                                    {money(tx.outstanding_minor)}
                                </span>,
                            )}
                            {tx.voided_at &&
                                row(t('void_reason'), tx.void_reason)}

                            {tx.payments.length > 0 && (
                                <div className="mt-5">
                                    <h3 className="mb-1 text-xs font-medium text-muted-foreground uppercase">
                                        {t('payment_history')}
                                    </h3>
                                    {tx.payments.map((p) => (
                                        <div
                                            key={p.id}
                                            className="flex justify-between py-1.5 text-sm"
                                        >
                                            <span className="text-muted-foreground">
                                                {full(p.date)} · {p.account}
                                            </span>
                                            <span className="tabular-nums">
                                                {money(p.amount_minor)}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </>
                    )}

                    {mode === 'pay' && (
                        <form
                            id="pay-form"
                            className="space-y-4"
                            onSubmit={(e) => {
                                e.preventDefault();
                                pay.post(storePayment.url(args), {
                                    preserveScroll: true,
                                    onSuccess: () => setMode('view'),
                                });
                            }}
                        >
                            <div className="grid gap-1.5">
                                <Label htmlFor="pay-amount">
                                    {t('amount')} ({t('remaining')}:{' '}
                                    {money(tx.outstanding_minor)})
                                </Label>
                                <Input
                                    id="pay-amount"
                                    autoFocus
                                    inputMode="decimal"
                                    className="text-lg font-semibold tabular-nums"
                                    value={pay.data.amount}
                                    onChange={(e) =>
                                        pay.setData('amount', e.target.value)
                                    }
                                />
                                <InputError message={pay.errors.amount} />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="paid_on">
                                        {t('paid_on')}
                                    </Label>
                                    <Input
                                        id="paid_on"
                                        type="date"
                                        value={pay.data.paid_on}
                                        onChange={(e) =>
                                            pay.setData(
                                                'paid_on',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    <InputError message={pay.errors.paid_on} />
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="pay-account">
                                        {t('account')}
                                    </Label>
                                    <select
                                        id="pay-account"
                                        className={selectClass}
                                        value={pay.data.account_id}
                                        onChange={(e) =>
                                            pay.setData(
                                                'account_id',
                                                e.target.value,
                                            )
                                        }
                                    >
                                        {options.accounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.name}
                                            </option>
                                        ))}
                                    </select>
                                    <InputError
                                        message={pay.errors.account_id}
                                    />
                                </div>
                            </div>
                        </form>
                    )}

                    {mode === 'void' && (
                        <form
                            id="void-form"
                            className="space-y-3"
                            onSubmit={(e) => {
                                e.preventDefault();
                                voidForm.post(voidMethod.url(args), {
                                    preserveScroll: true,
                                    onSuccess: onClose,
                                });
                            }}
                        >
                            <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                                {t('void_confirm')}
                            </p>
                            <div className="grid gap-1.5">
                                <Label htmlFor="reason">
                                    {t('void_reason')}
                                </Label>
                                <Input
                                    id="reason"
                                    autoFocus
                                    placeholder={t('void_reason_ph')}
                                    value={voidForm.data.reason}
                                    onChange={(e) =>
                                        voidForm.setData(
                                            'reason',
                                            e.target.value,
                                        )
                                    }
                                />
                                <InputError message={voidForm.errors.reason} />
                            </div>
                        </form>
                    )}
                </div>

                {canWrite && (
                    <SheetFooter className="flex-row gap-2 border-t">
                        {mode === 'view' ? (
                            <>
                                <Button
                                    variant="outline"
                                    className="flex-1 text-destructive"
                                    onClick={() => setMode('void')}
                                >
                                    {t('void_tx')}
                                </Button>
                                {tx.outstanding_minor > 0 && (
                                    <Button
                                        className="flex-[2]"
                                        onClick={() => {
                                            pay.setData(
                                                'amount',
                                                plain(tx.outstanding_minor),
                                            );
                                            setMode('pay');
                                        }}
                                    >
                                        {t('record_payment')}
                                    </Button>
                                )}
                            </>
                        ) : (
                            <>
                                <Button
                                    variant="outline"
                                    className="flex-1"
                                    onClick={() => setMode('view')}
                                >
                                    {t('cancel')}
                                </Button>
                                <Button
                                    type="submit"
                                    form={
                                        mode === 'pay'
                                            ? 'pay-form'
                                            : 'void-form'
                                    }
                                    variant={
                                        mode === 'void'
                                            ? 'destructive'
                                            : 'default'
                                    }
                                    className="flex-[2]"
                                    disabled={
                                        pay.processing || voidForm.processing
                                    }
                                >
                                    {(pay.processing ||
                                        voidForm.processing) && <Spinner />}
                                    {mode === 'pay' ? t('save') : t('void_tx')}
                                </Button>
                            </>
                        )}
                    </SheetFooter>
                )}
            </SheetContent>
        </Sheet>
    );
}
