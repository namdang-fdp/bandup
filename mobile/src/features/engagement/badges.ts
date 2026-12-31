import type { StickerName } from '~/components/sticker';
import type { Badge } from './api';

/** The same pictures as in utils/badges.ts of the site. */
export const pictures: Record<Badge['kind'], StickerName> = {
    STREAK: 'flame',
    WORDS: 'cards',
    TESTS: 'paper',
    SENTENCES: 'voice',
    XP: 'bolt',
};
export const kinds = Object.keys(pictures) as Badge['kind'][];

/** 1 once earned: a badge is kept although the numbers behind it may be gone. */
export const shareOf = ({
    earnedOn,
    progress,
    target,
}: Pick<Badge, 'earnedOn' | 'progress' | 'target'>) =>
    earnedOn ? 1 : Math.min(progress / target, 0.99);

/** The open badge that is closest. */
export const nextBadge = (badges: Badge[]) =>
    badges
        .filter(({ earnedOn }) => !earnedOn)
        .sort((a, b) => shareOf(b) - shareOf(a))
        .at(0);
