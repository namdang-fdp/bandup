import { getTranslations } from 'next-intl/server';
import { AttemptReview } from '@/features/practice/components/attempt-review';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.review'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <AttemptReview id={(await params).id} />;
}
