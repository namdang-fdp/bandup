import { getTranslations } from 'next-intl/server';
import { AdminUsers } from '@/features/identity/components/admin-users';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('identity'))('usersAndRoles') };
}

export default function Page() {
    return (
        <PermissionGate permission="user:manage">
            <AdminUsers />
        </PermissionGate>
    );
}
