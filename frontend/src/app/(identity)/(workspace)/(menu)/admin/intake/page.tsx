import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { PackageQueue } from '@/features/intake/components/package-queue';

export async function generateMetadata() {
    return { title: (await getTranslations('intake.review'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:review">
            <PackageQueue />
        </PermissionGate>
    );
}
