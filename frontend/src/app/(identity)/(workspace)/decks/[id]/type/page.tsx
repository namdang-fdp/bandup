import { getTranslations } from 'next-intl/server';
import { TypeRound } from '@/features/vocabulary/components/type-round';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('modes.type.name') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <TypeRound id={(await params).id} />;
}
