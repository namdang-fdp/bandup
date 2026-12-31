import { getTranslations } from 'next-intl/server';
import { NewLesson } from '@/features/content/components/new-lesson';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('content.lessons'))('new') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.media.sending',
                'content.media.cancel',
                'content.lessons.new',
                'content.lessons.file',
                'content.lessons.field',
                'content.lessons.invalid',
                'content.lessons.needsMedia',
                'content.lessons.create',
                'content.lessons.creating',
                'practice.library.topic',
            ]}
        >
            <PermissionGate permission="content:review">
                <NewLesson />
            </PermissionGate>
        </Texts>
    );
}
