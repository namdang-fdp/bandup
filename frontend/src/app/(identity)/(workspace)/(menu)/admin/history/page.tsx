import { getTranslations } from 'next-intl/server';
import { HistoryPage } from '@/features/admin/components/history-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.history'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="user:manage">
            <HistoryPage />
        </PermissionGate>
    );
}
