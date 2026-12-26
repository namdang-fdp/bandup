import { getTranslations } from 'next-intl/server';
import { ReviewPosts } from '@/features/blog/components/review-posts';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('review.title') };
}

export default function Page() {
    return (
        <PermissionGate permission="blog:review">
            <ReviewPosts />
        </PermissionGate>
    );
}
