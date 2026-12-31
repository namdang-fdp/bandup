import { getTranslations } from 'next-intl/server';
import { Comments } from '@/features/blog/components/comments';
import { PracticeTest } from '@/features/practice/components/practice-test';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('practice'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ testId: string }>;
}) {
    const id = (await params).testId;
    return (
        <Texts
            names={[
                'content.cancel',
                'content.source.AI_GENERATED',
                'content.view.minutes',
                'practice.title',
                'practice.resume',
                'practice.startedAt',
                'practice.today',
                'practice.onDay',
                'practice.abandon',
                'practice.marks',
                'practice.estimate',
                'practice.notGraded',
                'practice.start',
                'mockExam.offer',
                'blog.report',
                'blog.comments',
                'blog.toast',
            ]}
        >
            <PracticeTest id={id}>
                <Comments target={{ kind: 'test', id }} />
            </PracticeTest>
        </Texts>
    );
}
