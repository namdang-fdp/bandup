import { getTranslations } from 'next-intl/server';
import { PartNames } from '@/features/content/components/part-names';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('parts.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list.exam',
                'content.toast',
                'content.topic',
                'content.difficulty',
                'content.review.title',
                'content.parts',
            ]}
        >
            <PermissionGate permission="content:review">
                <PartNames />
            </PermissionGate>
        </Texts>
    );
}
