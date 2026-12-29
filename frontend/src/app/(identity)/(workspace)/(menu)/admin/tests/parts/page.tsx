import { getTranslations } from 'next-intl/server';
import { PartNames } from '@/features/content/components/part-names';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('parts.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:review">
            <PartNames />
        </PermissionGate>
    );
}
