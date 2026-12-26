import { getTranslations } from 'next-intl/server';
import { TestFlags } from '@/features/content/components/test-flags';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('flags.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:review">
            <TestFlags />
        </PermissionGate>
    );
}
