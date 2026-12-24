import { getTranslations } from 'next-intl/server';
import { FlipRound } from '@/features/vocabulary/components/flip-round';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.flip.name') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <FlipRound id={(await params).id} />;
}
