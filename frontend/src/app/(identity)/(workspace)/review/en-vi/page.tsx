import { getTranslations } from 'next-intl/server';
import { ReviewRound } from '@/features/vocabulary/components/review-round';

export async function generateMetadata() {
    const t = await getTranslations('vocabulary.direction');
    return { title: t('EN_VI') };
}

export default function Page() {
    return <ReviewRound direction="EN_VI" />;
}
