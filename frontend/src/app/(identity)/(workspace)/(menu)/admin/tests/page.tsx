import { getTranslations } from 'next-intl/server';
import { ReviewQueue } from '@/features/content/components/review-queue';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('review.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="content:review">
            <ReviewQueue />
        </PermissionGate>
    );
}
