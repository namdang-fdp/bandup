import { getTranslations } from 'next-intl/server';
import { SharedDeck } from '@/features/vocabulary/components/shared-deck';
import { Texts } from '@/i18n/texts';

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
            ]}
        >
            <SharedDeck id={(await params).id} />
        </Texts>
    );
}
