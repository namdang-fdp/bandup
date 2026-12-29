import { useTranslations } from 'next-intl';
import { Sticker } from '@/components/sticker';
import { Progress } from '@/components/ui/progress';
import type { components } from '@/lib/api/schema';
import { shownFeatures } from '@/lib/billing/features';
import { cn } from '@/lib/utils';

type Features = components['schemas']['MyPlanResponse']['features'];

const stickers = {
    AI_WRITING_GRADING: 'paper',
    AI_SPEAKING_LIVE: 'voice',
    AI_SPEAKING_TRIAL: 'voice',
    SPEAKING_FAST_PASS: 'voice',
    AI_TEST_IMPORT: 'target',
} as const;

const leftOf = ({ quota, used }: Features[number]) => Math.max(0, quota - used);

/** The uses left of every AI feature, each with its bar. */
export function PlanMeters({
    features,
    large = false,
}: {
    features: Features;
    large?: boolean;
}) {
    const t = useTranslations('billing');
    return (
        <ul className={cn('grid', large ? 'gap-6' : 'gap-3')}>
            {shownFeatures(features).map((entry) => {
                const { feature, quota, bonus } = entry;
                const left = leftOf(entry);
                // Given uses come on top, and may be all there is.
                const words = quota
                    ? [
                          t('leftOf', { left, quota }),
                          bonus && t('given', { count: bonus }),
                      ]
                          .filter(Boolean)
                          .join(' ')
                    : bonus
                      ? t('givenOnly', { count: bonus })
                      : t('leftOf', { left, quota });
                return (
                    <li key={feature} className="flex items-center gap-4">
                        {large && (
                            <Sticker
                                name={stickers[feature]}
                                className="size-12"
                            />
                        )}
                        <div className="grid min-w-0 flex-1 gap-1.5">
                            <p className="flex items-baseline justify-between gap-3">
                                <span className={cn(large && 'font-bold')}>
                                    {t(`features.${feature}.name`)}
                                </span>
                                <strong
                                    className={cn(
                                        'whitespace-nowrap tabular-nums',
                                        large && 'font-heading text-2xl',
                                    )}
                                >
                                    {words}
                                </strong>
                            </p>
                            <Progress
                                value={
                                    quota
                                        ? (left / quota) * 100
                                        : bonus
                                          ? 100
                                          : 0
                                }
                                aria-label={t(`features.${feature}.name`)}
                                aria-valuetext={words}
                                className={cn(large && 'bg-card h-3')}
                            />
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

/**
 * The feature closest to its limit. A trial is given once, so it says nothing about this month.
 * Nothing to show before the free uses are claimed.
 */
export const leastLeft = (features: Features) => {
    const shares = shownFeatures(features)
        .filter(
            ({ feature, status, quota, resetsAt }) =>
                // Passes only shorten a wait: without them everything still works.
                feature !== 'SPEAKING_FAST_PASS' &&
                (status === 'AVAILABLE' || status === 'EXHAUSTED') &&
                quota > 0 &&
                resetsAt,
        )
        .map((entry) => leftOf(entry) / entry.quota);
    return shares.length ? Math.min(...shares) : undefined;
};

/** A share of uses as a small ring. The words next to it or in its button say the same. */
export const PlanRing = ({
    share,
    className,
}: {
    share: number;
    className?: string;
}) => (
    <svg
        aria-hidden
        data-slot="plan-ring"
        viewBox="0 0 36 36"
        fill="none"
        strokeWidth="6"
        className={cn('size-6 -rotate-90', className)}
    >
        <circle
            cx="18"
            cy="18"
            r="15"
            className={share > 0 ? 'stroke-brand' : 'stroke-destructive'}
        />
        {share > 0 && (
            <circle
                cx="18"
                cy="18"
                r="15"
                pathLength="100"
                strokeDasharray={`${share * 100} 100`}
                strokeLinecap="round"
                className={cn(
                    'motion-safe:animate-ring',
                    share > 0.2 ? 'stroke-primary' : 'stroke-destructive',
                )}
            />
        )}
    </svg>
);
