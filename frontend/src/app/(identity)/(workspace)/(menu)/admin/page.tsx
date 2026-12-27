import { getTranslations } from 'next-intl/server';
import { Overview } from '@/features/admin/components/overview';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.overview'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="user:manage">
            <Overview />
        </PermissionGate>
    );
}
