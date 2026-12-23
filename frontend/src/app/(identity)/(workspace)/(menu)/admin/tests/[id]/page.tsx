import { getTranslations } from 'next-intl/server';
import { TestReview } from '@/features/content/components/test-review';
import { PermissionGate } from '@/features/identity/components/permission-gate';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('review.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <PermissionGate permission="content:review">
            <TestReview id={id} />
        </PermissionGate>
    );
}
