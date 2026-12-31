import { getTranslations } from 'next-intl/server';
import { Attempt } from '@/features/practice/components/attempt';
import { Texts } from '@/i18n/texts';
// Read on the server, or the whole file would travel to the browser.
import { version } from '../../../../../../package.json';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.attempt'))('title') };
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
                'practice.title',
                'practice.today',
                'practice.onDay',
                'practice.start.starting',
                'practice.start.writing',
                'practice.start.others',
                'practice.audio',
                'practice.attempt',
                'practice.toast',
                'practice.player.covered',
                'practice.report',
                'practice.reader',
                'placement.title',
                'practice.words',
            ]}
        >
            <Attempt id={(await params).id} appVersion={version} />
        </Texts>
    );
}
