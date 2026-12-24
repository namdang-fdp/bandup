import { useEffect, useRef } from 'react';

/**
 * Milliseconds since this question appeared. Undefined once the page was out of sight, because then
 * nobody knows how much of that time was spent thinking.
 */
export function useAnswerTime() {
    const start = useRef<number>(null);
    useEffect(() => {
        start.current = document.hidden ? null : performance.now();
        const onHide = () => {
            if (document.hidden) start.current = null;
        };
        document.addEventListener('visibilitychange', onHide);
        return () => document.removeEventListener('visibilitychange', onHide);
    }, []);
    return () =>
        start.current === null
            ? undefined
            : Math.round(performance.now() - start.current);
}
