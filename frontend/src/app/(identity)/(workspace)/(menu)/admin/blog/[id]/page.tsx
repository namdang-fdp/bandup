import { getTranslations } from 'next-intl/server';
import { ReviewPost } from '@/features/blog/components/review-post';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('review.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <PermissionGate permission="blog:review">
            <ReviewPost id={(await params).id} />
        </PermissionGate>
    );
}
