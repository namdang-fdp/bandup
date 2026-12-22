import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Town } from '@/features/town/components/town';

export async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations('town');
    // Nothing links here until the owner opens the alley.
    return { title: t('title'), robots: { index: false, follow: false } };
}

export default function Page() {
    return <Town />;
}
