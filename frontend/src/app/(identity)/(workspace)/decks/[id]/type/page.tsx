import { getTranslations } from 'next-intl/server';
import { TypeRound } from '@/features/vocabulary/components/type-round';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.type.name') };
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
                'vocabulary.type',
                'vocabulary.done',
                'vocabulary.toast',
                'vocabulary.listen',
                'vocabulary.cloze',
                'wordReview.due.again',
            ]}
        >
            <TypeRound id={(await params).id} />
        </Texts>
    );
}
