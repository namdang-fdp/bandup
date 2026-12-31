import { getTranslations } from 'next-intl/server';
import { ChoiceRound } from '@/features/vocabulary/components/choice-round';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return {
        title: (await getTranslations('vocabulary'))('modes.choice.name'),
    };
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
                'vocabulary.choice',
                'vocabulary.done',
                'vocabulary.toast',
                'vocabulary.listen',
            ]}
        >
            <ChoiceRound id={(await params).id} />
        </Texts>
    );
}
