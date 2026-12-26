import { getTranslations } from 'next-intl/server';
import { SharedDeck } from '@/features/vocabulary/components/shared-deck';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary.shared'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <SharedDeck id={(await params).id} />;
}
