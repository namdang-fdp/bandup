import { getTranslations } from 'next-intl/server';
import { NewLesson } from '@/features/content/components/new-lesson';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content.lessons'))('new') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:review">
            <NewLesson />
        </PermissionGate>
    );
}
