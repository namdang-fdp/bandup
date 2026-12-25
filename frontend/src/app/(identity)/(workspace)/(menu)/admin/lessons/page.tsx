import { getTranslations } from 'next-intl/server';
import { Lessons } from '@/features/content/components/lessons';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content.lessons'))('title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:review">
            <Lessons />
        </PermissionGate>
    );
}
