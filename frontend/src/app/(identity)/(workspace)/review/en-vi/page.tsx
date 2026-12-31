import { getTranslations } from 'next-intl/server';
import { ReviewRound } from '@/features/vocabulary/components/review-round';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    const t = await getTranslations('vocabulary.direction');
    return { title: t('EN_VI') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'vocabulary.back',
                'vocabulary.direction',
                'vocabulary.deck.flip',
                'vocabulary.modes.locked',
                'vocabulary.card.goesWith',
                'vocabulary.card.list',
                'vocabulary.study',
                'vocabulary.flip',
                'vocabulary.type',
                'vocabulary.done',
                'vocabulary.toast',
                'vocabulary.listen',
                'vocabulary.cloze',
                'wordReview',
            ]}
        >
            <ReviewRound direction="EN_VI" />
        </Texts>
    );
}
