import { getTranslations } from 'next-intl/server';
import { ReviewPage } from '@/features/vocabulary/components/review-page';
import { Texts } from '@/i18n/texts';

export async function generateMetadata() {
    return { title: (await getTranslations('wordReview'))('title') };
}

export default function Page() {
    return (
        <Texts
            names={[
                'content.list',
                'vocabulary.direction',
                'vocabulary.study',
                'vocabulary.toast',
                'wordReview',
            ]}
        >
            <ReviewPage />
        </Texts>
    );
}
