import { getTranslations } from 'next-intl/server';
import { Room } from '@/features/speaking/components/room';

export async function generateMetadata() {
    return { title: (await getTranslations('speaking'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <Room {...await params} />;
}
