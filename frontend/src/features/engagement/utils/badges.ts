import type { Metal } from '@/components/medal';
import type { StickerName } from '@/components/sticker';
import type { BadgeProgress } from '../api/achievements';

type Kind = BadgeProgress['kind'];
export const pictures: Record<Kind, StickerName> = {
    STREAK: 'flame',
    WORDS: 'cards',
    TESTS: 'paper',
    SENTENCES: 'voice',
    XP: 'bolt',
};
export const kinds = Object.keys(pictures) as Kind[];

const metals: Metal[] = ['BRONZE', 'SILVER', 'GOLD', 'ROSE'];
/** Each further badge of a kind is made of a better metal. */
export const metalOf = (badge: BadgeProgress, badges: BadgeProgress[]) =>
    metals[
        Math.min(
            badges.filter(
                ({ kind, target }) =>
                    kind === badge.kind && target < badge.target,
            ).length,
            metals.length - 1,
        )
    ];

/** 1 once earned: a badge is kept although the numbers behind it may be gone. */
export const shareOf = ({ earnedOn, progress, target }: BadgeProgress) =>
    earnedOn ? 1 : Math.min(progress / target, 0.99);

/** The open badge that is closest. */
export const nextBadge = (badges: BadgeProgress[]) =>
    badges
        .filter(({ earnedOn }) => !earnedOn)
        .sort((a, b) => shareOf(b) - shareOf(a))
        .at(0);
