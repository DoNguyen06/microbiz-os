import { useForm, usePage } from '@inertiajs/react';
import { Info } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Segmented, selectClass } from '@/components/ledger/segmented';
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
import { addDays } from '@/lib/money';
import { cn } from '@/lib/utils';
import { store as storeOwner } from '@/routes/workspace/owner-movements';
import { store as storeTransaction } from '@/routes/workspace/transactions';
import { store as storeTransfer } from '@/routes/workspace/transfers';
import type { LedgerOptions } from '@/types/ledger';

type Mode = 'income' | 'expense' | 'transfer' | 'owner';

export function QuickAdd({
    open,
    onOpenChange,
    options,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    options: LedgerOptions;
}) {
    const t = useT();
    const { money, parse, currency } = useMoney();
    const workspace = usePage().props.workspace!;
    const today = workspace.today;
    const amountRef = useRef<HTMLInputElement>(null);
    const [mode, setMode] = useState<Mode>('income');

    const form = useForm({
        amount: '',
        date: today,
        category_id: '',
        description: '',
        settled: true,
        account_id: options.accounts[0]?.id ?? '',
        to_account_id: options.accounts[1]?.id ?? '',
        due_date: addDays(today, 14),
        contact_id: '',
        project_id: '',
        direction: 'out' as 'in' | 'out',
    });
    const { data, setData, errors, processing } = form;

    const isTx = mode === 'income' || mode === 'expense';
    const categories = useMemo(
        () => options.categories.filter((c) => c.kind === mode),
        [options.categories, mode],
    );

    useEffect(() => {
        if (!open) return;
        form.clearErrors();
        // Fresh form each time, with today's date and the first category of the current mode.
        setData((d) => ({
            ...d,
            amount: '',
            description: '',
            settled: true,
            contact_id: '',
            project_id: '',
            date: today,
            due_date: addDays(today, 14),
            category_id: categories[0]?.id ?? '',
        }));
        setTimeout(() => amountRef.current?.focus(), 50);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    useEffect(() => {
        if (isTx) setData('category_id', categories[0]?.id ?? '');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mode]);

    const preview = parse(data.amount);
    const chips =
        workspace.profile === 'small_business'
            ? ['50k', '200k', '500k', '1tr', '5tr']
            : ['500k', '1tr', '5tr', '10tr', '20tr'];

    const submit = (e?: FormEvent) => {
        e?.preventDefault();
        const ws = { workspace: workspace.slug };
        const done = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (isTx) {
            form.transform((d) => ({
                kind: mode,
                amount: d.amount,
                date: d.date,
                category_id: d.category_id,
                description: d.description,
                settled: d.settled,
                account_id: d.settled ? d.account_id : null,
                due_date: d.settled ? null : d.due_date,
                contact_id: d.contact_id || null,
                project_id: d.project_id || null,
            }));
            form.post(storeTransaction.url(ws), done);
        } else if (mode === 'transfer') {
            form.transform((d) => ({
                amount: d.amount,
                date: d.date,
                account_id: d.account_id,
                to_account_id: d.to_account_id,
                description: d.description,
            }));
            form.post(storeTransfer.url(ws), done);
        } else {
            form.transform((d) => ({
                amount: d.amount,
                date: d.date,
                account_id: d.account_id,
                direction: d.direction,
                description: d.description,
            }));
            form.post(storeOwner.url(ws), done);
        }
    };

    const accountSelect = (field: 'account_id' | 'to_account_id') => (
        <select
            id={field}
            className={selectClass}
            value={data[field]}
            onChange={(e) => setData(field, e.target.value)}
        >
            {options.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                    {a.name}
                </option>
            ))}
        </select>
    );

    return (
        <Sheet open={open} onOpenChange={onOpenChange}>
            <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
                <SheetHeader className="border-b">
                    <SheetTitle>{t('add')}</SheetTitle>
                    <SheetDescription className="sr-only">
                        {t('amount_help')}
                    </SheetDescription>
                </SheetHeader>

                <form
                    id="quick-add"
                    onSubmit={submit}
                    className="flex-1 space-y-4 overflow-y-auto p-4"
                >
                    <Segmented
                        className="w-full"
                        value={mode}
                        onChange={(m) => {
                            setMode(m);
                            form.clearErrors();
                        }}
                        options={[
                            { value: 'income', label: t('income') },
                            { value: 'expense', label: t('expense') },
                            { value: 'transfer', label: t('transfer') },
                            { value: 'owner', label: t('owner') },
                        ]}
                    />

                    <div className="grid gap-1.5">
                        <Label htmlFor="amount">{t('amount')}</Label>
                        <div className="relative">
                            <Input
                                id="amount"
                                ref={amountRef}
                                inputMode="decimal"
                                autoComplete="off"
                                placeholder="0"
                                value={data.amount}
                                onChange={(e) =>
                                    setData('amount', e.target.value)
                                }
                                className={cn(
                                    'h-12 pr-10 text-xl font-semibold tabular-nums',
                                    mode === 'income' && 'text-positive',
                                )}
                            />
                            <span className="absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
                                {currency === 'VND' ? '₫' : '$'}
                            </span>
                        </div>
                        {errors.amount ? (
                            <InputError message={errors.amount} />
                        ) : preview !== null &&
                          !/^[\d.,\s]+$/.test(data.amount) ? (
                            <p className="text-xs font-medium text-primary">
                                = {money(preview)}
                            </p>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                {t('amount_help')}
                            </p>
                        )}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {chips.map((c) => (
                                <button
                                    type="button"
                                    key={c}
                                    onClick={() => setData('amount', c)}
                                    className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-muted"
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                    </div>

                    {isTx && (
                        <div className="grid gap-1.5">
                            <Label>{t('category')}</Label>
                            <div className="flex flex-wrap gap-1.5">
                                {categories.map((c) => (
                                    <button
                                        type="button"
                                        key={c.id}
                                        onClick={() =>
                                            setData('category_id', c.id)
                                        }
                                        aria-pressed={data.category_id === c.id}
                                        className={cn(
                                            'rounded-full border px-3 py-1 text-sm transition-colors',
                                            data.category_id === c.id
                                                ? 'border-primary bg-primary text-primary-foreground'
                                                : 'text-muted-foreground hover:bg-muted',
                                        )}
                                    >
                                        {c.name}
                                    </button>
                                ))}
                            </div>
                            <InputError message={errors.category_id} />
                        </div>
                    )}

                    {mode === 'owner' && (
                        <Segmented
                            className="w-full"
                            value={data.direction}
                            onChange={(v) => setData('direction', v)}
                            options={[
                                { value: 'out', label: t('owner_out') },
                                { value: 'in', label: t('owner_in') },
                            ]}
                        />
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="date">
                                {isTx ? t('date') : t('paid_on')}
                            </Label>
                            <Input
                                id="date"
                                type="date"
                                value={data.date}
                                onChange={(e) =>
                                    setData('date', e.target.value)
                                }
                            />
                            <InputError message={errors.date} />
                        </div>
                        {isTx ? (
                            <div className="grid gap-1.5">
                                <Label>{t('status')}</Label>
                                <Segmented
                                    className="w-full"
                                    value={data.settled ? 'y' : 'n'}
                                    onChange={(v) =>
                                        setData('settled', v === 'y')
                                    }
                                    options={[
                                        {
                                            value: 'y',
                                            label:
                                                mode === 'income'
                                                    ? t('received')
                                                    : t('paid'),
                                        },
                                        {
                                            value: 'n',
                                            label:
                                                mode === 'income'
                                                    ? t('not_received')
                                                    : t('not_paid'),
                                        },
                                    ]}
                                />
                            </div>
                        ) : (
                            <div className="grid gap-1.5">
                                <Label htmlFor="account_id">
                                    {mode === 'transfer'
                                        ? t('from_account')
                                        : t('account')}
                                </Label>
                                {accountSelect('account_id')}
                                <InputError message={errors.account_id} />
                            </div>
                        )}
                    </div>

                    {isTx && data.settled && (
                        <div className="grid gap-1.5">
                            <Label htmlFor="account_id">{t('account')}</Label>
                            {accountSelect('account_id')}
                            <InputError message={errors.account_id} />
                        </div>
                    )}
                    {isTx && !data.settled && (
                        <div className="grid gap-1.5">
                            <Label htmlFor="due_date">{t('due_date')}</Label>
                            <Input
                                id="due_date"
                                type="date"
                                value={data.due_date}
                                onChange={(e) =>
                                    setData('due_date', e.target.value)
                                }
                            />
                            <InputError message={errors.due_date} />
                        </div>
                    )}
                    {mode === 'transfer' && (
                        <div className="grid gap-1.5">
                            <Label htmlFor="to_account_id">
                                {t('to_account')}
                            </Label>
                            {accountSelect('to_account_id')}
                            <InputError message={errors.to_account_id} />
                        </div>
                    )}

                    <div className="grid gap-1.5">
                        <Label htmlFor="description">{t('description')}</Label>
                        <Input
                            id="description"
                            maxLength={255}
                            placeholder={t('description_ph')}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                    </div>

                    {isTx &&
                        (options.contacts.length > 0 ||
                            options.projects.length > 0) && (
                            <div className="grid grid-cols-2 gap-3">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="contact_id">
                                        {t('client')}
                                    </Label>
                                    <select
                                        id="contact_id"
                                        className={selectClass}
                                        value={data.contact_id}
                                        onChange={(e) =>
                                            setData(
                                                'contact_id',
                                                e.target.value,
                                            )
                                        }
                                    >
                                        <option value="">{t('none')}</option>
                                        {options.contacts.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="grid gap-1.5">
                                    <Label htmlFor="project_id">
                                        {t('project')}
                                    </Label>
                                    <select
                                        id="project_id"
                                        className={selectClass}
                                        value={data.project_id}
                                        onChange={(e) => {
                                            const p = options.projects.find(
                                                (x) => x.id === e.target.value,
                                            );
                                            setData((d) => ({
                                                ...d,
                                                project_id: e.target.value,
                                                contact_id:
                                                    d.contact_id ||
                                                    p?.contact_id ||
                                                    '',
                                            }));
                                        }}
                                    >
                                        <option value="">{t('none')}</option>
                                        {options.projects.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}

                    {(mode === 'owner' ||
                        mode === 'transfer' ||
                        (isTx && !data.settled)) && (
                        <p className="flex gap-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                            <Info className="mt-px size-4 shrink-0" />
                            {mode === 'owner'
                                ? t('owner_note')
                                : mode === 'transfer'
                                  ? t('transfer_note')
                                  : t('pending_note')}
                        </p>
                    )}
                </form>

                <SheetFooter className="flex-row gap-2 border-t">
                    <Button
                        type="button"
                        variant="outline"
                        className="flex-1"
                        onClick={() => onOpenChange(false)}
                    >
                        {t('cancel')}
                    </Button>
                    <Button
                        type="submit"
                        form="quick-add"
                        className="flex-[2]"
                        disabled={processing}
                        data-test="quick-add-submit"
                    >
                        {processing && <Spinner />}
                        {t('save')}
                        {preview !== null && ` · ${money(preview)}`}
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
