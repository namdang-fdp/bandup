import { getTranslations } from 'next-intl/server';
import { SharedDecks } from '@/features/vocabulary/components/shared-decks';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary.shared'))('title') };
}

export default function Page() {
    return <SharedDecks />;
}
