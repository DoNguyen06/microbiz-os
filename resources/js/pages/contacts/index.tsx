import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Segmented, selectClass } from '@/components/ledger/segmented';
import { useMoney } from '@/components/ledger/use-money';
import { Badge } from '@/components/ui/badge';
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
import { useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { index, store, update } from '@/routes/workspace/contacts';

type Contact = {
    id: string;
    kind: 'client' | 'supplier' | 'both';
    name: string;
    email: string | null;
    phone: string | null;
    notes: string | null;
    archived: boolean;
    billed_minor: number;
    spent_minor: number;
    transactions: number;
    owed_to_us_minor: number;
    we_owe_minor: number;
    overdue_minor: number;
};

type Props = {
    contacts: Contact[];
    filters: {
        q: string;
        kind: 'all' | 'client' | 'supplier';
        archived: boolean;
    };
};

export default function ContactsIndex({ contacts, filters }: Props) {
    const t = useT();
    const { money } = useMoney();
    const workspace = usePage().props.workspace!;
    const ws = { workspace: workspace.slug };
    const [q, setQ] = useState(filters.q);
    const [editing, setEditing] = useState<Contact | 'new' | null>(null);

    const visit = (patch: Partial<Props['filters']>) => {
        const next = { ...filters, ...patch };
        router.get(
            index.url(ws),
            {
                q: next.q || undefined,
                kind: next.kind === 'all' ? undefined : next.kind,
                archived: next.archived ? 1 : undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useEffect(() => {
        if (q === filters.q) return;
        const id = setTimeout(() => visit({ q }), 300);
        return () => clearTimeout(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [q]);

    return (
        <>
            <Head title={t('nav_contacts')} />
            <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        {t('contacts_title')}
                    </h1>
                    {workspace.canWrite && (
                        <Button
                            onClick={() => setEditing('new')}
                            data-test="new-contact"
                        >
                            <Plus />
                            {t('new_contact')}
                        </Button>
                    )}
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Segmented
                        label="Kind"
                        value={filters.kind}
                        onChange={(kind) => visit({ kind })}
                        options={[
                            { value: 'all', label: t('all') },
                            { value: 'client', label: t('kind_client') },
                            { value: 'supplier', label: t('kind_supplier') },
                        ]}
                    />
                    <div className="relative flex-1">
                        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            className="pl-9"
                            placeholder={t('search_admin')}
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                        />
                    </div>
                    <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                        <input
                            type="checkbox"
                            checked={filters.archived}
                            onChange={(e) =>
                                visit({ archived: e.target.checked })
                            }
                        />
                        {t('show_archived')}
                    </label>
                </div>

                {contacts.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                        {t('no_contacts')}
                    </p>
                ) : (
                    <div className="overflow-x-auto rounded-xl border">
                        <table className="w-full min-w-[720px] text-sm">
                            <thead>
                                <tr className="border-b text-left text-xs text-muted-foreground">
                                    <th className="px-4 py-3 font-medium">
                                        {t('name')}
                                    </th>
                                    <th className="px-4 py-3 text-right font-medium">
                                        {t('billed')}
                                    </th>
                                    <th className="px-4 py-3 text-right font-medium">
                                        {t('owed_to_you')}
                                    </th>
                                    <th className="px-4 py-3 text-right font-medium">
                                        {t('you_owe')}
                                    </th>
                                    <th className="w-12 px-4 py-3" />
                                </tr>
                            </thead>
                            <tbody className="tabular-nums">
                                {contacts.map((c) => (
                                    <tr
                                        key={c.id}
                                        className={cn(
                                            'border-b last:border-0',
                                            c.archived && 'opacity-60',
                                        )}
                                    >
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap items-center gap-2 font-medium">
                                                {c.name}
                                                <Badge variant="outline">
                                                    {t(
                                                        `kind_${c.kind}` as MsgKey,
                                                    )}
                                                </Badge>
                                                {c.archived && (
                                                    <Badge variant="secondary">
                                                        {t('archived')}
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="text-xs text-muted-foreground">
                                                {[c.email, c.phone]
                                                    .filter(Boolean)
                                                    .join(' · ') || '—'}{' '}
                                                · {c.transactions}{' '}
                                                {t('tx_count')}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {c.billed_minor
                                                ? money(c.billed_minor)
                                                : '—'}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {c.owed_to_us_minor > 0 ? (
                                                <span className="font-semibold text-warning">
                                                    {money(c.owed_to_us_minor)}
                                                </span>
                                            ) : (
                                                '—'
                                            )}
                                            {c.overdue_minor > 0 && (
                                                <div>
                                                    <Badge
                                                        variant="outline"
                                                        className="border-destructive/40 text-destructive"
                                                    >
                                                        {t('overdue')}{' '}
                                                        {money(c.overdue_minor)}
                                                    </Badge>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            {c.we_owe_minor > 0
                                                ? money(c.we_owe_minor)
                                                : '—'}
                                        </td>
                                        <td className="px-2 py-3 text-right">
                                            {workspace.canWrite && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={t('edit')}
                                                    onClick={() =>
                                                        setEditing(c)
                                                    }
                                                >
                                                    <Pencil className="size-4" />
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <ContactForm contact={editing} onClose={() => setEditing(null)} />
        </>
    );
}

function ContactForm({
    contact,
    onClose,
}: {
    contact: Contact | 'new' | null;
    onClose: () => void;
}) {
    const t = useT();
    const workspace = usePage().props.workspace!;
    const existing = contact && contact !== 'new' ? contact : null;
    const form = useForm({
        kind: 'client',
        name: '',
        email: '',
        phone: '',
        notes: '',
        archived: false,
    });

    useEffect(() => {
        if (!contact) return;
        form.clearErrors();
        form.setData({
            kind: existing?.kind ?? 'client',
            name: existing?.name ?? '',
            email: existing?.email ?? '',
            phone: existing?.phone ?? '',
            notes: existing?.notes ?? '',
            archived: existing?.archived ?? false,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [contact]);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onClose };
        if (existing)
            form.put(
                update.url({ workspace: workspace.slug, contact: existing.id }),
                opts,
            );
        else form.post(store.url({ workspace: workspace.slug }), opts);
    };

    return (
        <Sheet open={contact !== null} onOpenChange={(o) => !o && onClose()}>
            <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
                <SheetHeader className="border-b">
                    <SheetTitle>
                        {existing ? t('edit_contact') : t('new_contact')}
                    </SheetTitle>
                    <SheetDescription className="sr-only">
                        {t('contacts_title')}
                    </SheetDescription>
                </SheetHeader>
                <form
                    id="contact-form"
                    onSubmit={submit}
                    className="flex-1 space-y-4 overflow-y-auto p-4"
                >
                    <Segmented
                        className="w-full"
                        label="Kind"
                        value={form.data.kind as Contact['kind']}
                        onChange={(kind) => form.setData('kind', kind)}
                        options={[
                            { value: 'client', label: t('kind_client') },
                            { value: 'supplier', label: t('kind_supplier') },
                            { value: 'both', label: t('kind_both') },
                        ]}
                    />
                    <div className="grid gap-1.5">
                        <Label htmlFor="c-name">{t('name')}</Label>
                        <Input
                            id="c-name"
                            required
                            maxLength={120}
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            autoFocus
                        />
                        <InputError message={form.errors.name} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="c-email">{t('email')}</Label>
                            <Input
                                id="c-email"
                                type="email"
                                value={form.data.email}
                                onChange={(e) =>
                                    form.setData('email', e.target.value)
                                }
                            />
                            <InputError message={form.errors.email} />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="c-phone">{t('phone')}</Label>
                            <Input
                                id="c-phone"
                                value={form.data.phone}
                                onChange={(e) =>
                                    form.setData('phone', e.target.value)
                                }
                            />
                            <InputError message={form.errors.phone} />
                        </div>
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="c-notes">{t('notes')}</Label>
                        <textarea
                            id="c-notes"
                            rows={3}
                            className={cn(selectClass, 'h-auto py-2')}
                            value={form.data.notes}
                            onChange={(e) =>
                                form.setData('notes', e.target.value)
                            }
                        />
                    </div>
                    {existing && (
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={form.data.archived}
                                onChange={(e) =>
                                    form.setData('archived', e.target.checked)
                                }
                            />
                            {t('archive')}
                        </label>
                    )}
                </form>
                <SheetFooter className="flex-row gap-2 border-t">
                    <Button
                        variant="outline"
                        className="flex-1"
                        onClick={onClose}
                    >
                        {t('cancel')}
                    </Button>
                    <Button
                        type="submit"
                        form="contact-form"
                        className="flex-[2]"
                        disabled={form.processing}
                    >
                        {t('save')}
                    </Button>
                </SheetFooter>
            </SheetContent>
        </Sheet>
    );
}
