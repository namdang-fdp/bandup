import { getTranslations } from 'next-intl/server';
import { MyTests } from '@/features/content/components/my-tests';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('mine.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:write">
            <MyTests />
        </PermissionGate>
    );
}
