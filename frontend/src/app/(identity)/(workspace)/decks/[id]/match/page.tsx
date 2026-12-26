import { getTranslations } from 'next-intl/server';
import { MatchRound } from '@/features/vocabulary/components/match-round';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.match.name') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <MatchRound id={(await params).id} />;
}
