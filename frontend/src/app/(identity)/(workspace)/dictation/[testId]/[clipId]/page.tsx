import { getTranslations } from 'next-intl/server';
import { Dictation } from '@/features/practice/components/dictation';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.dictation'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ testId: string; clipId: string }>;
}) {
    return <Dictation {...await params} />;
}
