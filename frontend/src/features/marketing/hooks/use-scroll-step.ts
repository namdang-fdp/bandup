import { useEffect, useRef, useState } from 'react';

/** The step nearest to `p`, which goes from 0 (first step) to 1 (last). */
export const stepAt = (p: number, steps: number) =>
    Math.round(Math.min(1, Math.max(0, p)) * (steps - 1));

/** How far a tall section with a pinned first child has been scrolled, and which step that is. */
export function useScrollStep(steps: number) {
    const section = useRef<HTMLElement>(null);
    const progress = useRef(0);
    const [step, setStep] = useState(0);

    useEffect(() => {
        const box = section.current!;
        const read = () => {
            // The pinned child, not the window: phone toolbars change the window while scrolling.
            const pinned = box.firstElementChild!.clientHeight;
            const run = Math.max(1, box.clientHeight - pinned);
            const p = -box.getBoundingClientRect().top / run;
            progress.current = Math.min(1, Math.max(0, p));
            box.style.setProperty('--p', progress.current.toFixed(4));
            setStep(stepAt(p, steps));
        };
        read();
        window.addEventListener('scroll', read, { passive: true });
        window.addEventListener('resize', read);
        return () => {
            window.removeEventListener('scroll', read);
            window.removeEventListener('resize', read);
        };
    }, [steps]);

    return { section, progress, step };
}
