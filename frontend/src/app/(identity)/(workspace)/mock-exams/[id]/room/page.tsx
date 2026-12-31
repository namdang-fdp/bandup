import { getTranslations } from 'next-intl/server';
import { Texts } from '@/i18n/texts';
import { ExamRoom } from './room';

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
                'content.helpAbout',
                'mockExam.title',
                'speaking.title',
                'speaking.mic',
                'speaking.room',
            ]}
        >
            <ExamRoom {...await params} />
        </Texts>
    );
}
