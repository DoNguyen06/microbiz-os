import { router } from '@inertiajs/react';
import Heading from '@/components/heading';
import { Segmented } from '@/components/ledger/segmented';
import { currentLocale, tr } from '@/lib/tr';
import { update } from '@/routes/locale';

/** Vietnamese / English. Reloads the page so every screen picks up the new language. */
export function LanguageSwitcher() {
    const locale = currentLocale();

    return (
        <div className="space-y-4">
            <Heading
                variant="small"
                title="Language"
                description="Choose the language used across MicroBiz"
            />
            <Segmented
                label={tr('Language')}
                value={locale}
                onChange={(next) =>
                    router.patch(
                        update.url(),
                        { locale: next },
                        { onSuccess: () => window.location.reload() },
                    )
                }
                options={[
                    { value: 'vi', label: 'Tiếng Việt' },
                    { value: 'en', label: 'English' },
                ]}
            />
        </div>
    );
}
