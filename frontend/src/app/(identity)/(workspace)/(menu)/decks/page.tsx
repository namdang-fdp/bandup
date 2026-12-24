import { getTranslations } from 'next-intl/server';
import { Decks } from '@/features/vocabulary/components/decks';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('title') };
}

export default function Page() {
    return <Decks />;
}
