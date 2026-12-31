import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { RemindersOff } from '@/features/engagement/components/reminders-off';
import { Texts } from '@/i18n/texts';

export async function generateMetadata(): Promise<Metadata> {
    return {
        title: (await getTranslations('engagement.off'))('title'),
        robots: { index: false, follow: false },
    };
}

export default function Page() {
    return (
        <Texts names={['engagement.off']}>
            <RemindersOff />
        </Texts>
    );
}
