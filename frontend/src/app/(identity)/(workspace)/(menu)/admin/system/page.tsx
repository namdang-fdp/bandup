import { getTranslations } from 'next-intl/server';
import { SystemPage } from '@/features/admin/components/system-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.system'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="user:manage">
            <SystemPage />
        </PermissionGate>
    );
}
