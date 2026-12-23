import { getTranslations } from 'next-intl/server';
import { NewTest } from '@/features/content/components/new-test';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('new.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:write">
            <NewTest />
        </PermissionGate>
    );
}
