import { getTranslations } from 'next-intl/server';
import { DeckPage } from '@/features/vocabulary/components/deck-page';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <DeckPage id={(await params).id} />;
}
