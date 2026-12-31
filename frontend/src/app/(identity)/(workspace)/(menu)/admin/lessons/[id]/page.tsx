import { getTranslations } from 'next-intl/server';
import { LessonEditor } from '@/features/content/components/lesson-editor';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { packageTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';
import { PackageReading } from '../../package-reading';

export async function generateMetadata() {
    return { title: (await getTranslations('content.lessons'))('title') };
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
                'content.cancel',
                'content.origin.mark',
                'content.lessons',
                'practice.audio',
                'practice.player.covered',
                'practice.library.topic',
            ]}
        >
            <PermissionGate permission="content:review">
                <PackageReading query={await searchParams}>
                    <LessonEditor id={id} />
                </PackageReading>
            </PermissionGate>
        </Texts>
    );
}
