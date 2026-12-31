import { getTranslations } from 'next-intl/server';
import { League } from '@/features/engagement/components/league';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('league'))('title') };
}

export default function Page() {
    return (
        <Texts names={['league']}>
            <League />
        </Texts>
    );
}
