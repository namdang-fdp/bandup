import { getTranslations } from 'next-intl/server';
import { ReviewPost } from '@/features/blog/components/review-post';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { PackageReading } from '../../package-reading';

export async function generateMetadata() {
    return { title: (await getTranslations('blog'))('review.title') };
}

export default async function Page({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const { id } = await params;
    return (
        <PermissionGate permission="blog:review">
            <PackageReading query={await searchParams}>
                <ReviewPost id={id} />
            </PackageReading>
        </PermissionGate>
    );
}
