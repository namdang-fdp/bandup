import { getTranslations } from 'next-intl/server';
import { Overview } from '@/features/admin/components/overview';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.overview'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'admin.unit',
                'admin.chart',
                'admin.part',
                'admin.todo',
                'admin.overview',
                'admin.funnel',
                'admin.service',
            ]}
        >
            <PermissionGate permission="user:manage">
                <Overview />
            </PermissionGate>
        </Texts>
    );
}
