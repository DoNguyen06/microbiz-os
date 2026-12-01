import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import Heading from '@/components/heading';
import { edit as editAppearance } from '@/routes/appearance';
import { tr } from '@/lib/tr';

export default function Appearance() {
    return (
        <>
            <Head title={tr('Appearance settings')} />

            <h1 className="sr-only">{tr('Appearance settings')}</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title={tr('Appearance settings')}
                    description="Update the appearance settings for your account"
                />
                <AppearanceTabs />
            </div>
        </>
    );
}

Appearance.layout = {
    breadcrumbs: [
        {
            title: 'Appearance settings',
            href: editAppearance(),
        },
    ],
};
