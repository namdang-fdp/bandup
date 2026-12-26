import { getTranslations } from 'next-intl/server';
import { Result } from '@/features/speaking/components/result';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('result.title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <Result {...await params} />;
}
