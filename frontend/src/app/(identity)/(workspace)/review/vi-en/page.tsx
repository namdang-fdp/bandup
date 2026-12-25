import { getTranslations } from 'next-intl/server';
import { ReviewRound } from '@/features/vocabulary/components/review-round';

export async function generateMetadata() {
    const t = await getTranslations('vocabulary.direction');
    return { title: t('VI_EN') };
}

export default function Page() {
    return <ReviewRound direction="VI_EN" />;
}
