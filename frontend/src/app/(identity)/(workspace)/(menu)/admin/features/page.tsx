import { getTranslations } from 'next-intl/server';
import { FeaturesPage } from '@/features/admin/components/features-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.features'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'identity.chooseDate',
                'identity.clearDate',
                'admin.unit',
                'admin.features',
                'admin.choose',
                'admin.picker',
                'admin.limit',
            ]}
        >
            <PermissionGate permission="user:manage">
                <FeaturesPage />
            </PermissionGate>
        </Texts>
    );
}
