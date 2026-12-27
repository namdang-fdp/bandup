import { getTranslations } from 'next-intl/server';
import { TrafficPage } from '@/features/admin/components/traffic-page';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('admin.traffic'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="user:manage">
            <TrafficPage />
        </PermissionGate>
    );
}
