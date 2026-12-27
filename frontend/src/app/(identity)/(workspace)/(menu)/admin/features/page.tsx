import { getTranslations } from 'next-intl/server';
import { FeaturesPage } from '@/features/admin/components/features-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.features'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="user:manage">
            <FeaturesPage />
        </PermissionGate>
    );
}
