import { getTranslations } from 'next-intl/server';
import { StatsPage } from '@/features/room/components/stats-page';

export async function generateMetadata() {
    return { title: (await getTranslations('room.stats'))('title') };
}

export default function Page() {
    return <StatsPage />;
}
