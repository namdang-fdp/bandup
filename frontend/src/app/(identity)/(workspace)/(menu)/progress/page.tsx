import { getTranslations } from 'next-intl/server';
import { Progress } from '@/features/analytics/components/progress';

export async function generateMetadata() {
    return { title: (await getTranslations('analytics.progress'))('title') };
}

export default function Page() {
    return <Progress />;
}
