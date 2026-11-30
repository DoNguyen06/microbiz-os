import { Form, Head } from '@inertiajs/react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { selectClass } from '@/components/ledger/segmented';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useT } from '@/lib/i18n';
import type { MsgKey } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { store } from '@/routes/onboarding';
import type { BusinessProfile } from '@/types/ledger';

type Props = { profiles: BusinessProfile[]; timezones: string[] };

export default function Onboarding({ profiles, timezones }: Props) {
    const t = useT();
    const [profile, setProfile] = useState<BusinessProfile>(profiles[0]);

    return (
        <>
            <Head title={t('onboarding_title')} />
            <div className="mb-6 space-y-1 text-center">
                <h1 className="text-xl font-medium">{t('onboarding_title')}</h1>
                <p className="text-sm text-muted-foreground">
                    {t('onboarding_desc')}
                </p>
            </div>
            <Form
                {...store.form()}
                disableWhileProcessing
                className="flex flex-col gap-6"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-2">
                            <Label htmlFor="name">{t('business_name')}</Label>
                            <Input
                                id="name"
                                name="name"
                                required
                                autoFocus
                                maxLength={120}
                                placeholder={t('business_name_ph')}
                            />
                            <InputError message={errors.name} />
                        </div>

                        <fieldset className="grid gap-2">
                            <legend className="mb-2 text-sm font-medium">
                                {t('business_type')}
                            </legend>
                            <input
                                type="hidden"
                                name="profile"
                                value={profile}
                            />
                            {profiles.map((p) => (
                                <button
                                    key={p}
                                    type="button"
                                    aria-pressed={profile === p}
                                    onClick={() => setProfile(p)}
                                    className={cn(
                                        'rounded-lg border px-3 py-2.5 text-left transition-colors',
                                        profile === p
                                            ? 'border-primary bg-primary/5 ring-1 ring-primary'
                                            : 'hover:bg-muted/60',
                                    )}
                                >
                                    <span className="block text-sm font-medium">
                                        {t(`profile_${p}` as MsgKey)}
                                    </span>
                                    <span className="block text-xs text-muted-foreground">
                                        {t(`profile_${p}_hint` as MsgKey)}
                                    </span>
                                </button>
                            ))}
                            <InputError message={errors.profile} />
                        </fieldset>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="grid gap-2">
                                <Label htmlFor="currency">
                                    {t('currency')}
                                </Label>
                                <select
                                    id="currency"
                                    name="currency"
                                    defaultValue="VND"
                                    className={selectClass}
                                >
                                    <option value="VND">VND (₫)</option>
                                    <option value="USD">USD ($)</option>
                                </select>
                                <InputError message={errors.currency} />
                            </div>
                            <div className="grid gap-2">
                                <Label htmlFor="timezone">
                                    {t('timezone')}
                                </Label>
                                <select
                                    id="timezone"
                                    name="timezone"
                                    defaultValue="Asia/Ho_Chi_Minh"
                                    className={selectClass}
                                >
                                    {timezones.map((tz) => (
                                        <option key={tz} value={tz}>
                                            {tz}
                                        </option>
                                    ))}
                                </select>
                                <InputError message={errors.timezone} />
                            </div>
                        </div>

                        <div className="grid gap-3 rounded-lg border p-4">
                            <div>
                                <p className="text-sm font-medium">
                                    {t('opening_title')}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {t('opening_desc')}
                                </p>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="grid gap-2">
                                    <Label htmlFor="cash_opening">
                                        {t('cash_opening')}
                                    </Label>
                                    <Input
                                        id="cash_opening"
                                        name="cash_opening"
                                        inputMode="decimal"
                                        placeholder="0"
                                    />
                                    <InputError message={errors.cash_opening} />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="bank_opening">
                                        {t('bank_opening')}
                                    </Label>
                                    <Input
                                        id="bank_opening"
                                        name="bank_opening"
                                        inputMode="decimal"
                                        placeholder="0"
                                    />
                                    <InputError message={errors.bank_opening} />
                                </div>
                            </div>
                        </div>

                        <Button
                            type="submit"
                            className="w-full"
                            data-test="create-workspace-button"
                        >
                            {processing && <Spinner />}
                            {t('create_workspace')}
                        </Button>
                    </>
                )}
            </Form>
        </>
    );
}
