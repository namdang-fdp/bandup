import { useEffect, useState } from 'react';

/** Whole seconds until a moment of performance.now(). Null when there is none. */
export function useSeconds(end: number | null | undefined) {
    const [now, setNow] = useState(() => performance.now());
    useEffect(() => {
        if (end === null || end === undefined) return;
        const tick = () => setNow(performance.now());
        tick();
        const timer = setInterval(tick, 200);
        return () => clearInterval(timer);
    }, [end]);
    if (end === null || end === undefined) return null;
    return Math.max(0, Math.ceil((end - now) / 1000));
}

/** "02:41". */
export const clockText = (seconds: number) =>
    `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
