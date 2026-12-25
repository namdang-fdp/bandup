import { useTranslations } from 'next-intl';
import { Pin } from '@/components/medal';
import type { BadgeProgress } from '../api/achievements';
import { metalOf, pictures, shareOf } from '../utils/badges';

export function BadgePin({
    badge,
    badges,
    className,
}: {
    badge: BadgeProgress;
    /** All there are, which decide the metal of this one. */
    badges: BadgeProgress[];
    className?: string;
}) {
    const t = useTranslations('achievements.badges');
    return (
        <Pin
            metal={metalOf(badge, badges)}
            picture={pictures[badge.kind]}
            target={t('target', { target: badge.target })}
            share={shareOf(badge)}
            className={className}
        />
    );
}
