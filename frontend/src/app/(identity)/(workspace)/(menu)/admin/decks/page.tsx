import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { DeckQueue } from '@/features/vocabulary/components/deck-queue';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('review.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.unknownUser',
                'content.list',
                'content.flags.package',
                'vocabulary.shared.count',
                'vocabulary.review.title',
                'vocabulary.review.read',
                'vocabulary.review.readTitle',
                'vocabulary.review.empty',
                'vocabulary.review.emptyText',
                'vocabulary.flags',
            ]}
        >
            <PermissionGate permission="content:review">
                <DeckQueue />
            </PermissionGate>
        </Texts>
    );
}
