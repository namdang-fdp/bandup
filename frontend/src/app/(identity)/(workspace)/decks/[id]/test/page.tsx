import { getTranslations } from 'next-intl/server';
import { DeckTest } from '@/features/vocabulary/components/deck-test';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.test.name') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <DeckTest id={(await params).id} />;
}
