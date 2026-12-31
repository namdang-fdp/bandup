import { getTranslations } from 'next-intl/server';
import { Texts } from '@/i18n/texts';
import { Result } from './result';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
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
                'practice.today',
                'practice.onDay',
                'practice.marks',
                'practice.estimate',
                'practice.result',
                'practice.grading',
                'practice.removed',
                'practice.reader.hint',
                'practice.attempt',
                'mockExam.others',
                'mockExam.takenBefore',
                'mockExam.break',
                'mockExam.speaking.access',
                'mockExam.result',
                'analytics.feelings',
                'billing.claim',
                'content.saveCards',
                'practice.words',
                'vocabulary.discover',
                'vocabulary.toast',
            ]}
        >
            <Result {...await params} />
        </Texts>
    );
}
