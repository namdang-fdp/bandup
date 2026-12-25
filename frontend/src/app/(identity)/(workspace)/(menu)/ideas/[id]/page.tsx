import { getTranslations } from 'next-intl/server';
import { IdeaResult } from '@/features/vocabulary/components/idea-result';

export async function generateMetadata() {
    return { title: (await getTranslations('ideas'))('resultTitle') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <IdeaResult id={(await params).id} />;
}
