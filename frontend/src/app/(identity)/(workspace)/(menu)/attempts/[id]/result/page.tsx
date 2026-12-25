import { getTranslations } from 'next-intl/server';
import { Outcome } from './outcome';

export async function generateMetadata() {
    return { title: (await getTranslations('practice.result'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <Outcome id={(await params).id} />;
}
