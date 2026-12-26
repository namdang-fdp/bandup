import { getTranslations } from 'next-intl/server';
import { RoomPage } from '@/features/room/components/room-page';

export async function generateMetadata() {
    return { title: (await getTranslations('room.list'))('title') };
}

export default async function Page({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    return <RoomPage id={(await params).id} />;
}
