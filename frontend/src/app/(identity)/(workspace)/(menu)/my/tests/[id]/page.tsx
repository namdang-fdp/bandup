import { getTranslations } from 'next-intl/server';
import { MyTest } from '@/features/content/components/my-test';
import { PermissionGate } from '@/features/identity/components/permission-gate';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('content'))('mine.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    return (
        <Texts
            names={[
                'content.type',
                'content.problem',
                'content.status',
                'content.unknownUser',
                'content.revise',
                'content.cancel',
                'content.close',
                'content.list',
                'content.mine',
                'content.toast',
                'content.import.more',
                'content.import.reason',
                'content.generate.locked',
                'content.generate.review',
                'content.origin',
                'content.paste',
                'content.field',
                'content.source',
                'content.topic',
                'content.difficulty',
                'content.validation.title',
                'content.new.creating',
                'content.answer',
                'content.media',
                'content.editor',
                'content.view',
                'content.history',
                'content.review.title',
                'content.flags',
            ]}
        >
            <PermissionGate permission="content:write">
                <MyTest id={id} />
            </PermissionGate>
        </Texts>
    );
}
