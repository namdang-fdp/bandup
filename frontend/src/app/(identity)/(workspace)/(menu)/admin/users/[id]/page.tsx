import { getTranslations } from 'next-intl/server';
import { PersonPage } from '@/features/admin/components/person-page';
import { AccountActions } from '@/features/identity/components/account-actions';
import { AccountErasure } from '@/features/identity/components/account-erasure';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.person'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <PermissionGate permission="user:manage">
            <PersonPage
                key={id}
                userId={id}
                actions={<AccountActions userId={id} />}
                notice={<AccountErasure userId={id} />}
            />
        </PermissionGate>
    );
}
