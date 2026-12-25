import { getTranslations } from 'next-intl/server';
import { HabitPage } from '@/features/engagement/components/habit-page';

export async function generateMetadata() {
    return { title: (await getTranslations('engagement'))('title') };
}

export default function Page() {
    return <HabitPage />;
}
