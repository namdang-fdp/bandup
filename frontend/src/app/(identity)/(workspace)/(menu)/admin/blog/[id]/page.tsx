import { getTranslations } from 'next-intl/server';
import { ReviewPost } from '@/features/blog/components/review-post';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { packageTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';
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
        <Texts
            names={[
                ...packageTexts,
                'content.problem',
                'content.origin.mark',
                'blog.someone',
                'blog.returnedOn',
                'blog.removedOn',
                'blog.steps',
                'blog.status',
                'blog.step',
                'blog.mine.open',
                'blog.editor.coverNow',
                'blog.review',
                'blog.toast',
            ]}
        >
            <PermissionGate permission="blog:review">
                <PackageReading query={await searchParams}>
                    <ReviewPost id={id} />
                </PackageReading>
            </PermissionGate>
        </Texts>
    );
}
