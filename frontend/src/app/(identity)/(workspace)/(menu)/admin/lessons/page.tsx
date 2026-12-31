import { getTranslations } from 'next-intl/server';
import { Lessons } from '@/features/content/components/lessons';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('content.lessons'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'content.lessons.text',
                'content.lessons.new',
                'content.lessons.statusLabel',
                'content.lessons.addedOn',
                'content.lessons.status',
                'content.lessons.transcriptStatus',
                'content.lessons.empty',
                'practice.library.topic',
            ]}
        >
            <PermissionGate permission="content:review">
                <Lessons />
            </PermissionGate>
        </Texts>
    );
}
