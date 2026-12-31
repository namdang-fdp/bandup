import { getTranslations } from 'next-intl/server';
import { ListenRound } from '@/features/vocabulary/components/listen-round';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return {
        title: (await getTranslations('vocabulary'))('modes.listen.name'),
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
                'vocabulary.type',
                'vocabulary.done',
                'vocabulary.toast',
                'vocabulary.listen',
                'vocabulary.dictation',
            ]}
        >
            <ListenRound id={(await params).id} />
        </Texts>
    );
}
