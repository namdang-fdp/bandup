import { getTranslations } from 'next-intl/server';
import { JoinPage } from '@/features/room/components/join-page';

export async function generateMetadata() {
    return { title: (await getTranslations('room.list'))('doorTitle') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ code: string }>;
}) {
    return <JoinPage code={(await params).code} />;
}
