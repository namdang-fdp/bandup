import { getTranslations } from 'next-intl/server';
import { DeckTest } from '@/features/vocabulary/components/deck-test';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.test.name') };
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
                'vocabulary.direction',
                'vocabulary.modes.locked',
                'vocabulary.study',
                'vocabulary.choice',
                'vocabulary.test',
                'vocabulary.toast',
            ]}
        >
            <DeckTest id={(await params).id} />
        </Texts>
    );
}
