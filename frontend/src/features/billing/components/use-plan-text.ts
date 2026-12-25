import { useFormatter, useTranslations } from 'next-intl';
import { shownFeatures } from '@/lib/billing/features';

/** Names of plans, dates and lists of uses, in the language of the page. */
export function usePlanText() {
    const t = useTranslations('billing');
    const format = useFormatter();
    return {
        name: (plan: { planCode: string; planName: string }) =>
            plan.planCode === 'FREE' ? t('free') : plan.planName,
        date: (value: string) =>
            format.dateTime(new Date(value), {
                day: 'numeric',
                month: 'numeric',
                year: 'numeric',
            }),
        /** "35 lượt chấm Viết và 7 buổi Nói". */
        uses: <T extends { feature: string }>(
            all: T[],
            count: (entry: T) => number,
            words: 'count' | 'claim' = 'count',
        ) =>
            format.list(
                shownFeatures(all).map((entry) =>
                    t(`features.${entry.feature}.${words}`, {
                        count: count(entry),
                    }),
                ),
            ),
    };
}
