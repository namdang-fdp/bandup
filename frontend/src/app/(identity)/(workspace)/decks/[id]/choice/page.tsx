import { getTranslations } from 'next-intl/server';
import { ChoiceRound } from '@/features/vocabulary/components/choice-round';

export async function generateMetadata() {
    return {
        title: (await getTranslations('vocabulary'))('modes.choice.name'),
    };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <ChoiceRound id={(await params).id} />;
}
