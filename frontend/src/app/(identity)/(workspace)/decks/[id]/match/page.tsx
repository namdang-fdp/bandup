import { getTranslations } from 'next-intl/server';
import { MatchRound } from '@/features/vocabulary/components/match-round';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.match.name') };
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
                'vocabulary.match',
                'wordReview.due',
            ]}
        >
            <MatchRound id={(await params).id} />
        </Texts>
    );
}
