import { getTranslations } from 'next-intl/server';
import { LessonEditor } from '@/features/content/components/lesson-editor';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content.lessons'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <PermissionGate permission="content:review">
            <LessonEditor id={id} />
        </PermissionGate>
    );
}
