import { getTranslations } from 'next-intl/server';
import { League } from '@/features/engagement/components/league';

export async function generateMetadata() {
    return { title: (await getTranslations('league'))('title') };
}

export default function Page() {
    return <League />;
}
