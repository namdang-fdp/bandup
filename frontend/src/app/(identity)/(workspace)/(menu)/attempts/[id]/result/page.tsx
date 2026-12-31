import { getTranslations } from 'next-intl/server';
import { Texts } from '@/i18n/texts';
import { Outcome } from './outcome';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.result'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'content.type',
                'content.source.AI_GENERATED',
                'practice.today',
                'practice.onDay',
                'practice.marks',
                'practice.start.starting',
                'practice.toast',
                'practice.result',
                'practice.grading',
                'practice.report',
                'practice.removed',
                'practice.reader.hint',
                'practice.attempt',
                'analytics.confirm',
                'analytics.reason',
                'analytics.feelings',
                'billing.claim',
                'blog.report',
                'blog.comments',
                'blog.toast',
                'content.saveCards',
                'practice.words',
                'vocabulary.discover',
                'vocabulary.toast',
            ]}
        >
            <Outcome id={(await params).id} />
        </Texts>
    );
}
