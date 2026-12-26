import { useEffect, useState } from 'react';
import { articleId, type Heading } from '../utils/outline';

/** Below this line from the top of the window the reader is reading. */
const line = 112;

export type Reading = {
    /** The headings whose text is on the screen, null before and after the article. */
    from: number;
    to: number;
} | null;

/** Which parts of an article are on the screen. */
export function useReading(headings: Heading[]): Reading {
    const [reading, read] = useState<Reading>(null);
    useEffect(() => {
        let frame = 0;
        const look = () => {
            frame = 0;
            const article = document.getElementById(articleId);
            if (!article) return;
            const { top, bottom } = article.getBoundingClientRect();
            const tops = headings.map(
                ({ id }) =>
                    document.getElementById(id)?.getBoundingClientRect().top ??
                    Infinity,
            );
            const below = innerHeight * 0.9;
            const from = tops.findLastIndex((at) => at <= line);
            const to = tops.findLastIndex((at) => at < below);
            const next =
                to < 0 || top > below || bottom < line
                    ? null
                    : { from: Math.max(from, 0), to: Math.max(to, from) };
            read((now) =>
                now?.from === next?.from && now?.to === next?.to ? now : next,
            );
        };
        const ask = () => {
            frame ||= requestAnimationFrame(look);
        };
        ask();
        addEventListener('scroll', ask, { passive: true });
        addEventListener('resize', ask);
        return () => {
            cancelAnimationFrame(frame);
            removeEventListener('scroll', ask);
            removeEventListener('resize', ask);
        };
    }, [headings]);
    return reading;
}
