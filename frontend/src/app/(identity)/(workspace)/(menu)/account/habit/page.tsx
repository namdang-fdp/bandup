import { getTranslations } from 'next-intl/server';
import { HabitPage } from '@/features/engagement/components/habit-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('engagement'))('title') };
}

export default function Page() {
    return (
        <Texts names={['identity.zones', 'engagement']}>
            <HabitPage />
        </Texts>
    );
}
