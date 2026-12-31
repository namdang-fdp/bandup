import { getTranslations } from 'next-intl/server';
import { Decks } from '@/features/vocabulary/components/decks';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'identity.close',
                'content.cancel',
                'content.close',
                'content.list',
                'content.topic',
                'content.media.IMAGE',
                'vocabulary.title',
                'vocabulary.counts',
                'vocabulary.known',
                'vocabulary.list',
                'vocabulary.deckForm',
                'vocabulary.errors',
                'vocabulary.delete',
                'vocabulary.toast',
                'vocabulary.share',
                'vocabulary.shared.empty',
                'vocabulary.discover',
                'shelf',
                'vocabulary.source',
            ]}
        >
            <Decks />
        </Texts>
    );
}
