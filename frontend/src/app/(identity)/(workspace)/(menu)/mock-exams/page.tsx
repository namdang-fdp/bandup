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
                'content.skill',
                'shelf',
                'practice.today',
                'practice.onDay',
                'practice.abandon',
                'mockExam.empty',
                'mockExam.running',
                'mockExam.showLabel',
                'mockExam.show',
                'mockExam.suggested',
                'mockExam.start',
                'mockExam.another',
                'mockExam.progress',
                'mockExam.count',
                'mockExam.state',
                'mockExam.otherTests',
                'mockExam.noneShown',
            ]}
        >
            <MockExams />
        </Texts>
    );
}
