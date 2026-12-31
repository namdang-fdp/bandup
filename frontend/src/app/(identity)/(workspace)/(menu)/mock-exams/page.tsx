import { getTranslations } from 'next-intl/server';
import { MockExams } from '@/features/practice/components/mock-exam/mock-exams';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.cancel',
                'content.list',
                'content.source.AI_GENERATED',
                'content.topic',
                'content.difficulty',
                'content.view.minutes',
                'practice.today',
                'practice.onDay',
                'practice.abandon',
                'mockExam.text',
                'mockExam.empty',
                'mockExam.running',
            ]}
        >
            <MockExams />
        </Texts>
    );
}
