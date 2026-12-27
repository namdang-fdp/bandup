'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

const BARS = 5;

/** Shows that the microphone hears something. Drawn without React: it changes in every frame. */
export function Meter({
    level,
    className,
}: {
    /** From 0 to 1, asked in every frame. */
    level: () => number;
    className?: string;
}) {
    const bars = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        let frame = 0;
        const heights = new Array<number>(BARS).fill(0);
        const draw = () => {
            const now = level();
            for (let i = 0; i < BARS; i++) {
                // The middle one is the highest, and all of them fall slower than they rise.
                const goal = now * (1 - Math.abs(i - (BARS - 1) / 2) * 0.24);
                heights[i] = Math.max(goal, heights[i] * 0.86);
                const bar = bars.current?.children[i] as
                    HTMLElement | undefined;
                if (bar)
                    bar.style.transform = `scaleY(${0.14 + 0.86 * heights[i]})`;
            }
            frame = requestAnimationFrame(draw);
        };
        draw();
        return () => cancelAnimationFrame(frame);
    }, [level]);
    return (
        <span
            ref={bars}
            aria-hidden="true"
            className={cn('flex h-8 items-center gap-1', className)}
        >
            {Array.from({ length: BARS }, (_, i) => (
                <span
                    key={i}
                    className="h-full w-1.5 origin-center scale-y-[0.14] rounded-full bg-current"
                />
            ))}
        </span>
    );
}
