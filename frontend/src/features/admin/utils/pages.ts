import { useTranslations } from 'next-intl';
import type { PageUse } from '../api/admin';

const parts = [
    'home',
    'practice',
    'attempts',
    'listening',
    'dictation',
    'speaking',
    'progress',
    'placement',
    'review',
    'decks',
    'ideas',
    'achievements',
    'league',
    'friends',
    'rooms',
    'blog',
    'my',
    'account',
    'admin',
    'u',
] as const;

/** The part of BandUp a page belongs to: the first word of its address. */
const partOf = (page: string) => {
    const first = page.split('/')[1];
    return parts.find((part) => part === first);
};

export function usePageName() {
    const t = useTranslations('admin.part');
    return (page: string) => {
        const part = partOf(page);
        return part ? t(part) : page;
    };
}

/** Time per part of BandUp, the longest first. The pages for managing are not a feature. */
export function byPart(pages: PageUse[]) {
    const sums = new Map<
        string,
        { page: string; seconds: number; visits: number }
    >();
    for (const { page, seconds, visits } of pages) {
        const part = partOf(page) ?? page;
        if (part === 'admin') continue;
        const sum = sums.get(part) ?? { page, seconds: 0, visits: 0 };
        sum.seconds += seconds;
        sum.visits += visits;
        sums.set(part, sum);
    }
    return [...sums.values()].sort((a, b) => b.seconds - a.seconds);
}
