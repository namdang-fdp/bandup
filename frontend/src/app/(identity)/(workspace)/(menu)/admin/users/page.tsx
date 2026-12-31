import { getTranslations } from 'next-intl/server';
import { PeoplePage } from '@/features/admin/components/people-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.people'))('title') };
}

export default function Page() {
    return (
        <Texts names={['content.list', 'admin.unit', 'admin.people']}>
            <PermissionGate permission="user:manage">
                <PeoplePage />
            </PermissionGate>
        </Texts>
    );
}
