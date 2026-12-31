import { getTranslations } from 'next-intl/server';
import { SystemPage } from '@/features/admin/components/system-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.system'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'identity.chooseDate',
                'identity.clearDate',
                'content.list',
                'admin.unit',
                'admin.service',
                'admin.failure',
                'admin.system',
                'admin.notice',
            ]}
        >
            <PermissionGate permission="user:manage">
                <SystemPage />
            </PermissionGate>
        </Texts>
    );
}
