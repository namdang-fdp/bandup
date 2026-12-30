import { getTranslations } from 'next-intl/server';
import { Deck } from './deck';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary.shared'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <Deck id={(await params).id} />;
}
