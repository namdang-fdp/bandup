import { getTranslations } from 'next-intl/server';
import { Lobby } from '@/features/practice/components/mock-exam/lobby';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('mockExam'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ testId: string }>;
}) {
    return (
        <Texts
            names={[
                'content.cancel',
                'content.view.minutes',
                'practice.today',
                'practice.onDay',
                'practice.abandon',
                'mockExam.running',
                'mockExam.takenBefore',
                'mockExam.lobby',
                'mockExam.speaking.access',
            ]}
        >
            <Lobby {...await params} />
        </Texts>
    );
}
