import { getTranslations } from 'next-intl/server';
import { RoomsPage } from '@/features/room/components/rooms-page';

export async function generateMetadata() {
    return { title: (await getTranslations('room.list'))('title') };
}

export default function Page() {
    return <RoomsPage />;
}
