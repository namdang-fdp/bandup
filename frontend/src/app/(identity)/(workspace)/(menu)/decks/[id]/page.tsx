import { getTranslations } from 'next-intl/server';
import { Texts } from '@/i18n/texts';
import { Deck } from './deck';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'identity.close',
                'content.cancel',
                'content.list',
                'content.topic',
                'content.media.IMAGE',
                'vocabulary.title',
                'vocabulary.counts',
                'vocabulary.direction',
                'vocabulary.status',
                'vocabulary.list',
                'vocabulary.deckForm',
                'vocabulary.errors',
                'vocabulary.delete',
                'vocabulary.deck',
                'vocabulary.modes',
                'vocabulary.card',
                'vocabulary.study',
                'vocabulary.toast',
                'vocabulary.share',
                'vocabulary.listen',
                'content.close',
                'content.type',
                'content.view',
                'practice.abandon',
                'practice.list',
                'practice.onDay',
                'practice.resume',
                'practice.start',
                'practice.startedAt',
                'practice.today',
                'practice.words',
                'vocabulary.source',
            ]}
        >
            <Deck id={(await params).id} />
        </Texts>
    );
}
