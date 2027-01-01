import { useRef, type ReactNode } from 'react';
import { MathUtils } from 'three';
import type { Point } from '../chapter';
import type { StreetState } from '../engine/state';
import { useFrames } from '../hooks/use-frames';

/** Keeps something written over a spot of the street. */
export function Pin({
    street,
    at,
    written,
    children,
}: {
    street: StreetState;
    /** Nothing while it must not be seen. */
    at: () => Point | false;
    /** Bubbles stay away from it. */
    written?: boolean;
    children: ReactNode;
}) {
    const box = useRef<HTMLDivElement>(null);
    useFrames(() => {
        const where = at();
        const spot = where && street.project(where);
        const own = box.current;
        if (!own) return;
        if (!spot) {
            own.style.visibility = 'hidden';
            return;
        }
        const half = own.offsetWidth / 2 + 8;
        const x = MathUtils.clamp(spot.x, half, innerWidth - half);
        const y = MathUtils.clamp(
            spot.y,
            own.offsetHeight + 70,
            innerHeight - 20,
        );
        own.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
        own.style.visibility = 'visible';
    });
    return (
        <div
            ref={box}
            data-written={written}
            className="pointer-events-none invisible absolute top-0 left-0 z-10 text-[#351d2d]"
        >
            {children}
        </div>
    );
}
