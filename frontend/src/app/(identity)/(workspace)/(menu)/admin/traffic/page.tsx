import { getTranslations } from 'next-intl/server';
import { TrafficPage } from '@/features/admin/components/traffic-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.traffic'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'admin.unit',
                'admin.chart',
                'admin.range',
                'admin.part',
                'admin.funnel',
                'admin.traffic',
                'admin.hours',
            ]}
        >
            <PermissionGate permission="user:manage">
                <TrafficPage />
            </PermissionGate>
        </Texts>
    );
}
