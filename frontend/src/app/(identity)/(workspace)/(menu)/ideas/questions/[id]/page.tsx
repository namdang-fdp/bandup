import { getTranslations } from 'next-intl/server';
import { IdeaWrite } from '@/features/vocabulary/components/idea-write';

export async function generateMetadata() {
    return { title: (await getTranslations('ideas'))('writeTitle') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <IdeaWrite id={(await params).id} />;
}
