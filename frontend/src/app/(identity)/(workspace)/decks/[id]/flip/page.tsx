import { getTranslations } from 'next-intl/server';
import { FlipRound } from '@/features/vocabulary/components/flip-round';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.flip.name') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return (
        <Texts
            names={[
                'vocabulary.back',
                'vocabulary.deck.flip',
                'vocabulary.modes.locked',
                'vocabulary.card.goesWith',
                'vocabulary.card.list',
                'vocabulary.study',
                'vocabulary.flip',
                'vocabulary.done',
                'vocabulary.toast',
                'vocabulary.listen',
                'wordReview.due',
            ]}
        >
            <FlipRound id={(await params).id} />
        </Texts>
    );
}
