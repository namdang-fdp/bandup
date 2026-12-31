import { getTranslations } from 'next-intl/server';
import { TestReview } from '@/features/content/components/test-review';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { packageTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';
import { PackageReading } from '../../package-reading';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('review.title') };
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
                'content.type',
                'content.problem',
                'content.status',
                'content.unknownUser',
                'content.revise',
                'content.cancel',
                'content.close',
                'content.toast',
                'content.origin',
                'content.source',
                'content.topic',
                'content.difficulty',
                'content.new.creating',
                'content.answer',
                'content.media.audio',
                'content.media.alt',
                'content.media.cover',
                'content.editor.parts',
                'content.editor.question',
                'content.editor.range',
                'content.view',
                'content.history',
                'content.review',
                'content.changes',
            ]}
        >
            <PermissionGate permission="content:review">
                <PackageReading query={await searchParams}>
                    <TestReview id={id} />
                </PackageReading>
            </PermissionGate>
        </Texts>
    );
}
