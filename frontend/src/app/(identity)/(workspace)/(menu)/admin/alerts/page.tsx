import { getTranslations } from 'next-intl/server';
import { AlertsPage } from '@/features/admin/components/alerts-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.alerts'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'admin.unit',
                'admin.service',
                'admin.limit',
                'admin.alerts',
            ]}
        >
            <PermissionGate permission="user:manage">
                <AlertsPage />
            </PermissionGate>
        </Texts>
    );
}
