import { getTranslations } from 'next-intl/server';
import { Review } from './review';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.review'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <Review id={(await params).id} />;
}
