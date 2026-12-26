import { getTranslations } from 'next-intl/server';
import { ClozeRound } from '@/features/vocabulary/components/cloze-round';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.cloze.name') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <ClozeRound id={(await params).id} />;
}
