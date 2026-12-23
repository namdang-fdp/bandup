import { getTranslations } from 'next-intl/server';
import { Attempt } from '@/features/practice/components/attempt';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.attempt'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <Attempt id={(await params).id} />;
}
