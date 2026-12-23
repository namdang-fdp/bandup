import { getTranslations } from 'next-intl/server';
import { PracticeTest } from '@/features/practice/components/practice-test';

export async function generateMetadata() {
    return { title: (await getTranslations('practice'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ testId: string }>;
}) {
    return <PracticeTest id={(await params).testId} />;
}
