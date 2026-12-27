import { getTranslations } from 'next-intl/server';
import { PeoplePage } from '@/features/admin/components/people-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.people'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="user:manage">
            <PeoplePage />
        </PermissionGate>
    );
}
