import { getTranslations } from 'next-intl/server';
import { AlertsPage } from '@/features/admin/components/alerts-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.alerts'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="user:manage">
            <AlertsPage />
        </PermissionGate>
    );
}
