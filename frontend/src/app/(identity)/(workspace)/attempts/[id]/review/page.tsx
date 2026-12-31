import { getTranslations } from 'next-intl/server';
import { Texts } from '@/i18n/texts';
import { Review } from './review';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.review'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'identity.history',
                'content.answer',
                'content.media.alt',
                'content.media.zoom',
                'content.media.realSize',
                'content.media.close',
                'content.saveCards',
                'practice.today',
                'practice.onDay',
                'practice.start.starting',
                'practice.audio',
                'practice.toast',
                'practice.result.title',
                'practice.result.submitted',
                'practice.result.legend',
                'practice.review',
                'practice.grading',
                'practice.player.covered',
                'practice.report',
                'practice.removed',
                'practice.reader',
                'practice.attempt',
                'billing.claim',
                'practice.words',
            ]}
        >
            <Review id={(await params).id} />
        </Texts>
    );
}
