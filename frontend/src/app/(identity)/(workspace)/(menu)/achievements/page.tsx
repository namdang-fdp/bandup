import { getTranslations } from 'next-intl/server';
import { Achievements } from '@/features/engagement/components/achievements';

export async function generateMetadata() {
    return { title: (await getTranslations('achievements'))('title') };
}

export default function Page() {
    return <Achievements />;
}
