import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus } from 'lucide-react';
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
import { index, store, update } from '@/routes/workspace/projects';

type Status = 'planned' | 'active' | 'completed' | 'cancelled';

type Project = {
    id: string;
    name: string;
    status: Status;
    contact_id: string | null;
    client: string | null;
    budget_minor: number | null;
    starts_on: string | null;
    ends_on: string | null;
    revenue?: number;
    expenses?: number;
    estimated_profit?: number;
    received?: number;
    outstanding?: number;
    margin_bps?: number | null;
};

type Props = {
    projects: Project[];
    clients: { id: string; name: string }[];
    filters: { status: Status | 'all' };
};

const STATUS_TONE: Record<Status, string> = {
    active: 'border-income/40 text-income',
    planned: '',
    completed: 'border-positive/40 text-positive',
    cancelled: 'text-muted-foreground',
};

export default function ProjectsIndex({ projects, clients, filters }: Props) {
    const t = useT();
    const { money } = useMoney();
    const workspace = usePage().props.workspace!;
    const [editing, setEditing] = useState<Project | 'new' | null>(null);

    return (
        <>
            <Head title={t('nav_projects')} />
            <div className="mx-auto w-full max-w-6xl space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        {t('projects_title')}
                    </h1>
                    {workspace.canWrite && (
                        <Button
                            onClick={() => setEditing('new')}
                            data-test="new-project"
                        >
                            <Plus />
                            {t('new_project')}
                        </Button>
                    )}
                </div>

                <Segmented
                    label="Status"
                    value={filters.status}
                    onChange={(status) =>
                        router.get(
                            index.url({ workspace: workspace.slug }),
                            { status: status === 'all' ? undefined : status },
                            { preserveScroll: true, replace: true },
                        )
                    }
                    options={[
                        { value: 'all', label: t('all') },
                        { value: 'active', label: t('st_active') },
                        { value: 'planned', label: t('st_planned') },
                        { value: 'completed', label: t('st_completed') },
                    ]}
                />

                {projects.length === 0 ? (
                    <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                        {t('no_projects')}
                    </p>
                ) : (
                    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {projects.map((p) => {
                            const revenue = p.revenue ?? 0;
                            const received = p.received ?? 0;
                            const profit = p.estimated_profit ?? 0;
                            const collectedPct = revenue
                                ? Math.round((received * 100) / revenue)
                                : 0;
                            const budgetPct = p.budget_minor
                                ? Math.min(
                                      999,
                                      Math.round(
                                          (revenue * 100) / p.budget_minor,
                                      ),
                                  )
                                : null;
                            return (
                                <section
                                    key={p.id}
                                    className="flex flex-col rounded-xl border p-4"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <h2 className="truncate font-semibold">
                                                {p.name}
                                            </h2>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {p.client ?? '—'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Badge
                                                variant="outline"
                                                className={
                                                    STATUS_TONE[p.status]
                                                }
                                            >
                                                {t(`st_${p.status}` as MsgKey)}
                                            </Badge>
                                            {workspace.canWrite && (
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    aria-label={t('edit')}
                                                    onClick={() =>
                                                        setEditing(p)
                                                    }
                                                >
                                                    <Pencil className="size-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="mt-4 grid grid-cols-3 gap-2 text-center tabular-nums">
                                        {(
                                            [
                                                ['kpi_revenue', revenue, ''],
                                                [
                                                    'kpi_expenses',
                                                    p.expenses ?? 0,
                                                    '',
                                                ],
                                                [
                                                    'kpi_profit',
                                                    profit,
                                                    profit >= 0
                                                        ? 'text-positive'
                                                        : 'text-destructive',
                                                ],
                                            ] as [MsgKey, number, string][]
                                        ).map(([k, v, cls]) => (
                                            <div key={k}>
                                                <div className="text-[11px] text-muted-foreground">
                                                    {t(k)}
                                                </div>
                                                <div
                                                    className={cn(
                                                        'text-sm font-semibold',
                                                        cls,
                                                    )}
                                                >
                                                    {money(v)}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="mt-4 space-y-1.5 text-xs">
                                        <div className="flex justify-between text-muted-foreground">
                                            <span>
                                                {t('collected')}{' '}
                                                <b className="text-foreground tabular-nums">
                                                    {money(received)}
                                                </b>
                                            </span>
                                            {p.margin_bps != null && (
                                                <span>
                                                    {t('margin')}{' '}
                                                    <b className="text-foreground">
                                                        {Math.round(
                                                            p.margin_bps / 100,
                                                        )}
                                                        %
                                                    </b>
                                                </span>
                                            )}
                                        </div>
                                        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-primary"
                                                style={{
                                                    width: `${collectedPct}%`,
                                                }}
                                            />
                                        </div>
                                        {(p.outstanding ?? 0) > 0 && (
                                            <div className="text-warning tabular-nums">
                                                {t('remaining')}:{' '}
                                                {money(p.outstanding ?? 0)}
                                            </div>
                                        )}
                                        {budgetPct !== null && (
                                            <div className="text-muted-foreground tabular-nums">
                                                {money(revenue)} /{' '}
                                                {money(p.budget_minor ?? 0)}{' '}
                                                {t('of_budget')} ({budgetPct}%)
                                            </div>
                                        )}
                                    </div>
                                </section>
                            );
                        })}
                    </div>
                )}
            </div>

            <ProjectForm
                project={editing}
                clients={clients}
                onClose={() => setEditing(null)}
            />
        </>
    );
}

function ProjectForm({
    project,
    clients,
    onClose,
}: {
    project: Project | 'new' | null;
    clients: Props['clients'];
    onClose: () => void;
}) {
    const t = useT();
    const { plain } = useMoney();
    const workspace = usePage().props.workspace!;
    const existing = project && project !== 'new' ? project : null;
    const form = useForm({
        name: '',
        contact_id: '',
        status: 'active' as Status,
        budget: '',
        starts_on: '',
        ends_on: '',
    });

    useEffect(() => {
        if (!project) return;
        form.clearErrors();
        form.setData({
            name: existing?.name ?? '',
            contact_id: existing?.contact_id ?? '',
            status: existing?.status ?? 'active',
            budget: existing?.budget_minor ? plain(existing.budget_minor) : '',
            starts_on: existing?.starts_on ?? '',
            ends_on: existing?.ends_on ?? '',
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [project]);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        const opts = { preserveScroll: true, onSuccess: onClose };
        if (existing)
            form.put(
                update.url({ workspace: workspace.slug, project: existing.id }),
                opts,
            );
        else form.post(store.url({ workspace: workspace.slug }), opts);
    };

    return (
        <Sheet open={project !== null} onOpenChange={(o) => !o && onClose()}>
            <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
                <SheetHeader className="border-b">
                    <SheetTitle>
                        {existing ? t('edit_project') : t('new_project')}
                    </SheetTitle>
                    <SheetDescription className="sr-only">
                        {t('projects_title')}
                    </SheetDescription>
                </SheetHeader>
                <form
                    id="project-form"
                    onSubmit={submit}
                    className="flex-1 space-y-4 overflow-y-auto p-4"
                >
                    <div className="grid gap-1.5">
                        <Label htmlFor="p-name">{t('project_name')}</Label>
                        <Input
                            id="p-name"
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
                    <div className="grid gap-1.5">
                        <Label htmlFor="p-client">{t('client_label')}</Label>
                        <select
                            id="p-client"
                            className={selectClass}
                            value={form.data.contact_id}
                            onChange={(e) =>
                                form.setData('contact_id', e.target.value)
                            }
                        >
                            <option value="">{t('none')}</option>
                            {clients.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <InputError message={form.errors.contact_id} />
                    </div>
                    <div className="grid gap-1.5">
                        <Label>{t('account_status')}</Label>
                        <Segmented
                            className="w-full"
                            label="Status"
                            value={form.data.status}
                            onChange={(status) =>
                                form.setData('status', status)
                            }
                            options={[
                                { value: 'planned', label: t('st_planned') },
                                { value: 'active', label: t('st_active') },
                                {
                                    value: 'completed',
                                    label: t('st_completed'),
                                },
                                {
                                    value: 'cancelled',
                                    label: t('st_cancelled'),
                                },
                            ]}
                        />
                    </div>
                    <div className="grid gap-1.5">
                        <Label htmlFor="p-budget">{t('budget')}</Label>
                        <Input
                            id="p-budget"
                            inputMode="decimal"
                            placeholder="45tr"
                            value={form.data.budget}
                            onChange={(e) =>
                                form.setData('budget', e.target.value)
                            }
                        />
                        <InputError message={form.errors.budget} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="p-start">{t('starts_on')}</Label>
                            <Input
                                id="p-start"
                                type="date"
                                value={form.data.starts_on}
                                onChange={(e) =>
                                    form.setData('starts_on', e.target.value)
                                }
                            />
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="p-end">{t('ends_on')}</Label>
                            <Input
                                id="p-end"
                                type="date"
                                value={form.data.ends_on}
                                onChange={(e) =>
                                    form.setData('ends_on', e.target.value)
                                }
                            />
                            <InputError message={form.errors.ends_on} />
                        </div>
                    </div>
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
                        form="project-form"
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
