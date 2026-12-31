import { getTranslations } from 'next-intl/server';
import { Progress } from '@/features/analytics/components/progress';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('analytics.progress'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'analytics.goal',
                'analytics.progress',
                'analytics.weak',
                'placement.start',
            ]}
        >
            <Progress />
        </Texts>
    );
}
