import { getTranslations } from 'next-intl/server';
import { Dictation } from '@/features/practice/components/dictation';

export async function generateMetadata() {
    return {
        title: (await getTranslations('practice.shadowing'))('pageTitle'),
    };
}

export default async function Page({
    params,
}: {
    params: Promise<{ clipId: string }>;
}) {
    return <Dictation {...await params} />;
}
