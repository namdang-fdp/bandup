import { getTranslations } from 'next-intl/server';
import { Achievements } from '@/features/engagement/components/achievements';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('achievements'))('title') };
}

export default function Page() {
    return (
        <Texts names={['home.nextBadge', 'achievements']}>
            <Achievements />
        </Texts>
    );
}
