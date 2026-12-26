import { getTranslations } from 'next-intl/server';
import { AlonePage } from '@/features/room/components/alone-page';

export async function generateMetadata() {
    return { title: (await getTranslations('room.alone'))('title') };
}

export default function Page() {
    return <AlonePage />;
}
