import { getTranslations } from 'next-intl/server';
import { StatsPage } from '@/features/room/components/stats-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('room.stats'))('title') };
}

export default function Page() {
    return (
        <Texts names={['room.time', 'room.stats']}>
            <StatsPage />
        </Texts>
    );
}
