import { getTranslations } from 'next-intl/server';
import { Texts } from '@/i18n/texts';
// Read on the server, or the whole file would travel to the browser.
import { version } from '../../../../../../package.json';
import { Exam } from './exam';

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
                'content.answer',
                'content.media.alt',
                'content.media.zoom',
                'content.media.realSize',
                'content.media.close',
                'practice.today',
                'practice.onDay',
                'practice.start.writing',
                'practice.audio',
                'practice.attempt',
                'practice.toast',
                'practice.player.covered',
                'practice.reader',
                'mockExam.title',
                'mockExam.others',
                'mockExam.abandoned',
                'mockExam.room',
                'mockExam.audio',
                'mockExam.break',
                'mockExam.speaking',
                'speaking.setup.runningTitle',
                'speaking.setup.runningBack',
                'speaking.setup.entering',
                'speaking.setup.privacy',
                'speaking.mic',
                'practice.words',
            ]}
        >
            <Exam id={(await params).id} appVersion={version} />
        </Texts>
    );
}
