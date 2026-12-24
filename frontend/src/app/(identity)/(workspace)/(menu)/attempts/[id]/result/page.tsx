import { getTranslations } from 'next-intl/server';
import { AttemptResult } from '@/features/practice/components/attempt-result';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.result'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <AttemptResult id={(await params).id} />;
}
