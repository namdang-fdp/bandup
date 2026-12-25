import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RemindersOff } from '@/features/engagement/components/reminders-off';

export async function generateMetadata(): Promise<Metadata> {
    return {
        title: (await getTranslations('engagement.off'))('title'),
        robots: { index: false, follow: false },
    };
}

export default function Page() {
    return <RemindersOff />;
}
