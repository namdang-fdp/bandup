import { getTranslations } from 'next-intl/server';
import { Texts } from '@/i18n/texts';
import { Deck } from './deck';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary.shared'))('title') };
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
                'vocabulary.title',
                'vocabulary.deck.flip',
                'vocabulary.deck.cards',
                'vocabulary.card.goesWith',
                'vocabulary.card.list',
                'vocabulary.toast',
                'vocabulary.shared',
                'vocabulary.listen',
                'vocabulary.review.title',
                'vocabulary.review.open',
                'vocabulary.report',
                'content.cancel',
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
