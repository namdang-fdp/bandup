import { useEffect, useEffectEvent } from 'react';

/** Runs before every picture. */
export function useFrames(work: () => void) {
    const run = useEffectEvent(work);
    useEffect(() => {
        let frame = 0;
        const next = () => {
            run();
            frame = requestAnimationFrame(next);
        };
        next();
        return () => cancelAnimationFrame(frame);
    }, []);
}
