import { getTranslations } from 'next-intl/server';
import { TestFlags } from '@/features/content/components/test-flags';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('flags.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.status',
                'content.list',
                'content.toast',
                'content.source',
                'content.topic',
                'content.difficulty',
                'content.editor.question',
                'content.view.minutes',
                'content.review.title',
                'content.flags',
            ]}
        >
            <PermissionGate permission="content:review">
                <TestFlags />
            </PermissionGate>
        </Texts>
    );
}
