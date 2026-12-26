'use client';

import { useEffect } from 'react';
import { countView } from '../api/feedback';

const readingMs = 10_000;

/** Tells Spring about a reader who stayed for ten seconds with the page in sight. */
export function ViewCounter({ postId }: { postId: string }) {
    useEffect(() => {
        let left = readingMs;
        let since = Date.now();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const stop = () => {
            clearTimeout(timer);
            if (timer) left -= Date.now() - since;
            timer = undefined;
        };
        const go = () => {
            stop();
            if (document.hidden) return;
            since = Date.now();
            timer = setTimeout(() => {
                document.removeEventListener('visibilitychange', go);
                timer = undefined;
                // Nobody waits for it, and a view that was not counted is no harm.
                void countView(postId).catch(() => {});
            }, left);
        };
        document.addEventListener('visibilitychange', go);
        go();
        return () => {
            stop();
            document.removeEventListener('visibilitychange', go);
        };
    }, [postId]);
    return null;
}
