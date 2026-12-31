import { getTranslations } from 'next-intl/server';
import { Practice } from '@/features/practice/components/practice';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('practice'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.type',
                'content.cancel',
                'content.close',
                'content.list',
                'content.view.minutes',
                'practice.title',
                'practice.resume',
                'practice.resumeTitle',
                'practice.startedAt',
                'practice.today',
                'practice.onDay',
                'practice.moreOpen',
                'practice.abandon',
                'practice.list',
                'practice.start.timer',
                'practice.start.timerText',
                'practice.start.start',
                'practice.start.starting',
                'practice.start.others',
                'practice.start.open',
                'shelf',
                'practice.words',
            ]}
        >
            <Practice />
        </Texts>
    );
}
