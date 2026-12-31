import { getTranslations } from 'next-intl/server';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { PackageQueue } from '@/features/intake/components/package-queue';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('intake.review'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.unknownUser',
                'content.list',
                'content.source',
                'intake.processing',
                'intake.items',
                'intake.broken',
                'intake.review.text',
                'intake.review.emptyTitle',
                'intake.review.emptyText',
                'intake.review.passed',
                'intake.review.needsReview',
                'intake.review.published',
            ]}
        >
            <PermissionGate permission="content:review">
                <PackageQueue />
            </PermissionGate>
        </Texts>
    );
}
