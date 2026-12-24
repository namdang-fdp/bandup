import { getTranslations } from 'next-intl/server';
import { AddCards } from '@/features/vocabulary/components/add-cards';

export async function generateMetadata() {
    return { title: (await getTranslations('vocabulary'))('add.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <AddCards id={(await params).id} />;
}
