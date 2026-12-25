import { getTranslations } from 'next-intl/server';
import { ReviewPage } from '@/features/vocabulary/components/review-page';

export async function generateMetadata() {
    return { title: (await getTranslations('wordReview'))('title') };
}

export default function Page() {
    return <ReviewPage />;
}
