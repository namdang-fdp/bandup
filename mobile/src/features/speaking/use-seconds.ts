import { useEffect, useState } from 'react';

/** Whole seconds until a moment of performance.now(). Null when there is none. */
export function useSeconds(end: number | null) {
    const [now, setNow] = useState(() => performance.now());
    useEffect(() => {
        if (end === null) return;
        const timer = setInterval(() => setNow(performance.now()), 200);
        return () => clearInterval(timer);
    }, [end]);
    return end === null ? null : Math.max(0, Math.ceil((end - now) / 1000));
}

/** "02:41". */
export const clockText = (seconds: number) =>
    `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
