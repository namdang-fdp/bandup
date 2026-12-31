import { getTranslations } from 'next-intl/server';
import { ReviewQueue } from '@/features/content/components/review-queue';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('review.title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.status',
                'content.unknownUser',
                'content.reviewerOn',
                'content.list',
                'content.source',
                'content.topic',
                'content.difficulty',
                'content.view.minutes',
                'content.review.title',
                'content.review.empty',
                'content.review.emptyText',
                'content.review.read',
                'content.review.view',
                'content.flags.title',
                'content.flags.count',
                'content.parts.title',
            ]}
        >
            <PermissionGate permission="content:review">
                <ReviewQueue />
            </PermissionGate>
        </Texts>
    );
}
